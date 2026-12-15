// Airport radio frequencies: ATIS from the FAA open data (which carries only ATIS), everything else
// (tower, ground, clearance, CTAF, AWOS/ASOS, approach) from OurAirports. Logic from tools/airspace/index.html.
import { isNum, titleCase } from './geo.js';
import { getJSON } from './net.js';
import { ARC } from './faa.js';

export const OA_FREQ_URL = 'https://davidmegginson.github.io/ourairports-data/airport-frequencies.csv';
export function csvRow(line) {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) { if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur); return out;
}
let oaFreq = null;
export function loadOAFreq() {
  return oaFreq || (oaFreq = fetch(OA_FREQ_URL).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }).then((text) => {
    const m = new Map(), lines = text.split('\n'), h = csvRow(lines[0]);
    const iI = h.indexOf('airport_ident'), iT = h.indexOf('type'), iD = h.indexOf('description'), iF = h.indexOf('frequency_mhz');
    for (let i = 1; i < lines.length; i++) {
      if (!lines[i]) continue;
      const r = csvRow(lines[i].replace(/\r$/, '')), id = r[iI], mhz = parseFloat(r[iF]);
      if (id && isFinite(mhz)) (m.get(id) || m.set(id, []).get(id)).push({ type: (r[iT] || '').toUpperCase(), desc: r[iD] || '', mhz });
    }
    return m;
  }).catch((e) => { oaFreq = null; throw e; }));
}
export async function faaAtis(gid) {
  if (!/^[0-9A-F-]{36}$/i.test(gid || '')) return [];
  const q = (layer, where, fields) => getJSON(ARC + layer + '/FeatureServer/0/query?' + new URLSearchParams({ where, outFields: fields, returnGeometry: 'false', f: 'json' }), { timeout: 10000 });
  const sv = await q('Services', `REF_ID = '${gid}' AND TYPE_CODE LIKE 'ATIS%'`, 'GLOBAL_ID');
  const ids = (sv.features || []).map((f) => f.attributes.GLOBAL_ID).filter((v) => /^[0-9A-F-]{36}$/i.test(v || ''));
  if (!ids.length) return [];
  const fq = await q('Frequencies', `SERVICE_ID IN (${ids.map((v) => `'${v}'`).join(',')})`, 'TYPE_CODE,FREQ_TRANS,REMARKS');
  return (fq.features || []).map((f) => f.attributes).filter((v) => isNum(v.FREQ_TRANS)).map((v) => ({ type: 'ATIS', mhz: v.FREQ_TRANS, faa: true,
    desc: [v.TYPE_CODE === 'ATIS-ARR' ? 'Arrival' : v.TYPE_CODE === 'ATIS-DEP' ? 'Departure' : '', String(v.REMARKS || '').replace(/^(ARR|DEP)(\/(ARR|DEP))?[-\s]*/i, '').trim()].filter(Boolean).join(' ') }));
}
export const FREQ_KINDS = [
  ['ATIS', /^(ATIS|D-ATIS)$/], ['AWOS / ASOS', /^(AWOS|ASOS|AWIS|ATIS\/AWOS)/], ['Clearance', /^(CLD|CD|DEL|CLNC|CLR|PRE TAXI)/], ['Ground', /^(GND|GRD|GROUND)/],
  ['Tower', /^(TWR|TOWER)/], ['CTAF', /^CTAF/], ['UNICOM', /^UNIC/], ['Approach', /^(APP|A\/D|APCH)/], ['Departure', /^DEP/],
];
export const fmtMHz = (v) => v.toFixed(3).replace(/0{1,2}$/, '');
// An airport's frequencies as [{ kind, mhz, note }], ATIS first. apt: { gid, icao, ident }.
export async function airportFrequencies(apt) {
  const [faa, oa] = await Promise.all([faaAtis(apt.gid).catch(() => []), loadOAFreq().catch(() => null)]);
  const own = oa && (oa.get(apt.icao) || oa.get(apt.ident) || oa.get('K' + apt.ident)) || [];
  const rows = [], seen = new Set();
  for (const [kind, re] of FREQ_KINDS) {
    const src = kind === 'ATIS' && faa.length ? faa : own.filter((f) => re.test(f.type));
    for (const f of src.slice(0, 4)) {
      const k = kind + fmtMHz(f.mhz); if (seen.has(k)) continue; seen.add(k);
      const note = f.faa ? f.desc : titleCase(String(f.desc || '').replace(/\b(TWR|GND|ATIS|AWOS|ASOS|CTAF|UNICOM|UNIC|CLNC|DEL|CD|APP|DEP|TOWER|GROUND|APPROACH|DEPARTURE|RDO|RADIO)\b/gi, ' ')
        .replace(/(^|\s)[\/\-–:,.]+(?=\s|$)/g, ' ').replace(/[\/\-–:,]+\s*$/, '').replace(/^[\s\/\-–:,.]+/, '').replace(/\s+/g, ' ').trim());
      rows.push({ kind, mhz: f.mhz, note: note.length <= 24 && !/^\d+$/.test(note) ? note : '' });
    }
  }
  return rows;
}
