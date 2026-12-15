// Weather that follows the aircraft: the latest METARs from the reporting stations nearest the aircraft, refreshed
// as it moves and every few minutes. Visibility, surface wind, temperature and altimeter are blended between
// stations by distance; cloud layers come from the nearest report (they don't blend sensibly).
//   at(lat, lon) -> { station, distKm, wind: { dir, kt, gust }, visMi, visPlus, clouds: [{ amt, ft (AGL), baseM (MSL) }], tempC, hpa, fieldM, raw }
import { WX_RELAY, decodeMetar } from '../../../../tools/airspace/core/weather.js';
import { getJSON } from '../../../../tools/airspace/core/net.js';

const M_PER_FT = 0.3048, REACH_KM = 90;
const dist = (a, b, c, d) => { const k = Math.PI / 180, x = (d - b) * k * Math.cos((a + c) / 2 * k), y = (c - a) * k; return Math.hypot(x, y) * 6371; };

export class LiveWeather {
  constructor() { this.st = new Map(); this.busy = false; this.last = null; }
  // candidates: airports [{ icao, ident, lat, lon, elev (ft) }] around the aircraft
  async refresh(lat, lon, airports, force) {
    if (this.busy) return;
    const moved = !this.last || dist(lat, lon, this.last.lat, this.last.lon) > 25, old = !this.last || Date.now() - this.last.t > 5 * 60 * 1000;
    if (!force && !moved && !old) return;
    this.busy = true;
    try {
      const ids = airports.map((a) => ({ id: a.icao || (/^[A-Z]{3}$/.test(a.ident || '') ? 'K' + a.ident : null), a, d: dist(lat, lon, a.lat, a.lon) }))
        .filter((x) => x.id && /^[A-Z][A-Z0-9]{3}$/.test(x.id) && x.d < REACH_KM).sort((p, q) => p.d - q.d).slice(0, 20);
      const byId = new Map(ids.map((x) => [x.id, x.a]));
      const groups = []; for (let i = 0; i < ids.length; i += 10) groups.push(ids.slice(i, i + 10).map((x) => x.id));
      const res = await Promise.all(groups.map((g) => getJSON(WX_RELAY + '/metar?ids=' + g.join(','), { timeout: 9000 }).catch(() => [])));
      for (const m of res.flat()) {
        if (!m || !m.rawOb || !m.icaoId) continue;
        const a = byId.get(m.icaoId), d = decodeMetar(m.rawOb);
        const slat = Number.isFinite(m.lat) ? m.lat : a && a.lat, slon = Number.isFinite(m.lon) ? m.lon : a && a.lon; if (slat == null) continue;
        const elevM = Number.isFinite(m.elev) ? m.elev : a ? a.elev * M_PER_FT : 0;
        this.st.set(m.icaoId, { id: m.icaoId, lat: slat, lon: slon, elevM, d, raw: m.rawOb, t: Date.now() });
      }
      this.last = { lat, lon, t: Date.now() };
    } finally { this.busy = false; }
  }
  at(lat, lon) {
    const near = [...this.st.values()].map((s) => ({ s, km: dist(lat, lon, s.lat, s.lon) })).filter((x) => x.km < REACH_KM && Date.now() - x.s.t < 90 * 60 * 1000).sort((a, b) => a.km - b.km).slice(0, 4);
    if (!near.length) return null;
    const w = near.map((x) => 1 / Math.max(1, x.km) ** 2), W = (f) => { let s = 0, n = 0; near.forEach((x, i) => { const v = f(x.s.d); if (v != null && Number.isFinite(v)) { s += v * w[i]; n += w[i]; } }); return n ? s / n : null; };
    let u = 0, v = 0, ww = 0, gust = 0;
    near.forEach((x, i) => { const wd = x.s.d.wind; if (!wd) return; const kt = wd.kt || 0, dir = wd.dir == null ? 0 : wd.dir, to = (dir + 180) * Math.PI / 180; u += Math.sin(to) * kt * w[i]; v += Math.cos(to) * kt * w[i]; gust += (wd.gust ? wd.gust - kt : 0) * w[i]; ww += w[i]; });
    const n0 = near[0].s, kt = ww ? Math.hypot(u, v) / ww : 0;
    const vis = W((d) => d.visMi), plus = near[0].s.d.visPlus;
    return {
      station: n0.id, distKm: near[0].km, raw: n0.raw,
      wind: { dir: kt < 0.5 ? 0 : ((Math.atan2(u, v) * 180 / Math.PI) + 180 + 360) % 360, kt, gust: ww && gust / ww > 3 ? kt + gust / ww : null },
      visMi: vis, visPlus: plus && vis >= 9.5,
      clouds: (n0.d.clouds || []).filter((c) => c.ft != null).map((c) => ({ ...c, baseM: n0.elevM + c.ft * M_PER_FT })),
      tempC: W((d) => d.tempC), hpa: W((d) => d.hpa), fieldM: n0.elevM,
    };
  }
}
