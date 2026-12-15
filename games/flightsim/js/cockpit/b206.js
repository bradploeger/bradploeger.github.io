// The Bell 206 JetRanger cabin, modeled after photographs: the instrument pod on its pedestal with the radio
// stack below, a large windshield split by a center post, chin windows at your feet, tinted skylights and the
// overhead console, beige trim, cream leather seats with black harnesses, perforated pedal plates, and the
// fire extinguisher on the left door post. Pilot in the right seat. Body axes: x right, y up, z aft (metres).
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function canvasTex(THREE, w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// radio stack faces: audio panel, nav/com, transponder, with LCD windows
function radioStack(g, w, h) {
  g.fillStyle = '#141517'; g.fillRect(0, 0, w, h); const R = rng(206);
  const units = [['AUDIO', 0.14], ['COM 1  118.300   121.700', 0.2], ['NAV  113.40   110.90', 0.2], ['XPDR  1200  ALT', 0.16], ['ADF', 0.14]];
  let y = 4;
  for (const [t, f] of units) {
    const uh = f * h - 6; g.fillStyle = '#1f2124'; g.fillRect(4, y, w - 8, uh);
    if (t !== 'AUDIO' && t !== 'ADF') { g.fillStyle = '#071007'; g.fillRect(w * 0.18, y + uh * 0.2, w * 0.56, uh * 0.55); g.fillStyle = '#6dff8a'; g.font = `600 ${uh * 0.36}px monospace`; g.textBaseline = 'middle'; g.fillText(t, w * 0.2, y + uh * 0.48); }
    else { for (let i = 0; i < 10; i++) { g.fillStyle = R() < 0.3 ? '#e8e2c8' : '#3a3c40'; g.fillRect(10 + i * (w - 20) / 10, y + uh * 0.3, (w - 20) / 10 - 4, uh * 0.4); } g.fillStyle = '#ccc'; g.font = `600 ${uh * 0.25}px sans-serif`; g.fillText(t, 10, y + uh * 0.18); }
    for (const kx of [w * 0.09, w * 0.88]) { g.fillStyle = '#050505'; g.beginPath(); g.arc(kx, y + uh / 2, uh * 0.28, 0, 7); g.fill(); g.strokeStyle = '#777'; g.stroke(); }
    y += f * h;
  }
}
// circuit breakers in rows with white collars and labels
function breakers(g, w, h) {
  g.fillStyle = '#2f3134'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8d6cf'; g.font = '600 11px sans-serif'; g.textAlign = 'center';
  const names = ['GEN', 'BATT', 'START', 'IGN', 'FUEL', 'BOOST', 'GOV', 'LTS', 'NAV', 'COM', 'XPDR', 'GPS', 'PITOT', 'INST', 'ANTI', 'HYD'];
  for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) { const x = 20 + i * (w - 40) / 7, y = 26 + r * (h - 34) / 3; g.fillStyle = '#eee'; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.fillStyle = '#d8d6cf'; g.fillText(names[(r * 8 + i) % names.length], x, y + 20); }
}
// leather: cream panels with stitched tufting
function leather(g, w, h) {
  g.fillStyle = '#e6dcc0'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += w / 5) { const gr = g.createLinearGradient(x, 0, x + w / 5, 0); gr.addColorStop(0, 'rgba(120,100,70,0.25)'); gr.addColorStop(0.15, 'rgba(255,255,255,0.15)'); gr.addColorStop(0.85, 'rgba(255,255,255,0.05)'); gr.addColorStop(1, 'rgba(120,100,70,0.3)'); g.fillStyle = gr; g.fillRect(x, 0, w / 5, h); }
  g.strokeStyle = 'rgba(110,95,70,0.5)'; g.setLineDash([3, 3]); for (let x = 4; x < w; x += w / 5) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
}
// perforated aluminum
function perforated(g, w, h) { g.fillStyle = '#a7abb0'; g.fillRect(0, 0, w, h); g.fillStyle = '#4a4e54'; for (let y = 4; y < h; y += 9) for (let x = (y / 9 % 2) * 4.5 + 4; x < w; x += 9) { g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill(); } }

