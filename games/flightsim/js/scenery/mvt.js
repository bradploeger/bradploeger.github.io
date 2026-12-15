// A small Mapbox Vector Tile reader: just enough protobuf to walk layers and features, read their properties,
// and decode geometry in tile units (0..extent, y down). Properties are read first, so a caller can skip a
// feature's geometry cheaply. No dependencies, so it runs in a worker or in Node.

class Reader {
  constructor(buf) { this.b = buf; this.p = 0; }
  varint() {
    let r = 0, s = 0, b;
    do { b = this.b[this.p++]; if (s < 28) r |= (b & 0x7f) << s; else r += (b & 0x7f) * 2 ** s; s += 7; } while (b & 0x80);
    return r;
  }
  skip(wire) {
    if (wire === 0) this.varint(); else if (wire === 1) this.p += 8; else if (wire === 2) { const n = this.varint(); this.p += n; } else if (wire === 5) this.p += 4;
    else throw new Error('mvt: wire type ' + wire);
  }
  sub() { const n = this.varint(), r = new Reader(this.b.subarray(this.p, this.p + n)); this.p += n; return r; }
  str() { const n = this.varint(), s = TD.decode(this.b.subarray(this.p, this.p + n)); this.p += n; return s; }
  packed() { const r = this.sub(), out = []; while (r.p < r.b.length) out.push(r.varint()); return out; }
  f32() { const v = new DataView(this.b.buffer, this.b.byteOffset + this.p, 4).getFloat32(0, true); this.p += 4; return v; }
  f64() { const v = new DataView(this.b.buffer, this.b.byteOffset + this.p, 8).getFloat64(0, true); this.p += 8; return v; }
}
const TD = new TextDecoder();
const zz = (n) => (n >>> 1) ^ -(n & 1);

function readValue(r) {
  let v = null;
  while (r.p < r.b.length) {
    const tag = r.varint(), f = tag >> 3, w = tag & 7;
    if (f === 1) v = r.str(); else if (f === 2) v = r.f32(); else if (f === 3) v = r.f64();
    else if (f === 4 || f === 5) v = r.varint(); else if (f === 6) v = zz(r.varint()); else if (f === 7) v = !!r.varint(); else r.skip(w);
  }
  return v;
}

// -> { [layerName]: { extent, features: [{ type, props, geom() }] } }   geom() -> array of rings/lines: [[x, y, x, y...], ...]
export function readTile(bytes) {
  const r = new Reader(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)), layers = {};
  while (r.p < r.b.length) {
    const tag = r.varint();
    if (tag >> 3 !== 3) { r.skip(tag & 7); continue; }
    const L = r.sub(), keys = [], vals = [], raw = []; let name = '', extent = 4096;
    while (L.p < L.b.length) {
      const t = L.varint(), f = t >> 3;
      if (f === 1) name = L.str(); else if (f === 2) raw.push(L.sub()); else if (f === 3) keys.push(L.str()); else if (f === 4) vals.push(readValue(L.sub()));
      else if (f === 5) extent = L.varint(); else L.skip(t & 7);
    }
    const features = raw.map((F) => {
      let tags = [], type = 0, gpos = -1, gend = -1;
      while (F.p < F.b.length) {
        const t = F.varint(), f = t >> 3;
        if (f === 2) tags = F.packed(); else if (f === 3) type = F.varint();
        else if (f === 4) { const n = F.varint(); gpos = F.p; gend = F.p + n; F.p += n; } else F.skip(t & 7);
      }
      const props = {}; for (let i = 0; i + 1 < tags.length; i += 2) props[keys[tags[i]]] = vals[tags[i + 1]];
      return { type, props, geom: () => decodeGeom(F.b, gpos, gend) };
    });
    layers[name] = { extent, features };
  }
  return layers;
}
function decodeGeom(b, p, end) {
  if (p < 0) return [];
  const r = new Reader(b); r.p = p;
  const out = []; let cur = null, x = 0, y = 0;
  while (r.p < end) {
    const c = r.varint(), id = c & 7, n = c >> 3;
    if (id === 7) { continue; }                                     // ClosePath: rings are closed implicitly
    for (let i = 0; i < n; i++) {
      x += zz(r.varint()); y += zz(r.varint());
      if (id === 1) { cur = [x, y]; out.push(cur); } else cur.push(x, y);
    }
  }
  return out;
}
// Signed area of a ring in tile units; MVT exterior rings are positive (clockwise on screen, y down).
export function ringArea(r) { let a = 0; for (let i = 0, n = r.length; i < n; i += 2) { const j = (i + 2) % n; a += r[i] * r[j + 1] - r[j] * r[i + 1]; } return a / 2; }
// Group rings into polygons: [[outer, hole, hole], ...]
export function polygons(rings) {
  const out = [];
  for (const r of rings) { if (r.length < 6) continue; const a = ringArea(r); if (a > 0 || !out.length) out.push([r]); else if (a < 0) out[out.length - 1].push(r); }
  return out;
}
// Clip a ring to the box [0, e] (Sutherland–Hodgman), so a polygon cut by tile edges meets its neighbour exactly.
export function clipRing(r, e) {
  let pts = r;
  const edges = [[0, 0, 1], [0, e, -1], [1, 0, 1], [1, e, -1]];   // [axis, value, keep side]
  for (const [ax, v, s] of edges) {
    const out = [], n = pts.length; if (!n) break;
    for (let i = 0; i < n; i += 2) {
      const j = (i + 2) % n, ai = pts[i + ax], aj = pts[j + ax], inI = (ai - v) * s >= 0, inJ = (aj - v) * s >= 0;
      if (inI) out.push(pts[i], pts[i + 1]);
      if (inI !== inJ) { const t = (v - ai) / (aj - ai); out.push(pts[i] + (pts[j] - pts[i]) * t, pts[i + 1] + (pts[j + 1] - pts[i + 1]) * t); }
    }
    pts = out;
  }
  return pts;
}
// tile units -> lon/lat
export function tileToLL(z, tx, ty, extent) {
  const n = 2 ** z;
  return (px, py) => {
    const lon = (tx + px / extent) / n * 360 - 180, yy = Math.PI * (1 - 2 * (ty + py / extent) / n);
    return [lon, Math.atan(Math.sinh(yy)) * 180 / Math.PI];
  };
}
