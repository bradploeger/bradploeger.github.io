// Shared geometry helpers for Airspace 3D and the flight sim (copied from tools/airspace/index.html, which keeps its own copy for now).
export const KM_PER_FT = 0.0003048, M_PER_FT = 0.3048, KM_PER_NMI = 1.852, M_PER_NMI = 1852, KM_PER_MI = 1.609344;
export const CLASS_A_FT = 18000, TOP_FT = 60000;
export const R_EARTH = 6371, D2R = Math.PI / 180;
export const isNum = (v) => typeof v === 'number' && isFinite(v);

// Azimuthal equidistant projection around (lat0, lon0) in km: x east, z south (three.js style).
export function makeProjection(lat0, lon0) {
  const p1 = lat0 * D2R, l1 = lon0 * D2R, sp1 = Math.sin(p1), cp1 = Math.cos(p1);
  function fwd(lat, lon) {
    const p2 = lat * D2R, dl = lon * D2R - l1, sp2 = Math.sin(p2), cp2 = Math.cos(p2), cdl = Math.cos(dl);
    const d = R_EARTH * Math.acos(Math.min(1, Math.max(-1, sp1 * sp2 + cp1 * cp2 * cdl)));
    const az = Math.atan2(Math.sin(dl) * cp2, cp1 * sp2 - sp1 * cp2 * cdl);
    return { x: d * Math.sin(az), z: -d * Math.cos(az), d, az };
  }
  function inv(x, z) {
    const d = Math.hypot(x, z) / R_EARTH, az = Math.atan2(x, -z);
    const p2 = Math.asin(sp1 * Math.cos(d) + cp1 * Math.sin(d) * Math.cos(az));
    const l2 = l1 + Math.atan2(Math.sin(az) * Math.sin(d) * cp1, Math.cos(d) - sp1 * Math.sin(p2));
    return { lat: p2 / D2R, lon: ((l2 / D2R + 540) % 360) - 180 };
  }
  return { fwd, inv, lat0, lon0 };
}
export const bboxFor = (lat, lon, km) => {
  const dLat = km / 110.57, dLon = km / (111.32 * Math.max(0.15, Math.cos(lat * D2R)));
  return { xmin: lon - dLon, ymin: lat - dLat, xmax: lon + dLon, ymax: lat + dLat };
};
// Web Mercator pixel coordinates (256-px tiles)
export const lonPx = (lon, z) => (lon + 180) / 360 * 256 * 2 ** z;
export const latPx = (lat, z) => { const s = Math.sin(Math.max(-85, Math.min(85, lat)) * D2R); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256 * 2 ** z; };
export const tileLon = (x, z) => x / 2 ** z * 360 - 180;
export const tileLat = (y, z) => { const n = Math.PI - 2 * Math.PI * y / 2 ** z; return Math.atan(Math.sinh(n)) / D2R; };

// FAA coordinates come as decimal degrees or "40-38-23.7000N"
export function deg(v) {
  if (isNum(v)) return v;
  const m = String(v || '').trim().match(/^(\d+)-(\d+)-([\d.]+)\s*([NSEW])$/i);
  if (!m) { const f = parseFloat(v); return isFinite(f) ? f : NaN; }
  const d = +m[1] + +m[2] / 60 + +m[3] / 3600;
  return /[SW]/i.test(m[4]) ? -d : d;
}
export function titleCase(s) {
  return String(s).toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase())
    .replace(/\b(Moa|Atcaa|Afb|Ang|Nas|Ii|Iii|Iv|Usa|Us|Faa|Cfr|Sfra|Frz|Tfr|Vip|Nas|Jrb|Ny|Nj|Dc|Ctaf)\b/g, (m) => m.toUpperCase())
    .replace(/\b(Class [a-g])\b/gi, (m) => 'Class ' + m.slice(-1).toUpperCase());
}
export const fmtInt = (v) => Math.round(v).toLocaleString('en-US');
// Point in polygon (ring of [x, y]); rings[0] is the outline, the rest are holes.
export function inRing(x, y, r) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const xi = r[i][0], yi = r[i][1], xj = r[j][0], yj = r[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
export const inRings = (x, y, rings) => inRing(x, y, rings[0]) && !rings.slice(1).some((h) => inRing(x, y, h));
