// E6B app: tabs, the calculator cards, the two analog wheel sides, install/offline, and the flight sim bridge.
import * as C from './calc.js';
import { WindSide } from './wind.js';
import { ComputerSide } from './computer.js';

const $ = (id) => document.getElementById(id);
const embed = new URLSearchParams(location.search).has('embed');
if (embed) document.body.classList.add('embed');

// ---------------------------------------------------------------- formatting and parsing
const num = (s) => {
  if (s == null) return NaN;
  s = String(s).trim().replace(/,/g, '').replace(/−/g, '-');
  if (!s) return NaN;
  if (s.includes(':')) {            // h:mm or h:mm:ss -> minutes
    const p = s.split(':').map(Number); if (p.some((x) => !isFinite(x))) return NaN;
    const neg = s.startsWith('-') ? -1 : 1, a = p.map(Math.abs);
    return neg * (a[0] * 60 + (a[1] || 0) + (a[2] || 0) / 60);
  }
  return Number(s);
};
const f = (x, d = 0) => !isFinite(x) ? '—' : x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const hdg = (x) => String(Math.round(C.norm360(x)) || 360).padStart(3, '0') + '°';
const hms = (min) => {
  if (!isFinite(min)) return '—';
  const s = Math.round(Math.abs(min) * 60), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = s % 60;
  return (min < 0 ? '−' : '') + h + ':' + String(m).padStart(2, '0') + ':' + String(ss).padStart(2, '0');
};
const lr = (x, l = 'L', r = 'R') => f(Math.abs(x), 1) + '° ' + (x < 0 ? l : r);

