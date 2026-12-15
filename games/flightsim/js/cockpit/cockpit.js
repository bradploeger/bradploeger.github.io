// The cockpit seen from the pilot's seat: an interior that frames (and limits) the view, a panel whose slots show
// instruments as live textures, and the controls with the pilot's hands. Everything is built from the aircraft's
// cockpit definition and the chosen panel configuration, in body axes (x right, y up, z aft; metres, origin at the
// center of gravity), and every moving part reads only the sim state.
import * as THREE from 'three';
import { instrument } from '../instruments/index.js';
import { buildControls } from './controls.js';

// interior parts face away from the sun much of the time, so each keeps some of its own color as fill light
const mat = (color, o = {}) => new THREE.MeshLambertMaterial({ color, emissive: new THREE.Color(color).multiplyScalar(0.45), ...o });
function box(w, h, d, m, x = 0, y = 0, z = 0) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b; }
function rod(a, b, r, m) {   // a cylinder from point a to point b
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B);
  const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 10), m); c.position.copy(A).add(B).multiplyScalar(0.5);
  c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); return c;
}

// The panel's slots after the configuration is applied: [{ id, kind, x, y, w, h, instrument }]
export function resolveSlots(panel, config) {
  let slots = panel.slots.map((s) => ({ ...s }));
  for (const [gid, inst] of Object.entries(config.replace || {})) {
    const grp = panel.groups && panel.groups[gid]; if (!grp) continue;
    slots = slots.filter((s) => !grp.slots.includes(s.id));
    slots.push({ id: gid, kind: 'screen', ...grp.screen, instrument: inst });
  }
  for (const s of slots) if (!s.instrument) s.instrument = (config.slots || {})[s.id] || null;
  return slots.filter((s) => s.instrument && instrument(s.instrument));
}

export class Cockpit {
  constructor(def, config) {
    this.def = def; this.group = new THREE.Group(); this.screens = []; this.t = 0;
    const c = def.cockpit, P = c.panel;
    const trim = mat(c.trimColor || 0x2a2d31), panelM = mat(P.color || 0x1b1d20), frameM = mat(c.frameColor || 0xd9d9d6), floorM = mat(0x2b2b2b);
    // ---- the panel: a board tilted back a little, its slots, the glare shield over it
    const pg = new THREE.Group(); pg.position.set(...P.center); pg.rotation.x = -(P.tilt || 0.12);
    pg.add(box(P.width, P.height, 0.05, panelM, 0, 0, -0.025));
    for (const s of resolveSlots(P, config)) {
      const ins = instrument(s.instrument), round = s.kind !== 'screen';
      const cv = document.createElement('canvas');
      const px = round ? 256 : 640; cv.width = px; cv.height = round ? px : Math.round(px * s.h / s.w);
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      const face = new THREE.Mesh(round ? new THREE.CircleGeometry(s.w / 2, 40) : new THREE.PlaneGeometry(s.w, s.h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
      face.position.set(s.x, s.y, 0.007); pg.add(face);
      if (round) { const ring = new THREE.Mesh(new THREE.RingGeometry(s.w / 2, s.w / 2 + 0.008, 40), trim); ring.position.set(s.x, s.y, 0.007); pg.add(ring); }
      else pg.add(box(s.w + 0.02, s.h + 0.02, 0.012, mat(0x101112), s.x, s.y, -0.004));
      this.screens.push({ s, ins, cv, g: cv.getContext('2d'), tex, round });
    }
    this.group.add(pg); this.panel = pg;
    const top = P.center[1] + P.height / 2, front = P.center[2] - 0.05;
    this.group.add(box(P.width + 0.04, 0.03, c.glareDepth || 0.28, trim, P.center[0], top + 0.01, front - (c.glareDepth || 0.28) / 2 + 0.06));
    // ---- the cabin around the pilot: posts, roof, doors, floor (these hide the outside where a real cabin does)
    const W2 = c.cabinHalfWidth || 0.6, roof = c.roofY || 1.05, sill = c.sillY || 0.15, eyeZ = c.eye[2];
    const shield = c.windshield || { baseZ: front - 0.25, topZ: eyeZ - 0.45 };
    for (const sx of [-1, 1]) {
      this.group.add(rod([sx * (W2 - 0.04), top + 0.02, shield.baseZ], [sx * (W2 - 0.08), roof, shield.topZ], c.postRadius || 0.035, frameM));   // windshield posts
      this.group.add(box(0.05, roof - sill + 0.1, 0.06, frameM, sx * W2, (roof + sill) / 2, eyeZ + (c.doorPostZ || 0.55)));                      // door post behind you
      this.group.add(box(0.04, sill + 0.5, (eyeZ + 0.6) - shield.baseZ, trim, sx * (W2 + 0.02), sill - 0.25 - 0.0, (eyeZ + 0.6 + shield.baseZ) / 2)); // door panel below the window
      this.group.add(box(0.04, 0.04, (eyeZ + 0.6) - shield.topZ, frameM, sx * W2, roof - 0.02, (eyeZ + 0.6 + shield.topZ) / 2));                 // roof rail
    }
    if (c.highWing) this.group.add(box(W2 * 2 + 0.1, 0.12, (eyeZ + 0.7) - shield.topZ, mat(c.headlinerColor || 0xbcb8ad), 0, roof + 0.05, (eyeZ + 0.7 + shield.topZ) / 2));   // cabin roof under the wing
    else this.group.add(box(W2 * 2, 0.03, 0.08, frameM, 0, roof, shield.topZ));                                                                 // windshield header bow
    if (c.centerPost) this.group.add(rod([0, top + 0.02, shield.baseZ], [0, roof, shield.topZ], 0.015, frameM));
    this.group.add(box(W2 * 2, 0.04, 1.6, floorM, 0, sill - 0.55, eyeZ + 0.2));
    if (c.console) this.group.add(box(c.console.w, c.console.h, c.console.d, trim, ...c.console.pos));
    // the cowling ahead, so there is something of the airplane in front of you
    if (c.cowl) { const cw = new THREE.Mesh(new THREE.CylinderGeometry(c.cowl.r, c.cowl.r * 1.05, c.cowl.len, 20, 1, false, -Math.PI / 2, Math.PI), mat(c.cowl.color || 0xf3f4f2)); cw.rotation.x = Math.PI / 2; cw.rotation.y = Math.PI; cw.position.set(0, c.cowl.y, c.cowl.z); this.group.add(cw); }
    // ---- controls and hands
    this.controls = buildControls(c.controls || {});
    this.group.add(this.controls.group);
  }
  // redraw the instruments (about 30 times a second) and move the controls
  update(state, ctx, dt) {
    this.controls.update(state, dt);
    this.t += dt; if (this.t < 1 / 30) return; this.t = 0;
    for (const sc of this.screens) {
      const g = sc.g; g.setTransform(1, 0, 0, 1, 0, 0);
      try { if (sc.round) sc.ins.draw(g, sc.cv.width, state, ctx); else sc.ins.draw(g, sc.cv.width, sc.cv.height, state, ctx); } catch (e) { if (!sc.err) console.warn(sc.ins.id, e); sc.err = true; }
      sc.tex.needsUpdate = true;
    }
  }
}
