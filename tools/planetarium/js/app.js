// Planetarium: Hipparcos star tiles on a sky dome, with the Sun, Moon and planets placed by
// Astronomy Engine for any date, time and place, and eclipses drawn from true 3D geometry.
import * as THREE from './three.module.min.js';

const A = window.Astronomy;
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const KM_PER_AU = 149597870.7;
const R_SUN = 695700, R_MOON = 1737.4, R_EARTH = 6371;
const SKY_R = 1000, SUN_R = 900, MOON_R = 800, PLANET_R = 700;
// Cross-fade to the finer tile level across this band of field of view (deg).
const FINE_FOV_HI = 30, FINE_FOV_LO = 20;
const TILE_LEVELS = ['30-00', '10-00'];

// ------------------------------------------------------------------ state
const DEFAULT_LAYERS = { constLines: true, constNames: true, starNames: false, planets: true, planetNames: true,
  atmosphere: true, ground: true, refraction: true, altaz: false, eqgrid: false, ecliptic: false, cardinals: true };
const S = {
  lat: 40.7128, lon: -74.006, place: 'New York, NY',
  t: Date.now(), playing: true, rate: 1,
  yaw: 180, pitch: 25, fov: 75,
  follow: null, selected: null,
  layers: { ...DEFAULT_LAYERS },
  zone: null,
};

// ------------------------------------------------------------------ places and eclipses
const CITIES = [
  ['Anchorage, AK', 61.2181, -149.9003], ['Atlanta, GA', 33.749, -84.388], ['Auckland', -36.8485, 174.7633],
  ['Austin, TX', 30.2672, -97.7431], ['Beijing', 39.9042, 116.4074], ['Buenos Aires', -34.6037, -58.3816],
  ['Cairo', 30.0444, 31.2357], ['Cape Town', -33.9249, 18.4241], ['Chicago, IL', 41.8781, -87.6298],
  ['Columbus, GA', 32.4610, -84.9877], ['Denver, CO', 39.7392, -104.9903], ['Dubai', 25.2048, 55.2708],
  ['Flagstaff, AZ', 35.1983, -111.6513], ['Greenwich, London', 51.4769, -0.0005], ['Honolulu, HI', 21.3069, -157.8583],
  ['Los Angeles, CA', 34.0522, -118.2437], ['Madrid', 40.4168, -3.7038], ['Mauna Kea, HI', 19.8207, -155.4681],
  ['Mexico City', 19.4326, -99.1332], ['Miami, FL', 25.7617, -80.1918], ['Moscow', 55.7558, 37.6173],
  ['Mumbai', 19.076, 72.8777], ['Nairobi', -1.2921, 36.8219], ['New York, NY', 40.7128, -74.006],
  ['North Pole', 90, 0], ['Paris', 48.8566, 2.3522], ['Quito (equator)', -0.1807, -78.4678],
  ['Reykjavík', 64.1466, -21.9426], ['Rio de Janeiro', -22.9068, -43.1729], ['San Francisco, CA', 37.7749, -122.4194],
  ['San Pedro de Atacama', -22.9087, -68.1997], ['Seattle, WA', 47.6062, -122.3321], ['Singapore', 1.3521, 103.8198],
  ['South Pole', -90, 0], ['Sydney', -33.8688, 151.2093], ['Tokyo', 35.6762, 139.6503], ['Toronto', 43.6532, -79.3832],
];
const TZ_HOME = { 'America/New_York': 'New York, NY', 'America/Chicago': 'Chicago, IL', 'America/Denver': 'Denver, CO',
  'America/Phoenix': 'Flagstaff, AZ', 'America/Los_Angeles': 'Los Angeles, CA', 'America/Anchorage': 'Anchorage, AK',
  'Pacific/Honolulu': 'Honolulu, HI', 'Europe/London': 'Greenwich, London', 'Europe/Paris': 'Paris', 'Europe/Madrid': 'Madrid',
  'Asia/Tokyo': 'Tokyo', 'Australia/Sydney': 'Sydney', 'America/Toronto': 'Toronto' };
const PRESETS = [
  { name: 'Total solar · Aug 21 2017 · Hopkinsville, KY', kind: 'solar', date: '2017-08-19', lat: 36.866, lon: -87.488 },
  { name: 'Annular solar · Oct 14 2023 · Albuquerque, NM', kind: 'solar', date: '2023-10-12', lat: 35.0844, lon: -106.6504 },
  { name: 'Total solar · Apr 8 2024 · Dallas, TX', kind: 'solar', date: '2024-04-06', lat: 32.7767, lon: -96.797 },
  { name: 'Total solar at sunset · Aug 12 2026 · Burgos, Spain', kind: 'solar', date: '2026-08-10', lat: 42.3439, lon: -3.6969 },
  { name: 'Total solar · Aug 2 2027 · Luxor, Egypt (6+ min)', kind: 'solar', date: '2027-07-31', lat: 25.6872, lon: 32.6396 },
  { name: 'Total solar · Aug 12 2045 · Orlando, FL', kind: 'solar', date: '2045-08-10', lat: 28.5383, lon: -81.3792 },
  { name: 'Total lunar · Nov 8 2022 · Denver, CO', kind: 'lunar', date: '2022-11-06', lat: 39.7392, lon: -104.9903 },
  { name: 'Total lunar · Mar 14 2025 · Chicago, IL', kind: 'lunar', date: '2025-03-12', lat: 41.8781, lon: -87.6298 },
  { name: 'Total lunar · Mar 3 2026 · Los Angeles, CA', kind: 'lunar', date: '2026-03-01', lat: 34.0522, lon: -118.2437 },
];
// Two historic supernovae, placed at the positions of the remnants they left and timed from the
// chronicles. Peak brightness and the shape of the fade are estimates; the dates are not.
// Dates are given in the proleptic Gregorian calendar, six days ahead of the Julian dates the
// chroniclers themselves wrote.
const NOVAE = [
  {
    id: 'sn1054', name: 'SN 1054', where: 'Taurus', remnant: 'the Crab Nebula and its pulsar',
    ra: 83.6331, dec: 22.0145, dist: '6,500 light years',
    start: Date.UTC(1054, 6, 10), startLabel: '10 July 1054 (4 July in the Julian calendar)',
    endLabel: 'April 1056', peak: -6, rise: 2,
    curve: [[0, -6], [23, -4], [653, 6], [900, 8.6]], visibleDays: 653,
    sub: 'Guest star of 1054 · Taurus',
    dayNote: ' — which is how China saw it, in broad daylight.',
    facts: [['Peak brightness', 'about magnitude −6, several times brighter than Venus'],
            ['Seen in daylight', '23 days'], ['Seen at night', '653 days, into April 1056'],
            ['Distance', '6,500 light years'], ['Left behind', 'the Crab Nebula and its pulsar']],
    lore: 'Court astronomers of Song China logged a “guest star” beside Zeta Tauri on 4 July 1054, '
        + 'recorded that it shone in broad daylight for 23 days, and went on watching it at night until '
        + 'April 1056 — 653 days in all. Japanese chroniclers noted it too. Their records are precise '
        + 'enough that astronomers later matched the spot to the Crab Nebula, and the star that blew up '
        + 'is still there at the centre, spinning thirty times a second.\n\n'
        + 'Western Europe left nothing that scholars can confirm. Candidates keep surfacing — Irish annals, '
        + 'Balkan tombstones, a Byzantine coin — and none has held up. The one account from the Islamic '
        + 'world, by the physician Ibn Butlan, is disputed on both its date and its place. The light fell on '
        + 'everyone; one civilisation kept people whose paid job was to watch the sky and write down what '
        + 'changed. The dark in “Dark Ages” describes the record, not the sky.\n\n'
        + 'The silence is stranger than it looks, though. Latin Christendom did write down the brighter '
        + 'supernova of 1006, 48 years earlier: monks at Saint Gall, in what is now Switzerland, left the '
        + 'fullest account of it, annalists at Liege and Lobbes logged it in the Low Countries, and Italian '
        + 'chroniclers noted it as well. Whatever happened in 1054, '
        + 'it was not that Western Europe had stopped looking up.',
  },
  {
    id: 'sn1006', name: 'SN 1006', where: 'Lupus', remnant: 'a shell of expanding gas, still visible in X-rays',
    ra: 225.5917, dec: -41.9417, dist: '7,200 light years',
    start: Date.UTC(1006, 4, 7), startLabel: '7 May 1006 (1 May in the Julian calendar)',
    endLabel: 'about three years later', peak: -7.5, rise: 3,
    curve: [[0, -7.5], [30, -5], [1095, 6], [1300, 8.5]], visibleDays: 1095,
    sub: 'Guest star of 1006 · Lupus',
    dayNote: ', low in the south, where Ali ibn Ridwan reported it from Egypt.',
    facts: [['Peak brightness', 'about magnitude −7.5, the brightest star ever recorded'],
            ['Compared to', 'roughly sixteen times Venus at its best'],
            ['Seen at night', 'on and off for about three years, some 1,100 nights'],
            ['Distance', '7,200 light years'], ['Left behind', 'an expanding shell, bright in X-rays']],
    lore: 'The brightest stellar event in recorded history. The Egyptian astrologer Ali ibn Ridwan wrote '
        + 'that it stood two and a half to three times the size of Venus and shed light like a quarter of '
        + 'the Moon; modern estimates put it near magnitude −7.5, bright enough to throw shadows at night. '
        + 'It sat low in the south, which is where ibn Ridwan reported it.\n\n'
        + 'This one the whole world wrote down. Some thirty records survive, from China, Japan, Korea, Iraq, '
        + 'Egypt, Italy, the Low Countries and Switzerland, where the monks of Saint Gall left the fullest '
        + 'European account of it. Latin Christendom '
        + 'watched this one and wrote it down, which makes the silence of 1054 harder to explain, not easier.',
  },
];
const PLANETS = [
  ['Mercury', [0.75, 0.70, 0.62], 2439.7], ['Venus', [1.0, 0.96, 0.85], 6051.8], ['Mars', [1.0, 0.55, 0.35], 3389.5],
  ['Jupiter', [1.0, 0.92, 0.80], 69911], ['Saturn', [1.0, 0.88, 0.62], 58232], ['Uranus', [0.70, 0.92, 1.0], 25362],
  ['Neptune', [0.55, 0.68, 1.0], 24622],
];

// ------------------------------------------------------------------ small helpers
const $ = (id) => document.getElementById(id);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function azAlt(az, alt, out = new THREE.Vector3()) {      // three frame: x east, y up, z south
  const ca = Math.cos(alt * D2R);
  return out.set(ca * Math.sin(az * D2R), Math.sin(alt * D2R), -ca * Math.cos(az * D2R));
}
function vecAzAlt(v) { return { az: (Math.atan2(v.x, -v.z) * R2D + 360) % 360, alt: Math.asin(clamp(v.y / v.length(), -1, 1)) * R2D }; }
function eqVec(raDeg, decDeg) { const c = Math.cos(decDeg * D2R); return [c * Math.cos(raDeg * D2R), c * Math.sin(raDeg * D2R), Math.sin(decDeg * D2R)]; }
function refractionDeg(alt) { // Saemundsson, for an apparent altitude from a true one
  if (alt < -1.9) return 0;
  return 1.02 / Math.tan((alt + 10.3 / (alt + 5.11)) * D2R) / 60;
}
function save() { try { localStorage.setItem('planetarium', JSON.stringify({ lat: S.lat, lon: S.lon, place: S.place, layers: S.layers })); } catch (e) { } }
function load() { try { return JSON.parse(localStorage.getItem('planetarium') || 'null'); } catch (e) { return null; } }

// ------------------------------------------------------------------ time zones
let TZ = null;
async function loadTZ() {
  try {
    const zones = await (await fetch('data/tz.json')).json();
    for (const z of zones) {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const r of z.r) for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1]); }
      z.b = [x0, y0, x1, y1];
    }
    TZ = zones;
  } catch (e) { TZ = []; }
}
function zoneAt(lat, lon) {
  const fixed = { fixed: Math.round(lon / 15) };
  if (!TZ) return fixed;
  for (const z of TZ) {
    if (lon < z.b[0] || lon > z.b[2] || lat < z.b[1] || lat > z.b[3]) continue;
    let inside = false;
    for (const r of z.r) {
      for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
        const xi = r[i], yi = r[i + 1], xj = r[j], yj = r[j + 1];
        if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside;
      }
    }
    if (inside) {
      if (z.tz) { try { new Intl.DateTimeFormat('en-US', { timeZone: z.tz }); return { tz: z.tz }; } catch (e) { } }
      return { fixed: z.z ?? fixed.fixed };
    }
  }
  return fixed;
}
const dtfCache = {};
function dtf(tz) {
  return dtfCache[tz] || (dtfCache[tz] = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'short' }));
}
function zoneParts(ms) { // wall-clock fields and offset (minutes) at the current location
  const z = S.zone || { fixed: 0 };
  if (z.tz) {
    const o = {}; for (const p of dtf(z.tz).formatToParts(new Date(ms))) o[p.type] = p.value;
    let y = +o.year; if (o.era === 'B' || o.era === 'BC') y = 1 - y;
    const asUtc = Date.UTC(y, +o.month - 1, +o.day, +o.hour % 24, +o.minute, +o.second);
    return { y, mo: +o.month, d: +o.day, h: +o.hour % 24, mi: +o.minute, s: +o.second, off: Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60000), abbr: o.timeZoneName };
  }
  const off = z.fixed * 60, dd = new Date(ms + off * 60000);
  const sign = off >= 0 ? '+' : '−', ah = Math.abs(z.fixed);
  return { y: dd.getUTCFullYear(), mo: dd.getUTCMonth() + 1, d: dd.getUTCDate(), h: dd.getUTCHours(), mi: dd.getUTCMinutes(), s: dd.getUTCSeconds(), off, abbr: `UTC${sign}${ah}` };
}
function wallToUtc(y, mo, d, h, mi, s) {
  const wall = Date.UTC(y, mo - 1, d, h, mi, s);
  let off = zoneParts(wall).off;
  off = zoneParts(wall - off * 60000).off;
  return wall - off * 60000;
}
const pad = (n) => String(n).padStart(2, '0');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function fmtLocal(ms, withDate = true, withSec = true) {
  const p = zoneParts(ms);
  const h12 = (p.h % 12) || 12, ap = p.h < 12 ? 'AM' : 'PM';
  const tm = `${h12}:${pad(p.mi)}${withSec ? ':' + pad(p.s) : ''} ${ap}`;
  return withDate ? `${MONTHS[p.mo - 1]} ${p.d}, ${p.y} · ${tm} ${p.abbr}` : `${tm} ${p.abbr}`;
}
function fmtDur(sec) { sec = Math.round(sec); const m = Math.floor(sec / 60), s = sec % 60; return m ? `${m}m ${pad(s)}s` : `${s}s`; }

// ------------------------------------------------------------------ renderer and scene
const canvas = $('gl'), lab = $('labels'), ctx = lab.getContext('2d');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.autoClear = true;
renderer.setClearColor(0x000000, 1);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(S.fov, 1, 1, 5000);
camera.rotation.order = 'YXZ';
const maxAniso = renderer.capabilities.getMaxAnisotropy();

// The equatorial (J2000) group holds the star tiles, constellation lines and RA/Dec grid.
const eqGroup = new THREE.Group(); eqGroup.matrixAutoUpdate = false; scene.add(eqGroup);
const eqMatrix = new THREE.Matrix4();

