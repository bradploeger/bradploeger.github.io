// Round "steam gauge" instruments. Each draws itself into a square canvas from the sim state and nothing else.
// Faces are drawn in a 200 x 200 unit box centered on (0, 0) and scaled to the canvas.
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const FONT = '"Barlow Semi Condensed", "Arial Narrow", Arial, sans-serif';

function face(g, size) {
  const k = size / 200; g.setTransform(k, 0, 0, k, size / 2, size / 2);
  g.clearRect(-100, -100, 200, 200);
  g.fillStyle = '#1a1c1f'; g.beginPath(); g.arc(0, 0, 99, 0, Math.PI * 2); g.fill();     // bezel
  g.fillStyle = '#0b0c0d'; g.beginPath(); g.arc(0, 0, 90, 0, Math.PI * 2); g.fill();     // face
}
function txt(g, t, x, y, size = 14, color = '#f2f2ee', align = 'center', weight = 600) { g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, x, y); }
function tick(g, a, r0, r1, w = 2, color = '#f2f2ee') { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.moveTo(Math.sin(a) * r0, -Math.cos(a) * r0); g.lineTo(Math.sin(a) * r1, -Math.cos(a) * r1); g.stroke(); }
function arc(g, a0, a1, r, w, color) { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, a0 - Math.PI / 2, a1 - Math.PI / 2); g.stroke(); }
function needle(g, a, len, w = 4, color = '#f2f2ee', tail = 14) {
  g.save(); g.rotate(a); g.fillStyle = color; g.beginPath(); g.moveTo(-w / 2, tail); g.lineTo(-w / 2, -len + 8); g.lineTo(0, -len); g.lineTo(w / 2, -len + 8); g.lineTo(w / 2, tail); g.closePath(); g.fill(); g.restore();
  g.fillStyle = '#333'; g.beginPath(); g.arc(0, 0, 6, 0, Math.PI * 2); g.fill();
}
function glass(g) { const gr = g.createLinearGradient(-90, -90, 90, 90); gr.addColorStop(0, 'rgba(255,255,255,0.07)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 90, 0, Math.PI * 2); g.fill(); }

// Airspeed: arcs from the aircraft's limits (white flaps range, green normal, yellow caution, red line)
const asi = { id: 'steam.asi', name: 'Airspeed indicator', fits: ['round'], draw(g, size, s) {
  face(g, size);
  const L = s.systems.limits || {}, max = Math.ceil(((L.vne || 160) * 1.15) / 20) * 20, A = (v) => (Math.max(0, Math.min(max, v)) / max) * 320 * D2R + 20 * D2R;
  if (L.vs0 && L.vfe) arc(g, A(L.vs0), A(L.vfe), 72, 5, '#f2f2ee');
  if (L.vs1 && L.vno) arc(g, A(L.vs1), A(L.vno), 79, 6, '#2fb24c');
  if (L.vno && L.vne) arc(g, A(L.vno), A(L.vne), 79, 6, '#e3c21b');
  if (L.vne) tick(g, A(L.vne), 72, 88, 3, '#e23b2e');
  for (let v = 0; v <= max; v += 10) { tick(g, A(v), v % 20 ? 80 : 74, 88, v % 20 ? 1.5 : 2.5); if (v % 20 === 0 && v) { const a = A(v); txt(g, String(v), Math.sin(a) * 58, -Math.cos(a) * 58, 15); } }
  txt(g, 'AIRSPEED', 0, -28, 10, '#bbb'); txt(g, 'KNOTS', 0, 30, 10, '#bbb');
  needle(g, A(s.air.iasKt), 82); glass(g);
} };

// Attitude: the horizon disc turns with bank and slides with pitch behind a fixed little airplane
const ai = { id: 'steam.ai', name: 'Attitude indicator', fits: ['round'], draw(g, size, s) {
  face(g, size);
  g.save(); g.beginPath(); g.arc(0, 0, 88, 0, Math.PI * 2); g.clip();
  g.rotate(-s.att.bank); const py = Math.max(-60, Math.min(60, s.att.pitch * R2D * 2.4));
  g.fillStyle = '#2d7fd0'; g.fillRect(-120, -240 + py, 240, 240); g.fillStyle = '#6b4a2b'; g.fillRect(-120, py, 240, 240);
  g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(-120, py); g.lineTo(120, py); g.stroke();
  g.lineWidth = 1.5; for (const p of [-20, -10, 10, 20]) { const y = py - p * 2.4, w = p % 20 ? 22 : 34; g.beginPath(); g.moveTo(-w, y); g.lineTo(w, y); g.stroke(); }
  // bank marks ride the disc
  for (const b of [-60, -30, -20, -10, 10, 20, 30, 60]) tick(g, b * D2R, 74, b % 30 ? 82 : 88, 2.5);
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -74); g.lineTo(-6, -84); g.lineTo(6, -84); g.fill();
  g.restore();
  // fixed index and airplane
  g.fillStyle = '#ff8a1f'; g.beginPath(); g.moveTo(0, -72); g.lineTo(-6, -62); g.lineTo(6, -62); g.fill();
  g.strokeStyle = '#ff8a1f'; g.lineWidth = 5; g.beginPath(); g.moveTo(-46, 4); g.lineTo(-16, 4); g.lineTo(-8, 12); g.moveTo(46, 4); g.lineTo(16, 4); g.lineTo(8, 12); g.stroke();
  g.fillStyle = '#ff8a1f'; g.beginPath(); g.arc(0, 4, 4, 0, Math.PI * 2); g.fill();
  glass(g);
} };

// Altimeter: hundreds, thousands and ten-thousands hands, and the altimeter setting in the window
const alt = { id: 'steam.alt', name: 'Altimeter', fits: ['round'], draw(g, size, s) {
  face(g, size);
  for (let i = 0; i < 50; i++) tick(g, i / 50 * Math.PI * 2, i % 5 ? 82 : 74, 88, i % 5 ? 1.2 : 2.5);
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; txt(g, String(i), Math.sin(a) * 60, -Math.cos(a) * 60, 18); }
  g.fillStyle = '#000'; g.fillRect(30, -8, 44, 18); g.strokeStyle = '#555'; g.lineWidth = 1; g.strokeRect(30, -8, 44, 18);
  txt(g, s.air.baroInHg.toFixed(2), 52, 1, 12, '#f2f2ee');
  txt(g, 'ALT', 0, -30, 11, '#bbb');
  const ft = s.air.altFt;
  needle(g, (ft / 100000) * Math.PI * 2, 86, 2, '#f2f2ee', 0);
  needle(g, (ft / 10000) * Math.PI * 2, 46, 8, '#f2f2ee', 8);
  needle(g, (ft / 1000) * Math.PI * 2, 78, 4, '#f2f2ee', 14);
  glass(g);
} };

