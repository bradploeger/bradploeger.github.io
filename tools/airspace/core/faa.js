// FAA AIS open data (ArcGIS feature services, which allow browser requests): airports, runways, airspace.
// Logic copied from tools/airspace/index.html; the viewer keeps its own copy for now.
import { CLASS_A_FT, TOP_FT, bboxFor, deg, fmtInt, isNum, titleCase, inRings } from './geo.js';
import { getJSON } from './net.js';

export const ARC = 'https://services6.arcgis.com/ssFJjBXIUyZDrSYZ/arcgis/rest/services/';
const envelope = (bbox) => ({ geometry: JSON.stringify({ ...bbox, spatialReference: { wkid: 4326 } }), geometryType: 'esriGeometryEnvelope', inSR: '4326', spatialRel: 'esriSpatialRelIntersects' });

// Pages through results; geometry lightly simplified (~50 m) unless exact is set.
export async function arcQuery(layer, where, bbox, fields, { exact = false, geometry = true, onPage } = {}) {
  const out = []; let off = 0;
  for (let page = 0; page < 20; page++) {
    const q = new URLSearchParams({
      where, outFields: fields, returnGeometry: String(geometry), f: geometry ? 'geojson' : 'json', outSR: '4326', ...envelope(bbox),
      resultOffset: String(off), resultRecordCount: exact ? '1000' : '500', ...(exact || !geometry ? {} : { maxAllowableOffset: '0.0005', geometryPrecision: '5' }),
    });
    const j = await getJSON(ARC + layer + '/FeatureServer/0/query?' + q);
    if (j.error) throw new Error(j.error.message || 'query failed');
    const f = j.features || []; out.push(...f); onPage && onPage(out.length);
    const more = geometry ? j.properties && j.properties.exceededTransferLimit : j.exceededTransferLimit;
    if (!f.length || !more) break;
    off += f.length;
  }
  return out;
}

// ------------------------------------------------------------ airports and runways
export const withLL = (a) => ({ ...a, LATITUDE: deg(a.LATITUDE), LONGITUDE: deg(a.LONGITUDE) });
const APT_FIELDS = 'GLOBAL_ID,IDENT,ICAO_ID,NAME,ELEVATION,SERVCITY,STATE,LATITUDE,LONGITUDE,IAPEXISTS';
const PUBLIC_APT = "PRIVATEUSE = 0 AND OPERSTATUS = 'OPERATIONAL' AND (TYPE_CODE = 'AD' OR TYPE_CODE IS NULL)";

// An airport by identifier (KDEN, DEN), else by name or city.
export async function lookupAirport(q) {
  const id = String(q).toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim(); if (!id) return null;
  const ids = [id]; if (/^K[A-Z0-9]{3}$/.test(id)) ids.push(id.slice(1));
  const list = ids.map((s) => `'${s}'`).join(',');
  const base = { outFields: APT_FIELDS, returnGeometry: 'false', f: 'json', resultRecordCount: '10' };
  let j = await getJSON(ARC + 'US_Airport/FeatureServer/0/query?' + new URLSearchParams({ ...base, where: `ICAO_ID IN (${list}) OR IDENT IN (${list})` }));
  let rows = (j.features || []).map((f) => withLL(f.attributes)).filter((a) => isNum(a.LATITUDE) && isNum(a.LONGITUDE));
  if (!rows.length && id.length >= 3) {
    j = await getJSON(ARC + 'US_Airport/FeatureServer/0/query?' + new URLSearchParams({ ...base, where: `UPPER(NAME) LIKE '%${id}%' OR UPPER(SERVCITY) LIKE '%${id}%'`, orderByFields: 'IAPEXISTS DESC' }));
    rows = (j.features || []).map((f) => withLL(f.attributes)).filter((a) => isNum(a.LATITUDE) && isNum(a.LONGITUDE));
  }
  rows.sort((a, b) => (b.ICAO_ID === id) - (a.ICAO_ID === id) || (b.IDENT === id) - (a.IDENT === id) || (b.IAPEXISTS || 0) - (a.IAPEXISTS || 0));
  return rows[0] || null;
}