export function b206Interior({ THREE, mat, box, rod }) {
  const G = new THREE.Group();
  const BEIGE = mat(0xcfc3a2), BEIGE2 = mat(0xb9ad8c), POD = mat(0x3a3c41), BLACK = mat(0x141516), FLOOR = mat(0x2a3140), RED = mat(0xc4241e), STRAP = mat(0x1b1b1c), CHROME = mat(0xb8bcc0);
  const texMat = (tex, tint = 1, emis = 0.3) => { const m = new THREE.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: emis }); m.color.setScalar(tint); return m; };
  const LEATHER = texMat(canvasTex(THREE, 256, 256, leather), 0.95, 0.35);
  const tinted = new THREE.MeshBasicMaterial({ color: 0x2a9ad8, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });

  // ---- instrument pod: a shroud around the panel (center and tilt match the panel definition), on a pedestal
  const pod = new THREE.Group(); pod.position.set(0.15, 0.0, -1.62); pod.rotation.x = -0.35; G.add(pod);
  pod.add(box(0.52, 0.03, 0.17, POD, 0, 0.15, 0.04));                     // hood
  for (const sx of [-1, 1]) pod.add(box(0.025, 0.3, 0.17, POD, sx * 0.258, 0.0, 0.04));   // cheeks
  pod.add(box(0.52, 0.03, 0.1, POD, 0, -0.145, 0.02));                     // lower lip
  pod.add(box(0.53, 0.32, 0.12, POD, 0, 0, -0.085));                       // the pod's back
  // tablet (moving map) on a mount above the hood
  G.add(box(0.03, 0.05, 0.03, BLACK, 0.3, 0.17, -1.74));
  // pedestal with the radio stack, sloping down to the floor between the pedals
  const ped = new THREE.Group(); ped.position.set(0.1, -0.38, -1.5); ped.rotation.x = -0.55; G.add(ped);
  ped.add(box(0.2, 0.42, 0.14, BLACK, 0, 0, -0.07));
  const rs = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.38), texMat(canvasTex(THREE, 256, 540, radioStack), 1, 0.55)); rs.position.z = 0.002; ped.add(rs);

  // ---- floor, chin-window frames, pedal plates
  G.add(box(1.5, 0.04, 1.1, FLOOR, 0, -0.72, -0.95));
  for (const sx of [-1, 1]) {
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.28), texMat(canvasTex(THREE, 128, 128, perforated), 1, 0.25)); plate.rotation.x = -Math.PI / 2 + 0.35; plate.position.set(sx * 0.36, -0.66, -1.62); G.add(plate);
    G.add(rod([sx * 0.06, -0.75, -1.5], [sx * 0.62, -0.7, -1.62], 0.02, BEIGE2));     // chin window frame
  }
  G.add(rod([-0.62, -0.7, -1.62], [-0.55, -0.55, -2.05], 0.02, BEIGE2)); G.add(rod([0.62, -0.7, -1.62], [0.55, -0.55, -2.05], 0.02, BEIGE2));
  G.add(rod([-0.55, -0.55, -2.05], [0.55, -0.55, -2.05], 0.025, BEIGE2));   // the sill between chin windows and windshield

  // ---- windshield frame: a center post up from the pod, the door posts, the header
  const C = 0.03;
  G.add(rod([0.0, 0.02, -1.95], [0.0, 0.95, -1.2], C, BEIGE));
  for (const sx of [-1, 1]) {
    G.add(rod([sx * 0.55, -0.55, -2.05], [sx * 0.72, 0.15, -1.75], C, BEIGE));        // windshield edge, low
    G.add(rod([sx * 0.72, 0.15, -1.75], [sx * 0.68, 0.95, -1.1], C, BEIGE));          // and up to the roof
    G.add(rod([sx * 0.74, -0.7, -1.2], [sx * 0.74, 0.92, -1.0], 0.035, BEIGE));      // door post
    // the door: lower panel, window frame
    G.add(box(0.04, 0.55, 1.1, BEIGE2, sx * 0.76, -0.42, -0.6));
    G.add(rod([sx * 0.76, -0.12, -1.05], [sx * 0.76, -0.12, -0.1], 0.02, BEIGE));
    G.add(rod([sx * 0.76, -0.12, -0.1], [sx * 0.74, 0.85, -0.1], 0.03, BEIGE));        // rear door post
    G.add(rod([sx * 0.74, 0.85, -0.1], [sx * 0.74, 0.92, -1.0], 0.02, BEIGE));
    G.add(box(0.06, 0.04, 0.4, BLACK, sx * 0.74, -0.05, -0.55));                       // door handle and armrest
  }
  G.add(rod([-0.68, 0.95, -1.1], [0.68, 0.95, -1.1], C, BEIGE));             // windshield header
  // ---- roof: beige headliner, two tinted skylights, the overhead console with circuit breakers
  for (const sx of [-1, 1]) {
    G.add(box(0.1, 0.02, 1.0, BEIGE, sx * 0.68, 0.98, -0.6));
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.5), tinted); sky.rotation.x = Math.PI / 2; sky.position.set(sx * 0.39, 1.0, -0.82); G.add(sky);
    G.add(box(0.5, 0.02, 0.06, BEIGE, sx * 0.39, 0.99, -0.55)); G.add(box(0.5, 0.02, 0.06, BEIGE, sx * 0.39, 0.99, -1.08));
  }
  G.add(box(1.5, 0.03, 0.5, BEIGE, 0, 1.0, -0.3));
  { const oc = new THREE.Group(); oc.position.set(0, 0.92, -0.75); G.add(oc); oc.add(box(0.24, 0.1, 0.6, POD, 0, 0, 0));
    const cb = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.56), texMat(canvasTex(THREE, 200, 520, breakers), 1, 0.4)); cb.rotation.x = Math.PI / 2; cb.position.y = -0.051; oc.add(cb); }

  // ---- seats: cream leather pans and backs, black harnesses on the empty left seat
  for (const sx of [-1, 1]) {
    const x = sx * 0.36, seat = new THREE.Group(); seat.position.set(x, -0.48, -0.55); G.add(seat);
    const pan = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.46), LEATHER); seat.add(pan);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.6, 0.1), LEATHER); back.position.set(0, 0.32, 0.25); back.rotation.x = 0.12; seat.add(back);
    if (sx < 0) {
      for (const k of [-1, 1]) seat.add(rod([k * 0.12, 0.62, 0.22], [k * 0.07, 0.07, 0.0], 0.008, STRAP));
      seat.add(rod([-0.2, 0.06, 0.12], [0.2, 0.06, 0.12], 0.008, STRAP)); seat.add(box(0.05, 0.04, 0.02, CHROME, 0, 0.07, 0.12));
    }
  }
  // ---- red fire extinguisher on the left door post, a headset hanging from the center post
  { const fx = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.22, 14), RED); fx.position.set(-0.7, 0.05, -1.08); G.add(fx); G.add(box(0.03, 0.04, 0.04, BLACK, -0.7, 0.18, -1.08)); }
  { const hs = new THREE.Group(); hs.position.set(0.0, 0.8, -1.33); hs.scale.setScalar(0.8); G.add(hs);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.008, 6, 16, Math.PI), BLACK); hs.add(band);
    for (const sx of [-1, 1]) { const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 14), BLACK); cup.rotation.z = Math.PI / 2; cup.position.set(sx * 0.08, -0.01, 0); hs.add(cup); } }
  return G;
}

