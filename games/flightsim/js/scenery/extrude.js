// Building footprints (one vector tile's "building" layer) -> one block mesh: flat roofs, walls shaded by the
// direction they face, colours from the data where it has them. Heights come from the data (height, or floors),
// otherwise a guess from the kind of building and its size. Pure: earcut is passed in, so this runs in a worker
// or in Node.
import { polygons, clipRing, tileToLL } from './mvt.js';

const KX = 111320, KY = 110574;
const PALETTE = {   // [walls, roof] sRGB
  house: ['#d9cbb4', '#7d6656'], residential: ['#d4c6b0', '#7f6a5c'], apartments: ['#cdbca5', '#8a8580'], dormitory: ['#cdbca5', '#8a8580'],
  garage: ['#c8c2b8', '#77706a'], shed: ['#b9ad98', '#6e665e'], roof: ['#b5b0a8', '#8d8a86'], outbuilding: ['#b9ad98', '#6e665e'],
  commercial: ['#bfc3c8', '#9a9b9c'], retail: ['#cbc2b4', '#a19d97'], office: ['#9fb0c0', '#8e9296'], hotel: ['#c9c0b2', '#94918d'],
  industrial: ['#bdb8ad', '#a3a29e'], warehouse: ['#bdb8ad', '#a3a29e'], manufacture: ['#bdb8ad', '#a3a29e'],
  hangar: ['#c7ccd1', '#a7adb3'], transportation: ['#c2c6ca', '#a0a4a8'], parking: ['#b6b4b0', '#8f8e8c'],
  school: ['#c9a98c', '#8d8780'], university: ['#c6a88d', '#8b8682'], church: ['#d0c4b0', '#6f6a66'], civic: ['#cfc6b8', '#8f8c88'],
};
const DEF = ['#c8c2b8', '#8e8a85'];
// unlabelled small buildings: mostly houses, in a spread of siding and roof colours
const HOMES = [['#d9cbb4', '#6f5a4c'], ['#e3dccf', '#5b5d63'], ['#cbbfa9', '#7a5f4e'], ['#d8d2c4', '#4f5257'], ['#c7b8a0', '#86705e'], ['#e6e1d6', '#6a6e74'], ['#bfae96', '#5e4b40']];
const HEIGHT = { house: 6.5, residential: 7, garage: 3, shed: 3, roof: 4, outbuilding: 3, carport: 3, apartments: 12, dormitory: 12, commercial: 7, retail: 7,
  office: 15, hotel: 18, industrial: 9, warehouse: 9, manufacture: 10, hangar: 11, parking: 9, school: 8, university: 12, church: 11, cathedral: 25, civic: 9 };

const LITP = { commercial: 0.8, office: 0.85, retail: 0.7, hotel: 0.9, apartments: 0.75, industrial: 0.3, warehouse: 0.25, hangar: 0.5, house: 0.55, residential: 0.6, school: 0.3, church: 0.3 };
const hex = (s) => { const m = /^#?([0-9a-f]{6})$/i.exec(s || ''); return m ? [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4), 16)] : null; };
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return ((h >>> 0) % 1000) / 1000; };
const LX = -0.55, LZ = 0.83;   // light from the south-west-ish (local x east, z north), for wall shading

export function heightOf(p, area) {
  if (p.height > 0) return p.height;
  if (p.num_floors > 0) return p.num_floors * 3.2 + 1;
  const h = HEIGHT[p.class] ?? HEIGHT[p.subtype];
  if (h) return p.class === 'apartments' && area > 1500 ? 15 : h;
  return area < 60 ? 3.5 : area < 200 ? 6.5 : area < 1000 ? 8 : area < 5000 ? 10 : 12;
}

