// Airspace 3D: TFR relay (Cloudflare Worker).
//
// tfr.faa.gov sends no CORS headers, so the viewer can't read it from the browser. This worker builds the
// same JSON document as tools/airspace/data/tfr.json (TFR list + shapes + floors, ceilings and times from
// each TFR's detail file), keeps it in Workers KV, and serves it with CORS headers. It is rebuilt when it is
// more than 30 minutes old.
//
// Works on the Workers Free plan, which allows 50 outgoing requests (KV included) and 10 ms of CPU per run:
// each refresh reuses the previous result and downloads detail files only for TFRs that are new or changed,
// at most DETAIL_BUDGET per run. A cold start (empty KV, ~70 TFRs) finishes over two or three runs; until then
// the document says "complete": false and the missing TFRs carry their shapes without limits.
//
// Also relays METARs (/metar?ids=KJFK) and D-ATIS text (/atis?id=KJFK) for the viewer's airport card.
//
// Setup (KV namespace binding TFR_KV, optional Cron Trigger) is in README.md next to this file.

const FAA = 'https://tfr.faa.gov';
const WFS = FAA + '/geoserver/TFR/ows?service=WFS&version=1.1.0&request=GetFeature&typeName=TFR:V_TFR_LOC&maxFeatures=2000&outputFormat=application/json&srsname=EPSG:4326';
const FRESH_MS = 30 * 60 * 1000;      // rebuild when the stored document is older than this
const RETRY_MS = 60 * 1000;           // while incomplete or after a failure, try again this soon
const DETAIL_BUDGET = 35;             // detail files per run (keeps the run under the free plan's 50 requests)
const KEY = 'tfr-doc:v1';
const LOCK = 'tfr-lock:v1';
const HEADERS = { 'User-Agent': 'BradsProjects-Airspace3D-tfr-relay/1.0 (+https://bradploeger.com/tools/airspace/)', 'Accept': 'application/json, text/xml, */*' };

export default {
  async fetch(request, env, ctx) {
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS', 'Access-Control-Max-Age': '86400' };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405, headers: cors });
    const path = new URL(request.url).pathname.replace(/\/+$/, '');
    if (path === '/metar' || path === '/atis') return weather(request, ctx, cors, path.slice(1));
    if (path !== '' && path !== '/tfr' && path !== '/tfr.json') return new Response('Use /tfr, /metar?ids=KJFK or /atis?id=KJFK', { status: 404, headers: cors });
    if (!env.TFR_KV) return json({ error: 'KV namespace binding TFR_KV is missing' }, 500, cors);

    let doc = await env.TFR_KV.get(KEY, 'json');
    if (!doc) {
      // nothing stored yet: build what this run allows and answer with it
      try { doc = await refresh(env, null); }
      catch (e) { return json({ error: 'Could not reach tfr.faa.gov: ' + e.message }, 502, cors); }
    } else if (due(doc)) {
      ctx.waitUntil(refresh(env, doc).catch(() => {}));   // answer now from the stored copy, refresh behind it
    }
    const age = Math.max(0, Math.round((Date.now() - Date.parse(doc.generated)) / 1000));
    return json(doc, 200, { ...cors, 'Cache-Control': 'public, max-age=300', 'Age': String(age) }, request.method === 'HEAD');
  },

  // Optional Cron Trigger (e.g. every 15 minutes) keeps the document fresh even when nobody is looking.
  async scheduled(event, env, ctx) {
    if (!env.TFR_KV) return;
    const doc = await env.TFR_KV.get(KEY, 'json');
    if (!doc || due(doc)) await refresh(env, doc);
  },
};