// Shared GLSL: refract a world direction near the horizon.
const REFRACT_GLSL = `
uniform float uRefr;
vec3 refractDir(vec3 d){
  float alt = asin(clamp(d.y,-1.,1.));
  float h = degrees(alt);
  if (h < -1.9 || uRefr < .5) return d;
  float R = radians(1.02 / tan(radians(h + 10.3/(h + 5.11))) / 60.);
  float a2 = alt + R;
  float k = cos(a2) / max(cos(alt), 1e-5);
  return vec3(d.x*k, sin(a2), d.z*k);
}`;

const starUniforms = { uRefr: { value: 1 }, uThresh: { value: 0 }, uGain: { value: 1 }, uExt: { value: 1 }, uScreenPPD: { value: 15 } };
function starMaterial(tex, texPx, texPPD) {
  return new THREE.ShaderMaterial({
    uniforms: { ...starUniforms, map: { value: tex }, uFade: { value: 1 }, uTexSize: { value: new THREE.Vector2(texPx, texPx) }, uTexPPD: { value: texPPD } },
    vertexShader: REFRACT_GLSL + `
      varying vec2 vUv; varying float vAlt;
      void main(){
        vUv = uv;
        vec3 d = normalize((modelMatrix * vec4(position,1.)).xyz);
        d = refractDir(d);
        vAlt = d.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(d * ${SKY_R}.0, 1.);
      }`,
    fragmentShader: `
      uniform sampler2D map; uniform float uThresh, uGain, uExt, uFade, uScreenPPD, uTexPPD; uniform vec2 uTexSize;
      varying vec2 vUv; varying float vAlt;
      vec4 cubic(float v){ vec4 n = vec4(1.,2.,3.,4.) - v; vec4 s = n*n*n; float x = s.x, y = s.y - 4.*s.x, z = s.z - 4.*s.y + 6.*s.x; return vec4(x, y, z, 6. - x - y - z) / 6.; }
      float bicubicA(vec2 uv){
        uv = uv * uTexSize - .5; vec2 f = fract(uv); uv -= f;
        vec4 xc = cubic(f.x), yc = cubic(f.y);
        vec4 c = uv.xxyy + vec2(-.5, 1.5).xyxy;
        vec4 s = vec4(xc.xz + xc.yw, yc.xz + yc.yw);
        vec4 o = (c + vec4(xc.yw, yc.yw) / s) / uTexSize.xxyy;
        float s0 = texture2D(map, o.xz).a, s1 = texture2D(map, o.yz).a, s2 = texture2D(map, o.xw).a, s3 = texture2D(map, o.yw).a;
        float sx = s.x / (s.x + s.y), sy = s.z / (s.z + s.w);
        return mix(mix(s3, s2, sx), mix(s1, s0, sx), sy);
      }
      void main(){
        float mag = uScreenPPD / uTexPPD;
        float a;
        vec4 tx = texture2D(map, vUv);
        vec3 tint = tx.a > .002 ? clamp(tx.rgb / tx.a, 0., 1.) : vec3(1.);
        if (mag > 1.15) { a = clamp(bicubicA(vUv), 0., 1.); a = pow(a, 1. + .8 * log2(mag)); }
        else a = texture2D(map, vUv).a;
        float s = pow(a, .7) * smoothstep(uThresh, uThresh + .3, a) * 1.5;
        float h = max(vAlt, 0.);
        float am = 1. / (h + .15 * pow(degrees(asin(h)) + 3.885, -1.253));
        float ext = mix(1., pow(10., -.4 * .28 * (am - 1.)), uExt);
        float v = s * uGain * ext * uFade;
        gl_FragColor = vec4(tint * min(v, 1.) + vec3(min(max(v - 1., 0.) * .08, .15)), 1.);
      }`,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide,
  });
}

