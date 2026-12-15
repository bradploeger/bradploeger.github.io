import * as THREE from 'three';
// Shared lighting state, so scenery made at any time matches the time of day. Skies sets it; materials that show
// the ground in daylight colours (imagery, runways, taxiways) are tagged dim() and darkened at night.
export const LIGHT = {
  k: 1,                       // ground brightness: 1 day, about 0.03 on a moonless night
  night: { value: 0 },        // 0 day … 1 night: a shader uniform (building windows, airport lights)
};
export function dim(mat) { mat.userData.dim = true; if (mat.color) mat.color.setScalar(LIGHT.k); return mat; }

// Night lights (runway and taxiway edge lights): points a few pixels across, shown as the light fades.
LIGHT.lampMat = new THREE.PointsMaterial({ size: 3.5, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: true });
// pts: [x, y, z, ...], rgb: [r, g, b, ...] (0..1)
export function lamps(pts, rgb) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  const p = new THREE.Points(g, LIGHT.lampMat); p.frustumCulled = false; return p;
}
