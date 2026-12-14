// Live traffic around the aircraft from the ADS-B feed, extrapolated between updates, with labels and alerts.
import * as THREE from 'three';
import { fetchTraffic } from '../../../tools/airspace/core/traffic.js';
import { toXZ } from './world.js';

const M_PER_FT = 0.3048, KT = 0.514444;
function label(text, color) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); g.font = '600 26px "Barlow Semi Condensed", Arial';
  const w = Math.ceil(g.measureText(text).width) + 16; c.width = w; c.height = 36;
  g.font = '600 26px "Barlow Semi Condensed", Arial'; g.fillStyle = 'rgba(5,12,20,0.55)'; g.fillRect(0, 0, w, 36); g.fillStyle = color; g.textBaseline = 'middle'; g.fillText(text, 8, 19);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, sizeAttenuation: false, depthTest: false, transparent: true }));
  s.scale.set(0.045 * w / 36, 0.045, 1); s.center.set(0, -0.6); s.renderOrder = 10;
  return s;
}
// a generic airliner-ish silhouette scaled by size (span in metres)
function model(span, color) {
  const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color });
  const L = span * 1.0;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(span * 0.055, span * 0.045, L, 8), m); body.rotation.x = Math.PI / 2; g.add(body);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(span, span * 0.02, span * 0.16), m); wing.position.z = -L * 0.02; g.add(wing);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(span * 0.36, span * 0.015, span * 0.09), m); tail.position.z = L * 0.44; g.add(tail);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(span * 0.015, span * 0.16, span * 0.1), m); fin.position.set(0, span * 0.08, L * 0.44); g.add(fin);
  return g;
}
const SPAN = { A1: 11, A2: 16, A3: 34, A4: 40, A5: 60, A6: 12, A7: 11, B1: 15, B4: 9 };

export class Traffic {
  constructor(scene) { this.group = new THREE.Group(); scene.add(this.group); this.map = new Map(); this.err = null; this.timer = null; this.visible = true; this.alert = null; }
  start(getLL) { this.getLL = getLL; this.poll(); }
  async poll() {
    clearTimeout(this.timer);
    if (document.visibilityState === 'visible' && this.visible) {
      const { lat, lon } = this.getLL();
      try { this.ingest(await fetchTraffic(lat, lon, 40)); this.err = null; } catch (e) { this.err = e.message || String(e); }
    }
    this.timer = setTimeout(() => this.poll(), 10000);
  }
  ingest(list) {
    const seen = new Set();
    for (const a of list) {
      seen.add(a.hex);
      let o = this.map.get(a.hex);
      if (!o) {
        o = { obj: model(SPAN[a.cat] || 30, a.ground ? 0x9aa4ad : 0xf2f4f6) };
        o.obj.add((o.lab = label((a.cs || a.hex).toUpperCase(), '#e8f1ff')));
        this.group.add(o.obj); this.map.set(a.hex, o);
      }
      o.a = a;
    }
    for (const [k, o] of this.map) if (!seen.has(k)) { this.group.remove(o.obj); o.obj.traverse((m) => { if (m.material) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); } if (m.geometry) m.geometry.dispose(); }); this.map.delete(k); }
  }
  // place everyone for time now; returns the closest threat for a traffic alert
  update(now, own, groundAt) {
    this.group.visible = this.visible; let threat = null;
    for (const o of this.map.values()) {
      const a = o.a, s = Math.min(60, Math.max(0, (now - a.t0) / 1000));
      let [x, z] = toXZ(a.lat, a.lon);
      const trk = a.track == null ? 0 : a.track * Math.PI / 180, d = a.gs * KT * s;
      x += Math.sin(trk) * d; z -= Math.cos(trk) * d;
      let y = a.ground ? (groundAt(x, z) ?? 0) + 2 : (a.ft + a.vs * s / 60) * M_PER_FT;
      o.obj.position.set(x, y, z); o.obj.rotation.set(0, -trk, 0);
      const dx = x - own.x, dz = z - own.z, dy = y - own.y, dist = Math.hypot(dx, dz);
      // label: callsign, altitude (hundreds of ft), relative
      const rel = Math.round(dy / M_PER_FT / 100);
      const txt = (a.cs || a.hex).toUpperCase() + '  ' + (a.ground ? 'GND' : (rel >= 0 ? '+' : '') + String(rel).padStart(2, '0')) + (a.type ? '  ' + a.type : '');
      if (o.txt !== txt) { o.obj.remove(o.lab); o.lab.material.map.dispose(); o.lab.material.dispose(); o.obj.add((o.lab = label(txt, Math.abs(dy) < 300 && dist < 5556 ? '#ffd24a' : '#e8f1ff'))); o.txt = txt; }
      o.lab.visible = dist < 40000;
      if (!a.ground && dist < 3700 && Math.abs(dy) < 300 && (!threat || dist < threat.dist)) threat = { a, dist, dy, brg: Math.atan2(dx, -dz) };
    }
    this.alert = threat;
  }
}
