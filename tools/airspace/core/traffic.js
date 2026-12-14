// Live ADS-B traffic from the ADS-B position forecaster's feed server (same source as Airspace 3D).
import { isNum } from './geo.js';
import { getJSON } from './net.js';

export const DEFAULT_RELAY = 'https://ads-b.arkturis.com';
export function relayUrl(lat, lon, rNm, relay = '') {
  const u = (relay || '').trim() || DEFAULT_RELAY;
  if (/\{lat\}/.test(u)) return u.replace(/\{lat\}/g, lat.toFixed(4)).replace(/\{lon\}/g, lon.toFixed(4)).replace(/\{r\}/g, String(rNm));
  if (/\.json(\?|$)/.test(u)) return u;
  return u.replace(/\/+$/, '') + '/v2/point/' + lat.toFixed(4) + '/' + lon.toFixed(4) + '/' + rNm;
}
const ftOf = (a) => a.alt_baro === 'ground' ? null : isNum(a.alt_baro) ? a.alt_baro : isNum(a.alt_geom) ? a.alt_geom : null;
// Aircraft near a point, as plain records. Positions are as of t0 (ms); extrapolate with gs / track / vs.
export async function fetchTraffic(lat, lon, rNm, relay) {
  const j = await getJSON(relayUrl(lat, lon, Math.min(250, Math.ceil(rNm)), relay), { cache: 'no-store', timeout: 12000 });
  const now = Date.now(), out = [];
  for (const a of j.ac || j.aircraft || []) {
    const cs = (a.flight || '').trim();
    if (!isNum(a.lat) || !isNum(a.lon) || (!a.hex && !cs)) continue;
    const ground = a.alt_baro === 'ground', ft = ftOf(a);
    if (!ground && ft == null) continue;
    const age = isNum(a.seen_pos) ? a.seen_pos : isNum(a.seen) ? a.seen : 0;
    let vs = isNum(a.baro_rate) ? a.baro_rate : isNum(a.geom_rate) ? a.geom_rate : 0; if (Math.abs(vs) > 12000) vs = 0;
    out.push({ hex: a.hex ? String(a.hex).toLowerCase() : '~' + cs, cs, type: a.t || '', cat: a.category || '', lat: a.lat, lon: a.lon, ft, ground,
      gs: isNum(a.gs) ? a.gs : 0, track: [a.track, a.true_heading, a.mag_heading].find(isNum) ?? null, vs, squawk: a.squawk || '', t0: a.type === 'forecast' ? now : now - age * 1000 });
  }
  return out;
}