// ---------------------------------------------------------------- calculator cards
// Each card: inputs (key, label, unit, default) and compute(values) -> rows [label, value, big?] | { err } | { note }.
// A select input lists options as [value, label]. `when(v)` hides an input that the current choice does not use.
const CARDS = [
  { id: 'wind', title: 'Wind triangle', sub: 'heading and groundspeed',
    inputs: [['course', 'True course', '°', 90], ['tas', 'True airspeed', 'kt', 120], ['windDir', 'Wind from', '° T', 360], ['windKt', 'Wind speed', 'kt', 20], ['var', 'Variation (+E, −W)', '°', 0], ['dev', 'Deviation', '°', 0]],
    compute: (v) => {
      const r = C.windTriangle(v); if (r.error) return [{ err: r.error }];
      const mh = r.heading - v.var, ch = mh + v.dev;
      return [['Wind correction', lr(r.wca)], ['True heading', hdg(r.heading)], ['Magnetic heading', hdg(mh)], ['Compass heading', hdg(ch), true], ['Groundspeed', f(r.gs) + ' kt', true],
        ['Head / tailwind', r.headwind > -0.5 ? f(Math.max(0, r.headwind)) + ' kt head' : f(-r.headwind) + ' kt tail'], ['Crosswind', f(Math.abs(r.crosswind)) + ' kt ' + (r.crosswind >= 0 ? 'from right' : 'from left')]];
    } },
  { id: 'findwind', title: 'Find the wind', sub: 'from heading and track',
    inputs: [['heading', 'True heading flown', '°', 80], ['tas', 'True airspeed', 'kt', 120], ['track', 'Track made good', '° T', 90], ['gs', 'Groundspeed', 'kt', 118]],
    compute: (v) => { const r = C.findWind(v); return [['Wind', hdg(r.windDir) + ' at ' + f(r.windKt) + ' kt', true], ['Wind correction', lr(r.wca)]]; } },
  { id: 'tsd', title: 'Time, speed, distance', sub: 'solve for one',
    inputs: [['solve', 'Solve for', null, 'timeMin', [['timeMin', 'Time'], ['distNm', 'Distance'], ['gs', 'Groundspeed']]], ['gs', 'Groundspeed', 'kt', 140, null, (v) => v.solve !== 'gs'], ['distNm', 'Distance', 'nm', 70, null, (v) => v.solve !== 'distNm'], ['timeMin', 'Time (min or h:mm)', 'min', 30, null, (v) => v.solve !== 'timeMin']],
    compute: (v) => {
      const a = { gs: v.gs, distNm: v.distNm, timeMin: v.timeMin }; a[v.solve] = null; const r = C.tsd(a);
      return [['Time', hms(r.timeMin), v.solve === 'timeMin'], ['Distance', f(r.distNm, 1) + ' nm', v.solve === 'distNm'], ['Groundspeed', f(r.gs) + ' kt', v.solve === 'gs'], ['Miles per minute', f(r.gs / 60, 2)]];
    } },
  { id: 'fuel', title: 'Fuel', sub: 'burn, endurance, range',
    inputs: [['rate', 'Fuel flow', 'per hr', 8.5], ['timeMin', 'Flight time (min or h:mm)', 'min', 90], ['onBoard', 'Usable on board', '', 22.5], ['reserveMin', 'Reserve', 'min', 45], ['gs', 'Groundspeed', 'kt', 110]],
    compute: (v) => {
      const e = C.endurance(v);
      return [['Fuel used', f(v.rate * v.timeMin / 60, 1), true], ['Left at landing', f(v.onBoard - v.rate * v.timeMin / 60, 1)], ['Endurance (to dry)', hms(e.minutes)], ['Endurance after reserve', hms(e.usable), true], ['Range after reserve', f(e.rangeNm) + ' nm'],
        { note: 'Use any one unit for fuel (gallons, pounds, litres) in all three fuel boxes.' }];
    } },
  { id: 'alt', title: 'Altitudes', sub: 'pressure, density, true',
    inputs: [['ind', 'Indicated altitude', 'ft', 5500], ['setting', 'Altimeter setting', 'inHg', 29.92], ['oat', 'Outside air temp', '°C', 15], ['elev', 'Station elevation', 'ft', 0]],
    compute: (v) => {
      const pa = C.pressureAltitude(v.ind, v.setting), isa = C.isaTempC(pa);
      const r10 = (x) => f(Math.round(x / 10) * 10) + ' ft';
      return [['Pressure altitude', r10(pa), true], ['  rule of thumb', r10(C.pressureAltitudeRule(v.ind, v.setting))], ['Density altitude', r10(C.densityAltitude(pa, v.oat)), true],
        ['True altitude', r10(C.trueAltitude(v.ind, v.setting, v.oat, v.elev))], ['ISA temperature', f(isa, 1) + ' °C'], ['ISA deviation', (v.oat - isa >= 0 ? '+' : '') + f(v.oat - isa, 1) + ' °C']];
    } },
  { id: 'tas', title: 'True airspeed and Mach', sub: 'from calibrated airspeed',
    inputs: [['cas', 'Calibrated airspeed', 'kt', 150], ['pa', 'Pressure altitude', 'ft', 8000], ['temp', 'Temperature', '°C', 0], ['tempIs', 'Temperature is', null, 'oat', [['oat', 'OAT (static)'], ['tat', 'TAT / ram (probe)']]]],
    compute: (v) => {
      const r = C.tasFromCas(v.cas, v.pa, v.temp, v.tempIs);
      return [['True airspeed', f(r.tas) + ' kt', true], ['Mach', f(r.mach, 3), true], ['Equivalent airspeed', f(r.eas) + ' kt'], ['Static OAT', f(r.oatC, 1) + ' °C'], ['Density altitude', f(r.da) + ' ft'],
        ['Slide-rule TAS', f(C.tasFromCasSimple(v.cas, v.pa, r.oatC)) + ' kt'], ['Speed of sound', f(C.speedOfSoundKt(r.oatC)) + ' kt']];
    } },
  { id: 'cas', title: 'Airspeed to fly', sub: 'CAS for a TAS or Mach',
    inputs: [['mode', 'Target', null, 'tas', [['tas', 'True airspeed'], ['mach', 'Mach']]], ['tas', 'True airspeed', 'kt', 450, null, (v) => v.mode === 'tas'], ['mach', 'Mach', 'M', 0.78, null, (v) => v.mode === 'mach'], ['pa', 'Pressure altitude', 'ft', 35000], ['oat', 'OAT (static)', '°C', -54]],
    compute: (v) => {
      const mach = v.mode === 'mach' ? v.mach : v.tas / C.speedOfSoundKt(v.oat);
      return [['Calibrated airspeed', f(C.casFromMach(mach, v.pa)) + ' kt', true], ['Equivalent airspeed', f(C.easFromMach(mach, v.pa)) + ' kt'], ['Mach', f(mach, 3)], ['True airspeed', f(mach * C.speedOfSoundKt(v.oat)) + ' kt']];
    } },
  { id: 'xwind', title: 'Runway wind components', sub: 'head and cross',
    inputs: [['runway', 'Runway (number or heading)', '', 27], ['windDir', 'Wind from', '°', 300], ['windKt', 'Wind speed', 'kt', 15], ['gustKt', 'Gusting to', 'kt', 0]],
    compute: (v) => {
      const r = C.windComponents(v), row = (c) => [(c.head > -0.5 ? f(Math.max(0, c.head)) + ' kt head' : f(-c.head) + ' kt TAIL'), f(Math.abs(c.cross)) + ' kt' + (Math.abs(c.cross) < 0.5 ? '' : c.cross > 0 ? ' from right' : ' from left')];
      const s = row(r.steady), out = [['Runway heading', hdg(r.rwyHdg)], ['Headwind', s[0], true], ['Crosswind', s[1], true]];
      if (r.gust) { const g = row(r.gust); out.push(['Gust headwind', g[0]], ['Gust crosswind', g[1]]); }
      if (r.steady.head <= -0.5) out.push({ err: 'Tailwind on this runway.' });
      return out;
    } },
  { id: 'desc', title: 'Climb and descent', sub: 'top of descent, rate',
    inputs: [['fromFt', 'From altitude', 'ft', 10000], ['toFt', 'To altitude', 'ft', 2000], ['gs', 'Groundspeed', 'kt', 160], ['how', 'Path', null, 'angle', [['angle', 'Angle (°)'], ['grad', 'Gradient (ft/nm)'], ['fpm', 'Rate (fpm)']]],
      ['angleDeg', 'Path angle', '°', 3, null, (v) => v.how === 'angle'], ['gradientFtNm', 'Gradient', 'ft/nm', 300, null, (v) => v.how === 'grad'], ['fpm', 'Rate', 'fpm', 500, null, (v) => v.how === 'fpm']],
    compute: (v) => {
      const r = C.descent({ fromFt: v.fromFt, toFt: v.toFt, gs: v.gs, angleDeg: v.how === 'angle' ? v.angleDeg : null, gradientFtNm: v.how === 'grad' ? v.gradientFtNm : null, fpm: v.how === 'fpm' ? v.fpm : null });
      const climb = v.toFt > v.fromFt;
      return [[climb ? 'Climb rate' : 'Descent rate', f(Math.abs(r.fpm)) + ' fpm', true], [climb ? 'Distance to level off' : 'Start down (TOD)', f(Math.abs(r.distNm), 1) + ' nm out', true], ['Time', hms(Math.abs(r.timeMin))],
        ['Gradient', f(r.ftPerNm) + ' ft/nm  (' + f(r.ftPerNm / C.FT_PER_NM * 100, 1) + '%)'], ['Angle', f(r.angleDeg, 2) + '°'], { note: '3° is about 318 ft per nm: groundspeed × 5 is the fpm for a 3° glidepath.' }];
    } },
  { id: 'turn', title: 'Turns', sub: 'bank, rate, radius',
    inputs: [['tas', 'True airspeed', 'kt', 120], ['mode', 'Given', null, 'rate', [['rate', 'Rate of turn'], ['bank', 'Bank angle']]], ['rateDegSec', 'Rate', '°/s', 3, null, (v) => v.mode === 'rate'], ['bankDeg', 'Bank', '°', 30, null, (v) => v.mode === 'bank']],
    compute: (v) => {
      const r = C.turn(v.mode === 'rate' ? { tas: v.tas, rateDegSec: v.rateDegSec } : { tas: v.tas, bankDeg: v.bankDeg });
      return [['Bank angle', f(r.bankDeg, 1) + '°', true], ['Rate', f(r.rateDegSec, 2) + '°/s'], ['Radius', f(r.radiusNm, 2) + ' nm', true], ['Full circle', hms(r.min360)], ['Load factor', f(r.loadG, 2) + ' g']];
    } },
  { id: 'offc', title: 'Off course', sub: 'heading correction',
    inputs: [['offNm', 'Off course by', 'nm', 4], ['flownNm', 'Distance flown', 'nm', 40], ['remainingNm', 'Distance to go', 'nm', 60]],
    compute: (v) => { const r = C.offCourse(v); return [['Track error', f(r.trackError, 1) + '°'], ['To close on destination', f(r.closing, 1) + '°'], ['Turn toward course by', f(r.correction, 1) + '°', true], { note: 'Parallel the course: turn by the track error. Reach the destination: turn by both.' }]; } },
  { id: 'fuelwt', title: 'Fuel weight', sub: 'gallons, litres, pounds',
    inputs: [['qty', 'Quantity', '', 50], ['unit', 'Unit', null, 'US gal', [['US gal', 'US gallons'], ['L', 'Litres'], ['lb', 'Pounds'], ['kg', 'Kilograms']]], ['type', 'Fuel', null, '100LL avgas', Object.keys(C.FUELS).map((k) => [k, k + ' (' + C.FUELS[k] + ' lb/gal)'])]],
    compute: (v) => {
      const d = C.FUELS[v.type]; let gal;
      if (v.unit === 'US gal') gal = v.qty; else if (v.unit === 'L') gal = v.qty / 3.785411784; else if (v.unit === 'lb') gal = v.qty / d; else gal = v.qty / 0.45359237 / d;
      return [['US gallons', f(gal, 1)], ['Litres', f(gal * 3.785411784, 1)], ['Pounds', f(gal * d), true], ['Kilograms', f(gal * d * 0.45359237)], { note: 'Typical densities at 15 °C. Use the fuel slip or POH figure when you have it.' }];
    } },
  { id: 'conv', title: 'Conversions', sub: 'distance, speed, weight, volume, pressure, temperature',
    inputs: [['value', 'Value', '', 100], ['from', 'From', null, 'nm', [...Object.entries(C.UNITS).flatMap(([k, u]) => Object.keys(u).map((x) => [x, x + '  (' + k + ')'])), ['°C', '°C  (temperature)'], ['°F', '°F  (temperature)']]]],
    compute: (v) => {
      if (v.from === '°C') return [['°F', f(C.cToF(v.value), 1), true], ['K', f(v.value + 273.15, 2)]];
      if (v.from === '°F') return [['°C', f(C.fToC(v.value), 1), true], ['K', f(C.fToC(v.value) + 273.15, 2)]];
      const kind = Object.keys(C.UNITS).find((k) => v.from in C.UNITS[k]);
      return Object.keys(C.UNITS[kind]).filter((u) => u !== v.from).map((u) => { const x = C.convert(kind, v.value, v.from, u); return [u, f(x, Math.abs(x) < 10 ? 3 : Math.abs(x) < 1000 ? 2 : 0)]; });
    } },
  { id: 'wb', title: 'Weight and balance', sub: 'CG from weights and arms',
    inputs: [['w1', 'Empty weight', 'lb', 1111], ['a1', 'Arm', 'in', 33.0], ['w2', 'Pilot and front passenger', 'lb', 340], ['a2', 'Arm', 'in', 39.0], ['w3', 'Fuel', 'lb', 135], ['a3', 'Arm', 'in', 42.0], ['w4', 'Baggage', 'lb', 30], ['a4', 'Arm', 'in', 64.0], ['w5', 'Other', 'lb', 0], ['a5', 'Arm', 'in', 0]],
    compute: (v) => {
      const items = [1, 2, 3, 4, 5].map((i) => ({ weight: v['w' + i], arm: v['a' + i] }));
      const r = C.weightBalance(items);
      return [['Total weight', f(r.weight, 1) + ' lb', true], ['Total moment', f(r.moment, 0) + ' lb-in'], ['Center of gravity', f(r.cg, 2) + ' in', true], { note: 'Defaults are an example only. Check the result against your aircraft\'s envelope in its POH.' }];
    } },
];

