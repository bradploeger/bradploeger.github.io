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
