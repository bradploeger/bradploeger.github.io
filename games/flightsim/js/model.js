// A simple low-poly SR22 for the chase view (body axes: x right, y up, z aft; origin at the center of gravity).
import * as THREE from 'three';

export function sr22Model() {
  const g = new THREE.Group();
  const white = new THREE.MeshLambertMaterial({ color: 0xf3f4f2 }), blue = new THREE.MeshLambertMaterial({ color: 0x1f4f8f }),
    glass = new THREE.MeshLambertMaterial({ color: 0x1b2633 }), dark = new THREE.MeshLambertMaterial({ color: 0x222222 });
  // fuselage: a lathe along z (nose at -2.2, tail at +5.6)
  const prof = [[0, -2.35], [0.32, -2.25], [0.55, -1.9], [0.62, -1.2], [0.64, 0], [0.55, 1.4], [0.38, 3.2], [0.2, 5.0], [0.08, 5.7], [0, 5.75]];
  const lathe = new THREE.LatheGeometry(prof.map(([r, z]) => new THREE.Vector2(r, z)), 16); lathe.rotateX(Math.PI / 2);
  const body = new THREE.Mesh(lathe, white); body.scale.set(1, 1.05, 1); g.add(body);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), glass); canopy.scale.set(0.95, 0.75, 2.1); canopy.position.set(0, 0.25, -0.2); canopy.userData.exterior = true; g.add(canopy);
  // wing: low, slight taper and dihedral
  const wingShape = (side) => {
    const geo = new THREE.BoxGeometry(5.6, 0.16, 1.3); geo.translate(side * 2.95, -0.45, 0.15);
    const pos = geo.attributes.position; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), t = Math.abs(x) / 5.8; pos.setZ(i, pos.getZ(i) * (1 - 0.35 * t)); pos.setY(i, pos.getY(i) + Math.abs(x) * 0.07); }
    return new THREE.Mesh(geo, white);
  };
  g.add(wingShape(-1), wingShape(1));
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, 6.4), blue); stripe.position.set(0.63, -0.05, 1.5); g.add(stripe); const s2 = stripe.clone(); s2.position.x = -0.63; g.add(s2); stripe.userData.exterior = s2.userData.exterior = true;
  const hstab = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.08, 0.85), white); hstab.position.set(0, 0.05, 5.1); g.add(hstab);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.45, 1.0), white); fin.position.set(0, 0.8, 5.2); fin.rotation.x = -0.35; g.add(fin);
  // fixed gear with fairings
  for (const [x, y, z] of [[0, -1.12, -1.55], [-1.6, -1.15, 0.3], [1.6, -1.15, 0.3]]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 12), dark); wheel.rotation.z = Math.PI / 2; wheel.position.set(x, y + 0.22, z); g.add(wheel);
    const fair = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), white); fair.scale.set(0.5, 0.75, 1.3); fair.position.set(x, y + 0.3, z); g.add(fair);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 0.12), white); leg.position.set(x * 0.8, y + 0.6, z); g.add(leg);
  }
  // propeller disc (spins) and spinner
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.4, 12), white); spinner.rotation.x = -Math.PI / 2; spinner.position.set(0, 0, -2.5); g.add(spinner);
  const prop = new THREE.Group(); prop.position.set(0, 0, -2.38);
  for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.98, 0.03), dark); b.position.y = 0.49; const arm = new THREE.Group(); arm.rotation.z = i * 2 * Math.PI / 3; arm.add(b); prop.add(arm); }
  g.add(prop); g.userData.prop = prop; prop.userData.exterior = true;
  // seen from the cockpit, the spinning propeller is a faint disc
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.98, 32), new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.05, depthWrite: false, side: THREE.DoubleSide }));
  disc.position.set(0, 0, -2.4); disc.userData.interior = true; disc.visible = false; g.add(disc);
  return g;
}