// Turn coordinator: the little airplane banks with the turn rate (standard rate at the L and R marks), and the ball
const tc = { id: 'steam.tc', name: 'Turn coordinator', fits: ['round'], draw(g, size, s) {
  face(g, size);
  txt(g, 'TURN COORDINATOR', 0, -54, 10, '#bbb'); txt(g, 'L', -70, 26, 14); txt(g, 'R', 70, 26, 14); txt(g, '2 MIN', 0, 66, 10, '#bbb');
  for (const a of [-90, -70, 70, 90]) tick(g, (a) * D2R, 66, 82, 3);
  const r = Math.max(-1.6, Math.min(1.6, s.att.turnRate / 3)) * 20 * D2R;
  g.save(); g.rotate(r); g.fillStyle = '#f2f2ee';
  g.fillRect(-62, -3, 124, 6); g.beginPath(); g.arc(0, 0, 9, 0, Math.PI * 2); g.fill(); g.fillRect(-2, -20, 4, 14); g.fillRect(-14, 10, 28, 4); g.restore();
  // inclinometer
  g.fillStyle = '#e8e4c8'; g.beginPath(); g.roundRect(-46, 32, 92, 18, 9); g.fill();
  g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.moveTo(-9, 32); g.lineTo(-9, 50); g.moveTo(9, 32); g.lineTo(9, 50); g.stroke();
  const bx = Math.max(-36, Math.min(36, -s.air.slip * R2D * 4));
  g.fillStyle = '#111'; g.beginPath(); g.arc(bx, 41, 7.5, 0, Math.PI * 2); g.fill();
  glass(g);
} };

// Heading indicator: the card turns under a fixed lubber line
const hi = { id: 'steam.hi', name: 'Heading indicator', fits: ['round'], draw(g, size, s) {
  face(g, size);
  g.save(); g.rotate(-s.att.hdgMag * D2R);
  for (let i = 0; i < 72; i++) tick(g, i * 5 * D2R, i % 2 ? 80 : 72, 88, i % 2 ? 1.2 : 2);
  for (let i = 0; i < 12; i++) { const a = i * 30 * D2R, lab = ({ 0: 'N', 3: 'E', 6: 'S', 9: 'W' })[i] || String(i * 3); g.save(); g.rotate(a); txt(g, lab, 0, -60, lab.length === 1 && isNaN(lab) ? 20 : 16); g.restore(); }
  g.restore();
  g.strokeStyle = '#ff8a1f'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -90); g.lineTo(0, -70); g.stroke();
  // little airplane
  g.fillStyle = '#ff8a1f'; g.fillRect(-2, -26, 4, 46); g.fillRect(-24, -6, 48, 5); g.fillRect(-10, 16, 20, 4);
  glass(g);
} };

