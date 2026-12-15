// The computer (slide rule) side of the E6B, drawn on a canvas. Both main scales are one logarithmic decade around
// the circle: the outer scale is on the fixed base, the inner scale on a disc that turns. Turning the disc by
// log10(a/b) of a turn puts b (inner) under a (outer), so every pair of numbers under each other has the same ratio.
//
// Windows in the disc: the airspeed window sets OAT (on the base) over pressure altitude (on the disc), which turns
// the disc by half a decade-log of temperature ratio over pressure ratio, so CAS on the inner scale sits under TAS
// (slide-rule TAS = CAS / sqrt(density ratio)). The density altitude window reads the same density ratio as an altitude.
import { pressureAtPA, sigmaAtDA, densityAltFromSigma } from './calc.js';

const D2R = Math.PI / 180;
const frac = (x) => x - Math.floor(x);
const T0 = 288.15, P0 = 29.92126;
const INK = '#e9eef3', MUTED = '#8ea2b6', ACCENT = '#66b6e0', CURSOR = '#ff6b5e', IDX = '#ffb347';
const FONT = '"Barlow Semi Condensed", "Arial Narrow", Arial, sans-serif';
const TAS_C = 180, DA_C = 0;          // where the airspeed and density altitude scales sit, degrees clockwise from the top