function tileGeometry(ra0, ra1, de0, de1, seg) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= seg; j++) for (let i = 0; i <= seg; i++) {
    const u = i / seg, v = j / seg;
    const e = eqVec(ra0 + (ra1 - ra0) * u, de0 + (de1 - de0) * v);
    pos.push(e[0] * SKY_R, e[1] * SKY_R, e[2] * SKY_R); uv.push(u, v);
  }
  for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) {
    const a = j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1;
    idx.push(a, b, d, a, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// Tile pyramid: the base level is loaded whole; finer levels load the tiles in view.
const loader = new THREE.TextureLoader();
const levels = [];
let baseLoaded = 0, baseTotal = 1;
async function loadLevel(dir, isBase) {
  let man;
  try { man = await (await fetch(`tiles/${dir}/manifest.json`)).json(); } catch (e) { return null; }
  const L = { dir, w: man.tile_width_deg, px: man.image_pixels, tiles: new Map(), isBase, gain: 1 };
  // A star's dot covers marker_scale / (texels per degree)^2 of sky. The levels are
  // rendered with different dot sizes on purpose, so each one's gain is normalized to
  // the base level; without this a tile switch visibly changes how bright stars look.
  L.light = (man.marker_scale ?? 1) / Math.pow(L.px / L.w, 2);
  for (const t of man.tiles) {
    L.tiles.set(`${t.ra_index},${t.dec_index}`, { ...t, mesh: null, state: 'idle',
      center: eqVec((t.ra_start_deg + t.ra_end_deg) / 2, (t.dec_start_deg + t.dec_end_deg) / 2) });
  }
  levels.push(L); levels.sort((a, b) => b.w - a.w);
  for (const l of levels) l.gain = levels[0].light / l.light;
  if (isBase) { baseTotal = L.tiles.size; for (const t of L.tiles.values()) loadTile(L, t); }
  return L;
}
function loadTile(L, t) {
  if (t.state !== 'idle') return;
  t.state = 'loading';
  const done = (tex) => {
    tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = maxAniso;
    tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.premultiplyAlpha = true; tex.needsUpdate = true;
    const seg = Math.max(2, Math.round(L.w / 2.5));
    const m = new THREE.Mesh(tileGeometry(t.ra_start_deg, t.ra_end_deg, t.dec_start_deg, t.dec_end_deg, seg), starMaterial(tex, L.px, L.px / L.w));
    m.frustumCulled = false; m.renderOrder = L.isBase ? 1 : 2; m.visible = L.isBase;
    eqGroup.add(m); t.mesh = m; t.state = 'ready';
    if (L.isBase) { baseLoaded++; if (baseLoaded >= baseTotal) $('loading').style.display = 'none'; }
  };
  const fail = () => { t.state = 'missing'; if (L.isBase) baseLoaded++; };
  if (t.atlas) {
    atlasImage(L, t.atlas).then((img) => {
      const c = document.createElement('canvas'); c.width = c.height = L.px;
      c.getContext('2d').drawImage(img, t.ax, t.ay, L.px, L.px, 0, 0, L.px, L.px);
      done(new THREE.CanvasTexture(c));
    }).catch(fail);
  } else loader.load(`tiles/${L.dir}/${t.file}`, done, undefined, fail);
}
// Fine tiles ship nine to an atlas PNG, one atlas per base tile; each loads once.
const atlasCache = new Map();
function atlasImage(L, name) {
  const key = `${L.dir}/${name}`;
  if (!atlasCache.has(key)) atlasCache.set(key, new Promise((res, rej) => {
    const img = new Image(); img.onload = () => res(img); img.onerror = rej; img.src = `tiles/${key}`;
  }));
  return atlasCache.get(key);
}
// Decide which tiles draw. A base tile and its finer children swap as one unit, so the
// level never changes partway across the view, and the two cross-fade over a band of zoom.
const _v = new THREE.Vector3(), _cdir = new THREE.Vector3();
function setFade(t, vis, fade) {
  if (!t.mesh) return;
  t.mesh.visible = vis;
  t.mesh.material.uniforms.uFade.value = fade;
}
function updateTiles() {
  if (levels.length < 2) return;
  const base = levels[0], fine = levels[1], ratio = Math.round(base.w / fine.w);
  const blend = smooth(FINE_FOV_HI, FINE_FOV_LO, S.fov);   // 0 all coarse, 1 all fine
  camera.getWorldDirection(_cdir);
  const reach = Math.cos(Math.min(89, S.fov * 0.75 * Math.max(1, camera.aspect) + base.w) * D2R);
  // First pass: start the finer tiles the view needs, and see whether they have all arrived.
  let allReady = true;
  for (const bt of base.tiles.values()) {
    _v.set(...bt.center).applyMatrix4(eqMatrix);
    bt.near = blend > 0 && _v.dot(_cdir) > reach;
    if (!bt.near) continue;
    for (let i = 0; i < ratio; i++) for (let j = 0; j < ratio; j++) {
      const ft = fine.tiles.get(`${bt.ra_index * ratio + i},${bt.dec_index * ratio + j}`);
      if (!ft) continue;
      loadTile(fine, ft);
      if (ft.state !== 'ready' && ft.state !== 'missing') allReady = false;
    }
  }
  // Second pass: one fade for the whole view, so the level never changes partway across it.
  const f = allReady ? blend : 0;
  for (const bt of base.tiles.values()) {
    const g = bt.near ? f : 0;
    setFade(bt, g < 1, 1 - g);
    for (let i = 0; i < ratio; i++) for (let j = 0; j < ratio; j++) {
      const ft = fine.tiles.get(`${bt.ra_index * ratio + i},${bt.dec_index * ratio + j}`);
      if (ft) setFade(ft, g > 0, g * fine.gain);
    }
  }
}

// ------------------------------------------------------------------ lines on the sphere
function lineMaterial(color, alpha, refract = true) {
  return new THREE.ShaderMaterial({
    uniforms: { uRefr: starUniforms.uRefr, uColor: { value: new THREE.Color(...color) }, uAlpha: { value: alpha } },
    vertexShader: REFRACT_GLSL + `
      void main(){
        vec3 d = normalize((modelMatrix * vec4(position,1.)).xyz);
        ${refract ? 'd = refractDir(d);' : ''}
        gl_Position = projectionMatrix * viewMatrix * vec4(d * ${SKY_R}.0, 1.);
      }`,
    fragmentShader: `uniform vec3 uColor; uniform float uAlpha; void main(){ gl_FragColor = vec4(uColor * uAlpha, 1.); }`,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    depthTest: false, depthWrite: false, transparent: true,
  });
}
function greatCircle(a, b, out) { // a, b unit arrays; push segments every ~1°
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const ang = va.angleTo(vb), n = Math.max(1, Math.ceil(ang * R2D));
  let prev = va.clone();
  for (let i = 1; i <= n; i++) {
    const t = i / n, s = Math.sin(ang);
    const p = s < 1e-6 ? vb.clone() : va.clone().multiplyScalar(Math.sin((1 - t) * ang) / s).add(vb.clone().multiplyScalar(Math.sin(t * ang) / s));
    out.push(prev.x * SKY_R, prev.y * SKY_R, prev.z * SKY_R, p.x * SKY_R, p.y * SKY_R, p.z * SKY_R);
    prev = p;
  }
}
function segments(arr, mat, order) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
  const l = new THREE.LineSegments(g, mat); l.frustumCulled = false; l.renderOrder = order; return l;
}
const constMat = lineMaterial([0.42, 0.56, 0.95], 0.38);
const constHiMat = lineMaterial([1.0, 0.72, 0.38], 0.95);
const gridMat = lineMaterial([0.35, 0.55, 0.75], 0.35);
const eclMat = lineMaterial([0.95, 0.7, 0.35], 0.5);
const altazMat = lineMaterial([0.4, 0.75, 0.5], 0.35, false);
let constLines, constHi, eqGrid, eclLine, altazGrid, SKYDATA = { lines: [], names: [], stars: [] };
let SAY = {}, CONSTS = {};
function buildLines() {
  const c = [];
  for (const seg of SKYDATA.lines) for (let i = 1; i < seg.length; i++) greatCircle(eqVec(...seg[i - 1]), eqVec(...seg[i]), c);
  constLines = segments(c, constMat, 3); eqGroup.add(constLines);
  constHi = segments([0, 0, 0, 0, 0, 0], constHiMat, 4); constHi.visible = false; eqGroup.add(constHi);
  const g = [];
  for (let dec = -80; dec <= 80; dec += 10) for (let ra = 0; ra < 360; ra += 2) g.push(...eqVec(ra, dec).map(x => x * SKY_R), ...eqVec(ra + 2, dec).map(x => x * SKY_R));
  for (let ra = 0; ra < 360; ra += 15) for (let dec = -90; dec < 90; dec += 2) g.push(...eqVec(ra, dec).map(x => x * SKY_R), ...eqVec(ra, dec + 2).map(x => x * SKY_R));
  eqGrid = segments(g, gridMat, 3); eqGroup.add(eqGrid);
  const e = [], eps = 23.4392911 * D2R;
  const ecl = (l) => { const x = Math.cos(l), y = Math.sin(l); return [x, y * Math.cos(eps), y * Math.sin(eps)]; };
  for (let l = 0; l < 360; l += 1) e.push(...ecl(l * D2R).map(x => x * SKY_R), ...ecl((l + 1) * D2R).map(x => x * SKY_R));
  eclLine = segments(e, eclMat, 3); eqGroup.add(eclLine);
  const h = [];
  const P = (az, alt) => { const v = azAlt(az, alt); return [v.x * SKY_R, v.y * SKY_R, v.z * SKY_R]; };
  for (let alt = 0; alt <= 80; alt += 10) for (let az = 0; az < 360; az += 2) h.push(...P(az, alt), ...P(az + 2, alt));
  for (let az = 0; az < 360; az += 15) for (let alt = 0; alt < 90; alt += 2) h.push(...P(az, alt), ...P(az, alt + 2));
  altazGrid = segments(h, altazMat, 3); scene.add(altazGrid);
}

// ------------------------------------------------------------------ sky dome (scattered light, added on top of everything celestial)
const skyMat = new THREE.ShaderMaterial({
  uniforms: { uSun: { value: new THREE.Vector3(0, -1, 0) }, uMoon: { value: new THREE.Vector3(0, -1, 0) }, uLevel: { value: 0 },
    uTwi: { value: 0 }, uRing: { value: 0 }, uSunGlow: { value: 0 }, uMoonGlow: { value: 0 }, uFloor: { value: 1 } },
  vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * viewMatrix * vec4(position,1.); }`,
  fragmentShader: `
    uniform vec3 uSun, uMoon; uniform float uLevel, uTwi, uRing, uSunGlow, uMoonGlow, uFloor;
    varying vec3 vDir;
    void main(){
      vec3 d = normalize(vDir);
      float h = clamp(d.y, 0., 1.);
      vec3 zen = vec3(.10,.27,.68), hor = vec3(.56,.70,.88);
      vec3 col = mix(zen, hor, pow(1. - h, 3.2));
      float mu = dot(d, uSun);
      col *= .78 + .22 * mu * mu;
      vec2 a = normalize(d.xz + vec2(1e-6)), b = normalize(uSun.xz + vec2(1e-6));
      float azc = dot(a, b) * .5 + .5;
      col = mix(col, vec3(1.25,.55,.22), uTwi * azc * azc * pow(1. - h, 5.));
      col = mix(col, vec3(.95,.55,.45), uTwi * .25 * pow(1. - azc, 3.) * pow(1. - h, 7.));
      col *= uLevel;
      float m = max(mu, 0.);
      col += vec3(1., .93, .82) * uSunGlow * (.06 * pow(m, 10.) + .35 * pow(m, 400.));
      col += vec3(1., .58, .30) * uRing * pow(1. - h, 9.);
      float mm = max(dot(d, uMoon), 0.); col += vec3(.75,.82,1.) * uMoonGlow * (.15 * pow(mm, 60.) + pow(mm, 3000.));
      col += vec3(.004,.006,.013) * uFloor * (1. + 3. * pow(1. - h, 6.));
      gl_FragColor = vec4(col, 1.);
    }`,
  side: THREE.BackSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  depthTest: false, depthWrite: false, transparent: true,
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(950, 64, 32), skyMat);
skyDome.renderOrder = 20; skyDome.frustumCulled = false; scene.add(skyDome);

// ------------------------------------------------------------------ Sun: disk, aureole, corona, beads
function billboard(frag, uniforms, order) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: frag, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    depthTest: false, depthWrite: false, transparent: true,
  }));
  m.renderOrder = order; m.frustumCulled = false; scene.add(m); return m;
}
const sunDisk = billboard(`
  uniform vec3 uColor; uniform float uI; varying vec2 vP;
  void main(){ float r = length(vP); if (r > 1.) discard;
    float mu = sqrt(1. - r*r); vec3 ld = vec3(1. - .55*(1.-mu), 1. - .65*(1.-mu), 1. - .78*(1.-mu));
    gl_FragColor = vec4(uColor * ld * uI * 1.6, 1.); }`, { uColor: { value: new THREE.Color(1, .97, .9) }, uI: { value: 1 } }, 10);
const CORONA_K = 6;
const corona = billboard(`
  uniform float uI, uChromo, uSeed; varying vec2 vP;
  float hash(float n){ return fract(sin(n)*43758.5453); }
  void main(){
    float r = length(vP) * ${CORONA_K}.0; if (r < .98) discard;
    float a = atan(vP.y, vP.x);
    float st = 0.;
    for (int i = 0; i < 9; i++){ float fi = float(i); st += .5 * pow(.5 + .5 * sin(a * (2. + fi * 1.7) + hash(fi + uSeed) * 6.28), 6.); }
    float polar = .55 + .45 * pow(abs(cos(a)), .6);
    float I = pow(max(r - .97, .01), -1.15) * .09 * (1. + st * polar * smoothstep(1., 1.6, r)) * polar;
    I *= smoothstep(${CORONA_K}.0, ${CORONA_K}.0 * .55, r);
    vec3 c = vec3(.92,.95,1.) * I * uI;
    c += vec3(1., .25, .45) * uChromo * smoothstep(1.06, 1.0, r) * smoothstep(.98, 1.0, r) * 1.5;
    gl_FragColor = vec4(c, 1.);
  }`, { uI: { value: 0 }, uChromo: { value: 0 }, uSeed: { value: 3.7 } }, 8);
const AUREOLE_K = 40;
const aureole = billboard(`
  uniform float uI; uniform vec3 uColor; varying vec2 vP;
  void main(){ float r = max(length(vP) * ${AUREOLE_K}.0, 1.);
    float I = (.9 / (r*r*r) + .05 / r) * smoothstep(${AUREOLE_K}.0, ${AUREOLE_K}.0 * .3, r);
    gl_FragColor = vec4(uColor * I * uI, 1.); }`, { uI: { value: 1 }, uColor: { value: new THREE.Color(1, .95, .85) } }, 9);
const bead = billboard(`
  uniform float uI; varying vec2 vP;
  void main(){ float r = length(vP); float I = exp(-r*r*40.) * 3. + .12 / (r*r*120. + 1.) * smoothstep(1., .2, r);
    float spike = exp(-abs(vP.x)*60.) * exp(-abs(vP.y)*5.) + exp(-abs(vP.y)*60.) * exp(-abs(vP.x)*5.);
    gl_FragColor = vec4(vec3(1., .97, .92) * (I + spike * .35) * uI, 1.); }`, { uI: { value: 0 } }, 12);

// A supernova's brightness over time, interpolated through the milestones the chronicles fix.
function novaMag(n, ms) {
  const t = (ms - n.start) / 86400000;
  if (t < -n.rise) return null;
  if (t < 0) return n.peak + (-t / n.rise) * 9;            // climbing into view
  const c = n.curve;
  if (t > c[c.length - 1][0]) return null;                  // gone for good
  for (let i = 1; i < c.length; i++) if (t <= c[i][0]) {
    const f = (t - c[i - 1][0]) / (c[i][0] - c[i - 1][0]);
    return c[i - 1][1] + f * (c[i][1] - c[i - 1][1]);
  }
  return null;
}
const NOVA_K = 3;
const novaMeshes = NOVAE.map(() => {
  const m = billboard(`
    uniform float uI; varying vec2 vP;
    void main(){
      float r = length(vP);
      float core = exp(-r*r*11.) * 1.7;
      float halo = .05 / (r*r*16. + 1.) * smoothstep(1., .12, r);
      float sp = exp(-abs(vP.x)*13.) * exp(-abs(vP.y)*2.2) + exp(-abs(vP.y)*13.) * exp(-abs(vP.x)*2.2);
      gl_FragColor = vec4(vec3(1., .95, .90) * ((core + halo + sp * .22) * uI), 1.);
    }`, { uI: { value: 0 } }, 7);
  m.visible = false;
  return m;
});

// ------------------------------------------------------------------ Moon and planet disks
function moonTexture() {
  const W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#b9b6ae'; g.fillRect(0, 0, W, H);
  const xy = (lon, lat) => [((0.25 + lon / 360) % 1 + 1) % 1 * W, (90 - lat) / 180 * H];
  const blob = (lon, lat, rx, ry, col, n = 14) => {
    for (let k = 0; k < n; k++) {
      const [x, y] = xy(lon + (rnd() - .5) * rx * .9, lat + (rnd() - .5) * ry * .9);
      const r = (rx + ry) / 4 * (0.45 + rnd() * .6) * W / 360 / Math.max(.35, Math.cos(lat * D2R));
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; for (const dx of [-W, 0, W]) { g.beginPath(); g.ellipse(x + dx, y, r, r * Math.cos(lat * D2R) * 1.1 + r * .2, 0, 0, 7); g.fill(); }
    }
  };
  for (let i = 0; i < 1400; i++) { // highland mottling and craters
    const lon = rnd() * 360 - 180, lat = Math.asin(rnd() * 2 - 1) * R2D, [x, y] = xy(lon, lat), r = Math.pow(rnd(), 3) * 9 + 1;
    g.fillStyle = `rgba(${rnd() < .5 ? '255,255,250' : '60,58,55'},${.05 + rnd() * .08})`;
    g.beginPath(); g.ellipse(x, y, r / Math.max(.3, Math.cos(lat * D2R)), r, 0, 0, 7); g.fill();
  }
  const MARE = 'rgba(70,70,74,.55)';
  [[-57, 18, 50, 40], [-17, 33, 30, 22], [17, 28, 18, 16], [31, 8, 22, 18], [59, 17, 14, 12], [51, -8, 16, 16], [35, -15, 10, 10],
    [-17, -21, 22, 16], [-39, -24, 12, 10], [1, 56, 50, 7], [4, 13, 10, 8], [-23, -10, 12, 9], [-12, 10, 12, 8], [86, 2, 8, 8], [-30, -40, 6, 5]]
    .forEach(([lo, la, rx, ry]) => blob(lo, la, rx, ry, MARE));
  // bright ray craters: Tycho and Copernicus
  for (const [lo, la, n] of [[-11, -43, 26], [-20, 10, 14], [-38, 8, 8]]) {
    const [x, y] = xy(lo, la);
    for (let k = 0; k < n; k++) {
      const a = rnd() * 6.283, L = 30 + rnd() * 160;
      g.strokeStyle = `rgba(255,255,250,${.04 + rnd() * .05})`; g.lineWidth = 1 + rnd() * 2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L * .8); g.stroke();
    }
    g.fillStyle = 'rgba(255,255,250,.6)'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = maxAniso; return t;
}
const bodyVS = `
  varying vec3 vN; varying vec2 vUv;
  void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position,1.); }`;
const bodyFS = `
  uniform sampler2D map; uniform float uUseMap, uBright, uEarthshine, uShadow;
  uniform vec3 uTint, uLight, uBodyKm, uSunKm, uEarthKm; uniform float uBodyRkm;
  varying vec3 vN; varying vec2 vUv;
  void main(){
    vec3 N = normalize(vN);
    float c = dot(N, uLight);
    float lam = max(c, 0.);
    float lit = mix(lam, pow(lam, .45), .6) * smoothstep(-.02, .06, c);
    vec3 alb = uUseMap > .5 ? texture2D(map, vUv).rgb * 1.08 : uTint;
    float sh = 1.; vec3 tint = vec3(1.);
    if (uShadow > .5) {
      vec3 P = uBodyKm + N * uBodyRkm;
      vec3 ax = normalize(uEarthKm - uSunKm);
      vec3 rel = P - uEarthKm;
      float x = dot(rel, ax);
      float r = length(rel - x * ax);
      float Ds = length(uSunKm - uEarthKm);
      float Re = ${R_EARTH}.0 * 1.02, Rs = ${R_SUN}.0;
      float ru = Re - x * (Rs - Re) / Ds, rp = Re + x * (Rs + Re) / Ds;
      if (x > 0.) {
        if (r < ru) { float q = r / ru; sh = mix(.075, .16, q*q); tint = mix(vec3(1.,.32,.13), vec3(1.,.55,.30), q*q*q); }
        else if (r < rp) { float f = (r - ru) / (rp - ru); sh = mix(.22, 1., pow(f, .7)); tint = mix(vec3(1.,.75,.6), vec3(1.), smoothstep(0.,.4,f)); }
      }
    }
    vec3 col = alb * (lit * sh * uBright) * tint + alb * uEarthshine * (1. - lam);
    gl_FragColor = vec4(col, 1.);
  }`;
function bodyMaterial(useMap, tex, tint) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: tex }, uUseMap: { value: useMap ? 1 : 0 }, uBright: { value: 1 }, uEarthshine: { value: 0 }, uShadow: { value: 0 },
      uTint: { value: new THREE.Vector3(...tint) }, uLight: { value: new THREE.Vector3(1, 0, 0) },
      uBodyKm: { value: new THREE.Vector3() }, uSunKm: { value: new THREE.Vector3() }, uEarthKm: { value: new THREE.Vector3(0, -R_EARTH, 0) }, uBodyRkm: { value: R_MOON } },
    vertexShader: bodyVS, fragmentShader: bodyFS, depthTest: false, depthWrite: false, transparent: true,
  });
}
// The Moon draws twice: a black occluder that hides the Sun and stars behind it, then its lit face added on top.
const moonGeo = new THREE.SphereGeometry(1, 96, 64);
const moonOcc = new THREE.Mesh(moonGeo, new THREE.MeshBasicMaterial({ color: 0x000000, depthTest: false, depthWrite: false, transparent: true }));
moonOcc.renderOrder = 13; moonOcc.frustumCulled = false; scene.add(moonOcc);
const moonMat = bodyMaterial(true, null, [1, 1, 1]);
moonMat.uniforms.uShadow.value = 1;
moonMat.blending = THREE.CustomBlending; moonMat.blendSrc = THREE.OneFactor; moonMat.blendDst = THREE.OneFactor; moonMat.transparent = true;
const moonMesh = new THREE.Mesh(moonGeo, moonMat); moonMesh.renderOrder = 14; moonMesh.frustumCulled = false; scene.add(moonMesh);

const planetMeshes = PLANETS.map(([name, col]) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), bodyMaterial(false, null, col));
  m.renderOrder = 6; m.frustumCulled = false; m.visible = false; scene.add(m); return m;
});
// Planet points (when too small to show a disk)
const ptGeo = new THREE.BufferGeometry();
ptGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(PLANETS.length * 3), 3));
ptGeo.setAttribute('size', new THREE.Float32BufferAttribute(new Float32Array(PLANETS.length), 1));
ptGeo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(PLANETS.length * 3), 3));
const planetPoints = new THREE.Points(ptGeo, new THREE.ShaderMaterial({
  vertexShader: `attribute float size; attribute vec3 color; varying vec3 vC;
    void main(){ vC = color; gl_PointSize = size; gl_Position = projectionMatrix * viewMatrix * vec4(position,1.); }`,
  fragmentShader: `varying vec3 vC; void main(){ vec2 p = gl_PointCoord * 2. - 1.; float r = dot(p,p); if (r > 1.) discard;
    gl_FragColor = vec4(vC * (exp(-r * 3.5) * 1.2), 1.); }`,
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, transparent: true,
}));
planetPoints.renderOrder = 5; planetPoints.frustumCulled = false; scene.add(planetPoints);

// ------------------------------------------------------------------ ground and horizon silhouettes
const HZ_W = 8192, HZ_H = 384, HZ_DPP = 360 / HZ_W, HZ_BOTTOM = -2, HZ_TOP = HZ_BOTTOM + HZ_H * HZ_DPP;
function horizonTexture() {
  const c = document.createElement('canvas'); c.width = HZ_W; c.height = HZ_H;
  const g = c.getContext('2d');
  let seed = 20240408; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const X = (az) => az / HZ_DPP, Y = (alt) => (HZ_TOP - alt) / HZ_DPP;
  const fill = (depth, win = 0, grass = 0) => `rgb(${Math.round(depth * 255)},${Math.round(grass * 255)},${Math.round(win * 255)})`;
  const wrap = (draw) => { for (const dx of [-HZ_W, 0, HZ_W]) { g.save(); g.translate(dx, 0); draw(); g.restore(); } };
  const noise1 = (n, amp) => { const p = []; for (let i = 0; i < n; i++) p.push(rnd() * amp); return (t) => { const f = t * n, i = Math.floor(f), u = f - i, a = p[((i % n) + n) % n], b = p[((i + 1) % n + n) % n]; return a + (b - a) * (u * u * (3 - 2 * u)); }; };
  const southLow = (az) => 1 - 0.55 * smooth(100, 150, az) * (1 - smooth(210, 260, az));
  // far ridge (hazy)
  { const n1 = noise1(9, 1.6), n2 = noise1(37, .5);
    g.fillStyle = fill(.85); g.beginPath(); g.moveTo(0, HZ_H);
    for (let x = 0; x <= HZ_W; x += 8) { const az = x * HZ_DPP; g.lineTo(x, Y(.35 + (n1(az / 360) + n2(az / 360)) * southLow(az))); }
    g.lineTo(HZ_W, HZ_H); g.fill(); }
  // middle tree line
  { const n1 = noise1(23, 1.3), n2 = noise1(160, .55), n3 = noise1(900, .25);
    g.fillStyle = fill(.45); g.beginPath(); g.moveTo(0, HZ_H);
    for (let x = 0; x <= HZ_W; x += 3) { const az = x * HZ_DPP, t = az / 360; g.lineTo(x, Y(.2 + (n1(t) + n2(t) + n3(t)) * southLow(az))); }
    g.lineTo(HZ_W, HZ_H); g.fill(); }
  // ground band
  g.fillStyle = fill(0, 0, 1); g.fillRect(0, Y(0.05), HZ_W, HZ_H);
  // trees
  const conifer = (az, h, w, depth) => wrap(() => {
    const x = X(az), base = Y(0), top = Y(h), hw = X(w) / 2; g.fillStyle = fill(depth);
    g.fillRect(x - hw * .08, Y(h * .12), hw * .16, base - Y(h * .12));
    const tiers = 7 + Math.floor(rnd() * 4);
    for (let i = 0; i < tiers; i++) {
      const f0 = i / tiers, y0 = Y(h * (.1 + f0 * .9)), y1 = Y(Math.min(h, h * (.1 + (i + 1.6) / tiers * .9)));
      const wd = hw * (1 - f0 * .85) * (0.85 + rnd() * .3);
      g.beginPath(); g.moveTo(x - wd, y0); g.lineTo(x + (rnd() - .5) * wd * .2, y1 < top ? top : y1); g.lineTo(x + wd, y0); g.fill();
    }
  });
  const oak = (az, h, w, depth) => wrap(() => {
    const x = X(az), base = Y(0); g.fillStyle = fill(depth);
    g.beginPath(); g.moveTo(x - X(w) * .05, base); g.lineTo(x - X(w) * .03, Y(h * .45)); g.lineTo(x + X(w) * .03, Y(h * .45)); g.lineTo(x + X(w) * .05, base); g.fill();
    const n = 14 + Math.floor(rnd() * 10);
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI, rr = rnd();
      const cx = x + Math.cos(a) * X(w) * .38 * rr * 1.2, cy = Y(h * .62 + Math.sin(a) * h * .3 * rr);
      const r = X(w) * (.12 + rnd() * .14);
      g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
    }
    g.lineWidth = 2; g.strokeStyle = fill(depth);
    for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(x, Y(h * .45)); g.lineTo(x + (rnd() - .5) * X(w) * .7, Y(h * (.6 + rnd() * .2))); g.stroke(); }
  });
  const bare = (az, h, w, depth) => wrap(() => { // leafless tree, recursive branches
    const x = X(az); g.strokeStyle = fill(depth); g.lineCap = 'round';
    const br = (x0, y0, ang, len, wid, d) => {
      const x1 = x0 + Math.cos(ang) * len, y1 = y0 - Math.sin(ang) * len;
      g.lineWidth = wid; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      if (d > 0) for (let k = 0; k < 2 + (rnd() < .4 ? 1 : 0); k++) br(x1, y1, ang + (rnd() - .5) * 1.3, len * (.62 + rnd() * .15), wid * .62, d - 1);
    };
    br(x, Y(0), Math.PI / 2, (Y(0) - Y(h)) * .34, Math.max(2, X(w) * .07), 6);
  });
  // farm: house with lit windows, barn, silo
  const house = (az, depth) => wrap(() => {
    const x = X(az), w = X(2.6), h = Y(0) - Y(1.15), roof = Y(0) - Y(1.9), base = Y(0);
    g.fillStyle = fill(depth);
    g.fillRect(x, base - h, w, h);
    g.beginPath(); g.moveTo(x - 4, base - h); g.lineTo(x + w / 2, base - roof); g.lineTo(x + w + 4, base - h); g.fill();
    g.fillRect(x + w * .72, base - roof - 8, w * .09, roof * .45);                              // chimney
    g.fillRect(x + w, base - h * .6, w * .45, h * .6);                                           // porch
    g.fillStyle = fill(depth, 1);
    for (const fx of [.14, .42, .74]) g.fillRect(x + w * fx, base - h * .72, w * .11, h * .3);   // windows
    g.fillRect(x + w * .44, base - roof * .78, w * .1, h * .14);                                 // attic
  });
  const barn = (az, depth) => wrap(() => {
    const x = X(az), w = X(3.6), h = Y(0) - Y(1.5), base = Y(0);
    g.fillStyle = fill(depth);
    g.beginPath(); g.moveTo(x, base); g.lineTo(x, base - h); g.lineTo(x + w * .2, base - h * 1.55); g.lineTo(x + w * .5, base - h * 1.8);
    g.lineTo(x + w * .8, base - h * 1.55); g.lineTo(x + w, base - h); g.lineTo(x + w, base); g.fill();
    const sx = x + w * 1.08, sw = X(.95), sh = Y(0) - Y(3.2);                                     // silo
    g.fillRect(sx, base - sh, sw, sh); g.beginPath(); g.arc(sx + sw / 2, base - sh, sw / 2, Math.PI, 0); g.fill();
    g.fillStyle = fill(depth, .5); g.fillRect(x + w * .45, base - h * 1.25, w * .1, h * .15);   // hayloft light
  });
  const tower = (az, depth) => wrap(() => {      // distant water tower with a red beacon
    const x = X(az), base = Y(0), top = Y(4.2), w = X(1.3);
    g.strokeStyle = fill(depth); g.lineWidth = 3;
    for (const f of [-.35, -.12, .12, .35]) { g.beginPath(); g.moveTo(x + w * f * 1.4, base); g.lineTo(x + w * f * .7, top + 14); g.stroke(); }
    g.fillStyle = fill(depth); g.beginPath(); g.ellipse(x, top, w * .5, (base - top) * .14, 0, 0, 7); g.fill();
    g.fillRect(x - w * .5, top - (base - top) * .02, w, (base - top) * .14);
    g.beginPath(); g.moveTo(x - w * .5, top); g.lineTo(x, top - (base - top) * .17); g.lineTo(x + w * .5, top); g.fill();
    g.fillStyle = fill(depth, 1); g.fillRect(x - 2, top - (base - top) * .2 - 3, 4, 4);
  });
  const poles = (az0, az1, h, depth) => { // telephone poles with sagging wires
    const n = Math.round((az1 - az0) / 7), pts = [];
    for (let i = 0; i <= n; i++) { const az = az0 + (az1 - az0) * i / n, hh = h * (0.92 + rnd() * .1) * (1 - 0.5 * Math.abs(i - n / 2) / n); pts.push([az, hh]); }
    wrap(() => {
      g.fillStyle = fill(depth); g.strokeStyle = fill(depth);
      for (const [az, hh] of pts) {
        const x = X(az); g.fillRect(x - 2, Y(hh), 4, Y(0) - Y(hh));
        g.fillRect(x - X(.5), Y(hh * .93), X(1), 3);
      }
      g.lineWidth = 1.2;
      for (let i = 1; i < pts.length; i++) for (const k of [-.4, 0, .4]) {
        const [a0, h0] = pts[i - 1], [a1, h1] = pts[i];
        g.beginPath(); g.moveTo(X(a0) + X(k), Y(h0 * .93)); g.quadraticCurveTo((X(a0) + X(a1)) / 2 + X(k), Y((h0 + h1) / 2 * .93 - 1.1), X(a1) + X(k), Y(h1 * .93)); g.stroke();
      }
    });
  };
  const fence = (az0, az1, depth) => wrap(() => {
    g.fillStyle = fill(depth); g.strokeStyle = fill(depth); g.lineWidth = 2;
    for (let az = az0; az <= az1; az += .9) g.fillRect(X(az) - 1.5, Y(.42), 3, Y(0) - Y(.42));
    for (const h of [.18, .34]) { g.beginPath(); g.moveTo(X(az0), Y(h)); g.lineTo(X(az1), Y(h)); g.stroke(); }
  });
  // place things: tallest in the north, low across the south so the ecliptic stays clear
  tower(62, .55);
  for (let az = 0; az < 360; az += 1.2 + rnd() * 3) {
    const lowS = southLow(az), r = rnd();
    if (az > 196 && az < 214) continue;                       // gap for the farm
    const h = (r < .5 ? 2.2 + rnd() * 3.5 : 1.4 + rnd() * 2.2) * lowS * (0.8 + 0.6 * (1 - lowS < .1 ? 1 : 0));
    const depth = .12 + rnd() * .25;
    if (rnd() < .38) conifer(az, h * 1.1, h * .38, depth);
    else if (rnd() < .8) oak(az, h, h * .9, depth);
    else bare(az, h, h * .9, depth);
  }
  for (const [az, h, w, type] of [[338, 9.5, 3.2, 'c'], [343, 7.5, 6, 'o'], [349, 10.5, 3.5, 'c'], [12, 8, 7, 'o'], [24, 11, 3.8, 'c'],
    [292, 7, 6, 'o'], [300, 8.5, 3, 'c'], [95, 6, 5.5, 'b'], [268, 5.5, 5, 'b'], [178, 3.2, 3, 'o'], [228, 3.6, 1.4, 'c']]) {
    if (type === 'c') conifer(az, h, w, 0); else if (type === 'o') oak(az, h, w, 0); else bare(az, h, w, 0);
  }
  house(199, 0); barn(206, .05);
  poles(110, 170, 2.6, .04);
  fence(150, 196, 0); fence(214, 250, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = maxAniso;
  t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
const groundUniforms = { uLight: { value: .5 }, uHaze: { value: new THREE.Color() }, uNight: { value: 0 } };
const bandGeo = (() => {
  const N = 512, pos = [], uv = [], idx = [], r = 600;
  for (let i = 0; i <= N; i++) {
    const az = i / N * 360;
    for (const [alt, v] of [[HZ_BOTTOM, 0], [HZ_TOP, 1]]) { const p = azAlt(az, alt); pos.push(p.x * r, p.y * r, p.z * r); uv.push(i / N, v); }
  }
  for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
})();
const band = new THREE.Mesh(bandGeo, new THREE.ShaderMaterial({
  uniforms: { ...groundUniforms, map: { value: null } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position,1.); }`,
  fragmentShader: `
    uniform sampler2D map; uniform float uLight, uNight; uniform vec3 uHaze; varying vec2 vUv;
    void main(){
      vec4 t = texture2D(map, vUv);
      if (t.a < .01) discard;
      float depth = t.r / max(t.a, .001), win = t.b / max(t.a, .001), grass = t.g / max(t.a, .001);
      vec3 near = mix(vec3(.055,.075,.040), vec3(.16,.22,.09), grass) * uLight;
      vec3 c = mix(near, uHaze, depth * .75);
      c += vec3(1., .72, .36) * win * uNight;
      gl_FragColor = vec4(c, t.a);
    }`,
  transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
}));
band.renderOrder = 30; band.frustumCulled = false; scene.add(band);
const groundCap = new THREE.Mesh(new THREE.SphereGeometry(590, 64, 16, 0, Math.PI * 2, Math.PI / 2 - HZ_BOTTOM * -1 * D2R + 0.002, Math.PI / 2),
  new THREE.ShaderMaterial({
    uniforms: groundUniforms,
    vertexShader: `varying float vY; void main(){ vY = normalize(position).y; gl_Position = projectionMatrix * viewMatrix * vec4(position,1.); }`,
    fragmentShader: `uniform float uLight; varying float vY; void main(){ gl_FragColor = vec4(vec3(.16,.22,.09) * uLight * (1. + vY * .35), 1.); }`,
    depthTest: false, depthWrite: false, side: THREE.DoubleSide, transparent: true,
  }));
