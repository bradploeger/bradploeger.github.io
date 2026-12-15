// The Citation CJ4 flight deck, modeled after photographs: three large landscape displays (PFD, MFD, PFD) under
// a dark glareshield that sweeps down at its ends, the flight guidance panel on the glareshield, two round
// standby instruments outboard of the captain's PFD, two FMS control display units under the MFD, the pedestal with
// white-gripped thrust levers and red engine run switches, ram's-horn yokes on floor columns, cream sidewalls and
// trim, big side windows, a center windshield post carrying the whiskey compass, and fleece-covered seats.
// Captain (left seat) flies. Original panel artwork. Body axes: x right, y up, z aft (metres).
import { rng, switchTexture } from './sr71.js';

const FONT = '"Barlow Semi Condensed", "Arial Narrow", Arial, sans-serif';
const pad = (n, d) => String(Math.max(0, Math.round(n))).padStart(d, '0');

// ---- instruments drawn for this deck
// flight guidance panel: heading, course, speed and altitude knobs with their mode buttons
const fgp = { id: 'cj4.fgp', name: 'Flight guidance panel', fits: ['screen'], draw(g, w, h, s) {
  g.setTransform(w / 1000, 0, 0, h / 150, 0, 0); g.fillStyle = '#2b2e33'; g.fillRect(0, 0, 1000, 150);
  g.fillStyle = '#1a1c1f'; g.fillRect(6, 6, 988, 138);
  const n = s.nav || {};
  const win = (t, x) => { g.fillStyle = '#050505'; g.fillRect(x - 46, 14, 92, 30); g.font = `600 24px ui-monospace, Menlo, Consolas, monospace`; g.fillStyle = '#ffb347'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, 30); };
  win(pad(n.crs != null ? n.crs : 0, 3), 90); win(pad(s.att.hdgMag, 3), 300); win(s.air.mach > 0.55 ? 'M' + s.air.mach.toFixed(2).slice(1) : pad(s.air.iasKt, 3), 520); win(pad(Math.round(s.air.altFt / 100) * 100, 5), 760); win((s.air.vsFpm >= 0 ? '+' : '-') + pad(Math.abs(Math.round(s.air.vsFpm / 100) * 100), 4), 910);
  const btn = (t, x, y) => { g.fillStyle = '#3c4046'; g.fillRect(x - 28, y - 13, 56, 26); g.fillStyle = '#e8e8e8'; g.font = `700 13px ${FONT}`; g.textAlign = 'center'; g.fillText(t, x, y + 1); };
  [['CRS', 90], ['HDG', 230], ['NAV', 300], ['APR', 370], ['FLC', 470], ['SPD', 570], ['ALT', 690], ['VNAV', 760], ['VS', 830], ['AP', 940]].forEach(([t, x]) => btn(t, x, 70));
  [['BC', 230], ['B/A', 370], ['C/O', 520], ['YD', 900], ['XFR', 960]].forEach(([t, x]) => btn(t, x, 112));
  for (const x of [160, 600, 830]) { g.fillStyle = '#0c0c0c'; g.beginPath(); g.arc(x, 115, 20, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#555'; g.lineWidth = 3; g.stroke(); }
} };
// FMS control display unit: a progress page over a full keyboard
const cdu = { id: 'cj4.cdu', name: 'FMS control display unit', fits: ['screen'], draw(g, w, h, s) {
  g.setTransform(w / 300, 0, 0, h / 330, 0, 0); g.fillStyle = '#2a2d31'; g.fillRect(0, 0, 300, 330);
  g.fillStyle = '#030605'; g.fillRect(26, 12, 248, 130);
  const L = (t, x, y, c = '#7dff8a', a = 'left', sz = 13) => { g.font = `600 ${sz}px ui-monospace, Menlo, monospace`; g.fillStyle = c; g.textAlign = a; g.textBaseline = 'alphabetic'; g.fillText(t, x, y); };
  const n = s.nav || {};
  L('PROGRESS  1/2', 150, 28, '#e8e8e8', 'center'); L('TO', 32, 46, '#5fd3ff'); L(n.distNm != null ? n.distNm.toFixed(1) + ' NM' : '----', 32, 62);
  L('GS', 32, 82, '#5fd3ff'); L(Math.round(s.air.gsKt) + ' KT', 32, 98); L('ALT', 268, 82, '#5fd3ff', 'right'); L(String(Math.round(s.air.altFt)), 268, 98, '#7dff8a', 'right');
  L('FUEL', 32, 118, '#5fd3ff'); L(s.systems.fuel ? Math.round(s.systems.fuel.lb) + ' LB' : '---- LB', 32, 134); L('NAV>', 268, 134, '#e8e8e8', 'right');
  for (let i = 0; i < 5; i++) { g.fillStyle = '#bbb'; g.fillRect(6, 30 + i * 22, 14, 10); g.fillRect(280, 30 + i * 22, 14, 10); }
  'IDX FPL PERF DIR LEGS DEP MFD TUN PREV NEXT EXEC MSG'.split(' ').forEach((k, i) => { const x = 10 + (i % 6) * 48, y = 152 + Math.floor(i / 6) * 22; g.fillStyle = '#16181a'; g.fillRect(x, y, 44, 18); L(k, x + 22, y + 13, '#ddd', 'center', 10); });
  for (let r = 0; r < 5; r++) for (let c = 0; c < 8; c++) { const x = 12 + c * 35, y = 200 + r * 25; g.fillStyle = '#16181a'; g.fillRect(x, y, 31, 20); L('ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890./-+'[r * 8 + c] || '', x + 15, y + 14, '#ddd', 'center', 11); }
} };
export const CJ4_INSTRUMENTS = [fgp, cdu];

// a fleece seat cover: cream with soft curly noise
function fleece(THREE) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'), R = rng(44);
  g.fillStyle = '#d8cdb5'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) { const v = 190 + R() * 50; g.fillStyle = `rgba(${v},${v - 10},${v - 30},0.5)`; g.beginPath(); g.arc(R() * 128, R() * 128, 1 + R() * 2.5, 0, Math.PI * 2); g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); return t;
}

