// Taxiways and aprons. Where the FAA has mapped an airport (its AM_Taxiway / AM_Apron layers, about 230 mostly
// towered fields) the surfaces are the FAA polygons; everywhere else they come from OpenStreetMap (via Overture's
// base tiles): apron polygons, and taxiway centrelines widened to the tagged width. Yellow centrelines come from
// OpenStreetMap at both. Each airport's paved area is flattened into the terrain at field elevation, like the
// runways, and the wheels feel pavement on it.
import * as THREE from 'three';
import { arcQuery, ARC } from '../../../../tools/airspace/core/faa.js';
import { getJSON } from '../../../../tools/airspace/core/net.js';
import { toXZ, onOrigin } from '../world.js';
import { tileJob, lonToTile, latToTile } from './pool.js';
import { lamps } from '../sky/light.js';

const M_PER_FT = 0.3048, Z = 13, MARGIN_M = 1500, LOAD_KM = 25;
const UNPAVED = /^(grass|dirt|gravel|ground|earth|sand|unpaved|turf|compacted|fine_gravel|mud|TURF|GRASS|DIRT|GRVL|GRAVEL)/;
const COLORS = { apron: 0x5d5f61, taxiway: 0x4a4c4f, line: 0xd8b23a };
const Y = { apron: 0.05, taxiway: 0.08, line: 0.11 };

let faaIds = null;
function faaMapped() {
  if (!faaIds) {
    const q = new URLSearchParams({ where: '1=1', outStatistics: JSON.stringify([{ statisticType: 'count', onStatisticField: 'OBJECTID', outStatisticFieldName: 'n' }]), groupByFieldsForStatistics: 'FAA_ID', f: 'json' });
    faaIds = getJSON(ARC + 'AM_Taxiway/FeatureServer/0/query?' + q).then((j) => new Set((j.features || []).map((f) => f.attributes.FAA_ID).filter(Boolean))).catch(() => new Set());
  }
  return faaIds;
}

