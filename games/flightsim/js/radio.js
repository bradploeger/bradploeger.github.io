// The radio stack: two COMs, two NAVs, a transponder and a simple GPS. COM radios receive the airports'
// real frequencies (ATIS and AWOS are spoken), NAV radios receive real VORs (with DME), and the CDI follows
// NAV1, NAV2 or the GPS (direct-to, or a 3° approach path to a runway).
import { airportFrequencies, fmtMHz } from '../../../tools/airspace/core/frequencies.js';
import { navaidsNear } from '../../../tools/airspace/core/navaids.js';
import { fetchMetar, fetchDatis } from '../../../tools/airspace/core/weather.js';
import { toXZ, toLL } from './world.js';

const M_PER_FT = 0.3048, NM = 1852, R2D = 180 / Math.PI;
const norm360 = (a) => ((a % 360) + 360) % 360, norm180 = (a) => ((a + 540) % 360) - 180;
const sameMHz = (a, b) => Math.abs(a - b) < 0.004;
// line-of-sight range in nm between two heights (ft) over a smooth earth, plus some refraction
const losNm = (hFt1, hFt2) => 1.23 * (Math.sqrt(Math.max(0, hFt1)) + Math.sqrt(Math.max(0, hFt2)));
const PHON = 'Alfa Bravo Charlie Delta Echo Foxtrot Golf Hotel India Juliett Kilo Lima Mike November Oscar Papa Quebec Romeo Sierra Tango Uniform Victor Whiskey X-ray Yankee Zulu'.split(' ');
const DIG = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'niner'];
const digits = (s) => String(s).split('').map((c) => /\d/.test(c) ? DIG[+c] : c === '.' ? 'point' : c).join(' ');

export class Radios {
  constructor() {
    this.com = [{ act: 0, stby: 0, rx: null }, { act: 0, stby: 0, rx: null }];
    this.nav = [{ act: 0, stby: 0, obs: 0, rx: null }, { act: 0, stby: 0, obs: 0, rx: null }];
    this.xpdr = { code: '1200', mode: 'ALT' };
    this.cdi = 'GPS';
    this.gps = { wp: null };          // { id, name, lat, lon, elevFt?, approach?: { rwy, hdg, thr: {lat, lon} } }
    this.stations = new Map();        // airport key -> { apt, rows }
    this.navaids = [];
    this.monitor = [true, false];     // COM audio on
    this.wxCache = new Map();
    this.speaking = null; this.muted = false;
    this.listeners = [];
  }
  onChange(f) { this.listeners.push(f); }
  changed() { for (const f of this.listeners) f(); }

  // ---- data
  async loadAirport(apt) {
    const key = apt.gid || apt.id; if (this.stations.has(key)) return this.stations.get(key);
    const entry = { apt, rows: [] }; this.stations.set(key, entry);
    try { entry.rows = await airportFrequencies(apt); apt.towered = entry.rows.some((r) => r.kind === 'Tower'); } catch (e) { console.warn('frequencies', apt.id, e); }
    this.changed();
    return entry;
  }
  async loadNavaids(lat, lon, km = 150) {
    try {
      const list = await navaidsNear(lat, lon, km);
      const have = new Set(this.navaids.map((n) => n.id + n.lat.toFixed(3)));
      for (const n of list) if (!have.has(n.id + n.lat.toFixed(3))) this.navaids.push(n);
      this.changed();
    } catch (e) { console.warn('navaids', e); }
  }
  // magnetic variation (east +) near a point: from the nearest navaid, else a rough fit for the lower 48
  magvarAt(lat, lon) {
    let best = null, bd = Infinity;
    for (const n of this.navaids) { if (n.magvar == null) continue; const d = Math.hypot(n.lat - lat, (n.lon - lon) * Math.cos(lat / R2D)); if (d < bd) { bd = d; best = n; } }
    return best && bd < 3 ? best.magvar : -0.55 * (lon + 92);
  }