const Z = -6.22;      // the main panel face
export function cj4Interior({ THREE, mat, box, rod }) {
  const G = new THREE.Group();
  const CREAM = mat(0xcfc6b2), CREAM2 = mat(0xbdb49f), DARK = mat(0x2e3135), GLARE = mat(0x1c1d20), BLACK = mat(0x131416), FLOOR = mat(0x2a2b2e), METAL = mat(0xa9adb2);
  const tex = (t, e = 0.35) => { const m = new THREE.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: e }); m.color.setScalar(0.85); return m; };
  const plate = (w, h, seed, o) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), tex(switchTexture(THREE, w, h, seed, { bg: '#33363b', color: '#24262a', ...o })));

  // ---- glareshield: a dark hood over the panel, its aft lip curving down at the ends to the sidewalls
  G.add(box(1.5, 0.03, 0.36, GLARE, 0, 0.335, Z - 0.1));
  { const lip = new THREE.CatmullRomCurve3([[-0.8, 0.12], [-0.77, 0.27], [-0.62, 0.335], [0, 0.345], [0.62, 0.335], [0.77, 0.27], [0.8, 0.12]].map(([x, y]) => new THREE.Vector3(x, y, Z + 0.075)));
    G.add(new THREE.Mesh(new THREE.TubeGeometry(lip, 48, 0.028, 10), GLARE));
    for (const sx of [-1, 1]) G.add(box(0.05, 0.16, 0.3, GLARE, sx * 0.77, 0.2, Z - 0.08));
    G.add(box(0.48, 0.06, 0.12, GLARE, 0, 0.365, Z + 0.0)); }   // the raised housing of the flight guidance panel
  // the display control panels on the panel's top edge, either side of the flight guidance panel
  for (const sx of [-1, 1]) { const p = plate(0.11, 0.035, sx < 0 ? 4101 : 4102, { dials: 0.5 }); p.position.set(sx * 0.32, 0.3, Z + 0.012); G.add(p); }

  // ---- windshield: two big panes either side of a center post that carries the compass; corner posts; large
  // side windows; cream trim around them; the headliner
  const HY = 0.97, HZ = -5.97;
  G.add(rod([0, 0.36, Z - 0.3], [0, HY, HZ], 0.022, METAL));
  G.add(box(0.06, 0.07, 0.05, BLACK, 0, 0.85, -6.07));                                // whiskey compass
  G.add(box(0.04, 0.012, 0.01, mat(0xf2f2f2), 0, 0.855, -6.04));
  G.add(box(1.5, 0.09, 0.14, CREAM, 0, HY + 0.03, HZ + 0.02));                         // header
  G.add(box(1.7, 0.04, 1.6, CREAM2, 0, 1.06, -5.2));                                   // headliner
  for (const sx of [-1, 1]) {
    G.add(rod([sx * 0.79, 0.3, Z - 0.2], [sx * 0.7, HY, HZ + 0.03], 0.05, CREAM));    // corner posts
    G.add(rod([sx * 0.86, 0.28, -4.95], [sx * 0.76, HY, -4.92], 0.06, CREAM));          // aft edge of the side window
    G.add(rod([sx * 0.71, HY, HZ + 0.03], [sx * 0.76, HY, -4.92], 0.04, CREAM));        // window top rail
    G.add(box(0.14, 0.12, 1.1, CREAM, sx * 0.79, HY + 0.07, -5.45));                    // upper sidewall over the window
    G.add(box(0.06, 0.8, 1.5, CREAM, sx * 0.88, -0.14, -5.55));                         // sidewall below the window
    G.add(box(0.14, 0.04, 1.4, CREAM2, sx * 0.83, 0.26, -5.55));                        // sill
    // side console (tray and oxygen mask stowage) and the dark kick panel under the glareshield end
    G.add(box(0.16, 0.36, 0.9, DARK, sx * 0.76, -0.2, -5.7));
    const sp = plate(0.15, 0.6, sx < 0 ? 4111 : 4112, { dials: 0.3 }); sp.rotation.x = -Math.PI / 2; sp.position.set(sx * 0.76, -0.015, -5.75); G.add(sp);
    G.add(box(0.06, 0.05, 0.05, BLACK, sx * 0.74, 0.03, -5.4));                        // mask stowage cup
  }
  // ---- panel structure under the displays and the knee wells; floor
  G.add(box(1.5, 0.3, 0.12, DARK, 0, -0.18, Z - 0.05));
  G.add(box(1.7, 0.04, 2.0, FLOOR, 0, -0.52, -5.4));
  // ---- pedestal: the CDUs are in the panel above it; aft come the throttle quadrant (white grips), red engine
  // run switches, the flap lever, trim and radio panels
  { const ped = new THREE.Group(); G.add(ped);
    const fw = box(0.34, 0.04, 0.32, DARK, 0, -0.15, -6.0); fw.rotation.x = 0.55; ped.add(fw);
    ped.add(box(0.34, 0.42, 0.95, DARK, 0, -0.33, -5.53));
    const top = plate(0.32, 0.9, 4121, { dials: 0.45 }); top.rotation.x = -Math.PI / 2; top.position.set(0, -0.118, -5.53); ped.add(top);
    ped.add(box(0.14, 0.03, 0.26, mat(0x3b3f45), 0, -0.1, -5.74));                    // throttle quadrant gate
    for (const sx of [-1, 1]) {
      ped.add(box(0.022, 0.03, 0.022, mat(0xc8231c), sx * 0.03, -0.095, -5.5));        // engine run switches
      ped.add(box(0.03, 0.08, 0.02, METAL, sx * 0.11, -0.08, -5.78));                  // speedbrake (left) and flap (right) levers
    }
    ped.add(box(0.05, 0.03, 0.04, mat(0xe8e8e8), 0.11, -0.03, -5.78)); ped.add(box(0.04, 0.025, 0.03, BLACK, -0.11, -0.035, -5.78));
  }
  // ---- seats: fleece-covered cream, black frames; the captain's behind you, the first officer's beside
  const FL = new THREE.MeshLambertMaterial({ map: fleece(THREE), emissive: 0x3a352c });
  for (const sx of [-1, 1]) {
    const sg = new THREE.Group(); sg.position.set(sx * 0.42, 0, -5.15); G.add(sg);
    sg.add(box(0.48, 0.16, 0.48, FL, 0, -0.18, 0)); sg.add(box(0.5, 0.7, 0.14, FL, 0, 0.25, 0.27)); sg.add(box(0.3, 0.18, 0.12, FL, 0, 0.7, 0.3));
    sg.add(box(0.44, 0.1, 0.44, BLACK, 0, -0.31, 0));
    for (const k of [-1, 1]) sg.add(box(0.06, 0.05, 0.36, BLACK, k * 0.28, 0.0, 0.05));   // armrests
  }
  return G;
}

