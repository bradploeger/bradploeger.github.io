// The radio stack: two COMs, two NAVs, a transponder and a simple GPS. COM radios receive the airports'
// real frequencies (ATIS and AWOS are spoken), NAV radios receive real VORs (with DME), and the CDI follows
// NAV1, NAV2 or the GPS (direct-to, or a 3° approach path to a runway).
import { airportFrequencies, fmtMHz } from '../../../tools/airspace/core/frequencies.js';
import { navaidsNear } from '../../../tools/airspace/core/navaids.js';
import { fetchMetar, fetchDatis } from '../../../tools/airspace/core/weather.js';
import { toXZ, toLL } from './world.js';
import { PHON, digits, spokenDatis, spokenMetar } from './atis.js';
import { playPcm } from './piper.js';

const M_PER_FT = 0.3048, NM = 1852, R2D = 180 / Math.PI;
const norm360 = (a) => ((a % 360) + 360) % 360, norm180 = (a) => ((a + 540) % 360) - 180;
const sameMHz = (a, b) => Math.abs(a - b) < 0.004;
// line-of-sight range in nm between two heights (ft) over a smooth earth, plus some refraction
const losNm = (hFt1, hFt2) => 1.23 * (Math.sqrt(Math.max(0, hFt1)) + Math.sqrt(Math.max(0, hFt2)));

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
    this.speaking = null; this.muted = false; this.voice = null;   // voice: a PiperVoice when one is loaded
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

  // ---- ATIS / AWOS, in the loaded Piper voice, or the browser's voice when there is none
  hush() { if ('speechSynthesis' in window) speechSynthesis.cancel(); playPcm.stop(); }
  audio(metarFor) {
    if (!('speechSynthesis' in window) && !this.voice) return;
    if (this.atcTalking) return;                  // a controller is talking: the broadcast waits
    let want = null;
    for (const [i, r] of this.com.entries()) if (this.monitor[i] && r.rx && /ATIS|AWOS/.test(r.rx.row.kind)) { want = r.rx; break; }
    const key = want ? want.apt.id + want.row.kind : null;
    if (this.muted) { if (this.speaking) { this.hush(); this.speaking = null; } return; }
    if (key === (this.speaking && this.speaking.key)) return;
    this.hush(); this.speaking = null;
    if (!want) return;
    // (speaking right after cancel() can clip the start in Chrome, so the loop waits a moment first)
    const sp = this.speaking = { key, stop: false };
    const loop = async () => {
      await new Promise((r) => setTimeout(r, 250));
      while (this.speaking === sp) {
        const text = await this.broadcastText(want, metarFor);
        if (this.speaking !== sp) return;
        const sentences = text.split(/(?<=\.)\s+/).filter(Boolean);
        if (this.voice) { if (!(await this.speakPiper(sentences, sp))) return; }
        else {
          // one utterance per sentence: some voices clip or drop words in long utterances, and Chrome stops long ones
          const voices = speechSynthesis.getVoices();
          const v = voices.find((x) => /en-US/i.test(x.lang) && /male|david|alex|daniel|fred/i.test(x.name)) || voices.find((x) => /^en/i.test(x.lang));
          for (const sentence of sentences) {
            if (this.speaking !== sp) return;
            await new Promise((res) => {
              const u = new SpeechSynthesisUtterance(sentence); u.rate = 1.05; u.pitch = 0.95;
              if (v) u.voice = v;
              u.onend = u.onerror = res; speechSynthesis.speak(u);
            });
          }
        }
        await new Promise((r) => setTimeout(r, 2500));
      }
    };
    loop();
  }
  setVoice(v) { if (this.voice && this.voice !== v) this.voice.close(); this.voice = v; this.hush(); this.speaking = null; }
  // the next sentence is synthesized while the current one plays; false if the broadcast was cut off
  async speakPiper(sentences, sp) {
    const voice = this.voice, rate = voice.config.audio.sample_rate;
    let next = voice.synth(sentences[0]).catch((e) => { console.warn('voice', e); return null; });
    for (let i = 0; i < sentences.length; i++) {
      const pcm = await next;
      if (this.speaking !== sp || this.voice !== voice) return false;
      if (i + 1 < sentences.length) next = voice.synth(sentences[i + 1]).catch((e) => { console.warn('voice', e); return null; });
      if (pcm) await playPcm(pcm, rate);
      if (this.speaking !== sp) return false;
    }
    return true;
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
    parts.push(spokenMetar(m.raw));
    if (row.kind === 'ATIS') {
      const rw = metarFor ? metarFor(apt, d) : null;
      if (rw) parts.push(`Landing and departing runway ${digits(rw.replace(/^0/, '').replace(/L$/, ' left').replace(/R$/, ' right').replace(/C$/, ' center'))}.`);
      parts.push(`Advise on initial contact you have information ${letter}.`);
    }
    return parts.join(' ');
  }
}
export { fmtMHz, norm360, norm180 };
