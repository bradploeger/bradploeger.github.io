// Flight Sim: wires the world (terrain, airports, airspace, traffic, sky), the aircraft and the instruments together.
import { exteriorLights } from './lights.js';
import * as THREE from 'three';
import { planetFloor } from './curve.js';   // patches three's shaders for Earth curvature: keep it first
import { lookupAirport, airportsNear } from '../../../tools/airspace/core/faa.js';
import { fetchMetar } from '../../../tools/airspace/core/weather.js';
import { W, setOrigin, toXZ, toLL } from './world.js';
import { Terrain } from './terrain.js';
import { Airports, lineUp } from './airports.js';
import { Airspace, COLORS } from './airspace.js';
import { Traffic } from './traffic.js';
import { Skies } from './sky/skies.js';
import { LiveWeather } from './weather/live.js';
import { WindsAloft, sample } from './weather/aloft.js';
import { Hud } from './hud.js';
import { Input, KEYS_HELP } from './input.js';
import { KT } from './fdm.js';
import { createDynamics } from './sim/dynamics.js';
import { atmosphere } from './atmos.js';
import { AIRCRAFT, AIRCRAFT_LIST } from './aircraft/index.js';
import { Cockpit } from './cockpit/cockpit.js';
import { Atc } from './atc.js';
import { Radios, norm360 } from './radio.js';
import { RadioPanel } from './panel.js';
import { MovingMap } from './map.js';
import { fmtMHz } from '../../../tools/airspace/core/frequencies.js';
import { newState, ecef } from './sim/state.js';
import { E6BOverlay } from './e6b.js';
import { Buildings } from './scenery/buildings.js';
import { Airfield } from './scenery/airfield.js';

const $ = (id) => document.getElementById(id);
const M_PER_FT = 0.3048, R2D = 180 / Math.PI, HPA_PER_INHG = 33.8639;

// ------------------------------------------------------------ renderer and scene
const renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.55;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(65, 1, 0.25, 1.3e6);
const terrain = new Terrain(scene);
const airports = new Airports(scene, terrain);
const airfield = new Airfield(scene, terrain, airports);
const buildings = new Buildings(scene, terrain);
const airspace = new Airspace(scene, terrain);
const traffic = new Traffic(scene);
const skies = new Skies(scene, renderer);
const liveWx = new LiveWeather(), aloft = new WindsAloft();
const floor = planetFloor(scene);
const hud = new Hud($('hud'));
const input = new Input($('scene'));
const radios = new Radios();
const atc = new Atc(radios, {
  aircraftId: () => S.kind,
  state: () => S.ac && { x: S.ac.pos.x, z: S.ac.pos.z, onGround: S.ac.onGround, altFt: state.air.altFt, hdgTrue: state.att.hdgTrue, trkTrue: norm360(state.air.trkMag + state.att.magvar), gsKt: state.air.gsKt },
  traffic: () => traffic.alert,
  runwayFor: async (apt) => {
    const icao = apt.icao || (apt.ident && apt.ident.length === 3 ? 'K' + apt.ident : apt.ident);
    let d = null; try { const w = await radios.weather(icao); d = w.m && !w.m.none ? w.m.decoded : null; } catch (e) { /* no weather: still answer */ }
    const id = runwayInUse(apt, d); if (!id) return null;
    const end = apt.runways.flatMap((r) => r.ends).find((e) => e.id === id);
    return { id, end, wind: d && d.wind && d.wind.dir != null ? { dir: d.wind.dir, kt: d.wind.kt } : d && d.wind ? { dir: 0, kt: 0 } : null, altimeter: d && d.hpa ? d.hpa / HPA_PER_INHG : null };
  },
});
const map = new MovingMap(); map.c.style.display = 'none';
let panel = null;
// E6B flight computer overlay: its "From aircraft" button gets this snapshot of the instruments
const e6b = new E6BOverlay(() => S.running ? { iasKt: state.air.iasKt, tasKt: state.air.tasKt, gsKt: state.air.gsKt, mach: state.air.mach, altFt: state.air.altFt,
  baroInHg: state.air.baroInHg, oatC: state.air.oatC, hdgTrue: state.att.hdgTrue, magvar: state.att.magvar, trkTrue: norm360(state.air.trkMag + state.att.magvar),
  wind: state.env.wind } : null);   // wind where the aircraft is (true, from)
e6b.showButton(true);
$('keys').innerHTML = KEYS_HELP.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('');
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); hud.resize(); }
addEventListener('resize', resize); resize();
// a neutral backdrop for the start screen
camera.position.set(0, 1500, 0); camera.lookAt(1000, 1400, -3000);

// ------------------------------------------------------------ state
const S = { apt: null, rwys: [], metar: null, wx: null, ac: null, model: null, kind: AIRCRAFT[localStorage.getItem('flightsim:aircraft')] ? localStorage.getItem('flightsim:aircraft') : 'C150', config: null, cockpit: null, overlay: false, spawn: null, view: 'cockpit', paused: false, running: false,
  areaCenter: null, areaBusy: false, status: null, statusAt: 0, chase: null, help: false };
const status = (t, err) => { $('status').textContent = t || ''; $('status').style.color = err ? 'var(--bad)' : 'var(--warn)'; };
const loading = (t) => { $('loading').style.display = t ? 'block' : 'none'; $('loading').textContent = t || ''; };

