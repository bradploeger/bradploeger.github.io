// METAR decoding and fetching (copied from tools/airspace/index.html; the viewer keeps its own copy for now).
import { isNum } from './geo.js';
import { getJSON } from './net.js';
import { TFR_RELAY } from './tfr.js';
export const WX_RELAY = TFR_RELAY.replace(/\/tfr$/, '');
export function flightCat(o) {
  let ceil = null; for (const c of o.clouds) if (/BKN|OVC|VV/.test(c.amt) && c.ft != null && (ceil == null || c.ft < ceil)) ceil = c.ft;
  const vis = o.visMi;
  if (vis == null && ceil == null && !o.clouds.length) return null;
  return (ceil != null && ceil < 500) || (vis != null && vis < 1) ? 'LIFR' : (ceil != null && ceil < 1000) || (vis != null && vis < 3) ? 'IFR' : (ceil != null && ceil <= 3000) || (vis != null && vis <= 5) ? 'MVFR' : 'VFR';
}
export function obsFromNws(p) {
  const v = (o) => o && isNum(o.value) ? o.value : null, kmh = v(p.windSpeed), g = v(p.windGust), vm = v(p.visibility), pa = v(p.barometricPressure);
  const clouds = (p.cloudLayers || []).map((c) => ({ amt: c.amount, ft: c.base && isNum(c.base.value) ? Math.round(c.base.value * 3.28084 / 100) * 100 : null }));
  return { text: p.textDescription || '', dir: v(p.windDirection), kt: kmh == null ? null : kmh / 1.852, gust: g == null ? null : g / 1.852,
    visMi: vm == null ? null : vm / 1609.34, clouds, tempC: v(p.temperature), dewC: v(p.dewpoint), hpa: pa == null ? null : pa / 100 };
}
export function obsFromAwc(m) {
  const vis = typeof m.visib === 'string' ? parseFloat(m.visib) : m.visib;
  return { text: m.wxString || '', dir: isNum(m.wdir) ? m.wdir : null, kt: isNum(m.wspd) ? m.wspd : null, gust: isNum(m.wgst) ? m.wgst : null,
    visMi: isNum(vis) ? (String(m.visib).includes('+') ? Math.max(vis, 10) : vis) : null,
    clouds: (m.clouds || []).map((c) => ({ amt: c.cover, ft: isNum(c.base) ? c.base : null })), tempC: isNum(m.temp) ? m.temp : null, dewC: isNum(m.dewp) ? m.dewp : null, hpa: isNum(m.altim) ? m.altim : null };
}
const WX_INT = { '-': 'light', '+': 'heavy', VC: 'nearby' };
const WX_DESC = { MI: 'shallow', PR: 'partial', BC: 'patches of', DR: 'low drifting', BL: 'blowing', SH: 'showers', TS: 'thunderstorm', FZ: 'freezing' };
const WX_PHEN = { DZ: 'drizzle', RA: 'rain', SN: 'snow', SG: 'snow grains', IC: 'ice crystals', PL: 'ice pellets', GR: 'hail', GS: 'small hail', UP: 'unknown precipitation',
  BR: 'mist', FG: 'fog', FU: 'smoke', VA: 'volcanic ash', DU: 'widespread dust', SA: 'sand', HZ: 'haze', PY: 'spray', PO: 'dust whirls', SQ: 'squalls', FC: 'funnel cloud', SS: 'sandstorm', DS: 'duststorm' };
