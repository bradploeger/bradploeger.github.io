// Airspace and TFRs around the aircraft: translucent walls from floor to ceiling, in sectional-chart colors,
// and a readout of what the aircraft is in now and what it is about to enter.
import * as THREE from 'three';
import { airspaceNear, volContains, limitsOver } from '../../../tools/airspace/core/faa.js';
import { loadTfrs, tfrVolumes } from '../../../tools/airspace/core/tfr.js';
import { toXZ, toLL, onOrigin } from './world.js';

const M_PER_FT = 0.3048;
export const COLORS = { B: '#4f8dff', C: '#d65cdb', D: '#62b4ff', E: '#b97ad0', E5: '#8a6aa6', VEIL: '#8aa0b5', PR: '#ff5b4f', MOA: '#e39a3b', WA: '#e6c84a', TFR: '#ff3d2e' };
const SHOWN = new Set(['B', 'C', 'D', 'E', 'PR', 'MOA', 'WA', 'TFR']);
const PRIORITY = { TFR: 0, PR: 1, B: 2, C: 3, D: 4, MOA: 5, WA: 6, E: 7, VEIL: 8, E5: 9 };

export class Airspace {
  constructor(scene, terrain) {
    this.group = new THREE.Group(); scene.add(this.group);
    this.terrain = terrain; this.vols = []; this.tfrDoc = null; this.visible = true; this.center = null; this.refFt = 0;
    onOrigin(() => this.rebuild());
  }
  async loadAround(lat, lon, refFt, km = 110) {
    this.center = { lat, lon }; this.refFt = refFt;
    const [vols, doc] = await Promise.all([airspaceNear(lat, lon, km), this.tfrDoc && Date.now() - this.tfrAt < 15 * 60000 ? this.tfrDoc : loadTfrs()]);
    if (doc !== this.tfrDoc) { this.tfrDoc = doc; this.tfrAt = Date.now(); }
    const near = (la, lo) => Math.abs(la - lat) < km / 111 && Math.abs(lo - lon) < km / (111 * Math.cos(lat * Math.PI / 180));
    this.vols = [...vols, ...tfrVolumes(doc, near)];
    this.rebuild();
    return this.vols;
  }
  ground(lat, lon) { const [x, z] = toXZ(lat, lon), h = this.terrain.heightAt(x, z); return (h == null ? this.refFt * M_PER_FT : h) / M_PER_FT; }
  rebuild() {
    for (const m of [...this.group.children]) { this.group.remove(m); m.geometry.dispose(); m.material.dispose(); }
    for (const v of this.vols) {
      if (!SHOWN.has(v.layer)) continue;
      const col = new THREE.Color(COLORS[v.layer]);
      // walls use the area's reference ground for limits given above ground
      const [loFt, hiFt] = limitsOver(v, this.refFt);
      const y0 = Math.max(-100, (isFinite(loFt) ? loFt : this.refFt - 300) * M_PER_FT), y1 = Math.min(hiFt, 60000) * M_PER_FT;
      for (const poly of v.polys) for (const ring of poly) {
        const pts = ring.map(([lo, la]) => toXZ(la, lo));
        const pos = [], line = [];
        for (let i = 0; i < pts.length; i++) {
          const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length];
          pos.push(ax, y0, az, bx, y0, bz, ax, y1, az, bx, y0, bz, bx, y1, bz, ax, y1, az);
          line.push(ax, y1, az, bx, y1, bz, ax, y0, az, bx, y0, bz);
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        const wall = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: v.layer === 'TFR' || v.layer === 'PR' ? 0.16 : 0.1, side: THREE.DoubleSide, depthWrite: false, fog: true }));
        wall.renderOrder = 2; this.group.add(wall);
        const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(line, 3));
        const edge = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.75, fog: true }));
        edge.renderOrder = 3; this.group.add(edge);
      }
    }
    this.group.visible = this.visible;
  }
  // Volumes containing a point (sorted by importance), plus the first one entered along a straight line ahead.
  status(x, z, yM, vel, lookS = 60) {
    const ll = toLL(x, z), ft = yM / M_PER_FT, gft = this.ground(ll.lat, ll.lon);
    const inside = this.vols.filter((v) => volContains(v, ll.lat, ll.lon, ft, gft)).sort((a, b) => PRIORITY[a.layer] - PRIORITY[b.layer]);
    let ahead = null;
    if (vel && Math.hypot(vel.x, vel.z) > 15) {
      const ids = new Set(inside.map((v) => v.id));
      for (let s = 10; s <= lookS && !ahead; s += 10) {
        const p = toLL(x + vel.x * s, z + vel.z * s), f = (yM + vel.y * s) / M_PER_FT;
        const hit = this.vols.filter((v) => !ids.has(v.id) && ['B', 'C', 'D', 'PR', 'TFR', 'MOA'].includes(v.layer) && volContains(v, p.lat, p.lon, f, gft));
        if (hit.length) ahead = { v: hit.sort((a, b) => PRIORITY[a.layer] - PRIORITY[b.layer])[0], s };
      }
    }
    return { inside, ahead, ft, classA: ft >= 18000 && ft < 60000 };
  }
}
