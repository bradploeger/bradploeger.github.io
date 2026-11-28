// TFR snapshot builder core, shared by the GitHub Action (Node 20+) and in-browser testing.
// Pulls the FAA TFR list, the TFR shape layer (WFS) and each TFR's XNOTAM detail XML from tfr.faa.gov,
// and merges them into one compact JSON document the airspace viewer loads from its own origin.
// No dependencies: the XML is simple and regular, so it is read with small regex helpers.
(function (G) {
  'use strict';
  const BASE = 'https://tfr.faa.gov';

  const tag = (xml, name) => { const m = xml.match(new RegExp('<' + name + '>([\\s\\S]*?)</' + name + '>')); return m ? m[1].trim() : null; };
  const tags = (xml, name) => { const out = [], re = new RegExp('<' + name + '>([\\s\\S]*?)</' + name + '>', 'g'); let m; while ((m = re.exec(xml))) out.push(m[1]); return out; };
  const unesc = (s) => s == null ? null : s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

  // "28.85444444N" / "080.70527778W" -> signed decimal degrees
  function coord(s) {
    if (!s) return NaN;
    const m = s.trim().match(/^([\d.]+)([NSEW])$/i); if (!m) return parseFloat(s);
    const v = parseFloat(m[1]); return /[SW]/i.test(m[2]) ? -v : v;
  }
  // A vertical limit as { ft, ref } where ref is 'MSL' | 'AGL' | 'SFC'. FL values become feet MSL.
  function limit(xml, which) {
    const code = tag(xml, 'codeDistVer' + which), val = parseFloat(tag(xml, 'valDistVer' + which)), uom = tag(xml, 'uomDistVer' + which);
    if (!isFinite(val)) return null;
    let ft = uom === 'FL' ? val * 100 : uom === 'M' ? val / 0.3048 : val;
    const ref = code === 'HEI' ? (ft === 0 ? 'SFC' : 'AGL') : 'MSL';
    return { ft: Math.round(ft), ref, raw: (uom === 'FL' ? 'FL' + val : val + ' ' + (uom || 'FT')) + (code === 'HEI' ? ' AGL' : uom === 'FL' ? '' : ' MSL') };
  }
  const round5 = (v) => Math.round(v * 1e5) / 1e5;

  function parseDetail(xml) {
    const not = tag(xml, 'Not') || xml;
    const areas = tags(xml, 'TFRAreaGroup').map((g) => {
      const ase = tag(g, 'aseTFRArea') || g;
      const sched = tag(ase, 'ScheduleGroup') || '';
      const merged = tag(g, 'abdMergedArea') || '';
      const ring = tags(merged, 'Avx').map((v) => [round5(coord(tag(v, 'geoLong'))), round5(coord(tag(v, 'geoLat')))]).filter((p) => isFinite(p[0]) && isFinite(p[1]));
      return {
        name: unesc(tag(ase, 'txtName')),
        lower: limit(ase, 'Lower'), upper: limit(ase, 'Upper'),
        start: tag(sched, 'dateEffective'), end: tag(sched, 'dateExpire'),
        rings: ring.length >= 3 ? [ring] : [],
      };
    });
    return {
      name: unesc(tag(not, 'txtLocalName')),
      start: tag(not, 'dateEffective'), end: tag(not, 'dateExpire'), tz: tag(not, 'codeTimeZone'),
      city: unesc(tag(not, 'txtNameCity')),
      text: unesc(tag(xml, 'txtDescrTraditional')),
      areas,
    };
  }

  // fetchText(url) -> Promise<string>; injected so Node and the browser can each supply their own.
  async function build(fetchText, log = () => {}) {
    const list = JSON.parse(await fetchText(BASE + '/tfrapi/getTfrList'));
    let shapes = {};
    try {
      const wfs = JSON.parse(await fetchText(BASE + '/geoserver/TFR/ows?service=WFS&version=1.1.0&request=GetFeature&typeName=TFR:V_TFR_LOC&maxFeatures=2000&outputFormat=application/json&srsname=EPSG:4326'));
      for (const f of wfs.features || []) {
        const key = f.properties && f.properties.NOTAM_KEY; if (!key || !f.geometry) continue;
        const [id, n] = key.split('-');
        const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [];
        const rings = polys.map((p) => p[0].map((c) => [round5(c[0]), round5(c[1])]));
        ((shapes[id] = shapes[id] || {})[(parseInt(n, 10) || 1) - 1] = rings);
      }
    } catch (e) { log('WFS shapes unavailable, using XML vertices: ' + e.message); shapes = {}; }

    const out = [];
    for (const item of list) {
      const id = item.notam_id; if (!id) continue;
      let d = null;
      try { d = parseDetail(await fetchText(BASE + '/download/detail_' + id.replace('/', '_') + '.xml')); }
      catch (e) { log('detail ' + id + ': ' + e.message); }
      const areas = d ? d.areas : [];
      const sh = shapes[id] || {};
      areas.forEach((a, i) => { if (sh[i] && sh[i].length) a.rings = sh[i]; });
      // Shapes with no matching XML area (or no XML at all): keep them, limits unknown.
      Object.keys(sh).forEach((k) => { if (!areas[k]) areas[k] = { name: null, lower: null, upper: null, start: null, end: null, rings: sh[k] }; });
      const kept = areas.filter((a) => a && a.rings && a.rings.length);
      out.push({
        id, type: item.type || null, facility: item.facility || null, state: item.state || null,
        title: item.description || (d && d.name) || id, name: d ? d.name : null,
        start: d ? d.start : null, end: d ? d.end : null, tz: d ? d.tz : null, modified: item.mod_abs_time || null,
        text: d ? d.text : null, areas: kept,
      });
      log(id + ' ' + (item.type || '') + ' areas=' + kept.length);
    }
    return { generated: new Date().toISOString(), source: 'tfr.faa.gov', count: out.length, tfrs: out };
  }

  const api = { build, parseDetail };
  if (typeof module === 'object' && module.exports) module.exports = api; else G.TfrCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
