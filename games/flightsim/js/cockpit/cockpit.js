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
    // ---- the panel: a board tilted back a little (or several boards), its slots, the glare shield over it.
    // Extra panels (side consoles, sub-panels) carry slots the same way; a configuration fills any of them.
    this.panel = null;
    for (const Q of [P, ...(c.extraPanels || [])]) {
      const pg = new THREE.Group(); pg.position.set(...Q.center); pg.rotation.set(-(Q.tilt || (Q === P ? 0.12 : 0)), Q.yaw || 0, Q.roll || 0, 'YXZ');
      const qm = Q === P ? panelM : mat(Q.color || P.color || 0x1b1d20);
      for (const b of (Q.boards || [[0, 0, Q.width, Q.height]])) pg.add(box(b[2], b[3], 0.05, qm, b[0], b[1], -0.025));
      // a painted face (labels, placards, screws) and raised knobs, where the package draws them
      for (const fc of (Q.faces || [])) {
        const cv = document.createElement('canvas'), k = Math.round(2600 * (fc.res || 1)); cv.width = Math.round(fc.w * k); cv.height = Math.round(fc.h * k);
        fc.draw(cv.getContext('2d'), cv.width, cv.height, k);
        const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
        const m = new THREE.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.35 }); m.color.setScalar(0.85);
        const pl = new THREE.Mesh(new THREE.PlaneGeometry(fc.w, fc.h), m); pl.position.set(fc.x, fc.y, 0.0008); pg.add(pl);
      }
      for (const kn of (Q.knobs || [])) {
        const h = kn.h || 0.016, km = mat(kn.color || 0x121212), c = new THREE.Mesh(new THREE.CylinderGeometry(kn.r * 0.85, kn.r, h, 16), km); c.rotation.x = Math.PI / 2; c.position.set(kn.x, kn.y, h / 2); pg.add(c);
        if (kn.skirt) { const sk = new THREE.Mesh(new THREE.CylinderGeometry(kn.r * 1.35, kn.r * 1.4, 0.004, 20), km); sk.rotation.x = Math.PI / 2; sk.position.set(kn.x, kn.y, 0.002); pg.add(sk); }
        const ptr = box(kn.r * 0.22, kn.r * 0.9, 0.002, mat(0xeeeeee), kn.x, kn.y + kn.r * 0.4, h + 0.001); ptr.rotation.z = kn.a || 0; pg.add(ptr);
      }
      for (const t of (Q.toggles || [])) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0032, 0.02, 8), mat(0xc8c8c8)); b.rotation.x = Math.PI / 2 - (t.up === false ? -0.5 : 0.5); b.position.set(t.x, t.y, 0.01); pg.add(b); const n = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.004, 10), mat(0x777777)); n.rotation.x = Math.PI / 2; n.position.set(t.x, t.y, 0.002); pg.add(n); }
      for (const s of resolveSlots(Q, config)) this.addSlot(pg, s, trim);
      this.group.add(pg); if (!this.panel) this.panel = pg;
    }
    const top = P.center[1] + P.height / 2, front = P.center[2] - 0.05;
    // an interior built by the aircraft package itself (canopy frames, consoles, switch fields...)
    if (c.interior) this.group.add(c.interior({ THREE, mat, box, rod, config }));
    if (c.cabin === false) { this.finish(c); return; }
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
    this.finish(c);
  }
  // ---- controls and hands
  finish(c) {
    // the cowling ahead, so there is something of the airplane in front of you
    if (c.cowl) { const cw = new THREE.Mesh(new THREE.CylinderGeometry(c.cowl.r, c.cowl.r * 1.05, c.cowl.len, 20, 1, false, -Math.PI / 2, Math.PI), mat(c.cowl.color || 0xf3f4f2)); cw.rotation.x = Math.PI / 2; cw.rotation.y = Math.PI; cw.position.set(0, c.cowl.y, c.cowl.z); this.group.add(cw); }
    this.controls = buildControls(c.controls || {});
    this.group.add(this.controls.group);
    if (c.compass) this.group.add(this.buildCompass(c.compass));
  }
  // the magnetic direction indicator (14 CFR 91.205(b)(3)): a whiskey compass whose card turns with the heading.
  // The card reads the way a real one does: numbers increase to the left of the lubber line.
  buildCompass(o) {
    const g = new THREE.Group(); g.position.set(...o.pos); if (o.yaw) g.rotation.y = o.yaw;
    const BLACK = mat(0x141416);
    g.add(box(0.075, 0.06, 0.035, BLACK, 0, 0, -0.02));                                    // the case, open at the window
    for (const sy of [-1, 1]) g.add(box(0.075, 0.019, 0.05, BLACK, 0, sy * 0.0205, 0.0));
    for (const sx of [-1, 1]) g.add(box(0.012, 0.06, 0.05, BLACK, sx * 0.0315, 0, 0.0));
    g.add(box(0.03, 0.03, 0.03, BLACK, 0, 0.045, -0.02));                                  // its mount
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 96; const k = cv.getContext('2d');
    k.fillStyle = '#0d0d0d'; k.fillRect(0, 0, 1024, 96); k.strokeStyle = '#f2f2ee'; k.fillStyle = '#f2f2ee'; k.textAlign = 'center'; k.textBaseline = 'middle';
    for (let h = 0; h < 360; h += 5) { const x = (360 - h) % 360 / 360 * 1024; k.lineWidth = h % 10 ? 2 : 3; k.beginPath(); k.moveTo(x, 0); k.lineTo(x, h % 10 ? 18 : 28); k.stroke();
      if (h % 30 === 0) { k.font = '700 34px Arial, sans-serif'; const t = ({ 0: 'N', 90: 'E', 180: 'S', 270: 'W' })[h] || String(h / 10); for (const dx of [0, 1024]) k.fillText(t, x + dx - (x === 0 && dx ? 0 : 0), 58); } }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const card = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.02, 48, 1, true), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    card.position.set(0, 0, 0); g.add(card); this.compassCard = card;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.026), new THREE.MeshBasicMaterial({ color: 0x9fb4c0, transparent: true, opacity: 0.12, depthWrite: false })); win.position.set(0, 0, 0.0255); g.add(win);
    g.add(box(0.0015, 0.026, 0.002, mat(0xe8641c), 0, 0, 0.026));                          // lubber line
    g.add(box(0.06, 0.012, 0.004, mat(0x2a2a2c), 0, -0.022, 0.026));                         // correction card holder
    return g;
  }
  addSlot(pg, s, trim) {
    const ins = instrument(s.instrument), round = s.kind !== 'screen';
    const cv = document.createElement('canvas');
    const px = round ? (s.w > 0.07 ? 256 : 160) : Math.min(640, Math.max(160, Math.round(s.w * 3000))); cv.width = px; cv.height = round ? px : Math.round(px * s.h / s.w);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const face = new THREE.Mesh(round ? new THREE.CircleGeometry(s.w / 2, 40) : new THREE.PlaneGeometry(s.w, s.h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    face.position.set(s.x, s.y, 0.007); pg.add(face);
    if (round) { const ring = new THREE.Mesh(new THREE.RingGeometry(s.w / 2, s.w / 2 + Math.max(0.004, s.w * 0.08), 40), trim); ring.position.set(s.x, s.y, 0.007); pg.add(ring); }
    else pg.add(box(s.w + 0.02, s.h + 0.02, 0.012, mat(0x101112), s.x, s.y, -0.004));
    this.screens.push({ s, ins, cv, g: cv.getContext('2d'), tex, round });
  }
  // redraw the instruments (about 30 times a second) and move the controls
  update(state, ctx, dt) {
    this.controls.update(state, dt);
    if (this.compassCard) this.compassCard.rotation.y = (state.att.hdgMag || 0) * Math.PI / 180;
    this.t += dt; if (this.t < 1 / 30) return; this.t = 0;
    for (const sc of this.screens) {
      const g = sc.g; g.setTransform(1, 0, 0, 1, 0, 0);
      try { if (sc.round) sc.ins.draw(g, sc.cv.width, state, ctx); else sc.ins.draw(g, sc.cv.width, sc.cv.height, state, ctx); } catch (e) { if (!sc.err) console.warn(sc.ins.id, e); sc.err = true; }
      sc.tex.needsUpdate = true;
    }
  }
}