// ------------------------------------------------------------ start screen
const fmtRwy = (r, e) => `${e.id || '?'}  ·  ${Math.round(r.len / M_PER_FT).toLocaleString()} × ${Math.round(r.wid / M_PER_FT)} ft  ·  ${(r.surf || '').toLowerCase() || 'surface ?'}  ·  heading ${String(Math.round(e.hdg)).padStart(3, '0')}° true`;
async function findAirport() {
  const q = $('where').value.trim(); if (!q) return;
  status('Looking up ' + q.toUpperCase() + '…'); $('go').disabled = true; $('rwy').disabled = true;
  try {
    const a = await lookupAirport(q);
    if (!a) { status('No US airport matches “' + q + '”. Try an identifier like KHPN.', true); return; }
    const near = await airportsNear(a.LATITUDE, a.LONGITUDE, 5);
    const apt = near.find((x) => x.gid === a.GLOBAL_ID) || near.find((x) => x.ident === a.IDENT);
    if (!apt || !apt.runways.length) { status('Found ' + (a.ICAO_ID || a.IDENT) + ', but the FAA data has no runways for it. Try another airport.', true); return; }
    S.apt = apt; S.near = near;
    const icao = apt.icao || (apt.ident.length === 3 ? 'K' + apt.ident : apt.ident);
    $('apt-info').innerHTML = `<b style="color:var(--fg)">${apt.id}</b> · ${apt.name} · ${apt.city} · elevation ${Math.round(apt.elev).toLocaleString()} ft<div class="metar">Getting weather…</div>`;
    S.metar = await fetchMetar(icao);
    const d = S.metar && !S.metar.none ? (S.metar.decoded || null) : null;
    S.wx = d;
    $('apt-info').querySelector('.metar').textContent = S.metar && S.metar.raw ? S.metar.raw : 'No current weather report for this field; calm winds and standard pressure.';
    // runway ends, best headwind first
    const wind = d && d.wind && d.wind.dir != null ? d.wind : null;
    const ends = [];
    apt.runways.forEach((r, ri) => r.ends.forEach((e, ei) => ends.push({ r, ri, ei, e, head: wind ? Math.cos((wind.dir - e.hdg) * Math.PI / 180) * wind.kt : 0 })));
    ends.sort((a, b) => b.head - a.head || b.r.len - a.r.len);
    S.rwys = ends;
    $('rwy').innerHTML = ends.map((x, i) => `<option value="${i}">${fmtRwy(x.r, x.e)}${i === 0 && wind ? '  (into the wind)' : ''}</option>`).join('');
    $('rwy').disabled = false; $('go').disabled = false; status('');
    localStorage.setItem('flightsim:where', q);
  } catch (e) { status('Lookup failed: ' + e.message, true); }
}
// the hangar: aircraft and their panel configurations
const SOON = [];
function hangar() {
  $('aircraft').innerHTML = AIRCRAFT_LIST.map((id) => `<button data-id="${id}" aria-pressed="${id === S.kind}">${AIRCRAFT[id].name}<small>${AIRCRAFT[id].sub}</small></button>`).join('')
    + SOON.map(([n, w]) => `<button disabled>${n}<small>${w}</small></button>`).join('');
  const def = AIRCRAFT[S.kind], saved = localStorage.getItem('flightsim:config:' + S.kind);
  $('config').innerHTML = def.configs.map((c) => `<option value="${c.id}"${c.id === saved ? ' selected' : ''}>${c.name}</option>`).join('');
  S.config = $('config').value;
}
$('aircraft').addEventListener('click', (e) => { const b = e.target.closest('button[data-id]'); if (!b) return; S.kind = b.dataset.id; localStorage.setItem('flightsim:aircraft', S.kind); hangar(); });
$('config').addEventListener('change', () => { S.config = $('config').value; localStorage.setItem('flightsim:config:' + S.kind, S.config); });
hangar();
$('find').onclick = findAirport;
$('where').addEventListener('keydown', (e) => { if (e.key === 'Enter') findAirport(); });
$('go').onclick = () => start().catch((e) => { console.error(e); status('Could not start: ' + e.message, true); loading(null); });
const hashWhere = decodeURIComponent(location.hash.slice(1));
$('where').value = hashWhere || localStorage.getItem('flightsim:where') || 'KHPN';
findAirport();

