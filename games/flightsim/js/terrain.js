// Streaming terrain: a quadtree of Web Mercator tiles around the camera, each a height grid from the Terrarium
// elevation tiles (AWS open data) textured with USGS imagery, finer near the aircraft. Runways are flattened into
// the ground ("pads") so the wheels and the drawn runway agree.
import * as THREE from 'three';
import { tileLat, tileLon, lonPx, latPx, D2R, inRing } from '../../../tools/airspace/core/geo.js';
import { W, toXZ, toLL, onOrigin } from './world.js';
import { dim } from './sky/light.js';

const DEM = (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
const IMG = (z, x, y) => `https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/${z}/${y}/${x}`;
const N = 33;                   // grid points per tile side
const MAXZ = 14, MINZ = 7, IMGMAX = 16;
const BASINS = [[32.5, 34.1, -116.5, -115.1], [35.5, 37, -117.4, -116.4]];   // land below sea level: Salton Sea, Death Valley
const belowSeaLand = (lat, lon) => BASINS.some((b) => lat > b[0] && lat < b[1] && lon > b[2] && lon < b[3]);

export class Terrain {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group);
    this.tiles = new Map();    // key -> tile
    this.queue = []; this.active = 0; this.maxActive = 8;
    this.pads = [];            // { ring: [[lon, lat]...] (expanded runway), elevM, bbox }
    this.detail = 2.2;         // split a tile while the camera is closer than detail × its width
    this.radiusKm = 160;
    this.loadedOnce = false;
    this.version = 0;          // goes up whenever ground heights change (a tile arrives, pads move): buildings re-seat
    this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = 256;
    this.g = this.cv.getContext('2d', { willReadFrequently: true });
    onOrigin(() => { for (const t of this.tiles.values()) if (t.mesh) this.placeMesh(t); });
  }
  key(z, x, y) { return z + '/' + x + '/' + y; }

  // ---- which tiles to draw
  update(cam) {
    const ll = toLL(cam.x, cam.z), camAlt = cam.y;
    const want = [];
    const z0 = MINZ, n0 = 2 ** z0;
    const cx = Math.floor(lonPx(ll.lon, z0) / 256), cy = Math.floor(latPx(ll.lat, z0) / 256);
    const visit = (z, x, y) => {
      const t = this.tileInfo(z, x, y);
      const d = Math.hypot(Math.max(0, Math.abs(cam.x - t.cx) - t.half), Math.max(0, Math.abs(cam.z - t.cz) - t.half), Math.max(0, camAlt - t.maxH));
      if (z === z0 && d > this.radiusKm * 1000) return;
      if (z < MAXZ && d < this.detail * t.size) { for (let i = 0; i < 4; i++) visit(z + 1, 2 * x + (i & 1), 2 * y + (i >> 1)); return; }
      want.push(t);
    };
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const x = cx + dx, y = cy + dy; if (y >= 0 && y < n0) visit(z0, (x + n0) % n0, y); }
    // draw each wanted tile, or its nearest loaded ancestor while it loads
    const show = new Set();
    for (const t of want) {
      const tile = this.tiles.get(t.key);
      if (tile && tile.mesh) { show.add(tile); tile.used = performance.now(); continue; }
      this.request(t);
      if (t.z > 10) { const k = t.z - 10; this.request(this.tileInfo(10, t.x >> k, t.y >> k)); }   // a coarse stand-in while it loads
      let z = t.z, x = t.x, y = t.y, found = null;
      while (z > MINZ) { z--; x >>= 1; y >>= 1; const a = this.tiles.get(this.key(z, x, y)); if (a && a.mesh) { found = a; break; } }
      if (found) { show.add(found); found.used = performance.now(); }
    }
    // a shown tile hides its shown descendants (no overlap)
    for (const t of [...show]) {
      let z = t.z, x = t.x, y = t.y;
      while (z > MINZ) { z--; x >>= 1; y >>= 1; const a = this.tiles.get(this.key(z, x, y)); if (a && show.has(a)) { show.delete(t); break; } }
    }
    for (const t of this.tiles.values()) if (t.mesh) t.mesh.visible = show.has(t);
    for (const q of this.queue) q.prio = q.z * 1e6 - Math.hypot(cam.x - q.cx, cam.z - q.cz) / 10;
    this.queue.sort((a, b) => b.prio - a.prio);
    this.pump();
    this.evict();
  }
  tileInfo(z, x, y) {
    const key = this.key(z, x, y), have = this.tiles.get(key);
    const latC = tileLat(y + 0.5, z), lonC = tileLon(x + 0.5, z);
    const [cx, cz] = toXZ(latC, lonC);
    const size = (tileLon(x + 1, z) - tileLon(x, z)) * 111320 * Math.cos(latC * D2R);
    return { key, z, x, y, cx, cz, size, half: size / 2, maxH: have && have.maxH != null ? have.maxH : 0 };
  }
  request(t) {
    if (this.tiles.has(t.key)) return;
    const tile = { ...t, mesh: null, h: null, loading: true, used: performance.now(), prio: 0 };
    this.tiles.set(t.key, tile); this.queue.push(tile);
  }
  pump() {
    while (this.active < this.maxActive && this.queue.length) {
      const t = this.queue.shift(); if (!this.tiles.has(t.key)) continue;
      this.active++;
      this.load(t).catch((e) => { console.warn('tile', t.key, e); t.failed = true; }).finally(() => { this.active--; t.loading = false; this.pump(); });
    }
  }
  evict() {
    if (this.tiles.size < 600) return;
    const old = [...this.tiles.values()].filter((t) => t.mesh && !t.mesh.visible && !t.loading).sort((a, b) => a.used - b.used);
    for (const t of old.slice(0, this.tiles.size - 500)) this.dispose(t);
  }
  dispose(t) {
    if (t.mesh) { this.group.remove(t.mesh); t.mesh.geometry.dispose(); if (t.mesh.material.map) t.mesh.material.map.dispose(); t.mesh.material.dispose(); }
    this.tiles.delete(t.key);
  }
  async fetchImage(url) {
    for (let i = 0; i < 2; i++) {
      try { const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status); return await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); }
      catch (e) { if (i) throw e; }
    }
  }
  async load(t) {
    // heights: Terrarium tiles exist to zoom 15; one tile = one grid
    const im = await this.fetchImage(DEM(t.z, t.x, t.y));
    this.g.drawImage(im, 0, 0); const d = this.g.getImageData(0, 0, 256, 256).data;
    const raw = new Float32Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const px = Math.min(255, Math.round(i / (N - 1) * 256)), py = Math.min(255, Math.round(j / (N - 1) * 256)), k = (py * 256 + px) * 4;
      let e = d[k] * 256 + d[k + 1] + d[k + 2] / 256 - 32768;
      if (e < 0 && !belowSeaLand(tileLat(t.y + j / (N - 1), t.z), tileLon(t.x + i / (N - 1), t.z))) e = 0;
      raw[j * N + i] = e;
    }
    t.raw = raw;
    // imagery: 2 × 2 tiles one zoom finer, in one 512 px texture
    const iz = Math.min(IMGMAX, t.z + 1), f = 2 ** (iz - t.z);
    const cv = document.createElement('canvas'); cv.width = cv.height = 256 * f; const g = cv.getContext('2d');
    g.fillStyle = '#4a5a3a'; g.fillRect(0, 0, cv.width, cv.height);
    await Promise.all([...Array(f * f).keys()].map(async (k) => {
      const ix = k % f, iy = Math.floor(k / f);
      try { g.drawImage(await this.fetchImage(IMG(iz, t.x * f + ix, t.y * f + iy)), ix * 256, iy * 256); } catch (e) { /* leave the fill */ }
    }));
    if (!this.tiles.has(t.key)) return;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
    this.applyPads(t);
    const geo = new THREE.BufferGeometry();
    const nv = N * N + 4 * N;                  // grid + skirt
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
    const uv = new Float32Array(nv * 2);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = (j * N + i) * 2; uv[o] = i / (N - 1); uv[o + 1] = 1 - j / (N - 1); }
    const edge = this.edgeIndices();
    edge.forEach((gi, s) => { uv[(N * N + s) * 2] = uv[gi * 2]; uv[(N * N + s) * 2 + 1] = uv[gi * 2 + 1]; });
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const idx = [];
    for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const a = j * N + i, b = a + 1, c = a + N, e = c + 1; idx.push(a, c, b, b, c, e); }
    // skirts: each edge vertex has a copy dropped below it
    const ring = edge.length;
    for (let s = 0; s < ring - 1; s++) { const a = edge[s], b = edge[s + 1], a2 = N * N + s, b2 = N * N + s + 1; idx.push(a, a2, b, b, a2, b2, a, b, a2, b, b2, a2); }
    geo.setIndex(idx);
    const mat = dim(new THREE.MeshBasicMaterial({ map: tex, fog: true }));
    t.mesh = new THREE.Mesh(geo, mat); t.mesh.frustumCulled = true; t.mesh.visible = false;
    this.placeMesh(t);
    this.group.add(t.mesh);
    this.version++;
  }
  edgeIndices() {
    if (this._edge) return this._edge;
    const e = [];
    for (let i = 0; i < N; i++) e.push(i);
    for (let j = 1; j < N; j++) e.push(j * N + N - 1);
    for (let i = N - 2; i >= 0; i--) e.push((N - 1) * N + i);
    for (let j = N - 2; j >= 0; j--) e.push(j * N);
    return (this._edge = e);
  }
  // vertex positions around the tile center (precision), re-run when the origin moves
  placeMesh(t) {
    const pos = t.mesh.geometry.attributes.position.array;
    const [cx, cz] = toXZ(tileLat(t.y + 0.5, t.z), tileLon(t.x + 0.5, t.z));
    let maxH = -1e9, minH = 1e9;
    for (let j = 0; j < N; j++) {
      const lat = tileLat(t.y + j / (N - 1), t.z);
      for (let i = 0; i < N; i++) {
        const [x, z] = toXZ(lat, tileLon(t.x + i / (N - 1), t.z)), o = (j * N + i) * 3, h = t.h[j * N + i];
        pos[o] = x - cx; pos[o + 1] = h; pos[o + 2] = z - cz; maxH = Math.max(maxH, h); minH = Math.min(minH, h);
      }
    }
    const drop = Math.max(20, t.size / 25);
    this.edgeIndices().forEach((gi, s) => { const o = (N * N + s) * 3; pos[o] = pos[gi * 3]; pos[o + 1] = pos[gi * 3 + 1] - drop; pos[o + 2] = pos[gi * 3 + 2]; });
    t.mesh.position.set(cx, 0, cz); t.cx = cx; t.cz = cz;
    t.mesh.geometry.attributes.position.needsUpdate = true; t.mesh.geometry.computeBoundingSphere();
    t.maxH = maxH; t.minH = minH;
  }
  // ---- runway pads
  setPads(pads) {
    this.pads = pads.map((p) => ({ ...p, bbox: p.ring.reduce((b, [lo, la]) => [Math.min(b[0], lo), Math.min(b[1], la), Math.max(b[2], lo), Math.max(b[3], la)], [999, 999, -999, -999]) }));
    for (const t of this.tiles.values()) if (t.raw) { const before = t.h; this.applyPads(t); if (t.mesh && before !== t.h) this.placeMesh(t); }
    this.version++;
  }
  applyPads(t) {
    const lo0 = tileLon(t.x, t.z), lo1 = tileLon(t.x + 1, t.z), la1 = tileLat(t.y, t.z), la0 = tileLat(t.y + 1, t.z);
    const mine = this.pads.filter((p) => p.bbox[0] < lo1 && p.bbox[2] > lo0 && p.bbox[1] < la1 && p.bbox[3] > la0);
    if (!mine.length) { t.h = t.raw; return; }
    const h = Float32Array.from(t.raw);
    for (let j = 0; j < N; j++) {
      const lat = tileLat(t.y + j / (N - 1), t.z);
      for (let i = 0; i < N; i++) {
        const lon = tileLon(t.x + i / (N - 1), t.z);
        for (const p of mine) if (lon > p.bbox[0] && lon < p.bbox[2] && lat > p.bbox[1] && lat < p.bbox[3] && inRing(lon, lat, p.ring)) { h[j * N + i] = p.elevM; break; }
      }
    }
    t.h = h;
  }
  // ---- ground height at a scene point: the finest loaded tile, same triangles as its mesh
  heightAt(x, z) {
    const ll = toLL(x, z);
    for (let zz = MAXZ; zz >= MINZ; zz--) {
      const fx = lonPx(ll.lon, zz) / 256, fy = latPx(ll.lat, zz) / 256, tx = Math.floor(fx), ty = Math.floor(fy);
      const t = this.tiles.get(this.key(zz, tx, ty));
      if (!t || !t.h) continue;
      const u = (fx - tx) * (N - 1), v = (fy - ty) * (N - 1);
      const i = Math.min(N - 2, Math.floor(u)), j = Math.min(N - 2, Math.floor(v)), a = u - i, b = v - j, H = t.h, o = j * N + i;
      // triangles (a, c, b) and (b, c, e) with a = (i, j), b = (i+1, j), c = (i, j+1), e = (i+1, j+1): split along b–c
      return a + b <= 1 ? H[o] + (H[o + 1] - H[o]) * a + (H[o + N] - H[o]) * b
        : H[o + N + 1] + (H[o + N] - H[o + N + 1]) * (1 - a) + (H[o + 1] - H[o + N + 1]) * (1 - b);
    }
    return null;
  }
  // true when the finest tiles around a point have loaded (used before starting on a runway)
  readyAt(x, z) {
    const ll = toLL(x, z);
    const t = this.tiles.get(this.key(MAXZ, Math.floor(lonPx(ll.lon, MAXZ) / 256), Math.floor(latPx(ll.lat, MAXZ) / 256)));
    return !!(t && t.mesh);
  }
  pending() { return this.queue.length + this.active; }
}
