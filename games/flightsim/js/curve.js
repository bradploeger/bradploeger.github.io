// Earth curvature for everything drawn with three's built-in materials. The world is laid out flat (the Earth
// "unrolled" around a floating origin, y = height above sea level), and every vertex is lowered by d²/2R, d being
// its horizontal distance from the camera, so the ground falls away to a real horizon: about 50 m at 25 km, 2 km
// at 160 km and 25 km at 560 km (the horizon from 80,000 ft). Import this before any material is compiled.
import * as THREE from 'three';

export const R_EARTH = 6371008.8;
const DROP = (1 / (2 * R_EARTH)).toExponential(6);
const CHUNK = THREE.ShaderChunk.project_vertex;
if (!CHUNK.includes('EARTH_CURVE')) {
  THREE.ShaderChunk.project_vertex = CHUNK.replace('mvPosition = modelViewMatrix * mvPosition;',
    `/* EARTH_CURVE */ { vec4 wpC = modelMatrix * mvPosition; vec2 dC = wpC.xz - cameraPosition.xz; wpC.y -= dot( dC, dC ) * ${DROP}; mvPosition = viewMatrix * wpC; }`);
  if (THREE.ShaderChunk.project_vertex === CHUNK) console.warn('Earth curvature: shader chunk not patched');
}

// A sea-level ground that reaches the horizon under the loaded terrain, so the curved Earth shows from high up.
export function planetFloor(scene) {
  const geo = new THREE.PlaneGeometry(2.4e6, 2.4e6, 160, 160); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color: 0x3d4836, fog: true, polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 4 });
  mat.userData.dim = true; mat.userData.base = mat.color.clone();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -1; mesh.frustumCulled = false; scene.add(mesh);
  return { mesh, follow(cam) { mesh.position.set(Math.round(cam.x / 15000) * 15000, -40, Math.round(cam.z / 15000) * 15000); } };
}