const STORE = 'e6b:v1';
let saved = {}; try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { saved = {}; }
const save = () => { try { localStorage.setItem(STORE, JSON.stringify(saved)); } catch (e) { /* private mode */ } };
const cardApi = {};

function buildCard(card) {
  const el = document.createElement('div'); el.className = 'card'; el.id = 'card-' + card.id;
  el.innerHTML = `<h2>${card.title}<small>${card.sub || ''}</small></h2><div class="fields"></div><div class="out" aria-live="polite"></div>`;
  const fields = el.querySelector('.fields'), out = el.querySelector('.out');
  const st = saved[card.id] = saved[card.id] || {};
  const inputs = {};
  for (const [key, label, unit, def, opts] of card.inputs) {
    const wrap = document.createElement('div'); wrap.className = 'field' + (opts ? ' wide' : '');
    const id = `in-${card.id}-${key}`;
    if (opts) {
      wrap.innerHTML = `<label for="${id}">${label}</label><select id="${id}">${opts.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>`;
    } else {
      wrap.innerHTML = `<label for="${id}">${label}</label><div class="in"><input id="${id}" inputmode="decimal" autocomplete="off" spellcheck="false"><span class="unit">${unit || ''}</span></div>`;
    }
    const inp = wrap.querySelector('input, select');
    inp.value = st[key] ?? def;
    inp.addEventListener('input', () => { st[key] = inp.value; save(); run(); });
    if (!opts) inp.addEventListener('focus', () => inp.select());
    inputs[key] = { inp, wrap, opts };
    fields.appendChild(wrap);
  }
  const values = () => { const v = {}; for (const [k, { inp, opts }] of Object.entries(inputs)) v[k] = opts ? inp.value : num(inp.value); return v; };
  function run() {
    const v = values();
    for (const [key, , , , , when] of card.inputs) inputs[key].wrap.style.display = when && !when(v) ? 'none' : '';
    const missing = card.inputs.filter(([k, , , , opts, when]) => !opts && (!when || when(v)) && !isFinite(v[k]));
    if (missing.length) { out.innerHTML = `<div class="err">Enter ${missing.map((m) => m[1].toLowerCase()).join(', ')}.</div>`; return; }
    let rows; try { rows = card.compute(v); } catch (e) { rows = [{ err: 'Can\'t solve that: ' + e.message }]; }
    out.innerHTML = rows.map((r) => r.err ? `<div class="err">${r.err}</div>` : r.note ? `<div class="note">${r.note}</div>` : `<div class="k">${r[0]}</div><div class="v${r[2] ? ' big' : ''}">${r[1]}</div>`).join('');
  }
  cardApi[card.id] = { set: (vals) => { for (const [k, x] of Object.entries(vals)) if (inputs[k] && x != null && (typeof x !== 'number' || isFinite(x))) { inputs[k].inp.value = x; st[k] = String(x); } save(); run(); }, values };
  run();
  return el;
}
for (const card of CARDS) $('calc').appendChild(buildCard(card));