// Panel slots on the pod: engine and system gauges at left, the GPS in the middle, flight instruments at right in
// front of the pilot (right seat).
export const B206_PANEL = {
  center: [0.15, 0.0, -1.62], width: 0.5, height: 0.28, tilt: 0.35, color: 0x2a2c30,
  slots: [
    { id: 'nr', kind: 'round', x: -0.205, y: 0.09, w: 0.054 }, { id: 'tq', kind: 'round', x: -0.205, y: 0.03, w: 0.054 }, { id: 'tot', kind: 'round', x: -0.205, y: -0.03, w: 0.054 }, { id: 'ng', kind: 'round', x: -0.205, y: -0.09, w: 0.054 },
    { id: 'fuel', kind: 'round', x: -0.147, y: 0.09, w: 0.054 }, { id: 'fuelp', kind: 'round', x: -0.147, y: 0.03, w: 0.054 }, { id: 'oilp', kind: 'round', x: -0.147, y: -0.03, w: 0.054 }, { id: 'oilt', kind: 'round', x: -0.147, y: -0.09, w: 0.054 },
    { id: 'xmsnp', kind: 'round', x: -0.089, y: 0.09, w: 0.054 }, { id: 'xmsnt', kind: 'round', x: -0.089, y: 0.03, w: 0.054 }, { id: 'amps', kind: 'round', x: -0.089, y: -0.03, w: 0.054 }, { id: 'oat', kind: 'round', x: -0.089, y: -0.09, w: 0.054 },
    { id: 'gps', kind: 'screen', x: -0.008, y: 0.0, w: 0.085, h: 0.2 },
    { id: 'asi', kind: 'round', x: 0.08, y: 0.075, w: 0.062 }, { id: 'ai', kind: 'round', x: 0.145, y: 0.075, w: 0.062 }, { id: 'alt', kind: 'round', x: 0.21, y: 0.075, w: 0.062 },
    { id: 'tc', kind: 'round', x: 0.08, y: 0.005, w: 0.062 }, { id: 'hi', kind: 'round', x: 0.145, y: 0.005, w: 0.062 }, { id: 'vsi', kind: 'round', x: 0.21, y: 0.005, w: 0.062 },
    { id: 'cdi', kind: 'round', x: 0.08, y: -0.07, w: 0.054 }, { id: 'clock', kind: 'round', x: 0.145, y: -0.07, w: 0.054 },
  ],
  groups: { sixpack: { slots: ['asi', 'ai', 'alt', 'tc', 'hi', 'vsi'], screen: { x: 0.145, y: 0.04, w: 0.19, h: 0.142 } } },
};
const BASE = { nr: 'steam.nr', tq: 'steam.tq', tot: 'b206.tot', ng: 'b206.ng', fuel: 'b206.fuel', fuelp: 'b206.fuelp', oilp: 'b206.oilp', oilt: 'b206.oilt', xmsnp: 'b206.xmsnp', xmsnt: 'b206.xmsnt',
  amps: 'b206.amps', oat: 'b206.oat', gps: 'b206.gps', cdi: 'steam.cdi', clock: 'sr71.clock' };
export const B206_SLOTS = { ...BASE, asi: 'steam.asi', ai: 'steam.ai', alt: 'steam.alt', tc: 'steam.tc', hi: 'steam.hi', vsi: 'steam.vsi' };
export const B206_GLASS = BASE;
// the tablet on the pod: a moving map
export const B206_TABLET = { center: [0.3, 0.235, -1.74], width: 0.155, height: 0.115, tilt: 0.25, color: 0x111214, slots: [{ id: 'efb', kind: 'screen', x: 0, y: 0, w: 0.14, h: 0.105 }] };