// layer: readTile(...).building; -> geometry arrays in metres around the tile centre (x east, y up, z north)
export function extrudeTile(layer, z, tx, ty, earcut) {
  const E = layer.extent, toLL = tileToLL(z, tx, ty, E), [lon0, lat0] = toLL(E / 2, E / 2), kx = KX * Math.cos(lat0 * Math.PI / 180);
  const pos = [], col = [], idx = [], start = [0], cent = [], glow = [];
  const onEdge = (u) => u <= 0.001 || u >= E - 0.001;
  for (const f of layer.features) {
    const p = f.props; if (f.type !== 3 || p.is_underground) continue;
    const polys = polygons(f.geom().map((r) => clipRing(r, E)).filter((r) => r.length >= 6));
    if (!polys.length) continue;
    // to metres
    const local = polys.map((rings) => rings.map((r) => { const out = new Array(r.length); for (let i = 0; i < r.length; i += 2) { const [lo, la] = toLL(r[i], r[i + 1]); out[i] = (lo - lon0) * kx; out[i + 1] = (la - lat0) * KY; } return out; }));
    let area = 0, cx = 0, cz = 0, n = 0, minx = Infinity, maxx = -Infinity, minz = Infinity, maxz = -Infinity;
    for (const rings of local) {
      const r = rings[0]; let a = 0;
      for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; a += r[i] * r[j + 1] - r[j] * r[i + 1]; cx += r[i]; cz += r[i + 1]; n++;
        minx = Math.min(minx, r[i]); maxx = Math.max(maxx, r[i]); minz = Math.min(minz, r[i + 1]); maxz = Math.max(maxz, r[i + 1]); }
      area += Math.abs(a / 2);
    }
    if (area < 4) continue;
    const H = Math.min(600, heightOf(p, area)), base = p.min_height > 0 ? p.min_height : -(2 + Math.min(40, 0.12 * Math.max(maxx - minx, maxz - minz)));
    if (H <= base + 0.5) continue;
    const hv = hash(p.id || String(cx)), pal = PALETTE[p.class] || PALETTE[p.subtype] || (area < 600 ? HOMES[Math.floor(hv * HOMES.length * 7) % HOMES.length] : DEF), j = 0.92 + 0.16 * hv;
    const wall = (hex(p.facade_color) || hex(pal[0])).map((c) => lin(c) * j), roof = (hex(p.roof_color) || hex(pal[1])).map((c) => lin(c) * j);
    const v0 = pos.length / 3, h2 = hash((p.id || String(cx)) + 'n');
    // at night: some buildings have lit windows (none in sheds and garages)
    const lit = /^(shed|garage|roof|outbuilding|carport|parking)$/.test(p.class || '') ? 0 : h2 < (LITP[p.class] ?? LITP[p.subtype] ?? 0.55) ? 90 + 165 * hash(String(h2)) : 0;
    let gl = 0;
    const put = (x, y, zz, c, k) => { pos.push(x, y, zz); col.push(Math.min(255, c[0] * k * 255), Math.min(255, c[1] * k * 255), Math.min(255, c[2] * k * 255)); glow.push(gl); return pos.length / 3 - 1; };
    for (let pi = 0; pi < local.length; pi++) {
      const rings = local[pi], tileRings = polys[pi];
      // roof
      const flat = [], holes = [];
      for (const r of rings) { if (flat.length) holes.push(flat.length / 2); flat.push(...r); }
      const tri = earcut(flat, holes, 2), rb = pos.length / 3; gl = 0;
      for (let i = 0; i < flat.length; i += 2) put(flat[i], H, flat[i + 1], roof, 1);
      for (let i = 0; i < tri.length; i += 3) {
        const a = tri[i], b = tri[i + 1], c = tri[i + 2];
        // face up: in (x, y, z) with z north, a triangle is up-facing when it turns clockwise seen from above in (x, z)
        const cr = (flat[b * 2] - flat[a * 2]) * (flat[c * 2 + 1] - flat[a * 2 + 1]) - (flat[b * 2 + 1] - flat[a * 2 + 1]) * (flat[c * 2] - flat[a * 2]);
        if (cr < 0) idx.push(rb + a, rb + b, rb + c); else idx.push(rb + a, rb + c, rb + b);
      }
      // walls
      let s = 0; { const r = rings[0]; for (let i = 0; i < r.length; i += 2) { const j2 = (i + 2) % r.length; s += r[i] * r[j2 + 1] - r[j2] * r[i + 1]; } }
      const sgn = s >= 0 ? 1 : -1;   // exterior counter-clockwise: outward is to the right of travel
      gl = lit;
      rings.forEach((r, ri) => {
        const tr = tileRings[ri];
        for (let i = 0; i < r.length; i += 2) {
          const j2 = (i + 2) % r.length;
          if ((onEdge(tr[i]) && onEdge(tr[j2]) && tr[i] === tr[j2]) || (onEdge(tr[i + 1]) && onEdge(tr[j2 + 1]) && tr[i + 1] === tr[j2 + 1])) continue;   // cut by the tile edge
          const ax = r[i], az = r[i + 1], bx = r[j2], bz = r[j2 + 1], dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz); if (len < 0.05) continue;
          const nx = sgn * dz / len, nz = -sgn * dx / len, k = 0.6 + 0.4 * Math.max(0, nx * LX + nz * LZ) + 0.05 * nz;
          const a0 = put(ax, base, az, wall, k), b0 = put(bx, base, bz, wall, k), a1 = put(ax, H, az, wall, k * 1.04), b1 = put(bx, H, bz, wall, k * 1.04);
          // outward-facing: (b0 - a0) × (a1 - a0) = (dx, 0, dz) × (0, h, 0) = (-dz h, 0, dx h): points to -(dz, -dx), the left
          if (sgn > 0) idx.push(a0, a1, b0, b0, a1, b1); else idx.push(a0, b0, a1, b0, b1, a1);
        }
      });
    }
    if (pos.length / 3 === v0) continue;
    start.push(pos.length / 3); cent.push(cx / n, cz / n);
  }
  return { pos: new Float32Array(pos), col: new Uint8Array(col), glow: new Uint8Array(glow), idx: new Uint32Array(idx), start: new Uint32Array(start), cent: new Float32Array(cent), lat0, lon0 };
}
