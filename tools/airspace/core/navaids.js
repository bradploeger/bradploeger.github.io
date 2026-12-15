// VORs, DMEs and NDBs from the FAA AIS open data (NavaidComponents: one row per component of a navaid system;
// NAV_TYPE 3 is the VOR, 2 the DME, which carries the TACAN-style channel).
import { bboxFor, deg, isNum, titleCase } from './geo.js';
import { arcQuery } from './faa.js';

const FIELDS = 'IDENT,NAME,LATITUDE,LONGITUDE,ELEVATION,FREQUENCY,MAGVAR,SLAVEVAR,NAV_TYPE,NAVSYS_ID,CHANNEL,STATUS';
// [{ id, name, kind: 'VOR' | 'VOR-DME' | 'DME' | 'NDB', mhz (VOR/DME, kHz for NDB), lat, lon, elevFt, magvar (east +), dme }]
export async function navaidsNear(lat, lon, km) {
  const feats = await arcQuery('NavaidComponents', '1=1', bboxFor(lat, lon, km), FIELDS, { geometry: false });
  const bySys = new Map();
  for (const f of feats) {
    const a = f.attributes; if (!a || !a.IDENT) continue;
    const la = deg(a.LATITUDE), lo = deg(a.LONGITUDE); if (!isNum(la) || !isNum(lo)) continue;
    const key = a.NAVSYS_ID || a.IDENT;
    const s = bySys.get(key) || bySys.set(key, { id: a.IDENT, name: titleCase(a.NAME || a.IDENT), lat: la, lon: lo, elevFt: a.ELEVATION || 0, magvar: null, vor: false, dme: false, ndb: false, mhz: null }).get(key);
    const mv = isNum(a.SLAVEVAR) ? a.SLAVEVAR : isNum(a.MAGVAR) ? a.MAGVAR : null;
    if (mv != null) s.magvar = mv;
    const fq = a.FREQUENCY;
    if (a.NAV_TYPE === 3 || (isNum(fq) && fq >= 108 && fq <= 118 && !a.CHANNEL)) { s.vor = true; s.mhz = fq; }
    else if (a.NAV_TYPE === 2 || a.CHANNEL) { s.dme = true; if (!s.mhz && isNum(fq)) s.mhz = fq; }
    else if (isNum(fq) && fq >= 190 && fq <= 1750) { s.ndb = true; s.khz = fq; }
  }
  return [...bySys.values()].filter((s) => s.vor || s.dme || s.ndb)
    .map((s) => ({ ...s, kind: s.vor ? (s.dme ? 'VOR-DME' : 'VOR') : s.dme ? 'DME' : 'NDB' }));
}