// ---------------------------------------------------------------- tabs
const TABS = ['calc', 'wind', 'comp'];
let wind = null, comp = null;
function show(tab) {
  for (const t of TABS) { $('tab-' + t).setAttribute('aria-selected', String(t === tab)); $(t).hidden = t !== tab; }
  if (tab === 'wind') { wind = wind || new WindSide($('wind-canvas'), windUi()); wind.resize(); }
  if (tab === 'comp') { comp = comp || new ComputerSide($('comp-canvas'), compUi()); comp.resize(); }
  saved.tab = tab; save();
}
for (const t of TABS) $('tab-' + t).addEventListener('click', () => show(t));
addEventListener('resize', () => { if (wind && !$('wind').hidden) wind.resize(); if (comp && !$('comp').hidden) comp.resize(); });

// ---------------------------------------------------------------- wind side UI
function windUi() {
  const ui = {
    onChange: (w) => {
      if (document.activeElement !== $('w-rot')) $('w-rot').value = String(Math.round(C.norm360(w.rot)) || 360).padStart(3, '0');
      if (document.activeElement !== $('w-spd')) $('w-spd').value = Math.round(w.spd);
      $('w-low').setAttribute('aria-pressed', String(w.grid === 'low')); $('w-high').setAttribute('aria-pressed', String(w.grid === 'high'));
      $('w-pencil').setAttribute('aria-pressed', String(w.pencil));
    },
  };
  return ui;
}
for (const b of document.querySelectorAll('[data-w]')) b.addEventListener('click', () => {
  const d = +b.dataset.d; if (b.dataset.w === 'rot') wind.animate({ rot: wind.rot + d }, 150); else wind.animate({ spd: wind.spd + d * (wind.grid === 'high' ? 5 : 1) }, 150);
});
$('w-rot').addEventListener('change', () => { const x = num($('w-rot').value); if (isFinite(x)) wind.animate({ rot: x }); });
$('w-spd').addEventListener('change', () => { const x = num($('w-spd').value); if (isFinite(x)) wind.animate({ spd: x }); });
$('w-low').addEventListener('click', () => wind.setGrid('low'));
$('w-high').addEventListener('click', () => wind.setGrid('high'));
$('w-pencil').addEventListener('click', () => wind.setPencil(!wind.pencil));
$('w-erase').addEventListener('click', () => wind.erase());