// Runway polygon -> its long axis: two ends (lat/lon), length and width in metres, true heading of end A -> B.
// Works in a local flat frame (metres), which is exact enough over a few kilometres.
export function runwayGeometry(ring) {
  const pts = ring.slice(); if (pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop();
  if (pts.length < 3) return null;
  let lat0 = 0, lon0 = 0; for (const [lo, la] of pts) { lon0 += lo; lat0 += la; } lat0 /= pts.length; lon0 /= pts.length;
  const kx = 111320 * Math.cos(lat0 * Math.PI / 180), ky = 110570;
  const xy = pts.map(([lo, la]) => [(lo - lon0) * kx, (la - lat0) * ky]);
  let sxx = 0, syy = 0, sxy = 0; for (const [x, y] of xy) { sxx += x * x; syy += y * y; sxy += x * y; }
  const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy), ux = Math.cos(ang), uy = Math.sin(ang);
  let a0 = Infinity, a1 = -Infinity, w0 = Infinity, w1 = -Infinity;
  for (const [x, y] of xy) { const a = x * ux + y * uy, w = -x * uy + y * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); w0 = Math.min(w0, w); w1 = Math.max(w1, w); }
  const mid = (w0 + w1) / 2, toLL = (a) => ({ lat: lat0 + (a * uy + mid * ux) / ky, lon: lon0 + (a * ux - mid * uy) / kx });
  const hdg = ((90 - ang * 180 / Math.PI) + 360) % 360;   // true heading of A -> B (ang is from east, counter-clockwise)
  return { a: toLL(a0), b: toLL(a1), len: a1 - a0, wid: w1 - w0, hdg };
}
// Runway end designators: "04L/22R" -> ["04L", "22R"]; the end whose number matches the heading is matched up by the caller.
const rwyNum = (s) => { const m = /^(\d{1,2})/.exec(s || ''); return m ? +m[1] : null; };

// Public airports within km of a point, each with its runways (ends ordered so that end[0] is the low-numbered threshold).
export async function airportsNear(lat, lon, km) {
  const bbox = bboxFor(lat, lon, km);
  const [apts, rwys] = await Promise.all([
    arcQuery('US_Airport', PUBLIC_APT, bbox, APT_FIELDS, { geometry: false }),
    arcQuery('Runways', "LENGTH >= 500 AND DESIGNATOR NOT LIKE 'H%' AND COMP_CODE <> 'WATER'", bboxFor(lat, lon, km + 5), 'AIRPORT_ID,DESIGNATOR,LENGTH,WIDTH,COMP_CODE', { exact: true }).catch(() => []),
  ]);
  const byApt = new Map();
  for (const f of rwys) {
    const p = f.properties || {}, g = f.geometry; if (!g || !p.AIRPORT_ID) continue;
    const ring = g.type === 'Polygon' ? g.coordinates[0] : g.type === 'MultiPolygon' ? g.coordinates[0][0] : null; if (!ring) continue;
    const geo = runwayGeometry(ring); if (!geo) continue;
    const ids = String(p.DESIGNATOR || '').split('/');
    // Name the ends: the end you take off *from* toward heading h is the one numbered ~h/10.
    let ends = [{ id: ids[0] || '', at: geo.a, hdg: geo.hdg }, { id: ids[1] || '', at: geo.b, hdg: (geo.hdg + 180) % 360 }];
    const n0 = rwyNum(ids[0]);
    if (n0 != null) {
      const diff = (h) => Math.abs(((h - n0 * 10) % 360 + 540) % 360 - 180);
      if (diff(ends[1].hdg) < diff(ends[0].hdg)) ends = [{ ...ends[1], id: ids[0] }, { ...ends[0], id: ids[1] || '' }];
    }
    (byApt.get(p.AIRPORT_ID) || byApt.set(p.AIRPORT_ID, []).get(p.AIRPORT_ID)).push({ id: p.DESIGNATOR, len: geo.len, wid: geo.wid, surf: p.COMP_CODE || '', ends, ring });
  }
  return apts.map((f) => withLL(f.attributes)).filter((a) => isNum(a.LATITUDE) && isNum(a.LONGITUDE))
    .map((a) => ({ id: a.ICAO_ID || a.IDENT, ident: a.IDENT, icao: a.ICAO_ID, gid: a.GLOBAL_ID, name: titleCase(a.NAME || ''), city: [a.SERVCITY && titleCase(a.SERVCITY), a.STATE].filter(Boolean).join(', '),
      lat: a.LATITUDE, lon: a.LONGITUDE, elev: isNum(a.ELEVATION) ? a.ELEVATION : 0, runways: byApt.get(a.GLOBAL_ID) || [] }));
}

