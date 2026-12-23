#!/usr/bin/env node
// Builds the Airspace 3D page for bundling inside a phone app: app mode always on, with three.js, the fonts and
// the data files included, so the app never downloads code. Map, airspace and weather data still come from the network.
//   node tools/airspace/scripts/build-app.js [output folder, default tools/airspace/dist-app]
// Needs npm and tar. The output folder is replaced.
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), OUT = path.resolve(process.argv[2] || path.join(ROOT, 'dist-app'));
const FONTS = [['@fontsource/barlow-semi-condensed@5.3.1', 'Barlow Semi Condensed', 'barlow-semi-condensed', [400, 500, 600, 700]], ['@fontsource/jetbrains-mono@5.3.1', 'JetBrains Mono', 'jetbrains-mono', [400, 600]]];
const DATA = ['aircraft-types.json', 'airlines.json', 'sample-traffic-nyc.json', 'tfr.json'];

if (fs.existsSync(OUT) && fs.readdirSync(OUT).length && !fs.existsSync(path.join(OUT, 'build.json'))) { console.error(OUT + ' has other files in it. Choose an empty folder.'); process.exit(1); }
let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const swap = (re, to) => { const n = (html.match(new RegExp(re.source, re.flags + 'g')) || []).length; if (n !== 1) throw new Error(`Expected one match for ${re} in index.html, found ${n}`); html = html.replace(re, () => to); };
const three = (html.match(/npm\/three@([\d.]+)\/build\//) || [])[1]; if (!three) throw new Error('No three.js version in index.html');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'airspace-app-'));
try {
  const unpack = (spec) => {
    const dir = fs.mkdtempSync(path.join(tmp, 'p-'));
    const tgz = execFileSync('npm', ['pack', spec, '--silent', '--pack-destination', dir], { encoding: 'utf8' }).trim().split('\n').pop();
    execFileSync('tar', ['-xzf', path.join(dir, path.basename(tgz)), '-C', dir]);
    return path.join(dir, 'package');
  };
  const files = new Map(), add = (to, from) => files.set(to, from);
  // three.js: the core, and the add-ons the page imports with everything those import
  const T = unpack('three@' + three), jsm = path.join(T, 'examples/jsm');
  add('vendor/three/three.module.min.js', path.join(T, 'build/three.module.min.js')); add('vendor/three/LICENSE', path.join(T, 'LICENSE'));
  const queue = [...html.matchAll(/from 'three\/addons\/([^']+)'/g)].map((m) => m[1]), seen = new Set();
  while (queue.length) {
    const f = queue.pop(); if (seen.has(f)) continue; seen.add(f);
    add('vendor/three/addons/' + f, path.join(jsm, f));
    for (const m of fs.readFileSync(path.join(jsm, f), 'utf8').matchAll(/from\s+'(\.[^']+)'/g)) queue.push(path.posix.normalize(path.posix.join(path.posix.dirname(f), m[1])));
  }
  let css = '';
  for (const [spec, family, name, weights] of FONTS) {
    const F = unpack(spec); add(`vendor/fonts/${name}-LICENSE`, path.join(F, 'LICENSE'));
    for (const w of weights) { const f = `${name}-latin-${w}-normal.woff2`; add('vendor/fonts/' + f, path.join(F, 'files', f)); css += `@font-face { font-family: "${family}"; font-weight: ${w}; font-display: swap; src: url("vendor/fonts/${f}") format("woff2"); }\n`; }
  }
  for (const f of DATA) add('data/' + f, path.join(ROOT, 'data', f));

  swap(/<html lang="en">/, '<html lang="en" data-app>');
  swap(/<link rel="icon"[^>]*>\n/, '');
  swap(/<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">\n/, '');
  swap(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>/, '<style>\n' + css + '</style>');
  swap(/<script type="importmap">[\s\S]*?<\/script>/, '<script type="importmap">\n{ "imports": { "three": "./vendor/three/three.module.min.js", "three/addons/": "./vendor/three/addons/" } }\n</script>');
  if (/<script[^>]+src=|cdn\.jsdelivr|fonts\.g(oogleapis|static)|import\s*\(/.test(html)) throw new Error('The page would still load code or fonts from the network');

  fs.rmSync(OUT, { recursive: true, force: true });
  for (const [to, from] of files) { const f = path.join(OUT, to); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.copyFileSync(from, f); }
  fs.writeFileSync(path.join(OUT, 'index.html'), html);
  let commit = null; try { commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(); } catch (e) { /* not a git checkout */ }
  fs.writeFileSync(path.join(OUT, 'build.json'), JSON.stringify({ commit, three }) + '\n');
  const size = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? size(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size), 0);
  console.log(`Built ${OUT} (${(size(OUT) / 1e6).toFixed(1)} MB, three.js ${three})`);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