// A simple low-poly Cessna 150: high strut-braced wing, square-ish fuselage, tricycle gear with spring-steel mains.
export function c150Model() {
  const g = new THREE.Group();
  const white = new THREE.MeshLambertMaterial({ color: 0xf1f1ec }), red = new THREE.MeshLambertMaterial({ color: 0xb3262b }),
    glass = new THREE.MeshLambertMaterial({ color: 0x1b2633 }), dark = new THREE.MeshLambertMaterial({ color: 0x222222 }), metal = new THREE.MeshLambertMaterial({ color: 0x9a9c9f });
  // fuselage: a lathe along z, flattened into a boxier section (nose at -2.1, tail at +4.9)
  const prof = [[0, -2.15], [0.3, -2.05], [0.48, -1.7], [0.55, -1.0], [0.58, 0], [0.5, 1.2], [0.33, 2.8], [0.2, 4.4], [0.1, 4.9], [0, 4.95]];
  const lathe = new THREE.LatheGeometry(prof.map(([r, z]) => new THREE.Vector2(r, z)), 8); lathe.rotateX(Math.PI / 2); lathe.rotateZ(Math.PI / 8);
  const body = new THREE.Mesh(lathe, white); body.scale.set(1, 1.35, 1); body.position.y = 0.05; g.add(body);
  // cabin: windows on the sides and the windshield (exterior only)
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.5, 1.5), glass); cabin.position.set(0, 0.68, -0.1); cabin.userData.exterior = true; g.add(cabin);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.07, 3.8), red); stripe.position.set(0, 0.0, 1.6); stripe.userData.exterior = true; g.add(stripe);
  // high wing with a slight dihedral, and its struts
  for (const side of [-1, 1]) {
    const geo = new THREE.BoxGeometry(4.4, 0.14, 1.49); geo.translate(side * 2.75, 0, 0);
    const pos = geo.attributes.position; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); pos.setY(i, pos.getY(i) + Math.abs(x) * 0.025); if (Math.abs(x) > 2.6) pos.setZ(i, pos.getZ(i) * (1 - 0.25 * (Math.abs(x) - 2.6) / 2.4)); }
    const wing = new THREE.Mesh(geo, white); wing.position.set(0, 1.05, -0.05); g.add(wing);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 1.0), red); tip.position.set(side * 4.95, 1.17, 0.0); g.add(tip);
    const a = new THREE.Vector3(side * 0.5, -0.45, 0.1), b = new THREE.Vector3(side * 2.55, 1.02, 0.05), L = a.distanceTo(b);
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.05, L, 0.14), white); strut.position.copy(a).add(b).multiplyScalar(0.5);
    strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); g.add(strut);
  }
  const center = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 1.49), white); center.position.set(0, 1.05, -0.05); g.add(center);
  // tail
  const hstab = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.07, 0.9), white); hstab.position.set(0, 0.05, 4.45); g.add(hstab);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.35, 1.1), white); fin.position.set(0, 0.75, 4.4); fin.rotation.x = -0.4; g.add(fin);
  const finStripe = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.9), red); finStripe.position.set(0, 1.1, 4.55); finStripe.rotation.x = -0.4; g.add(finStripe);
  // gear: nose strut and spring-steel mains
  for (const [x, z, nose] of [[0, -1.35, true], [-0.99, 0.35, false], [0.99, 0.35, false]]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 12), dark); wheel.rotation.z = Math.PI / 2; wheel.position.set(x, -1.0, z); g.add(wheel);
    const top = nose ? new THREE.Vector3(0, -0.4, z + 0.05) : new THREE.Vector3(x * 0.45, -0.5, z), bot = new THREE.Vector3(x, -1.0, z), L = top.distanceTo(bot);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(nose ? 0.06 : 0.05, L, nose ? 0.06 : 0.1), nose ? metal : white);
    leg.position.copy(top).add(bot).multiplyScalar(0.5); leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), bot.clone().sub(top).normalize()); g.add(leg);
  }
  // propeller (two blades) and spinner
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 12), white); spinner.rotation.x = -Math.PI / 2; spinner.position.set(0, -0.05, -2.25); g.add(spinner);
  const prop = new THREE.Group(); prop.position.set(0, -0.05, -2.1);
  for (let i = 0; i < 2; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.86, 0.03), dark); b.position.y = 0.43; const arm = new THREE.Group(); arm.rotation.z = i * Math.PI; arm.add(b); prop.add(arm); }
  g.add(prop); g.userData.prop = prop; prop.userData.exterior = true;
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.87, 32), new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.05, depthWrite: false, side: THREE.DoubleSide }));
  disc.position.set(0, -0.05, -2.12); disc.userData.interior = true; disc.visible = false; g.add(disc);
  return g;
}

