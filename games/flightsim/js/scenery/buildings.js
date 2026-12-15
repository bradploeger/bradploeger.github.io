// 3D buildings around the aircraft: Overture Maps footprints (OpenStreetMap, Microsoft, Google and others), one
// block mesh per zoom-14 tile (about 2 km), built in a worker. Each building stands on the terrain under its centre;
// walls reach a little below ground so slopes don't show gaps. Far tiles are dropped as you fly on.
import * as THREE from 'three';
import { toLL, onOrigin } from '../world.js';
import { tileJob, localMatrix, lonToTile, latToTile } from './pool.js';
import { LIGHT } from '../sky/light.js';

const Z = 14;
export class Buildings {
  constructor(scene, terrain) {
    this.group = new THREE.Group(); scene.add(this.group);
    this.terrain = terrain; this.tiles = new Map(); this.active = 0; this.maxActive = 4;
    this.radius = 7000;           // metres
    this.maxAgl = 6000;           // above this (m above ground) no new tiles load; the loaded ones stay until far
    this.enabled = localStorage.getItem('flightsim:buildings') !== 'off';
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true, fog: true });
    this.mat.color.setScalar(2);   // the palette is in linear light; lift it to read as daylight walls under the scene's tone mapping
    // lit windows at night: bands one storey apart, on the buildings the worker marked
    this.mat.onBeforeCompile = (sh) => {
      sh.uniforms.uNight = LIGHT.night;
      sh.vertexShader = 'attribute float glow;\nvarying float vGlow;\nvarying float vY;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow / 255.0; vY = position.y;');
      sh.fragmentShader = 'uniform float uNight;\nvarying float vGlow;\nvarying float vY;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\nfloat fl = fract(vY / 3.3); totalEmissiveRadiance += vec3(1.0, 0.72, 0.38) * vGlow * uNight * step(0.4, fl) * step(fl, 0.8) * 0.8;');
    };
    this.v = new THREE.Vector3();
    onOrigin(() => { for (const t of this.tiles.values()) if (t.mesh) this.place(t); });
  }
  setEnabled(on) { this.enabled = on; this.group.visible = on; localStorage.setItem('flightsim:buildings', on ? 'on' : 'off'); }
  update(cam, aglM) {
    if (!this.enabled) return;
    const ll = toLL(cam.x, cam.z), cosl = Math.cos(ll.lat * Math.PI / 180), tileM = 40075016 * cosl / 2 ** Z;
    const fx = lonToTile(ll.lon, Z), fy = latToTile(ll.lat, Z), r = Math.ceil(this.radius / tileM) + 1;
    const want = [];
    if (aglM < this.maxAgl) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = Math.floor(fx) + dx, y = Math.floor(fy) + dy, d = Math.hypot(x + 0.5 - fx, y + 0.5 - fy) * tileM;
      if (d < this.radius + tileM * 0.7) want.push({ x, y, d });
    }
    want.sort((a, b) => a.d - b.d);
    for (const w of want) {
      const key = w.x + '/' + w.y; if (this.tiles.has(key) || this.active >= this.maxActive) continue;
      const t = { key, x: w.x, y: w.y, mesh: null, ver: -1 }; this.tiles.set(key, t); this.active++;
      tileJob('buildings', Z, w.x, w.y).then((m) => { if (this.tiles.get(key) === t && !m.empty) this.build(t, m.g); })
        .catch((e) => { console.warn('buildings', key, e.message); t.failed = true; })
        .finally(() => { this.active--; });
    }
    // drop far tiles
    for (const t of [...this.tiles.values()]) {
      const d = Math.hypot(t.x + 0.5 - fx, t.y + 0.5 - fy) * tileM;
      if (d > this.radius + 3 * tileM) this.drop(t);
    }
    // stand buildings on the ground as finer terrain arrives (a few tiles per call)
    let n = 0; const ver = this.terrain.version || 0;
    for (const t of this.tiles.values()) if (t.mesh && t.ver !== ver && n < 3) { this.grade(t, ver); n++; }
  }
  build(t, g) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(g.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(g.col, 3, true));
    geo.setAttribute('glow', new THREE.BufferAttribute(g.glow, 1));
    geo.setIndex(new THREE.BufferAttribute(g.idx, 1));
    geo.computeVertexNormals();
    t.y0 = Float32Array.from(g.pos.filter((_, i) => i % 3 === 1));   // heights above the building's ground
    for (let i = 1; i < g.pos.length; i += 3) g.pos[i] = -1e5;        // out of sight until the ground under it is known
    t.start = g.start; t.cent = g.cent; t.lat0 = g.lat0; t.lon0 = g.lon0; t.ground = new Float32Array(g.start.length - 1).fill(NaN);
    t.mesh = new THREE.Mesh(geo, this.mat); t.mesh.matrixAutoUpdate = false; t.mesh.visible = false;
    this.place(t); this.group.add(t.mesh);
  }
  place(t) { localMatrix(t.lat0, t.lon0, t.mesh.matrix); t.mesh.matrixWorldNeedsUpdate = true; t.ver = -1; }
  grade(t, ver) {
    const pos = t.mesh.geometry.attributes.position.array, m = t.mesh.matrix, v = this.v; let missing = 0, changed = false;
    for (let b = 0; b < t.ground.length; b++) {
      v.set(t.cent[b * 2], 0, t.cent[b * 2 + 1]).applyMatrix4(m);
      const h = this.terrain.heightAt(v.x, v.z); if (h == null) { missing++; continue; }
      if (Math.abs(h - t.ground[b]) < 0.05) continue;
      t.ground[b] = h; changed = true;
      for (let i = t.start[b]; i < t.start[b + 1]; i++) pos[i * 3 + 1] = t.y0[i] + h;
    }
    if (changed) { t.mesh.geometry.attributes.position.needsUpdate = true; t.mesh.geometry.computeBoundingSphere(); }
    t.ver = missing ? -1 : ver;   // try again next time if the ground wasn't there yet
    t.mesh.visible = missing < t.ground.length;
  }
  drop(t) {
    if (t.mesh) { this.group.remove(t.mesh); t.mesh.geometry.dispose(); }
    this.tiles.delete(t.key);
  }
  count() { let n = 0; for (const t of this.tiles.values()) if (t.mesh) n += t.ground.length; return n; }
}
