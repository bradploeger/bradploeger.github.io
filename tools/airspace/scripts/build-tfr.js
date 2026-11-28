#!/usr/bin/env node
// Refreshes tools/airspace/data/tfr.json from tfr.faa.gov. Run by .github/workflows/tfr.yml.
// Writes the file only when the TFR set itself changed, so unchanged runs make no commit.
'use strict';
const fs = require('fs');
const path = require('path');
const { build } = require('./tfr-core.js');

const OUT = path.join(__dirname, '..', 'data', 'tfr.json');
const HEADERS = {
  'User-Agent': 'BradsToolbox-AirspaceViewer/1.0 (+https://bradploeger.github.io/tools/airspace/)',
  'Accept': 'application/json, text/xml, */*',
};

async function fetchText(url, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.text();
    } catch (e) {
      if (i >= tries) throw new Error(url + ': ' + e.message);
      await new Promise((res) => setTimeout(res, 2000 * i));
    }
  }
}

(async () => {
  const doc = await build(fetchText, (m) => console.log(m));
  if (!doc.tfrs.length) throw new Error('TFR list came back empty; keeping the previous file');
  let prev = null;
  try { prev = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch (e) { /* first run */ }
  if (prev && JSON.stringify(prev.tfrs) === JSON.stringify(doc.tfrs)) { console.log('No TFR changes.'); return; }
  fs.writeFileSync(OUT, JSON.stringify(doc));
  console.log('Wrote ' + doc.count + ' TFRs to ' + OUT);
})().catch((e) => { console.error(e.message); process.exit(1); });