// ---------------------------------------------------------------- jets
const lam = (color) => new THREE.MeshLambertMaterial({ color });
function latheBody(prof, mat, seg = 20) {
  const geo = new THREE.LatheGeometry(prof.map(([r, z]) => new THREE.Vector2(r, z)), seg); geo.rotateX(Math.PI / 2);
  return new THREE.Mesh(geo, mat);
}
// A swept, tapered surface from the root out to the side: chord root -> tip, leading edge moving aft by `sweep` at the
// tip, rising by `dihedral` metres per metre of span. Root centre at (x0, y0, z0).
function surface(side, { x0 = 0, y0 = 0, z0 = 0, half, root, tip, sweep = 0, dihedral = 0, t = 0.15 }, mat) {
  const geo = new THREE.BoxGeometry(half, t, root, 6, 1, 1); geo.translate(half / 2, 0, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), k = x / half, z = pos.getZ(i);           // z in [-root/2, root/2]
    const c = root + (tip - root) * k, le = -root / 2 + sweep * k;     // leading edge moves aft
    pos.setZ(i, le + (z + root / 2) / root * c);
    pos.setY(i, pos.getY(i) * (1 - 0.5 * k) + dihedral * x);
    pos.setX(i, side * x);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat); m.position.set(side * x0, y0, z0); return m;
}
function vsurface({ y0 = 0, z0 = 0, height, root, tip, sweep = 0, t = 0.15 }, mat) {   // a fin, upward
  const m = surface(1, { half: height, root, tip, sweep, t }, mat); m.rotation.z = Math.PI / 2; m.position.set(0, y0, z0); return m;
}
// Retractable gear: each leg hinges at its top and folds (nose forward, mains inward) as the gear comes up.
function gearSet(g, legs, mat, tyre) {
  const hinges = [];
  for (const L of legs) {
    const h = new THREE.Group(); h.position.set(...L.top); g.add(h);
    const len = L.top[1] - (L.contact[1] + L.r);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(L.r * 0.22, L.r * 0.22, len, 8), mat); leg.position.y = -len / 2; h.add(leg);
    for (const dx of L.twin ? [-L.r * 0.55, L.r * 0.55] : [0]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(L.r, L.r, L.r * 0.7, 14), tyre); w.rotation.z = Math.PI / 2; w.position.set(dx, -len, 0); h.add(w);
    }
    hinges.push({ h, axis: L.nose ? 'x' : 'z', sign: L.nose ? 1 : -Math.sign(L.top[0]) });
  }
  g.userData.gear = (pos) => { for (const k of hinges) { k.h.rotation[k.axis] = k.sign * (1 - pos) * Math.PI / 2; k.h.visible = pos > 0.02; } };
}

