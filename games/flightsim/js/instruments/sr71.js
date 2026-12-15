// SR-71 instruments, laid out after the real front cockpit: a triple display (KEAS, altitude, Mach counters), a
// flight director ADI, an HSI, an IVSI, J58 engine gauges (RPM, EGT counters, nozzle, oil), the fuel totalizer,
// hydraulics, inlet temperature and an annunciator strip. Original drawings in the style of 1960s USAF instruments;
// every pointer reads the sim state, and systems the sim does not model (hydraulics, oil, LOX) follow the engines.
import { face, txt, tick, arc, needle, glass, FONT } from './steam.js';
import { drawMap } from '../map.js';

const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const eng = (s, i) => s.engines[i] || s.engines[0] || { n: 0, n1: 0, itt: 15 };
const running = (s) => s.engines.some((e) => (e.n1 || 0) > 20);

// a rectangular face drawn in a box `W` units wide, centered, with a dark bezel
export function rect(g, w, h, W = 200) {
  const k = w / W; g.setTransform(k, 0, 0, k, 0, 0); const H = h / k;
  g.clearRect(0, 0, W, H); g.fillStyle = '#151618'; g.fillRect(0, 0, W, H); g.fillStyle = '#060607'; g.fillRect(4, 4, W - 8, H - 8);
  return H;
}
// a drum counter: white digits on black wheels, the last one rolling
export function counter(g, x, y, digits, value, cw = 14, ch = 22, { dot = -1, color = '#f2f2ee' } = {}) {
  const v = Math.max(0, value), str = String(Math.floor(v)).padStart(digits, '0').slice(-digits), frac = v - Math.floor(v);
  g.fillStyle = '#000'; g.fillRect(x - 2, y - ch / 2 - 2, digits * cw + 4, ch + 4);
  for (let i = 0; i < digits; i++) {
    const cx = x + i * cw + cw / 2;
    g.fillStyle = '#101113'; g.fillRect(x + i * cw + 1, y - ch / 2, cw - 2, ch);
    g.save(); g.beginPath(); g.rect(x + i * cw + 1, y - ch / 2, cw - 2, ch); g.clip();
    const d = +str[i], roll = i === digits - 1 ? frac : 0;
    g.font = `600 ${ch * 0.8}px ${FONT}`; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(d), cx, y - roll * ch); g.fillText(String((d + 1) % 10), cx, y + ch - roll * ch);
    g.restore();
    if (i === dot) { g.fillStyle = color; g.beginPath(); g.arc(x + (i + 1) * cw, y + ch / 2 - 3, 1.6, 0, Math.PI * 2); g.fill(); }
  }
}
const label = (g, t, x, y, size = 9, color = '#c9c9c2', align = 'center') => txt(g, t, x, y, size, color, align, 600);

// ---- triple display indicator: KEAS, altitude and Mach on counters, the quickest read in the cockpit
const tdi = { id: 'sr71.tdi', name: 'Triple display indicator', fits: ['screen'], draw(g, w, h, s) {
  const H = rect(g, w, h, 100);
  const rows = [['EAS-KNOTS', 3, s.air.iasKt, -1], ['ALTITUDE-FT', 5, s.air.altFt, -1], ['MACH', 3, (s.air.mach || 0) * 100, 0]];
  rows.forEach(([lab, n, v, dot], i) => {
    const y = H * (0.2 + i * 0.3);
    label(g, lab, 50, y - 15, 8);
    counter(g, 50 - n * 7.5, y + 3, n, v, 15, 20, { dot });
  });
} };