  // ---- what each radio receives
  comStation(mhz, pos) {
    if (!mhz) return null;
    let best = null, bd = Infinity;
    for (const { apt, rows } of this.stations.values()) for (const r of rows) {
      if (!sameMHz(r.mhz, mhz)) continue;
      const [x, z] = toXZ(apt.lat, apt.lon), d = Math.hypot(x - pos.x, z - pos.z) / NM;
      const range = Math.min(r.kind === 'ATIS' || r.kind === 'AWOS / ASOS' ? 60 : 80, losNm(pos.y / M_PER_FT - apt.elev, 30) + 2);
      if (d < range && d < bd) { bd = d; best = { apt, row: r, nm: d }; }
    }
    return best;
  }
  navStation(mhz, pos) {
    if (!mhz) return null;
    let best = null, bd = Infinity;
    for (const n of this.navaids) {
      if (!n.mhz || !sameMHz(n.mhz, mhz)) continue;
      const [x, z] = toXZ(n.lat, n.lon), d = Math.hypot(x - pos.x, z - pos.z) / NM;
      const range = Math.min(n.kind === 'DME' ? 130 : 130, losNm(pos.y / M_PER_FT - n.elevFt, 50) + 5);
      if (d < range && d < bd) { bd = d; best = { n, nm: d, x, z }; }
    }
    return best;
  }
  // VOR: radial (magnetic, from the station), TO/FROM against the OBS, deviation in degrees (±10° full scale), DME
  navSolution(i, pos) {
    const r = this.nav[i], st = r.rx; if (!st) return null;
    const n = st.n, dx = pos.x - st.x, dz = pos.z - st.z;
    const brgTrue = norm360(Math.atan2(dx, -dz) * R2D);                         // from the station to the aircraft
    const radial = norm360(brgTrue - (n.magvar ?? 0));
    const off = norm180(radial - r.obs);
    const from = Math.abs(off) < 90;
    const devDeg = from ? -off : norm180(off + 180);                            // + = the course is to the right (needle right)
    const slant = Math.hypot(dx, dz, pos.y - n.elevFt * M_PER_FT) / NM;
    return { id: n.id, name: n.name, radial, from, devDeg, needle: Math.max(-1, Math.min(1, devDeg / 10)), dme: n.dme ? slant : null, vor: n.kind !== 'DME' };
  }
  gpsSolution(pos, vel, magvar) {
    const wp = this.gps.wp; if (!wp) return null;
    const [x, z] = toXZ(wp.lat, wp.lon), dx = x - pos.x, dz = z - pos.z, dist = Math.hypot(dx, dz) / NM;
    const brg = norm360(Math.atan2(dx, -dz) * R2D);
    const gs = Math.hypot(vel.x, vel.z);
    const out = { id: wp.id, name: wp.name, dist, brgMag: norm360(brg - magvar), ete: gs > 5 ? dist * NM / gs : null };
    if (wp.approach) {
      // final course through the threshold: cross-track against that line, and a 3° path to 50 ft over the threshold
      const h = wp.approach.hdg / R2D, ux = Math.sin(h), uz = -Math.cos(h);
      const along = dx * ux + dz * uz, xtk = (dx * uz - dz * ux);            // metres before the threshold; metres the aircraft is right of the course
      const scale = Math.max(0.3, Math.min(1, along / NM / 6));                 // nm full scale: 1 out to 0.3 at the threshold
      out.dtk = norm360(wp.approach.hdg - magvar); out.xtkNm = xtk / NM; out.scale = scale;
      if (along > 0 && along < 12 * NM) {
        const want = (wp.elevFt + 50) * M_PER_FT + Math.tan(3 / R2D) * along;
        out.vdevFt = (pos.y - want) / M_PER_FT;                                 // + = above the path
        out.vscaleFt = Math.max(60, Math.min(250, along * Math.tan(0.7 / R2D) / M_PER_FT));
      }
      out.approach = wp.approach.rwy;
    } else {
      if (!this.gps.origin) this.gps.origin = { x: pos.x, z: pos.z };
      const o = this.gps.origin, cx = x - o.x, cz = z - o.z, L = Math.hypot(cx, cz) || 1;
      const ux = cx / L, uz = cz / L, px = pos.x - o.x, pz = pos.z - o.z;
      out.dtk = norm360(Math.atan2(ux, -uz) * R2D - magvar);
      out.xtkNm = (ux * pz - uz * px) / NM;                                      // + = right of the course
      out.scale = 2;
    }
    out.needle = Math.max(-1, Math.min(1, -out.xtkNm / out.scale));
    if (out.vdevFt != null) out.gsNeedle = Math.max(-1, Math.min(1, -out.vdevFt / out.vscaleFt));   // + = the path is above
    return out;
  }
  directTo(wp, pos) { this.gps.wp = wp; this.gps.origin = pos ? { x: pos.x, z: pos.z } : null; this.cdi = 'GPS'; this.changed(); }