// A low-poly Citation CJ4-style light jet: slim fuselage, low swept wing, two engines on the rear fuselage, T-tail.
export function cj4Model() {
  const g = new THREE.Group();
  const white = lam(0xf2f3f4), grey = lam(0x8b9098), dark = lam(0x1d1f22), glass = lam(0x18222e), accent = lam(0x9c7a3c);
  const body = latheBody([[0, -8.15], [0.32, -7.85], [0.56, -7.2], [0.74, -6.3], [0.82, -5.0], [0.84, -2], [0.84, 1.5], [0.76, 3.5], [0.58, 5.6], [0.36, 7.3], [0.16, 8.15], [0, 8.25]], white);
  body.scale.set(1, 1.05, 1); g.add(body);
  const shield = new THREE.Mesh(new THREE.SphereGeometry(0.6, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), glass); shield.scale.set(1.15, 0.55, 1.3); shield.position.set(0, 0.42, -6.2); shield.userData.exterior = true; g.add(shield);
  for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.32), glass); w.position.set(sx * 0.83, 0.22, -3.6 + i * 0.75); w.userData.exterior = true; g.add(w); }
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.08, 12), accent); stripe.position.set(0, -0.12, -0.6); stripe.userData.exterior = true; g.add(stripe);
  for (const sx of [-1, 1]) {
    g.add(surface(sx, { x0: 0.6, y0: -0.55, z0: 0.65, half: 7.15, root: 2.8, tip: 1.05, sweep: 1.5, dihedral: 0.05, t: 0.24 }, white));
    g.add(surface(sx, { x0: 0, y0: 2.55, z0: 7.45, half: 3.1, root: 1.45, tip: 0.75, sweep: 0.8, dihedral: 0.0, t: 0.1 }, white));
    // engine on a pylon
    const nac = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 2.4, 16), white); nac.rotation.x = Math.PI / 2; nac.position.set(sx * 1.3, 0.55, 3.5); g.add(nac);
    const inlet = new THREE.Mesh(new THREE.CircleGeometry(0.36, 16), dark); inlet.position.set(sx * 1.3, 0.55, 2.29); inlet.rotation.y = Math.PI; g.add(inlet);
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 1.2), white); pylon.position.set(sx * 0.85, 0.5, 3.6); g.add(pylon);
  }
  g.add(vsurface({ y0: 0.55, z0: 6.6, height: 2.05, root: 2.3, tip: 1.45, sweep: 1.25, t: 0.12 }, white));
  gearSet(g, [
    { top: [0, -0.6, -5.2], contact: [0, -1.55, -5.2], r: 0.22, nose: true },
    { top: [-1.7, -0.62, 1.0], contact: [-1.7, -1.55, 1.0], r: 0.3 },
    { top: [1.7, -0.62, 1.0], contact: [1.7, -1.55, 1.0], r: 0.3 },
  ], grey, dark);
  return g;
}

// A low-poly narrow-body twinjet in the 737 MAX 8's proportions, in a plain livery of our own.
export function b38mModel() {
  const g = new THREE.Group();
  const white = lam(0xf4f5f6), belly = lam(0xb9c0c8), blue = lam(0x24508f), grey = lam(0x8b9098), dark = lam(0x1c1e21), glass = lam(0x141c26);
  const body = latheBody([[0, -18.3], [0.7, -17.9], [1.25, -17.1], [1.65, -15.9], [1.86, -14.2], [1.9, -12], [1.9, 9], [1.78, 11.5], [1.45, 14.5], [1.0, 17.5], [0.55, 20.2], [0.2, 21.4], [0, 21.5]], white, 24);
  body.scale.set(1, 1.04, 1); g.add(body);
  const bel = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 26), belly); bel.position.set(0, -1.45, -1.5); bel.userData.exterior = true; g.add(bel);
  const cheat = new THREE.Mesh(new THREE.BoxGeometry(3.86, 0.22, 30), blue); cheat.position.set(0, -0.35, -2.5); cheat.userData.exterior = true; g.add(cheat);
  const shield = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.42, 0.9), glass); shield.position.set(0, 0.85, -16.6); shield.rotation.x = -0.5; shield.userData.exterior = true; g.add(shield);
  for (const sx of [-1, 1]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 27), glass); win.position.set(sx * 1.9, 0.45, -1.5); win.userData.exterior = true; g.add(win);
    g.add(surface(sx, { x0: 1.7, y0: -1.25, z0: -1.0, half: 16.25, root: 7.0, tip: 1.35, sweep: 7.6, dihedral: 0.1, t: 0.5 }, white));
    // split-tip winglet
    const wl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 1.2), white); wl.position.set(sx * 17.95, 1.55, 7.3); wl.rotation.x = -0.45; g.add(wl);
    const wl2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.8), white); wl2.position.set(sx * 17.95, -0.05, 6.8); wl2.rotation.x = 0.5; g.add(wl2);
    g.add(surface(sx, { x0: 0.6, y0: 0.6, z0: 18.6, half: 6.6, root: 3.9, tip: 1.2, sweep: 3.2, dihedral: 0.12, t: 0.18 }, white));
    // engine nacelle ahead of and below the wing
    const nac = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.8, 4.7, 20), white); nac.rotation.x = Math.PI / 2; nac.position.set(sx * 4.9, -1.95, -4.4); g.add(nac);
    const inlet = new THREE.Mesh(new THREE.CircleGeometry(0.92, 20), dark); inlet.position.set(sx * 4.9, -1.95, -6.76); inlet.rotation.y = Math.PI; g.add(inlet);
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.9, 4.0), white); pylon.position.set(sx * 4.9, -1.1, -2.6); g.add(pylon);
  }
  const fin = vsurface({ y0: 1.4, z0: 16.5, height: 7.0, root: 6.0, tip: 2.2, sweep: 5.2, t: 0.3 }, white); g.add(fin);
  const finBand = vsurface({ y0: 4.0, z0: 18.6, height: 2.4, root: 3.6, tip: 2.9, sweep: 1.8, t: 0.32 }, blue); finBand.userData.exterior = true; g.add(finBand);
  gearSet(g, [
    { top: [0, -1.4, -14.4], contact: [0, -3.3, -14.4], r: 0.38, nose: true, twin: true },
    { top: [-2.86, -1.3, 1.2], contact: [-2.86, -3.3, 1.2], r: 0.56, twin: true },
    { top: [2.86, -1.3, 1.2], contact: [2.86, -3.3, 1.2], r: 0.56, twin: true },
  ], grey, dark);
  return g;
}