// ---- airspeed: KEAS to 600 with the 450 KEAS limit, Mach in a window
const keas = { id: 'sr71.keas', name: 'Airspeed (KEAS) and Mach', fits: ['round'], draw(g, size, s) {
  face(g, size);
  const L = s.systems.limits || {}, A = (v) => (clamp(v, 0, 600) / 600) * 320 * D2R + 20 * D2R;
  arc(g, A(L.vs1 || 155), A(L.vne || 450), 80, 5, '#2fb24c'); tick(g, A(L.vne || 450), 70, 88, 4, '#e23b2e');
  for (let v = 0; v <= 600; v += 10) tick(g, A(v), v % 50 ? 82 : 74, 88, v % 50 ? 1.2 : 2.5);
  for (let v = 100; v <= 600; v += 100) { const a = A(v); txt(g, String(v), Math.sin(a) * 58, -Math.cos(a) * 58, 14); }
  label(g, 'KEAS', 0, -30, 11); g.fillStyle = '#000'; g.fillRect(-24, 22, 48, 18); txt(g, 'M ' + (s.air.mach || 0).toFixed(2), 0, 31, 12, '#f2f2ee');
  needle(g, A(s.air.iasKt), 84); glass(g);
} };

// ---- angle of attack, degrees
const aoa = { id: 'sr71.aoa', name: 'Angle of attack', fits: ['round', 'round-small'], draw(g, size, s) {
  face(g, size);
  const a = clamp((s.air.alpha || 0) * R2D, -5, 25), A = (v) => -135 * D2R + ((v + 5) / 30) * 270 * D2R;
  arc(g, A(14), A(25), 80, 6, '#e23b2e'); arc(g, A(8), A(14), 80, 6, '#e3c21b');
  for (let v = -5; v <= 25; v += 1) tick(g, A(v), v % 5 ? 82 : 74, 88, v % 5 ? 1.2 : 2.5);
  for (let v = 0; v <= 25; v += 5) { const r = A(v); txt(g, String(v), Math.sin(r) * 60, -Math.cos(r) * 60, 15); }
  label(g, 'ANGLE OF', 0, 28, 10); label(g, 'ATTACK', 0, 40, 10);
  needle(g, A(a), 82); glass(g);
} };

// ---- accelerometer, g
const accel = { id: 'sr71.g', name: 'Accelerometer', fits: ['round', 'round-small'], draw(g, size, s) {
  face(g, size);
  const A = (v) => -135 * D2R + ((clamp(v, -2, 4) + 2) / 6) * 270 * D2R;
  tick(g, A(3.5), 70, 88, 4, '#e23b2e'); tick(g, A(-1), 70, 88, 4, '#e23b2e');
  for (let v = -2; v <= 4.001; v += 0.5) tick(g, A(v), v % 1 ? 82 : 74, 88, v % 1 ? 1.2 : 2.5);
  for (let v = -2; v <= 4; v += 1) { const r = A(v); txt(g, String(v), Math.sin(r) * 60, -Math.cos(r) * 60, 15); }
  label(g, 'G UNITS', 0, 34, 10);
  needle(g, A(s.air.g || 1), 82); glass(g);
} };