// Vertical speed: 0 at nine o'clock, up to 2,000 fpm either way
const vsi = { id: 'steam.vsi', name: 'Vertical speed indicator', fits: ['round'], draw(g, size, s) {
  face(g, size);
  const A = (v) => -90 * D2R + Math.max(-1, Math.min(1, v / 2000)) * 170 * D2R;
  for (let v = -2000; v <= 2000; v += 100) tick(g, A(v), v % 500 ? 80 : 72, 88, v % 500 ? 1.2 : 2.5);
  for (const v of [-2000, -1500, -1000, -500, 0, 500, 1000, 1500, 2000]) { const a = A(v); txt(g, String(Math.abs(v / 100)), Math.sin(a) * 58, -Math.cos(a) * 58, 16); }
  txt(g, 'UP', -30, -30, 11, '#bbb'); txt(g, 'DOWN', -30, 30, 11, '#bbb'); txt(g, 'VERTICAL SPEED', 30, 0, 9, '#bbb'); txt(g, '100 FT/MIN', 30, 12, 9, '#bbb');
  needle(g, A(s.air.vsFpm), 82); glass(g);
} };

// Tachometer for a fixed-pitch propeller
const tach = { id: 'steam.tach', name: 'Tachometer', fits: ['round', 'round-small'], draw(g, size, s) {
  face(g, size);
  const e = s.engines[0] || { rpm: 0, rpmMax: 2700 }, max = 3500, A = (v) => -135 * D2R + (v / max) * 270 * D2R;
  arc(g, A((e.rpmMax || 2700) * 0.75), A(e.rpmMax || 2700), 79, 6, '#2fb24c'); tick(g, A(e.rpmMax || 2700), 72, 88, 3, '#e23b2e');
  for (let v = 0; v <= max; v += 100) tick(g, A(v), v % 500 ? 82 : 74, 88, v % 500 ? 1.2 : 2.5);
  for (let v = 0; v <= max; v += 500) { const a = A(v); txt(g, String(v / 100), Math.sin(a) * 58, -Math.cos(a) * 58, 15); }
  txt(g, 'RPM', 0, 30, 11, '#bbb'); txt(g, 'x100', 0, 44, 9, '#bbb');
  const hours = String(Math.floor(1234 + s.t / 3600)).padStart(5, '0'); g.fillStyle = '#000'; g.fillRect(-22, 52, 44, 14); txt(g, hours, 0, 59, 10, '#ddd');
  needle(g, A(e.rpm), 82); glass(g);
} };

// VOR / GPS course indicator: the course card, the needle and the TO/FROM flag
const cdi = { id: 'steam.cdi', name: 'Course deviation indicator', fits: ['round'], draw(g, size, s) {
  face(g, size);
  const n = s.nav, i = n && n.src === 'NAV2' ? 1 : 0, obs = s.radios.navr[i] ? s.radios.navr[i].obs : 0;
  g.save(); g.rotate(-obs * D2R);
  for (let a = 0; a < 360; a += 10) tick(g, a * D2R, a % 30 ? 80 : 74, 88, a % 30 ? 1.2 : 2);
  for (let a = 0; a < 360; a += 30) { g.save(); g.rotate(a * D2R); txt(g, String(a / 10), 0, -62, 14); g.restore(); }
  g.restore();
  g.fillStyle = '#ff8a1f'; g.beginPath(); g.moveTo(0, -88); g.lineTo(-6, -76); g.lineTo(6, -76); g.fill();
  g.fillStyle = '#f2f2ee'; for (let k = -5; k <= 5; k++) if (k) { g.beginPath(); g.arc(k * 10, 0, 2.5, 0, Math.PI * 2); g.fill(); }
  if (n && n.needle != null) { g.fillStyle = '#f2f2ee'; g.fillRect(-2 + Math.max(-1, Math.min(1, n.needle)) * 50, -50, 4, 100); }
  if (n && n.gsNeedle != null) { g.fillStyle = '#f2f2ee'; g.fillRect(-50, -2 - Math.max(-1, Math.min(1, n.gsNeedle)) * 50, 100, 4); }
  const flag = !n || n.needle == null ? 'OFF' : n.toFrom || (n.src === 'GPS' ? 'TO' : '');
  if (flag) { g.fillStyle = flag === 'OFF' ? '#c8262a' : '#111'; g.fillRect(24, 18, 30, 16); txt(g, flag, 39, 26, 11, '#fff'); }
  txt(g, n ? n.src : 'NAV', -34, 26, 11, '#bbb');
  glass(g);
} };

