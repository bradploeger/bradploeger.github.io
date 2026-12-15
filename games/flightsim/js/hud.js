// The 2D overlay drawn over the 3D view from the sim state: a primary flight display strip (attitude, speed and
// altitude tapes, heading), engine and configuration, airspace and traffic, and messages. In the cockpit view with a
// 3D panel only the airspace, info and messages are drawn (`panelInside`).
const FONT = '"Barlow Semi Condensed", "Arial Narrow", Arial, sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace';
const R2D = 180 / Math.PI;
const pad3 = (n) => String(Math.round(n) % 360 || 360).padStart(3, '0');

export class Hud {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.t = 0; }
  resize() { const d = Math.min(2, devicePixelRatio || 1); this.c.width = innerWidth * d; this.c.height = innerHeight * d; this.dpr = d; }
  draw(state, dt, { strip = true } = {}) {
    this.t += dt;
    const s = state && view(state);
    const g = this.g, d = this.dpr, W = this.c.width / d, H = this.c.height / d;
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    if (!s) return;
    const scale = Math.min(1.15, Math.max(0.62, Math.min(W / 1100, H / 760)));
    if (strip) { g.save(); g.translate(W / 2, H - 12 * scale); g.scale(scale, scale); this.pfd(g, s); g.restore(); }
    this.top(g, s, W);
    this.messages(g, s, W, H);
  }
  box(g, x, y, w, h, a = 0.62) { g.fillStyle = `rgba(6,12,20,${a})`; g.beginPath(); g.roundRect(x, y, w, h, 6); g.fill(); }
  text(g, t, x, y, { size = 14, color = '#e6eef8', align = 'left', font = FONT, weight = 600 } = {}) { g.font = `${weight} ${size}px ${font}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, x, y); }

  pfd(g, s) {
    // layout around (0, 0) = bottom center
    const AW = 300, AH = 220, ax = -AW / 2, ay = -AH - 58;
    this.box(g, -400, ay - 14, 840, AH + 66, 0.55);
    // ---- attitude
    g.save(); g.beginPath(); g.roundRect(ax, ay, AW, AH, 8); g.clip();
    g.translate(0, ay + AH / 2); g.rotate(-s.bank);
    const ppd = 5;                                   // pixels per degree of pitch
    const py = s.pitch * R2D * ppd;
    g.fillStyle = '#2f7dd1'; g.fillRect(-400, -800 + py, 800, 800);
    g.fillStyle = '#7a5530'; g.fillRect(-400, py, 800, 800);
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(-400, py); g.lineTo(400, py); g.stroke();
    g.lineWidth = 1.5;
    for (let p = -30; p <= 30; p += 2.5) {
      if (!p) continue; const y = py - p * ppd, w = p % 10 === 0 ? 60 : p % 5 === 0 ? 34 : 14;
      g.beginPath(); g.moveTo(-w / 2, y); g.lineTo(w / 2, y); g.stroke();
      if (p % 10 === 0) { this.text(g, String(Math.abs(p)), -w / 2 - 14, y, { size: 12, align: 'center' }); this.text(g, String(Math.abs(p)), w / 2 + 14, y, { size: 12, align: 'center' }); }
    }
    g.restore();
    // bank scale
    g.save(); g.translate(0, ay + AH / 2);
    g.strokeStyle = '#fff'; g.lineWidth = 2;
    for (const b of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) { const a = (b - 90) / R2D, r0 = 96, r1 = b % 30 === 0 ? 108 : 102; g.beginPath(); g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); g.stroke(); }
    g.rotate(-s.bank); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -95); g.lineTo(-7, -84); g.lineTo(7, -84); g.fill();
    // slip/skid
    g.fillRect(-7 + Math.max(-14, Math.min(14, s.slip * 90)), -81, 14, 4);
    g.restore();
    // airplane symbol
    g.save(); g.translate(0, ay + AH / 2); g.fillStyle = '#ffd21f'; g.strokeStyle = '#000'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(-70, 0); g.lineTo(-28, 0); g.lineTo(-20, 8); g.lineTo(-30, 4); g.lineTo(-70, 4); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(70, 0); g.lineTo(28, 0); g.lineTo(20, 8); g.lineTo(30, 4); g.lineTo(70, 4); g.closePath(); g.fill(); g.stroke();
    g.fillRect(-3, -3, 6, 6); g.restore();
    // flight path marker (where the aircraft is actually going)
    if (s.ias > 20) {
      g.save(); g.beginPath(); g.roundRect(ax, ay, AW, AH, 8); g.clip(); g.translate(0, ay + AH / 2); g.rotate(-s.bank);
      const fx = Math.max(-130, Math.min(130, s.fpmX * R2D * ppd)), fy = Math.max(-100, Math.min(100, -s.fpmY * R2D * ppd));
      g.strokeStyle = '#3cff8a'; g.lineWidth = 2; g.beginPath(); g.arc(fx, fy, 7, 0, Math.PI * 2); g.moveTo(fx - 16, fy); g.lineTo(fx - 7, fy); g.moveTo(fx + 7, fy); g.lineTo(fx + 16, fy); g.moveTo(fx, fy - 7); g.lineTo(fx, fy - 14); g.stroke(); g.restore();
    }
    // ---- course deviation (NAV or GPS) along the bottom of the attitude display, glide path on its right edge
    if (s.nav) {
      const n = s.nav, cyb = ay + AH - 36, col = n.src === 'GPS' ? '#e066e4' : '#3cff8a';
      g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(-110, cyb - 9, 220, 18);
      g.fillStyle = '#fff'; for (let i = -2; i <= 2; i++) if (i) { g.beginPath(); g.arc(i * 44, cyb, 3, 0, Math.PI * 2); g.fill(); }
      g.fillRect(-1, cyb - 8, 2, 16);
      if (n.needle != null) { g.fillStyle = col; g.fillRect(n.needle * 88 - 3, cyb - 8, 6, 16); }
      else if (n.src !== 'GPS') this.text(g, 'NO SIGNAL', 0, cyb, { size: 11, color: '#ff5b4f', align: 'center' });
      if (n.toFrom) this.text(g, n.toFrom, 96, cyb, { size: 11, color: col, align: 'center', weight: 700 });
      if (n.gsNeedle != null) {
        const gx = ax + AW - 14; g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(gx - 8, ay + AH / 2 - 70, 16, 140);
        g.fillStyle = '#fff'; for (let i = -2; i <= 2; i++) if (i) { g.beginPath(); g.arc(gx, ay + AH / 2 + i * 28, 3, 0, Math.PI * 2); g.fill(); }
        const yy = ay + AH / 2 - n.gsNeedle * 56;
        g.fillStyle = col; g.beginPath(); g.moveTo(gx, yy - 7); g.lineTo(gx + 6, yy); g.lineTo(gx, yy + 7); g.lineTo(gx - 6, yy); g.closePath(); g.fill();
      }
      // source and numbers above the display
      this.box(g, -230, ay - 46, 460, 26, 0.6);
      this.text(g, n.line, 0, ay - 33, { size: 14, color: col, align: 'center', font: MONO, weight: 600 });
    }
    // ---- speed tape
    this.tape(g, ax - 86, ay, 76, AH, s.ias, 10, 4, (v) => String(v), s.speedBands, 'left');
    this.text(g, 'IAS KT', ax - 48, ay - 6, { size: 11, color: '#9fb3c8', align: 'center' });
    this.text(g, 'GS ' + Math.round(s.gs), ax - 48, ay + AH + 12, { size: 12, color: '#c8d6e6', align: 'center' });
    // ---- altitude tape
    this.tape(g, ax + AW + 10, ay, 86, AH, s.altFt, 100, 0.4, (v) => String(v), null, 'right');
    this.text(g, 'ALT FT', ax + AW + 53, ay - 6, { size: 11, color: '#9fb3c8', align: 'center' });
    this.text(g, s.baro.toFixed(2) + ' IN', ax + AW + 53, ay + AH + 12, { size: 12, color: '#5fd0ff', align: 'center' });
    // vertical speed
    const vsx = ax + AW + 104;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(vsx, ay + 20, 26, AH - 40);
    const vy = Math.max(-1, Math.min(1, s.vs / 2000)) * (AH / 2 - 24);
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(vsx, ay + AH / 2); g.lineTo(vsx + 22, ay + AH / 2 - vy); g.stroke();
    this.text(g, (s.vs >= 0 ? '+' : '') + Math.round(s.vs / 10) * 10, vsx + 13, ay + 10, { size: 11, align: 'center', font: MONO, weight: 500 });
    // ---- heading tape
    const hy = ay + AH + 8, hw = AW;
    g.save(); g.beginPath(); g.rect(ax, hy, hw, 30); g.clip();
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(ax, hy, hw, 30);
    const ppdH = 4;
    for (let h = Math.floor(s.hdg / 5) * 5 - 40; h <= s.hdg + 40; h += 5) {
      const x = (h - s.hdg) * ppdH; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, hy); g.lineTo(x, hy + (h % 10 === 0 ? 10 : 6)); g.stroke();
      if (h % 30 === 0) { const n = ((h % 360) + 360) % 360; this.text(g, ({ 0: 'N', 90: 'E', 180: 'S', 270: 'W' })[n] || String(n / 10), x, hy + 20, { size: 13, align: 'center' }); }
    }
    g.restore();
    g.fillStyle = '#000'; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(-32, hy - 22, 64, 22, 4); g.fill(); g.stroke();
    this.text(g, pad3(s.hdg) + '°M', 0, hy - 11, { size: 15, align: 'center', font: MONO, weight: 600 });
    // track bug
    const tx = Math.max(-hw / 2, Math.min(hw / 2, ((s.trk - s.hdg + 540) % 360 - 180) * ppdH));
    g.fillStyle = '#e066e4'; g.beginPath(); g.moveTo(tx, hy + 30); g.lineTo(tx - 5, hy + 22); g.lineTo(tx + 5, hy + 22); g.fill();
    // ---- engine and configuration (left block)
    const ex = -390, ey = ay;
    const row = (label, val, y, color = '#e6eef8') => { this.text(g, label, ex + 6, y, { size: 12, color: '#9fb3c8' }); this.text(g, val, ex + 106, y, { size: 15, color, align: 'right', font: MONO, weight: 600 }); };
    if (s.turboshaft) {
      row('TORQUE %', String(Math.round(s.tq)), ey + 12, s.tq > 100 ? '#ff5b4f' : '#3cff8a');
      row('TOT °C', String(Math.round(s.tot)), ey + 34, s.tot > s.totMax ? '#ff5b4f' : '#e6eef8');
      row('NR %', String(Math.round(s.nr)), ey + 56, s.nr < 95 ? '#ffd24a' : '#e6eef8');
    } else if (s.jet) {
      row('N1 %', s.n1.toFixed(1), ey + 12, s.n1 > s.n1Max ? '#ff5b4f' : '#3cff8a');
      row(s.ittLabel + ' °C', String(Math.round(s.itt)), ey + 34, s.itt > s.ittMax ? '#ff5b4f' : '#e6eef8');
      row('GEAR', s.gear == null ? '—' : s.gear >= 1 ? 'DOWN' : s.gear <= 0 ? 'UP' : 'TRANSIT', ey + 56, s.gearWarn ? '#ff5b4f' : s.gear > 0 && s.gear < 1 ? '#ffd24a' : s.gear >= 1 ? '#3cff8a' : '#e6eef8');
    } else {
      row('RPM', String(Math.round(s.rpm / 10) * 10), ey + 12, s.rpm > 2700 ? '#ff5b4f' : '#3cff8a');
      row('MAN IN', s.map.toFixed(1), ey + 34);
      row('POWER', Math.round(s.powerPct) + '%', ey + 56);
    }
    row(s.rotor ? 'COLLECTIVE' : 'THROTTLE', Math.round(s.throttle * 100) + '%', ey + 78);
    g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(ex + 6, ey + 92, 100, 6); g.fillStyle = '#3cff8a'; g.fillRect(ex + 6, ey + 92, 100 * s.throttle, 6);
    row('FLAPS', s.flapName, ey + 118, s.flapMoving ? '#ffd24a' : '#e6eef8');
    row('TRIM', (s.trim > 0.02 ? 'UP ' : s.trim < -0.02 ? 'DN ' : '') + Math.round(Math.abs(s.trim) * 100), ey + 140);
    row(s.spoilers ? 'SPD BRK' : 'BRAKES', s.spoilers ? 'EXT' + (s.parking ? '·PARK' : s.brakes ? '·BRK' : '') : s.parking ? 'PARK' : s.brakes ? 'ON' : 'OFF', ey + 162, s.parking || s.brakes || s.spoilers ? '#ffd24a' : '#e6eef8');
    // trim indicator bar
    g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(ex + 112, ey + 100, 6, 70); g.fillStyle = '#5fd0ff'; g.fillRect(ex + 110, ey + 135 - s.trim * 33, 10, 4);
    // ---- right block: wind, G, airspace below
    const rx = 292, ry = ay;
    const rrow = (label, val, y, color = '#e6eef8') => { this.text(g, label, rx + 6, y, { size: 12, color: '#9fb3c8' }); this.text(g, val, rx + 132, y, { size: 15, color, align: 'right', font: MONO, weight: 600 }); };
    rrow('WIND', s.wind ? pad3(s.wind.dir) + '/' + Math.round(s.wind.kt) : '—', ry + 12);
    rrow('OAT °C', s.oat.toFixed(0), ry + 34);
    rrow('G', s.g.toFixed(1), ry + 56, Math.abs(s.g) > 3.8 ? '#ff5b4f' : '#e6eef8');
    rrow('AGL FT', s.agl < 2500 ? String(Math.round(s.agl / 10) * 10) : '—', ry + 78);
    rrow('AOA', (s.alpha * R2D).toFixed(1) + '°', ry + 100, s.stall ? '#ff5b4f' : '#e6eef8');
    rrow('XPDR', s.xpdr || '', ry + 122, s.xpdrWarn ? '#ff5b4f' : '#e6eef8');
    if (s.wind && s.wind.kt >= 1) {
      g.save(); g.translate(rx + 70, ry + 165); g.rotate(((s.wind.dir + 180 - s.hdg) / R2D));
      g.strokeStyle = '#5fd0ff'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 18); g.lineTo(0, -18); g.moveTo(-7, -9); g.lineTo(0, -18); g.lineTo(7, -9); g.stroke(); g.restore();
      this.text(g, 'wind, relative', rx + 70, ry + 195, { size: 11, color: '#9fb3c8', align: 'center' });
    }
  }
  tape(g, x, y, w, h, val, step, ppu, fmt, bands, side) {
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.fillStyle = 'rgba(0,0,0,0.38)'; g.fillRect(x, y, w, h);
    const cy = y + h / 2, ppx = side === 'left' ? 2.2 : 0.22;     // px per unit
    if (bands) for (const [a, b, col] of bands) { g.fillStyle = col; const ya = cy - (a - val) * ppx, yb = cy - (b - val) * ppx; g.fillRect(side === 'left' ? x + w - 6 : x, yb, 6, ya - yb); }
    const stepMinor = side === 'left' ? 5 : 100, labelEvery = side === 'left' ? 10 : 500;
    for (let v = Math.floor((val - h / 2 / ppx) / stepMinor) * stepMinor; v <= val + h / 2 / ppx; v += stepMinor) {
      if (side === 'left' && v < 0) continue;
      const yy = cy - (v - val) * ppx; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath();
      const L = v % labelEvery === 0 ? 12 : 6;
      if (side === 'left') { g.moveTo(x + w - 7 - L, yy); g.lineTo(x + w - 7, yy); } else { g.moveTo(x, yy); g.lineTo(x + L, yy); }
      g.stroke();
      if (v % labelEvery === 0) this.text(g, fmt(v), side === 'left' ? x + w - 24 : x + 16, yy, { size: 13, align: side === 'left' ? 'right' : 'left', font: MONO, weight: 500 });
    }
    g.restore();
    // readout box
    g.fillStyle = '#000'; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(x + 2, cy - 15, w - 4, 30, 4); g.fill(); g.stroke();
    this.text(g, side === 'left' ? String(Math.max(0, Math.round(val))) : String(Math.round(val / 10) * 10), x + w / 2, cy, { size: 18, align: 'center', font: MONO, weight: 600 });
  }
  top(g, s, W) {
    // airspace pills
    let x = W / 2;
    const pills = s.airspace || [];
    g.font = `600 14px ${FONT}`;
    const widths = pills.map((p) => g.measureText(p.text).width + 26), total = widths.reduce((a, b) => a + b + 8, -8);
    x = W / 2 - total / 2;
    const infoW = s.info ? Math.min(520, W * 0.42) + 20 : 0;
    let py = 12;
    if (x < infoW) { x = Math.max(infoW, W - total - 12); if (x + total > W - 8) { x = 10; py = 30 + 18 * s.info.length; } }
    pills.forEach((p, i) => {
      g.fillStyle = 'rgba(6,12,20,0.72)'; g.beginPath(); g.roundRect(x, py, widths[i], 28, 14); g.fill();
      g.strokeStyle = p.color; g.lineWidth = 2; g.stroke();
      g.fillStyle = p.color; g.beginPath(); g.arc(x + 13, py + 14, 4, 0, Math.PI * 2); g.fill();
      this.text(g, p.text, x + 21, py + 14, { size: 14, color: p.warn ? (Math.floor(this.t * 2) % 2 ? '#fff' : p.color) : '#e6eef8' });
      x += widths[i] + 8;
    });
    // left: field and weather
    if (s.info) { this.box(g, 10, 10, Math.min(520, W * 0.42), 20 + 18 * s.info.length, 0.55); s.info.forEach((t, i) => this.text(g, t, 20, 24 + i * 18, { size: i ? 13 : 14, color: i ? '#c8d6e6' : '#e6eef8', weight: i ? 500 : 600 })); }
  }
  messages(g, s, W, H) {
    const big = (t, color, y) => { g.font = `700 30px ${FONT}`; const w = g.measureText(t).width + 40; this.box(g, W / 2 - w / 2, y - 24, w, 48, 0.7); this.text(g, t, W / 2, y, { size: 30, color, align: 'center', weight: 700 }); };
    if (s.traffic) big('TRAFFIC  ' + s.traffic, '#ffd24a', 90);
    if (s.stall && Math.floor(this.t * 3) % 2) big('STALL', '#ff5b4f', 150);
    if (s.overspeed) big('OVERSPEED', '#ff5b4f', 150);
    if (s.parkingHint) this.text(g, 'Parking brake is set: press P to release it', W / 2, 60, { size: 16, color: '#ffd24a', align: 'center' });
    if (s.paused && !s.crashed) big('PAUSED  ·  Space to continue', '#e6eef8', H / 2 - 120);
    if (s.crashed) { big(s.crashed, '#ff5b4f', H / 2 - 140); this.text(g, 'Press R to start again on the runway', W / 2, H / 2 - 98, { size: 16, align: 'center' }); }
  }
}

// the sim state, flattened the way this overlay reads it
function view(st) {
  const a = st.air, e = st.engines[0] || {}, y = st.systems;
  return {
    pitch: st.att.pitch, bank: st.att.bank, hdg: st.att.hdgMag, hdgTrue: st.att.hdgTrue, trk: a.trkMag, gs: a.gsKt, nav: st.nav, xpdr: st.radios.xpdr, xpdrWarn: st.radios.xpdrWarn,
    ias: a.iasKt, altFt: a.altFt, vs: a.vsFpm, baro: a.baroInHg, slip: a.slip, alpha: a.alpha, fpmX: st.att.fpmX, fpmY: st.att.fpmY, speedBands: y.speedBands,
    rpm: e.rpm || 0, map: e.mapInHg || 0, powerPct: e.powerPct || 0, jet: e.type === 'jet', turboshaft: e.type === 'turboshaft', rotor: st.vehicle.dynamics === 'rotor', tq: e.tqPct || 0, tot: e.tot || 0, totMax: e.totMax || 800, nr: e.nr || 0, n1: e.n1 || 0, n1Max: e.n1Max || 100, itt: e.itt || 0, ittMax: e.ittMax || 900, ittLabel: e.ittLabel || 'ITT',
    gear: y.gear ? y.gear.pos : null, gearWarn: !!(y.gear && y.gear.warn), spoilers: !!(y.spoilers && y.spoilers > 0.05), mach: a.mach || 0, throttle: st.controls.throttle, flapName: y.flaps.name, flapMoving: y.flaps.moving, trim: y.trim,
    brakes: y.brakes, parking: y.parking, wind: st.env.wind, oat: a.oatC, g: a.g, agl: a.aglFt, stall: a.stall, overspeed: a.overspeed, airspace: st.env.airspace,
    info: st.env.info, traffic: st.env.traffic, paused: st.sim.paused, crashed: st.sim.crashed, parkingHint: st.sim.parkingHint,
  };
}