// A low-poly light turbine helicopter in the JetRanger's proportions: rounded cabin, tail boom, two-blade rotor, skids.
export function b206Model() {
  const g = new THREE.Group();
  const paint = lam(0xe9e6df), stripe = lam(0x2a6a3f), glass = lam(0x1a2430), dark = lam(0x222428), metal = lam(0x9a9da1);
  const cabin = latheBody([[0, -2.15], [0.45, -2.0], [0.72, -1.55], [0.82, -0.8], [0.82, 0.2], [0.7, 0.9], [0.45, 1.3], [0, 1.4]], paint, 16);
  cabin.scale.set(0.95, 1.15, 1); cabin.position.y = 0.05; g.add(cabin);
  const bubble = new THREE.Mesh(new THREE.SphereGeometry(0.8, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), glass); bubble.scale.set(0.98, 0.9, 1.3); bubble.position.set(0, 0.1, -1.1); bubble.userData.exterior = true; g.add(bubble);
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 3.0), stripe); band.position.set(0, -0.45, -0.4); band.userData.exterior = true; g.add(band);
  // engine fairing and mast
  const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 1.8), paint); cowl.position.set(0, 0.95, 0.4); g.add(cowl);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.6, 8), metal); mast.position.set(0, 1.45, 0); g.add(mast);
  // tail boom, fins, tail rotor
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 5.6, 10), paint); boom.rotation.x = Math.PI / 2; boom.position.set(0, 0.45, 4.0); g.add(boom);
  const fin = vsurface({ y0: 0.4, z0: 6.7, height: 1.2, root: 0.9, tip: 0.6, sweep: 0.5, t: 0.06 }, paint); g.add(fin);
  for (const sx of [-1, 1]) g.add(surface(sx, { x0: 0.1, y0: 0.45, z0: 5.0, half: 0.85, root: 0.45, tip: 0.35, t: 0.05 }, paint));
  const tr = new THREE.Group(); tr.position.set(-0.22, 0.75, 7.1);
  for (let i = 0; i < 2; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.6, 0.12), dark); const arm = new THREE.Group(); arm.rotation.x = i * Math.PI; b.position.y = 0.4; arm.add(b); tr.add(arm); }
  g.add(tr); g.userData.tailRotor = tr;
  // main rotor: two blades on a teetering hub
  const rotor = new THREE.Group(); rotor.position.set(0, 1.75, 0);
  for (let i = 0; i < 2; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.04, 4.9), dark); b.position.z = 2.55; const arm = new THREE.Group(); arm.rotation.y = i * Math.PI; arm.add(b); rotor.add(arm); }
  const hubM = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.14, 10), metal); rotor.add(hubM);
  g.add(rotor); g.userData.rotor = rotor;
  // skids and cross tubes
  for (const sx of [-1, 1]) {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.9, 8), metal); skid.rotation.x = Math.PI / 2; skid.position.set(sx * 1.0, -1.21, -0.15); g.add(skid);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.35, 8), metal); tip.position.set(sx * 1.0, -1.1, -1.65); tip.rotation.x = 0.9; g.add(tip);
  }
  for (const z of [-1.0, 0.8]) {
    const a = new THREE.Vector3(-1.0, -1.21, z), b = new THREE.Vector3(1.0, -1.21, z);
    for (const [p, q] of [[a, new THREE.Vector3(-0.55, -0.6, z)], [new THREE.Vector3(-0.55, -0.6, z), new THREE.Vector3(0.55, -0.6, z)], [new THREE.Vector3(0.55, -0.6, z), b]]) {
      const L = p.distanceTo(q), m = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, L, 8), metal); m.position.copy(p).add(q).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()); m.userData.exterior = true; g.add(m);
    }
  }
  return g;
}

