// Flight controls in the cockpit, moved by the control positions in the sim state, with the pilot's hands on
// them: a side yoke or stick (SR22 style), a control wheel on a column (Cessna style), rudder pedals, and a
// throttle lever or push-pull knob. Body axes: x right, y up, z aft (metres).
import * as THREE from 'three';

const mat = (color) => new THREE.MeshLambertMaterial({ color, emissive: new THREE.Color(color).multiplyScalar(0.45) });
const SKIN = mat(0xc99a7a), SLEEVE = mat(0x34465c), BLACK = mat(0x1a1a1a), METAL = mat(0x8a8d91);
function box(w, h, d, m, x = 0, y = 0, z = 0) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b; }
function cyl(r, len, m, axis = 'y') { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 12), m); if (axis === 'x') c.rotation.z = Math.PI / 2; if (axis === 'z') c.rotation.x = Math.PI / 2; return c; }

// A hand closed around a grip of about 2 cm radius, with wrist and forearm. Rounded segments (capsules and an
// ellipsoid palm), so it reads as a hand rather than a toy. The grip runs along `axis`: 'y' upright (sticks,
// yoke horns) or 'z' fore and aft (a collective), and the hand closes the way a real one does: for a right hand
// on an upright stick the palm is on the right-rear of the grip, the fingers wrap around the front to the left and
// the thumb rests on top. side: -1 left hand, 1 right hand. The group's origin is the middle of the grip.
// forearm: from the wrist toward the elbow, in the caller's frame.
const SKIN_S = new THREE.MeshLambertMaterial({ color: 0xd2a183, emissive: new THREE.Color(0xd2a183).multiplyScalar(0.32) });
const UP = new THREE.Vector3(0, 1, 0);
function capsule(a, b, r, m) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = Math.max(0.001, A.distanceTo(B));
  const c = new THREE.Mesh(new THREE.CapsuleGeometry(r, L, 3, 8), m); c.position.copy(A).add(B).multiplyScalar(0.5);
  c.quaternion.setFromUnitVectors(UP, B.clone().sub(A).normalize()); return c;
}
export function hand(side, axis = 'y', { forearm = [0.1, -0.12, 0.28], skin = SKIN_S, sleeve = SLEEVE } = {}) {
  const g = new THREE.Group(), H = new THREE.Group(); g.add(H);
  const P = (phi, y, R) => [side * Math.sin(phi * Math.PI / 180) * R, y, Math.cos(phi * Math.PI / 180) * R];
  // palm: an ellipsoid on the outside of the grip, turned to lie along it
  const phiP = 62, pc = new THREE.Vector3(...P(phiP, -0.004, 0.043));
  const radial = new THREE.Vector3(side * Math.sin(phiP * Math.PI / 180), 0, Math.cos(phiP * Math.PI / 180)), tang = new THREE.Vector3().crossVectors(UP, radial);
  const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), skin); palm.scale.set(0.04, 0.05, 0.017);
  palm.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(tang, UP, radial)); palm.position.copy(pc); H.add(palm);
  // four fingers curled around the front, each three rounded segments
  const fingers = [[0.029, 1, 0.0088], [0.009, 1.04, 0.009], [-0.011, 0.97, 0.0086], [-0.029, 0.82, 0.0076]];
  for (const [y, k, r] of fingers) {
    const a0 = 92, a1 = 92 + 52 * k, a2 = a1 + 50 * k, a3 = a2 + 42 * k, R0 = 0.04, R = 0.02 + r + 0.001;
    const j0 = P(a0, y, R0), j1 = P(a1, y, R + 0.002), j2 = P(a2, y, R), j3 = P(a3, y, R - 0.001);
    H.add(capsule(j0, j1, r, skin), capsule(j1, j2, r * 0.94, skin), capsule(j2, j3, r * 0.86, skin));
    const kn = new THREE.Mesh(new THREE.SphereGeometry(r * 1.15, 10, 8), skin); kn.position.set(...P(a0 - 6, y, R0 + 0.004)); H.add(kn);   // knuckle
  }
  // thumb: from the heel of the hand up over the top of the grip
  const t0 = P(18, -0.005, 0.046), t1 = P(-12, 0.038, 0.032), t2 = P(-55, 0.058, 0.014);
  H.add(capsule(t0, t1, 0.0115, skin), capsule(t1, t2, 0.0105, skin));
  // wrist and forearm (a sleeve)
  const w0 = new THREE.Vector3(...P(phiP, -0.052, 0.048));
  H.add(capsule(P(phiP, -0.02, 0.045), w0.toArray(), 0.022, skin));
  if (axis === 'z') H.rotation.x = -Math.PI / 2;     // grip fore and aft: the back of the hand up
  H.updateMatrix(); const wrist = w0.clone().applyMatrix4(H.matrix), elbow = wrist.clone().add(new THREE.Vector3(...forearm));
  const L = wrist.distanceTo(elbow), arm = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.045, L, 14), sleeve);
  arm.position.copy(wrist).lerp(elbow, 0.5).add(elbow.clone().sub(wrist).normalize().multiplyScalar(0.015));
  arm.quaternion.setFromUnitVectors(UP, elbow.clone().sub(wrist).normalize()); g.add(arm);
  const cuff = new THREE.Mesh(new THREE.SphereGeometry(0.033, 12, 8), sleeve); cuff.position.copy(wrist).add(elbow.clone().sub(wrist).normalize().multiplyScalar(0.015)); cuff.scale.set(1, 1, 1); g.add(cuff);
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
  if (o.style === 'ramshorn') return ramshorn(o);
  const g = new THREE.Group(), col = new THREE.Group(); col.position.set(...o.pos); g.add(col);
  const shaft = cyl(0.014, 0.35, METAL, 'z'); shaft.position.z = -0.17; col.add(shaft);
  const turn = new THREE.Group(); col.add(turn);
  turn.add(box(0.05, 0.05, 0.04, BLACK, 0, 0, 0));
  const bar = box(0.3, 0.03, 0.03, BLACK, 0, 0.01, 0.005); turn.add(bar);
  for (const sx of [-1, 1]) { const horn = box(0.035, 0.12, 0.035, BLACK, sx * 0.15, 0.05, 0.005); turn.add(horn); }
  if (o.hand !== false) { const h = hand(-1, 'y', { forearm: [-0.08, -0.2, 0.26] }); h.position.set(-0.15, 0.05, 0.005); turn.add(h); }
  return { group: g, update(s) { col.position.z = o.pos[2] + s.controls.pitch * 0.07; turn.rotation.z = -s.controls.roll * 0.8; } };
}

