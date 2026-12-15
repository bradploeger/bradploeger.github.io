// The SR-71 front cockpit around the instrument panel: the heavy canopy and windscreen frames with their dark bolt heads (the red sealant dots seen in museum photos are hidden when the canopy is closed),
// gray-blue sidewalls, the long side consoles full of switch panels, the throttle quadrant, the drag chute and
// gear handles, the knee well and the red ejection D-ring guard. Modeled after photographs of the real cockpit;
// the switch panels are original drawings, not copies of the placards. Body axes: x right, y up, z aft (metres).
const EYE = [0, 0.85, -10.8];
const at = (dx, dy, dz) => [EYE[0] + dx, EYE[1] + dy, EYE[2] + dz];

// deterministic random, so the switch fields look the same every flight
export function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

const WORDS = ['INLET', 'SPIKE', 'AFT BYPASS', 'FWD BYPASS', 'RESTART', 'FUEL', 'TANK', 'XFER', 'OXYGEN', 'IFF', 'UHF', 'TACAN', 'INS', 'ANS', 'LIGHTS', 'DEFOG',
  'SUIT HEAT', 'PITOT HEAT', 'NWS', 'TRIM', 'SAS', 'PITCH', 'ROLL', 'YAW', 'AUTO', 'MAN', 'ON', 'OFF', 'COOL', 'FACE HEAT', 'CANOPY', 'SEAL', 'TEB', 'DERICH', 'GEN', 'BUS',
  'CABIN', 'TEMP', 'MASTER', 'ARM', 'TEST', 'VOL', 'MODE', 'CHAN', 'DIM', 'BRT', 'L ENG', 'R ENG', 'START', 'IGN', 'ANTI-ICE', 'REFUEL', 'PUMPS', 'SEQ'];

