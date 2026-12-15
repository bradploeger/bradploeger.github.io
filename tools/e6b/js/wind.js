// The wind side of the E6B, drawn on a canvas: a fixed frame with the TRUE INDEX and a variation scale, a face that
// turns (compass rose around a clear window with the grommet at its center), and a grid card that slides under it.
// The grid's speed arcs are circles around one point far below the grommet; its drift lines are rays from that
// point, so the geometry is the real wind triangle. Pencil dots are drawn on the face and turn with it.
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const norm360 = (a) => ((a % 360) + 360) % 360;
const GRIDS = { low: { span: 45, minor: 2, label: 10, max: 400 }, high: { span: 180, minor: 10, label: 50, max: 2400 } };
const INK = '#e9eef3', MUTED = '#8ea2b6', GRID = '#5d9fd0', GRID_MINOR = 'rgba(93,159,208,0.38)', PENCIL = '#ffb347';
const FONT = '"Barlow Semi Condensed", "Arial Narrow", Arial, sans-serif';

export class WindSide {
  constructor(canvas, ui) {
    this.c = canvas; this.g = canvas.getContext('2d'); this.ui = ui;
    let s = {}; try { s = JSON.parse(localStorage.getItem('e6b:wind')) || {}; } catch (e) { s = {}; }
    this.rot = s.rot ?? 0; this.spd = s.spd ?? 120; this.grid = GRIDS[s.grid] ? s.grid : 'low';
    this.dots = Array.isArray(s.dots) ? s.dots : [];      // { b: compass bearing on the face, r: fraction of the window radius }
    this.pencil = false; this.flash = 0; this.anim = null;
    this.bind(); this.resize();
  }
  save() { try { localStorage.setItem('e6b:wind', JSON.stringify({ rot: this.rot, spd: this.spd, grid: this.grid, dots: this.dots })); } catch (e) { /* private mode */ } }
  get k() { return this.Rf / GRIDS[this.grid].span; }  // px per knot
  resize() {
    const w = this.c.clientWidth || 600, dpr = Math.min(devicePixelRatio || 1, 2.5);
    this.W = w; this.c.width = Math.round(w * dpr); this.c.height = Math.round(w * dpr);
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.cx = w / 2; this.cy = w / 2; this.Rb = w / 2 - 2; this.Rc = this.Rb * 0.86; this.Rf = this.Rb * 0.68;
    this.draw();
  }
  changed() { this.rot = norm360(this.rot); this.spd = Math.max(0, Math.min(GRIDS[this.grid].max, this.spd)); this.save(); this.draw(); this.ui.onChange(this); }
  setGrid(g) { if (g === this.grid) return; this.grid = g; this.changed(); }
  setPencil(on) { this.pencil = on; this.c.classList.toggle('pencil', on); this.ui.onChange(this); }
  erase() { this.dots = []; this.changed(); }
  // a dot at a screen bearing from straight up (0 = up) and a distance in knots on the current grid
  addDot(screenBearing, kt) { this.dots.push({ b: norm360(this.rot + screenBearing), r: kt * this.k / this.Rf }); this.changed(); }
  dotScreen(d) { const a = (d.b - this.rot) * D2R, r = d.r * this.Rf; return { x: Math.sin(a) * r, y: Math.cos(a) * r }; }   // up-positive, from the grommet
  // grid speed under the grommet that puts the last dot on a given speed arc
  speedToPutDotOn(arc) {
    const d = this.dots[this.dots.length - 1]; if (!d) return this.spd;
    const p = this.dotScreen(d), dx = p.x / this.k, dy = p.y / this.k;
    return Math.sqrt(Math.max(0, arc * arc - dx * dx)) - dy;
  }
  dotReading(d) {
    const p = this.dotScreen(d), dx = p.x / this.k, dy = p.y / this.k + this.spd;
    return { arc: Math.hypot(dx, dy), drift: Math.atan2(dx, dy) * R2D };
  }
  highlight() { this.flash = performance.now(); const tick = () => { this.draw(); if (performance.now() - this.flash < 2400) requestAnimationFrame(tick); }; tick(); }
  animate(to, ms = 650) {
    const from = { rot: this.rot, spd: this.spd }, t0 = performance.now();
    let dRot = to.rot != null ? ((to.rot - from.rot) % 360 + 540) % 360 - 180 : 0;
    const dSpd = to.spd != null ? to.spd - from.spd : 0;
    const id = this.anim = {};
    const step = (now) => {
      if (this.anim !== id) return;
      const u = Math.min(1, (now - t0) / ms), e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
      this.rot = from.rot + dRot * e; this.spd = from.spd + dSpd * e; this.changed();
      if (u < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  bind() {
    const c = this.c;
    const local = (e) => { const r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) * this.W / r.width - this.cx, y: (e.clientY - r.top) * this.W / r.height - this.cy }; };
    let drag = null;
    c.addEventListener('pointerdown', (e) => {
      const p = local(e), r = Math.hypot(p.x, p.y);
      this.anim = null;
      drag = { p, start: p, mode: r > this.Rf ? 'ring' : 'grid', moved: false, a: Math.atan2(p.x, -p.y) };
      c.setPointerCapture(e.pointerId); c.classList.add('dragging');
    });
    c.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const p = local(e);
      if (Math.hypot(p.x - drag.start.x, p.y - drag.start.y) > 5) drag.moved = true;
      if (drag.mode === 'ring') {
        const a = Math.atan2(p.x, -p.y); let d = (a - drag.a) * R2D; d = ((d + 540) % 360) - 180;
        this.rot -= d; drag.a = a;
      } else if (!this.pencil) {
        this.spd += (p.y - drag.p.y) / this.k;
      }
      drag.p = p; this.changed();
    });
    const up = () => {
      if (drag && !drag.moved && drag.mode === 'grid' && this.pencil) {
        const p = drag.start;
        const hit = this.dots.findIndex((d) => { const s = this.dotScreen(d); return Math.hypot(s.x - p.x, -s.y - p.y) < 12; });
        if (hit >= 0) this.dots.splice(hit, 1);
        else this.dots.push({ b: norm360(this.rot + Math.atan2(p.x, -p.y) * R2D), r: Math.hypot(p.x, p.y) / this.Rf });
        this.changed();
      }
      drag = null; c.classList.remove('dragging');
    };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', (e) => {
      e.preventDefault(); const p = local(e);
      if (Math.hypot(p.x, p.y) > this.Rf) this.rot += Math.sign(e.deltaY) * (e.shiftKey ? 10 : 1);
      else this.spd -= Math.sign(e.deltaY) * GRIDS[this.grid].minor / 2 * (e.shiftKey ? 5 : 1);
      this.changed();
    }, { passive: false });
  }

  draw() {
    const g = this.g, W = this.W, cx = this.cx, cy = this.cy, Rb = this.Rb, Rc = this.Rc, Rf = this.Rf;
    g.clearRect(0, 0, W, W);
    // frame
    g.fillStyle = '#16212e'; g.beginPath(); g.arc(cx, cy, Rb, 0, 2 * Math.PI); g.fill();
    g.strokeStyle = '#2d4258'; g.lineWidth = 1.5; g.stroke();
    this.drawGrid();
    this.drawFace();
    // TRUE INDEX and variation scale on the frame (east on the left: magnetic = true − east)
    const rI = Rc + (Rb - Rc) * 0.08;
    g.save(); g.translate(cx, cy);
    g.fillStyle = PENCIL; g.beginPath(); g.moveTo(0, -rI); g.lineTo(-7, -Rb + 4); g.lineTo(7, -Rb + 4); g.closePath(); g.fill();
    g.strokeStyle = INK; g.fillStyle = MUTED; g.lineWidth = 1; g.font = `600 ${Math.max(8, W * 0.016)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let v = -30; v <= 30; v++) {
      if (!v) continue;
      const a = v * D2R, len = v % 10 === 0 ? 9 : v % 5 === 0 ? 6 : 3.5;
      g.beginPath(); g.moveTo(Math.sin(a) * rI, -Math.cos(a) * rI); g.lineTo(Math.sin(a) * (rI + len), -Math.cos(a) * (rI + len)); g.stroke();
      if (v % 10 === 0) { const rr = rI + 16; g.fillText(Math.abs(v), Math.sin(a) * rr, -Math.cos(a) * rr); }
    }
    g.fillStyle = MUTED; g.font = `600 ${Math.max(8, W * 0.017)}px ${FONT}`;
    const lab = (t, deg) => { const a = deg * D2R, rr = (Rb + Rc) / 2 + 3; g.save(); g.rotate(a); g.fillText(t, 0, -rr); g.restore(); };
    lab('VAR EAST', -44); lab('VAR WEST', 44); g.fillStyle = PENCIL; lab('TRUE INDEX', 0.001);
    g.restore();
    // readout
    g.fillStyle = MUTED; g.font = `500 ${Math.max(10, W * 0.022)}px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    const last = this.dots[this.dots.length - 1];
    g.fillText(`Grommet on ${Math.round(this.spd)} kt`, 8, W - 8 - (last ? W * 0.028 : 0));
    if (last) { const r = this.dotReading(last); g.fillStyle = PENCIL; g.fillText(`Dot: ${Math.abs(r.drift).toFixed(1)}° ${r.drift < 0 ? 'left' : 'right'}, on the ${Math.round(r.arc)} kt arc`, 8, W - 8); }
  }
  drawGrid() {
    const g = this.g, cx = this.cx, cy = this.cy, Rf = this.Rf, k = this.k, G = GRIDS[this.grid], W = this.W;
    g.save(); g.beginPath(); g.arc(cx, cy, Rf, 0, 2 * Math.PI); g.clip();
    g.fillStyle = '#0b141f'; g.fillRect(cx - Rf, cy - Rf, 2 * Rf, 2 * Rf);
    const ox = cx, oy = cy + this.spd * k;                  // the grid's zero-speed point
    const lo = Math.max(G.minor, Math.floor((this.spd - Rf / k) / G.minor) * G.minor), hi = this.spd + Rf / k * 1.05;
    // drift lines
    for (let d = -45; d <= 45; d++) {
      const a = d * D2R, L = hi * k + 10;
      g.strokeStyle = d === 0 ? GRID : d % 5 === 0 ? GRID : GRID_MINOR; g.lineWidth = d === 0 ? 1.8 : d % 5 === 0 ? 1.1 : 0.7;
      g.beginPath(); g.moveTo(ox + Math.sin(a) * Math.max(0, lo - G.minor) * k, oy - Math.cos(a) * Math.max(0, lo - G.minor) * k); g.lineTo(ox + Math.sin(a) * L, oy - Math.cos(a) * L); g.stroke();
    }
    // speed arcs
    for (let s = lo; s <= hi; s += G.minor) {
      const major = s % G.label === 0;
      g.strokeStyle = major ? GRID : GRID_MINOR; g.lineWidth = major ? 1.2 : 0.7;
      g.beginPath(); g.arc(ox, oy, s * k, -Math.PI / 2 - 46 * D2R, -Math.PI / 2 + 46 * D2R); g.stroke();
    }
    // labels: speeds on the centerline, drift angles along an arc near the top of the window
    g.font = `600 ${Math.max(9, W * 0.02)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let s = Math.ceil(lo / G.label) * G.label; s <= hi; s += G.label) {
      const y = oy - s * k; if (Math.abs(y - cy) > Rf - 6) continue;
      g.fillStyle = '#0b141f'; g.fillRect(ox - 16, y - 8, 32, 16); g.fillStyle = INK; g.fillText(s, ox, y);
    }
    const sLab = this.spd + (Rf * 0.82) / k;
    g.fillStyle = MUTED; g.font = `500 ${Math.max(8, W * 0.016)}px ${FONT}`;
    for (let d = -40; d <= 40; d += 5) {
      if (!d) continue;
      const a = d * D2R, x = ox + Math.sin(a) * sLab * k, y = oy - Math.cos(a) * sLab * k;
      if (Math.hypot(x - cx, y - cy) > Rf - 8) continue;
      g.fillText(Math.abs(d), x, y);
    }
    g.restore();
  }
  drawFace() {
    const g = this.g, cx = this.cx, cy = this.cy, Rc = this.Rc, Rf = this.Rf, W = this.W;
    // compass ring (turns with the face)
    g.save(); g.translate(cx, cy);
    g.fillStyle = '#0f1a26';
    g.beginPath(); g.arc(0, 0, Rc, 0, 2 * Math.PI); g.arc(0, 0, Rf, 0, 2 * Math.PI, true); g.fill('evenodd');
    g.strokeStyle = '#3a536c'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, Rc, 0, 2 * Math.PI); g.stroke(); g.beginPath(); g.arc(0, 0, Rf, 0, 2 * Math.PI); g.stroke();
    g.rotate(-this.rot * D2R);
    g.strokeStyle = INK; g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
    const fs = Math.max(9, W * 0.024);
    for (let h = 0; h < 360; h++) {
      const a = h * D2R, len = h % 10 === 0 ? Rc * 0.06 : h % 5 === 0 ? Rc * 0.04 : Rc * 0.022;
      g.lineWidth = h % 10 === 0 ? 1.3 : 0.8;
      g.beginPath(); g.moveTo(Math.sin(a) * Rc, -Math.cos(a) * Rc); g.lineTo(Math.sin(a) * (Rc - len), -Math.cos(a) * (Rc - len)); g.stroke();
      if (h % 10 === 0) {
        g.save(); g.rotate(a); g.font = `${h % 90 === 0 ? 700 : 600} ${fs}px ${FONT}`;
        g.fillText(h === 0 ? '360' : String(h), 0, -(Rc - Rc * 0.06 - fs * 0.8)); g.restore();
      }
    }
    // inner ring of ticks at the window edge, every 5°
    g.strokeStyle = MUTED; g.lineWidth = 0.8;
    for (let h = 0; h < 360; h += 5) { const a = h * D2R; g.beginPath(); g.moveTo(Math.sin(a) * Rf, -Math.cos(a) * Rf); g.lineTo(Math.sin(a) * (Rf + 5), -Math.cos(a) * (Rf + 5)); g.stroke(); }
    g.restore();
    // centerline and grommet
    g.strokeStyle = 'rgba(233,238,243,0.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx, cy - Rf); g.lineTo(cx, cy + Rf); g.stroke();
    g.fillStyle = '#b8c4cf'; g.beginPath(); g.arc(cx, cy, 6, 0, 2 * Math.PI); g.fill();
    g.fillStyle = '#0b141f'; g.beginPath(); g.arc(cx, cy, 2.5, 0, 2 * Math.PI); g.fill();
    // pencil dots
    const fl = performance.now() - this.flash < 2400 ? 0.5 + 0.5 * Math.sin((performance.now() - this.flash) / 120) : 0;
    this.dots.forEach((d, i) => {
      const p = this.dotScreen(d), x = cx + p.x, y = cy - p.y;
      g.strokeStyle = PENCIL; g.fillStyle = PENCIL; g.lineWidth = 2;
      g.beginPath(); g.arc(x, y, 3.2, 0, 2 * Math.PI); g.fill();
      g.beginPath(); g.arc(x, y, 8 + fl * 6, 0, 2 * Math.PI); g.stroke();
      if (fl && i === this.dots.length - 1) { g.setLineDash([4, 4]); g.beginPath(); g.moveTo(cx, cy); g.lineTo(x, y); g.stroke(); g.setLineDash([]); }
    });
  }
}