// The step-by-step wind problem (wind-dot-up method)
const WG = [['course', 'True course', '°', 90], ['tas', 'True airspeed', 'kt', 120], ['windDir', 'Wind from', '° T', 360], ['windKt', 'Wind speed', 'kt', 20]];
const wgSaved = saved.wg = saved.wg || {};
$('wg-fields').innerHTML = WG.map(([k, l, u, d]) => `<div class="field"><label for="wg-${k}">${l}</label><div class="in"><input id="wg-${k}" inputmode="decimal" value="${wgSaved[k] ?? d}"><span class="unit">${u}</span></div></div>`).join('');
const wgVals = () => Object.fromEntries(WG.map(([k]) => [k, num($('wg-' + k).value)]));
let wgStep = 0;
const wgSteps = (v) => [
  [`Turn the face so the wind direction, ${hdg(v.windDir)}, is under TRUE INDEX.`, () => wind.animate({ rot: v.windDir })],
  [`Slide the grid so the grommet is on a convenient arc: ${f(v.tas)} kt, the true airspeed.`, () => wind.animate({ spd: v.tas })],
  [`With the pencil, mark the wind dot ${f(v.windKt)} kt straight up from the grommet.`, () => { wind.erase(); wind.addDot(0, v.windKt); }],
  [`Turn the face so the true course, ${hdg(v.course)}, is under TRUE INDEX.`, () => wind.animate({ rot: v.course })],
  [`Slide the grid until the wind dot sits on the ${f(v.tas)} kt arc (the true airspeed).`, () => wind.animate({ spd: wind.speedToPutDotOn(v.tas) })],
  [`Read groundspeed under the grommet, and the wind correction angle from the drift line under the dot: right of center is a correction to the right (add it), left of center to the left (subtract it).`, () => wind.highlight()],
];
function wgRender() {
  const v = wgVals(), ok = Object.values(v).every(isFinite);
  for (const [k] of WG) { wgSaved[k] = $('wg-' + k).value; } save();
  if (!ok) { $('wg-steps').innerHTML = ''; $('wg-answer').textContent = 'Enter all four numbers.'; return; }
  const steps = wgSteps(v);
  $('wg-steps').innerHTML = steps.map(([t], i) => `<li class="${i < wgStep ? 'done' : i === wgStep ? 'now' : ''}">${t}${i === wgStep ? ` <button data-step="${i}">Show me</button>` : ''}</li>`).join('')
    + (wgStep >= steps.length ? '' : '');
  const r = C.windTriangle(v);
  $('wg-answer').innerHTML = wgStep >= steps.length ? (r.error ? r.error : `Calculator check: WCA <b>${lr(r.wca)}</b>, true heading <b>${hdg(r.heading)}</b>, groundspeed <b>${f(r.gs)} kt</b>. <button id="wg-restart">Start over</button>`)
    : `<button id="wg-restart">Start over</button>`;
  for (const b of $('wg-steps').querySelectorAll('[data-step]')) b.addEventListener('click', () => { steps[+b.dataset.step][1](); wgStep++; wgRender(); });
  $('wg-restart').addEventListener('click', () => { wgStep = 0; wind.erase(); wgRender(); });
}
for (const [k] of WG) $('wg-' + k).addEventListener('input', () => { wgStep = 0; wgRender(); });
wgRender();