  swap(kind, i) { const r = this[kind][i]; [r.act, r.stby] = [r.stby, r.act]; this.changed(); }

  // ---- once a frame or so
  update(pos, metarFor) {
    for (const [i, r] of this.com.entries()) {
      const st = this.comStation(r.act, pos), was = r.rx;
      r.rx = st;
      if ((st && st.apt) !== (was && was.apt) || (st && st.row) !== (was && was.row)) this.changed();
    }
    for (const r of this.nav) { const st = this.navStation(r.act, pos), was = r.rx; r.rx = st; if ((st && st.n) !== (was && was.n)) this.changed(); }
    this.audio(metarFor);
  }

  // ---- ATIS / AWOS, spoken by the browser's voice until a recorded one exists
  audio(metarFor) {
    if (!('speechSynthesis' in window)) return;
    let want = null;
    for (const [i, r] of this.com.entries()) if (this.monitor[i] && r.rx && /ATIS|AWOS/.test(r.rx.row.kind)) { want = r.rx; break; }
    const key = want ? want.apt.id + want.row.kind : null;
    if (this.muted) { if (this.speaking) { speechSynthesis.cancel(); this.speaking = null; } return; }
    if (key === (this.speaking && this.speaking.key)) return;
    speechSynthesis.cancel(); this.speaking = null;
    if (!want) return;
    const sp = this.speaking = { key, stop: false };
    const loop = async () => {
      while (this.speaking === sp) {
        const text = await this.broadcastText(want, metarFor);
        if (this.speaking !== sp) return;
        await new Promise((res) => {
          const u = new SpeechSynthesisUtterance(text); u.rate = 1.08; u.pitch = 0.95;
          const v = speechSynthesis.getVoices().find((x) => /en-US/i.test(x.lang) && /male|david|alex|daniel|fred/i.test(x.name)) || speechSynthesis.getVoices().find((x) => /^en/i.test(x.lang));
          if (v) u.voice = v;
          u.onend = u.onerror = res; speechSynthesis.speak(u);
        });
        await new Promise((r) => setTimeout(r, 2500));
      }
    };
    loop();
  }
  async weather(icao) {
    const c = this.wxCache.get(icao);
    if (c && Date.now() - c.t < 10 * 60000) return c;
    const [m, datis] = await Promise.all([fetchMetar(icao), fetchDatis(icao)]);
    const v = { t: Date.now(), m, datis }; this.wxCache.set(icao, v); return v;
  }
  async broadcastText({ apt, row }, metarFor) {
    const icao = apt.icao || (apt.ident && apt.ident.length === 3 ? 'K' + apt.ident : apt.ident);
    const { m, datis } = await this.weather(icao);
    const name = apt.name.replace(/\b(Intl|International|Regional|Municipal|Airport|Field|County)\b/gi, (w) => w).replace(/\s+/g, ' ');
    if (row.kind === 'ATIS' && datis && datis.length) return spokenDatis(datis.map((d) => d.datis).join('. '));
    const d = m && !m.none ? m.decoded : null;
    if (!d) return `${name} ${row.kind === 'ATIS' ? 'information' : 'automated weather'} not available.`;
    const t = m.t ? new Date(m.t) : new Date();
    const letter = PHON[(t.getUTCHours() + (t.getUTCDate() * 3)) % 26];
    const parts = [];
    parts.push(row.kind === 'ATIS' ? `${name} information ${letter}, ${digits(String(t.getUTCHours()).padStart(2, '0') + '5' + '6')} zulu.` : `${name} automated weather observation, ${digits(String(t.getUTCHours()).padStart(2, '0') + '5' + '6')} zulu.`);
    parts.push(...weatherWords(d));
    if (row.kind === 'ATIS') {
      const rw = metarFor ? metarFor(apt, d) : null;
      if (rw) parts.push(`Landing and departing runway ${digits(rw.replace(/^0/, '').replace(/L$/, ' left').replace(/R$/, ' right').replace(/C$/, ' center'))}.`);
      parts.push(`Advise on initial contact you have information ${letter}.`);
    }
    return parts.join(' ');
  }
}
const SKYW = { FEW: 'few clouds', SCT: 'scattered', BKN: 'broken', OVC: 'overcast', VV: 'indefinite ceiling, vertical visibility' };
const hundreds = (ft) => { const th = Math.floor(ft / 1000), h = Math.round((ft % 1000) / 100); return [th ? digits(th) + ' thousand' : '', h ? digits(h) + ' hundred' : ''].filter(Boolean).join(' '); };
function weatherWords(d) {
  const p = [];
  if (d.wind) p.push(d.wind.kt < 3 ? 'Wind calm.' : `Wind ${d.wind.dir == null ? 'variable' : digits(String(Math.round(d.wind.dir / 10) * 10).padStart(3, '0'))} at ${digits(Math.round(d.wind.kt))}${d.wind.gust ? ', gusts ' + digits(Math.round(d.wind.gust)) : ''}.`);
  if (d.visMi != null) p.push(`Visibility ${d.visMi >= 10 ? 'one zero' : d.visMi < 1 ? 'less than one' : digits(Math.round(d.visMi * 4) / 4 % 1 ? Math.floor(d.visMi) : Math.round(d.visMi))}.`);
  if (d.wx.length) p.push(d.wx.join(', ') + '.');
  if (d.clouds.length) {
    const c = d.clouds.filter((x) => x.ft != null);
    if (!c.length) p.push('Sky clear.');
    let ceilSaid = false;
    for (const x of c) { const ceil = !ceilSaid && /BKN|OVC|VV/.test(x.amt); if (ceil) ceilSaid = true; p.push(`${ceil ? 'Ceiling ' : ''}${hundreds(x.ft)} ${SKYW[x.amt] || ''}.`); }
  }
  if (d.tempC != null) p.push(`Temperature ${d.tempC < 0 ? 'minus ' : ''}${digits(Math.abs(Math.round(d.tempC)))}, dewpoint ${d.dewC != null ? (d.dewC < 0 ? 'minus ' : '') + digits(Math.abs(Math.round(d.dewC))) : 'missing'}.`);
  if (d.hpa) p.push(`Altimeter ${digits(String(Math.round(d.hpa / 33.8639 * 100)).padStart(4, '0'))}.`);
  return p;
}
// D-ATIS text -> something a speech engine reads well
const ABBR = { RWY: 'runway', RWYS: 'runways', INFO: 'information', APCH: 'approach', APCHS: 'approaches', DEPG: 'departing', DEP: 'departing', LNDG: 'landing', LDG: 'landing', ARR: 'arrival', ARRS: 'arrivals', ALTM: 'altimeter', ALSTG: 'altimeter setting',
  VIS: 'visibility', SKY: 'sky', KT: 'knots', CLR: 'clear', BKN: 'broken', OVC: 'overcast', SCT: 'scattered', FEW: 'few', TWY: 'taxiway', TWYS: 'taxiways', CLSD: 'closed', NOTAMS: 'notams', ADVS: 'advise', ADZ: 'advise', CTC: 'contact', FREQ: 'frequency',
  TEMP: 'temperature', DWPT: 'dewpoint', DEWPT: 'dewpoint', WND: 'wind', VRB: 'variable', BTN: 'between', AND: 'and', ILS: 'I L S', RNAV: 'R NAV', VOR: 'V O R', LOC: 'localizer', GS: 'glide slope', BRAKING: 'braking', ACTION: 'action', RMK: 'remarks', ATIS: 'A tis',
  L: 'left', R: 'right', C: 'center', HAZ: 'hazardous', WX: 'weather', INFOS: 'information', OUT: 'out', OF: 'of', TFC: 'traffic', PTN: 'portion', SVC: 'service', READBACK: 'readback', HOLD: 'hold', SHORT: 'short', LAHSO: 'land and hold short' };
function spokenDatis(text) {
  return String(text).replace(/\.\.\./g, '. ').split(/(\s+|\.|,)/).map((w) => {
    const u = w.toUpperCase();
    if (ABBR[u]) return ABBR[u];
    if (/^\d{3,}$/.test(w)) return digits(w);
    if (/^\d+(L|R|C)$/.test(u)) return digits(u.slice(0, -1)) + ' ' + ABBR[u.slice(-1)];
    return w;
  }).join('');
}
export { fmtMHz, norm360, norm180 };
