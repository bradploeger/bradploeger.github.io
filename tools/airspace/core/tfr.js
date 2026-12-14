// TFRs from the TFR relay (Cloudflare Worker in tools/airspace/proxy/tfr-worker/), with the repo's copy as fallback.
import { CLASS_A_FT, fmtInt, titleCase } from './geo.js';
import { getJSON } from './net.js';

export const TFR_RELAY = 'https://tfr.arkturis.com/tfr';
export const TFR_URLS = [TFR_RELAY, 'https://raw.githubusercontent.com/bradploeger/bradploeger.github.io/main/tools/airspace/data/tfr.json', '/tools/airspace/data/tfr.json'];
const tfrDate = (s) => s ? new Date(/Z$|[+-]\d\d:?\d\d$/.test(s) ? s : s + 'Z') : null;
export function tfrStatus(start, end, now = Date.now()) {
  const a = tfrDate(start), b = tfrDate(end);
  if (b && b.getTime() < now) return 'ended';
  if (a && a.getTime() > now) return 'upcoming';
  return 'active';
}
export async function loadTfrs() {
  let doc = null;
  for (const u of TFR_URLS) {
    try {
      const j = await getJSON(u + (u.startsWith('http') ? '?t=' + Math.floor(Date.now() / 120000) : ''), { cache: 'no-cache', timeout: 15000 });
      if (j && Array.isArray(j.tfrs)) { doc = j; break; }
    } catch (e) { /* next source */ }
  }
  return doc;
}
function tfrLimit(l, which) {
  if (!l) return which === 'lo' ? { ft: 0, agl: 0, sfc: true, txt: 'Surface', tag: 'SFC' } : { ft: CLASS_A_FT - 1, agl: null, txt: 'Unknown', tag: '?' };
  if (l.ref === 'SFC') return { ft: 0, agl: 0, sfc: true, txt: 'Surface', tag: 'SFC' };
  if (l.ref === 'AGL') return { ft: l.ft, agl: l.ft, txt: fmtInt(l.ft) + ' ft AGL', tag: Math.round(l.ft / 100) + 'A' };
  return { ft: l.ft, agl: null, txt: l.raw && /^FL/.test(l.raw) ? l.raw : fmtInt(l.ft) + ' ft MSL', tag: String(Math.round(l.ft / 100)) };
}
// Volumes (same shape as faa.js volumes) for TFRs that are active or upcoming and pass the near(lat, lon) test.
export function tfrVolumes(doc, near) {
  const out = [];
  for (const t of (doc && doc.tfrs) || []) {
    t.areas.forEach((a, i) => {
      const st = tfrStatus(a.start || t.start, a.end || t.end); if (st === 'ended') return;
      const polys = a.rings.map((r) => [r.slice(0, r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? -1 : undefined)]).filter((p) => p[0].length >= 3);
      if (!polys.length || !polys.some((p) => p[0].some(([lon, lat]) => near(lat, lon)))) return;
      const lo = tfrLimit(a.lower, 'lo'); let hi = tfrLimit(a.upper, 'hi'); if (hi.ft <= lo.ft) hi = { ...hi, ft: lo.ft + 100 };
      out.push({ id: 'tfr:' + t.id + ':' + i, layer: 'TFR', kind: 'tfr', name: 'TFR ' + t.id, sub: titleCase(t.type || 'TFR'), lo, hi, polys, tfr: t, status: st });
    });
  }
  return out;
}