// ---------------------------------------------------------------- computer side UI
function compUi() {
  return {
    onChange: (c) => {
      if (document.activeElement !== $('c-idx')) $('c-idx').value = f(c.indexValue(), 1);
      if (document.activeElement !== $('c-cur')) $('c-cur').value = f(c.cursorOuter(), 1);
      const io = c.cursorInner();
      $('c-read').innerHTML = `60 ▲ (speed index) under <b>${f(c.indexValue(), 1)}</b><br>Cursor: outer <b>${f(c.cursorOuter(), 2)}</b> over inner <b>${f(io, 2)}</b> (${hms(io * 10 ** Math.round(Math.log10(60 / io)))} if inner is minutes)<br>TAS window: <b>${c.tasRead()}</b><br>Density altitude: <b>${f(c.daRead())} ft</b>`;
    },
  };
}
for (const b of document.querySelectorAll('[data-c]')) b.addEventListener('click', () => {
  const d = +b.dataset.d, step = (x) => x * Math.pow(10, d * 0.002);
  if (b.dataset.c === 'idx') comp.animate({ idx: step(comp.indexValue()) }, 120); else comp.animate({ cur: step(comp.cursorOuter()) }, 120);
});
$('c-idx').addEventListener('change', () => { const x = num($('c-idx').value); if (x > 0) comp.animate({ idx: x }); });
$('c-cur').addEventListener('change', () => { const x = num($('c-cur').value); if (x > 0) comp.animate({ cur: x }); });