// ------------------------------------------------------------ airspace volumes
// A limit: { ft (MSL, with AGL limits placed on refFt), agl (ft above ground, or null), sfc, txt, tag }.
export function arcLimit(val, uom, code, which, refFt = 0) {
  const v = parseFloat(val);
  if (code === 'UNLTD') return { ft: TOP_FT, agl: null, txt: 'Unlimited', tag: 'UNL' };
  if (code === 'BYNOTAM') return { ft: isFinite(v) && v > 0 ? v : CLASS_A_FT - 1, agl: null, txt: 'By NOTAM', tag: 'NOTAM' };
  if (v === -9998) return { ft: CLASS_A_FT - 1, agl: null, txt: 'Up to (not incl.) 18,000 ft MSL', tag: '180-' };
  if (!isFinite(v)) return which === 'lo' ? { ft: refFt, agl: 0, sfc: true, txt: 'Surface', tag: 'SFC' } : { ft: CLASS_A_FT - 1, agl: null, txt: 'Unknown', tag: '?' };
  if (uom === 'FL' || code === 'STD') return { ft: v * 100, agl: null, txt: 'FL' + String(Math.round(v)).padStart(3, '0'), tag: 'FL' + Math.round(v) };
  if (code === 'SFC' || code === 'AGL') return v === 0 ? { ft: refFt, agl: 0, sfc: true, txt: 'Surface', tag: 'SFC' } : { ft: refFt + v, agl: v, txt: fmtInt(v) + ' ft AGL', tag: Math.round(v / 100) + 'A' };
  return { ft: v, agl: null, txt: fmtInt(v) + ' ft MSL', tag: String(Math.round(v / 100)) };
}
function classifyCls(p) {
  const t = p.LOCAL_TYPE || '', c = p.CLASS || '';
  if (t === 'CLASS_B' || (!t && c === 'B')) return 'B';
  if (t === 'CLASS_C' || (!t && c === 'C')) return 'C';
  if (t === 'CLASS_D' || (!t && c === 'D')) return 'D';
  if (t === 'CLASS_E2' || t === 'CLASS_E3' || t === 'CLASS_E4') return 'E';
  if (t === 'CLASS_E5') return 'E5';
  if (t === 'MODE C') return 'VEIL';
  return null;
}
const SUA_NAMES = { P: 'Prohibited area', R: 'Restricted area', MOA: 'Military operations area', W: 'Warning area', A: 'Alert area', D: 'Danger area' };
function classifySua(p) { const t = p.TYPE_CODE; return t === 'P' || t === 'R' ? 'PR' : t === 'MOA' ? 'MOA' : t === 'W' || t === 'A' || t === 'D' ? 'WA' : null; }
const E_SUB = { CLASS_E2: 'Class E surface area', CLASS_E3: 'Class E extension', CLASS_E4: 'Class E extension', CLASS_E5: 'Class E transition' };