// a switch panel as a canvas texture: dark sub-plates, white legends, small dials, toggles drawn flat
export function switchTexture(THREE, w, h, seed, { color = '#1c1d20', dials = 0.3, bg = '#3d4350', ink = '#e6e4dc' } = {}) {
  const R = rng(seed), px = 700, cv = document.createElement('canvas'); cv.width = px; cv.height = Math.max(64, Math.round(px * h / w));
  const g = cv.getContext('2d'), H = cv.height;
  g.fillStyle = bg; g.fillRect(0, 0, px, H);
  // sub-plates in rows
  let y = 6;
  while (y < H - 30) {
    const rh = 50 + R() * 90 | 0; let x = 6;
    while (x < px - 40) {
      const pw = 90 + R() * 170 | 0, ww = Math.min(pw, px - 6 - x), hh = Math.min(rh, H - 6 - y);
      g.fillStyle = color; g.fillRect(x, y, ww, hh);
      g.fillStyle = '#9a9a96'; for (const [cx, cy] of [[x + 6, y + 6], [x + ww - 6, y + 6], [x + 6, y + hh - 6], [x + ww - 6, y + hh - 6]]) { g.beginPath(); g.arc(cx, cy, 2.5, 0, 7); g.fill(); }
      g.fillStyle = ink; g.font = '600 13px "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center';
      g.fillText(WORDS[R() * WORDS.length | 0], x + ww / 2, y + 18);
      const n = 1 + (R() * 3 | 0);
      for (let i = 0; i < n; i++) {
        const cx = x + (i + 0.5) * ww / n, cy = y + hh * 0.6;
        if (R() < dials) { // a little dial or knob
          g.fillStyle = '#060606'; g.beginPath(); g.arc(cx, cy, Math.min(18, hh * 0.25), 0, 7); g.fill();
          g.strokeStyle = '#ddd'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, cy); const a = R() * 6.28; g.lineTo(cx + Math.cos(a) * 12, cy + Math.sin(a) * 12); g.stroke();
        } else {            // a toggle: base nut and the bat
          g.fillStyle = '#777'; g.beginPath(); g.arc(cx, cy, 6, 0, 7); g.fill(); g.fillStyle = '#ccc'; g.fillRect(cx - 2, cy - (R() < 0.5 ? 14 : -2), 4, 12);
          g.fillStyle = '#d8d6cf'; g.font = '600 10px "Arial Narrow", Arial, sans-serif'; g.fillText(R() < 0.5 ? 'ON' : 'AUTO', cx, cy - 20); g.fillText('OFF', cx, cy + 26);
        }
      }
      if (R() < 0.12) { g.fillStyle = '#f2c230'; g.fillRect(x + 8, y + hh - 16, Math.min(60, ww - 16), 9); g.fillStyle = '#111'; for (let k = 0; k < 6; k++) g.fillRect(x + 12 + k * 10, y + hh - 16, 4, 9); }
      x += pw + 6;
    }
    y += rh + 6;
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function sr71Interior({ THREE, mat, box, rod }) {
  const G = new THREE.Group();
  const WALL = mat(0x4b5566), DARK = mat(0x202226), FRAME = mat(0x2b2d31), BLACK = mat(0x111214), BOLT = mat(0x3c3f44), RED = mat(0xc8231c), YEL = mat(0xe8b81c), GLARE = mat(0x17181b);
  const panelMat = (w, h, seed, o) => new THREE.MeshLambertMaterial({ map: switchTexture(THREE, w, h, seed, o), emissive: 0xffffff, emissiveIntensity: 0.0 });
  // a textured plate with a slight lift off what it sits on
  const plate = (w, h, seed, o) => { const m = panelMat(w, h, seed, o); m.emissiveMap = m.map; m.emissiveIntensity = 0.22; m.color.setScalar(0.8); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); };
  const R = rng(71);

  // ---- canopy sills and sidewalls, the gray-blue tub around the pilot
  for (const sx of [-1, 1]) {
    G.add(box(0.06, 0.55, 1.6, WALL, sx * 0.52, 0.52, -10.65));              // sidewall
    G.add(box(0.12, 0.05, 1.7, WALL, sx * 0.5, 0.8, -10.65));                // canopy sill
    // side console: a sloped top with switch panels, from the panel back past the seat
    const con = new THREE.Group(); con.position.set(sx * 0.37, 0.43, -10.75); con.rotation.z = -sx * 0.12; G.add(con);
    con.add(box(0.26, 0.1, 1.2, WALL, 0, -0.05, 0));
    const p = plate(0.24, 1.1, sx < 0 ? 11 : 22); p.rotation.x = -Math.PI / 2; p.rotation.z = sx < 0 ? 0 : 0; p.position.y = 0.002; con.add(p);
    // knobs standing out of the console
    for (let i = 0; i < 22; i++) { const k = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.018, 8), BLACK); k.position.set((R() - 0.5) * 0.2, 0.01, (R() - 0.5) * 1.0); if (sx < 0 && k.position.z < 0.1 && k.position.z > -0.35) continue; con.add(k); }
    // upper sidewall switch plates, angled toward the pilot (the photo's lower-left console)
    const up = plate(0.45, 0.12, sx < 0 ? 33 : 44); up.position.set(sx * 0.485, 0.66, -10.85); up.rotation.y = -sx * Math.PI / 2; G.add(up);
  }
  // throttle quadrant on the left console: the round housing the two levers come out of (the levers are controls)
  { const hs = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.12, 20, 1, false, 0, Math.PI), WALL); hs.rotation.set(0, 0, Math.PI / 2); hs.position.set(-0.36, 0.44, -11.0); G.add(hs);
    G.add(box(0.12, 0.012, 0.16, DARK, -0.36, 0.447, -11.0)); }
  // ejection seat behind you: green parachute pack, the red-orange headrest
  G.add(box(0.46, 0.62, 0.12, mat(0x5d6a44), 0, 0.62, -10.38)); G.add(box(0.3, 0.17, 0.14, mat(0xc8401e), 0, 1.04, -10.36));
  // forward sub-panels angling from the sidewalls to the main panel (lower left: gear handle, landing lights...)
  for (const sx of [-1, 1]) {
    const sp = new THREE.Group(); sp.position.set(sx * 0.44, 0.55, -11.36); sp.rotation.set(-0.3, sx * -0.8, 0, 'YXZ'); G.add(sp);
    sp.add(box(0.15, 0.2, 0.03, DARK, 0, 0, -0.016)); const pp = plate(0.14, 0.19, sx < 0 ? 55 : 66, { dials: 0.5 }); pp.position.z = 0.001; sp.add(pp);
  }
  // ---- windscreen: an A-frame. Two heavy frames rise from the sills to an apex high over the nose, a center bar runs
  // down from the apex to the instrument tower, and the black coaming climbs toward the tower in an inverted V.
  // Between them two small, steep panes: there is very little to see straight ahead; you look out the sides.
  const frame = (a, b, r = 0.022, bolts = true) => {
    G.add(rod(a, b, r, FRAME));
    if (!bolts) return; const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), n = Math.max(3, Math.round(A.distanceTo(B) / 0.055));
    const toEye = new THREE.Vector3(...EYE).sub(A.clone().lerp(B, 0.5)).normalize().multiplyScalar(r + 0.004);
    for (let i = 1; i < n; i++) { const p = A.clone().lerp(B, i / n), s = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 4), BOLT); s.position.copy(p).add(toEye); G.add(s); }
  };
  const APEX = [0, 1.3, -11.42], TWR = [0, 0.96, -11.6];
  const glass = new THREE.MeshBasicMaterial({ color: 0x1d2a30, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false });
  const tri = (a, b, c, m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c], 3)); g.computeVertexNormals(); return new THREE.Mesh(g, m); };
  for (const sx of [-1, 1]) {
    const foot = [sx * 0.52, 0.8, -11.32], coam = [sx * 0.42, 0.86, -11.46];
    frame(foot, APEX, 0.034);                                                    // the main windscreen frame, bolted
    G.add(tri(APEX, foot, TWR, glass));                                          // its pane
    // coaming: a black deck from the panel's top edge up to the tower, under the panes
    G.add(tri([sx * 0.41, 0.735, -11.48], TWR, [0, 0.74, -11.48], GLARE)); G.add(tri([sx * 0.41, 0.735, -11.48], coam, TWR, GLARE));
    G.add(tri(coam, foot, TWR, mat(0x16171a, { side: THREE.DoubleSide })));
    // canopy: arches back from the apex over the side windows, the sill rails, a bolted quarter-window post
    const top = [sx * 0.26, 1.27, -10.9], aft = [sx * 0.3, 1.24, -10.3];
    frame(APEX, top, 0.03, false); frame(top, aft, 0.03, false);
    frame(foot, [sx * 0.5, 0.8, -10.0], 0.03, false);
    frame(foot, top, 0.022);
    // the silver flexible hoses along the sills
    const hose = new THREE.CatmullRomCurve3([new THREE.Vector3(sx * 0.48, 0.74, -11.25), new THREE.Vector3(sx * 0.475, 0.7, -11.0), new THREE.Vector3(sx * 0.47, 0.69, -10.75), new THREE.Vector3(sx * 0.44, 0.62, -10.55)]);
    G.add(new THREE.Mesh(new THREE.TubeGeometry(hose, 20, 0.012, 8), mat(0xaeb2b6)));
  }
  G.add(new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.02, 0.12).translate(0, 0.735, -11.52), GLARE));
  frame(APEX, TWR, 0.026, false);                                                // the center bar
  G.add(box(0.16, 0.1, 0.14, GLARE, 0, 0.92, -11.62));                         // hood over the tower
  frame([-0.26, 1.27, -10.9], [0.26, 1.27, -10.9], 0.025, false);
  // the opaque canopy roof behind the windows: you see sky only through the glass
  G.add(box(0.52, 0.02, 1.0, mat(0x30333a), 0, 1.27, -10.3));

  // ---- knee well and floor
  G.add(box(0.36, 0.5, 0.3, DARK, 0, 0.0, -11.42));                         // the pedestal under the panel
  G.add(box(1.0, 0.04, 1.6, mat(0x222326), 0, -0.25, -10.8));
  G.add(box(0.5, 0.1, 0.5, mat(0x4b4f3a), 0, 0.2, -10.45));                  // the seat pan (survival kit)
  // red ejection D-ring guard between the knees, the yellow-and-black handle beside it
  { const d = box(0.1, 0.09, 0.07, RED, 0, 0.29, -10.68); d.rotation.x = -0.5; G.add(d);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.007, 6, 16), YEL); ring.position.set(0, 0.34, -10.7); ring.rotation.x = -0.4; G.add(ring); }
  // the red emergency handles at the sills
  for (const [x, y, z] of [[-0.46, 0.74, -10.95], [0.46, 0.74, -10.95]]) {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.03, 14), RED); h.rotation.z = Math.PI / 2; h.position.set(x, y, z); G.add(h);
    G.add(box(0.03, 0.03, 0.05, BLACK, x + Math.sign(x) * 0.025, y, z));
  }
  return G;
}