// ---- flight director attitude indicator: a white-over-black ball, pitch ladder, bank scale, ILS-style pointers
const adi = { id: 'sr71.adi', name: 'Attitude director indicator', fits: ['round'], draw(g, size, s) {
  face(g, size);
  g.save(); g.beginPath(); g.arc(0, 0, 80, 0, Math.PI * 2); g.clip();
  g.rotate(-s.att.bank); const pp = 2.0, py = s.att.pitch * R2D * pp;
  g.fillStyle = '#d9d6cc'; g.fillRect(-200, -400 + py, 400, 400); g.fillStyle = '#17181a'; g.fillRect(-200, py, 400, 400);
  g.strokeStyle = '#ff8a1f'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-200, py); g.lineTo(200, py); g.stroke();
  for (let p = -90; p <= 90; p += 5) {
    if (!p) continue; const y = py - p * pp; if (Math.abs(y) > 90) continue;
    const big = p % 10 === 0, wd = big ? 26 : 12, col = p > 0 ? '#202124' : '#e8e6df';
    g.strokeStyle = col; g.lineWidth = big ? 2 : 1.2; g.beginPath(); g.moveTo(-wd, y); g.lineTo(wd, y); g.stroke();
    if (big) { txt(g, String(Math.abs(p)), -wd - 10, y, 10, col); txt(g, String(Math.abs(p)), wd + 10, y, 10, col); }
  }
  g.restore();
  // bank scale and pointer
  for (const b of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) tick(g, b * D2R, 82, b % 30 ? 88 : 92, 2.5);
  g.save(); g.rotate(-s.att.bank); g.fillStyle = '#ff8a1f'; g.beginPath(); g.moveTo(0, -80); g.lineTo(-6, -70); g.lineTo(6, -70); g.fill(); g.restore();
  // the fixed airplane symbol
  g.strokeStyle = '#ffb21f'; g.lineWidth = 5; g.beginPath(); g.moveTo(-50, 0); g.lineTo(-18, 0); g.moveTo(50, 0); g.lineTo(18, 0); g.stroke();
  g.fillStyle = '#ffb21f'; g.beginPath(); g.arc(0, 0, 4, 0, Math.PI * 2); g.fill();
  // glide slope pointer on the right, course pointer along the bottom, slip ball
  const n = s.nav;
  g.fillStyle = '#000'; g.fillRect(82, -40, 10, 80); g.fillRect(-40, 82, 80, 10);
  for (const k of [-2, -1, 1, 2]) { g.fillStyle = '#ddd'; g.fillRect(84, k * 16 - 1, 6, 2); g.fillRect(k * 16 - 1, 84, 2, 6); }
  if (n && n.gsNeedle != null) { g.fillStyle = '#e8e8e8'; const y = -clamp(n.gsNeedle, -1, 1) * 32; g.beginPath(); g.moveTo(82, y); g.lineTo(92, y - 6); g.lineTo(92, y + 6); g.fill(); }
  else { g.fillStyle = '#c8262a'; g.fillRect(82, -40, 10, 14); }
  if (n && n.needle != null) { g.fillStyle = '#e8e8e8'; const x = clamp(n.needle, -1, 1) * 32; g.beginPath(); g.moveTo(x, 82); g.lineTo(x - 6, 92); g.lineTo(x + 6, 92); g.fill(); }
  g.fillStyle = '#000'; g.fillRect(-26, 62, 52, 12); g.fillStyle = '#ddd'; g.fillRect(-8, 62, 1.5, 12); g.fillRect(6.5, 62, 1.5, 12);
  g.fillStyle = '#f2f2ee'; g.beginPath(); g.arc(clamp(-(s.air.slip || 0) * 120, -20, 20), 68, 5, 0, Math.PI * 2); g.fill();
  // rate-of-turn pointer over the slip ball (doghouses at standard rate)
  for (const k of [-1, 1]) { g.fillStyle = '#ddd'; g.fillRect(k * 14 - 3, 52, 6, 4); }
  g.fillStyle = '#f2f2ee'; g.beginPath(); const tx = clamp((s.att.turnRate || 0) / 3 * 14, -24, 24); g.moveTo(tx, 58); g.lineTo(tx - 4, 51); g.lineTo(tx + 4, 51); g.fill();
  label(g, 'CMD', -70, -76, 9); glass(g);
} };

// ---- altimeter: one hand for hundreds, a five-drum counter, the setting in a window
const altm = { id: 'sr71.alt', name: 'Altimeter', fits: ['round'], draw(g, size, s) {
  face(g, size);
  for (let i = 0; i < 50; i++) tick(g, i / 50 * Math.PI * 2, i % 5 ? 82 : 72, 88, i % 5 ? 1.2 : 3);
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; txt(g, String(i), Math.sin(a) * 60, -Math.cos(a) * 60, 20); }
  counter(g, -36, -24, 5, Math.max(0, s.air.altFt), 14, 20);
  label(g, 'ALT', 38, 8, 10); label(g, 'FEET', 38, 19, 8);
  g.fillStyle = '#000'; g.fillRect(-30, 30, 50, 16); txt(g, s.air.baroInHg.toFixed(2), -5, 38, 11, '#f2f2ee');
  needle(g, ((s.air.altFt % 1000) / 1000) * Math.PI * 2, 84, 5); glass(g);
} };

