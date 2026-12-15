// Winds and temperatures aloft: the GFS forecast at 21 pressure levels from 1000 hPa (the surface) to 10 hPa
// (about 100,000 ft), from Open-Meteo, on a 3 × 3 grid one degree apart around the aircraft. The jet stream is
// in there (usually 250–300 hPa, FL300–FL390). The grid reloads when the aircraft nears its edge or the forecast
// hour changes; between grid points and levels everything is interpolated.
//   column(lat, lon) -> the vertical profile under the aircraft: [{ h (m MSL), u, v (m/s, toward east/north), T (K) }] low to high
const LEVELS = [1000, 975, 950, 925, 900, 850, 800, 700, 600, 500, 400, 300, 250, 200, 150, 100, 70, 50, 30, 20, 10];
const KT = 0.514444;
const API = 'https://api.open-meteo.com/v1/gfs';

export class WindsAloft {
  constructor() { this.grid = null; this.busy = false; this.err = null; this.prof = null; }
  // call now and then with the aircraft position; loads a new grid when needed
  async refresh(lat, lon) {
    const g = this.grid, hour = Math.floor(Date.now() / 3600000);
    if (this.busy || (g && Math.abs(lat - g.lat0) < 0.6 && Math.abs(lon - g.lon0) < 0.6 && g.hour === hour)) return;
    if (this.failedAt && Date.now() - this.failedAt < 60000) return;
    this.busy = true;
    try {
      const lat0 = Math.round(lat * 2) / 2, lon0 = Math.round(lon * 2) / 2, lats = [], lons = [];
      for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1]) { lats.push(lat0 + dy); lons.push(lon0 + dx); }
      const vars = ['wind_speed_10m', 'wind_direction_10m', 'temperature_2m'];
      for (const p of LEVELS) vars.push(`wind_speed_${p}hPa`, `wind_direction_${p}hPa`, `temperature_${p}hPa`, `geopotential_height_${p}hPa`);
      const q = `?latitude=${lats.map((v) => v.toFixed(2)).join(',')}&longitude=${lons.map((v) => v.toFixed(2)).join(',')}&hourly=${vars.join(',')}&wind_speed_unit=kn&forecast_hours=1&timezone=GMT`;
      const r = await fetch(API + q); if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json(), list = Array.isArray(j) ? j : [j];
      const pts = list.map((d) => {
        const h = d.hourly, at = (k) => h[k] ? h[k][0] : null, lv = [];
        for (const p of LEVELS) {
          const z = at(`geopotential_height_${p}hPa`), s = at(`wind_speed_${p}hPa`), dir = at(`wind_direction_${p}hPa`), t = at(`temperature_${p}hPa`);
          if (z == null || s == null || dir == null || t == null) continue;
          const to = (dir + 180) * Math.PI / 180;
          lv.push({ h: z, u: Math.sin(to) * s * KT, v: Math.cos(to) * s * KT, T: t + 273.15 });
        }
        const s10 = at('wind_speed_10m'), d10 = at('wind_direction_10m'), to10 = ((d10 || 0) + 180) * Math.PI / 180;
        return { lat: d.latitude, lon: d.longitude, elev: d.elevation || 0, lv, sfc: s10 == null ? null : { u: Math.sin(to10) * s10 * KT, v: Math.cos(to10) * s10 * KT, T: (at('temperature_2m') ?? 15) + 273.15 } };
      });
      if (pts.length !== 9 || pts.some((p) => p.lv.length < 10)) throw new Error('incomplete forecast');
      this.grid = { lat0, lon0, hour, pts, at: Date.now() }; this.err = null; this.prof = null;
    } catch (e) { this.err = e.message; this.failedAt = Date.now(); console.warn('winds aloft', e); }
    finally { this.busy = false; }
  }
  // the profile at a place: the 4 surrounding grid points blended, then sorted by height
  column(lat, lon) {
    const g = this.grid; if (!g) return null;
    const fx = Math.max(0, Math.min(1.999, lon - (g.lon0 - 1))), fy = Math.max(0, Math.min(1.999, lat - (g.lat0 - 1)));
    const ix = Math.floor(fx), iy = Math.floor(fy), ax = fx - ix, ay = fy - iy;
    const P = (x, y) => g.pts[y * 3 + x], c = [[P(ix, iy), (1 - ax) * (1 - ay)], [P(ix + 1, iy), ax * (1 - ay)], [P(ix, iy + 1), (1 - ax) * ay], [P(ix + 1, iy + 1), ax * ay]];
    const out = [];
    for (let k = 0; k < LEVELS.length; k++) {
      let h = 0, u = 0, v = 0, T = 0, w = 0;
      for (const [p, wt] of c) { const l = p.lv[k]; if (!l) continue; h += l.h * wt; u += l.u * wt; v += l.v * wt; T += l.T * wt; w += wt; }
      if (w > 0.5) out.push({ h: h / w, u: u / w, v: v / w, T: T / w });
    }
    let su = 0, sv = 0, sT = 0, sw = 0, el = 0;
    for (const [p, wt] of c) { el += p.elev * wt; if (p.sfc) { su += p.sfc.u * wt; sv += p.sfc.v * wt; sT += p.sfc.T * wt; sw += wt; } }
    out.sort((a, b) => a.h - b.h);
    return { levels: out, sfc: sw ? { u: su / sw, v: sv / sw, T: sT / sw, h: el + 10 } : null, elev: el };
  }
}
// linear interpolation in a profile at height h (m MSL); above the top and below the bottom it holds the end value
export function sample(levels, h) {
  if (!levels || !levels.length) return null;
  if (h <= levels[0].h) return levels[0];
  for (let i = 1; i < levels.length; i++) if (h <= levels[i].h) {
    const a = levels[i - 1], b = levels[i], t = (h - a.h) / (b.h - a.h);
    return { h, u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t, T: a.T + (b.T - a.T) * t };
  }
  return levels[levels.length - 1];
}