const SKY = { FEW: 'Few', SCT: 'Scattered', BKN: 'Broken', OVC: 'Overcast', VV: 'Sky obscured, vertical visibility' };
const cap = (t) => t ? t[0].toUpperCase() + t.slice(1) : t;
export function wxWords(g) {
  const m = /^(\+|-|VC)?(MI|PR|BC|DR|BL|SH|TS|FZ)?((?:DZ|RA|SN|SG|IC|PL|GR|GS|UP|BR|FG|FU|VA|DU|SA|HZ|PY|PO|SQ|FC|SS|DS)*)$/.exec(g);
  if (!m || (!m[2] && !m[3])) return null;
  if (m[3] === 'FC' && m[1] === '+') return 'tornado or waterspout';
  const ph = (m[3].match(/../g) || []).map((c) => WX_PHEN[c]);
  const d = m[2], i = m[1] ? WX_INT[m[1]] : '';
  let t;
  if (d === 'SH') t = (ph.length ? ph.join(' and ') + ' ' : '') + 'showers';
  else if (d === 'TS') t = 'thunderstorm' + (ph.length ? ' with ' + ph.join(' and ') : '');
  else t = [WX_DESC[d], ph.join(' and ')].filter(Boolean).join(' ');
  return i === 'nearby' ? t + ' nearby' : [i, t].filter(Boolean).join(' ');
}
const fracMi = (s) => s.split(' ').reduce((a, p) => { const f = /^(\d+)\/(\d+)$/.exec(p); return a + (f ? +f[1] / +f[2] : +p); }, 0);
export function decodeMetar(raw) {
  const d = { kind: null, auto: false, cor: false, wind: null, visMi: null, visPlus: false, visLess: false, cavok: false, rvr: [], wx: [], clouds: [], tempC: null, dewC: null, hpa: null, slp: null, remarks: [], peak: null, sensor: null, maint: false };
  if (!raw) return d;
  const [body, rmk = ''] = String(raw).trim().replace(/=$/, '').split(/\sRMK\s/);
  const tok = body.split(/\s+/);
  let i = 0;
  if (/^(METAR|SPECI)$/.test(tok[i])) d.kind = tok[i++];
  i++;                                                        // station
  if (/^\d{6}Z$/.test(tok[i])) i++;                            // time (the record carries it)
  for (; i < tok.length; i++) {
    const t = tok[i];
    let m;
    if (t === 'AUTO') d.auto = true;
    else if (t === 'COR') d.cor = true;
    else if ((m = /^(\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?(KT|MPS|KMH)$/.exec(t))) {
      const k = m[4] === 'MPS' ? 1.943844 : m[4] === 'KMH' ? 1 / 1.852 : 1;
      d.wind = { dir: m[1] === 'VRB' ? null : +m[1], kt: +m[2] * k, gust: m[3] ? +m[3] * k : null };
    } else if ((m = /^(\d{3})V(\d{3})$/.exec(t)) && d.wind) { d.wind.from = +m[1]; d.wind.to = +m[2]; }
    else if (t === 'CAVOK') { d.cavok = true; d.visMi = 10; d.visPlus = true; }
    else if ((m = /^([PM])?(\d+\/\d+|\d+)SM$/.exec(t))) {
      let v = fracMi(m[2]);
      if (/^\d+$/.test(tok[i - 1] || '') && tok[i - 1].length <= 2 && d.visMi == null && /\//.test(m[2])) v += +tok[i - 1];   // "1 1/2SM"
      d.visMi = v; d.visPlus = m[1] === 'P'; d.visLess = m[1] === 'M';
    } else if (/^\d{1,2}$/.test(t) && /^[PM]?\d+\/\d+SM$/.test(tok[i + 1] || '')) { /* whole miles of "1 1/2SM": read with the next token */ }
    else if ((m = /^(\d{4})(NDV)?$/.exec(t)) && d.visMi == null) { const meters = +m[1]; d.visMi = meters / 1609.344; if (meters >= 9999) { d.visMi = 10 / 1.609344; d.visPlus = true; } }
    else if ((m = /^R(\d{2}[LCR]?)\/([PM])?(\d{4})(?:V([PM])?(\d{4}))?(FT)?(?:\/?([UDN]))?$/.exec(t))) {
      const f = m[6] ? 1 : 3.28084;
      d.rvr.push({ rwy: m[1], lo: +m[3] * f, loP: m[2], hi: m[5] ? +m[5] * f : null, hiP: m[4], trend: m[7] || null });
    } else if ((m = /^(FEW|SCT|BKN|OVC|VV)(\d{3}|\/\/\/)(CB|TCU)?$/.exec(t))) d.clouds.push({ amt: m[1], ft: m[2] === '///' ? null : +m[2] * 100, type: m[3] || null });
    else if (/^(SKC|CLR|NSC|NCD)$/.test(t)) d.clouds.push({ amt: t, ft: null });
    else if ((m = /^(M?\d{2})\/(M?\d{2})?$/.exec(t))) { const c = (v) => v == null ? null : (v[0] === 'M' ? -1 : 1) * +v.replace('M', ''); d.tempC = c(m[1]); d.dewC = c(m[2]); }
    else if ((m = /^A(\d{4})$/.exec(t))) d.hpa = +m[1] / 100 * 33.8639;
    else if ((m = /^Q(\d{4})$/.exec(t))) d.hpa = +m[1];
    else { const w = wxWords(t); if (w) d.wx.push(w); }
  }
  // the remarks that matter most; the rest stay in the raw report
  for (const t of rmk.split(/\s+/)) {
    let m;
    if (t === 'AO1') d.sensor = 'Automated station (no precipitation sensor)';
    else if (t === 'AO2') d.sensor = 'Automated station with precipitation sensor';
    else if ((m = /^SLP(\d{3})$/.exec(t))) { const v = +m[1] / 10; d.slp = v + (v < 50 ? 1000 : 900); }
    else if ((m = /^T([01])(\d{3})([01])(\d{3})$/.exec(t))) { d.tempC = (m[1] === '1' ? -1 : 1) * +m[2] / 10; d.dewC = (m[3] === '1' ? -1 : 1) * +m[4] / 10; }
    else if (t === '$') d.maint = true;
  }
  const pk = /PK WND (\d{3})(\d{2,3})\/(\d{2})?(\d{2})/.exec(rmk); if (pk) d.peak = { dir: +pk[1], kt: +pk[2], at: (pk[3] ? pk[3] + ':' : ':') + pk[4] };
  if (/\bLTG\w*/.test(rmk)) d.remarks.push('Lightning observed' + (/\bDSNT\b/.test(rmk) ? ' in the distance' : /\bVC\b/.test(rmk) ? ' nearby' : ''));
  const pcp = /\bP(\d{4})\b/.exec(rmk); if (pcp) d.remarks.push(+pcp[1] === 0 ? 'Trace of precipitation in the last hour' : (+pcp[1] / 100).toFixed(2) + ' in of precipitation in the last hour');
  for (const m of rmk.matchAll(/\b((?:-|\+)?(?:SH|TS|FZ)?(?:RA|SN|DZ|PL|GR|GS|UP|IC|SG)?|TS)((?:[BE]\d{2,4})+)\b/g)) {
    const what = m[1] === 'TS' ? 'Thunderstorm' : cap(wxWords(m[1]) || ''); if (!what) continue;
    const ev = [...m[2].matchAll(/([BE])(\d{2,4})/g)].map(([, k, t]) => (k === 'B' ? 'began ' : 'ended ') + (t.length === 4 ? t.slice(0, 2) + ':' + t.slice(2) : ':' + t));
    d.remarks.push(what + ' ' + ev.join(', ') + ' UTC');
  }
  if (/\bPRESRR\b/.test(rmk)) d.remarks.push('Pressure rising rapidly');
  if (/\bPRESFR\b/.test(rmk)) d.remarks.push('Pressure falling rapidly');
  const ws = /WSHFT (\d{2})?(\d{2})/.exec(rmk); if (ws) d.remarks.push('Wind shift at ' + (ws[1] ? ws[1] + ':' : ':') + ws[2] + ' UTC');
  return d;
}
// Latest METAR for a station: { raw, obs, decoded, cat, t, src } or { none: true }.
export async function fetchMetar(icao) {
  try {
    const j = await getJSON(WX_RELAY + '/metar?ids=' + icao, { timeout: 8000 });
    if (Array.isArray(j)) { const m = j.find((x) => x && x.icaoId === icao) || j[0]; if (m && m.rawOb) return { raw: m.rawOb, obs: obsFromAwc(m), decoded: decodeMetar(m.rawOb), cat: m.fltCat || null, t: isNum(m.obsTime) ? m.obsTime * 1000 : Date.parse(m.reportTime), src: 'aviationweather.gov' }; }
  } catch (e) { /* relay unreachable: try weather.gov */ }
  try {
    const j = await getJSON('https://api.weather.gov/stations/' + icao + '/observations/latest', { timeout: 8000 });
    const p = j.properties || {}, obs = obsFromNws(p);
    return { raw: p.rawMessage || null, obs, decoded: p.rawMessage ? decodeMetar(p.rawMessage) : null, cat: flightCat(obs), t: Date.parse(p.timestamp), src: 'weather.gov' };
  } catch (e) { return { none: true }; }
}
export async function fetchDatis(icao) {
  try { const j = await getJSON(WX_RELAY + '/atis?id=' + icao, { timeout: 8000 }); return Array.isArray(j) ? j.filter((x) => x && x.datis) : []; } catch (e) { return []; }
}
