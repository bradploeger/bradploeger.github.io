// Moving map: north up, centered on the aircraft. Airspace outlines in chart colors, airports and runways,
// VORs, traffic and the GPS course.
import { toXZ } from './world.js';
import { COLORS } from './airspace.js';

const NM = 1852, R2D = 180 / Math.PI;
const RANGES = [2, 5, 10, 20, 40, 80];

export const MAP_RANGES = RANGES;
export class MovingMap {
  constructor() {
    const c = this.c = document.createElement('canvas'); c.id = 'map'; document.body.appendChild(c);
    this.g = c.getContext('2d'); this.rangeIdx = 2; this.on = true; this.cache = null; this.t = 0;
  }
  get range() { return RANGES[this.rangeIdx]; }
  zoom(d) { this.rangeIdx = Math.max(0, Math.min(RANGES.length - 1, this.rangeIdx + d)); }
  toggle() { this.on = !this.on; this.c.style.display = this.on ? 'block' : 'none'; }
  // a few times a second is plenty
  draw(dt, data) {
    if (!this.on) return;
    this.t += dt; if (this.t < 0.2) return; this.t = 0;
    const S = data.size, d = Math.min(2, devicePixelRatio || 1);
    if (this.c.width !== S * d) { this.c.width = this.c.height = S * d; this.c.style.width = this.c.style.height = S + 'px'; }
    this.g.setTransform(d, 0, 0, d, 0, 0);
    drawMap(this.g, S, this.range, data, { footer: 'N↑  {range} NM   Z/X zoom · M hides' });
  }
}

