// The Cirrus SR22 (Perspective-style) cockpit, modeled after photographs: two wide displays side by side with the
// display control strip between them and a red annunciator light at its top, a dark padded glareshield with light
// stitching that sweeps down at its ends, brushed-silver end plates with round air vents (key switch and placards on
// the left, cabin climate knobs on the right), the switch strip and the three round standby instruments below the
// PFD, round vents either side of the center stack, the keyboard and autopilot controller on the stack, the console
// running aft with the power and mixture levers, the red fuel selector and the flap switch, side yokes at both
// corners, a cream headliner, dark door panels and gray leather seats with blue panels. Original artwork.
// Body axes: x right, y up, z aft (metres).
import { rng } from './sr71.js';

const FONT = '"Barlow Semi Condensed", "Arial Narrow", Arial, sans-serif';
const canvasTex = (THREE, w, h, draw) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

// ---- the keyboard and autopilot controller on the center stack
const kbd = { id: 'sr22.kbd', name: 'Keyboard and autopilot controller', fits: ['screen'], draw(g, w, h, s) {
  g.setTransform(w / 300, 0, 0, h / 360, 0, 0); g.fillStyle = '#25272b'; g.fillRect(0, 0, 300, 360);
  const key = (x, y, kw, kh, t, c = '#16181b', tc = '#e8e8e8', sz = 10) => { g.fillStyle = c; g.fillRect(x, y, kw, kh); g.fillStyle = tc; g.font = `700 ${sz}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x + kw / 2, y + kh / 2 + 1); };
  const knob = (x, y, r) => { g.fillStyle = '#0c0c0d'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#555'; g.lineWidth = 2; g.stroke(); };
  // top: range/joystick, menu keys, com/nav keys, volume knob
  knob(36, 34, 20); ['MENU', 'FPL', 'PROC', 'CLR', 'ENT'].forEach((t, i) => key(66 + (i % 2) * 44, 14 + Math.floor(i / 2) * 22, 40, 18, t));
  key(156, 14, 34, 18, '⌂'); ['COM', 'NAV', 'XPDR', 'IDENT', 'CRS', '↔'].forEach((t, i) => key(198 + (i % 2) * 46, 14 + Math.floor(i / 2) * 22, 42, 18, t)); knob(160, 60, 14);
  // the alphanumeric keyboard: one row of round function keys, then letters
  for (let i = 0; i < 12; i++) { g.fillStyle = '#2f5aa8'; g.beginPath(); g.arc(22 + i * 23, 100, 8, 0, Math.PI * 2); g.fill(); }
  const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ_ .0123456789+-';
  for (let r = 0; r < 4; r++) for (let c = 0; c < 10; c++) key(12 + c * 28, 118 + r * 24, 24, 20, L[r * 10 + c] || '', '#1b1d20', '#e0e0e0', 11);
  // autopilot: mode keys and the heading, altitude and vertical speed knobs
  g.fillStyle = '#1d1f22'; g.fillRect(6, 222, 288, 132);
  knob(34, 254, 16); knob(266, 254, 16); g.fillStyle = '#bbb'; g.font = `700 9px ${FONT}`; g.textAlign = 'center'; g.fillText('HDG', 34, 278); g.fillText('ALT SEL', 266, 278);
  const s0 = s || { att: { hdgMag: 0 }, air: { altFt: 0 } };
  ['AP', 'FD', 'HDG', 'NAV', 'APR', 'VS', 'FLC', 'ALT', 'VNV', 'LVL', 'YD', 'BC'].forEach((t, i) => key(62 + (i % 6) * 30, 236 + Math.floor(i / 6) * 26, 26, 20, t, '#2a2d31', t === 'LVL' ? '#4ea3ff' : '#e8e8e8', 9));
  g.fillStyle = '#050505'; g.fillRect(70, 296, 160, 24); g.font = `600 15px ui-monospace, Menlo, monospace`; g.fillStyle = '#4fd1ff'; g.textAlign = 'center';
  g.fillText(String(Math.round(s0.att.hdgMag)).padStart(3, '0') + '°   ' + String(Math.round(s0.air.altFt / 100) * 100) + ' FT', 150, 309);
  knob(150, 338, 10);
} };
export const SR22_INSTRUMENTS = [kbd];

export function sr22Interior({ THREE, mat, box, rod }) {
  const G = new THREE.Group();
  const PAD = mat(0x1d1e21), DARK = mat(0x2b2d31), SILVER = mat(0xb4b8bd), CREAM = mat(0xe4e0d6), DOOR = mat(0x2c2e33), GRAY = mat(0x8f9396), BLUE = mat(0x2a6fd6), CARPET = mat(0x1c2333), BLACK = mat(0x111214);
  const tex = (t, e = 0.35) => { const m = new THREE.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: e }); m.color.setScalar(0.85); return m; };
  const Z = -1.05;     // the panel face

  // ---- glareshield: padded, dark, its aft edge an arc that sweeps down to the panel ends; light stitching
  G.add(box(1.16, 0.035, 0.32, PAD, 0, 0.405, Z - 0.13));
  const arcPts = (dy, dz) => [[-0.6, 0.12], [-0.585, 0.3], [-0.5, 0.39], [-0.25, 0.415], [0, 0.42], [0.25, 0.415], [0.5, 0.39], [0.585, 0.3], [0.6, 0.12]].map(([x, y]) => new THREE.Vector3(x, y + dy, Z + 0.06 + dz));
  G.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arcPts(0, 0)), 64, 0.03, 10), PAD));
  G.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arcPts(0.018, 0.022)), 64, 0.0025, 4), mat(0xb9bbb8)));
  for (const sx of [-1, 1]) G.add(box(0.05, 0.3, 0.3, PAD, sx * 0.6, 0.25, Z - 0.1));

  // ---- center stack: round vents either side, the console running aft between the seats
  for (const sx of [-1, 1]) {
    const v = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.03, 24), BLACK); v.rotation.x = Math.PI / 2 - 0.3; v.position.set(sx * 0.13, 0.06, -0.975); G.add(v);
    const vi = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.035, 16), mat(0x2a2a2a)); vi.rotation.copy(v.rotation); vi.position.copy(v.position); G.add(vi);
  }
  G.add(box(0.2, 0.2, 0.14, DARK, 0, -0.1, -0.99));                                     // the stack under the keyboard
  { const top = canvasTex(THREE, 220, 600, (g, W, H) => {
      g.fillStyle = '#26282c'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#d5d6d8'; g.font = `700 10px ${FONT}`; g.textAlign = 'center'; g.fillText('FLAPS', 160, 40); g.fillText('OXYGEN', 55, 40);
      g.fillStyle = '#111'; g.fillRect(130, 55, 60, 70); g.fillStyle = '#ddd'; g.fillText('0%', 110, 70); g.fillText('50%', 110, 95); g.fillText('100%', 110, 120);
      g.fillStyle = '#b4141a'; g.fillRect(20, 150, 180, 20); g.fillStyle = '#fff'; g.font = `700 11px ${FONT}`; g.fillText('CAPS ACTIVATION HANDLE IN CEILING', 110, 164);
      g.fillStyle = '#ddd'; g.font = `700 9px ${FONT}`; g.fillText('MAX', 70, 200); g.fillText('RICH', 160, 200); g.fillText('IDLE', 70, 340); g.fillText('CUTOFF', 160, 340);
      g.strokeStyle = '#ddd'; g.lineWidth = 2; g.beginPath(); g.arc(110, 470, 60, 0, Math.PI * 2); g.stroke();
      g.font = `700 8px ${FONT}`; g.fillText('LEFT', 50, 470); g.fillText('RIGHT', 170, 470); g.fillText('FUEL SELECTOR', 110, 395);
      g.fillStyle = '#c8161c'; g.fillRect(14, 560, 56, 26); g.fillRect(150, 560, 56, 26); g.fillStyle = '#fff'; g.font = `700 11px ${FONT}`; g.fillText('OFF', 42, 579); g.fillText('OFF', 178, 579);
    });
    const con = new THREE.Group(); con.position.set(0, 0.0, -0.58); con.rotation.x = -0.15; G.add(con);
    con.add(box(0.22, 0.3, 0.62, DARK, 0, -0.16, 0));
    const tp = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.6), tex(top)); tp.rotation.x = -Math.PI / 2; tp.position.y = 0.0015; con.add(tp);
    // mixture lever (red) beside the power lever; the red fuel selector handle; the flap switch
    con.add(box(0.012, 0.07, 0.012, mat(0x999999), 0.045, 0.035, -0.12)); const mx = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.02, 12), mat(0xc8161c)); mx.position.set(0.045, 0.075, -0.12); con.add(mx);
    const fs = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.01, 20), BLACK); fs.position.set(0, 0.006, 0.17); con.add(fs);
    const fh = box(0.026, 0.035, 0.08, mat(0xd01a20), 0, 0.025, 0.16); fh.rotation.y = 0.4; con.add(fh);
    con.add(box(0.03, 0.012, 0.03, mat(0xdddddd), 0.055, 0.008, -0.24));
  }
  // ---- cabin: windshield posts, door frames (cream), headliner, dark door panels with armrests, carpet
  for (const sx of [-1, 1]) {
    G.add(rod([sx * 0.6, 0.38, Z - 0.28], [sx * 0.6, 1.02, -0.78], 0.04, CREAM));          // windshield posts
    G.add(rod([sx * 0.6, 1.02, -0.78], [sx * 0.6, 1.04, 0.4], 0.035, CREAM));              // door top
    G.add(rod([sx * 0.64, 0.2, 0.35], [sx * 0.6, 1.04, 0.4], 0.04, CREAM));                // aft door post
    G.add(box(0.05, 0.62, 1.4, DOOR, sx * 0.66, -0.1, -0.35));                             // door panel
    G.add(box(0.08, 0.04, 0.5, mat(0x3a3c41), sx * 0.62, 0.26, -0.25));                   // armrest
    G.add(box(0.07, 0.035, 1.4, GRAY, sx * 0.64, 0.2, -0.35));                             // sill
  }
  G.add(box(1.3, 0.04, 1.3, CREAM, 0, 1.08, -0.15));                                       // headliner
  G.add(box(1.3, 0.04, 1.6, CARPET, 0, -0.42, -0.4));
  G.add(box(1.16, 0.3, 0.1, DARK, 0, -0.06, Z + 0.0));                                     // lower panel, knee area
  // ---- seats: gray leather with blue panels and stitched piping
  const seatTex = canvasTex(THREE, 128, 256, (g, W, H) => { g.fillStyle = '#8c9094'; g.fillRect(0, 0, W, H); g.fillStyle = '#2a6fd6'; g.fillRect(0, 40, 14, 200); g.fillRect(W - 14, 40, 14, 200); g.fillRect(0, 130, W, 10); g.fillStyle = '#7d8185'; g.fillRect(24, 60, W - 48, 60); g.fillRect(24, 150, W - 48, 80); });
  const SEAT = new THREE.MeshLambertMaterial({ map: seatTex, emissive: 0x2a2c2e });
  for (const sx of [-1, 1]) {
    const sg = new THREE.Group(); sg.position.set(sx * 0.27, 0, 0.12); G.add(sg);
    sg.add(box(0.46, 0.12, 0.5, SEAT, 0, -0.16, -0.1)); sg.add(box(0.46, 0.68, 0.1, SEAT, 0, 0.25, 0.18)); sg.add(box(0.34, 0.2, 0.1, GRAY, 0, 0.66, 0.2));
  }
  { const ar = box(0.16, 0.08, 0.4, GRAY, 0, -0.04, 0.0); G.add(ar); }                   // the center armrest between the seats
  return G;
}

// The main panel: the PFD and MFD with the control strip between them, the silver end plates. The standby pod and
// the switch strip under the PFD, and the keyboard on the center stack, are extra panels.
export const SR22_PANEL = {
  center: [0, 0.25, -1.05], width: 1.15, height: 0.27, tilt: 0.14, color: 0x26282c,
  faces: [
    ...[-1, 1].map((sx) => ({ x: sx * 0.455, y: 0.0, w: 0.22, h: 0.25, draw(g, W, H) {
      const k = W / 0.22, gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#c9ccd0'); gr.addColorStop(0.5, '#a9adb2'); gr.addColorStop(1, '#c2c5c9');
      g.fillStyle = gr; g.fillRect(0, 0, W, H); const R = rng(sx < 0 ? 22 : 23); g.strokeStyle = 'rgba(255,255,255,0.15)'; for (let i = 0; i < 160; i++) { const y = R() * H; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      g.fillStyle = '#1b1c1f'; g.font = `700 ${Math.round(0.009 * k)}px ${FONT}`; g.textAlign = 'center';
      if (sx < 0) { ['MANEUVERING SPEED: VO 140 KIAS', '', 'NORMAL CATEGORY AIRPLANE', 'NO ACROBATIC MANEUVERS', 'INCLUDING SPINS, APPROVED'].forEach((t, i) => g.fillText(t, W * 0.55, H * (0.52 + i * 0.05)));
        g.font = `700 ${Math.round(0.016 * k)}px ${FONT}`; g.fillText('SR22', W * 0.7, H * 0.9); }
      else { g.fillText('CABIN AIR', W * 0.55, H * 0.5); g.fillStyle = '#1b1c1f'; g.fillRect(W * 0.32, H * 0.56, W * 0.46, H * 0.36); g.fillStyle = '#e04a3a'; g.fillRect(W * 0.38, H * 0.82, W * 0.34, H * 0.03); g.fillStyle = '#3f8ae0'; g.fillRect(W * 0.38, H * 0.86, W * 0.34, H * 0.03); }
      g.fillStyle = '#121315'; g.beginPath(); g.arc(W * 0.5, H * 0.24, 0.042 * k, 0, Math.PI * 2); g.fill(); g.fillStyle = '#2a2b2e'; g.beginPath(); g.arc(W * 0.5, H * 0.24, 0.026 * k, 0, Math.PI * 2); g.fill();
    } })),
    { x: -0.01, y: 0.02, w: 0.075, h: 0.2, draw(g, W, H) {   // the display control strip between the screens
      g.fillStyle = '#1e2023'; g.fillRect(0, 0, W, H); g.fillStyle = '#e8e8e8'; g.font = `700 ${Math.round(H * 0.035)}px ${FONT}`; g.textAlign = 'center';
      ['COM', 'BARO', 'RANGE', 'MENU', 'FMS', 'NAV', 'HDG', 'CRS'].forEach((t, i) => g.fillText(t, W * (i < 5 ? 0.3 : 0.72), H * (0.18 + (i < 5 ? i : i - 5) * 0.17)));
      g.fillStyle = '#d0201c'; g.beginPath(); g.arc(W * 0.72, H * 0.06, W * 0.1, 0, Math.PI * 2); g.fill();
    } },
  ],
  knobs: [{ x: -0.03, y: 0.08, r: 0.008 }, { x: -0.03, y: 0.04, r: 0.008 }, { x: -0.03, y: -0.005, r: 0.008 }, { x: -0.03, y: -0.05, r: 0.008 }, { x: 0.004, y: 0.06, r: 0.008 }, { x: 0.004, y: 0.02, r: 0.008 },
    { x: -0.445, y: -0.085, r: 0.014, color: 0x2a2b2e }, { x: 0.43, y: -0.04, r: 0.012 }, { x: 0.43, y: -0.085, r: 0.012 }],
  slots: [{ id: 'pfd', kind: 'screen', x: -0.19, y: 0.02, w: 0.27, h: 0.19 }, { id: 'mfd', kind: 'screen', x: 0.17, y: 0.02, w: 0.27, h: 0.19 }],
};
// the switch strip and the standby instruments in front of the pilot's knees
export const SR22_STBY = { center: [-0.33, 0.07, -1.0], width: 0.28, height: 0.13, tilt: 0.35, color: 0x26282c,
  faces: [{ x: 0, y: 0.05, w: 0.26, h: 0.025, draw(g, W, H) { g.fillStyle = '#3a3c40'; g.fillRect(0, 0, W, H); for (let i = 0; i < 12; i++) { g.fillStyle = '#16171a'; g.fillRect(W * (0.12 + i * 0.065), H * 0.2, W * 0.04, H * 0.6); } } }],
  slots: [{ id: 'sb1', kind: 'round', x: -0.08, y: -0.015, w: 0.068 }, { id: 'sb2', kind: 'round', x: 0, y: -0.015, w: 0.068 }, { id: 'sb3', kind: 'round', x: 0.08, y: -0.015, w: 0.068 }] };
export const SR22_KBD = { center: [0, 0.14, -0.96], width: 0.17, height: 0.2, tilt: 0.5, color: 0x25272b,
  slots: [{ id: 'kbd', kind: 'screen', x: 0, y: 0, w: 0.16, h: 0.19 }] };
export const SR22_SLOTS = { pfd: 'glass.pfd', mfd: 'glass.mfd', sb1: 'steam.asi', sb2: 'steam.ai', sb3: 'steam.alt', kbd: 'sr22.kbd' };