const CG = {
  time: { fields: [['gs', 'Groundspeed', 'kt', 140], ['dist', 'Distance', 'nm', 70]],
    steps: (v) => [[`Turn the inner disc so the 60 ▲ speed index is under ${f(v.gs)} on the outer scale.`, () => comp.animate({ idx: v.gs })],
      [`Find ${f(v.dist)} on the outer scale (move the cursor to it). The time in minutes is right under it on the inner scale.`, () => comp.animate({ cur: v.dist })]],
    answer: (v) => `${f(v.dist)} nm at ${f(v.gs)} kt takes <b>${hms(v.dist / v.gs * 60)}</b>` },
  dist: { fields: [['gs', 'Groundspeed', 'kt', 140], ['min', 'Time', 'min', 25]],
    steps: (v) => [[`Turn the inner disc so the 60 ▲ speed index is under ${f(v.gs)} on the outer scale.`, () => comp.animate({ idx: v.gs })],
      [`Find ${f(v.min)} minutes on the inner scale (move the cursor to it). The distance is right above it on the outer scale.`, () => comp.animate({ cur: comp.outerOver(v.min) })]],
    answer: (v) => `${f(v.min)} min at ${f(v.gs)} kt covers <b>${f(v.gs * v.min / 60, 1)} nm</b>` },
  speed: { fields: [['dist', 'Distance', 'nm', 42], ['min', 'Time', 'min', 18]],
    steps: (v) => [[`Turn the inner disc so ${f(v.min)} minutes (inner) is under ${f(v.dist)} nm (outer).`, () => comp.animate({ align: [v.dist, v.min] })],
      [`Read the groundspeed on the outer scale above the 60 ▲ speed index.`, () => comp.animate({ cur: comp.indexValue() })]],
    answer: (v) => `${f(v.dist)} nm in ${f(v.min)} min is <b>${f(v.dist / v.min * 60)} kt</b>` },
  fuel: { fields: [['rate', 'Fuel flow', 'per hr', 8.5], ['min', 'Time', 'min', 95]],
    steps: (v) => [[`Turn the inner disc so the 60 ▲ index is under the fuel flow, ${f(v.rate, 1)}, on the outer scale.`, () => comp.animate({ idx: v.rate })],
      [`Find ${f(v.min)} minutes on the inner scale. The fuel used is above it on the outer scale.`, () => comp.animate({ cur: comp.outerOver(v.min) })]],
    answer: (v) => `${f(v.min)} min at ${f(v.rate, 1)} per hour uses <b>${f(v.rate * v.min / 60, 1)}</b>` },
  tas: { fields: [['cas', 'Calibrated airspeed', 'kt', 150], ['pa', 'Pressure altitude', 'ft', 8000], ['oat', 'OAT', '°C', 0]],
    steps: (v) => [[`In the airspeed window, set ${f(v.oat)} °C over ${f(v.pa)} ft pressure altitude.`, () => comp.animate({ tas: [v.oat, v.pa] })],
      [`Find the calibrated airspeed, ${f(v.cas)}, on the inner scale. True airspeed is above it on the outer scale.`, () => comp.animate({ cur: comp.outerOver(v.cas) })]],
    answer: (v) => `Slide rule: <b>${f(C.tasFromCasSimple(v.cas, v.pa, v.oat))} kt</b>; exact, with compressibility: <b>${f(C.tasFromCas(v.cas, v.pa, v.oat).tas)} kt</b>` },
  da: { fields: [['pa', 'Pressure altitude', 'ft', 5000], ['oat', 'OAT', '°C', 30]],
    steps: (v) => [[`In the airspeed window, set ${f(v.oat)} °C over ${f(v.pa)} ft pressure altitude.`, () => comp.animate({ tas: [v.oat, v.pa] })],
      [`Read density altitude in the density altitude window, at its index.`, () => comp.flashDA()]],
    answer: (v) => `Density altitude <b>${f(C.densityAltitude(v.pa, v.oat))} ft</b>` },
  conv: { fields: [['nm', 'Nautical miles', 'nm', 50]],
    steps: (v) => [[`Turn the inner disc so ${f(v.nm)} (inner) is under the NAUT mark on the outer scale.`, () => comp.animate({ align: [66, v.nm] })],
      [`Read statute miles on the inner scale under the STAT mark, and kilometres under KM.`, () => comp.animate({ cur: 76 })]],
    answer: (v) => `${f(v.nm)} nm = <b>${f(v.nm * 1.15078, 1)} sm</b> = <b>${f(v.nm * 1.852, 1)} km</b>` },
};
const cgSaved = saved.cg = saved.cg || {};
let cgStep = 0;
function cgBuild() {
  const kind = $('cg-kind').value; cgSaved.kind = kind; save();
  const vals = cgSaved[kind] = cgSaved[kind] || {};
  $('cg-fields').innerHTML = CG[kind].fields.map(([k, l, u, d]) => `<div class="field"><label for="cg-${k}">${l}</label><div class="in"><input id="cg-${k}" inputmode="decimal" value="${vals[k] ?? d}"><span class="unit">${u}</span></div></div>`).join('');
  for (const [k] of CG[kind].fields) $('cg-' + k).addEventListener('input', () => { vals[k] = $('cg-' + k).value; save(); cgStep = 0; cgRender(); });
  cgStep = 0; cgRender();
}
function cgRender() {
  const kind = $('cg-kind').value, P = CG[kind];
  const v = Object.fromEntries(P.fields.map(([k]) => [k, num($('cg-' + k).value)]));
  if (!Object.values(v).every(isFinite)) { $('cg-steps').innerHTML = ''; $('cg-answer').textContent = 'Enter the numbers above.'; return; }
  const steps = P.steps(v);
  $('cg-steps').innerHTML = steps.map(([t], i) => `<li class="${i < cgStep ? 'done' : i === cgStep ? 'now' : ''}">${t}${i === cgStep ? ` <button data-step="${i}">Show me</button>` : ''}</li>`).join('');
  $('cg-answer').innerHTML = (cgStep >= steps.length ? 'Check: ' + P.answer(v) + ' ' : '') + '<button id="cg-restart">Start over</button>';
  for (const b of $('cg-steps').querySelectorAll('[data-step]')) b.addEventListener('click', () => { if (!comp) show('comp'); steps[+b.dataset.step][1](); cgStep++; cgRender(); });
  $('cg-restart').addEventListener('click', () => { cgStep = 0; cgRender(); });
}
$('cg-kind').value = cgSaved.kind && CG[cgSaved.kind] ? cgSaved.kind : 'time';
$('cg-kind').addEventListener('change', cgBuild);
cgBuild();

