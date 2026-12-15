// Scenery worker: reads Overture Maps tiles (PMTiles on public S3) off the main thread.
//   { id, kind: 'buildings', z, x, y } -> extruded block geometry for one tile (see extrude.js)
//   { id, kind: 'airfield', z, x, y }  -> airport taxiway lines and apron polygons (from OpenStreetMap, via Overture's base theme)
import { PMTiles } from 'https://cdn.jsdelivr.net/npm/pmtiles@4.5.0/+esm';
import earcut from 'https://cdn.jsdelivr.net/npm/earcut@3.2.5/+esm';
import { readTile, polygons, clipRing, tileToLL } from './mvt.js';
import { extrudeTile } from './extrude.js';

export const RELEASE = '2026-11-18.0';
const URL0 = (theme) => `https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles/${RELEASE}/${theme}.pmtiles`;
const src = { buildings: new PMTiles(URL0('buildings')), base: new PMTiles(URL0('base')) };

function airfield(layers, z, x, y) {
  const L = layers.infrastructure; if (!L) return [];
  const E = L.extent, toLL = tileToLL(z, x, y, E), out = [];
  for (const f of L.features) {
    const p = f.props; if (p.subtype !== 'airport' || !/^(taxiway|apron|taxilane|holding_position)$/.test(p.class)) continue;
    let tags = {}; try { tags = JSON.parse(p.source_tags || '{}'); } catch (e) { /* none */ }
    const width = parseFloat(tags.width) || null, surface = p.surface || tags.surface || null, ref = tags.ref || p['@name'] || null;
    const ll = (r) => { const a = []; for (let i = 0; i < r.length; i += 2) a.push(...toLL(r[i], r[i + 1])); return a; };
    if (f.type === 2) for (const line of f.geom()) out.push({ cls: p.class, kind: 'line', width, surface, ref, ll: ll(line) });
    else if (f.type === 3) for (const poly of polygons(f.geom().map((r) => clipRing(r, E)).filter((r) => r.length >= 6))) out.push({ cls: p.class, kind: 'poly', surface, ref, rings: poly.map(ll) });
  }
  return out;
}

self.onmessage = async ({ data: m }) => {
  try {
    const t = await src[m.kind === 'buildings' ? 'buildings' : 'base'].getZxy(m.z, m.x, m.y);
    if (!t) { self.postMessage({ id: m.id, ok: true, empty: true }); return; }
    const layers = readTile(new Uint8Array(t.data));
    if (m.kind === 'buildings') {
      const g = layers.building ? extrudeTile(layers.building, m.z, m.x, m.y, earcut) : null;
      if (!g || !g.idx.length) { self.postMessage({ id: m.id, ok: true, empty: true }); return; }
      self.postMessage({ id: m.id, ok: true, g }, [g.pos.buffer, g.col.buffer, g.glow.buffer, g.idx.buffer, g.start.buffer, g.cent.buffer]);
    } else self.postMessage({ id: m.id, ok: true, feats: airfield(layers, m.z, m.x, m.y) });
  } catch (e) { self.postMessage({ id: m.id, ok: false, err: String(e && e.message || e) }); }
};