// ------------------------------------------------------------ starting a flight
async function start() {
  const pick = S.rwys[+$('rwy').value || 0]; if (!pick) return;
  $('go').disabled = true;
  const apt = S.apt, fieldM = apt.elev * M_PER_FT;
  setOrigin(apt.lat, apt.lon);
  airports.set(S.near);
  const d = S.wx;
  S.atmo = { qnhHpa: d && d.hpa ? d.hpa : 1013.25, tempC: d && d.tempC != null ? d.tempC : null, fieldM, tAt: tempAt };
  // the departure field's report to start with; then the reports around the aircraft as it flies (see wxTick)
  S.cur = d ? { station: apt.id, raw: S.metar.raw, visMi: d.visMi, visPlus: d.visPlus, clouds: (d.clouds || []).filter((c) => c.ft != null).map((c) => ({ ...c, baseM: fieldM + c.ft * M_PER_FT })) } : null;
  skies.setWeather(S.cur);
  skies.setTimeOfDay($('tod').value, apt.lat, apt.lon);
  S.windBase = d && d.wind ? { dir: d.wind.dir ?? 0, kt: d.wind.dir == null ? 0 : d.wind.kt, gust: d.wind.gust || null } : { dir: 0, kt: 0, gust: null };
  S.col = null; aloft.refresh(apt.lat, apt.lon).then(() => { S.col = aloft.column(apt.lat, apt.lon); });
  S.spawn = { apt, r: pick.r, ei: pick.ei };
  const sp = lineUp(apt, pick.r, pick.ei);
  // wait for the ground under the runway
  $('start').style.display = 'none';
  const t0 = performance.now();
  const cam = new THREE.Vector3(sp.x, sp.elevM + 2, sp.z);
  while (!terrain.readyAt(sp.x, sp.z) && performance.now() - t0 < 30000) {
    terrain.update(cam); loading('Loading terrain and imagery… ' + terrain.pending() + ' tiles to go');
    await new Promise((r) => setTimeout(r, 150));
  }
  loading(null);
  newAircraft();
  S.running = true;
  setupRadios(apt);
  // the rest of the world loads while you fly
  S.areaCenter = { lat: apt.lat, lon: apt.lon };
  loadArea(apt.lat, apt.lon, apt.elev, true);
  traffic.start(() => { const ll = toLL(S.ac.pos.x, S.ac.pos.z); return ll; });
}
function newAircraft() {
  const def = AIRCRAFT[S.kind], ac = createDynamics(def.fdm);
  ac.ground = (x, z) => { const h = terrain.heightAt(x, z); const rs = airports.surfaceAt(x, z); return { h: h == null ? S.spawn.apt.elev * M_PER_FT : h, surface: rs === 'grass' && airfield.paved(x, z) ? 'paved' : rs }; };
  ac.wind = windAt; ac.wx = S.atmo;
  const sp = lineUp(S.spawn.apt, S.spawn.r, S.spawn.ei);
  const h = terrain.heightAt(sp.x, sp.z);
  ac.place(sp.x, h == null ? sp.elevM : h, sp.z, sp.hdg);
  ac.ctl.parking = true;
  const to = def.fdm.takeoff || { flaps: 1, trim: 0.15 };
  ac.flapPos = to.flaps;
  input.throttle = 0; input.trim = to.trim; input.flaps = to.flaps; input.parking = true; input.gear = 1; input.spoilers = 0; input.axes.pitch = input.axes.roll = input.axes.yaw = 0;
  if (S.model) scene.remove(S.model);
  S.model = def.model(); scene.add(S.model); S.lights = exteriorLights(S.model, def.fdm);
  // the cockpit for the chosen panel configuration
  const cfgId = S.config || localStorage.getItem('flightsim:config:' + def.id), conf = def.configs.find((c) => c.id === cfgId) || def.configs[0];
  if (S.cockpit) scene.remove(S.cockpit.group);
  S.cockpit = new Cockpit(def, conf); scene.add(S.cockpit.group); S.configName = conf.name;
  S.ac = ac; S.def = def; S.chase = null; S.fuelLb = null; S.fuelT = 0; S.oilT = null;
}
async function loadArea(lat, lon, refFt, first) {
  if (S.areaBusy) return; S.areaBusy = true;
  try {
    const [apts] = await Promise.all([
      airports.loadAround(lat, lon, 70).catch((e) => { console.warn('airports', e); return []; }),
      airspace.loadAround(lat, lon, refFt, 120).catch((e) => console.warn('airspace', e)),
    ]);
    S.areaCenter = { lat, lon };
    // frequencies for the nearest airports, and the navaids around
    const [x0, z0] = toXZ(lat, lon);
    const near = airports.list.map((a) => { const [x, z] = toXZ(a.lat, a.lon); return { a, d: Math.hypot(x - x0, z - z0) }; }).sort((p, q) => p.d - q.d).slice(0, 14);
    radios.loadNavaids(lat, lon, 150);
    for (const { a } of near) await radios.loadAirport(a);
  } finally { S.areaBusy = false; }
}
// ------------------------------------------------------------ radios
async function setupRadios(apt) {
  if (!panel) panel = new RadioPanel(radios, { directTo, approach, nearby, atc });
  panel.el.style.display = ''; map.c.style.display = map.on ? 'block' : 'none';
  const { rows } = await radios.loadAirport(apt);
  const pick = (re) => (rows.find((r) => re.test(r.kind)) || {}).mhz || 0;
  radios.com[0].act = pick(/ATIS|AWOS/) || pick(/Tower|CTAF/); radios.com[0].stby = pick(/Ground|CTAF|UNICOM/) || pick(/Tower/);
  radios.com[1].act = pick(/Tower|CTAF|UNICOM/); radios.com[1].stby = pick(/Approach|Departure/);
  await radios.loadNavaids(apt.lat, apt.lon, 150);
  const vors = nearby().navs;
  if (vors[0]) { radios.nav[0].act = vors[0].n.mhz; radios.nav[0].obs = Math.round(norm360(vors[0].brg + 180 - radios.magvarAt(apt.lat, apt.lon))); }
  if (vors[1]) radios.nav[1].stby = vors[1].n.mhz;
  radios.changed();
}
// the runway in use for an ATIS: the end most into the wind
function runwayInUse(apt, d) {
  if (!apt.runways.length) return null;
  const w = d && d.wind && d.wind.dir != null ? d.wind : { dir: 0, kt: 0 };
  let best = null, bs = -Infinity;
  for (const r of apt.runways) for (const e of r.ends) { const sc = Math.cos((w.dir - e.hdg) / R2D) * w.kt + r.len / 1e5; if (sc > bs) { bs = sc; best = e.id; } }
  return best;
}
function nearby() {
  const p = S.ac ? S.ac.pos : { x: 0, z: 0 };
  const apts = [...radios.stations.values()].map((st) => { const [x, z] = toXZ(st.apt.lat, st.apt.lon); return { ...st, nm: Math.hypot(x - p.x, z - p.z) / 1852 }; })
    .filter((x) => x.nm < 50).sort((a, b) => a.nm - b.nm).slice(0, 10);
  const navs = radios.navaids.filter((n) => n.mhz && n.kind !== 'NDB').map((n) => { const [x, z] = toXZ(n.lat, n.lon); return { n, nm: Math.hypot(x - p.x, z - p.z) / 1852, brg: Math.atan2(p.x - x, -(p.z - z)) * R2D }; })
    .filter((x) => x.nm < 90).sort((a, b) => a.nm - b.nm).slice(0, 10);
  return { apts, navs };
}
async function directTo(q) {
  const id = q.toUpperCase().trim();
  let apt = airports.list.find((a) => [a.id, a.ident, a.icao].includes(id) || (id.length === 4 && id[0] === 'K' && a.ident === id.slice(1)));
  if (!apt) {
    const nav = radios.navaids.find((n) => n.id === id);
    if (nav) { radios.directTo({ id: nav.id, name: nav.name + ' ' + nav.kind, lat: nav.lat, lon: nav.lon }, S.ac.pos); return true; }
    try {
      const a = await lookupAirport(id); if (!a) return false;
      const list = await airportsNear(a.LATITUDE, a.LONGITUDE, 5);
      apt = list.find((x) => x.gid === a.GLOBAL_ID) || list[0]; if (!apt) return false;
      airports.set(list); radios.loadAirport(apt);
    } catch (e) { return false; }
  }
  radios.directTo({ id: apt.id, name: apt.name, lat: apt.lat, lon: apt.lon, elevFt: apt.elev, apt }, S.ac.pos);
  return true;
}
function approach(v) {
  const wp = radios.gps.wp; if (!wp || !wp.apt) return;
  const [ri, ei] = v.split('|').map(Number), rw = wp.apt.runways[ri], e = rw && rw.ends[ei]; if (!e) return;
  radios.directTo({ ...wp, lat: e.at.lat, lon: e.at.lon, approach: { rwy: e.id, hdg: e.hdg } }, S.ac.pos);
}

