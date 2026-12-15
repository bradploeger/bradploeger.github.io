// Sky, sun, haze and cloud layers from the departure field's METAR.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

const M_PER_FT = 0.3048;
function cloudTexture(cover) {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  const img = g.createImageData(S, S);
  // tileable value noise, a few octaves
  const rnd = (i, j, p) => { const h = Math.sin(((i % p + p) % p) * 127.1 + ((j % p + p) % p) * 311.7) * 43758.5453; return h - Math.floor(h); };
  const noise = (x, y, p) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, s = (t) => t * t * (3 - 2 * t);
    const a = rnd(i, j, p), b = rnd(i + 1, j, p), cc = rnd(i, j + 1, p), d = rnd(i + 1, j + 1, p);
    return a + (b - a) * s(fx) + (cc - a) * s(fy) + (a - b - cc + d) * s(fx) * s(fy); };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let v = 0, amp = 0.5, f = 4;
    for (let o = 0; o < 5; o++) { v += amp * noise(x / S * f, y / S * f, f); amp /= 2; f *= 2; }
    const a = Math.max(0, Math.min(1, (v - (1 - cover) * 0.95) * 3.2));
    const k = (y * S + x) * 4, sh = 235 - 40 * (1 - v); img.data[k] = sh; img.data[k + 1] = sh; img.data[k + 2] = sh + 8; img.data[k + 3] = a * 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const COVER = { FEW: 0.2, SCT: 0.42, BKN: 0.72, OVC: 1, VV: 1 };

export class Skies {
  constructor(scene, renderer) {
    this.scene = scene;
    this.sky = new Sky(); this.sky.scale.setScalar(1.1e6); scene.add(this.sky);
    const u = this.sky.material.uniforms; u.turbidity.value = 3; u.rayleigh.value = 1.2; u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.8;
    this.sun = new THREE.Vector3();
    this.setSun(45, 200);
    scene.fog = new THREE.Fog(0xb7c9dd, 20000, 140000);
    this.hemi = new THREE.HemisphereLight(0xdfe9ff, 0x4a5240, 1.6); scene.add(this.hemi);
    this.dir = new THREE.DirectionalLight(0xffffff, 1.4); scene.add(this.dir);
    this.layers = [];
  }
  setSun(elevDeg, azDeg) {
    const phi = THREE.MathUtils.degToRad(90 - elevDeg), th = THREE.MathUtils.degToRad(azDeg);
    this.sun.setFromSphericalCoords(1, phi, th); this.sky.material.uniforms.sunPosition.value.copy(this.sun);
    if (this.dir) this.dir.position.copy(this.sun);
  }
  // decoded METAR -> visibility haze and cloud layers
  setWeather(d, fieldM) {
    for (const l of this.layers) { this.scene.remove(l.mesh); l.mesh.geometry.dispose(); l.mesh.material.map.dispose(); l.mesh.material.dispose(); }
    this.layers = [];
    const visM = d && d.visMi != null ? d.visMi * 1609 * (d.visPlus ? 2.5 : 1) : 60000;
    const far = Math.max(1500, Math.min(160000, visM * 1.6));
    this.scene.fog.near = Math.min(far * 0.15, 15000); this.scene.fog.far = far;
    this.visM = visM;
    for (const c of (d && d.clouds) || []) {
      if (c.ft == null || !COVER[c.amt]) continue;
      const geo = new THREE.PlaneGeometry(80000, 80000); geo.rotateX(-Math.PI / 2);
      const tex = cloudTexture(COVER[c.amt]); tex.repeat.set(10, 10);
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true });
      const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = 1;
      this.scene.add(mesh); this.layers.push({ mesh, y: fieldM + c.ft * M_PER_FT, cover: COVER[c.amt] });
    }
  }
  // keep the sky and cloud layers around the camera; clouds stay fixed to the ground by sliding their texture
  follow(cam) {
    this.sky.position.copy(cam);
    for (const l of this.layers) {
      l.mesh.position.set(cam.x, l.y, cam.z);
      l.mesh.material.map.offset.set(cam.x / 8000, -cam.z / 8000);
      // inside a solid layer: thick fog
    }
    const inCloud = this.layers.some((l) => l.cover >= 0.7 && Math.abs(cam.y - l.y) < 60);
    // up high the air is thin and clear: the haze reaches out toward the horizon and the sky darkens
    const hi = Math.max(0, cam.y - 6000), far = Math.max(1500, Math.min(160000, (this.visM || 60000) * 1.6)) + hi * 30;
    this.scene.fog.far = inCloud ? 120 : Math.min(1.2e6, far);
    this.scene.fog.near = inCloud ? 0 : Math.min(this.scene.fog.far * 0.15, 15000 + hi * 8);
    const u = this.sky.material.uniforms, k = Math.max(0, Math.min(1, (cam.y - 9000) / 18000));
    u.rayleigh.value = 1.2 * (1 - 0.85 * k); u.turbidity.value = 3 * (1 - 0.8 * k); u.mieCoefficient.value = 0.004 * (1 - 0.8 * k);
  }
}