// ---- horizontal situation indicator: compass card, course arrow and deviation bar, distance counter
const hsi = { id: 'sr71.hsi', name: 'Horizontal situation indicator', fits: ['round'], draw(g, size, s) {
  face(g, size);
  const n = s.nav || {}, crs = n.crs != null ? n.crs : (s.radios.navr[0] ? s.radios.navr[0].obs : 0), hdg = s.att.hdgMag;
  g.save(); g.rotate(-hdg * D2R);
  for (let i = 0; i < 72; i++) tick(g, i * 5 * D2R, i % 2 ? 80 : 72, 88, i % 2 ? 1.2 : 2);
  for (let i = 0; i < 12; i++) { const lab = ({ 0: 'N', 3: 'E', 6: 'S', 9: 'W' })[i] || String(i * 3); g.save(); g.rotate(i * 30 * D2R); txt(g, lab, 0, -62, 15); g.restore(); }
  // course arrow and deviation bar, in the card's frame turned to the course
  g.rotate(crs * D2R);
  g.fillStyle = '#e8c21b'; g.fillRect(-2, -56, 4, 22); g.beginPath(); g.moveTo(0, -70); g.lineTo(-8, -54); g.lineTo(8, -54); g.fill(); g.fillRect(-2, 34, 4, 22);
  for (const k of [-2, -1, 1, 2]) { g.fillStyle = '#ddd'; g.beginPath(); g.arc(k * 16, 0, 2.5, 0, Math.PI * 2); g.fill(); }
  if (n.needle != null) { g.fillStyle = '#e8c21b'; g.fillRect(clamp(n.needle, -1, 1) * 32 - 2, -32, 4, 64); }
  if (n.toFrom) { g.fillStyle = '#fff'; g.beginPath(); n.toFrom === 'FR' ? (g.moveTo(0, 26), g.lineTo(-6, 18), g.lineTo(6, 18)) : (g.moveTo(0, -26), g.lineTo(-6, -18), g.lineTo(6, -18)); g.fill(); }
  g.restore();
  g.fillStyle = '#ffb21f'; g.fillRect(-1.5, -16, 3, 28); g.fillRect(-14, -4, 28, 3); g.fillRect(-6, 10, 12, 3);
  g.strokeStyle = '#ffb21f'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -90); g.lineTo(0, -80); g.stroke();
  label(g, 'MILES', -70, -80, 8); counter(g, -86, -66, 3, n.distNm != null ? n.distNm : 0, 9, 13);
  label(g, 'COURSE', 72, -80, 8); counter(g, 59, -66, 3, ((Math.round(crs) % 360) + 360) % 360, 9, 13);
  if (n.needle == null) { g.fillStyle = '#c8262a'; g.fillRect(36, 22, 26, 12); txt(g, 'NAV', 49, 28, 9, '#fff'); }
  glass(g);
} };

