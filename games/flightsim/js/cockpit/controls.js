// Flight controls in the cockpit, moved by the control positions in the sim state, with the pilot's hands on
// them: a side yoke or stick (SR22 style), a control wheel on a column (Cessna style), rudder pedals, and a
// throttle lever or push-pull knob. Body axes: x right, y up, z aft (metres).
import * as THREE from 'three';

const mat = (color) => new THREE.MeshLambertMaterial({ color, emissive: new THREE.Color(color).multiplyScalar(0.45) });
const SKIN = mat(0xc99a7a), SLEEVE = mat(0x34465c), BLACK = mat(0x1a1a1a), METAL = mat(0x8a8d91);
function box(w, h, d, m, x = 0, y = 0, z = 0) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b; }
function cyl(r, len, m, axis = 'y') { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 12), m); if (axis === 'x') c.rotation.z = Math.PI / 2; if (axis === 'z') c.rotation.x = Math.PI / 2; return c; }

// A low-poly hand closed around a grip that runs along `axis` ('x' horizontal across, 'y' upright), with a forearm.
// side: -1 left hand, 1 right hand. The group's origin is the middle of the grip.
export function hand(side, axis = 'y', { forearm = [0.1, -0.12, 0.28] } = {}) {
  const g = new THREE.Group();
  const palm = box(0.085, 0.09, 0.03, SKIN); palm.position.set(-side * 0.0, 0, 0.032); g.add(palm);
  // four fingers wrapped over the grip, front side
  for (let i = 0; i < 4; i++) {
    const y = 0.033 - i * 0.022, f = new THREE.Group(); f.position.set(0, y, 0);
    const p1 = box(0.02, 0.018, 0.034, SKIN, -side * 0.035, 0, 0.012); const p2 = box(0.034, 0.017, 0.02, SKIN, -side * 0.01, 0, -0.022); const p3 = box(0.02, 0.016, 0.022, SKIN, side * 0.017, 0, -0.01);
    f.add(p1, p2, p3); g.add(f);
  }
  const thumb = box(0.022, 0.05, 0.02, SKIN, side * 0.038, 0.035, 0.0); thumb.rotation.z = side * 0.5; g.add(thumb);
  // wrist and forearm toward the elbow
  const wrist = new THREE.Vector3(0, -0.02, 0.05), elbow = new THREE.Vector3(...forearm).add(wrist);
  const L = wrist.distanceTo(elbow), arm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, L, 10), SLEEVE);
  arm.position.copy(wrist).add(elbow).multiplyScalar(0.5); arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), elbow.clone().sub(wrist).normalize()); g.add(arm);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 10), SKIN); cuff.position.copy(wrist); cuff.quaternion.copy(arm.quaternion); g.add(cuff);
  if (axis === 'x') g.rotation.z = side * Math.PI / 2;     // grip across: turn the hand on its side
  return g;
}

// SR22-style side yoke: a handle out of the side panel that slides fore and aft for pitch and rocks for roll.
function sideYoke(o) {
  const g = new THREE.Group(), base = new THREE.Group(); base.position.set(...o.pos); g.add(base);
  base.add(box(0.06, 0.08, 0.22, BLACK, -o.side * 0.03, 0, 0.0));              // slot in the side panel
  const slide = new THREE.Group(); base.add(slide);
  const shaft = cyl(0.012, 0.09, METAL, 'x'); shaft.position.set(o.side * -0.045, 0, 0); slide.add(shaft);
  const roll = new THREE.Group(); roll.position.set(o.side * -0.09, 0, 0); slide.add(roll);
  const grip = box(0.035, 0.11, 0.04, BLACK); grip.position.set(0, 0.03, 0); roll.add(grip);
  roll.add(box(0.03, 0.02, 0.05, BLACK, 0, 0.09, -0.005));                       // the hat on top
  if (o.hand !== false) { const h = hand(o.side, 'y', { forearm: [o.side * -0.05, -0.12, 0.3] }); h.position.set(0, 0.03, 0); roll.add(h); }
  return { group: g, update(s) { slide.position.z = s.controls.pitch * 0.05; roll.rotation.z = -s.controls.roll * 0.35; } };
}

// Control wheel on a column out of the panel: pushes and pulls for pitch, turns for roll.
function wheel(o) {
  const g = new THREE.Group(), col = new THREE.Group(); col.position.set(...o.pos); g.add(col);
  const shaft = cyl(0.014, 0.35, METAL, 'z'); shaft.position.z = -0.17; col.add(shaft);
  const turn = new THREE.Group(); col.add(turn);
  turn.add(box(0.05, 0.05, 0.04, BLACK, 0, 0, 0));
  const bar = box(0.3, 0.03, 0.03, BLACK, 0, 0.01, 0.005); turn.add(bar);
  for (const sx of [-1, 1]) { const horn = box(0.035, 0.12, 0.035, BLACK, sx * 0.15, 0.05, 0.005); turn.add(horn); }
  if (o.hand !== false) { const h = hand(-1, 'y', { forearm: [-0.08, -0.2, 0.26] }); h.position.set(-0.15, 0.05, 0.005); turn.add(h); }
  return { group: g, update(s) { col.position.z = o.pos[2] + s.controls.pitch * 0.07; turn.rotation.z = -s.controls.roll * 0.8; } };
}