// ------------------------------------------------------------ wind and temperature
// Near the ground: the surface wind from the nearby METARs, stronger with height, with gusts. From about 100 m up
// it blends into the forecast winds aloft (weather/aloft.js), all the way up through the jet stream to 100,000 ft.
let gustPhase = 0;
function windAt(p) {
  const w = S.windBase, g = terrain.heightAt(p.x, p.z) ?? (S.atmo ? S.atmo.fieldM : 0), agl = Math.max(1, p.y - g);
  let sx = 0, sz = 0;
  if (w && w.kt) {
    let kt = w.kt * Math.min(1.6, Math.pow(agl / 10, 0.143));
    if (w.gust) kt += (w.gust - w.kt) * Math.max(0, Math.sin(gustPhase * 0.7) * Math.sin(gustPhase * 0.31 + 1)) * Math.max(0, 1 - agl / 900);
    const to = (w.dir + 180) * Math.PI / 180, ms = kt * KT; sx = Math.sin(to) * ms; sz = -Math.cos(to) * ms;
  } else if (!w && S.col && S.col.sfc) { sx = S.col.sfc.u * 1.3; sz = -S.col.sfc.v * 1.3; }
  const c = S.col; if (!c) return [sx, 0, sz];
  const a = sample(c.levels, Math.max(p.y, g + 900)), t = Math.max(0, Math.min(1, (agl - 100) / 800));
  return [sx + (a.u - sx) * t, 0, sz + (-a.v - sz) * t];
}
// air temperature (K) at height h: the METAR temperature with the standard lapse rate near the ground, blending into
// the forecast temperatures aloft (so OAT, true airspeed and Mach match the real air at altitude)
function tempAt(h) {
  const A = S.atmo, f = A.fieldM || 0, base = A.tempC != null ? A.tempC + 273.15 - 0.0065 * (h - f) : null;
  const c = S.col, a = c ? sample(c.levels, h) : null;
  if (!a) return base;
  if (base == null) return a.T;
  const t = Math.max(0, Math.min(1, (h - f - 100) / 800));
  return base + (a.T - base) * t;
}
// weather around the aircraft: nearby reports, and the forecast column overhead
function wxTick(ll) {
  liveWx.refresh(ll.lat, ll.lon, airports.list).then(() => {
    const w = liveWx.at(ll.lat, ll.lon); if (!w) return;
    S.cur = w; skies.setWeather(w);
    S.windBase = { dir: w.wind.dir, kt: w.wind.kt, gust: w.wind.gust };
    if (w.hpa) S.atmo.qnhHpa = w.hpa;
    if (w.tempC != null) S.atmo.tempC = w.tempC;
    S.atmo.fieldM = w.fieldM;
  }).catch((e) => console.warn('weather', e));
  aloft.refresh(ll.lat, ll.lon).then(() => { S.col = aloft.column(ll.lat, ll.lon); });
}