show(TABS.includes(saved.tab) ? saved.tab : 'calc');

// ---------------------------------------------------------------- flight sim bridge (when opened inside the sim)
// The sim answers 'e6b:want' with a snapshot of its instruments; nothing else is shared.
function fill(d) {
  if (!d) return;
  const r = (x, n = 0) => (isFinite(x) ? +x.toFixed(n) : null);
  const pa = isFinite(d.altFt) && isFinite(d.baroInHg) ? Math.round(C.pressureAltitude(d.altFt, d.baroInHg) / 10) * 10 : null;
  const wd = d.wind ? r(d.wind.dir) || 360 : 0, wk = d.wind ? r(d.wind.kt) : 0;
  cardApi.wind.set({ course: r(d.trkTrue) || 360, tas: r(d.tasKt), windDir: wd, windKt: wk, var: r(d.magvar, 1) });
  cardApi.findwind.set({ heading: r(d.hdgTrue) || 360, tas: r(d.tasKt), track: r(d.trkTrue) || 360, gs: r(d.gsKt) });
  cardApi.tsd.set({ gs: r(d.gsKt) });
  cardApi.fuel.set({ gs: r(d.gsKt) });
  cardApi.alt.set({ ind: isFinite(d.altFt) ? Math.round(d.altFt / 10) * 10 : null, setting: r(d.baroInHg, 2), oat: r(d.oatC) });
  cardApi.tas.set({ cas: r(d.iasKt), pa: r(pa), temp: r(d.oatC), tempIs: 'oat' });
  cardApi.cas.set({ pa: r(pa), oat: r(d.oatC), tas: r(d.tasKt), mach: r(d.mach, 2) });
  cardApi.desc.set({ fromFt: r(d.altFt / 100) * 100, gs: r(d.gsKt) });
  cardApi.turn.set({ tas: r(d.tasKt) });
  if (d.wind) cardApi.xwind.set({ windDir: wd, windKt: wk });
  $('fill').textContent = 'Filled ✓'; setTimeout(() => { $('fill').textContent = 'From aircraft'; }, 1500);
}
if (embed) {
  $('fill').addEventListener('click', () => parent.postMessage({ type: 'e6b:want' }, location.origin));
  $('close').addEventListener('click', () => parent.postMessage({ type: 'e6b:close' }, location.origin));
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || (e.code === 'KeyJ' && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))) parent.postMessage({ type: 'e6b:close' }, location.origin);
  });
  addEventListener('message', (e) => { if (e.origin === location.origin && e.data && e.data.type === 'e6b:data') fill(e.data.data); });
}

// ---------------------------------------------------------------- offline / install
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