// METARs (aviationweather.gov) and D-ATIS text (datis.clowd.io) for the airport card. Neither sends CORS
// headers. Answers are kept in the edge cache for a few minutes: one outgoing request per airport per TTL.
const WX = {
  metar: { param: 'ids', max: 10, ttl: 300, url: (ids) => 'https://aviationweather.gov/api/data/metar?format=json&ids=' + ids.join(',') },
  atis: { param: 'id', max: 1, ttl: 120, url: (ids) => 'https://datis.clowd.io/api/' + ids[0] },
};
async function weather(request, ctx, cors, kind) {
  const W = WX[kind], u = new URL(request.url);
  const ids = [...new Set((u.searchParams.get(W.param) || '').toUpperCase().split(',').map((v) => v.trim()).filter((v) => /^[A-Z0-9]{3,4}$/.test(v)))].slice(0, W.max);
  if (!ids.length) return json({ error: `Give ${W.param}=KJFK` }, 400, cors);
  const head = request.method === 'HEAD', key = new Request('https://wx-cache.invalid/' + kind + '/' + ids.join(','));
  const out = (body, age) => new Response(head ? null : body, { status: 200, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=' + W.ttl, ...(age ? { Age: age } : {}) } });
  const hit = await caches.default.match(key);
  if (hit) return out(await hit.text(), hit.headers.get('Age'));
  let up;
  try { up = await fetch(W.url(ids), { headers: HEADERS }); } catch (e) { return json({ error: 'Upstream unreachable: ' + e.message }, 502, cors); }
  // aviationweather.gov answers 204 when there is no report; D-ATIS answers an error object for airports without one
  if (up.status === 204 || up.status === 404) { const body = '[]'; ctx.waitUntil(caches.default.put(key, new Response(body, { headers: { 'Cache-Control': 'public, max-age=' + W.ttl } }))); return out(body); }
  if (!up.ok) return json({ error: 'Upstream HTTP ' + up.status }, 502, cors);
  let body = await up.text();
  try { const j = JSON.parse(body); if (!Array.isArray(j)) body = '[]'; } catch (e) { return json({ error: 'Upstream sent something that is not JSON' }, 502, cors); }
  ctx.waitUntil(caches.default.put(key, new Response(body, { headers: { 'Cache-Control': 'public, max-age=' + W.ttl } })));
  return out(body);
}

function due(doc) {
  const now = Date.now(), gen = Date.parse(doc.generated) || 0, tried = Date.parse(doc.attempted || doc.generated) || 0;
  if (now - tried < RETRY_MS) return false;
  return now - gen > FRESH_MS || doc.complete === false || !!doc.lastError;
}

function json(obj, status, headers, headOnly) {
  return new Response(headOnly ? null : JSON.stringify(obj), { status, headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' } });
}

async function getText(url) {
  const r = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(new URL(url).pathname + ' HTTP ' + r.status);
  return r.text();
}

// One refresh run. Reuses areas from the previous document for TFRs whose modification time hasn't changed.
async function refresh(env, prev) {
  if (await env.TFR_KV.get(LOCK)) return prev;              // another run is already at it
  await env.TFR_KV.put(LOCK, '1', { expirationTtl: 60 });
  try {
    const list = JSON.parse(await getText(FAA + '/tfrapi/getTfrList'));
    if (!Array.isArray(list)) throw new Error('unexpected TFR list');
    let shapes = {};
    try { shapes = shapesFromWfs(JSON.parse(await getText(WFS))); } catch (e) { shapes = {}; }

    const old = new Map(((prev && prev.tfrs) || []).map((t) => [t.id, t]));
    // newest changes first, so a cold start fills in what changed most recently
    const items = list.filter((it) => it && it.notam_id).sort((a, b) => String(b.mod_abs_time).localeCompare(String(a.mod_abs_time)));
    const out = [];
    let fetched = 0, pending = 0;
    for (const item of items) {
      const id = item.notam_id, was = old.get(id);
      if (was && was.detail && was.modified === (item.mod_abs_time || null)) { out.push(was); continue; }
      let d = null;
      if (fetched < DETAIL_BUDGET) {
        fetched++;
        try { d = parseDetail(await getText(FAA + '/download/detail_' + id.replace('/', '_') + '.xml')); } catch (e) { d = null; }
      }
      if (!d && was && was.detail) { out.push(was); pending++; continue; }   // keep the older version for now
      if (!d) pending++;
      out.push(entry(item, d, shapes[id] || {}));
    }
    // keep the list order the FAA uses (by NOTAM id, newest first)
    const order = new Map(list.map((it, i) => [it.notam_id, i]));
    out.sort((a, b) => order.get(a.id) - order.get(b.id));
    const now = new Date().toISOString();
    const doc = { generated: now, attempted: now, source: 'tfr.faa.gov', count: out.length, complete: pending === 0, tfrs: out };
    await env.TFR_KV.put(KEY, JSON.stringify(doc));
    return doc;
  } catch (e) {
    if (prev) { await env.TFR_KV.put(KEY, JSON.stringify({ ...prev, attempted: new Date().toISOString(), lastError: String(e.message).slice(0, 200) })); return prev; }
    throw e;
  } finally {
    await env.TFR_KV.delete(LOCK).catch(() => {});
  }
}

function entry(item, d, sh) {
  const areas = d ? d.areas : [];
  areas.forEach((a, i) => { if (sh[i] && sh[i].length) a.rings = sh[i]; });
  // shapes with no matching XML area (or no XML yet): keep them, limits unknown
  Object.keys(sh).forEach((k) => { if (!areas[k]) areas[k] = { name: null, lower: null, upper: null, start: null, end: null, rings: sh[k] }; });
  return {
    id: item.notam_id, type: item.type || null, facility: item.facility || null, state: item.state || null,
    title: item.description || (d && d.name) || item.notam_id, name: d ? d.name : null,
    start: d ? d.start : null, end: d ? d.end : null, tz: d ? d.tz : null, modified: item.mod_abs_time || null,
    text: d ? d.text : null, areas: areas.filter((a) => a && a.rings && a.rings.length), detail: !!d,
  };
}

// ---- parsing (same rules as tools/airspace/scripts/tfr-core.js)
const round5 = (v) => Math.round(v * 1e5) / 1e5;
const tag = (xml, name) => { const m = xml.match(new RegExp('<' + name + '>([\\s\\S]*?)</' + name + '>')); return m ? m[1].trim() : null; };
const tags = (xml, name) => { const out = [], re = new RegExp('<' + name + '>([\\s\\S]*?)</' + name + '>', 'g'); let m; while ((m = re.exec(xml))) out.push(m[1]); return out; };
const unesc = (s) => s == null ? null : s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
function coord(s) {
  if (!s) return NaN;
  const m = s.trim().match(/^([\d.]+)([NSEW])$/i); if (!m) return parseFloat(s);
  const v = parseFloat(m[1]); return /[SW]/i.test(m[2]) ? -v : v;
}
function limit(xml, which) {
  const code = tag(xml, 'codeDistVer' + which), val = parseFloat(tag(xml, 'valDistVer' + which)), uom = tag(xml, 'uomDistVer' + which);
  if (!isFinite(val)) return null;
  const ft = uom === 'FL' ? val * 100 : uom === 'M' ? val / 0.3048 : val;
  const ref = code === 'HEI' ? (ft === 0 ? 'SFC' : 'AGL') : 'MSL';
  return { ft: Math.round(ft), ref, raw: (uom === 'FL' ? 'FL' + val : val + ' ' + (uom || 'FT')) + (code === 'HEI' ? ' AGL' : uom === 'FL' ? '' : ' MSL') };
}
function parseDetail(xml) {
  const not = tag(xml, 'Not') || xml;
  const areas = tags(xml, 'TFRAreaGroup').map((g) => {
    const ase = tag(g, 'aseTFRArea') || g;
    const sched = tag(ase, 'ScheduleGroup') || '';
    const merged = tag(g, 'abdMergedArea') || '';
    const ring = tags(merged, 'Avx').map((v) => [round5(coord(tag(v, 'geoLong'))), round5(coord(tag(v, 'geoLat')))]).filter((p) => isFinite(p[0]) && isFinite(p[1]));
    return { name: unesc(tag(ase, 'txtName')), lower: limit(ase, 'Lower'), upper: limit(ase, 'Upper'), start: tag(sched, 'dateEffective'), end: tag(sched, 'dateExpire'), rings: ring.length >= 3 ? [ring] : [] };
  });
  return {
    name: unesc(tag(not, 'txtLocalName')), start: tag(not, 'dateEffective'), end: tag(not, 'dateExpire'), tz: tag(not, 'codeTimeZone'),
    city: unesc(tag(not, 'txtNameCity')), text: unesc(tag(xml, 'txtDescrTraditional')), areas,
  };
}
function shapesFromWfs(wfs) {
  const shapes = {};
  for (const f of wfs.features || []) {
    const key = f.properties && f.properties.NOTAM_KEY; if (!key || !f.geometry) continue;
    const [id, n] = key.split('-');
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [];
    const rings = polys.map((p) => p[0].map((c) => [round5(c[0]), round5(c[1])]));
    ((shapes[id] = shapes[id] || {})[(parseInt(n, 10) || 1) - 1] = rings);
  }
  return shapes;
}