// The main panel: three 10-inch-class displays, the standby instruments outboard of the captain's PFD and the clock
// outboard of the first officer's, the two CDUs in a lower center bay. The flight guidance panel is on the glareshield.
const D = (id, x) => ({ id, kind: 'screen', x, y: 0.035, w: 0.3, h: 0.225 });
export const CJ4_PANEL = {
  center: [0, 0.15, Z], width: 1.5, height: 0.3, tilt: 0.08, color: 0x34373c,
  boards: [[0, 0, 1.5, 0.3], [0, -0.22, 0.34, 0.17]],
  faces: [{ x: 0, y: -0.115, w: 1.44, h: 0.05, draw(g, W, H) {
    // the switch and knob row under the displays: original legends
    g.fillStyle = '#34373c'; g.fillRect(0, 0, W, H); const k = W / 1.44, X = (x) => (x + 0.72) * k;
    g.font = `600 ${Math.round(H * 0.18)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const btn = (x, t) => { g.fillStyle = '#1f2125'; g.fillRect(X(x) - 0.012 * k, H * 0.42, 0.024 * k, H * 0.4); g.fillStyle = '#e4e4e4'; g.fillText(t, X(x), H * 0.22); };
    [[-0.56, 'REV'], [-0.52, 'PFD'], [-0.48, 'MFD'], [-0.29, 'BARO'], [-0.25, 'MIN'], [0.25, 'MIN'], [0.29, 'BARO'], [0.48, 'MFD'], [0.52, 'PFD'], [0.56, 'REV']].forEach(([x, t]) => btn(x, t));
  } }],
  knobs: [{ x: -0.4, y: -0.11, r: 0.011 }, { x: -0.36, y: -0.11, r: 0.011 }, { x: 0.36, y: -0.11, r: 0.011 }, { x: 0.4, y: -0.11, r: 0.011 }],
  toggles: [{ x: -0.68, y: -0.1 }, { x: -0.65, y: -0.1, up: false }, { x: 0.65, y: -0.1 }, { x: 0.68, y: -0.1 }],
  slots: [D('pfd1', -0.42), D('mfd', 0), D('pfd2', 0.42),
    { id: 'stby1', kind: 'round', x: -0.65, y: 0.09, w: 0.07 }, { id: 'stby2', kind: 'round', x: -0.65, y: 0.0, w: 0.07 },
    { id: 'clock', kind: 'round', x: 0.65, y: 0.02, w: 0.06 },
    { id: 'cdu1', kind: 'screen', x: -0.082, y: -0.22, w: 0.15, h: 0.165 }, { id: 'cdu2', kind: 'screen', x: 0.082, y: -0.22, w: 0.15, h: 0.165 }],
};
export const CJ4_GLARE = { center: [0, 0.39, Z + 0.035], width: 0.46, height: 0.075, tilt: 0.35, color: 0x2b2e33,
  slots: [{ id: 'fgp', kind: 'screen', x: 0, y: 0, w: 0.44, h: 0.066 }] };
export const CJ4_SLOTS = { pfd1: 'glass.pfd', mfd: 'glass.mfd', pfd2: 'glass.pfd', stby1: 'steam.asi', stby2: 'steam.ai', clock: 'sr71.clock', cdu1: 'cj4.cdu', cdu2: 'cj4.cdu', fgp: 'cj4.fgp' };
