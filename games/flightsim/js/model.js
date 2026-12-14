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
  for (const [x, y, z] of [[0, -1.12, -1.55], [-1.6, -1.15, 0.45], [1.6, -1.15, 0.45]]) {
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