// ---- instantaneous vertical speed: thousands of feet a minute, spread out near zero
const ivsi = { id: 'sr71.ivsi', name: 'Instantaneous vertical speed', fits: ['round'], draw(g, size, s) {
  face(g, size);
  const f = (v) => Math.sign(v) * Math.min(1, Math.sqrt(Math.abs(v) / 6000)), A = (v) => -90 * D2R + f(v) * 165 * D2R;
  for (const v of [0, 250, 500, 750, 1000, 1500, 2000, 3000, 4000, 5000, 6000]) for (const sg of [1, -1]) tick(g, A(sg * v), v % 1000 ? 82 : 72, 88, v % 1000 ? 1.2 : 2.5);
  for (const v of [0.5, 1, 2, 4, 6]) for (const sg of [1, -1]) { const a = A(sg * v * 1000); txt(g, String(v), Math.sin(a) * 58, -Math.cos(a) * 58, 14); }
  txt(g, '0', -58, 0, 14); label(g, 'IVSI', 20, -14, 15, '#f2f2ee'); label(g, 'VERTICAL', 24, 16, 9); label(g, 'SPEED', 24, 27, 9); label(g, 'X1000 FT/MIN', 22, 40, 7);
  label(g, 'UP', -30, -38, 9); label(g, 'DN', -30, 38, 9);
  needle(g, A(s.air.vsFpm), 84); glass(g);
} };

// ---- J58 tachometer, RPM x100 (7,300 at full power)
const rpm = (i) => ({ id: 'sr71.rpm' + 'LR'[i], name: (i ? 'Right' : 'Left') + ' engine RPM', fits: ['round', 'round-small'], draw(g, size, s) {
  face(g, size);
  const e = eng(s, i), r = (e.n1 || 0) / 100 * 73, A = (v) => -135 * D2R + (clamp(v, 0, 80) / 80) * 270 * D2R;
  arc(g, A(70), A(74), 80, 6, '#2fb24c'); tick(g, A(74.5), 70, 88, 4, '#e23b2e');
  for (let v = 0; v <= 80; v += 2) tick(g, A(v), v % 10 ? 82 : 74, 88, v % 10 ? 1.2 : 2.5);
  for (let v = 0; v <= 80; v += 10) { const a = A(v); txt(g, String(v), Math.sin(a) * 60, -Math.cos(a) * 60, 14); }
  label(g, 'RPM', 0, 26, 11); label(g, 'X100', 0, 38, 8); label(g, i ? 'R' : 'L', 0, -28, 14, '#f2f2ee');
  needle(g, A(r), 84); glass(g);
} });

// ---- exhaust gas temperature counters, one per engine
const egt = (i) => ({ id: 'sr71.egt' + 'LR'[i], name: (i ? 'Right' : 'Left') + ' EGT counter', fits: ['screen'], draw(g, w, h, s) {
  const H = rect(g, w, h, 100), e = eng(s, i), t = e.itt || 15, hot = t > (e.ittMax || 870);
  counter(g, 50 - 3 * 13, H * 0.42, 3, Math.max(0, t), 26, 34, { color: hot ? '#ff5b4f' : '#f2f2ee' });
  label(g, 'EGT °C', 50, H * 0.85, 12);
} });