export class Airfield {
  constructor(scene, terrain, airports) {
    this.group = new THREE.Group(); scene.add(this.group);
    this.terrain = terrain; this.airports = airports;
    this.fields = new Map();     // airport key -> { apt, data, group, paved }
    this.tiles = new Map();      // z13 tile key -> promise of features
    this.used = new Set();       // OSM features already given to an airport (tiles overlap airports)
    this.mats = Object.fromEntries(Object.entries(COLORS).map(([k, c]) => [k, Object.assign(new THREE.MeshBasicMaterial({ color: c, fog: true, side: THREE.DoubleSide }), { userData: { dim: true, base: new THREE.Color(c) } })]));
    this.busy = 0;
    onOrigin(() => { for (const f of this.fields.values()) if (f.data) this.draw(f); });
  }
  update(x, z) {
    for (const a of this.airports.list) {
      const key = a.gid || a.id; if (this.fields.has(key) || this.busy >= 2 || !a.runways.length) continue;
      const [ax, az] = toXZ(a.lat, a.lon); if (Math.hypot(ax - x, az - z) > LOAD_KM * 1000) continue;
      const f = { apt: a, data: null, group: null, paved: [] }; this.fields.set(key, f); this.busy++;
      this.load(f).catch((e) => console.warn('airfield', a.id, e)).finally(() => { this.busy--; });
    }
  }
  tile(x, y) {
    const k = x + '/' + y;
    if (!this.tiles.has(k)) this.tiles.set(k, tileJob('airfield', Z, x, y).then((m) => m.feats || []).catch((e) => { console.warn('airfield tile', k, e.message); return []; }));
    return this.tiles.get(k);
  }
  async load(f) {
    const a = f.apt, pts = a.runways.flatMap((r) => r.ends.map((e) => e.at));
    const lat0 = a.lat, kx = 111320 * Math.cos(lat0 * Math.PI / 180), dLat = MARGIN_M / 110574, dLon = MARGIN_M / kx;
    const bb = { xmin: Math.min(...pts.map((p) => p.lon)) - dLon, xmax: Math.max(...pts.map((p) => p.lon)) + dLon, ymin: Math.min(...pts.map((p) => p.lat)) - dLat, ymax: Math.max(...pts.map((p) => p.lat)) + dLat };
    const inBox = (lon, lat) => lon > bb.xmin && lon < bb.xmax && lat > bb.ymin && lat < bb.ymax;
    // OpenStreetMap features from the tiles that cover the field
    const x0 = Math.floor(lonToTile(bb.xmin, Z)), x1 = Math.floor(lonToTile(bb.xmax, Z)), y0 = Math.floor(latToTile(bb.ymax, Z)), y1 = Math.floor(latToTile(bb.ymin, Z));
    const jobs = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) jobs.push(this.tile(x, y));
    const osm = [];
    for (const feats of await Promise.all(jobs)) for (const ft of feats) {
      const c = ft.kind === 'line' ? ft.ll : ft.rings[0], mid = Math.floor(c.length / 4) * 2;
      if (!inBox(c[mid], c[mid + 1])) continue;
      const id = ft.kind + ':' + c[0].toFixed(6) + ',' + c[1].toFixed(6) + ':' + c.length; if (this.used.has(id)) continue;
      this.used.add(id); osm.push(ft);
    }
    // FAA polygons where mapped
    let faa = [];
    if ((await faaMapped()).has(a.ident)) {
      const where = `FAA_ID = '${a.ident.replace(/'/g, '')}'`;
      const [tw, ap] = await Promise.all(['AM_Taxiway', 'AM_Apron'].map((L) => arcQuery(L, where, bb, 'OBJECTID,SURFACE', { exact: true }).catch(() => [])));
      const rings = (g) => !g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
      for (const [cls, list] of [['taxiway', tw], ['apron', ap]]) for (const ft of list) for (const poly of rings(ft.geometry)) faa.push({ cls, rings: poly.map((r) => r.flat()) });
    }
    const paved = (ft) => !UNPAVED.test(ft.surface || '');
    const width = (ft) => ft.width || (Math.max(...a.runways.map((r) => r.len)) > 1800 ? 23 : 12);
    const data = { surfaces: [], strips: [], lines: [] };
    if (faa.length) data.surfaces = faa;
    else for (const ft of osm) {
      if (!paved(ft)) continue;
      if (ft.kind === 'poly') data.surfaces.push({ cls: ft.cls === 'taxiway' ? 'taxiway' : 'apron', rings: ft.rings });
      else if (ft.cls !== 'holding_position') data.strips.push({ ll: ft.ll, w: width(ft) });
    }
    for (const ft of osm) if (ft.kind === 'line' && (ft.cls === 'taxiway' || ft.cls === 'taxilane') && paved(ft)) data.lines.push(ft.ll);
    f.data = data;
    // flatten the whole paved area: the hull of runways, taxiways and aprons, plus a margin
    const hp = pts.map((p) => [p.lon, p.lat]);
    for (const s of data.surfaces) for (let i = 0; i < s.rings[0].length; i += 2) hp.push([s.rings[0][i], s.rings[0][i + 1]]);
    for (const s of data.strips) for (let i = 0; i < s.ll.length; i += 2) hp.push([s.ll[i], s.ll[i + 1]]);
    this.airports.setFieldPad(a.gid || a.id, grow(hull(hp.filter(([lo, la]) => inBox(lo, la))), 90, lat0), a.elev * M_PER_FT);
    this.draw(f);
  }
  draw(f) {
    if (f.group) { this.group.remove(f.group); f.group.traverse((m) => m.geometry && m.geometry.dispose()); }
    const g = new THREE.Group(), elev = f.apt.elev * M_PER_FT, d = f.data; f.paved = [];
    const bucket = { apron: [], taxiway: [], line: [] };
    const xz = (r) => { const o = []; for (let i = 0; i < r.length; i += 2) o.push(toXZ(r[i + 1], r[i])); return o; };
    for (const s of d.surfaces) {
      const rings = s.rings.map(xz).map((r) => (r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? r.slice(0, -1) : r)).filter((r) => r.length >= 3);
      if (!rings.length) continue;
      const contour = rings[0].map(([x, z]) => new THREE.Vector2(x, z)), holes = rings.slice(1).map((r) => r.map(([x, z]) => new THREE.Vector2(x, z)));
      const tris = THREE.ShapeUtils.triangulateShape(contour, holes), all = [...contour, ...holes.flat()], y = elev + Y[s.cls];
      for (const [i, j, k] of tris) bucket[s.cls].push(all[i].x, y, all[i].y, all[k].x, y, all[k].y, all[j].x, y, all[j].y);
      f.paved.push({ kind: 'poly', rings, bb: bbox(rings[0]) });
    }
    for (const s of d.strips) { const p = xz(s.ll); ribbon(bucket.taxiway, p, s.w, elev + Y.taxiway, true); f.paved.push({ kind: 'strip', p, w: s.w, bb: bbox(p, s.w) }); }
    const lp = [], lc = [], ew = Math.max(...f.apt.runways.map((r) => r.len)) > 1800 ? 23 : 12;
    for (const l of d.lines) { const p = xz(l); ribbon(bucket.line, p, 0.45, elev + Y.line, false); edgeLights(lp, lc, p, ew / 2 + 1, elev + 0.3); }
    for (const [k, arr] of Object.entries(bucket)) {
      if (!arr.length) continue;
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
      g.add(new THREE.Mesh(geo, this.mats[k]));
    }
    if (lp.length) g.add(lamps(lp, lc));
    f.group = g; this.group.add(g);
  }
  // true when (x, z) is on a taxiway or apron
  paved(x, z) {
    for (const f of this.fields.values()) for (const s of f.paved) {
      if (x < s.bb[0] || x > s.bb[2] || z < s.bb[1] || z > s.bb[3]) continue;
      if (s.kind === 'poly') { if (inPoly(x, z, s.rings)) return true; }
      else for (let i = 0; i + 1 < s.p.length; i++) if (segDist(x, z, s.p[i], s.p[i + 1]) <= s.w / 2) return true;
    }
    return false;
  }
}