groundCap.renderOrder = 29; groundCap.frustumCulled = false; scene.add(groundCap);

// ------------------------------------------------------------------ astronomy each frame
const SKY = { bodies: {}, sun: null, moon: null, obsc: 0, kind: '', lunar: '', mags: {}, magsT: 0 };
const sunV = new THREE.Vector3(), moonV = new THREE.Vector3(), sunT = new THREE.Vector3(), moonT = new THREE.Vector3();
function dayLevel(alt) {
  const P = [[-18, .0004], [-12, .0025], [-9, .007], [-6, .03], [-3, .1], [0, .28], [5, .65], [10, .88], [20, 1]];
  if (alt <= P[0][0]) return 0;
  if (alt >= 20) return 1;
  for (let i = 1; i < P.length; i++) if (alt <= P[i][0]) {
    const [a0, l0] = P[i - 1], [a1, l1] = P[i], t = (alt - a0) / (a1 - a0);
    return Math.exp(Math.log(l0) + (Math.log(l1) - Math.log(l0)) * t) * (i === 1 ? smooth(-18, -16, alt) * 0.7 + 0.3 : 1);
  }
  return 1;
}
function overlapFraction(r1, r2, d) { // fraction of circle 1 (Sun) covered by circle 2 (Moon)
  if (d >= r1 + r2) return 0;
  if (d <= Math.abs(r2 - r1)) return r2 >= r1 ? 1 : (r2 * r2) / (r1 * r1);
  const a = r1 * r1 * Math.acos((d * d + r1 * r1 - r2 * r2) / (2 * d * r1)), b = r2 * r2 * Math.acos((d * d + r2 * r2 - r1 * r1) / (2 * d * r2));
  const c = 0.5 * Math.sqrt((-d + r1 + r2) * (d + r1 - r2) * (d - r1 + r2) * (d + r1 + r2));
  return (a + b - c) / (Math.PI * r1 * r1);
}
function lunarShadow(moonKm, sunKm) { // at the Moon's centre: 'umbra', 'partial', 'penumbra' or ''
  const E = new THREE.Vector3(0, -R_EARTH, 0), ax = E.clone().sub(sunKm).normalize(), rel = moonKm.clone().sub(E);
  const x = rel.dot(ax); if (x <= 0) return { kind: '', f: 1 };
  const r = rel.clone().sub(ax.clone().multiplyScalar(x)).length(), Ds = sunKm.distanceTo(E), Re = R_EARTH * 1.02;
  const ru = Re - x * (R_SUN - Re) / Ds, rp = Re + x * (R_SUN + Re) / Ds;
  if (r + R_MOON < ru) return { kind: 'total', f: .02 };
  if (r - R_MOON < ru) return { kind: 'partial', f: .02 + .98 * clamp((r + R_MOON - ru) / (2 * R_MOON), 0, 1) * .6 };
  if (r - R_MOON < rp) return { kind: 'penumbral', f: .4 + .6 * clamp((r - ru) / (rp - ru), 0, 1) };
  return { kind: '', f: 1 };
}
function computeSky() {
  const time = A.MakeTime(new Date(S.t));
  const obs = new A.Observer(S.lat, S.lon, 0);
  const rot = A.Rotation_EQJ_HOR(time, obs);
  const col = (x, y, z) => { const h = A.RotateVector(rot, new A.Vector(x, y, z, time)); return [-h.y, h.z, -h.x]; };
  const cx = col(1, 0, 0), cy = col(0, 1, 0), cz = col(0, 0, 1);
  eqMatrix.set(cx[0], cy[0], cz[0], 0, cx[1], cy[1], cz[1], 0, cx[2], cy[2], cz[2], 0, 0, 0, 0, 1);
  eqGroup.matrix.copy(eqMatrix); eqGroup.matrixWorldNeedsUpdate = true;
  const refr = S.layers.refraction ? 'normal' : null;
  const get = (name) => {
    const eq = A.Equator(name, time, obs, true, true);
    const app = A.Horizon(time, obs, eq.ra, eq.dec, refr), tru = A.Horizon(time, obs, eq.ra, eq.dec, null);
    return { name, ra: eq.ra, dec: eq.dec, distAU: eq.dist, az: app.azimuth, alt: app.altitude, altTrue: tru.altitude,
      vec: azAlt(app.azimuth, app.altitude), vecTrue: azAlt(tru.azimuth, tru.altitude) };
  };
  const sun = get('Sun'), moon = get('Moon');
  sun.radius = Math.asin(R_SUN / (sun.distAU * KM_PER_AU)); moon.radius = Math.asin(R_MOON / (moon.distAU * KM_PER_AU));
  SKY.sun = sun; SKY.moon = moon; SKY.bodies = { Sun: sun, Moon: moon };
  for (const [name, , rkm] of PLANETS) { const b = get(name); b.radius = Math.asin(rkm / (b.distAU * KM_PER_AU)); SKY.bodies[name] = b; }
  if (Math.abs(S.t - SKY.magsT) > 3600e3 / 4 || !SKY.mags.Venus) {
    for (const [name] of PLANETS) { try { SKY.mags[name] = A.Illumination(name, time).mag; } catch (e) { SKY.mags[name] = 6; } }
    try { const il = A.Illumination('Moon', time); SKY.moonFrac = il.phase_fraction; SKY.moonMag = il.mag; } catch (e) { }
    SKY.moonPhase = A.MoonPhase(time); SKY.magsT = S.t;
  }
  // geometry in kilometres, observer at the origin
  sunT.copy(sun.vecTrue).multiplyScalar(sun.distAU * KM_PER_AU); moonT.copy(moon.vecTrue).multiplyScalar(moon.distAU * KM_PER_AU);
  const sep = sun.vecTrue.angleTo(moon.vecTrue);
  SKY.sep = sep;
  SKY.obsc = overlapFraction(sun.radius, moon.radius, sep);
  SKY.kind = SKY.obsc <= 0 ? '' : (sep <= moon.radius - sun.radius ? 'total' : (sep <= sun.radius - moon.radius ? 'annular' : 'partial'));
  const ls = lunarShadow(moonT, sunT); SKY.lunar = ls.kind; SKY.moonShadowF = ls.f;
  SKY.novae = NOVAE.map((n) => ({ n, mag: novaMag(n, S.t) }));
  SKY.time = time; SKY.obs = obs;
}