// ------------------------------------------------------------ keys
function handleKeys() {
  for (const p of input.takePresses()) {
    switch (p.code) {
      case 'KeyF': input.flaps = p.shift ? Math.max(0, input.flaps - 1) : Math.min(S.def.fdm.aero.flaps.length - 1, input.flaps + 1); break;
      case 'KeyG': if (S.def.fdm.retract) input.gear = input.gear ? 0 : 1; break;
      case 'Slash': if (S.def.fdm.aero.spoiler) input.spoilers = input.spoilers ? 0 : 1; break;
      case 'KeyV': S.view = S.view === 'cockpit' ? 'chase' : 'cockpit'; input.look.yaw = input.look.pitch = 0; S.chase = null; break;
      case 'Space': S.paused = !S.paused; break;
      case 'KeyP': input.parking = !input.parking; break;
      case 'KeyA': airspace.visible = !airspace.visible; airspace.group.visible = airspace.visible; break;
      case 'KeyT': traffic.visible = !traffic.visible; break;
      case 'KeyR': newAircraft(); S.paused = false; atc.reset(); break;
      case 'Digit1': case 'Digit2': case 'Digit3': case 'Digit4': case 'Digit5': { const o = atc.options()[+p.code.slice(5) - 1]; if (o) atc.request(o.id); break; }
      case 'KeyH': $('help').classList.toggle('on'); break;
      case 'KeyN': radios.cdi = ({ GPS: 'NAV1', NAV1: 'NAV2', NAV2: 'GPS' })[radios.cdi]; radios.changed(); break;
      case 'KeyO': { const i = radios.cdi === 'NAV2' ? 1 : 0; radios.nav[i].obs = norm360(radios.nav[i].obs + (p.shift ? -5 : 5)); radios.changed(); break; }
      case 'KeyM': map.toggle(); break;
      case 'KeyZ': map.zoom(-1); break;
      case 'KeyX': map.zoom(1); break;
      case 'KeyC': if (panel) panel.toggle(); break;
      case 'KeyK': radios.muted = !radios.muted; break;
      case 'KeyI': S.overlay = !S.overlay; break;
      case 'KeyJ': e6b.toggle(); break;
      case 'KeyU': buildings.setEnabled(!buildings.enabled); break;
      case 'KeyL': skies.stepHours(p.shift ? -1 : 1); break;
    }
  }
}

// ------------------------------------------------------------ frame
const clock = { last: performance.now(), terr: 0, air: 0 };
const tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), eul = new THREE.Euler();
const state = newState();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - clock.last) / 1000); clock.last = now;
  if (!S.running) { renderer.render(scene, camera); return; }
  const ac = S.ac;
  input.update(dt); handleKeys();
  // controls -> aircraft
  Object.assign(ac.ctl, { pitch: input.axes.pitch, roll: input.axes.roll, yaw: input.axes.yaw, throttle: input.throttle, flaps: input.flaps, brakes: input.brakes, parking: input.parking, trim: input.trim, gear: input.gear, spoilers: input.spoilers });
  if (!S.paused && !ac.crashed) {
    gustPhase += dt;
    const n = Math.ceil(dt / (1 / 240)), h = dt / n;
    for (let i = 0; i < n; i++) ac.step(h);
  }
  // floating origin: re-center when far from it
  if (Math.hypot(ac.pos.x, ac.pos.z) > 25000) {
    const ll = toLL(ac.pos.x, ac.pos.z);
    // true north here, as the old projection draws it; the new projection draws it straight up, so turn the
    // aircraft and its velocity by the difference (meridians converge: this matters on long fast legs)
    const [nx, nz] = toXZ(ll.lat + 0.01, ll.lon), conv = Math.atan2(nx - ac.pos.x, -(nz - ac.pos.z));
    setOrigin(ll.lat, ll.lon);
    const [x, z] = toXZ(ll.lat, ll.lon); ac.pos.x = x; ac.pos.z = z;
    const qc = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), conv);
    ac.quat.premultiply(qc); ac.vel.applyQuaternion(qc);
    S.chase = null;
  }
  // more of the world when far from where it was loaded
  const ll = toLL(ac.pos.x, ac.pos.z);
  if (S.areaCenter && !S.areaBusy) {
    const [cx, cz] = toXZ(S.areaCenter.lat, S.areaCenter.lon);
    if (Math.hypot(ac.pos.x - cx, ac.pos.z - cz) > 40000) { const nearest = airports.nearest(ac.pos.x, ac.pos.z); loadArea(ll.lat, ll.lon, nearest ? nearest.apt.elev : S.spawn.apt.elev); }
  }
  // model and camera
  S.model.position.copy(ac.pos); S.model.quaternion.copy(ac.quat);
  if (S.model.userData.prop) S.model.userData.prop.rotation.z += dt * (8 + 180 * ac.eng.n);
  if (S.model.userData.gear) S.model.userData.gear(ac.gearPos);
  if (S.model.userData.rotor) { S.model.userData.rotor.rotation.y += dt * 41.3 * 0.25; S.model.userData.tailRotor.rotation.x += dt * 41.3 * 1.2; }   // shown slower than real, to read as spinning
  placeCamera(dt);
  skies.follow(camera.position, ll, dt, S.view === 'cockpit' ? [S.cockpit.group, S.model] : [S.model], camera); floor.follow(camera.position);
  clock.wx = (clock.wx || 0) + dt; if (clock.wx > 2) { clock.wx = 0; wxTick(ll); }
  clock.terr += dt; if (clock.terr > 0.2) { clock.terr = 0; terrain.update(camera.position); }
  clock.scen = (clock.scen || 0) + dt;
  if (clock.scen > 0.5) { clock.scen = 0; const g = terrain.heightAt(camera.position.x, camera.position.z); buildings.update(camera.position, camera.position.y - (g ?? 0)); airfield.update(ac.pos.x, ac.pos.z); }
  traffic.update(Date.now(), ac.pos, (x, z) => terrain.heightAt(x, z));
  clock.air += dt; if (clock.air > 0.5) { clock.air = 0; S.status = airspace.status(ac.pos.x, ac.pos.z, ac.pos.y, ac.vel); }
  clock.rad = (clock.rad || 0) + dt; if (clock.rad > 0.25) { clock.rad = 0; radios.update(ac.pos, runwayInUse); atc.update(); }
  const inst = buildState(ll);
  inst.t += dt;
  const inside = S.view === 'cockpit';
  S.cockpit.group.visible = inside;
  if (inside) { S.cockpit.group.position.copy(ac.pos); S.cockpit.group.quaternion.copy(ac.quat); S.cockpit.update(inst, { ac, airspace, airports, radios, traffic, mapRange: map.range }, dt); }
  renderer.render(scene, camera);
  hud.draw(inst, dt, { strip: !inside || S.overlay });
  map.draw(dt, { ac, airspace, airports, radios, traffic, hdgTrue: inst.att.hdgTrue, gps: true, size: Math.round(Math.min(260, Math.max(180, innerWidth * 0.2))) });
}
function placeCamera(dt) {
  const ac = S.ac;
  if (S.lights) S.lights.update(state, performance.now() / 1000, S.view === 'cockpit');
  const inside = S.view === 'cockpit';
  for (const m of S.model.children) { if (m.userData.exterior && !m.isSprite) m.visible = !inside; if (m.userData.interior) m.visible = inside && ac.eng.n > 0.05; }
  if (inside) {
    const eye = tmpV.set(...S.def.fdm.eye).applyQuaternion(ac.quat).add(ac.pos);
    camera.position.copy(eye);
    eul.set(input.look.pitch - (S.overlay ? 0.08 : (S.def.cockpit.viewPitch ?? 0.14)), input.look.yaw, 0, 'YXZ');
    camera.quaternion.copy(ac.quat).multiply(tmpQ.setFromEuler(eul));
    camera.near = 0.03;
  } else {
    const f = ac.forward(new THREE.Vector3()); const hdg = Math.atan2(f.x, -f.z);
    const yaw = hdg + Math.PI + input.look.yaw, k = Math.max(1, S.def.fdm.wing.b / 11), dist = 16 * k, up = (4 + input.look.pitch * 10) * k;
    const want = new THREE.Vector3(ac.pos.x + Math.sin(yaw) * dist, ac.pos.y + up, ac.pos.z - Math.cos(yaw) * dist);
    if (!S.chase) S.chase = want.clone(); else S.chase.lerp(want, 1 - Math.exp(-dt * 4));
    const g = terrain.heightAt(S.chase.x, S.chase.z); if (g != null && S.chase.y < g + 2) S.chase.y = g + 2;
    camera.position.copy(S.chase); camera.up.set(0, 1, 0); camera.lookAt(ac.pos.x, ac.pos.y + 1, ac.pos.z);
    camera.near = 0.5;
  }
  camera.updateProjectionMatrix();
}