// ---- small engine and system gauges, one recipe
export function small({ id, name, lab, sub = '', min = 0, max = 100, step = 10, every = 2, red, green, value }) {
  return { id, name, fits: ['round', 'round-small'], draw(g, size, s) {
    face(g, size);
    const A = (v) => -135 * D2R + ((clamp(v, min, max) - min) / (max - min)) * 270 * D2R;
    if (green) arc(g, A(green[0]), A(green[1]), 80, 7, '#2fb24c');
    if (red != null) tick(g, A(red), 68, 88, 4, '#e23b2e');
    for (let v = min, k = 0; v <= max + 1e-9; v += step / 2, k++) tick(g, A(v), k % 2 ? 82 : 72, 88, k % 2 ? 1.5 : 3);
    for (let v = min, k = 0; v <= max + 1e-9; v += step, k++) if (k % every === 0) { const a = A(v); txt(g, String(+v.toFixed(1)), Math.sin(a) * 58, -Math.cos(a) * 58, 17); }
    label(g, lab, 0, 30, 12); if (sub) label(g, sub, 0, 44, 9);
    needle(g, A(value(s)), 84, 5); glass(g);
  } };
}
const ab = (s) => clamp((s.controls.throttle - 0.8) / 0.2, 0, 1);
const SMALL = [
  ...[0, 1].map((i) => small({ id: 'sr71.noz' + 'LR'[i], name: 'Nozzle position', lab: 'NOZ POS', sub: 'L R'.split(' ')[i], max: 100, step: 25, every: 1, value: (s) => (eng(s, i).n1 > 20 ? 15 + 85 * ab(s) : 0) })),
  ...[0, 1].map((i) => small({ id: 'sr71.oil' + 'LR'[i], name: 'Oil pressure', lab: 'OIL', sub: 'PSI ' + 'LR'[i], max: 100, step: 20, every: 1, green: [35, 55], red: 70, value: (s) => clamp((eng(s, i).n1 || 0) * 0.55 - 4, 0, 60) })),
  ...['A', 'B', 'L', 'R'].map((k, i) => small({ id: 'sr71.hyd' + k, name: 'Hydraulic pressure ' + k, lab: 'HYD PRESS', sub: k + ' SYS', max: 4, step: 1, every: 1, green: [2.8, 3.4], red: 3.6, value: (s) => (eng(s, i % 2).n1 > 25 ? 3.1 + 0.05 * Math.sin(s.t * 0.7 + i) : 0) })),
  small({ id: 'sr71.cip', name: 'Compressor inlet pressure', lab: 'CIP', sub: 'PSIA', max: 40, step: 10, every: 1, value: (s) => clamp(14.7 * Math.pow(Math.max(0.01, 1 - s.air.altFt / 145442), 5.255) * Math.pow(1 + 0.2 * (s.air.mach || 0) ** 2, 3.5) * 0.85, 0, 40) }),
  small({ id: 'sr71.cit', name: 'Compressor inlet temperature', lab: 'CIT', sub: '°C', min: -100, max: 500, step: 100, every: 1, red: 427, value: (s) => s.air.citC || 0 }),
  small({ id: 'sr71.lox', name: 'Liquid oxygen', lab: 'LOX', sub: 'LITERS', max: 10, step: 2, every: 1, red: 1, value: (s) => 8.6 - s.t / 3600 * 0.5 }),
];


// inlet spike position, inches aft: locked forward below Mach 1.6, then moving 26 in. aft by Mach 3.2
const spike = (i) => small({ id: 'sr71.spike' + 'LR'[i], name: (i ? 'Right' : 'Left') + ' spike position', lab: 'SPIKE', sub: 'INCHES ' + 'LR'[i], max: 30, step: 5, every: 1, red: 26,
  value: (s) => clamp(((s.air.mach || 0) - 1.6) / 1.6, 0, 1) * 26 });
// cabin altitude: the cockpit is held near 26,000 ft (the crew fly in pressure suits)
const cabalt = small({ id: 'sr71.cabalt', name: 'Cabin altitude', lab: 'CABIN ALT', sub: 'FT X1000', max: 50, step: 10, every: 1, red: 35, value: (s) => Math.min(Math.max(0, s.air.altFt), 26000) / 1000 });

// ---- fuel quantity, thousands of pounds, with the totalizer counter
const fuel = { id: 'sr71.fuel', name: 'Fuel quantity', fits: ['round'], draw(g, size, s) {
  face(g, size);
  const f = s.systems.fuel || { lb: 0, capLb: 80000 }, A = (v) => -135 * D2R + (clamp(v, 0, 80) / 80) * 270 * D2R;
  arc(g, A(0), A(10), 80, 6, '#e3c21b');
  for (let v = 0; v <= 80; v += 2) tick(g, A(v), v % 10 ? 82 : 74, 88, v % 10 ? 1.2 : 2.5);
  for (let v = 0; v <= 80; v += 10) { const a = A(v); txt(g, String(v), Math.sin(a) * 60, -Math.cos(a) * 60, 14); }
  label(g, 'FUEL', 0, -34, 11); label(g, 'POUNDS X1000', 0, -22, 7);
  counter(g, -35, 36, 5, f.lb, 14, 18);
  needle(g, A(f.lb / 1000), 84); glass(g);
} };