export function polysOf(geom) {
  if (!geom) return [];
  const raw = geom.type === 'Polygon' ? [geom.coordinates] : geom.type === 'MultiPolygon' ? geom.coordinates : [];
  return raw.map((poly) => poly.map((ring) => {
    const r = ring.slice(); const a = r[0], b = r[r.length - 1];
    if (r.length > 1 && a[0] === b[0] && a[1] === b[1]) r.pop();
    return r;
  }).filter((r) => r.length >= 3)).filter((p) => p.length);
}
export function volumesFromFeatures(group, feats, refFt = 0) {
  const out = [];
  for (const f of feats) {
    const p = f.properties || {};
    const layer = group === 'sua' ? classifySua(p) : classifyCls(p);
    if (!layer) continue;
    const polys = polysOf(f.geometry); if (!polys.length) continue;
    let lo = arcLimit(p.LOWER_VAL, p.LOWER_UOM, p.LOWER_CODE, 'lo', refFt), hi = arcLimit(p.UPPER_VAL, p.UPPER_UOM, p.UPPER_CODE, 'hi', refFt);
    if (layer === 'E5' && lo.sfc) lo = { ft: refFt + 700, agl: 700, txt: '700 ft AGL (assumed)', tag: '7A' };
    if (hi.ft <= lo.ft) hi = { ...hi, ft: lo.ft + 100 };
    let sub;
    if (group === 'sua') sub = SUA_NAMES[p.TYPE_CODE] || 'Special use airspace';
    else if (layer === 'E' || layer === 'E5') sub = E_SUB[p.LOCAL_TYPE] || 'Class E';
    else if (layer === 'VEIL') sub = 'Mode C veil';
    else sub = 'Class ' + layer;
    out.push({ id: group + ':' + (p.GLOBAL_ID || p.OBJECTID), layer, kind: group, name: titleCase(p.NAME || 'Unnamed'), sub, lo, hi, polys, props: p });
  }
  return out;
}
const CLS_FIELDS = 'GLOBAL_ID,OBJECTID,IDENT,ICAO_ID,NAME,CLASS,LOCAL_TYPE,SECTOR,UPPER_VAL,UPPER_UOM,UPPER_CODE,LOWER_VAL,LOWER_UOM,LOWER_CODE';
const SUA_FIELDS = 'GLOBAL_ID,OBJECTID,NAME,TYPE_CODE,UPPER_VAL,UPPER_UOM,UPPER_CODE,LOWER_VAL,LOWER_UOM,LOWER_CODE,TIMESOFUSE';
export const AIRSPACE_GROUPS = {
  cls:  { layer: 'Class_Airspace', fields: CLS_FIELDS, where: "LOCAL_TYPE IN ('CLASS_B','CLASS_C','CLASS_D','CLASS_E2','CLASS_E3','CLASS_E4') OR (LOCAL_TYPE IS NULL AND CLASS IN ('B','C','D'))" },
  veil: { layer: 'Class_Airspace', fields: CLS_FIELDS, where: "LOCAL_TYPE = 'MODE C'" },
  sua:  { layer: 'Special_Use_Airspace', fields: SUA_FIELDS, where: '1=1' },
};
// Class B/C/D/E-surface airspace, the Mode C veil and special use airspace within km of a point.
export async function airspaceNear(lat, lon, km, groups = ['cls', 'sua', 'veil']) {
  const bbox = bboxFor(lat, lon, km);
  const parts = await Promise.all(groups.map((g) => arcQuery(AIRSPACE_GROUPS[g].layer, AIRSPACE_GROUPS[g].where, bbox, AIRSPACE_GROUPS[g].fields)
    .then((f) => volumesFromFeatures(g, f)).catch(() => [])));
  return parts.flat();
}
// Floor and ceiling (ft MSL) of a volume over ground at groundFt.
export function limitsOver(v, groundFt) {
  const hi = v.hi.agl != null ? groundFt + v.hi.agl : v.hi.ft;
  const lo = v.lo.sfc ? -Infinity : v.lo.agl != null ? Math.min(groundFt + v.lo.agl, hi) : v.lo.ft;
  return [lo, hi];
}
export function volContains(v, lat, lon, ft, groundFt) {
  const [lo, hi] = limitsOver(v, groundFt);
  if (ft > hi || ft < lo) return false;
  return v.polys.some((poly) => inRings(lon, lat, poly));
}
