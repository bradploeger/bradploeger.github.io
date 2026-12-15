// The 737 MAX 8 flight deck, modeled after photographs: four large landscape displays with the standby
// instrument and gear lever between them, the glareshield with the mode control panel and EFIS panels, the
// pedestal with two CDUs, thrust levers, speedbrake and flap levers and the trim wheels, radios aft, the overhead
// panel, Boeing-gray trim, big windshields with a center post and sliding side windows, the crew seats, and two
// control columns. Captain (left seat) flies. Original panel artwork. Body axes: x right, y up, z aft (metres).
import { rng, switchTexture } from './sr71.js';
import { drawMap } from '../map.js';

const FONT = '"Barlow Semi Condensed", "Arial Narrow", Arial, sans-serif';
const canvasTex = (THREE, w, h, draw) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const pad = (n, d) => String(Math.max(0, Math.round(n))).padStart(d, '0');

// ---- instruments drawn for this deck
const seg = (g, t, x, y, h, color = '#f6f2e0') => { g.fillStyle = '#060606'; const w = t.length * h * 0.62 + 8; g.fillRect(x - w / 2, y - h * 0.65, w, h * 1.3); g.font = `600 ${h}px ui-monospace, Menlo, Consolas, monospace`; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y + 1); };
// mode control panel: course, speed, heading, altitude and vertical speed windows (showing the current values)
const mcp = { id: 'b737.mcp', name: 'Mode control panel', fits: ['screen'], draw(g, w, h, s) {
  g.setTransform(w / 1000, 0, 0, h / 120, 0, 0); g.fillStyle = '#4a4e54'; g.fillRect(0, 0, 1000, 120);
  const n = s.nav || {}, crs = n.crs != null ? n.crs : 0;
  const win = (lab, t, x) => { g.font = `700 13px ${FONT}`; g.fillStyle = '#e8e8e8'; g.textAlign = 'center'; g.fillText(lab, x, 18); seg(g, t, x, 46, 24); };
  win('COURSE', pad(crs, 3), 60); win('IAS/MACH', s.air.mach > 0.6 ? (s.air.mach).toFixed(3).slice(1) : pad(s.air.iasKt, 3), 230); win('HEADING', pad(s.att.hdgMag, 3), 440);
  win('ALTITUDE', pad(Math.round(s.air.altFt / 100) * 100, 5), 640); win('VERT SPEED', (s.air.vsFpm >= 0 ? ' ' : '-') + pad(Math.abs(Math.round(s.air.vsFpm / 50) * 50), 4), 800); win('COURSE', pad(crs, 3), 945);
  const btn = (t, x, y, on) => { g.fillStyle = '#2b2e33'; g.fillRect(x - 30, y - 12, 60, 24); g.fillStyle = on ? '#9cff9c' : '#d8d8d8'; g.font = `700 11px ${FONT}`; g.fillText(t, x, y + 1); if (on) { g.fillStyle = '#5f5'; g.fillRect(x - 10, y - 10, 20, 3); } };
  [['N1', 150], ['SPEED', 300], ['VNAV', 360], ['LVL CHG', 520], ['HDG SEL', 470], ['LNAV', 560], ['VOR LOC', 590], ['APP', 520], ['ALT HLD', 700], ['V/S', 750], ['CMD A', 880], ['CMD B', 880]].forEach(([t, x], i) => btn(t, x, i % 2 ? 100 : 80, false));
  g.font = `700 12px ${FONT}`; g.fillStyle = '#e8e8e8'; g.fillText('A/T ARM', 150, 100); g.fillText('F/D', 30, 100);
} };
// the captain's inboard display: navigation display on the left half, engine display on the right
const ndEng = { id: 'b737.ndeng', name: 'Navigation and engine display', fits: ['screen'], draw(g, w, h, s, ctx) {
  g.setTransform(w / 800, 0, 0, h / 600, 0, 0); g.fillStyle = '#05080c'; g.fillRect(0, 0, 800, 600);
  if (ctx && ctx.ac) { g.save(); g.translate(0, 100); g.scale(400 / 600, 400 / 600); g.beginPath(); g.rect(0, 0, 600, 600); g.clip();
    drawMap(g, 600, ctx.mapRange || 20, { ac: ctx.ac, airspace: ctx.airspace, airports: ctx.airports, radios: ctx.radios, traffic: ctx.traffic, hdgTrue: s.att.hdgTrue }, { frame: false, footer: null }); g.restore(); }
  g.font = `600 20px ${FONT}`; g.fillStyle = '#e8f0f8'; g.textAlign = 'left'; g.fillText(`GS ${Math.round(s.air.gsKt)}  TAS ${Math.round(s.air.tasKt)}`, 12, 30); g.fillStyle = '#ff6ad5'; g.fillText(`HDG ${pad(s.att.hdgMag, 3)} MAG`, 12, 60);
  g.strokeStyle = '#334'; g.beginPath(); g.moveTo(402, 0); g.lineTo(402, 600); g.stroke();
  const dial = (cx, cy, r, v, max, red, lab, txt) => {
    const a0 = Math.PI * 0.75, a1 = a0 + Math.PI * 1.25 * Math.min(1.05, v / max);
    g.fillStyle = 'rgba(120,120,120,0.35)'; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, a0, a1); g.closePath(); g.fill();
    g.strokeStyle = '#eee'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, r, a0, a0 + Math.PI * 1.25); g.stroke();
    const ar = a0 + Math.PI * 1.25 * red / max; g.strokeStyle = '#f33'; g.beginPath(); g.moveTo(cx + Math.cos(ar) * (r - 8), cy + Math.sin(ar) * (r - 8)); g.lineTo(cx + Math.cos(ar) * (r + 8), cy + Math.sin(ar) * (r + 8)); g.stroke();
    g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r); g.stroke();
    g.strokeStyle = '#eee'; g.lineWidth = 2; g.strokeRect(cx + 4, cy - 40, 74, 30); g.font = `600 22px ${FONT}`; g.fillStyle = '#fff'; g.textAlign = 'right'; g.fillText(txt, cx + 74, cy - 24);
    g.font = `600 16px ${FONT}`; g.fillStyle = '#7fd7ff'; g.textAlign = 'center'; g.fillText(lab, cx, cy + r * 0.55);
  };
  s.engines.slice(0, 2).forEach((e, i) => { const cx = 500 + i * 170; dial(cx, 140, 70, e.n1 || 0, 110, e.n1Max || 104, 'N1', (e.n1 || 0).toFixed(1)); dial(cx, 330, 60, e.itt || 0, 1100, e.ittMax || 950, 'EGT', String(Math.round(e.itt || 0))); });
  const ff = s.engines.reduce((a, e) => a + (e.ffPph || 0), 0); g.font = `600 18px ${FONT}`; g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(`FF ${(ff / 2 / 1000).toFixed(2)}  ${(ff / 2 / 1000).toFixed(2)} KGH x1000`, 600, 470);
  g.fillText(`FLAPS ${s.systems.flaps.name}   GEAR ${s.systems.gear ? (s.systems.gear.pos > 0.98 ? 'DOWN' : s.systems.gear.pos < 0.02 ? 'UP' : 'TRANSIT') : ''}`, 600, 520);
  { const ee = s.engines.slice(0, 2), f = s.systems.fuel; g.font = `600 17px ${FONT}`; g.fillStyle = '#e8f0f8'; g.textAlign = 'center';
    g.fillText(`OIL P ${ee.map((e) => Math.round(e.oilPsi || 0)).join('  ')}   OIL T ${ee.map((e) => Math.round(e.oilTempC || 0)).join('  ')}`, 600, 556);
    if (f) g.fillText('FUEL ' + (f.tanks || []).map((t) => `${t.name} ${(t.lb / 2204.6).toFixed(1)}`).join('  ') + '  KG x1000', 600, 586); }
} };
// a control display unit: the FMC progress page over its keypad
const cdu = { id: 'b737.cdu', name: 'Control display unit', fits: ['screen'], draw(g, w, h, s) {
  g.setTransform(w / 300, 0, 0, h / 420, 0, 0); g.fillStyle = '#34373c'; g.fillRect(0, 0, 300, 420);
  g.fillStyle = '#020403'; g.fillRect(30, 18, 240, 160);
  const L = (t, x, y, c = '#e8f6e8', a = 'left', sz = 13) => { g.font = `600 ${sz}px ui-monospace, Menlo, monospace`; g.fillStyle = c; g.textAlign = a; g.fillText(t, x, y); };
  const n = s.nav || {};
  L('PROGRESS', 150, 34, '#fff', 'center'); L('TO', 36, 54, '#9ab'); L(n.distNm != null ? 'DTG ' + n.distNm.toFixed(0) + 'NM' : '-----', 36, 70);
  L('GS', 36, 92, '#9ab'); L(String(Math.round(s.air.gsKt)) + 'KT', 36, 108); L('ALT', 264, 92, '#9ab', 'right'); L(String(Math.round(s.air.altFt)), 264, 108, '#e8f6e8', 'right');
  L('FUEL', 36, 130, '#9ab'); L(s.systems.fuel ? (s.systems.fuel.lb / 1000).toFixed(1) : '--.-', 36, 146); L('<INDEX', 36, 170); L('NAV DATA>', 264, 170, '#e8f6e8', 'right');
  for (let i = 0; i < 6; i++) { g.fillStyle = '#ccc'; g.fillRect(8, 40 + i * 22, 18, 12); g.fillRect(274, 40 + i * 22, 18, 12); }
  const keys = 'INIT RTE CLB CRZ DES MENU LEGS DEP HOLD PROG EXEC N1'.split(' ');
  keys.forEach((k, i) => { const x = 18 + (i % 6) * 46, y = 196 + Math.floor(i / 6) * 26; g.fillStyle = '#1d1f22'; g.fillRect(x, y, 42, 20); L(k, x + 21, y + 14, '#ddd', 'center', 10); });
  for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) { const x = 40 + c * 38, y = 254 + r * 26; g.fillStyle = '#1d1f22'; g.fillRect(x, y, 32, 20); L('ABCDEFGHIJKLMNOPQRSTUVWXYZ123456789.0'[r * 6 + c] || '', x + 16, y + 14, '#ddd', 'center', 11); }
} };
export const B38M_INSTRUMENTS = [mcp, ndEng, cdu];