// The map itself, drawn into any square canvas context of size S (the overlay window, or an MFD screen).
export function drawMap(g, S, range, { ac, airspace, airports, radios, traffic, hdgTrue, gps = true }, { footer = null, frame = true } = {}) {
    const cx = S / 2, cy = S / 2, k = (S / 2 - 8) / (range * NM);     // px per metre
    const P = (x, z) => [cx + (x - ac.pos.x) * k, cy + (z - ac.pos.z) * k];
    g.clearRect(0, 0, S, S);
    g.fillStyle = frame ? 'rgba(6,12,20,0.82)' : '#08111b'; g.beginPath(); g.roundRect(0, 0, S, S, frame ? 10 : 0); g.fill();
    g.save(); g.beginPath(); g.roundRect(0, 0, S, S, frame ? 10 : 0); g.clip();
    // range ring
    g.strokeStyle = 'rgba(160,180,200,0.25)'; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, S / 4, 0, Math.PI * 2); g.stroke();
    g.fillStyle = 'rgba(160,180,200,0.7)'; g.font = '11px "JetBrains Mono", monospace'; g.fillText((range / 2) + '', cx + S / 4 + 3, cy - 3);
    // airspace
    for (const v of airspace.vols) {
      if (!COLORS[v.layer] || v.layer === 'E5') continue;
      g.strokeStyle = COLORS[v.layer]; g.globalAlpha = v.layer === 'E' || v.layer === 'VEIL' ? 0.45 : 0.85; g.lineWidth = v.layer === 'B' || v.layer === 'TFR' || v.layer === 'PR' ? 2 : 1.3;
      g.setLineDash(v.layer === 'D' || v.layer === 'E' || v.layer === 'WA' || v.layer === 'VEIL' ? [5, 4] : []);
      for (const poly of v.polys) for (const ring of poly) {
        g.beginPath();
        // skip rings far off the map
        let near = false;
        ring.forEach(([lo, la], i) => { const [x, z] = toXZ(la, lo), [px, py] = P(x, z); if (px > -S && px < 2 * S && py > -S && py < 2 * S) near = true; i ? g.lineTo(px, py) : g.moveTo(px, py); });
        if (near) { g.closePath(); g.stroke(); }
      }
    }
    g.globalAlpha = 1; g.setLineDash([]);
    // airports and runways
    for (const a of airports.list) {
      const [x, z] = toXZ(a.lat, a.lon), [px, py] = P(x, z); if (px < -20 || px > S + 20 || py < -20 || py > S + 20) continue;
      const col = a.towered ? '#5aa2ff' : '#e066e4';
      g.strokeStyle = '#e8eef5'; g.lineWidth = range <= 5 ? 3 : 2;
      for (const r of a.runways) { const [ax, az] = toXZ(r.ends[0].at.lat, r.ends[0].at.lon), [bx, bz] = toXZ(r.ends[1].at.lat, r.ends[1].at.lon); g.beginPath(); g.moveTo(...P(ax, az)); g.lineTo(...P(bx, bz)); g.stroke(); }
      if (range >= 10) { g.strokeStyle = col; g.lineWidth = 1.5; g.beginPath(); g.arc(px, py, 6, 0, Math.PI * 2); g.stroke(); }
      if (range <= 40) { g.fillStyle = '#c8d6e6'; g.font = '600 11px "Barlow Semi Condensed", Arial'; g.fillText(a.id, px + 8, py - 6); }
    }
    // VORs
    for (const n of radios.navaids) {
      const [x, z] = toXZ(n.lat, n.lon), [px, py] = P(x, z); if (px < -20 || px > S + 20 || py < -20 || py > S + 20) continue;
      g.strokeStyle = '#7fd3ff'; g.lineWidth = 1.5; g.beginPath();
      for (let i = 0; i <= 6; i++) { const a = i * Math.PI / 3; i ? g.lineTo(px + 6 * Math.cos(a), py + 6 * Math.sin(a)) : g.moveTo(px + 6, py); }
      g.stroke(); g.fillStyle = '#7fd3ff'; g.font = '600 11px "Barlow Semi Condensed", Arial'; g.fillText(n.id, px + 8, py + 4);
    }
    // GPS course
    if (gps && radios.gps.wp) {
      const wp = radios.gps.wp, [x, z] = toXZ(wp.lat, wp.lon), [px, py] = P(x, z);
      g.strokeStyle = '#e066e4'; g.lineWidth = 2.5; g.beginPath();
      if (wp.approach) { const h = wp.approach.hdg / R2D, L = 10 * NM; g.moveTo(...P(x - Math.sin(h) * L, z + Math.cos(h) * L)); g.lineTo(px, py); }
      else { const o = radios.gps.origin || ac.pos; g.moveTo(...P(o.x, o.z)); g.lineTo(px, py); }
      g.stroke();
    }
    // traffic
    for (const o of traffic.map.values()) {
      const p = o.obj.position, [px, py] = P(p.x, p.z); if (px < 0 || px > S || py < 0 || py > S) continue;
      const dy = (p.y - ac.pos.y) / 0.3048, close = Math.abs(dy) < 1000 && Math.hypot(p.x - ac.pos.x, p.z - ac.pos.z) < 5 * NM;
      const tr = o.a.track == null ? 0 : o.a.track / R2D;
      g.save(); g.translate(px, py); g.rotate(tr); g.fillStyle = close ? '#ffd24a' : '#e8f1ff';
      g.beginPath(); g.moveTo(0, -6); g.lineTo(4, 5); g.lineTo(-4, 5); g.closePath(); g.fill(); g.restore();
      if (range <= 20) { g.fillStyle = close ? '#ffd24a' : '#c8d6e6'; g.font = '10px "JetBrains Mono", monospace'; g.fillText((dy >= 0 ? '+' : '−') + String(Math.abs(Math.round(dy / 100))).padStart(2, '0'), px + 7, py + 3); }
    }
    // own aircraft
    g.save(); g.translate(cx, cy); g.rotate(hdgTrue / R2D);
    g.fillStyle = '#ffd21f'; g.strokeStyle = '#000'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, -10); g.lineTo(2, -3); g.lineTo(9, 1); g.lineTo(9, 3); g.lineTo(2, 1); g.lineTo(1.5, 6); g.lineTo(4, 8); g.lineTo(-4, 8); g.lineTo(-1.5, 6); g.lineTo(-2, 1); g.lineTo(-9, 3); g.lineTo(-9, 1); g.lineTo(-2, -3); g.closePath(); g.fill(); g.stroke();
    g.restore();
    g.restore();
    if (footer) { g.fillStyle = '#9fb3c8'; g.font = '600 12px "Barlow Semi Condensed", Arial'; g.fillText(footer.replace('{range}', range), 10, S - 10); }
}