// The panel, laid out from a straight-on photograph of the front cockpit: a tower for the standby attitude under the
// windscreen, then the main board. Positions are panel coordinates in metres (x right, y up, origin at the board's
// center). The flight instruments sit left of center around the ADI and HSI, engines and fuel to the right, the
// manual inlet controls (spike and forward-bypass knobs) under the TDI, the map display under the HSI.
const X0 = -0.39, YT = 0.205;
// KEAS limit schedule printed beside the TDI: computed from the standard atmosphere (Mach 3.3 or 450 KEAS)
function keasMax(ftK) { const h = ftK * 304.8, T = h < 11000 ? 288.15 - 0.0065 * h : 216.65, p = h < 11000 ? 101325 * Math.pow(T / 288.15, 5.2559) : 22632 * Math.exp(-(h - 11000) / 6341.6), rho = p / (287.05 * T);
  return Math.min(450, Math.round(3.3 * Math.sqrt(1.4 * 287.05 * T) * Math.sqrt(rho / 1.225) / 0.5144 / 5) * 5); }
function face(g, W, H, k) {
  const P = (x, y) => [(x - X0) * k, (YT - y) * k], R = rng(1964);
  g.fillStyle = '#1c1b19'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,240,220' : '0,0,0'},${R() * 0.05})`; g.fillRect(R() * W, R() * H, 2 + R() * 10, 2 + R() * 10); }
  // sub-panels: outlines and screws
  const plates = [[-0.39, 0.205, -0.245, -0.23], [-0.245, 0.205, -0.105, 0.0], [-0.105, 0.115, 0.0, -0.0], [0.003, 0.115, 0.13, -0.03], [0.135, 0.21, 0.39, -0.01], [-0.245, -0.005, 0.0, -0.17], [0.0, -0.035, 0.13, -0.155], [0.135, -0.01, 0.39, -0.23], [-0.105, 0.21, 0.135, 0.12]];
  for (const [x1, y1, x2, y2] of plates) {
    const [a, b] = P(x1, y1), [c, d] = P(x2, y2);
    g.fillStyle = 'rgba(255,255,255,0.025)'; g.fillRect(a + 3, b + 3, c - a - 6, d - b - 6); g.strokeStyle = '#3b3934'; g.lineWidth = 3; g.strokeRect(a + 3, b + 3, c - a - 6, d - b - 6);
    g.fillStyle = '#5a5750'; for (const [u, v] of [[a + 12, b + 12], [c - 12, b + 12], [a + 12, d - 12], [c - 12, d - 12]]) { g.beginPath(); g.arc(u, v, 5, 0, 7); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(u - 4, v); g.lineTo(u + 4, v); g.stroke(); }
  }
  const T = (t, x, y, size = 0.0055, align = 'center', color = '#e9e6dc') => { const [u, v] = P(x, y); g.font = `700 ${size * k}px "Arial Narrow", Arial, sans-serif`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; t.split('\n').forEach((l, i) => g.fillText(l, u, v + i * size * k * 1.1)); };
  // legends
  T('PULL\nTO\nDEPLOY', -0.165, 0.185, 0.005); T('JETTISON', -0.19, 0.15, 0.005); T('CHUTE', -0.203, 0.124, 0.006, 'center', '#1c1b19');
  T('COMP INLET\nTEMP °C', -0.142, 0.19, 0.0042); T('CKPT TEMP\nSELECTOR', -0.27, 0.12, 0.005); T('BAY  CKPT', -0.285, 0.095, 0.0045);
  T('AUTO TEMP', -0.33, 0.005, 0.0045); T('COLD     WARM', -0.3, -0.04, 0.0045); T('DEFOG\nOPEN', -0.255, 0.003, 0.0045); T('HOLD\nCLOSED', -0.25, -0.035, 0.0045);
  T('RSO\nBAILOUT', -0.145, 0.062, 0.005); T('GO\nOFF\nALERT', -0.188, 0.04, 0.0045); T('PUSHER/SHAKER', -0.16, 0.002, 0.0045);
  T('LDG GEAR', -0.3, -0.05, 0.005); T('UP    DN', -0.3, -0.06, 0.0045); T('ANTI SKID  ON', -0.235, -0.03, 0.0045); T('GEAR SIG\nREL', -0.25, -0.1, 0.0045); T('FUEL DERICH\nREARM', -0.245, -0.14, 0.0045);
  T('L  SPIKE\nMACH INCR', -0.187, -0.06, 0.0045); T('R  SPIKE\nMACH INCR', -0.138, -0.06, 0.0045); T('L  FWD BYPASS\nCLOSE', -0.085, -0.06, 0.0045); T('R  FWD BYPASS\nCLOSE', -0.032, -0.06, 0.0045);
  T('RESTART', -0.16, -0.12, 0.0045); T('MILES', 0.012, 0.102, 0.0045); T('COURSE', 0.122, 0.102, 0.0045); T('MARKER\nBEACON', 0.13, 0.124, 0.0042);
  T('DISPLAY MODE SEL', 0.16, 0.005, 0.0045); T('ANS  INS  TACAN\nADF  ILS\nAPPROACH', 0.19, -0.035, 0.0042, 'left'); T('BEARING\nSELECT\nTAC/ADF', 0.142, -0.085, 0.0042);
  T('SURF LIMIT\nRELEASE\nPULL', -0.035, -0.17, 0.006); T('LAMP\nCHG', 0.128, -0.04, 0.0042); T('FUEL\nDERICH', 0.33, 0.012, 0.0045); T('EGT °C', 0.25, 0.03, 0.0045); T('EGT °C', 0.294, 0.03, 0.0045);
  T('MAIN FUEL\nAFT TANKS', 0.33, -0.12, 0.0045); T('CENTER\nFORCE', 0.37, -0.1, 0.0045);
  // the KEAS schedule placards either side of the TDI
  const table = (x, title, rows) => { const [u, v] = P(x - 0.016, 0.1); g.fillStyle = '#d9d4c3'; g.fillRect(u, v, 0.032 * k, 0.088 * k); g.fillStyle = '#111'; g.font = `700 ${0.0042 * k}px "Arial Narrow", Arial`; g.textAlign = 'center';
    g.fillText(title, u + 0.016 * k, v + 0.005 * k); rows.forEach((r, i) => { g.fillText(r, u + 0.016 * k, v + (0.012 + i * 0.0047) * k); }); };
  const alts = [85, 80, 75, 70, 65, 60, 55, 50, 45, 40, 35, 30, 25, 20, 15, 10];
  table(-0.092, 'ALT  KEAS MAX', alts.map((a) => `${a}   ${keasMax(a)}`));
  table(-0.014, 'KEAS  CL  DSC', alts.map((a) => `${a}  ${Math.min(450, keasMax(a) - 10)}  ${Math.min(420, keasMax(a) - 30)}`));
  // red lamps: RSO bailout, the two engine warning windows; the bailout switch's red guard
  const lamp = (x, y, w, h, t = '') => { const [u, v] = P(x - w / 2, y + h / 2); g.fillStyle = '#4a0d0a'; g.fillRect(u, v, w * k, h * k); g.fillStyle = 'rgba(255,90,70,0.35)'; g.fillRect(u + 3, v + 3, w * k - 6, h * k * 0.4); if (t) T(t, x, y, 0.004, 'center', '#ff9a8a'); };
  lamp(-0.146, 0.087, 0.036, 0.02, 'RSO EJECTED'); lamp(0.252, 0.087, 0.038, 0.02); lamp(0.296, 0.087, 0.038, 0.02);
  { const [u, v] = P(-0.174, 0.042); g.fillStyle = '#b4261d'; g.fillRect(u, v, 0.012 * k, 0.04 * k); g.fillStyle = '#e8d8c8'; g.save(); g.translate(u + 0.006 * k, v + 0.02 * k); g.rotate(-Math.PI / 2); g.font = `700 ${0.004 * k}px Arial`; g.textAlign = 'center'; g.fillText('BAIL OUT', 0, 4); g.restore(); }
  // gear position lights and the dials under the inlet knobs
  for (const [x, y] of [[-0.32, -0.075], [-0.29, -0.075], [-0.305, -0.09]]) { const [u, v] = P(x, y); g.fillStyle = '#123018'; g.beginPath(); g.arc(u, v, 0.006 * k, 0, 7); g.fill(); g.strokeStyle = '#555'; g.lineWidth = 3; g.stroke(); }
  for (const x of [-0.187, -0.138, -0.085, -0.032]) { const [u, v] = P(x, -0.091); g.strokeStyle = '#cfcac0'; g.lineWidth = 2.5; g.beginPath(); g.arc(u, v, 0.022 * k, Math.PI * 0.75, Math.PI * 2.25); g.stroke(); for (let i = 0; i <= 8; i++) { const a = Math.PI * 0.75 + i * Math.PI * 1.5 / 8; g.beginPath(); g.moveTo(u + Math.cos(a) * 0.022 * k, v + Math.sin(a) * 0.022 * k); g.lineTo(u + Math.cos(a) * 0.026 * k, v + Math.sin(a) * 0.026 * k); g.stroke(); } T('AUTO', x + 0.016, -0.075, 0.004); }
}
export const SR71_PANEL = {
  center: at(0, -0.33, -0.66), width: 0.78, height: 0.435, tilt: 0.12, color: 0x1a1b1d,
  boards: [[0, 0.27, 0.2, 0.13], [0, -0.0125, 0.78, 0.435]],
  faces: [{ x: 0, y: -0.0125, w: 0.78, h: 0.435, draw: face }],
  knobs: [
    { x: -0.276, y: 0.069, r: 0.013, skirt: true, a: 0.4 }, { x: -0.317, y: 0.039, r: 0.012, skirt: true, a: -0.6 }, { x: 0.162, y: -0.022, r: 0.012, skirt: true, a: 0.8 },
    { x: -0.187, y: -0.091, r: 0.016, a: -0.3 }, { x: -0.138, y: -0.091, r: 0.016, a: 0.3 }, { x: -0.085, y: -0.091, r: 0.016, a: -0.2 }, { x: -0.032, y: -0.091, r: 0.016, a: 0.2 },
    { x: -0.205, y: 0.124, r: 0.008, h: 0.03, color: 0xe1b21a }, { x: 0.0, y: -0.189, r: 0.008, h: 0.03, color: 0xe1a41a },
  ],
  toggles: [{ x: -0.36, y: 0.03 }, { x: -0.25, y: 0.02 }, { x: -0.255, y: -0.012, up: false }, { x: -0.2, y: -0.03 }, { x: -0.2, y: -0.1, up: false }, { x: -0.2, y: -0.135 }, { x: -0.16, y: -0.135, up: false },
    { x: -0.21, y: 0.005 }, { x: 0.128, y: -0.06 }, { x: 0.34, y: -0.135 }, { x: 0.37, y: -0.12, up: false }, { x: -0.34, y: -0.03 }],
  slots: [
    // tower
    { id: 'stby', kind: 'round', x: 0.02, y: 0.285, w: 0.065 }, { id: 'clock', kind: 'round', x: -0.06, y: 0.255, w: 0.04 },
    // top row: inlet temperature, Mach/airspeed, ADI, altimeter, the two RPM gauges
    { id: 'cit', kind: 'round', x: -0.142, y: 0.148, w: 0.053 }, { id: 'keas', kind: 'round', x: -0.059, y: 0.158, w: 0.089 },
    { id: 'adi', kind: 'round', x: 0.067, y: 0.157, w: 0.11 }, { id: 'alt', kind: 'round', x: 0.183, y: 0.158, w: 0.09 },
    { id: 'rpmL', kind: 'round', x: 0.248, y: 0.15, w: 0.049 }, { id: 'rpmR', kind: 'round', x: 0.3, y: 0.15, w: 0.049 }, { id: 'lox', kind: 'round', x: 0.352, y: 0.15, w: 0.045 },
    // second row: AOA, the TDI between its placards, HSI, IVSI, EGT counters, fuel
    { id: 'cip', kind: 'round', x: -0.215, y: 0.06, w: 0.05 }, { id: 'aoa', kind: 'round', x: -0.122, y: 0.032, w: 0.046 }, { id: 'tdi', kind: 'screen', x: -0.053, y: 0.059, w: 0.044, h: 0.086 },
    { id: 'hsi', kind: 'round', x: 0.067, y: 0.043, w: 0.104 }, { id: 'ivsi', kind: 'round', x: 0.183, y: 0.057, w: 0.08 },
    { id: 'egtL', kind: 'screen', x: 0.25, y: 0.053, w: 0.04, h: 0.03 }, { id: 'egtR', kind: 'screen', x: 0.294, y: 0.053, w: 0.04, h: 0.03 }, { id: 'fuel', kind: 'round', x: 0.352, y: 0.055, w: 0.07 },
    // third row: spike positions, accelerometer; the map display; engine systems at right
    { id: 'spikeL', kind: 'round', x: -0.17, y: -0.026, w: 0.044 }, { id: 'spikeR', kind: 'round', x: -0.115, y: -0.028, w: 0.044 }, { id: 'g', kind: 'round', x: -0.045, y: -0.026, w: 0.055 },
    { id: 'map', kind: 'screen', x: 0.062, y: -0.093, w: 0.1, h: 0.1 }, { id: 'annun', kind: 'screen', x: 0.128, y: -0.16, w: 0.022, h: 0.11 },
    { id: 'oilL', kind: 'round', x: 0.191, y: -0.071, w: 0.045 }, { id: 'oilR', kind: 'round', x: 0.24, y: -0.071, w: 0.045 }, { id: 'hydA', kind: 'round', x: 0.345, y: -0.03, w: 0.045 }, { id: 'hydB', kind: 'round', x: 0.345, y: -0.078, w: 0.045 },
    { id: 'hydL', kind: 'round', x: 0.195, y: -0.12, w: 0.044 }, { id: 'hydR', kind: 'round', x: 0.24, y: -0.12, w: 0.044 }, { id: 'nozL', kind: 'round', x: 0.29, y: -0.12, w: 0.044 },
    // bottom row: nozzle, cabin altitude; left corner: cabin altitude
    { id: 'nozR', kind: 'round', x: 0.29, y: -0.075, w: 0.044 }, { id: 'cabalt', kind: 'round', x: -0.317, y: -0.134, w: 0.055 }, { id: 'citx', kind: 'round', x: -0.311, y: -0.19, w: 0.045 },
  ],
  // the flight instruments can be swapped for one glass display
  groups: { sixpack: { slots: ['keas', 'adi', 'alt', 'hsi', 'ivsi', 'tdi'], screen: { x: 0.06, y: 0.09, w: 0.3, h: 0.17 } } },
};
export const SR71_SLOTS = { stby: 'steam.ai', clock: 'sr71.clock', g: 'sr71.g', keas: 'sr71.keas', adi: 'sr71.adi', alt: 'sr71.alt', rpmL: 'sr71.rpmL', rpmR: 'sr71.rpmR', fuel: 'sr71.fuel',
  egtL: 'sr71.egtL', egtR: 'sr71.egtR', aoa: 'sr71.aoa', tdi: 'sr71.tdi', hsi: 'sr71.hsi', ivsi: 'sr71.ivsi', nozL: 'sr71.nozL', nozR: 'sr71.nozR', lox: 'sr71.lox', cit: 'sr71.cit',
  map: 'sr71.map', annun: 'sr71.annun', cip: 'sr71.cip', oilL: 'sr71.oilL', oilR: 'sr71.oilR', hydA: 'sr71.hydA', hydB: 'sr71.hydB', hydL: 'sr71.hydL', hydR: 'sr71.hydR',
  spikeL: 'sr71.spikeL', spikeR: 'sr71.spikeR', cabalt: 'sr71.cabalt', citx: 'sr71.clock' };