// ------------------------------------------------------------------ apply astronomy to the scene
const _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
const POLE_MOON = eqVec(269.9949, 66.5392);
function pxPerRad() { return lab.height / (2 * Math.tan(S.fov * D2R / 2)); }
function updateScene() {
  const sun = SKY.sun, moon = SKY.moon, L = S.layers;
  const atm = L.atmosphere ? 1 : 0;
  const eclVis = 1 - SKY.obsc;
  const sunUp = sun.alt;
  // sky brightness
  let level = dayLevel(sunUp) * (SKY.obsc > 0 ? 0.04 + 0.96 * Math.pow(eclVis, 0.45) : 1);
  const totality = SKY.kind === 'total' ? 1 : 0;
  const moonSky = .006 * (SKY.moonFrac || 0) * Math.max(0, Math.sin(moon.alt * D2R)) * SKY.moonShadowF * (1 - smooth(-12, -4, sunUp) * 0);
  level = level * atm;
  const skyLum = level + moonSky * atm;
  skyMat.uniforms.uSun.value.copy(sun.vec); skyMat.uniforms.uMoon.value.copy(moon.vec);
  skyMat.uniforms.uLevel.value = level + moonSky * atm * 0.8;
  skyMat.uniforms.uTwi.value = atm * smooth(12, 0, sunUp) * smooth(-16, -2, sunUp) * (1 - SKY.obsc * .9);
  skyMat.uniforms.uRing.value = atm * totality * dayLevel(sunUp) * 0.14 + atm * smooth(.9, 1, SKY.obsc) * (1 - totality) * dayLevel(sunUp) * .02;
  skyMat.uniforms.uSunGlow.value = atm * Math.pow(eclVis, 1.2) * smooth(-3, 2, sunUp);
  skyMat.uniforms.uMoonGlow.value = atm * .22 * (SKY.moonFrac || 0) * SKY.moonShadowF * smooth(5, -8, sunUp);
  skyMat.uniforms.uFloor.value = atm;
  skyDome.visible = atm > 0;
  // stars fade as the sky brightens
  const th = clamp((Math.log10(Math.max(skyLum, 1e-6)) - Math.log10(.0025)) / (Math.log10(.45) - Math.log10(.0025)), 0, 1) * 0.98;
  starUniforms.uThresh.value = th; starUniforms.uGain.value = 1.0 - th * 0.3;
  starUniforms.uExt.value = atm; starUniforms.uRefr.value = L.refraction ? 1 : 0;
  starUniforms.uScreenPPD.value = pxPerRad() * D2R;
  // equatorial overlays
  const nightA = clamp(1 - th * 1.25, 0.06, 1);
  if (constHi) constHi.visible = L.constLines && !!(S.selected && S.selected.kind === 'constellation' && CONSTS[S.selected.name]?.p?.length);
  if (constLines) { constLines.visible = L.constLines; eqGrid.visible = L.eqgrid; eclLine.visible = L.ecliptic; altazGrid.visible = L.altaz;
    constMat.uniforms.uAlpha.value = .34 * nightA; gridMat.uniforms.uAlpha.value = .33 * nightA; eclMat.uniforms.uAlpha.value = .5 * nightA; altazMat.uniforms.uAlpha.value = .35 * nightA; }
  // Sun
  const placeBB = (m, dir, dist, radius) => { m.position.copy(dir).multiplyScalar(dist); m.quaternion.copy(camera.quaternion); m.scale.setScalar(dist * Math.tan(radius)); };
  placeBB(sunDisk, sun.vec, SUN_R, sun.radius);
  placeBB(corona, sun.vec, SUN_R, sun.radius * CORONA_K);
  placeBB(aureole, sun.vec, SUN_R, sun.radius * AUREOLE_K);
  const redden = atm * (1 - smooth(-1, 12, sun.alt));
  sunDisk.material.uniforms.uColor.value.setRGB(1, .97 - .35 * redden, .9 - .65 * redden);
  aureole.material.uniforms.uColor.value.setRGB(1, .95 - .3 * redden, .85 - .55 * redden);
  aureole.material.uniforms.uI.value = (0.35 + 0.65 * atm) * Math.pow(eclVis, 1.5);
  const cor = SKY.kind === 'total' ? 1 : smooth(.992, .9995, SKY.obsc) * (moon.radius > sun.radius ? 1 : 0);
  corona.material.uniforms.uI.value = cor;
  corona.material.uniforms.uChromo.value = SKY.kind === 'total' ? clamp(1 - (moon.radius - sun.radius - (moon.radius - sun.radius - (SKY.sep - 0))) , 0, 1) * smooth(moon.radius - sun.radius, (moon.radius - sun.radius) * .3, moon.radius - sun.radius - SKY.sep + 0) : 0;
  corona.material.uniforms.uChromo.value = SKY.kind === 'total' ? 1 - smooth(0, (moon.radius - sun.radius) * .6 + 1e-7, (moon.radius - sun.radius) - SKY.sep) : 0;
  // diamond ring / Baily's beads near second and third contact
  const nearC = SKY.kind === 'partial' && moon.radius > sun.radius ? smooth(.985, .9995, SKY.obsc) : 0;
  if (nearC > 0) {
    _x.copy(sun.vec).sub(moon.vec); _x.sub(sun.vec.clone().multiplyScalar(_x.dot(sun.vec))).normalize();
    const dir = sun.vec.clone().add(_x.multiplyScalar(Math.tan(sun.radius))).normalize();
    placeBB(bead, dir, SUN_R - 1, sun.radius * 3.5);
    bead.material.uniforms.uI.value = nearC;
    bead.visible = true;
  } else bead.visible = false;
  // Moon: oriented with its north pole toward the lunar pole, near side toward us
  moonOcc.position.copy(moon.vec).multiplyScalar(MOON_R); moonMesh.position.copy(moonOcc.position);
  const rs = MOON_R * Math.sin(moon.radius); moonOcc.scale.setScalar(rs * 1.0005); moonMesh.scale.setScalar(rs);
  _z.copy(moon.vec).negate();
  _y.set(...POLE_MOON).applyMatrix4(eqMatrix); _y.sub(_z.clone().multiplyScalar(_y.dot(_z))).normalize();
  _x.crossVectors(_y, _z);
  _m.makeBasis(_x, _y, _z); moonOcc.quaternion.setFromRotationMatrix(_m); moonMesh.quaternion.copy(moonOcc.quaternion);
  const mu = moonMat.uniforms;
  mu.uLight.value.copy(sunT).sub(moonT).normalize();
  mu.uBodyKm.value.copy(moonT); mu.uSunKm.value.copy(sunT);
  const moonExt = atm ? Math.pow(10, -.4 * .28 * (1 / (Math.max(Math.sin(Math.max(moon.alt, 0) * D2R), 0) + .15 * Math.pow(Math.max(moon.alt, 0) + 3.885, -1.253)) - 1)) : 1;
  mu.uBright.value = 1.9 * moonExt;
  mu.uEarthshine.value = .012 * (1 - (SKY.moonFrac || 0)) * moonExt;
  const moonRed = atm * (1 - smooth(-1, 10, moon.alt));
  mu.uTint.value.set(1, 1 - .25 * moonRed, 1 - .5 * moonRed);
  // Planets: point when small, a lit disk when large enough on screen
  const ppr = pxPerRad(), dpr = renderer.getPixelRatio();
  const pos = ptGeo.attributes.position.array, size = ptGeo.attributes.size.array, colr = ptGeo.attributes.color.array;
  const limMag = 6.5 - th * 11;
  PLANETS.forEach(([name, c], i) => {
    const b = SKY.bodies[name], mag = SKY.mags[name] ?? 5, m = planetMeshes[i];
    const vis = L.planets ? smooth(limMag + .5, limMag - 1.5, mag) : 0;
    const discPx = 2 * b.radius * ppr;
    const v = b.vec; pos[i * 3] = v.x * PLANET_R; pos[i * 3 + 1] = v.y * PLANET_R; pos[i * 3 + 2] = v.z * PLANET_R;
    const ext = atm ? clamp(Math.pow(10, -.4 * .28 * (1 / (Math.sin(Math.max(b.alt, .5) * D2R)) - 1)), 0, 1) : 1;
    const ps = clamp(3.4 + (1.5 - mag) * 1.4, 2.2, 11) * dpr;
    size[i] = Math.max(ps, discPx * 1.0);
    const br = clamp(.9 + (1.5 - mag) * .25, .5, 2.2) * vis * ext * (discPx > ps ? 0 : 1);
    colr[i * 3] = c[0] * br; colr[i * 3 + 1] = c[1] * br; colr[i * 3 + 2] = c[2] * br;
    m.visible = L.planets && discPx > ps && vis > .05;
    if (m.visible) {
      m.position.copy(v).multiplyScalar(PLANET_R); m.scale.setScalar(PLANET_R * Math.sin(b.radius));
      const sunKm = sunT, bodyKm = b.vecTrue.clone().multiplyScalar(b.distAU * KM_PER_AU);
      m.material.uniforms.uLight.value.copy(sunKm).sub(bodyKm).normalize();
      m.material.uniforms.uBright.value = 1.1 * ext * vis;
    }
  });
  ptGeo.attributes.position.needsUpdate = ptGeo.attributes.size.needsUpdate = ptGeo.attributes.color.needsUpdate = true;
  // Historic supernovae, drawn at the position of the remnant they left behind
  SKY.novae.forEach((nv, i) => {
    const m = novaMeshes[i];
    nv.vec = null;
    if (nv.mag === null) { m.visible = false; return; }
    const v = eqToWorld(nv.n.ra, nv.n.dec);
    const aa = vecAzAlt(v);
    nv.vec = v; nv.alt = aa.alt; nv.az = aa.az;
    const ext = atm ? clamp(Math.pow(10, -.4 * .28 * (1 / Math.sin(Math.max(aa.alt, .5) * D2R) - 1)), 0, 1) : 1;
    const vis = smooth(limMag + .5, limMag - 1.5, nv.mag);
    const half = NOVA_K * clamp(4 + (1.5 - nv.mag) * 3, 3, 42) * dpr / ppr;
    m.position.copy(v).multiplyScalar(PLANET_R);
    m.quaternion.copy(camera.quaternion);
    m.scale.setScalar(PLANET_R * half);
    m.material.uniforms.uI.value = vis * ext * (1 + Math.max(0, -nv.mag) * .12);
    m.visible = vis > .02 && (!L.ground || v.y > -0.004);
  });
  // ground light
  const gl = L.ground;
  band.visible = groundCap.visible = gl;
  const light = 0.03 + 0.97 * Math.min(1, level * 1.6) + moonSky * 3;
  groundUniforms.uLight.value = atm ? light : 0.15;
  const haze = new THREE.Color(.56, .70, .88).multiplyScalar(Math.max(level, 0) * .55 * atm).add(new THREE.Color(.006, .008, .015));
  if (atm) haze.lerp(new THREE.Color(.9, .5, .3).multiplyScalar(level * .6), skyMat.uniforms.uTwi.value * .35);
  groundUniforms.uHaze.value.copy(haze);
  groundUniforms.uNight.value = .9 * (1 - smooth(-8, 2, sunUp)) + .9 * totality;
  updateTiles();
}

// ------------------------------------------------------------------ labels overlay
const _p = new THREE.Vector3();
let labelHits = [];
function project(v) { // world dir -> screen px, or null if off-screen/behind
  _p.copy(v).multiplyScalar(100);
  camera.getWorldDirection(_cdir);
  if (_p.dot(_cdir) <= 0) return null;
  _p.project(camera);
  if (Math.abs(_p.x) > 1.1 || Math.abs(_p.y) > 1.1) return null;
  return [(_p.x + 1) / 2 * lab.width, (1 - _p.y) / 2 * lab.height];
}
function eqToWorld(ra, dec, refract = true) {
  const v = new THREE.Vector3(...eqVec(ra, dec)).applyMatrix4(eqMatrix);
  if (refract && S.layers.refraction) { const { az, alt } = vecAzAlt(v); return azAlt(az, alt + refractionDeg(alt)); }
  return v;
}
function drawLabels() {
  const dpr = renderer.getPixelRatio();
  ctx.clearRect(0, 0, lab.width, lab.height);
  labelHits = [];
  const L = S.layers, night = clamp(1 - starUniforms.uThresh.value * 1.2, .25, 1);
  const text = (s, x, y, color, size = 12, align = 'left', weight = 500) => {
    ctx.font = `${weight} ${size * dpr}px "IBM Plex Sans", system-ui, sans-serif`;
    ctx.textAlign = align; ctx.fillStyle = color; ctx.fillText(s, x, y);
  };
  const aboveGround = (v) => !L.ground || v.y > -0.004;
  if (L.constNames) for (const [name, ra, dec] of SKYDATA.names) {
    const v = eqToWorld(ra, dec); if (!aboveGround(v)) continue;
    const p = project(v); if (!p) continue;
    labelHits.push({ kind: 'constellation', name, x: p[0], y: p[1] });
    const on = S.selected && S.selected.kind === 'constellation' && S.selected.name === name;
    text(name.toUpperCase(), p[0], p[1],
      on ? `rgba(255,186,120,${.95 * night})` : `rgba(150,170,235,${.55 * night})`,
      on ? 11.5 : 10.5, 'center', on ? 700 : 500);
  }
  const labelMag = 1.6 + 3.0 * smooth(60, 8, S.fov);     // more names the further you zoom in
  for (const st of SKYDATA.stars) {
    const v = eqToWorld(st.r, st.d); if (!aboveGround(v)) continue;
    const p = project(v); if (!p) continue;
    labelHits.push({ kind: 'star', name: st.n, star: st, x: p[0], y: p[1] });
    if (L.starNames && st.m < labelMag) text(st.n, p[0] + 6 * dpr, p[1] - 5 * dpr, `rgba(220,225,240,${.7 * night})`, 11);
  }
  if (L.planets) PLANETS.forEach(([name], i) => {
    const b = SKY.bodies[name]; if (!aboveGround(b.vec)) return;
    const p = project(b.vec); if (!p) return;
    labelHits.push({ kind: 'body', name, x: p[0], y: p[1] });
    const vis = ptGeo.attributes.color.array[i * 3] > .02 || planetMeshes[i].visible;
    if (L.planetNames && vis) text(name, p[0] + 8 * dpr, p[1] - 6 * dpr, 'rgba(255,205,150,.9)', 12, 'left', 600);
  });
  for (const nv of SKY.novae || []) {
    if (nv.mag === null || !nv.vec || !aboveGround(nv.vec)) continue;
    const p = project(nv.vec); if (!p) continue;
    labelHits.push({ kind: 'nova', name: nv.n.name, nova: nv.n, x: p[0], y: p[1] });
    if (L.planetNames) text(nv.n.name, p[0] + 11 * dpr, p[1] - 9 * dpr, 'rgba(255,228,190,.95)', 12.5, 'left', 600);
  }
  const sunMoonClose = SKY.sep < SKY.sun.radius + SKY.moon.radius + 30 / pxPerRad();
  for (const name of ['Sun', 'Moon']) {
    const b = SKY.bodies[name]; if (!aboveGround(b.vec)) continue;
    if (name === 'Moon' && sunMoonClose) continue;
    const p = project(b.vec); if (!p) continue;
    labelHits.push({ kind: 'body', name, x: p[0], y: p[1] });
    const off = Math.max(10 * dpr, b.radius * pxPerRad() + 6 * dpr);
    if (L.planetNames) text(name === 'Sun' && sunMoonClose ? 'Sun and Moon' : name, p[0] + off * .75, p[1] - off * .75, 'rgba(255,215,160,.95)', 12.5, 'left', 600);
  }
  if (L.cardinals) for (const [n, az] of [['N', 0], ['NE', 45], ['E', 90], ['SE', 135], ['S', 180], ['SW', 225], ['W', 270], ['NW', 315]]) {
    const p = project(azAlt(az, -0.6)); if (p) text(n, p[0], p[1] + 14 * dpr, n.length === 1 ? 'rgba(255,190,120,.95)' : 'rgba(255,190,120,.6)', n.length === 1 ? 15 : 11, 'center', 700);
  }
  if (S.selected) { // ring around the selection
    const v = selectedVec(); if (v) { const p = project(v); if (p) {
      const r = Math.max(14 * dpr, (S.selected.kind === 'body' ? SKY.bodies[S.selected.name].radius : 0) * pxPerRad() * 1.25 + 6 * dpr);
      ctx.strokeStyle = 'rgba(255,176,103,.8)'; ctx.lineWidth = 1.5 * dpr; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.stroke(); } }
  }
}
function selectedVec() {
  const s = S.selected; if (!s) return null;
  if (s.kind === 'body') return SKY.bodies[s.name]?.vec || null;
  if (s.kind === 'nova') return eqToWorld(s.nova.ra, s.nova.dec);
  if (s.kind === 'constellation') {
    const l = SKYDATA.names.find(n => n[0] === s.name);
    return l ? eqToWorld(l[1], l[2]) : null;
  }
  return eqToWorld(s.star.r, s.star.d);
}