export function b38mInterior({ THREE, mat, box, rod }) {
  const G = new THREE.Group();
  const GRAY = mat(0x8a8f96), GRAY2 = mat(0x6d7279), DARK = mat(0x3a3d42), BLACK = mat(0x15161a), SEAT = mat(0x6f7378), TAN = mat(0x9a8a72), FLOOR = mat(0x34373c);
  const tex = (t, e = 0.35) => { const m = new THREE.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: e }); m.color.setScalar(0.85); return m; };
  const plate = (w, h, seed, o) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), tex(switchTexture(THREE, w, h, seed, { bg: '#5b6067', color: '#2e3135', ...o })));
  const Z = -16.45;     // the main panel face

  // ---- glareshield: a long gray hood over the panel; the MCP and EFIS panels are slots on its face
  G.add(box(2.2, 0.04, 0.4, GRAY2, 0, 0.655, Z - 0.08));
  G.add(box(2.1, 0.13, 0.06, DARK, 0, 0.59, Z + 0.06));
  // EFIS control panels at each end of the glareshield, a clock and the master caution lights
  for (const sx of [-1, 1]) { const e = plate(0.3, 0.11, sx < 0 ? 7391 : 7392, { dials: 0.6 }); e.position.set(sx * 0.82, 0.59, Z + 0.095); e.rotation.x = -0.25; G.add(e);
    G.add(box(0.05, 0.03, 0.02, mat(0xb8860b), sx * 0.66, 0.62, Z + 0.1)); G.add(box(0.05, 0.03, 0.02, mat(0x8b1a1a), sx * 0.66, 0.58, Z + 0.1)); }
  // ---- windshield: two front panes either side of a center post, short and wide; the side windows (the second
  // one slides) under a deep header; the overhead panel slopes up and back from the header
  const F = GRAY, HY = 1.13, HZ = -16.17;
  G.add(rod([0, 0.68, -16.6], [0, HY, HZ], 0.035, F));
  G.add(box(2.3, 0.1, 0.12, F, 0, HY + 0.04, HZ + 0.02));                         // the header across the top
  for (const sx of [-1, 1]) {
    G.add(rod([sx * 0.98, 0.66, -16.48], [sx * 0.92, HY, HZ + 0.05], 0.05, F));       // corner posts
    G.add(rod([sx * 1.17, 0.56, -15.95], [sx * 1.12, HY - 0.02, -15.8], 0.05, F));    // between the first and sliding side windows
    G.add(rod([sx * 1.24, 0.56, -15.15], [sx * 1.2, HY - 0.02, -15.1], 0.06, F));     // aft edge of the sliding window
    G.add(rod([sx * 0.95, HY, HZ + 0.05], [sx * 1.2, HY - 0.02, -15.1], 0.04, F));    // top of the side windows
    G.add(box(0.06, 0.6, 1.6, GRAY, sx * 1.27, 0.25, -15.6));                        // sidewall below the windows
    G.add(box(0.12, 0.05, 1.4, GRAY2, sx * 1.22, 0.55, -15.6));                      // window sill
    G.add(box(0.08, 0.5, 1.4, GRAY, sx * 1.2, HY + 0.25, -15.5));                    // sidewall above the side windows
    const vis = box(0.5, 0.02, 0.2, mat(0x2a2c30), sx * 0.5, HY + 0.02, HZ + 0.15); vis.rotation.x = 0.2; G.add(vis);   // sun visors, stowed
    G.add(box(0.75, 0.2, 0.9, GRAY2, sx * 0.8, HY + 0.22, -15.65));                 // the ceiling shells either side of the overhead
  }
  // ---- overhead panel: sloping up and back from the header, switch panels on its face
  { const oh = new THREE.Group(); oh.position.set(0, HY + 0.2, -15.7); oh.rotation.x = -0.45; G.add(oh);
    oh.add(box(0.84, 0.06, 1.0, DARK, 0, 0.04, 0)); const p = plate(0.8, 0.96, 738, { dials: 0.15 }); p.rotation.x = Math.PI / 2; p.position.y = 0.006; oh.add(p);
    for (let i = 0; i < 40; i++) { const R = rng(737 + i); const t = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.025, 6), mat(0xd0d0d0)); t.position.set(-0.36 + (i % 10) * 0.08, -0.012, -0.4 + Math.floor(i / 10) * 0.22 + R() * 0.05); oh.add(t); } }
  G.add(box(2.5, 0.05, 1.8, mat(0x9aa0a6), 0, 1.62, -15.2));                         // ceiling
  // ---- panel structure below the displays, knee space
  G.add(box(2.1, 0.26, 0.08, GRAY2, 0, 0.06, Z - 0.02));
  for (const sx of [-1, 1]) { G.add(box(0.5, 0.5, 0.3, DARK, sx * 0.55, -0.2, Z - 0.1)); }
  G.add(box(2.5, 0.05, 2.2, FLOOR, 0, -0.48, -15.6));
  // ---- pedestal: forward slope with the two CDUs (slots), the throttle quadrant, trim wheels, radios aft
  { const ped = new THREE.Group(); G.add(ped);
    const fw = box(0.5, 0.06, 0.55, GRAY2, 0, 0.12, -16.15); fw.rotation.x = 0.5; ped.add(fw);
    ped.add(box(0.5, 0.55, 1.4, GRAY2, 0, -0.2, -15.55));                           // the pedestal body
    const q = box(0.3, 0.06, 0.35, DARK, 0, 0.12, -15.85); ped.add(q);              // throttle quadrant
    for (const sx of [-1, 1]) {                                                      // trim wheels, black with white stripes
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 28), BLACK); tw.rotation.z = Math.PI / 2; tw.position.set(sx * 0.27, 0.0, -15.85); ped.add(tw);
      const st = box(0.045, 0.02, 0.28, mat(0xeeeeee), sx * 0.27, 0.12, -15.85); ped.add(st);
    }
    // speedbrake (left) and flap (right) levers
    ped.add(box(0.015, 0.12, 0.015, mat(0xaaaaaa), -0.12, 0.2, -15.9)); ped.add(box(0.05, 0.03, 0.03, mat(0xe8e8e8), -0.12, 0.27, -15.9));
    ped.add(box(0.015, 0.1, 0.015, mat(0xaaaaaa), 0.12, 0.19, -15.85)); ped.add(box(0.06, 0.035, 0.035, mat(0xe8e8e8), 0.12, 0.25, -15.85));
    // fuel cutoff switches (red-tipped) and the aft radio panels
    for (const sx of [-1, 1]) ped.add(box(0.015, 0.035, 0.015, mat(0xc8231c), sx * 0.04, 0.17, -15.66));
    const rp = plate(0.46, 0.7, 7378, { dials: 0.5 }); rp.rotation.x = -Math.PI / 2; rp.position.set(0, 0.075, -15.2); ped.add(rp);
  }
  // ---- seats: the first officer's empty seat (gray back, tan headrest); the captain's sheepskin behind you
  for (const sx of [-1, 1]) {
    const x = sx * 0.55, sg = new THREE.Group(); sg.position.set(x, 0.0, -15.45); G.add(sg);
    sg.add(box(0.5, 0.12, 0.5, SEAT, 0, 0.12, 0)); sg.add(box(0.5, 0.75, 0.12, SEAT, 0, 0.55, 0.28)); sg.add(box(0.34, 0.2, 0.12, TAN, 0, 1.0, 0.3));
    for (const k of [-1, 1]) sg.add(box(0.06, 0.04, 0.4, DARK, k * 0.28, 0.32, 0.0));   // armrests
  }
  // the captain's tiller on the left sidewall console
  { const t = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 8, 20), BLACK); t.rotation.x = -Math.PI / 2 + 0.3; t.position.set(-1.1, 0.42, -16.1); G.add(t); }
  for (const sx of [-1, 1]) { const sc = plate(0.22, 0.6, sx < 0 ? 7381 : 7382); sc.rotation.x = -Math.PI / 2; sc.position.set(sx * 1.08, 0.36, -15.6); G.add(sc); G.add(box(0.24, 0.3, 0.62, GRAY2, sx * 1.08, 0.2, -15.6)); }
  return G;
}