// A low-poly Mach 3 reconnaissance aircraft in the SR-71's layout: long chined fuselage, thin delta wing, two big
// nacelles at mid-span with inlet spikes, two canted fins. Dark blue-black.
export function sr71Model() {
  const g = new THREE.Group();
  const skin = lam(0x1c1f26), dark = lam(0x0e0f12), metal = lam(0x5d6168), glass = lam(0x2a3a4c), grey = lam(0x8b9098);
  const body = latheBody([[0, -17], [0.25, -16], [0.55, -14], [0.8, -11.5], [0.95, -8], [1.0, -3], [0.95, 4], [0.8, 10], [0.55, 14], [0.35, 15.8], [0, 16]], skin, 16);
  body.scale.set(1, 0.85, 1); body.userData.exterior = true; g.add(body);   // the pilot sits above the fuselage line: the cockpit draws its own nose
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), glass); canopy.scale.set(0.9, 0.9, 3.4); canopy.position.set(0, 0.55, -10.2); canopy.userData.exterior = true; g.add(canopy);
  for (const sx of [-1, 1]) {
    // chine: a thin blade along the forward fuselage, blending into the wing
    g.add(surface(sx, { x0: 0.6, y0: -0.05, z0: -6.5, half: 1.6, root: 14, tip: 2.5, sweep: 10, t: 0.12 }, skin));
    // delta wing
    g.add(surface(sx, { x0: 0.8, y0: -0.25, z0: 6.5, half: 7.7, root: 17, tip: 1.3, sweep: 14.2, t: 0.35 }, skin));
    // nacelle with its inlet spike and exhaust
    const nac = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.0, 18, 16), skin); nac.rotation.x = Math.PI / 2; nac.position.set(sx * 4.4, -0.3, 5.5); g.add(nac);
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.75, 3.2, 14), metal); spike.rotation.x = -Math.PI / 2; spike.position.set(sx * 4.4, -0.3, -4.8); g.add(spike);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.95, 1.4, 16, 1, true), dark); nozzle.rotation.x = Math.PI / 2; nozzle.position.set(sx * 4.4, -0.3, 15.2); g.add(nozzle);
    // fin on top of each nacelle, canted inward
    const fin = vsurface({ y0: 0.6, z0: 12.6, height: 2.4, root: 4.2, tip: 1.6, sweep: 2.6, t: 0.12 }, skin); fin.position.x = sx * 4.4; fin.rotation.y = 0; fin.rotation.z = Math.PI / 2 + sx * 0.26; g.add(fin);
  }
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 3), grey); band.position.set(0, 0.2, -2); band.visible = false; g.add(band);
  gearSet(g, [
    { top: [0, -0.7, -9.0], contact: [0, -2.15, -9.0], r: 0.38, nose: true, twin: true },
    { top: [-2.6, -0.5, 1.2], contact: [-2.6, -2.15, 1.2], r: 0.48, twin: true },
    { top: [2.6, -0.5, 1.2], contact: [2.6, -2.15, 1.2], r: 0.48, twin: true },
  ], metal, dark);
  return g;
}