// ------------------------------------------------------------------ info panel, status, clock
function fmtRA(deg) { const h = deg / 15; const hh = Math.floor(h), mm = Math.floor((h - hh) * 60), ss = ((h - hh) * 60 - mm) * 60; return `${hh}h ${pad(mm)}m ${ss.toFixed(0).padStart(2, '0')}s`; }
function fmtDec(d) { const s = d < 0 ? '−' : '+', a = Math.abs(d), dd = Math.floor(a), mm = Math.floor((a - dd) * 60); return `${s}${dd}° ${pad(mm)}′`; }
function phaseName(a) {
  const n = ['New Moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full Moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
  return n[Math.round(a / 45) % 8];
}
// Bolometric correction against temperature, interpolated from the standard run of values.
const BC_T = [3000, 3500, 4000, 4500, 5000, 5500, 6000, 7000, 8000, 10000, 15000, 20000, 30000, 40000];
const BC_V = [-2.70, -1.90, -1.20, -0.70, -0.35, -0.15, -0.05, 0.00, -0.08, -0.30, -1.20, -1.95, -3.00, -3.90];
function bolCorrection(T) {
  if (T <= BC_T[0]) return BC_V[0];
  for (let i = 1; i < BC_T.length; i++) if (T <= BC_T[i]) {
    const f = (T - BC_T[i - 1]) / (BC_T[i] - BC_T[i - 1]);
    return BC_V[i - 1] + f * (BC_V[i] - BC_V[i - 1]);
  }
  return BC_V[BC_V.length - 1];
}
// Distance from parallax; luminosity and radius from that plus the star's colour.
function starPhysics(st) {
  const o = {};
  if (st.p > 0) { o.pc = 1000 / st.p; o.ly = o.pc * 3.261564; o.M = st.m + 5 - 5 * Math.log10(o.pc); }
  o.T = tempFromSpectrum(st.s);
  if (!o.T && typeof st.b === 'number') {
    const bv = clamp(st.b, -0.4, 2.0);
    o.T = 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62));
  }
  // A Wolf-Rayet star or a blended pair breaks every assumption below, so leave them alone.
  o.exotic = /^W/.test(st.s || '') || /\+/.test(st.s || '');
  if (o.exotic) o.T = null;
  if (o.M !== undefined && o.T) {
    o.L = Math.pow(10, (4.74 - (o.M + bolCorrection(o.T))) / 2.5);
    o.R = Math.sqrt(o.L) * Math.pow(5772 / o.T, 2);
  }
  return o;
}
const SP_INDEX = [0, 5, 10, 12, 15, 18, 20, 25, 30, 35, 40, 45, 50, 55, 60, 62, 65, 70];
const SP_TEFF  = [45000, 41000, 30000, 20900, 15200, 11400, 9700, 8080, 7220, 6510, 5920, 5660, 5280, 4410, 3850, 3560, 3200, 2400];
const SP_LETTER = { O: 0, B: 10, A: 20, F: 30, G: 40, K: 50, M: 60 };
function tempFromSpectrum(sp) {
  const m = /^([OBAFGKM])([0-9](?:\.[0-9])?)?/.exec(sp || '');
  if (!m) return null;
  const idx = SP_LETTER[m[1]] + (m[2] ? parseFloat(m[2]) : 5);
  if (idx <= SP_INDEX[0]) return SP_TEFF[0];
  for (let i = 1; i < SP_INDEX.length; i++) if (idx <= SP_INDEX[i]) {
    const f = (idx - SP_INDEX[i - 1]) / (SP_INDEX[i] - SP_INDEX[i - 1]);
    return SP_TEFF[i - 1] + f * (SP_TEFF[i] - SP_TEFF[i - 1]);
  }
  return SP_TEFF[SP_TEFF.length - 1];
}
const SP_COLOR = { O: 'blue', B: 'blue-white', A: 'white', F: 'yellow-white', G: 'yellow', K: 'orange', M: 'red' };
const SP_CLASS = { I: 'supergiant', II: 'bright giant', III: 'giant', IV: 'subgiant', V: 'main-sequence star', VI: 'subdwarf' };
function plainSpectrum(sp) {
  if (!sp) return '';
  if (/^W/.test(sp)) return 'Wolf–Rayet star' + (/\+\s*O/.test(sp) ? ' with a hot blue companion' : '');
  const m = /^([OBAFGKM])[0-9.]*\s*(VI|IV|III|II|V|I)?/.exec(sp);
  if (!m) return '';
  const col = SP_COLOR[m[1]];
  const cls = m[2] ? SP_CLASS[m[2]] : null;
  if (!cls) return col + ' star';
  return cls === 'main-sequence star' ? `${col} main-sequence star` : `${col} ${cls}`;
}
function fmtCount(x) {
  if (x >= 1000) return Number(x.toPrecision(2)).toLocaleString();
  if (x >= 100) return x.toFixed(0);
  if (x >= 10) return x.toFixed(1);
  if (x >= 1) return x.toFixed(2);
  if (x >= 0.01) return x.toFixed(3);
  return x.toPrecision(2);
}
let infoT = 0, riseCache = {};
function riseSet(name) {
  const key = `${name}|${S.lat}|${S.lon}|${Math.floor(S.t / 3600e3)}`;
  if (riseCache.key === key) return riseCache.v;
  const start = A.MakeTime(new Date(S.t - 12 * 3600e3));
  let r = null, s = null;
  try { r = A.SearchRiseSet(name, SKY.obs, +1, start, 2); s = A.SearchRiseSet(name, SKY.obs, -1, start, 2); } catch (e) { }
  const pick = (ev) => ev ? ev.date.getTime() : null;
  const v = { rise: pick(r), set: pick(s) };
  riseCache = { key, v }; return v;
}
function infoRow(k, v) { return `<tr><td>${k}</td><td>${v}</td></tr>`; }
/* Pronunciation. Each clip is a small mp3 rendered from Brad's own Piper voice
   and served from this origin, so nothing is spoken by a third party and the
   whole thing still works offline. If a clip is missing the browser's own
   speech is asked to read the respelling instead, which is why the respelling
   is written the way it is said. */
const saySlug = n => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
let sayBlob = null, sayWanted = null, sayAudio = null;

/* All 207 clips sit end to end in one file. Concatenated MP3 frames stay
   valid, so a clip is just a byte range of it; the sprite is fetched once,
   on the first click, and every clip after that plays with no network. */
function saySprite() {
  if (!sayBlob) {
    sayBlob = fetch('audio/say.mp3').then(r => {
      if (!r.ok) throw new Error(r.status);
      return r.arrayBuffer();
    });
  }
  return sayBlob;
}

function sayFallback(slug) {       // no sprite: let the browser read it aloud
  try {
    const u = new SpeechSynthesisUtterance(SAY[slug].s.toLowerCase().replace(/-/g, ' '));
    u.rate = 0.9;
    window.speechSynthesis.speak(u);
  } catch (e) { /* no speech either; the respelling is still on screen */ }
}

function speakName(name) {
  const slug = saySlug(name), e = SAY[slug];
  if (!e) return;
  const btn = $('sayBtn');
  if (sayAudio) { sayAudio.pause(); sayAudio = null; }
  if (window.speechSynthesis) window.speechSynthesis.cancel();
  const done = () => { if (sayWanted === slug) btn.removeAttribute('data-playing'); };
  sayWanted = slug;
  btn.setAttribute('data-playing', '1');
  saySprite().then(buf => {
    if (sayWanted !== slug) return;          // a later click won
    const url = URL.createObjectURL(new Blob([new Uint8Array(buf, e.o, e.n)], { type: 'audio/mpeg' }));
    const a = new Audio(url);
    sayAudio = a;
    const end = () => { done(); URL.revokeObjectURL(url); };
    a.addEventListener('ended', end);
    a.addEventListener('error', end);
    a.play().catch(end);
  }).catch(() => {
    sayBlob = null;                          // let a later click try again
    done();
    sayFallback(slug);
  });
}


/* ---------------------------------------------------------------- figure 3D
   A constellation drawn as it really sits in space. Each star keeps its true
   direction and is placed at a radius that rises with its true distance, so
   the depth is compressed but the sightline is not: at yaw 0 the eye sits
   exactly at Earth and the figure matches the sky precisely. Drag away from
   that and the pattern falls apart, which is the whole point. */
const FIG = { name: null, pts: [], segs: [], c: [0, 0, 0], yaw: 0, pitch: 0, drag: null };
const FIG_NEAR = 1.0, FIG_FAR = 3.0;        // model radii for nearest and farthest

function figBuild(name) {
  const d = CONSTS[name];
  FIG.name = name; FIG.pts = []; FIG.segs = []; FIG.yaw = FIG.pitch = 0;
  if (!d || !d.s.length) return false;
  const known = d.s.map(v => v.ly).filter(Boolean);
  const lo = Math.min(...known), hi = Math.max(...known);
  const fallback = Math.exp(known.reduce((a, b) => a + Math.log(b), 0) / known.length);
  const span = Math.log(hi / lo) || 1;
  for (const v of d.s) {
    const ly = v.ly || fallback;
    const r = FIG_NEAR + (FIG_FAR - FIG_NEAR) * (Math.log(ly / lo) / span);
    const ra = v.r * D2R, de = v.d * D2R;
    FIG.pts.push({
      p: [Math.cos(de) * Math.cos(ra) * r, Math.cos(de) * Math.sin(ra) * r, Math.sin(de) * r],
      m: v.m, ly: v.ly, n: v.n, est: !v.ly,
    });
  }
  FIG.segs = d.e;
  const n = FIG.pts.length;
  FIG.c = [0, 1, 2].map(k => FIG.pts.reduce((a, q) => a + q.p[k], 0) / n);
  return true;
}

function figDraw() {
  const cv = $('figCanvas'), g = cv.getContext('2d');
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const W = cv.clientWidth, H = cv.clientHeight;
  if (cv.width !== W * dpr || cv.height !== H * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  if (!FIG.pts.length) return;

  const C = FIG.c, len = Math.hypot(...C) || 1;
  const fwd = C.map(v => v / len);                       // Earth -> figure
  let up = [0, 0, 1];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = v => { const n = Math.hypot(...v) || 1; return v.map(x => x / n); };
  if (Math.abs(dot(fwd, up)) > 0.98) up = [0, 1, 0];
  const right = norm(cross(fwd, up));
  up = norm(cross(right, fwd));

  // eye orbits the figure through Earth's position; yaw 0, pitch 0 == Earth
  const cy = Math.cos(FIG.pitch), sy = Math.sin(FIG.pitch);
  const off = [0, 1, 2].map(k =>
    -len * (cy * (Math.cos(FIG.yaw) * fwd[k] + Math.sin(FIG.yaw) * right[k]) + sy * up[k]));
  const eye = [0, 1, 2].map(k => C[k] + off[k]);
  const vz = norm([0, 1, 2].map(k => C[k] - eye[k]));
  const vx = norm(cross(vz, up));
  const vy = cross(vx, vz);

  const cam = FIG.pts.map(q => {
    const d2 = [0, 1, 2].map(k => q.p[k] - eye[k]);
    const z = dot(d2, vz);
    return { x: dot(d2, vx), y: dot(d2, vy), z, q };
  });
  const vis = cam.filter(c => c.z > 0.02);
  if (!vis.length) return;
  // fit whatever is in front of the camera into the box
  let m = 0;
  for (const c of vis) m = Math.max(m, Math.abs(c.x / c.z), Math.abs(c.y / c.z));
  const f = (Math.min(W, H) * 0.42) / (m || 1);
  const sx = c => W / 2 + (c.x / c.z) * f, sy2 = c => H / 2 - (c.y / c.z) * f;

  g.lineWidth = 1;
  g.strokeStyle = 'rgba(255,176,103,.55)';
  for (const [a, b] of FIG.segs) {
    const A = cam[a], B = cam[b];
    if (!A || !B || A.z <= 0.02 || B.z <= 0.02) continue;
    g.beginPath(); g.moveTo(sx(A), sy2(A)); g.lineTo(sx(B), sy2(B)); g.stroke();
  }
  for (const c of vis) {
    const r = Math.max(1.1, 3.4 - c.q.m * 0.42);
    g.beginPath(); g.arc(sx(c), sy2(c), r, 0, 7);
    if (c.q.est) { g.strokeStyle = 'rgba(190,205,240,.65)'; g.lineWidth = 1; g.stroke(); }
    else { g.fillStyle = 'rgba(226,232,246,.95)'; g.fill(); }
  }
  const turned = Math.round(Math.hypot(FIG.yaw, FIG.pitch) * R2D);
  $('figView').textContent = turned < 2 ? 'Earth view \u2014 drag to leave' : `Turned ${turned}\u00b0 from Earth`;
}

function figShow(name) {
  const box = $('fig3d'), ok = figBuild(name);
  box.classList.toggle('on', ok);
  if (!ok) return;
  const d = CONSTS[name];
  $('figNote').textContent = d.near && d.far && d.far > d.near * 1.2
    ? `These stars lie between ${Math.round(d.near).toLocaleString()} and ${Math.round(d.far).toLocaleString()} light years away. `
      + 'Depth is compressed to fit; the directions are exact.'
    : 'Depth is compressed to fit; the directions are exact.';
  figDraw();
}

function figInit() {
  const cv = $('figCanvas');
  const start = e => {
    FIG.drag = { x: e.clientX, y: e.clientY };
    cv.classList.add('drag'); cv.setPointerCapture(e.pointerId);
  };
  const move = e => {
    if (!FIG.drag) return;
    FIG.yaw += (e.clientX - FIG.drag.x) * 0.012;
    FIG.pitch = clamp(FIG.pitch + (e.clientY - FIG.drag.y) * 0.012, -1.45, 1.45);
    FIG.drag = { x: e.clientX, y: e.clientY };
    figDraw();
  };
  const end = e => { FIG.drag = null; cv.classList.remove('drag'); };
  cv.addEventListener('pointerdown', start);
  cv.addEventListener('pointermove', move);
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  $('figReset').onclick = () => { FIG.yaw = FIG.pitch = 0; figDraw(); };
  addEventListener('resize', () => { if (FIG.name) figDraw(); });
}

/* The selected constellation's own polylines, redrawn in the highlight colour
   on top of the rest. SKYDATA.lines is a flat list, and consts.json records
   which of them belong to each figure. */
function highlightConst(name) {
  if (!constHi) return;
  const idx = name && CONSTS[name] ? CONSTS[name].p : null;
  if (!idx || !idx.length) { constHi.visible = false; return; }
  const c = [];
  for (const i of idx) {
    const seg = SKYDATA.lines[i];
    for (let k = 1; k < seg.length; k++) greatCircle(eqVec(...seg[k - 1]), eqVec(...seg[k]), c);
  }
  constHi.geometry.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(c, 3));
  constHi.geometry = g; constHi.visible = S.layers.constLines;
}