export class ComputerSide {
  constructor(canvas, ui) {
    this.c = canvas; this.g = canvas.getContext('2d'); this.ui = ui;
    let s = {}; try { s = JSON.parse(localStorage.getItem('e6b:comp')) || {}; } catch (e) { s = {}; }
    this.rho = isFinite(s.rho) ? s.rho : Math.log10(120 / 60);   // disc turn, decades
    this.cur = isFinite(s.cur) ? s.cur : Math.log10(30);          // cursor position, log10 of the outer value
    this.flash = 0; this.anim = null;
    this.bind(); this.resize();
  }
  save() { try { localStorage.setItem('e6b:comp', JSON.stringify({ rho: this.rho, cur: this.cur })); } catch (e) { /* private mode */ } }
  indexValue() { return 60 * 10 ** this.rho; }
  cursorOuter() { return 10 ** this.cur; }
  cursorInner() { return 10 ** (this.cur - this.rho); }
  outerOver(inner) { return inner * 10 ** this.rho; }
  tasRead() { return 'TAS = CAS × ' + (10 ** this.rho).toFixed(3); }
  daRead() { return densityAltFromSigma(10 ** (-2 * this.rho)); }
  resize() {
    const w = this.c.clientWidth || 600, dpr = Math.min(devicePixelRatio || 1, 2.5);
    this.W = w; this.c.width = Math.round(w * dpr); this.c.height = Math.round(w * dpr);
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.cx = w / 2; this.cy = w / 2; this.R = w / 2 - 2; this.Rd = this.R * 0.79;
    this.changed();
  }
  changed() { this.save(); this.draw(); this.ui.onChange(this); }
  flashDA() { this.flash = performance.now(); const tick = () => { this.draw(); if (performance.now() - this.flash < 2400) requestAnimationFrame(tick); }; tick(); }
  animate(to, ms = 700) {
    let rho = this.rho, cur = this.cur;
    if (to.idx) rho = Math.log10(to.idx / 60);
    if (to.align) rho = Math.log10(to.align[0] / to.align[1]);
    if (to.tas) { const [oat, pa] = to.tas; rho = 0.5 * Math.log10(((oat + 273.15) / T0) / (pressureAtPA(pa) / P0)); }
    if (to.cur) cur = Math.log10(to.cur);
    // turn the short way: the disc's position only matters modulo one decade, but keep rho's decade as given
    const from = { rho: this.rho, cur: this.cur }, t0 = performance.now(), id = this.anim = {};
    let dR = rho - from.rho; const visR = frac(dR + 0.5) - 0.5;
    let dC = cur - from.cur; const visC = frac(dC + 0.5) - 0.5;
    const step = (now) => {
      if (this.anim !== id) return;
      const u = Math.min(1, (now - t0) / ms), e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
      // animate the visible (short) path, land exactly on the requested values
      this.rho = u < 1 ? from.rho + visR * e : rho; this.cur = u < 1 ? from.cur + visC * e : cur;
      this.changed();
      if (u < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  bind() {
    const c = this.c;
    const local = (e) => { const r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) * this.W / r.width - this.cx, y: (e.clientY - r.top) * this.W / r.height - this.cy }; };
    const ang = (p) => Math.atan2(p.x, -p.y) / (2 * Math.PI);    // turns, clockwise from the top
    let drag = null;
    c.addEventListener('pointerdown', (e) => {
      const p = local(e); this.anim = null;
      drag = { mode: Math.hypot(p.x, p.y) < this.Rd ? 'disc' : 'cursor', a: ang(p) };
      if (drag.mode === 'cursor') { this.cur = Math.floor(this.cur) + frac(ang(p)); this.changed(); }
      c.setPointerCapture(e.pointerId); c.classList.add('dragging');
    });
    c.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const a = ang(local(e)), d = frac(a - drag.a + 0.5) - 0.5; drag.a = a;
      if (drag.mode === 'disc') this.rho += d; else this.cur += d;
      this.changed();
    });
    const up = () => { drag = null; c.classList.remove('dragging'); };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', (e) => {
      e.preventDefault(); const p = local(e), d = Math.sign(e.deltaY) * (e.shiftKey ? 0.01 : 0.002);
      if (Math.hypot(p.x, p.y) < this.Rd) this.rho += d; else this.cur += d;
      this.changed();
    }, { passive: false });
  }

  // tick pattern for one decade, 10 to 100: [value, size 0..3, label?]
  static ticks() {
    if (this._t) return this._t;
    const t = [], lab = new Set([10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 22, 24, 25, 26, 28, 30, 32, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95]);
    for (let v = 100; v < 1000; v++) {           // tenths, as integers
      const x = v / 10;
      if (x < 20) t.push([x, v % 10 === 0 ? 3 : v % 5 === 0 ? 2 : 1, v % 10 === 0 && lab.has(x)]);
      else if (x < 50) { if (v % 5 === 0) t.push([x, v % 10 === 0 ? (v % 50 === 0 ? 3 : 2) : 1, v % 10 === 0 && lab.has(x)]); }
      else if (v % 10 === 0) t.push([x, v % 50 === 0 ? 3 : 1.5, lab.has(x)]);
    }
    return (this._t = t);
  }
  draw() {
    const g = this.g, W = this.W, cx = this.cx, cy = this.cy, R = this.R, Rd = this.Rd;
    g.clearRect(0, 0, W, W);
    g.save(); g.translate(cx, cy);
    // base
    g.fillStyle = '#16212e'; g.beginPath(); g.arc(0, 0, R, 0, 2 * Math.PI); g.fill(); g.strokeStyle = '#2d4258'; g.lineWidth = 1.5; g.stroke();
    const at = (turns, r) => { const a = turns * 2 * Math.PI; return [Math.sin(a) * r, -Math.cos(a) * r]; };
    const radial = (turns, r0, r1) => { const [x0, y0] = at(turns, r0), [x1, y1] = at(turns, r1); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
    const text = (s, turns, r, size, weight = 600, color = INK) => { g.save(); g.rotate(turns * 2 * Math.PI); g.fillStyle = color; g.font = `${weight} ${size}px ${FONT}`; g.fillText(s, 0, -r); g.restore(); };
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const fs = Math.max(8.5, W * 0.022), unit = R * 0.045;
    // outer scale (fixed)
    g.strokeStyle = INK;
    for (const [x, size, label] of ComputerSide.ticks()) {
      const t = Math.log10(x / 10); g.lineWidth = size >= 3 ? 1.4 : 0.8;
      radial(t, Rd, Rd + unit * (size >= 3 ? 1.6 : size >= 2 ? 1.1 : 0.65));
      if (label) text(String(x), t, Rd + unit * 2.6, fs, x === 10 ? 700 : 600);
    }
    for (const [name, v] of [['NAUT', 66], ['STAT', 76], ['KM', 12.2]]) {
      const t = Math.log10(v / 10); g.strokeStyle = ACCENT; g.lineWidth = 1.6; radial(t, Rd, R - 2);
      text(name, t + 0.012, R - unit * 0.9, fs * 0.72, 700, ACCENT);
    }
    // disc
    g.save(); g.rotate(this.rho * 2 * Math.PI);
    g.fillStyle = '#0f1a26'; g.beginPath(); g.arc(0, 0, Rd, 0, 2 * Math.PI); g.fill(); g.strokeStyle = '#3a536c'; g.lineWidth = 1.2; g.stroke();
    g.strokeStyle = INK;
    for (const [x, size, label] of ComputerSide.ticks()) {
      const t = Math.log10(x / 10); g.lineWidth = size >= 3 ? 1.4 : 0.8;
      radial(t, Rd, Rd - unit * (size >= 3 ? 1.6 : size >= 2 ? 1.1 : 0.65));
      if (label && x !== 60) text(String(x), t, Rd - unit * 2.5, fs, 600);
    }
    // speed index and seconds index
    { const t = Math.log10(6); g.fillStyle = IDX; const [x0, y0] = at(t, Rd - 1), [xa, ya] = at(t - 0.008, Rd - unit * 3.2), [xb, yb] = at(t + 0.008, Rd - unit * 3.2);
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(xa, ya); g.lineTo(xb, yb); g.closePath(); g.fill(); text('60', t, Rd - unit * 4.1, fs * 1.05, 700, IDX); }
    { const t = Math.log10(3.6); g.strokeStyle = IDX; g.lineWidth = 1.6; radial(t, Rd, Rd - unit * 3); text('SEC', t, Rd - unit * 3.8, fs * 0.72, 700, IDX); }
    // hours ring
    const hrs = [[10, '1:40'], [12, '2:00'], [15, '2:30'], [18, '3:00'], [21, '3:30'], [24, '4:00'], [30, '5:00'], [36, '6:00'], [42, '7:00'], [48, '8:00'], [54, '9:00'], [70, '1:10'], [80, '1:20'], [90, '1:30']];
    for (const [m, s] of hrs) text(s, Math.log10(m / 10), Rd - unit * 4.6, fs * 0.78, 500, MUTED);
    // airspeed window: a slot in the disc over the PA arc; the base's temperature scale shows through it
    const rw0 = R * 0.5, rw1 = R * 0.62, rMid = (rw0 + rw1) / 2;
    const paTurn = (pa) => (TAS_C / 360) + 0.5 * Math.log10(pressureAtPA(pa) / P0);
    const daTurn = (da) => (DA_C / 360) - 0.5 * Math.log10(sigmaAtDA(da));
    g.restore();
    // windows are cut through the disc: draw the base's scales clipped to the window shapes (which turn with the disc)
    const rt = this.rho;
    const slot = (t0, t1, r0, r1) => { g.beginPath(); g.arc(0, 0, r1, (t0 + rt) * 2 * Math.PI - Math.PI / 2, (t1 + rt) * 2 * Math.PI - Math.PI / 2); g.arc(0, 0, r0, (t1 + rt) * 2 * Math.PI - Math.PI / 2, (t0 + rt) * 2 * Math.PI - Math.PI / 2, true); g.closePath(); };
    // airspeed window: fixed temperature scale in the outer half of the slot
    g.save(); slot(paTurn(52000) - 0.015, paTurn(-2000) + 0.02, rw0, rw1); g.fillStyle = '#1d2a39'; g.fill(); g.clip();
    g.strokeStyle = INK;
    for (let T = -70; T <= 60; T += 5) {
      const t = TAS_C / 360 + 0.5 * Math.log10((T + 273.15) / T0); g.lineWidth = T % 10 === 0 ? 1.2 : 0.7;
      radial(t, rw1, rw1 - unit * (T % 10 === 0 ? 1.1 : 0.6));
      if (T % 20 === 0) text(String(T), t, rw1 - unit * 1.9, fs * 0.8, 600);
    }
    g.restore();
    // pressure altitude marks on the disc, along the inner edge of the slot
    g.save(); g.rotate(rt * 2 * Math.PI); g.strokeStyle = ACCENT;
    for (let pa = -2000; pa <= 50000; pa += 1000) {
      const t = paTurn(pa); g.lineWidth = pa % 5000 === 0 ? 1.3 : 0.7;
      radial(t, rw0, rw0 + unit * (pa % 5000 === 0 ? 1.2 : 0.7));
      if (pa % 5000 === 0) text(String(pa / 1000), t, rw0 - unit * 0.9, fs * 0.75, 600, ACCENT);
    }
    text('°C OVER PRESS ALT (1000 FT)', paTurn(30000), rw0 - unit * 2.3, fs * 0.62, 600, MUTED);
    g.restore();
    // density altitude window: base's DA scale, read at an index on the disc
    const rd0 = R * 0.3, rd1 = R * 0.42;
    g.save(); slot(-0.07, 0.07, rd0, rd1); g.fillStyle = '#1d2a39'; g.fill(); g.clip();
    g.strokeStyle = INK;
    for (let da = -4000; da <= 60000; da += 1000) {
      const t = daTurn(da); g.lineWidth = da % 5000 === 0 ? 1.2 : 0.7;
      radial(t, rd1, rd1 - unit * (da % 5000 === 0 ? 1.1 : 0.6));
      if (da % 5000 === 0) text(String(da / 1000), t, rd1 - unit * 1.9, fs * 0.8, 600);
    }
    g.restore();
    g.save(); g.rotate(rt * 2 * Math.PI);
    const fl = performance.now() - this.flash < 2400 ? 0.5 + 0.5 * Math.sin((performance.now() - this.flash) / 120) : 0;
    g.strokeStyle = IDX; g.lineWidth = 2 + fl * 2; radial(DA_C / 360, rd0 - 2, rd1);
    text('DENSITY ALT (1000 ft)', 0, rd0 - unit * 1.1, fs * 0.62, 600, MUTED);
    g.restore();
    // cursor (hairline)
    g.strokeStyle = CURSOR; g.lineWidth = 1.4; radial(frac(this.cur), R * 0.12, R - 1);
    g.fillStyle = CURSOR; { const [x, y] = at(frac(this.cur), R - 5); g.beginPath(); g.arc(x, y, 4, 0, 2 * Math.PI); g.fill(); }
    // grommet
    g.fillStyle = '#b8c4cf'; g.beginPath(); g.arc(0, 0, 6, 0, 2 * Math.PI); g.fill(); g.fillStyle = '#0b141f'; g.beginPath(); g.arc(0, 0, 2.5, 0, 2 * Math.PI); g.fill();
    g.restore();
  }
}
