// Airspace 3D: live-traffic relay (Cloudflare Worker).
//
// The free community ADS-B feeds (adsb.lol, airplanes.live) don't send CORS headers, so a web page
// can't read them directly. This worker forwards one kind of request, "aircraft within R nautical
// miles of a point", adds CORS headers for the viewer's site, and caches each answer for a few
// seconds so several open tabs share one upstream call. Setup steps are in README.md next to this file.

// Sites allowed to use this relay. Add your own if you host a copy of the viewer elsewhere.
const ALLOWED_ORIGINS = [
  'https://bradploeger.github.io',
  'http://localhost:8000',
  'http://127.0.0.1:8000',
];

// Tried in order; the first that answers wins. Both speak the ADSBExchange v2 format.
const UPSTREAMS = [
  (lat, lon, r) => `https://api.adsb.lol/v2/point/${lat}/${lon}/${r}`,
  (lat, lon, r) => `https://api.airplanes.live/v2/point/${lat}/${lon}/${r}`,
];

const CACHE_SECONDS = 5;

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get('Origin') || '';
    const allowed = ALLOWED_ORIGINS.includes(origin);
    const cors = {
      'Access-Control-Allow-Origin': allowed ? origin : ALLOWED_ORIGINS[0],
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin',
    };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'GET') return new Response('Method not allowed', { status: 405, headers: cors });
    if (origin && !allowed) return new Response('Origin not allowed', { status: 403, headers: cors });

    const m = new URL(request.url).pathname.match(/^\/v2\/point\/(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)\/?$/);
    if (!m) return new Response('Use /v2/point/{lat}/{lon}/{radius_nm}', { status: 404, headers: cors });
    // Round so nearby requests share a cache entry; ADS-B coverage doesn't care about the third decimal.
    const lat = Math.max(-90, Math.min(90, +m[1])).toFixed(2);
    const lon = Math.max(-180, Math.min(180, +m[2])).toFixed(2);
    const r = Math.max(1, Math.min(250, Math.round(+m[3])));

    const cache = caches.default;
    const key = new Request(`https://relay.cache/v2/point/${lat}/${lon}/${r}`);
    let hit = await cache.match(key);
    if (hit) return withHeaders(hit, cors, 'HIT');

    let lastErr = 'no upstream';
    for (const make of UPSTREAMS) {
      const url = make(lat, lon, r);
      try {
        const res = await fetch(url, {
          headers: { 'Accept': 'application/json', 'User-Agent': 'Airspace3D-relay (+https://bradploeger.github.io/tools/airspace/)' },
          signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) { lastErr = `${new URL(url).host} HTTP ${res.status}`; continue; }
        const body = await res.text();
        const out = new Response(body, {
          headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${CACHE_SECONDS}`, 'X-Upstream': new URL(url).host },
        });
        ctx.waitUntil(cache.put(key, out.clone()));
        return withHeaders(out, cors, 'MISS');
      } catch (e) {
        lastErr = `${new URL(url).host}: ${e.message}`;
      }
    }
    return new Response(JSON.stringify({ error: lastErr }), { status: 502, headers: { ...cors, 'Content-Type': 'application/json' } });
  },
};

function withHeaders(res, extra, cacheState) {
  const h = new Headers(res.headers);
  for (const [k, v] of Object.entries(extra)) h.set(k, v);
  h.set('X-Relay-Cache', cacheState);
  return new Response(res.body, { status: res.status, headers: h });
}