// ---- clock
const clock = { id: 'sr71.clock', name: 'Clock', fits: ['round', 'round-small'], draw(g, size) {
  face(g, size);
  for (let i = 0; i < 60; i++) tick(g, i / 60 * Math.PI * 2, i % 5 ? 82 : 72, 88, i % 5 ? 1.2 : 3);
  for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI * 2; txt(g, String(i), Math.sin(a) * 60, -Math.cos(a) * 60, 16); }
  const d = new Date(), h = d.getUTCHours() % 12 + d.getUTCMinutes() / 60, m = d.getUTCMinutes() + d.getUTCSeconds() / 60;
  needle(g, h / 12 * Math.PI * 2, 50, 6); needle(g, m / 60 * Math.PI * 2, 78, 4); needle(g, d.getUTCSeconds() / 60 * Math.PI * 2, 84, 1.5, '#e23b2e'); label(g, 'GMT', 0, 30, 9); glass(g);
} };

// ---- annunciator strip: caution lights, lit from the state
const annun = { id: 'sr71.annun', name: 'Annunciator panel', fits: ['screen'], draw(g, w, h, s) {
  const H = rect(g, w, h, 100), L = s.systems.limits || {}, gear = s.systems.gear, f = s.systems.fuel;
  const lights = [
    ['L GEN', !running(s)], ['R GEN', !running(s)], ['L HYD', eng(s, 0).n1 < 25], ['R HYD', eng(s, 1).n1 < 25],
    ['GEAR', gear && gear.pos > 0.02 && gear.pos < 0.98], ['GEAR UP', gear && gear.warn], ['KEAS', s.air.iasKt > (L.vne || 1e9)],
    ['MACH', (s.air.mach || 0) > (L.mmo || 9)], ['CIT', (s.air.citC || 0) > (L.citMax || 999)], ['STALL', s.air.stall], ['ALPHA', (s.air.alpha || 0) * R2D > 14],
    ['L FUEL LOW', f && f.lb < 8000], ['R FUEL LOW', f && f.lb < 8000], ['BRAKE', s.systems.parking], ['XPDR', s.radios.xpdrWarn], ['SAS', false], ['AUTOPILOT', false], ['INS', false],
  ];
  const rows = lights.length, rh = (H - 8) / rows;
  lights.forEach(([t, on], i) => {
    const y = 4 + i * rh, red = /GEAR UP|KEAS|MACH|CIT|STALL/.test(t);
    g.fillStyle = on ? (red ? '#ff4a3d' : '#ffc23a') : '#1b1c1e'; g.fillRect(8, y + 1.5, 84, rh - 3);
    txt(g, t, 50, y + rh / 2, Math.min(11, rh * 0.55), on ? '#1a0b00' : '#4b4c50', 'center', 700);
  });
} };

// ---- the projected map display: a moving map in the old film viewer's frame
const pmd = { id: 'sr71.map', name: 'Map display', fits: ['screen'], draw(g, w, h, s, ctx) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#7e8287'; g.fillRect(0, 0, w, h);
  if (ctx && ctx.ac) {
    const S = Math.min(w, h); g.save(); g.translate((w - S) / 2, (h - S) / 2);
    drawMap(g, S, Math.max(20, ctx.mapRange || 40), { ac: ctx.ac, airspace: ctx.airspace, airports: ctx.airports, radios: ctx.radios, traffic: ctx.traffic, hdgTrue: s.att.hdgTrue }, { frame: false, footer: null });
    g.restore();
  }
  g.fillStyle = 'rgba(160,170,165,0.16)'; g.fillRect(0, 0, w, h);
} };

export const SR71 = [spike(0), spike(1), cabalt, tdi, keas, aoa, accel, adi, altm, hsi, ivsi, rpm(0), rpm(1), egt(0), egt(1), ...SMALL, fuel, clock, annun, pmd];