// blue taxiway edge lights about every 30 m on both sides of a centreline
function edgeLights(out, col, p, off, y) {
  let carry = 0;
  for (let i = 0; i + 1 < p.length; i++) {
    const [ax, az] = p[i], [bx, bz] = p[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 0.01) continue;
    const ux = (bx - ax) / L, uz = (bz - az) / L;
    for (let s = carry; s < L; s += 30) for (const k of [-1, 1]) { out.push(ax + ux * s - uz * off * k, y, az + uz * s + ux * off * k); col.push(0.25, 0.4, 1); }
    carry = (carry - L) % 30; if (carry < 0) carry += 30;
  }
}
// a flat ribbon along a polyline (scene x, z), with round-ish joins for wide ones; triangles facing up
function ribbon(out, p, w, y, joins) {
  const h = w / 2;
  for (let i = 0; i + 1 < p.length; i++) {
    const [ax, az] = p[i], [bx, bz] = p[i + 1], dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz); if (L < 0.01) continue;
    const nx = -dz / L * h, nz = dx / L * h;
    out.push(ax + nx, y, az + nz, bx - nx, y, bz - nz, bx + nx, y, bz + nz, ax + nx, y, az + nz, ax - nx, y, az - nz, bx - nx, y, bz - nz);
  }
  if (!joins) return;
  for (const [cx, cz] of p) for (let k = 0; k < 10; k++) {
    const a0 = k / 10 * Math.PI * 2, a1 = (k + 1) / 10 * Math.PI * 2;
    out.push(cx, y, cz, cx + Math.cos(a1) * h, y, cz + Math.sin(a1) * h, cx + Math.cos(a0) * h, y, cz + Math.sin(a0) * h);
  }
}
const bbox = (r, pad = 0) => { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (const [x, z] of r) { b[0] = Math.min(b[0], x - pad); b[1] = Math.min(b[1], z - pad); b[2] = Math.max(b[2], x + pad); b[3] = Math.max(b[3], z + pad); } return b; };
function inPoly(x, z, rings) {
  let inside = false;
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i], [xj, zj] = r[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
function segDist(x, z, [ax, az], [bx, bz]) {
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz, t = L2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)) : 0;
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
}
// convex hull of [lon, lat] points (monotone chain)
function hull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
// push each hull vertex out from the centre by m metres
function grow(ring, m, lat0) {
  const kx = 111320 * Math.cos(lat0 * Math.PI / 180), ky = 110574;
  const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length, cy = ring.reduce((s, p) => s + p[1], 0) / ring.length;
  return ring.map(([lo, la]) => { const dx = (lo - cx) * kx, dy = (la - cy) * ky, d = Math.hypot(dx, dy) || 1; return [lo + dx / d * m / kx, la + dy / d * m / ky]; });
}