// A ram's-horn yoke (business jet style) on a column that rises from the floor: a center hub with a pad, two horns
// that sweep out, down and up into the grips. The column tilts fore and aft about the floor for pitch; the yoke
// turns for roll. o.pos is the hub; o.floorY the floor. The pilot's left hand is on the left horn.
function ramshorn(o) {
  const g = new THREE.Group(), piv = new THREE.Group(), H = o.pos[1] - (o.floorY != null ? o.floorY : o.pos[1] - 0.5);
  piv.position.set(o.pos[0], o.pos[1] - H, o.pos[2] + 0.05); g.add(piv);
  piv.add(box(0.07, H - 0.04, 0.05, BLACK, 0, (H - 0.04) / 2, 0));                          // the column
  piv.add(box(0.1, 0.12, 0.09, mat(0x101010), 0, 0.06, 0));                                 // its boot at the floor
  const turn = new THREE.Group(); turn.position.set(0, H, -0.05); piv.add(turn);
  turn.add(box(0.05, 0.05, 0.07, BLACK, 0, 0, 0.02));
  turn.add(box(0.15, 0.085, 0.035, mat(0x26282b), 0, 0.005, 0.055));                       // the center pad
  turn.add(box(0.05, 0.012, 0.002, mat(0x777a80), 0, 0.02, 0.074));                          // its emblem
  for (const sx of [-1, 1]) {
    const path = new THREE.CatmullRomCurve3([[0.04, -0.02], [0.1, -0.045], [0.145, -0.02], [0.16, 0.05], [0.145, 0.12]].map(([x, y]) => new THREE.Vector3(sx * x, y, 0.05)));
    turn.add(new THREE.Mesh(new THREE.TubeGeometry(path, 20, 0.017, 10), BLACK));
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.019, 12, 8), BLACK); cap.position.set(sx * 0.145, 0.12, 0.05); turn.add(cap);
    turn.add(box(0.012, 0.012, 0.008, mat(0x3a3a3a), sx * 0.15, 0.13, 0.04));               // trim and AP disconnect switches
  }
  if (o.hand !== false) { const h = hand(-1, 'y', { forearm: [-0.08, -0.2, 0.26] }); h.position.set(-0.155, 0.055, 0.05); turn.add(h); }
  return { group: g, update(s) { piv.rotation.x = s.controls.pitch * 0.12; turn.rotation.z = -s.controls.roll * 0.8; } };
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
    if (o.grip) { const gr = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.022, 4, 10), mat(o.grip)); gr.rotation.z = Math.PI / 2; gr.position.set(0, L + 0.01, 0); pivot.add(gr); }
    else pivot.add(n > 1 ? box(0.055, 0.03, 0.035, BLACK, 0, L + 0.01, 0) : box(0.06, 0.035, 0.04, BLACK, 0, L + 0.01, 0));
    pivots.push(pivot);
  }
  return { group: g, update(s) { for (const p of pivots) p.rotation.x = 0.5 - s.controls.throttle * 1.0; } };
}