function updateInfo(force) {
  const s = S.selected, box = $('info');
  if (!s) { box.style.display = 'none'; $('fig3d').classList.remove('on'); FIG.name = null; highlightConst(null); return; }
  if (!force && performance.now() - infoT < 250) return;
  infoT = performance.now();
  box.style.display = 'block';
  $('infoName').textContent = s.name;
  const slug = saySlug(s.name), hasSay = !!SAY[slug];
  $('infoSay').textContent = hasSay ? SAY[slug].s : '';
  $('sayBtn').classList.toggle('on', hasSay);
  $('follow').classList.toggle('on', S.follow === s.name);
  const rows = [];
  let sub = '', est = '', lore = SKYDATA.lore?.[s.name] || '';

  if (s.kind === 'body') {
    const b = SKY.bodies[s.name], d = SKYDATA.bodies?.[s.name] || {};
    sub = s.name === 'Sun' ? 'The star we orbit' : s.name === 'Moon' ? 'Earth\u2019s moon' : 'Planet';
    rows.push(['Altitude', `${b.alt.toFixed(2)}\u00b0`], ['Azimuth', `${b.az.toFixed(2)}\u00b0`]);
    if (s.name === 'Moon') {
      rows.push(['Distance now', `${Math.round(b.distAU * KM_PER_AU).toLocaleString()} km`],
        ['Apparent size', `${(b.radius * 2 * R2D * 60).toFixed(2)}\u2032`],
        ['Phase', phaseName(SKY.moonPhase)], ['Lit', `${((SKY.moonFrac || 0) * 100).toFixed(1)}%`]);
      if (SKY.lunar) rows.push(['Earth\u2019s shadow', SKY.lunar === 'total' ? 'Totally eclipsed' : SKY.lunar === 'partial' ? 'Partly in the umbra' : 'In the penumbra']);
    } else if (s.name === 'Sun') {
      rows.push(['Distance now', `${b.distAU.toFixed(5)} AU`],
        ['', `${Number((b.distAU * KM_PER_AU).toPrecision(5)).toLocaleString()} km`],
        ['Apparent size', `${(b.radius * 2 * R2D * 60).toFixed(2)}\u2032`]);
      if (SKY.obsc > 0) rows.push(['Covered by Moon', `${(SKY.obsc * 100).toFixed(2)}%`]);
    } else {
      rows.push(['Distance now', `${b.distAU.toFixed(3)} AU`],
        ['', `${Number((b.distAU * KM_PER_AU).toPrecision(4)).toLocaleString()} km`],
        ['Magnitude', (SKY.mags[s.name] ?? 0).toFixed(2)],
        ['Apparent size', `${(b.radius * 2 * R2D * 3600).toFixed(1)}\u2033`]);
    }
    if (d.rkm) rows.push(['Diameter', `${Math.round(d.rkm * 2).toLocaleString()} km`,
      s.name === 'Sun' ? '' : `(${(d.rkm / 6371).toFixed(2)}\u00d7 Earth)`]);
    if (d.rot) rows.push(['Turns once in', d.rot]);
    if (d.per) rows.push([s.name === 'Moon' ? 'Orbit' : 'Year', d.per]);
    if (s.name === 'Sun' || s.name === 'Moon') {
      const rs = riseSet(s.name);
      if (rs.rise) rows.push(['Rises', fmtLocal(rs.rise, false, false)]);
      if (rs.set) rows.push(['Sets', fmtLocal(rs.set, false, false)]);
    }
    if (d.lore) lore = d.lore;
  } else if (s.kind === 'constellation') {
    const d = CONSTS[s.name] || {}, l = SKYDATA.names.find(n => n[0] === s.name);
    const v = l ? eqToWorld(l[1], l[2]) : null, aa = v ? vecAzAlt(v) : null;
    sub = 'Constellation';
    if (d.s && d.s.length) rows.push(['Figure stars', String(d.s.length)]);
    if (d.near && d.far) {
      rows.push(['Nearest of them', `${Math.round(d.near).toLocaleString()} light years`],
        ['Farthest of them', `${Math.round(d.far).toLocaleString()} light years`]);
      const named = d.s.filter(x => x.n && x.ly).sort((a, b) => a.m - b.m).slice(0, 2);
      for (const x of named) rows.push([x.n, `${Math.round(x.ly).toLocaleString()} light years`]);
    }
    if (aa) rows.push(['Altitude', `${aa.alt.toFixed(1)}\u00b0`], ['Azimuth', `${aa.az.toFixed(1)}\u00b0`]);
    est = 'A constellation is a direction, not a place. These stars line up only from here, and nothing holds them together.';
    lore = d.o || '';
  } else if (s.kind === 'nova') {
    const n = s.nova, nv = (SKY.novae || []).find((x) => x.n.id === n.id);
    sub = n.sub;
    const days = Math.floor((S.t - n.start) / 86400000);
    if (!nv || nv.mag === null) {
      rows.push(['Right now', days < 0 ? 'Has not appeared yet' : 'Faded from view']);
    } else {
      rows.push(['Brightness now', `magnitude ${nv.mag.toFixed(1)}`],
        ['Day', days < 0 ? 'not yet seen' : `${days} of ${n.visibleDays} it stayed visible`]);
      if (nv.vec) rows.push(['Altitude', `${nv.alt.toFixed(2)}\u00b0`], ['Azimuth', `${nv.az.toFixed(2)}\u00b0`]);
    }
    rows.push(['First seen', n.startLabel], ['Last seen', n.endLabel], ...n.facts,
      ['RA (J2000)', fmtRA(n.ra)], ['Dec (J2000)', fmtDec(n.dec)]);
    est = 'The dates come from the chronicles. Peak brightness and the shape of the fade are modern estimates, so the magnitude shown is indicative rather than measured.';
    lore = n.lore;
  } else {
    const st = s.star, ph = starPhysics(st), v = eqToWorld(st.r, st.d), aa = vecAzAlt(v);
    const bits = [];
    if (st.g && st.cg) bits.push(`${st.g} ${st.cg}`); else if (st.c) bits.push(st.c);
    const plain = plainSpectrum(st.s);
    if (plain) bits.push(plain);
    sub = bits.join(' \u00b7 ');
    if (st.a) rows.push(['Also called', st.a]);
    rows.push(['Brightness', `magnitude ${st.m.toFixed(2)}`]);
    if (ph.ly) {
      rows.push(['Distance', ph.ly < 100 ? `${ph.ly.toFixed(1)} light years` : `${Math.round(ph.ly).toLocaleString()} light years`]);
      rows.push(['Absolute magnitude', ph.M.toFixed(2)]);
    }
    if (ph.L) rows.push(['Light output', `${fmtCount(ph.L)}\u00d7 the Sun`]);
    if (ph.R) rows.push(['Size', `${fmtCount(ph.R)}\u00d7 the Sun across`]);
    if (ph.T) rows.push(['Surface', `about ${(Math.round(ph.T / 10) * 10).toLocaleString()} K`]);
    if (st.s) rows.push(['Spectral type', st.s]);
    rows.push(['Altitude', `${aa.alt.toFixed(2)}\u00b0`], ['Azimuth', `${aa.az.toFixed(2)}\u00b0`],
      ['RA (J2000)', fmtRA(st.r)], ['Dec (J2000)', fmtDec(st.d)], ['Catalogue', `HIP ${st.h}`]);
    if (ph.ly) est = 'Absolute magnitude is how bright the star would look from 32.6 light years away, and distance comes from the star\u2019s measured parallax.'
      + (ph.L ? ' Light output, size and surface temperature follow from that and its spectrum, so treat those three as good estimates rather than measurements \u2014 they drift furthest for the most distant stars.' : '');
  }
  $('infoSub').textContent = sub;
  $('infoTable').innerHTML = rows.map(([k, v, extra]) => infoRow(k, extra ? `${v} <span style="color:var(--dim)">${extra}</span>` : v)).join('');
  $('infoEst').textContent = est;
  $('infoEst').style.display = est ? 'block' : 'none';
  $('infoLore').textContent = lore;
  $('infoLore').style.display = lore ? 'block' : 'none';
  if (s.kind === 'constellation') {
    if (FIG.name !== s.name) figShow(s.name); else $('fig3d').classList.add('on');
  } else {
    $('fig3d').classList.remove('on'); FIG.name = null;
  }
  highlightConst(s.kind === 'constellation' ? s.name : null);
}
let lastClock = 0;
function updateClock(force) {
  if (!force && performance.now() - lastClock < 200) return;
  lastClock = performance.now();
  $('clockLocal').textContent = fmtLocal(S.t);
  const u = new Date(S.t);
  $('clockUtc').textContent = `${u.getUTCFullYear()}-${pad(u.getUTCMonth() + 1)}-${pad(u.getUTCDate())} ${pad(u.getUTCHours())}:${pad(u.getUTCMinutes())}:${pad(u.getUTCSeconds())} UTC`;
  if (document.activeElement !== $('when')) {
    const p = zoneParts(S.t);
    $('when').value = `${String(p.y).padStart(4, '0')}-${pad(p.mo)}-${pad(p.d)}T${pad(p.h)}:${pad(p.mi)}:${pad(p.s)}`;
  }
  if (force && S.zone) { const p2 = zoneParts(S.t), oh = p2.off / 60; const os = `UTC${oh >= 0 ? '+' : '−'}${Math.floor(Math.abs(oh))}${Math.abs(oh) % 1 ? ':' + pad(Math.round(Math.abs(oh) % 1 * 60)) : ''}`;
    $('tzNote').textContent = S.zone.tz ? `Time zone: ${S.zone.tz.replace(/_/g, ' ')} (${p2.abbr}, ${os} at the time shown).` : `Time zone: ${os} (nautical zone).`; }
  const st = $('status');
  let msg = '';
  if (SKY.obsc > 0 && SKY.sun.alt > -1) {
    msg = SKY.kind === 'total' ? 'Total solar eclipse' : SKY.kind === 'annular' ? `Annular solar eclipse · ${(SKY.obsc * 100).toFixed(1)}% covered` : `Partial solar eclipse · ${(SKY.obsc * 100).toFixed(SKY.obsc > .999 ? 3 : 1)}% of the Sun covered`;
  } else if (SKY.lunar && SKY.moon.alt > -1) {
    msg = SKY.lunar === 'total' ? 'Total lunar eclipse' : SKY.lunar === 'partial' ? 'Partial lunar eclipse' : 'Penumbral lunar eclipse';
  }
  st.style.display = msg ? 'block' : 'none'; st.textContent = msg;
}

// ------------------------------------------------------------------ view and input
function applyCamera() {
  if (S.follow) {
    const b = SKY.bodies[S.follow];
    let v = b ? b.vec : null;
    if (!v && S.selected && S.selected.name === S.follow) v = selectedVec();
    if (v) { const aa = vecAzAlt(v); S.yaw = aa.az; S.pitch = aa.alt; }
  }
  S.pitch = clamp(S.pitch, -89.9, 89.9);
  camera.rotation.set(S.pitch * D2R, -S.yaw * D2R, 0);
  camera.fov = S.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false);
  lab.width = Math.round(innerWidth * dpr); lab.height = Math.round(innerHeight * dpr);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

const pointers = new Map(); let dragStart = null, pinch0 = null, moved = false;
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]);
  moved = false; dragStart = [e.clientX, e.clientY];
  if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch0 = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), fov: S.fov }; }
  canvas.classList.add('drag');
});
canvas.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) return;
  const prev = pointers.get(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]);
  if (pointers.size === 2 && pinch0) {
    const [a, b] = [...pointers.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    S.fov = clamp(pinch0.fov * pinch0.d / d, 0.5, 120); moved = true; return;
  }
  const dx = e.clientX - prev[0], dy = e.clientY - prev[1];
  if (Math.hypot(e.clientX - dragStart[0], e.clientY - dragStart[1]) > 4) moved = true;
  if (!moved) return;
  if (S.follow) { S.follow = null; updateInfo(true); }
  const k = S.fov / innerHeight;
  S.yaw = (S.yaw - dx * k + 360) % 360; S.pitch += dy * k;
});
const endPointer = (e) => {
  if (!pointers.has(e.pointerId)) return;
  pointers.delete(e.pointerId); if (pointers.size < 2) pinch0 = null;
  if (!pointers.size) canvas.classList.remove('drag');
  if (!moved && e.type === 'pointerup') pick(e.clientX, e.clientY);
  scheduleHash();
};
canvas.addEventListener('pointerup', endPointer); canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); S.fov = clamp(S.fov * Math.exp(e.deltaY * 0.0012), 0.5, 120); scheduleHash(); }, { passive: false });
canvas.addEventListener('dblclick', (e) => { pick(e.clientX, e.clientY); if (S.selected) { S.follow = S.selected.name; S.fov = clamp(S.fov / 3, 0.5, 120); updateInfo(true); } });
function pick(cx, cy) {
  const dpr = renderer.getPixelRatio(), x = cx * dpr, y = cy * dpr;
  let best = null, bd = 18 * dpr;
  for (const h of labelHits) {
    let d = Math.hypot(h.x - x, h.y - y);
    if (h.kind === 'body') d -= (SKY.bodies[h.name].radius * pxPerRad());
    if (h.kind === 'body') d -= 4 * dpr;
    if (d < bd) { bd = d; best = h; }
  }
  S.selected = !best ? null
    : best.kind === 'body' ? { kind: 'body', name: best.name }
    : best.kind === 'nova' ? { kind: 'nova', name: best.name, nova: best.nova }
    : best.kind === 'constellation' ? { kind: 'constellation', name: best.name }
    : { kind: 'star', name: best.name, star: best.star };
  if (!best) S.follow = null;
  updateInfo(true);
}
$('follow').onclick = () => { if (!S.selected) return; S.follow = S.follow === S.selected.name ? null : S.selected.name; updateInfo(true); scheduleHash(); };
$('center').onclick = () => { const v = selectedVec(); if (v) { const aa = vecAzAlt(v); S.yaw = aa.az; S.pitch = aa.alt; } };
$('closeInfo').onclick = () => { S.selected = null; S.follow = null; updateInfo(true); };
$('sayBtn').onclick = () => { if (S.selected) speakName(S.selected.name); };
figInit();
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  if (e.code === 'Space') { e.preventDefault(); setPlaying(!S.playing); }
  if (e.key === '+' || e.key === '=') S.fov = clamp(S.fov / 1.25, .5, 120);
  if (e.key === '-') S.fov = clamp(S.fov * 1.25, .5, 120);
});