// ------------------------------------------------------------ instrument readings
function buildState(ll) {
  const ac = S.ac, o = ac.out, cfg = S.def.fdm;
  const f = ac.forward(new THREE.Vector3()), right = new THREE.Vector3(1, 0, 0).applyQuaternion(ac.quat), up = new THREE.Vector3(0, 1, 0).applyQuaternion(ac.quat);
  const pitch = Math.asin(Math.max(-1, Math.min(1, f.y)));
  const bank = Math.atan2(right.y, up.y);
  const hdgTrue = (Math.atan2(f.x, -f.z) * R2D + 360) % 360, magvar = radios.magvarAt(ll.lat, ll.lon);
  const hdg = norm360(hdgTrue - magvar);
  const gs = Math.hypot(ac.vel.x, ac.vel.z) / KT;
  const trk = gs > 2 ? norm360(Math.atan2(ac.vel.x, -ac.vel.z) * R2D - magvar) : hdg;
  const qi = ac.quat.clone().invert(), vb = ac.vel.clone().applyQuaternion(qi);
  const atm = atmosphere(ac.pos.y, S.atmo);
  const w = windAt(ac.pos), wkt = Math.hypot(w[0], w[2]) / KT;
  const e = cfg.engine, n = ac.eng.n;
  const rpm = e.rpmIdle + (e.rpmMax - e.rpmIdle) * Math.min(1, n * 1.8 + o.ias / 160);
  const pIn = atm.p / 100 / HPA_PER_INHG;
  const agl = (ac.pos.y - (ac.ground ? ac.ground(ac.pos.x, ac.pos.z).h : 0)) / M_PER_FT - 3.5;
  const flaps = cfg.aero.flaps;
  // airspace pills
  const st = S.status, pills = [];
  if (st) {
    for (const v of st.inside.slice(0, 3)) pills.push({ text: (v.layer === 'TFR' ? 'IN TFR ' + v.tfr.id : v.layer === 'PR' ? 'IN ' + v.name : v.sub + ' · ' + v.name) + '  ' + v.lo.tag + '–' + v.hi.tag, color: COLORS[v.layer], warn: v.layer === 'TFR' || v.layer === 'PR' });
    if (!st.inside.some((v) => ['B', 'C', 'D', 'E'].includes(v.layer))) pills.unshift({ text: st.classA ? 'Class A (IFR only)' : 'Class E / G', color: '#9fb3c8' });
    if (st.ahead) pills.push({ text: 'Entering ' + (st.ahead.v.layer === 'TFR' ? 'TFR ' + st.ahead.v.tfr.id : st.ahead.v.sub + ' · ' + st.ahead.v.name) + ' in ' + st.ahead.s + ' s', color: COLORS[st.ahead.v.layer], warn: ['TFR', 'PR', 'B'].includes(st.ahead.v.layer) });
  }
  // transponder: required in Class B and C, inside the Mode C veil and above 10,000 ft
  const needX = st && (st.inside.some((v) => ['B', 'C', 'VEIL'].includes(v.layer)) || st.ft > 10000);
  const xpdrWarn = needX && radios.xpdr.mode !== 'ALT';
  if (xpdrWarn) pills.unshift({ text: 'Transponder required: set ALT', color: '#ff5b4f', warn: true });
  // course deviation source
  let nav = null; const fmtT = (s) => s == null ? '--:--' : Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  if (radios.cdi === 'GPS') {
    const g = radios.gpsSolution(ac.pos, ac.vel, magvar);
    nav = g ? { src: 'GPS', needle: g.needle, gsNeedle: g.gsNeedle, crs: g.dtk, distNm: g.dist, line: `GPS ${g.approach ? 'APPR ' + g.id + ' RWY ' + g.approach : g.id}  DTK ${String(Math.round(g.dtk)).padStart(3, '0')}°  ${g.dist.toFixed(1)} NM  ETE ${fmtT(g.ete)}` }
      : { src: 'GPS', needle: null, line: 'GPS  no destination: type one in the radio panel' };
  } else {
    const i = radios.cdi === 'NAV2' ? 1 : 0, r = radios.nav[i], v = radios.navSolution(i, ac.pos);
    nav = v && v.vor ? { src: radios.cdi, needle: v.needle, toFrom: v.from ? 'FR' : 'TO', crs: r.obs, distNm: v.dme, line: `${radios.cdi} ${v.id} ${fmtMHz(r.act)}  CRS ${String(Math.round(r.obs)).padStart(3, '0')}°  R-${String(Math.round(v.radial)).padStart(3, '0')}${v.dme != null ? '  DME ' + v.dme.toFixed(1) : ''}` }
      : { src: radios.cdi, needle: null, line: `${radios.cdi} ${r.act ? fmtMHz(r.act) : '---'}  CRS ${String(Math.round(r.obs)).padStart(3, '0')}°${v && v.dme != null ? '  DME ' + v.dme.toFixed(1) : ''}` };
  }
  // top-left info
  const near = airports.nearest(ac.pos.x, ac.pos.z);
  const info = [S.spawn.apt.id + ' · ' + S.spawn.apt.name + ' · runway ' + (S.spawn.r.ends[S.spawn.ei].id || '')];
  const raw = S.cur && S.cur.raw ? S.cur.raw : S.metar && S.metar.raw; if (raw) info.push(raw.length > 80 ? raw.slice(0, 80) + '…' : raw);
  if (near) info.push('Nearest ' + near.apt.id + ' ' + (near.dist / 1852).toFixed(1) + ' nm · ' + ll.lat.toFixed(3) + ', ' + ll.lon.toFixed(3) + (traffic.err ? ' · traffic: ' + traffic.err : ''));
  const t = traffic.alert, st0 = state;
  st0.vehicle.id = S.kind; st0.vehicle.name = cfg.name; st0.vehicle.grossLb = cfg.mass * 2.20462; st0.vehicle.dynamics = cfg.kind || 'fixed';
  Object.assign(st0.pos, { lat: ll.lat, lon: ll.lon, altM: ac.pos.y, ecef: ecef(ll.lat, ll.lon, ac.pos.y) }); Object.assign(st0.pos.local, { x: ac.pos.x, y: ac.pos.y, z: ac.pos.z });
  Object.assign(st0.att, { pitch, bank, hdgTrue, hdgMag: hdg, magvar, turnRate: -(ac.omega.y || 0) * R2D, fpmX: Math.atan2(vb.x, -vb.z), fpmY: Math.atan2(vb.y, Math.max(0.1, -vb.z)) });
  Object.assign(st0.air, { iasKt: o.ias / KT || 0, tasKt: Math.hypot(vb.x, vb.y, vb.z) / KT, gsKt: gs, trkMag: trk, vsFpm: ac.vel.y / M_PER_FT * 60, altFt: ac.pos.y / M_PER_FT,
    baroInHg: (S.atmo.qnhHpa || 1013.25) / HPA_PER_INHG, oatC: atm.T - 273.15, alpha: o.alpha || 0, slip: -o.beta || 0, g: o.load || 1, aglFt: agl, stall: !!(o.stall && !ac.onGround), overspeed: o.ias / KT > cfg.limits.vne || (cfg.limits.mmo && o.mach > cfg.limits.mmo) || (cfg.limits.citMax && atm.T * (1 + 0.2 * o.mach * o.mach) - 273.15 > cfg.limits.citMax),
    mach: o.mach || 0, citC: atm.T * (1 + 0.2 * (o.mach || 0) ** 2) - 273.15 });
  if (e.type === 'turboshaft') {
    // governed turbine: rotor and power turbine at 100%, torque and TOT follow the power drawn
    st0.engines.length = 1; const tq = (o.torque || 0) * 100;
    st0.engines[0] = { type: 'turboshaft', n, tqPct: tq, tot: e.totIdle + (e.totMax - e.totIdle) * Math.pow(Math.min(1.1, tq / 100), 1.3) + (atm.T - 288) * 0.8, totMax: e.totMax,
      ffPph: 70 + 1.1 * Math.max(0, tq), ng: e.ngIdle + (e.ngMax - e.ngIdle) * Math.min(1, tq / 100), nr: ac.nr * 100 * (o.droop ? 0.97 : 1), n2: 100 * (o.droop ? 0.97 : 1) };
  } else if (e.type === 'jet') {
    // turbofans: N1 follows the spool, ITT/EGT and fuel flow follow the thrust
    st0.engines.length = e.count || 1;
    const n1 = e.n1Idle + (e.n1Max - e.n1Idle) * Math.pow(n, 0.75), per = o.thrustPer || 0;
    for (let i = 0; i < st0.engines.length; i++) st0.engines[i] = { type: 'jet', n, n1, n1Max: e.n1Max, itt: e.ittIdle + (e.ittMax - e.ittIdle) * Math.pow(n, 1.3) + (atm.T - 288) * 0.6,
      ittMax: e.ittMax, ittLabel: e.egtLabel || 'ITT', ffPph: Math.max(e.staticThrust * 0.012, per / 4.448 * e.tsfc), thrustPct: per / e.staticThrust * 100 };
  } else {
    st0.engines.length = 1;
    st0.engines[0] = { type: 'piston', rpm, mapInHg: Math.max(8, 10 + (pIn - 0.8 - 10) * n), powerPct: (o.power || 0) / e.powerW * 100, n, rpmMax: e.rpmMax, rpmIdle: e.rpmIdle,
      ffPph: rpm > 300 ? Math.max(10, (o.power || 0) / 745.7 * 0.45) : 0 };
  }
  // oil pressure and temperature (91.205(b)(5),(7)) and the generator/alternator (91.205(d)(6)): simple models that
  // follow engine speed and power; oil temperature warms and cools with a lag
  { const dt = Math.min(0.2, S.sysT ? (performance.now() - S.sysT) / 1000 : 0); S.sysT = performance.now();
    if (!S.oilT) S.oilT = [];
    st0.engines.forEach((x, i) => {
      const run = x.type === 'piston' ? x.rpm > (x.rpmIdle || 600) * 0.6 : x.type === 'jet' ? x.n1 > 18 : (x.ng || 0) > 40;
      const load = x.type === 'piston' ? (x.powerPct || 0) / 100 : x.type === 'jet' ? x.n : Math.min(1, (x.tqPct || 0) / 100);
      const amb = atm.T - 273.15, tgt = run ? (x.type === 'piston' ? 70 + 35 * load : 55 + 45 * load) + amb * 0.2 : amb;
      if (S.oilT[i] == null) S.oilT[i] = run ? tgt : amb;   // a running engine has been warmed up on the ground
      S.oilT[i] += (tgt - S.oilT[i]) * Math.min(1, dt / 90);
      x.running = run; x.oilTempC = S.oilT[i];
      x.oilPsi = run ? (x.type === 'piston' ? 25 + 50 * Math.min(1, x.rpm / (x.rpmMax || 2700)) : x.type === 'jet' ? 30 + 40 * load : 90 + 20 * load) : 0;
    });
    const anyRun = st0.engines.some((x) => x.running), nom = cfg.busV || 28;
    st0.systems.elec = { volts: anyRun ? nom * 1.01 : nom * 0.86, amps: anyRun ? 8 + 6 * st0.engines.length : -6 * st0.engines.length, gen: anyRun }; }
  // fuel: burned by the engines' flow where the aircraft lists its fuel (the weight stays fixed for now)
  if (cfg.fuel) {
    const now = performance.now(); if (S.fuelLb == null) S.fuelLb = cfg.fuel.startLb;
    if (S.fuelT && !st0.sim.paused && !ac.crashed) S.fuelLb = Math.max(0, S.fuelLb - st0.engines.reduce((a, x) => a + (x.ffPph || 0), 0) * Math.min(0.2, (now - S.fuelT) / 1000) / 3600);
    S.fuelT = now; const nt = (cfg.fuel.tanks || ['MAIN']).length;
    st0.systems.fuel = { lb: S.fuelLb, capLb: cfg.fuel.capLb, tanks: (cfg.fuel.tanks || ['MAIN']).map((name) => ({ name, lb: S.fuelLb / nt, capLb: cfg.fuel.capLb / nt })) };
  } else st0.systems.fuel = null;
  Object.assign(st0.systems, { flaps: { name: flaps[Math.round(ac.flapPos)].name, pos: ac.flapPos, moving: Math.abs(ac.flapPos - input.flaps) > 0.01, notches: flaps.length },
    trim: input.trim, brakes: input.brakes, parking: input.parking, onGround: ac.onGround, speedBands: S.def.bands, limits: cfg.limits,
    gear: cfg.retract ? { pos: ac.gearPos, handle: input.gear, warn: !ac.onGround && ac.gearPos < 1 && agl < 800 && input.throttle < 0.3 } : null,
    spoilers: cfg.aero.spoiler ? ac.spoilerPos : null });
  Object.assign(st0.controls, { pitch: ac.ctl.pitch, roll: ac.ctl.roll, yaw: ac.ctl.yaw, throttle: input.throttle });
  st0.nav = nav;
  Object.assign(st0.radios, { xpdr: radios.xpdr.code + ' ' + radios.xpdr.mode, xpdrWarn, com: radios.com, navr: radios.nav });
  Object.assign(st0.env, { wind: wkt >= 0.5 ? { dir: norm360(Math.atan2(w[0], -w[2]) * R2D + 180), kt: wkt } : null, airspace: pills, info,
    traffic: t ? `${(t.a.cs || t.a.hex).toUpperCase()} ${Math.round((((t.brg * R2D - hdg) % 360) + 360) % 360 / 30) || 12} o'clock ${(t.dist / 1852).toFixed(1)} nm ${t.dy >= 0 ? 'above' : 'below'}` : null });
  Object.assign(st0.sim, { paused: S.paused, crashed: ac.crashed, parkingHint: input.parking && input.throttle > 0.15, view: S.view });
  return st0;
}
requestAnimationFrame(frame);
// for debugging from the browser console
window.flightsim = { S, state, atc, AIRCRAFT, scene, camera, terrain, airports, airfield, buildings, skies, liveWx, aloft, airspace, traffic, input, radios, map };