// Cyclic or center stick: up from the floor between the knees, tilting with the controls, the right hand on its
// grip. `curve` bends the shaft back toward the pilot the way a helicopter cyclic does.
function cyclic(o) {
  const g = new THREE.Group(), pivot = new THREE.Group(); pivot.position.set(...o.pos); g.add(pivot);
  const L = o.length || 0.55, top = new THREE.Vector3(0, L, o.curve ? 0.07 : 0);
  if (o.curve) {
    const path = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, L * 0.3, -0.05), new THREE.Vector3(0, L * 0.62, -0.02), new THREE.Vector3(0, L * 0.85, 0.05), top]);
    pivot.add(new THREE.Mesh(new THREE.TubeGeometry(path, 24, 0.014, 10), BLACK));
    const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.08, 14), BLACK); boot.position.y = 0.03; pivot.add(boot);
  } else { const shaft = cyl(0.014, L, METAL); shaft.position.y = L / 2; pivot.add(shaft); }
  const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.019, 0.09, 4, 12), BLACK); grip.position.copy(top).add(new THREE.Vector3(0, 0.055, 0)); pivot.add(grip);
  const hat = box(0.02, 0.012, 0.02, mat(0x555555)); hat.position.copy(top).add(new THREE.Vector3(0, 0.12, -0.005)); pivot.add(hat);
  if (o.hand !== false) { const h = hand(1, 'y', { forearm: [0.07, -0.14, 0.27] }); h.position.copy(top).add(new THREE.Vector3(0, 0.05, 0)); pivot.add(h); }
  return { group: g, update(s) { pivot.rotation.x = s.controls.pitch * 0.18; pivot.rotation.z = -s.controls.roll * 0.18; } };
}

// Helicopter collective: a lever beside the seat on the left, raised with the collective. The twist-grip throttle
// and the switch box are at its forward end, the left hand on the grip.
function collective(o) {
  const g = new THREE.Group(), pivot = new THREE.Group(); pivot.position.set(...o.pos); g.add(pivot);
  const L = o.length || 0.5;
  const tube = cyl(0.016, L, BLACK, 'z'); tube.position.z = -L / 2; pivot.add(tube);
  pivot.add(box(0.06, 0.06, 0.08, BLACK, 0, -0.01, 0.02));                     // the pivot housing
  const grip = cyl(0.021, 0.11, mat(0x2a2a2a), 'z'); grip.position.z = -L + 0.03; pivot.add(grip);
  const sw = box(0.045, 0.04, 0.05, BLACK, 0, 0.01, -L - 0.045); pivot.add(sw);  // switch box (starter, idle release)
  if (o.hand !== false) { const h = hand(-1, 'z', { forearm: [-0.06, -0.06, 0.28] }); h.position.set(0, 0, -L + 0.03); pivot.add(h); }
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
  const parts = [], each = (v, f) => { if (v) for (const o of [].concat(v)) parts.push(f(o)); };
  each(def.stick, sideYoke); each(def.wheel, wheel); each(def.pedals, pedals); each(def.throttle, throttle);
  each(def.gearHandle, gearHandle); each(def.cyclic, cyclic); each(def.collective, collective);
  const group = new THREE.Group(); for (const p of parts) group.add(p.group);
  return { group, update(s) { for (const p of parts) p.update(s); } };
}
