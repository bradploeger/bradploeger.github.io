// Airports around the aircraft: runway surfaces drawn to scale from the FAA runway polygons, flattened into the
// terrain, and used for where the wheels are (paved or grass) and where a flight starts.
import * as THREE from 'three';
import { airportsNear } from '../../../tools/airspace/core/faa.js';
import { toXZ, onOrigin } from './world.js';
import { dim, lamps } from './sky/light.js';

const M_PER_FT = 0.3048;
const HARD = /^(ASPH|ASP|CONC|BRICK|PEM|COMP|MATS|PSP|METAL|DECK|WOOD|BITU)/;

function runwayTexture(rw, lenM) {
  const W = 128, H = Math.min(4096, Math.max(512, Math.round(lenM / 2))), c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#3b3d40'; g.fillRect(0, 0, W, H);
  const m = H / lenM;                       // pixels per metre along; across, the texture spans the width
  g.fillStyle = '#e8e8e2';
  g.fillRect(4, 0, 3, H); g.fillRect(W - 7, 0, 3, H);                          // edge lines
  for (let y = 150 * m; y < H - 150 * m; y += 61 * m) g.fillRect(W / 2 - 2, y, 4, 36 * m);   // centerline: 120 ft stripes, 80 ft gaps
  const ends = rw.ends;
  for (const [k, e] of ends.entries()) {
    g.save();
    if (k === 1) { g.translate(W, H); g.rotate(Math.PI); }   // end 1 is drawn from the other side
    // threshold bars ("piano keys") and the number, read by an aircraft landing toward the far end
    for (let b = 0; b < 8; b++) { const x = 12 + b * 13 + (b >= 4 ? 8 : 0); g.fillRect(x, H - 6 * m - 46 * m, 8, 46 * m); }
    g.font = `bold ${Math.round(28 * m)}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.save(); g.translate(W / 2, H - 80 * m); g.scale(1, 1.0); g.fillText((e.id || '').replace(/^0/, ''), 0, 0); g.restore();
    g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export class Airports {
  constructor(scene, terrain) {
    this.group = new THREE.Group(); scene.add(this.group);
    this.terrain = terrain; this.list = []; this.byId = new Map(); this.rects = []; this.fieldPads = new Map();
    onOrigin(() => this.rebuild());
  }
  async loadAround(lat, lon, km = 70) {
    const list = await airportsNear(lat, lon, km);
    this.set(list);
    return list;
  }
  // Merge in airports (from a nearby query) and rebuild pads and meshes
  set(list) {
    for (const a of list) this.byId.set(a.gid || a.id, a);
    this.list = [...this.byId.values()];
    const pads = [];
    for (const a of this.list) for (const r of a.runways) pads.push({ ring: padRing(r), elevM: a.elev * M_PER_FT });
    this.terrain.setPads([...pads, ...this.fieldPads.values()]);
    this.rebuild();
  }
  // the flattened area around a whole field (runways, taxiways, aprons), from the airfield scenery
  setFieldPad(key, ring, elevM) {
    if (ring.length < 3) return;
    this.fieldPads.set(key, { ring, elevM });
    const pads = [];
    for (const a of this.list) for (const r of a.runways) pads.push({ ring: padRing(r), elevM: a.elev * M_PER_FT });
    this.terrain.setPads([...pads, ...this.fieldPads.values()]);
  }
  rebuild() {
    for (const m of [...this.group.children]) { this.group.remove(m); m.geometry.dispose(); if (m.material.map) m.material.map.dispose(); if (!m.isPoints) m.material.dispose(); }
    this.rects = []; const lp = [], lc = [];
    for (const a of this.list) for (const r of a.runways) {
      const [ax, az] = toXZ(r.ends[0].at.lat, r.ends[0].at.lon), [bx, bz] = toXZ(r.ends[1].at.lat, r.ends[1].at.lon);
      const len = Math.hypot(bx - ax, bz - az); if (len < 50) continue;
      const ux = (bx - ax) / len, uz = (bz - az) / len, w = Math.max(10, r.wid || 20) / 2, y = a.elev * M_PER_FT + 0.12;
      const hard = HARD.test(r.surf || '');
      this.rects.push({ ax, az, ux, uz, len, w, hard, apt: a, rw: r });
      if (!hard) continue;
      runwayLights(lp, lc, ax, az, ux, uz, len, w, y + 0.3);
      const nx = -uz, nz = ux;   // left of A->B... (x right/z south: (-uz, ux) is to the right when looking along u)
      const g = new THREE.BufferGeometry();
      // texture v=0 at end B side... the texture's bottom (v=0) is end 0's threshold
      const P = [ax - nx * w, y, az - nz * w, ax + nx * w, y, az + nz * w, bx - nx * w, y, bz - nz * w, bx + nx * w, y, bz + nz * w];
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2));
      g.setIndex([0, 2, 1, 1, 2, 3, 0, 1, 2, 1, 3, 2]);
      const m = new THREE.Mesh(g, dim(new THREE.MeshBasicMaterial({ map: runwayTexture(r, len), fog: true })));
      this.group.add(m);
    }
    if (lp.length) this.group.add(lamps(lp, lc));
  }
  surfaceAt(x, z) {
    for (const r of this.rects) {
      const dx = x - r.ax, dz = z - r.az, along = dx * r.ux + dz * r.uz, across = -dx * r.uz + dz * r.ux;
      if (along >= 0 && along <= r.len && Math.abs(across) <= r.w) return r.hard ? 'paved' : 'grass';
    }
    return 'grass';
  }
  nearest(x, z) {
    let best = null, bd = Infinity;
    for (const a of this.list) { const [ax, az] = toXZ(a.lat, a.lon), d = Math.hypot(ax - x, az - z); if (d < bd) { bd = d; best = a; } }
    return best ? { apt: best, dist: bd } : null;
  }
}
// edge lights every 60 m (white), threshold lights across each end (green)
function runwayLights(p, c, ax, az, ux, uz, len, w, y) {
  const nx = -uz, nz = ux, e = w + 1;
  for (let s = 0; s <= len; s += 60) for (const k of [-1, 1]) { p.push(ax + ux * s + nx * e * k, y, az + uz * s + nz * e * k); c.push(1, 0.95, 0.85); }
  for (const s of [0, len]) for (let t = -e; t <= e; t += 3) { p.push(ax + ux * s + nx * t, y, az + uz * s + nz * t); c.push(0.2, 1, 0.35); }
}
// runway rectangle grown by 160 m at the sides and 220 m at the ends (two terrain grid cells at the finest zoom) (the flattened area around it)
function padRing(r) {
  const a = r.ends[0].at, b = r.ends[1].at, lat0 = (a.lat + b.lat) / 2, kx = 111320 * Math.cos(lat0 * Math.PI / 180), ky = 110570;
  const ax = 0, ay = 0, bx = (b.lon - a.lon) * kx, by = (b.lat - a.lat) * ky, len = Math.hypot(bx, by) || 1, ux = bx / len, uy = by / len, nx = -uy, ny = ux;
  const w = (r.wid || 20) / 2 + 160, e = 220;
  const pts = [[-e, -w], [len + e, -w], [len + e, w], [-e, w]].map(([s, t]) => [a.lon + (ax + ux * s + nx * t) / kx, a.lat + (ay + uy * s + ny * t) / ky]);
  return pts;
}
// Start position on a runway end: a little past the threshold, lined up.
export function lineUp(apt, rw, endIdx) {
  const e = rw.ends[endIdx], o = rw.ends[1 - endIdx];
  const [ax, az] = toXZ(e.at.lat, e.at.lon), [bx, bz] = toXZ(o.at.lat, o.at.lon);
  const len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
  const hdg = (Math.atan2(ux, -uz) * 180 / Math.PI + 360) % 360;
  return { x: ax + ux * 25, z: az + uz * 25, hdg, elevM: apt.elev * M_PER_FT };
}