// Engine torque, percent (turbine helicopters)
const tq = { id: 'steam.tq', name: 'Torque', fits: ['round', 'round-small'], draw(g, size, s) {
  face(g, size);
  const e = s.engines[0] || {}, max = 120, A = (v) => -135 * D2R + (Math.max(0, Math.min(max, v)) / max) * 270 * D2R;
  arc(g, A(0), A(85), 79, 6, '#2fb24c'); arc(g, A(85), A(100), 79, 6, '#e3c21b'); tick(g, A(100), 72, 88, 3, '#e23b2e');
  for (let v = 0; v <= max; v += 5) tick(g, A(v), v % 20 ? 82 : 74, 88, v % 20 ? 1.2 : 2.5);
  for (let v = 0; v <= max; v += 20) { const a = A(v); txt(g, String(v), Math.sin(a) * 58, -Math.cos(a) * 58, 15); }
  txt(g, 'TORQUE', 0, 30, 11, '#bbb'); txt(g, '%', 0, 44, 10, '#bbb');
  needle(g, A(e.tqPct || 0), 82, 4, (e.tqPct || 0) > 100 ? '#ff5b4f' : '#f2f2ee'); glass(g);
} };

// Dual tachometer: rotor (R) and power turbine (T) speed in percent, on one face
const nr = { id: 'steam.nr', name: 'Rotor and turbine tach', fits: ['round', 'round-small'], draw(g, size, s) {
  face(g, size);
  const e = s.engines[0] || {}, A = (v) => -135 * D2R + (Math.max(0, Math.min(120, v)) / 120) * 270 * D2R;
  arc(g, A(95), A(104), 79, 6, '#2fb24c'); tick(g, A(90), 72, 88, 3, '#e23b2e'); tick(g, A(107), 72, 88, 3, '#e23b2e');
  for (let v = 0; v <= 120; v += 5) tick(g, A(v), v % 20 ? 82 : 74, 88, v % 20 ? 1.2 : 2.5);
  for (let v = 0; v <= 120; v += 20) { const a = A(v); txt(g, String(v), Math.sin(a) * 58, -Math.cos(a) * 58, 15); }
  txt(g, 'ROTOR', 0, 28, 10, '#bbb'); txt(g, 'TURBINE', 0, 42, 10, '#bbb');
  needle(g, A(e.n2 || 0), 78, 5, '#e3c21b'); needle(g, A(e.nr || 0), 84, 3); glass(g);
  txt(g, 'T', Math.sin(A(e.n2 || 0)) * 40, -Math.cos(A(e.n2 || 0)) * 40, 12, '#e3c21b'); txt(g, 'R', Math.sin(A(e.nr || 0)) * 52, -Math.cos(A(e.nr || 0)) * 52, 12, '#f2f2ee');
} };

// Machmeter, 0 to 3.5, with the inlet temperature (CIT) in a window: the limit at Mach 3 is heat, not speed
const mach = { id: 'steam.mach', name: 'Machmeter', fits: ['round', 'round-small'], draw(g, size, s) {
  face(g, size);
  const max = 3.5, A = (v) => -135 * D2R + (Math.max(0, Math.min(max, v)) / max) * 270 * D2R, L = s.systems.limits || {};
  if (L.mmo) tick(g, A(L.mmo), 72, 88, 3, '#e23b2e');
  for (let v = 0; v <= max + 1e-6; v += 0.1) { const r = Math.round(v * 10); tick(g, A(v), r % 5 ? 82 : 74, 88, r % 5 ? 1.2 : 2.5); }
  for (let v = 0; v <= max + 1e-6; v += 0.5) { const a = A(v); txt(g, v.toFixed(1).replace('.0', ''), Math.sin(a) * 58, -Math.cos(a) * 58, 14); }
  txt(g, 'MACH', 0, -28, 11, '#bbb');
  const cit = s.air.citC || 0; g.fillStyle = '#000'; g.fillRect(-30, 26, 60, 18); txt(g, 'CIT ' + Math.round(cit), 0, 35, 11, cit > (L.citMax || 999) ? '#ff5b4f' : '#ddd');
  needle(g, A(s.air.mach || 0), 82); glass(g);
} };