// The main panel: outboard PFDs, the captain's inboard navigation/engine display and the first officer's ND, the
// standby instrument in the middle, the glareshield's MCP, and the CDUs on the pedestal.
const D = (id, x) => ({ id, kind: 'screen', x, y: 0.03, w: 0.3, h: 0.225 });
export const B38M_PANEL = {
  center: [0, 0.34, -16.45], width: 2.1, height: 0.36, tilt: 0.1, color: 0x6d7279,
  slots: [D('pfd1', -0.78), D('nd1', -0.44), D('nd2', 0.44), D('pfd2', 0.78), { id: 'isfd', kind: 'screen', x: 0, y: 0.09, w: 0.085, h: 0.085 },
    { id: 'clock1', kind: 'round', x: -0.995, y: 0.1, w: 0.075 }, { id: 'clock2', kind: 'round', x: 0.995, y: 0.1, w: 0.075 }],
};
export const B38M_GLARE = { center: [0, 0.59, -16.352], width: 1.04, height: 0.115, tilt: 0.25, color: 0x4a4e54,
  slots: [{ id: 'mcp', kind: 'screen', x: 0, y: 0, w: 1.0, h: 0.1 }] };
export const B38M_CDU = (x) => ({ center: [x, 0.17, -16.1], width: 0.17, height: 0.24, tilt: 0.9, color: 0x34373c,
  slots: [{ id: 'cdu' + (x < 0 ? 1 : 2), kind: 'screen', x: 0, y: 0, w: 0.15, h: 0.21 }] });
export const B38M_SLOTS = { pfd1: 'glass.pfd', nd1: 'b737.ndeng', nd2: 'glass.mfd', pfd2: 'glass.pfd', isfd: 'glass.pfd', mcp: 'b737.mcp', cdu1: 'b737.cdu', cdu2: 'b737.cdu', clock1: 'sr71.clock', clock2: 'sr71.clock' };
