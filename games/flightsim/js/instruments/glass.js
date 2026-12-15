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
  txt(g, 'TAS ' + Math.round(s.air.tasKt) + ' KT', 85, 460, { size: 15, align: 'center', font: MONO });
  // ---- altitude tape (right) and vertical speed
  tape(g, 640, 60, 110, 380, s.air.altFt, 'alt');
  g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(752, 90, 40, 320);
  const vy = Math.max(-1, Math.min(1, s.air.vsFpm / 2000)) * 150; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(752, 250); g.lineTo(790, 250 - vy); g.stroke();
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
  txt(g, 'OAT ' + Math.round(s.air.oatC) + '°C', 20, 585, { size: 15, font: MONO });
  txt(g, 'XPDR ' + s.radios.xpdr, 780, 585, { size: 15, font: MONO, align: 'right', color: s.radios.xpdrWarn ? '#ff5b4f' : '#eef3f8' });
  if (s.env.wind) txt(g, 'WIND ' + pad3(s.env.wind.dir) + '°/' + Math.round(s.env.wind.kt), 20, 560, { size: 15, font: MONO, color: '#5fd0ff' });
  if (s.air.stall) txt(g, 'STALL', 400, 380, { size: 34, color: '#ff5b4f', align: 'center', weight: 700 });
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
  bar('RPM', e.rpm || 0, (e.rpmMax || 2700) * 1.1, 60, String(Math.round((e.rpm || 0) / 10) * 10), (e.rpm || 0) > (e.rpmMax || 2700) + 20);
  bar('% POWER', e.powerPct || 0, 100, 120, Math.round(e.powerPct || 0) + '%');
  bar('MAN IN', e.mapInHg || 0, 32, 180, (e.mapInHg || 0).toFixed(1));
  bar('THROTTLE', s.controls.throttle, 1, 240, Math.round(s.controls.throttle * 100) + '%');
  txt(g, 'FLAPS', 14, 320, { size: 15, color: '#9fb3c8' }); txt(g, sy.flaps.name, 186, 320, { size: 20, align: 'right', font: MONO, color: sy.flaps.moving ? '#ffd24a' : '#eef3f8' });
  txt(g, 'TRIM', 14, 356, { size: 15, color: '#9fb3c8' }); txt(g, (sy.trim > 0.02 ? 'UP ' : sy.trim < -0.02 ? 'DN ' : '') + Math.round(Math.abs(sy.trim) * 100), 186, 356, { size: 20, align: 'right', font: MONO });
  txt(g, 'BRAKES', 14, 392, { size: 15, color: '#9fb3c8' }); txt(g, sy.parking ? 'PARK' : sy.brakes ? 'ON' : 'OFF', 186, 392, { size: 20, align: 'right', font: MONO, color: sy.parking || sy.brakes ? '#ffd24a' : '#eef3f8' });
  txt(g, 'G', 14, 440, { size: 15, color: '#9fb3c8' }); txt(g, s.air.g.toFixed(1), 186, 440, { size: 20, align: 'right', font: MONO });
  txt(g, 'GS', 14, 476, { size: 15, color: '#9fb3c8' }); txt(g, Math.round(s.air.gsKt) + ' KT', 186, 476, { size: 20, align: 'right', font: MONO });
  txt(g, 'AGL', 14, 512, { size: 15, color: '#9fb3c8' }); txt(g, s.air.aglFt < 2500 ? String(Math.round(s.air.aglFt / 10) * 10) : '—', 186, 512, { size: 20, align: 'right', font: MONO });
} };

export const GLASS = [pfd, mfd];