// ---- engine and system gauges a light single needs under 14 CFR 91.205(b) and (d): a clock with a sweep-second
// hand, fuel quantity for each tank, oil temperature and pressure, and an ammeter
const clock = { id: 'steam.clock', name: 'Clock (sweep second)', fits: ['round', 'round-small'], draw(g, size) {
  face(g, size);
  for (let i = 0; i < 60; i++) tick(g, i / 60 * Math.PI * 2, i % 5 ? 82 : 72, 88, i % 5 ? 1.2 : 3);
  for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI * 2; txt(g, String(i), Math.sin(a) * 60, -Math.cos(a) * 60, 17); }
  const d = new Date(), h = d.getHours() % 12 + d.getMinutes() / 60, m = d.getMinutes() + d.getSeconds() / 60;
  needle(g, h / 12 * Math.PI * 2, 48, 6); needle(g, m / 60 * Math.PI * 2, 76, 4); needle(g, (d.getSeconds() + d.getMilliseconds() / 1000) / 60 * Math.PI * 2, 84, 1.5, '#e23b2e'); glass(g);
} };
// a dual gauge: two needles from either side over half-scales (left and right fuel, oil temperature and pressure)
function dual(g, size, L, R, title) {
  face(g, size); txt(g, title, 0, -40, 13, '#bbb');
  for (const [side, q] of [[-1, L], [1, R]]) {
    const A = (v) => side * (150 - 120 * Math.max(0, Math.min(1, (v - q.min) / (q.max - q.min)))) * D2R;
    if (q.green) arc(g, ...[A(q.green[0]), A(q.green[1])].sort((a, b) => a - b), 79, 6, '#2fb24c');
    if (q.red != null) tick(g, A(q.red), 72, 88, 3, '#e23b2e');
    for (let i = 0; i <= 4; i++) tick(g, A(q.min + (q.max - q.min) * i / 4), 76, 88, i % 2 ? 1.5 : 2.5);
    txt(g, q.lab, side * 44, 14, 11, '#ddd'); txt(g, q.lo, Math.sin(A(q.min)) * 62, -Math.cos(A(q.min)) * 62, 11); txt(g, q.hi, Math.sin(A(q.max)) * 62, -Math.cos(A(q.max)) * 62, 11);
    needle(g, A(q.v), 80, 3.5);
  }
  glass(g);
}
const fuel = { id: 'steam.fuel', name: 'Fuel quantity (each tank)', fits: ['round', 'round-small'], draw(g, size, s) {
  const f = s.systems.fuel, tk = f && f.tanks || [], q = (t) => ({ min: 0, max: t ? t.capLb / 6 : 13, v: t ? t.lb / 6 : 0, red: 0, lo: 'E', hi: 'F' });
  dual(g, size, { ...q(tk[0]), lab: 'L TANK' }, { ...q(tk[1] || tk[0]), lab: 'R TANK' }, 'FUEL US GAL');
} };
const oil = { id: 'steam.oil', name: 'Oil temperature and pressure', fits: ['round', 'round-small'], draw(g, size, s) {
  const e = s.engines[0] || {}, tF = e.oilTempC != null ? e.oilTempC * 9 / 5 + 32 : 60;
  dual(g, size, { min: 60, max: 260, v: tF, green: [100, 245], red: 245, lab: 'TEMP °F', lo: '', hi: '' }, { min: 0, max: 120, v: e.oilPsi || 0, green: [30, 60], red: 100, lab: 'PRESS', lo: '', hi: '' }, 'OIL');
} };
const amps = { id: 'steam.amps', name: 'Ammeter', fits: ['round', 'round-small'], draw(g, size, s) {
  face(g, size); const el = s.systems.elec || { amps: 0 }, A = (v) => Math.max(-60, Math.min(60, v)) / 60 * 70 * D2R;
  for (let v = -60; v <= 60; v += 10) tick(g, A(v), v % 30 ? 80 : 72, 88, v % 30 ? 1.2 : 2.5);
  txt(g, '−', Math.sin(A(-60)) * 60, -Math.cos(A(-60)) * 60, 18); txt(g, '0', 0, -60, 14); txt(g, '+', Math.sin(A(60)) * 60, -Math.cos(A(60)) * 60, 18);
  txt(g, 'AMPERES', 0, 30, 12, '#bbb'); needle(g, A(el.amps), 82, 3.5); glass(g);
} };

export const STEAM = [asi, ai, alt, tc, hi, vsi, tach, cdi, tq, nr, mach, clock, fuel, oil, amps];
export { face, txt, tick, arc, needle, glass, FONT };
