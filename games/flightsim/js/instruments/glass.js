// Glass screens: a primary flight display and a multi-function display (moving map with an engine strip).
// Our own design. Each draws into a 4:3 canvas laid out on an 800 x 600 unit grid.
import { drawMap } from '../map.js';

const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const FONT = '"Barlow Semi Condensed", "Arial Narrow", Arial, sans-serif', MONO = '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace';
const pad3 = (n) => String(Math.round(((n % 360) + 360) % 360) || 360).padStart(3, '0');
function txt(g, t, x, y, { size = 18, color = '#eef3f8', align = 'left', font = FONT, weight = 600 } = {}) { g.font = `${weight} ${size}px ${font}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, x, y); }
function grid(g, w, h) { const k = w / 800; g.setTransform(k, 0, 0, h / 600, 0, 0); }

// ---- primary flight display
const pfd = { id: 'glass.pfd', name: 'Primary flight display', fits: ['screen'], aspect: 4 / 3, draw(g, w, h, s) {
  grid(g, w, h);
  const cx = 400, cy = 250, ppd = 8;
  // attitude fills the screen
  g.save(); g.beginPath(); g.rect(0, 0, 800, 600); g.clip();
  g.translate(cx, cy); g.rotate(-s.att.bank);
  const py = s.att.pitch * R2D * ppd;
  const sky = g.createLinearGradient(0, -700 + py, 0, py); sky.addColorStop(0, '#0b4f9e'); sky.addColorStop(1, '#4b9be8'); g.fillStyle = sky; g.fillRect(-900, -900 + py, 1800, 900);
  const gnd = g.createLinearGradient(0, py, 0, py + 600); gnd.addColorStop(0, '#8a5a2c'); gnd.addColorStop(1, '#4e3015'); g.fillStyle = gnd; g.fillRect(-900, py, 1800, 900);
  g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-900, py); g.lineTo(900, py); g.stroke();
  g.save(); g.beginPath(); g.rect(-150, -170, 300, 290); g.clip();
  g.lineWidth = 2;
  for (let p = -40; p <= 40; p += 2.5) { if (!p) continue; const y = py - p * ppd, wl = p % 10 === 0 ? 90 : p % 5 === 0 ? 50 : 20; g.beginPath(); g.moveTo(-wl / 2, y); g.lineTo(wl / 2, y); g.stroke(); if (p % 10 === 0) { txt(g, String(Math.abs(p)), -wl / 2 - 18, y, { size: 17, align: 'center' }); txt(g, String(Math.abs(p)), wl / 2 + 18, y, { size: 17, align: 'center' }); } }
  g.restore();
  // bank scale rides with the horizon; the pointer stays up
  for (const b of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) { const a = (b - 90) * D2R, r1 = b % 30 === 0 ? 200 : 190; g.beginPath(); g.moveTo(Math.cos(a) * 178, Math.sin(a) * 178); g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); g.stroke(); }
  g.restore();
  g.save(); g.translate(cx, cy);
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -176); g.lineTo(-10, -160); g.lineTo(10, -160); g.fill();
  g.fillRect(-10 + Math.max(-20, Math.min(20, s.air.slip * 150)), -156, 20, 5);
  // flight path marker
  if (s.air.iasKt > 20) { const fx = Math.max(-180, Math.min(180, s.att.fpmX * R2D * ppd)), fy = Math.max(-150, Math.min(150, -s.att.fpmY * R2D * ppd)); g.save(); g.strokeStyle = '#3cff8a'; g.lineWidth = 2.5; g.beginPath(); g.arc(fx, fy, 10, 0, Math.PI * 2); g.moveTo(fx - 24, fy); g.lineTo(fx - 10, fy); g.moveTo(fx + 10, fy); g.lineTo(fx + 24, fy); g.moveTo(fx, fy - 10); g.lineTo(fx, fy - 20); g.stroke(); g.restore(); }
  // aircraft symbol
  g.fillStyle = '#ffd21f'; g.strokeStyle = '#000'; g.lineWidth = 1.5;
  for (const sg of [-1, 1]) { g.beginPath(); g.moveTo(sg * 110, 0); g.lineTo(sg * 40, 0); g.lineTo(sg * 28, 14); g.lineTo(sg * 46, 7); g.lineTo(sg * 110, 7); g.closePath(); g.fill(); g.stroke(); }
  g.fillRect(-5, -5, 10, 10); g.strokeRect(-5, -5, 10, 10);
  g.restore();
  g.restore();
  // ---- airspeed tape (left)
  tape(g, 30, 60, 110, 380, s.air.iasKt, 'speed', s.systems.speedBands);
  txt(g, s.air.mach >= 0.4 ? 'M .' + String(Math.round(s.air.mach * 1000)).padStart(3, '0') : 'TAS ' + Math.round(s.air.tasKt) + ' KT', 85, 460, { size: 15, align: 'center', font: MONO, color: s.air.overspeed ? '#ff5b4f' : '#eef3f8' });
  if (s.systems.gear && s.systems.gear.warn) txt(g, 'GEAR', 400, 420, { size: 30, color: '#ff5b4f', align: 'center', weight: 700 });
  // ---- altitude tape (right) and vertical speed
  tape(g, 640, 60, 110, 380, s.air.altFt, 'alt');
  g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(752, 90, 40, 320);
  const vsFull = (s.engines[0] || {}).type === 'jet' ? 4000 : 2000, vy = Math.max(-1, Math.min(1, s.air.vsFpm / vsFull)) * 150; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(752, 250); g.lineTo(790, 250 - vy); g.stroke();
  txt(g, (s.air.vsFpm >= 0 ? '+' : '') + Math.round(s.air.vsFpm / 10) * 10, 772, 75, { size: 13, align: 'center', font: MONO });
  txt(g, s.air.baroInHg.toFixed(2) + ' IN', 695, 460, { size: 15, align: 'center', font: MONO, color: '#5fd0ff' });
  // ---- heading arc and course deviation (bottom)
  g.save(); g.fillStyle = 'rgba(0,0,0,0.55)'; g.beginPath(); g.arc(400, 640, 170, Math.PI, 0); g.fill();
  g.translate(400, 640); g.strokeStyle = '#fff'; g.lineWidth = 2;
  for (let hd = Math.floor(s.att.hdgMag / 5) * 5 - 60; hd <= s.att.hdgMag + 60; hd += 5) {
    const a = (hd - s.att.hdgMag) * D2R; if (Math.abs(a) > 80 * D2R) continue;
    g.save(); g.rotate(a); g.beginPath(); g.moveTo(0, -170); g.lineTo(0, -170 + (hd % 10 ? 8 : 14)); g.stroke();
    if (hd % 30 === 0) { const n = ((hd % 360) + 360) % 360; txt(g, ({ 0: 'N', 90: 'E', 180: 'S', 270: 'W' })[n] || String(n / 10), 0, -142, { size: 20, align: 'center' }); }
    g.restore();
  }
  // track bug and course needle
  const trkA = ((s.air.trkMag - s.att.hdgMag + 540) % 360 - 180) * D2R; if (Math.abs(trkA) < 80 * D2R) { g.save(); g.rotate(trkA); g.fillStyle = '#e066e4'; g.beginPath(); g.moveTo(0, -172); g.lineTo(-7, -186); g.lineTo(7, -186); g.fill(); g.restore(); }
  const n = s.nav, col = n && n.src === 'GPS' ? '#e066e4' : '#3cff8a';
  if (n) {
    g.fillStyle = '#fff'; for (let k = -2; k <= 2; k++) if (k) { g.beginPath(); g.arc(k * 36, -70, 4, 0, Math.PI * 2); g.fill(); }
    if (n.needle != null) { g.fillStyle = col; g.fillRect(Math.max(-1, Math.min(1, n.needle)) * 72 - 4, -100, 8, 60); }
    else if (n.src !== 'GPS') txt(g, 'NO SIGNAL', 0, -70, { size: 15, color: '#ff5b4f', align: 'center' });
    if (n.toFrom) txt(g, n.toFrom, 96, -70, { size: 15, color: col, align: 'center', weight: 700 });
  }
  g.restore();
  g.fillStyle = '#000'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.roundRect(360, 440, 80, 30, 5); g.fill(); g.stroke();
  txt(g, pad3(s.att.hdgMag) + '°', 400, 455, { size: 20, align: 'center', font: MONO });
  // glide path diamond
  if (n && n.gsNeedle != null) { g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(612, 150, 22, 200); g.fillStyle = '#fff'; for (let k = -2; k <= 2; k++) if (k) { g.beginPath(); g.arc(623, 250 + k * 40, 4, 0, Math.PI * 2); g.fill(); } const yy = 250 - n.gsNeedle * 80; g.fillStyle = col; g.beginPath(); g.moveTo(623, yy - 10); g.lineTo(632, yy); g.lineTo(623, yy + 10); g.lineTo(614, yy); g.closePath(); g.fill(); }
  // top bar: navigation source
  g.fillStyle = 'rgba(0,0,0,0.7)'; g.fillRect(0, 0, 800, 34);
  txt(g, n ? n.line : '', 400, 17, { size: 16, align: 'center', font: MONO, color: col });
  // bottom corners
  txt(g, s.air.mach > 1 ? 'CIT ' + Math.round(s.air.citC) + '°C' : 'OAT ' + Math.round(s.air.oatC) + '°C', 20, 585, { size: 15, font: MONO, color: s.air.mach > 1 && s.air.citC > (s.systems.limits.citMax || 999) ? '#ff5b4f' : '#eef3f8' });
  txt(g, 'XPDR ' + s.radios.xpdr, 780, 585, { size: 15, font: MONO, align: 'right', color: s.radios.xpdrWarn ? '#ff5b4f' : '#eef3f8' });
  if (s.env.wind) txt(g, 'WIND ' + pad3(s.env.wind.dir) + '°/' + Math.round(s.env.wind.kt), 20, 560, { size: 15, font: MONO, color: '#5fd0ff' });
  if (s.air.stall) txt(g, 'STALL', 400, 380, { size: 34, color: '#ff5b4f', align: 'center', weight: 700 });
  // rate-of-turn indicator (14 CFR 91.205(d)(3)): standard-rate marks on the heading arc at 18° (six seconds at 3°/s)
  // and a magenta trend vector showing where the heading will be in six seconds
  g.save(); g.translate(400, 640); g.strokeStyle = '#fff'; g.lineWidth = 3;
  for (const k of [-1, 1]) { g.save(); g.rotate(k * 18 * D2R); g.beginPath(); g.moveTo(0, -196); g.lineTo(0, -182); g.stroke(); g.restore(); }
  const trend = Math.max(-48, Math.min(48, (s.att.turnRate || 0) * 6)) * D2R;
  if (Math.abs(trend) > 0.3 * D2R) { g.strokeStyle = '#e066e4'; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 189, -Math.PI / 2, -Math.PI / 2 + trend, trend < 0); g.stroke(); }
  g.restore();
  // clock with seconds (91.205(d)(5))
  const d = new Date(), p2 = (v) => String(v).padStart(2, '0');
  txt(g, p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()) + ':' + p2(d.getUTCSeconds()) + 'Z', 695, 490, { size: 15, align: 'center', font: MONO, color: '#eef3f8' });
} };
function tape(g, x, y, w, h, val, kind, bands) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x, y, w, h);
  const cy = y + h / 2, speed = kind === 'speed', ppu = speed ? 4.2 : 0.42, minor = speed ? 5 : 100, label = speed ? 10 : 500;
  if (bands) for (const [a, b, col] of bands) { g.fillStyle = col; const ya = cy - (a - val) * ppu, yb = cy - (b - val) * ppu; g.fillRect(x + w - 8, yb, 8, ya - yb); }
  g.strokeStyle = '#fff'; g.lineWidth = 2;
  for (let v = Math.floor((val - h / 2 / ppu) / minor) * minor; v <= val + h / 2 / ppu; v += minor) {
    if (speed && v < 0) continue;
    const yy = cy - (v - val) * ppu, L = v % label === 0 ? 16 : 8; g.beginPath();
    if (speed) { g.moveTo(x + w - 10 - L, yy); g.lineTo(x + w - 10, yy); } else { g.moveTo(x, yy); g.lineTo(x + L, yy); }
    g.stroke();
    if (v % label === 0) txt(g, String(v), speed ? x + w - 32 : x + 22, yy, { size: 19, align: speed ? 'right' : 'left', font: MONO, weight: 500 });
  }
  g.restore();
  g.fillStyle = '#000'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.roundRect(x + 2, cy - 22, w - 4, 44, 5); g.fill(); g.stroke();
  txt(g, speed ? String(Math.max(0, Math.round(val))) : String(Math.round(val / 10) * 10), x + w / 2, cy, { size: 26, align: 'center', font: MONO });
}

// ---- multi-function display: map, with the engine and configuration strip on the left
const mfd = { id: 'glass.mfd', name: 'Multi-function display', fits: ['screen'], aspect: 4 / 3, draw(g, w, h, s, ctx) {
  grid(g, w, h);
  g.fillStyle = '#08111b'; g.fillRect(0, 0, 800, 600);
  // map, square, on the right
  if (ctx && ctx.ac) {
    g.save(); g.translate(200, 0); g.beginPath(); g.rect(0, 0, 600, 600); g.clip();
    drawMap(g, 600, ctx.mapRange || 10, { ac: ctx.ac, airspace: ctx.airspace, airports: ctx.airports, radios: ctx.radios, traffic: ctx.traffic, hdgTrue: s.att.hdgTrue }, { frame: false, footer: 'N↑  {range} NM' });
    g.restore();
  }
  // engine strip
  const e = s.engines[0] || {}, sy = s.systems;
  g.fillStyle = '#0c1724'; g.fillRect(0, 0, 200, 600); g.fillStyle = '#22364d'; g.fillRect(198, 0, 2, 600);
  txt(g, 'ENGINE', 100, 22, { size: 16, align: 'center', color: '#9fb3c8' });
  const bar = (label, val, max, y, fmt, warn) => {
    txt(g, label, 14, y, { size: 15, color: '#9fb3c8' }); txt(g, fmt, 186, y, { size: 20, align: 'right', font: MONO, color: warn ? '#ff5b4f' : '#eef3f8' });
    g.fillStyle = '#1d2c3d'; g.fillRect(14, y + 16, 172, 8); g.fillStyle = warn ? '#ff5b4f' : '#3cff8a'; g.fillRect(14, y + 16, 172 * Math.max(0, Math.min(1, val / max)), 8);
  };
  if (e.type === 'turboshaft') {
    bar('TORQUE %', e.tqPct, 110, 60, String(Math.round(e.tqPct)), e.tqPct > 100);
    bar('TOT °C', e.tot, 810, 120, String(Math.round(e.tot)), e.tot > e.totMax);
    bar('NR / N2 %', e.nr, 110, 180, Math.round(e.nr) + ' / ' + Math.round(e.n2));
  } else if (e.type === 'jet') {
    bar('N1 %', e.n1, 110, 60, s.engines.map((x) => x.n1.toFixed(1)).join(' '), e.n1 > e.n1Max);
    bar(e.ittLabel + ' °C', e.itt, e.ittMax * 1.1, 120, String(Math.round(e.itt)), e.itt > e.ittMax);
    bar('FF PPH', e.ffPph * s.engines.length, e.ffPph * s.engines.length / Math.max(0.05, e.n) * 1.05, 180, String(Math.round(e.ffPph * s.engines.length / 10) * 10));
  } else {
    bar('RPM', e.rpm || 0, (e.rpmMax || 2700) * 1.1, 60, String(Math.round((e.rpm || 0) / 10) * 10), (e.rpm || 0) > (e.rpmMax || 2700) + 20);
    bar('% POWER', e.powerPct || 0, 100, 120, Math.round(e.powerPct || 0) + '%');
    bar('MAN IN', e.mapInHg || 0, 32, 180, (e.mapInHg || 0).toFixed(1));
  }
  bar(s.vehicle.dynamics === 'rotor' ? 'COLLECTIVE' : 'THROTTLE', s.controls.throttle, 1, 240, Math.round(s.controls.throttle * 100) + '%');
  txt(g, 'FLAPS', 14, 290, { size: 15, color: '#9fb3c8' }); txt(g, sy.flaps.name, 186, 290, { size: 18, align: 'right', font: MONO, color: sy.flaps.moving ? '#ffd24a' : '#eef3f8' });
  txt(g, 'TRIM', 14, 318, { size: 15, color: '#9fb3c8' }); txt(g, (sy.trim > 0.02 ? 'UP ' : sy.trim < -0.02 ? 'DN ' : '') + Math.round(Math.abs(sy.trim) * 100), 186, 318, { size: 18, align: 'right', font: MONO });
  txt(g, 'BRAKES', 14, 346, { size: 15, color: '#9fb3c8' }); txt(g, sy.parking ? 'PARK' : sy.brakes ? 'ON' : 'OFF', 186, 346, { size: 18, align: 'right', font: MONO, color: sy.parking || sy.brakes ? '#ffd24a' : '#eef3f8' });
  if (sy.gear) { const gp = sy.gear.pos; txt(g, 'GEAR', 14, 374, { size: 15, color: '#9fb3c8' }); txt(g, gp >= 1 ? 'DOWN' : gp <= 0 ? 'UP' : 'TRANSIT', 186, 374, { size: 18, align: 'right', font: MONO, color: sy.gear.warn ? '#ff5b4f' : gp >= 1 ? '#3cff8a' : gp > 0 ? '#ffd24a' : '#eef3f8' }); }
  else { txt(g, 'G', 14, 374, { size: 15, color: '#9fb3c8' }); txt(g, s.air.g.toFixed(1), 186, 374, { size: 18, align: 'right', font: MONO }); }
  txt(g, 'GS', 14, 402, { size: 15, color: '#9fb3c8' }); txt(g, Math.round(s.air.gsKt) + ' KT', 186, 402, { size: 18, align: 'right', font: MONO });
  txt(g, 'AGL', 14, 430, { size: 15, color: '#9fb3c8' }); txt(g, s.air.aglFt < 2500 ? String(Math.round(s.air.aglFt / 10) * 10) : '—', 186, 430, { size: 18, align: 'right', font: MONO });
  // oil, fuel per tank and electrical (14 CFR 91.205(b)(5),(7),(9) and (d)(6))
  const row = (lab, val, y, warn) => { txt(g, lab, 14, y, { size: 15, color: '#9fb3c8' }); txt(g, val, 186, y, { size: 18, align: 'right', font: MONO, color: warn ? '#ff5b4f' : '#eef3f8' }); };
  const eo = s.engines.map((x) => x.oilPsi != null ? Math.round(x.oilPsi) : '--');
  row('OIL PSI', eo.join(' '), 466, s.engines.some((x) => x.running && x.oilPsi < 20));
  row('OIL °C', s.engines.map((x) => x.oilTempC != null ? Math.round(x.oilTempC) : '--').join(' '), 494);
  const f = sy.fuel; if (f) { const tk = f.tanks || [{ name: 'FUEL', lb: f.lb }];
    row('FUEL ' + tk.map((t) => t.name).join('/'), tk.map((t) => t.lb >= 10000 ? (t.lb / 1000).toFixed(1) + 'K' : String(Math.round(t.lb))).join(' '), 522, f.lb < f.capLb * 0.1); }
  if (sy.elec) row('VOLTS / AMPS', sy.elec.volts.toFixed(1) + ' ' + Math.round(sy.elec.amps), 550, !sy.elec.gen);
} };

// ---- engine indicating and crew alerting: round N1 and ITT/EGT dials for each engine, fuel flow, flaps, gear and
// alerts. Our own layout, for multi-engine jets.
const eicas = { id: 'glass.eicas', name: 'Engine and alerts display', fits: ['screen'], aspect: 4 / 3, draw(g, w, h, s) {
  grid(g, w, h);
  g.fillStyle = '#05080c'; g.fillRect(0, 0, 800, 600);
  const es = s.engines.length ? s.engines : [{}], sy = s.systems;
  const dial = (cx, cy, r, v, max, red, label, fmt, warn) => {
    const a0 = Math.PI * 0.75, span = Math.PI * 1.25, A = (x) => a0 + span * Math.max(0, Math.min(1.08, x / max));
    g.strokeStyle = '#d8dee6'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, r, a0, a0 + span); g.stroke();
    g.strokeStyle = '#ff3b30'; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, r, A(red), A(red) + 0.05); g.stroke();
    g.fillStyle = warn ? 'rgba(255,59,48,0.35)' : 'rgba(150,160,170,0.25)'; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r - 4, a0, A(v)); g.closePath(); g.fill();
    g.strokeStyle = warn ? '#ff3b30' : '#ffffff'; g.lineWidth = 4; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(A(v)) * (r - 3), cy + Math.sin(A(v)) * (r - 3)); g.stroke();
    g.fillStyle = '#000'; g.strokeStyle = '#d8dee6'; g.lineWidth = 2; g.fillRect(cx + 6, cy - r * 0.62, r * 0.95, 34); g.strokeRect(cx + 6, cy - r * 0.62, r * 0.95, 34);
    txt(g, fmt, cx + 6 + r * 0.9, cy - r * 0.62 + 18, { size: 24, align: 'right', font: MONO, color: warn ? '#ff3b30' : '#eef3f8' });
    txt(g, label, cx, cy + r * 0.55, { size: 16, align: 'center', color: '#5fd0ff' });
  };
  es.forEach((e, i) => {
    const cx = es.length > 1 ? 170 + i * 230 : 230;
    dial(cx, 130, 85, e.n1 || 0, 110, e.n1Max || 100, 'N1', (e.n1 || 0).toFixed(1), (e.n1 || 0) > (e.n1Max || 100));
    dial(cx, 330, 70, e.itt || 0, (e.ittMax || 900) * 1.1, e.ittMax || 900, e.ittLabel || 'ITT', String(Math.round(e.itt || 0)), (e.itt || 0) > (e.ittMax || 900));
    txt(g, 'FF ' + ((e.ffPph || 0) / 1000).toFixed(2) + 'K', cx, 445, { size: 18, align: 'center', font: MONO });
  });
  // configuration and alerts column
  const x = 640; g.fillStyle = '#0c1724'; g.fillRect(x - 60, 0, 220, 600);
  const line = (l, v, y, c = '#eef3f8') => { txt(g, l, x - 44, y, { size: 16, color: '#9fb3c8' }); txt(g, v, x + 146, y, { size: 22, align: 'right', font: MONO, color: c }); };
  line('FLAPS', sy.flaps.name, 40, sy.flaps.moving ? '#ffd24a' : '#eef3f8');
  if (sy.gear) { const gp = sy.gear.pos; line('GEAR', gp >= 1 ? 'DOWN' : gp <= 0 ? 'UP' : 'TRANSIT', 80, sy.gear.warn ? '#ff3b30' : gp >= 1 ? '#3cff8a' : gp > 0 ? '#ffd24a' : '#eef3f8'); }
  line('SPD BRK', sy.spoilers > 0.05 ? 'EXT' : 'RET', 120, sy.spoilers > 0.05 ? '#ffd24a' : '#eef3f8');
  line('TRIM', (sy.trim > 0.02 ? 'UP ' : sy.trim < -0.02 ? 'DN ' : '') + Math.round(Math.abs(sy.trim) * 100), 160);
  line('THR', Math.round(s.controls.throttle * 100) + '%', 200);
  const alerts = [];
  if (sy.gear && sy.gear.warn) alerts.push(['GEAR NOT DOWN', '#ff3b30']);
  if (s.air.overspeed) alerts.push(['OVERSPEED', '#ff3b30']);
  if (s.air.stall) alerts.push(['STALL', '#ff3b30']);
  if (sy.parking) alerts.push(['PARKING BRAKE', '#ffd24a']);
  if (sy.spoilers > 0.05 && !sy.onGround && s.controls.throttle > 0.6) alerts.push(['SPEED BRAKE EXT', '#ffd24a']);
  if (s.radios.xpdrWarn) alerts.push(['XPDR NOT ALT', '#ffd24a']);
  alerts.forEach(([t, c], i) => txt(g, t, x - 44, 270 + i * 32, { size: 18, color: c, weight: 700 }));
  txt(g, 'OAT ' + Math.round(s.air.oatC) + '°C', 30, 575, { size: 16, font: MONO });
  txt(g, 'GW ' + (s.vehicle.grossLb ? Math.round(s.vehicle.grossLb / 100) * 100 + ' LB' : ''), 330, 575, { size: 16, font: MONO });
} };

export const GLASS = [pfd, mfd, eicas];