// Rudder pedals on the floor
function pedals(o) {
  const g = new THREE.Group(), L = box(0.08, 0.12, 0.02, BLACK), R = box(0.08, 0.12, 0.02, BLACK);
  L.position.set(o.pos[0] - 0.1, o.pos[1], o.pos[2]); R.position.set(o.pos[0] + 0.1, o.pos[1], o.pos[2]); L.rotation.x = R.rotation.x = -0.6; g.add(L, R);
  return { group: g, update(s) { L.position.z = o.pos[2] + s.controls.yaw * 0.05; R.position.z = o.pos[2] - s.controls.yaw * 0.05; } };
}

// Throttle: levers on a console (SR22 style, or one per engine in a jet) or a push-pull knob in the panel (Cessna style)
function throttle(o) {
  const g = new THREE.Group();
  if (o.type === 'knob') {
    const k = new THREE.Group(); k.position.set(...o.pos); g.add(k);
    const shaft = cyl(0.005, 0.09, METAL, 'z'); shaft.position.z = 0.045; k.add(shaft);
    const knob = cyl(0.018, 0.025, BLACK, 'z'); knob.position.z = 0.09; k.add(knob);
    return { group: g, update(s) { k.position.z = o.pos[2] + (1 - s.controls.throttle) * 0.07; } };
  }
  // one lever per engine, side by side (jets), moving together
  const n = o.count || 1, pivots = [];
  for (let i = 0; i < n; i++) {
    const pivot = new THREE.Group(); pivot.position.set(o.pos[0] + (i - (n - 1) / 2) * (o.spacing || 0.07), o.pos[1], o.pos[2]); g.add(pivot);
    const L = o.length || 0.16;
    pivot.add(box(0.015, L, 0.02, METAL, 0, L / 2, 0));
    pivot.add(n > 1 ? box(0.055, 0.03, 0.035, BLACK, 0, L + 0.01, 0) : box(0.06, 0.035, 0.04, BLACK, 0, L + 0.01, 0));
    pivots.push(pivot);
  }
  return { group: g, update(s) { for (const p of pivots) p.rotation.x = 0.5 - s.controls.throttle * 1.0; } };
}

// Helicopter cyclic: a stick up from the floor between the knees, tilting with the cyclic, the right hand on its grip
function cyclic(o) {
  const g = new THREE.Group(), pivot = new THREE.Group(); pivot.position.set(...o.pos); g.add(pivot);
  const L = o.length || 0.55;
  const shaft = cyl(0.014, L, METAL); shaft.position.y = L / 2; pivot.add(shaft);
  const grip = box(0.04, 0.12, 0.045, BLACK, 0, L + 0.04, 0); pivot.add(grip);
  if (o.hand !== false) { const h = hand(1, 'y', { forearm: [0.06, -0.14, 0.28] }); h.position.set(0, L + 0.04, 0); pivot.add(h); }
  return { group: g, update(s) { pivot.rotation.x = s.controls.pitch * 0.18; pivot.rotation.z = -s.controls.roll * 0.18; } };
}

// Helicopter collective: a lever beside the seat on the left, raised with the collective, the left hand on it
function collective(o) {
  const g = new THREE.Group(), pivot = new THREE.Group(); pivot.position.set(...o.pos); g.add(pivot);
  const L = o.length || 0.5;
  const arm = box(0.035, 0.035, L, METAL, 0, 0, -L / 2); pivot.add(arm);
  const grip = cyl(0.022, 0.13, BLACK, 'z'); grip.position.z = -L + 0.03; pivot.add(grip);
  if (o.hand !== false) { const h = hand(-1, 'x', { forearm: [-0.05, 0.02, 0.3] }); h.position.set(0, 0.03, -L + 0.03); h.rotation.x = Math.PI / 2; pivot.add(h); }
  return { group: g, update(s) { pivot.rotation.x = 0.05 + s.controls.throttle * 0.35; } };
}

// Landing gear handle on the panel: a lever with a wheel-shaped knob, up or down
function gearHandle(o) {
  const g = new THREE.Group(), pivot = new THREE.Group(); pivot.position.set(...o.pos); g.add(pivot);
  pivot.add(box(0.012, 0.012, 0.08, METAL, 0, 0, 0.04));
  const knob = cyl(0.022, 0.018, mat(0xe8e8e8), 'x'); knob.position.set(0, 0, 0.085); pivot.add(knob);
  return { group: g, update(s) { const h = s.systems.gear ? s.systems.gear.handle : 1; pivot.rotation.x += ((h ? -0.5 : 0.5) - pivot.rotation.x) * 0.2; } };
}

export function buildControls(def) {
  const parts = [];
  if (def.stick) parts.push(sideYoke(def.stick));
  if (def.wheel) parts.push(wheel(def.wheel));
  if (def.pedals) parts.push(pedals(def.pedals));
  if (def.throttle) parts.push(throttle(def.throttle));
  if (def.gearHandle) parts.push(gearHandle(def.gearHandle));
  if (def.cyclic) parts.push(cyclic(def.cyclic));
  if (def.collective) parts.push(collective(def.collective));
  const group = new THREE.Group(); for (const p of parts) group.add(p.group);
  return { group, update(s) { for (const p of parts) p.update(s); } };
}
