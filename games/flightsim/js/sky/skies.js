// Sky, sun, moon, stars, haze and cloud decks. The sun and moon sit where they really are for the aircraft's
// position and the sim's clock; daylight fades through twilight to night (ground and scenery darken, stars, the
// moon, building windows and airport lights come up). Clouds and visibility come from the live weather around the
// aircraft (see weather/live.js): each METAR layer is a deck with a base and a top, and inside a deck you're in cloud.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { sunPosition, moonPosition, daylight } from './astro.js';
import { LIGHT } from './light.js';

const D2R = Math.PI / 180;
function cloudTexture(cover, seed = 0) {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  const img = g.createImageData(S, S);
  // tileable value noise, a few octaves
  const rnd = (i, j, p) => { const h = Math.sin(((i % p + p) % p) * 127.1 + ((j % p + p) % p) * 311.7 + seed * 74.7) * 43758.5453; return h - Math.floor(h); };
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
const THICK = { FEW: 300, SCT: 450, BKN: 700, OVC: 800, VV: 300 };   // metres, base to top
const FOG_DAY = new THREE.Color(0xb7c9dd), FOG_NIGHT = new THREE.Color(0x070a12), FOG_DUSK = new THREE.Color(0xd6a07c);

function moonTexture(illum, waxing) {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), r = S / 2 - 4;
  g.translate(S / 2, S / 2);
  g.fillStyle = 'rgba(40,44,56,0.35)'; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
  // the lit part: a half disc plus or minus an ellipse (terminator)
  g.fillStyle = '#f3f1e6'; g.beginPath();
  const side = waxing ? 1 : -1, k = 1 - 2 * illum;     // terminator ellipse half-width, as a fraction of r
  g.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, side < 0);
  g.ellipse(0, 0, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, (k > 0) === (side > 0));
  g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Skies {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer;
    this.sky = new Sky(); this.sky.scale.setScalar(1.1e6); scene.add(this.sky);
    const u = this.sky.material.uniforms; u.turbidity.value = 3; u.rayleigh.value = 1.2; u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.8;
    this.sun = new THREE.Vector3(); this.moonDir = new THREE.Vector3();
    scene.fog = new THREE.Fog(0xb7c9dd, 20000, 140000);
    this.hemi = new THREE.HemisphereLight(0xdfe9ff, 0x4a5240, 1.6); scene.add(this.hemi);
    this.dir = new THREE.DirectionalLight(0xffffff, 1.4); scene.add(this.dir);
    this.layers = []; this.sig = ''; this.visM = 60000; this.visTarget = 60000;
    this.timeOffset = 0;      // ms added to the real clock (the time-of-day choice)
    this.state = { sunEl: 45, sunAz: 180, k: 1, night: 0, dusk: 0, moon: null };
    this.lastAstro = -1e9; this.lastDim = -1;
    // stars
    const N = 2600, p = new Float32Array(N * 3), col = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const z = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - z * z), R = 7.5e5;
      p.set([Math.cos(a) * s * R, z * R, Math.sin(a) * s * R], i * 3);
      const b = 0.35 + 0.65 * Math.random() ** 3, tint = Math.random();
      col.set([b * (tint > 0.85 ? 1 : 0.85), b * 0.9, b * (tint < 0.2 ? 1 : 0.95)], i * 3);
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(p, 3)); sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.7, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    this.stars.frustumCulled = false; this.stars.renderOrder = -2; scene.add(this.stars);
    // moon
    this.moon = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, fog: false, depthWrite: false }));
    this.moon.renderOrder = -1; this.moon.frustumCulled = false; scene.add(this.moon); this.moonKey = '';
    // lens flare: drawn on its own 2D layer over the scene
    this.flare = document.createElement('canvas');
    Object.assign(this.flare.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: 1, mixBlendMode: 'screen' });
    renderer.domElement.after(this.flare);
    this.fg = this.flare.getContext('2d'); this.ray = new THREE.Raycaster(); this.occluded = 0; this.lastOcc = 0;
  }
  // ms since epoch on the sim's clock
  now() { return Date.now() + this.timeOffset; }
  // choose a time of day: 'now', or 'sunrise' | 'morning' | 'noon' | 'afternoon' | 'sunset' | 'night', today at lat/lon
  setTimeOfDay(which, lat, lon) {
    if (!which || which === 'now') { this.timeOffset = 0; this.lastAstro = -1e9; return; }
    const day0 = Date.now() - (Date.now() % 86400000), noonUtc = day0 + (12 - lon / 15) * 3600000;
    const el = (t) => sunPosition(t, lat, lon).el;
    const cross = (from, dir) => { let t = from; for (let i = 0; i < 12 * 16; i++) { const t2 = t + dir * 300000; if ((el(t) > -0.8) !== (el(t2) > -0.8)) return t2; t = t2; } return from + dir * 6 * 3600000; };
    const target = { noon: noonUtc, morning: noonUtc - 3 * 3600000, afternoon: noonUtc + 3 * 3600000, sunrise: cross(noonUtc, -1) + 20 * 60000, sunset: cross(noonUtc, 1) - 25 * 60000, night: noonUtc + 11 * 3600000 }[which];
    this.timeOffset = target - Date.now(); this.lastAstro = -1e9;
  }
  stepHours(h) { this.timeOffset += h * 3600000; this.lastAstro = -1e9; }

  // live weather (weather/live.js) -> visibility and cloud decks (bases MSL)
  setWeather(w) {
    this.visTarget = w && w.visMi != null ? w.visMi * 1609 * (w.visPlus ? 2.5 : 1) : 60000;
    if (!this.layers.length && this.sig === '') this.visM = this.visTarget;
    const clouds = ((w && w.clouds) || []).filter((c) => COVER[c.amt] && c.baseM != null);
    const sig = clouds.map((c) => c.amt + Math.round(c.baseM / 30)).join(' ');
    if (sig === this.sig) return;
    this.sig = sig;
    for (const l of this.layers) for (const m of l.meshes) { this.scene.remove(m); m.geometry.dispose(); m.material.dispose(); }
    for (const l of this.layers) l.tex.dispose();
    this.layers = [];
    clouds.forEach((c, i) => {
      const tex = cloudTexture(COVER[c.amt], i); tex.repeat.set(10, 10);
      const thick = THICK[c.amt], meshes = [];
      for (const [f, op] of [[0, 1], [0.5, 0.55], [1, 1]]) {
        const geo = new THREE.PlaneGeometry(80000, 80000); geo.rotateX(-Math.PI / 2);
        const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, fog: true });
        const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = 1; mesh.userData.f = f; this.scene.add(mesh); meshes.push(mesh);
      }
      this.layers.push({ meshes, tex, y: c.baseM, top: c.baseM + thick, cover: COVER[c.amt], amt: c.amt });
    });
  }
  // every frame: lat/lon of the camera, occluders for the lens flare (the cockpit and the aircraft)
  follow(cam, ll, dt = 0.016, occluders = [], camera = null) {
    const now = performance.now();
    if (now - this.lastAstro > 1000 && ll) { this.lastAstro = now; this.astro(ll.lat, ll.lon); }
    this.sky.position.copy(cam); this.stars.position.copy(cam);
    this.visM += (this.visTarget - this.visM) * Math.min(1, dt / 8);
    let inCloud = null, below = 0;
    for (const l of this.layers) {
      for (const m of l.meshes) { m.position.set(cam.x, l.y + (l.top - l.y) * m.userData.f, cam.z); }
      l.tex.offset.set(cam.x / 8000, -cam.z / 8000);
      if (cam.y >= l.y - 15 && cam.y <= l.top + 15) inCloud = l;
      if (cam.y < l.y) below = Math.max(below, l.cover);
    }
    // up high the air is thin and clear: the haze reaches out toward the horizon and the sky darkens
    const hi = Math.max(0, cam.y - 6000), far = Math.max(1500, Math.min(160000, this.visM * 1.6)) + hi * 30;
    const fog = this.scene.fog;
    if (inCloud) { fog.far = inCloud.cover >= 0.7 ? 120 : 1800; fog.near = 0; }
    else { fog.far = Math.min(1.2e6, far); fog.near = Math.min(fog.far * 0.15, 15000 + hi * 8); }
    const u = this.sky.material.uniforms, kk = Math.max(0, Math.min(1, (cam.y - 9000) / 18000));
    const dk = this.state.dusk || 0;   // low sun: a deeper, warmer sky
    u.rayleigh.value = (1.2 + 1.3 * dk) * (1 - 0.85 * kk); u.turbidity.value = (3 + 6 * dk) * (1 - 0.8 * kk); u.mieCoefficient.value = (0.004 + 0.004 * dk) * (1 - 0.8 * kk);
    // under an overcast it's gloomier, and the sun and stars are hidden
    const s = this.state, gloom = 1 - 0.45 * below;
    const k = Math.max(0.025, s.k * gloom + (s.moon && s.moon.el > 0 ? 0.035 * s.moon.illum : 0));
    LIGHT.k = k; LIGHT.night.value = s.night;
    this.hemi.intensity = 1.6 * Math.max(0.05, s.k * gloom); this.dir.intensity = 1.4 * s.k * (1 - 0.7 * below) + (s.moon && s.moon.el > 0 ? 0.08 * s.moon.illum * s.night : 0);
    if (s.k > 0.02) this.dir.position.copy(this.sun); else if (s.moon) this.dir.position.copy(this.moonDir);
    fog.color.copy(FOG_DAY).lerp(FOG_DUSK, s.dusk * 0.75).lerp(FOG_NIGHT, s.night);
    if (inCloud) fog.color.setScalar(0.85 * Math.max(0.05, s.k * gloom));
    for (const l of this.layers) for (const m of l.meshes) m.material.color.setScalar(Math.max(0.06, s.k * (cam.y < l.y ? 0.75 : 1)));
    this.stars.material.opacity = s.night ** 1.5 * (1 - below) * (inCloud ? 0 : 1);
    LIGHT.lampMat.opacity = Math.min(1, s.night * 1.6 + (this.visM < 5000 ? 0.4 : 0)); LIGHT.lampMat.visible = LIGHT.lampMat.opacity > 0.02;
    this.moon.visible = !!(s.moon && s.moon.el > -1) && !inCloud && below < 0.9;
    if (this.moon.visible) {
      this.moon.position.copy(cam).addScaledVector(this.moonDir, 7e5);
      this.moon.scale.setScalar(7e5 * 0.0093 * 2.2);
      this.moon.material.opacity = 0.35 + 0.65 * s.night;
    }
    if (Math.abs(k - this.lastDim) > 0.004) { this.lastDim = k; this.scene.traverse((o) => { const m = o.material; if (m && m.userData && m.userData.dim) { if (m.userData.base) m.color.copy(m.userData.base).multiplyScalar(k); else m.color.setScalar(k); } }); }
    if (camera) this.drawFlare(camera, occluders, below, !!inCloud);
  }
  astro(lat, lon) {
    const t = this.now(), sp = sunPosition(t, lat, lon), mp = moonPosition(t, lat, lon);
    const vec = (el, az, v) => v.set(Math.cos(el * D2R) * Math.sin(az * D2R), Math.sin(el * D2R), -Math.cos(el * D2R) * Math.cos(az * D2R));
    vec(sp.el, sp.az, this.sun); vec(mp.el, mp.az, this.moonDir);
    this.sky.material.uniforms.sunPosition.value.copy(this.sun);
    const k = daylight(sp.el);
    this.state = { sunEl: sp.el, sunAz: sp.az, k, night: 1 - Math.max(0, Math.min(1, (sp.el + 10) / 10)), dusk: Math.max(0, 1 - Math.abs(sp.el - 1) / 7), moon: mp };
    const key = Math.round(mp.illum * 40) + (mp.waxing ? 'w' : 'n');
    if (key !== this.moonKey) { this.moonKey = key; if (this.moon.material.map) this.moon.material.map.dispose(); this.moon.material.map = moonTexture(mp.illum, mp.waxing); this.moon.material.needsUpdate = true; }
  }
  // a little lens flare when the sun is in view and nothing is in the way
  drawFlare(camera, occluders, below, inCloud) {
    const c = this.flare, W = innerWidth, H = innerHeight, dpr = Math.min(devicePixelRatio, 1.5);
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    const g = this.fg; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
    const s = this.state; if (s.k < 0.05 || inCloud || below >= 0.7 || this.sun.y < -0.02) return;
    const p = this.sun.clone().multiplyScalar(1e5).add(camera.position).project(camera);
    if (p.z > 1 || Math.abs(p.x) > 1.3 || Math.abs(p.y) > 1.3) return;
    const now = performance.now();
    if (now - this.lastOcc > 120) {
      this.lastOcc = now; this.ray.set(camera.position, this.sun);
      this.occluded = occluders.length && this.ray.intersectObjects(occluders, true).some((h) => h.object.visible && h.object.material && !h.object.material.transparent) ? 1 : 0;
    }
    if (this.occluded) return;
    const edge = Math.max(0, 1 - Math.max(Math.abs(p.x), Math.abs(p.y)) / 1.3), a = Math.min(1, s.k * 1.2) * edge * (1 - below * 0.8);
    const sx = (p.x + 1) / 2 * c.width, sy = (1 - p.y) / 2 * c.height, cx = c.width / 2, cy = c.height / 2, sc = c.height / 900;
    g.setTransform(1, 0, 0, 1, 0, 0);
    const blob = (t, r, rgb, al) => {
      const x = sx + (cx - sx) * t, y = sy + (cy - sy) * t, gr = g.createRadialGradient(x, y, 0, x, y, r * sc);
      gr.addColorStop(0, `rgba(${rgb},${al * a})`); gr.addColorStop(0.7, `rgba(${rgb},${al * a * 0.4})`); gr.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * sc, 0, Math.PI * 2); g.fill();
    };
    blob(0, 160, '255,240,210', 0.22);      // glare around the sun
    blob(0, 40, '255,250,235', 0.35);
    blob(0.45, 26, '160,200,255', 0.10); blob(0.7, 14, '255,200,140', 0.12); blob(1.0, 46, '140,255,190', 0.06);
    blob(1.25, 20, '200,160,255', 0.09); blob(1.6, 64, '120,170,255', 0.05); blob(1.9, 10, '255,230,180', 0.12);
  }
}