// ------------------------------------------------------------------ controls
function setPlaying(p) { S.playing = p; $('play').textContent = p ? '❚❚' : '▶'; }
function setRate(r) {
  S.rate = r; const sel = $('rate');
  if (![...sel.options].some(o => +o.value === r)) { const o = document.createElement('option'); o.value = r; o.textContent = `${r}×`; sel.appendChild(o); }
  sel.value = String(r);
}
$('play').onclick = () => setPlaying(!S.playing);
$('rate').onchange = (e) => { S.rate = +e.target.value; setPlaying(true); scheduleHash(); };
const jump = (ms) => () => { S.t += ms; refreshNow(); };
$('bDay').onclick = jump(-86400e3); $('fDay').onclick = jump(86400e3); $('bHour').onclick = jump(-3600e3); $('fHour').onclick = jump(3600e3);
$('now').onclick = () => { S.t = Date.now(); setRate(1); setPlaying(true); refreshNow(); };
$('when').onchange = (e) => {
  const m = /^(-?\d+)-(\d\d)-(\d\d)T(\d\d):(\d\d)(?::(\d\d))?/.exec(e.target.value); if (!m) return;
  S.t = wallToUtc(+m[1], +m[2], +m[3], +m[4], +m[5], +(m[6] || 0)); refreshNow();
};
$('sunset').onclick = () => {
  const ev = A.SearchRiseSet('Sun', new A.Observer(S.lat, S.lon, 0), -1, A.MakeTime(new Date(S.t)), 2);
  if (ev) { S.t = ev.date.getTime() - 20 * 60e3; S.yaw = SKY.sun ? 270 : S.yaw; S.pitch = 8; S.fov = 75; setRate(60); setPlaying(true); refreshNow(); setTimeout(() => { S.yaw = SKY.sun.az; }, 0); }
};
for (const [name] of CITIES) { const o = document.createElement('option'); o.value = name; o.textContent = name; $('city').appendChild(o); }
{ const o = document.createElement('option'); o.value = '__custom'; o.textContent = 'Custom'; $('city').appendChild(o); }
$('city').onchange = (e) => { const c = CITIES.find(c => c[0] === e.target.value); if (c) setLocation(c[1], c[2], c[0]); };
const onLL = () => { const la = parseFloat($('lat').value), lo = parseFloat($('lon').value); if (isFinite(la) && isFinite(lo)) setLocation(clamp(la, -90, 90), ((lo + 540) % 360) - 180, ''); };
$('lat').onchange = onLL; $('lon').onchange = onLL;
$('geo').onclick = () => {
  if (!navigator.geolocation) { $('tzNote').textContent = 'This browser cannot share a location.'; return; }
  $('tzNote').textContent = 'Asking the browser for your location…';
  navigator.geolocation.getCurrentPosition((p) => setLocation(+p.coords.latitude.toFixed(4), +p.coords.longitude.toFixed(4), 'My location'),
    () => { $('tzNote').textContent = 'Location was not shared. Pick a place or type coordinates.'; }, { maximumAge: 600000, timeout: 15000 });
};
function setLocation(lat, lon, name) {
  S.lat = lat; S.lon = lon; S.place = name || '';
  $('lat').value = lat; $('lon').value = lon;
  $('city').value = CITIES.some(c => c[0] === name) ? name : '__custom';
  S.zone = zoneAt(lat, lon);
  const p = zoneParts(S.t);
  const offH = p.off / 60, offS = `UTC${offH >= 0 ? '+' : '−'}${Math.floor(Math.abs(offH))}${Math.abs(offH) % 1 ? ':' + pad(Math.round(Math.abs(offH) % 1 * 60)) : ''}`;
  $('tzNote').textContent = S.zone.tz ? `Time zone: ${S.zone.tz.replace(/_/g, ' ')} (${p.abbr}, ${offS} now).` : `Time zone: ${offS} (nautical zone).`;
  riseCache = {}; save(); refreshNow();
}
for (const el of document.querySelectorAll('[data-layer]')) {
  el.checked = !!S.layers[el.dataset.layer];
  el.onchange = () => { S.layers[el.dataset.layer] = el.checked; save(); refreshNow(); };
}
$('toggle').onclick = () => $('side').classList.toggle('hidden');
if (innerWidth <= 760) $('side').classList.add('hidden');

// ------------------------------------------------------------------ eclipse finder
function lookAt(name, fov) { S.follow = name; S.selected = { kind: 'body', name }; S.fov = fov; }
function findSolar(fromMs, report = true) {
  const obs = new A.Observer(S.lat, S.lon, 0);
  let e = A.SearchLocalSolarEclipse(A.MakeTime(new Date(fromMs)), obs), n = 0;
  while (e && e.peak.altitude < 1 && n++ < 25) e = A.NextLocalSolarEclipse(e.peak.time, obs);
  if (!e) return;
  const kind = e.kind;
  const tb = e.total_begin, te = e.total_end;
  S.t = (tb ? tb.time.date.getTime() - 4 * 60e3 : e.peak.time.date.getTime() - 25 * 60e3);
  setRate(tb ? 10 : 60); setPlaying(true);
  lookAt('Sun', tb ? 2.4 : 3.2);
  if (report) {
    let msg = `<b>${kind[0].toUpperCase() + kind.slice(1)} solar eclipse</b>, ${fmtLocal(e.peak.time.date.getTime()).split(' · ')[0]}.<br>`;
    msg += `Starts ${fmtLocal(e.partial_begin.time.date.getTime(), false)}; greatest ${fmtLocal(e.peak.time.date.getTime(), false)} with ${(e.obscuration * 100).toFixed(1)}% of the Sun covered, ${e.peak.altitude.toFixed(0)}° up.`;
    if (tb && te) msg += `<br>${kind === 'total' ? 'Totality' : 'Ring of fire'}: ${fmtLocal(tb.time.date.getTime(), false)} – ${fmtLocal(te.time.date.getTime(), false)} (${fmtDur((te.time.ut - tb.time.ut) * 86400)}).`;
    msg += `<br><span class="note">${tb ? 'Starting 4 minutes before totality at 10× speed.' : 'Starting 25 minutes before greatest eclipse at 1 min/s.'}</span>`;
    $('ecMsg').innerHTML = msg;
  }
  refreshNow();
}
function findLunar(fromMs) {
  const obs = new A.Observer(S.lat, S.lon, 0);
  let e = A.SearchLunarEclipse(A.MakeTime(new Date(fromMs))), n = 0;
  const moonAlt = (t) => { const eq = A.Equator('Moon', t, obs, true, true); return A.Horizon(t, obs, eq.ra, eq.dec, 'normal').altitude; };
  while (e && (moonAlt(e.peak) < 2 || e.kind === 'penumbral') && n++ < 40) e = A.NextLunarEclipse(e.peak);
  if (!e) return;
  const peak = e.peak.date.getTime();
  S.t = peak - (e.sd_partial > 0 ? e.sd_partial + 8 : e.sd_penum * .6) * 60e3;
  setRate(300); setPlaying(true); lookAt('Moon', 2.6);
  let msg = `<b>${e.kind[0].toUpperCase() + e.kind.slice(1)} lunar eclipse</b>, ${fmtLocal(peak).split(' · ')[0]}.<br>`;
  if (e.sd_partial > 0) msg += `Moon enters the umbra ${fmtLocal(peak - e.sd_partial * 60e3, false)}; greatest ${fmtLocal(peak, false)}, Moon ${moonAlt(e.peak).toFixed(0)}° up.`;
  if (e.sd_total > 0) msg += `<br>Totality: ${fmtLocal(peak - e.sd_total * 60e3, false)} – ${fmtLocal(peak + e.sd_total * 60e3, false)} (${fmtDur(e.sd_total * 120)}).`;
  msg += `<br><span class="note">Playing at 5 min/s.</span>`;
  $('ecMsg').innerHTML = msg;
  refreshNow();
}
// Jump to a supernova, at the first moment it stands well up in a dark sky.
function showNova(id) {
  const n = NOVAE.find((x) => x.id === id);
  const obs = new A.Observer(S.lat, S.lon, 0);
  A.DefineStar('Star1', n.ra / 15, n.dec, 1000);
  let best = null, highest = null;
  for (let min = 0; min < 6 * 24 * 60; min += 15) {
    const ms = n.start + min * 60000, time = A.MakeTime(new Date(ms));
    const eq = A.Equator('Star1', time, obs, true, true);
    const alt = A.Horizon(time, obs, eq.ra, eq.dec, 'normal').altitude;
    if (!highest || alt > highest.alt) highest = { ms, alt };
    const sunEq = A.Equator('Sun', time, obs, true, true);
    const sunAlt = A.Horizon(time, obs, sunEq.ra, sunEq.dec, 'normal').altitude;
    if (alt > 22 && sunAlt < -10 && (!best || alt > best.alt)) best = { ms, alt };
  }
  const pick = best || highest;
  S.t = pick ? pick.ms : n.start;
  S.selected = { kind: 'nova', name: n.name, nova: n };
  S.follow = n.name; S.fov = 45;
  setRate(3600); setPlaying(true);
  let where;
  if (!pick || pick.alt < 5) where = `From here it barely clears the horizon \u2014 try a place further ${n.dec < 0 ? 'south' : 'north'}.`;
  else if (best) where = `Shown from your location as it stood ${pick.alt.toFixed(0)}\u00b0 up in a dark sky.`;
  else where = `In its first days it never stood high here after dark, so this is it ${pick.alt.toFixed(0)}\u00b0 up in daylight${n.dayNote}`;
  $('ecMsg').innerHTML = `<b>${n.name}</b>, first seen ${n.startLabel}.<br>${where}`
    + `<br><span class="note">Running at 1 hour a second. Switch to 1 day/s or 1 week/s to watch it fade over ${n.visibleDays} days.</span>`;
  refreshNow();
}
$('sn1054').onclick = () => showNova('sn1054');
$('sn1006').onclick = () => showNova('sn1006');
$('nextSolar').onclick = () => findSolar(S.t + 3600e3);
$('nextLunar').onclick = () => findLunar(S.t + 3600e3);
for (const p of PRESETS) { const o = document.createElement('option'); o.value = p.name; o.textContent = p.name; $('preset').appendChild(o); }
$('preset').onchange = (e) => {
  const p = PRESETS.find(p => p.name === e.target.value); if (!p) return;
  setLocation(p.lat, p.lon, p.name.split(' · ').pop());
  const from = Date.parse(p.date + 'T00:00:00Z');
  if (p.kind === 'solar') findSolar(from); else findLunar(from);
  e.target.value = '';
};

// ------------------------------------------------------------------ URL hash for sharing a view
let hashTimer = 0;
function scheduleHash() { clearTimeout(hashTimer); hashTimer = setTimeout(writeHash, 400); }
function writeHash() {
  const q = new URLSearchParams({ lat: S.lat, lon: S.lon, t: new Date(S.t).toISOString(), az: S.yaw.toFixed(2), alt: S.pitch.toFixed(2), fov: S.fov.toFixed(2), rate: S.rate });
  if (S.place) q.set('place', S.place);
  if (S.follow) q.set('follow', S.follow);
  try { history.replaceState(null, '', '#' + q.toString()); } catch (e) { }
}
function readHash() {
  const h = location.hash.slice(1); if (!h) return null;
  const q = new URLSearchParams(h);
  return { lat: parseFloat(q.get('lat')), lon: parseFloat(q.get('lon')), t: Date.parse(q.get('t') || ''), az: parseFloat(q.get('az')),
    alt: parseFloat(q.get('alt')), fov: parseFloat(q.get('fov')), rate: parseFloat(q.get('rate')), follow: q.get('follow'), place: q.get('place') };
}

// ------------------------------------------------------------------ main loop
function refreshNow() { computeSky(); applyCamera(); updateScene(); updateClock(true); updateInfo(true); scheduleHash(); }
let lastFrame = performance.now(), lastSky = 0;
function frame(now) {
  const dt = Math.min(0.25, (now - lastFrame) / 1000); lastFrame = now;
  if (S.playing) S.t += dt * 1000 * S.rate;
  const yearOk = S.t > Date.UTC(-1999, 0, 1) && S.t < Date.UTC(3999, 0, 1);
  if (!yearOk) { S.t = clamp(S.t, Date.UTC(-1999, 0, 1), Date.UTC(3999, 0, 1)); setPlaying(false); }
  computeSky();
  applyCamera(); updateScene();
  renderer.render(scene, camera);
  drawLabels(); updateClock(); updateInfo();
  requestAnimationFrame(frame);
}

async function init() {
  resize();
  const saved = load();
  if (saved) { S.lat = saved.lat; S.lon = saved.lon; S.place = saved.place; Object.assign(S.layers, saved.layers || {}); }
  else {
    let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { }
    const c = CITIES.find(c => c[0] === TZ_HOME[tz]); if (c) { S.lat = c[1]; S.lon = c[2]; S.place = c[0]; } else { S.lat = 51.4769; S.lon = -0.0005; S.place = 'Greenwich, London'; }
  }
  const h = readHash();
  if (h && isFinite(h.lat) && isFinite(h.lon)) { S.lat = h.lat; S.lon = h.lon; S.place = h.place || ''; }
  if (h && isFinite(h.t)) S.t = h.t;
  if (h && isFinite(h.az)) S.yaw = h.az; if (h && isFinite(h.alt)) S.pitch = h.alt; if (h && isFinite(h.fov)) S.fov = clamp(h.fov, .5, 120);
  for (const el of document.querySelectorAll('[data-layer]')) el.checked = !!S.layers[el.dataset.layer];
  moonMat.uniforms.map.value = moonTexture();
  band.material.uniforms.map.value = horizonTexture();
  const [sky, say, consts] = await Promise.all([
    fetch('data/sky.json').then(r => r.json()).catch(() => SKYDATA),
    fetch('data/say.json').then(r => r.json()).catch(() => ({})),
    fetch('data/consts.json').then(r => r.json()).catch(() => ({})),
    loadTZ()]);
  SAY = say; CONSTS = consts;
  SKYDATA = sky; buildLines();
  setLocation(S.lat, S.lon, S.place);
  if (h && isFinite(h.rate)) setRate(h.rate);
  if (h && h.follow) { S.follow = h.follow; S.selected = SKY.bodies[h.follow] ? { kind: 'body', name: h.follow } : null; }
  loadLevel(TILE_LEVELS[0], true);
  for (const d of TILE_LEVELS.slice(1)) loadLevel(d, false);
  setTimeout(() => { $('loading').style.display = 'none'; }, 8000);
  requestAnimationFrame(frame);
  window.__planetarium = { S, SKY, SKYDATA, SAY, CONSTS, FIG, figShow, figDraw, highlightConst, hits: () => labelHits, setLocation, findSolar, findLunar, refreshNow, updateInfo, speakName, renderer, scene, camera, levels };
}
init();
