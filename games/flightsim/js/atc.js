// Air traffic control on the tuned COM1 frequency: clearance delivery, ground, tower, and approach / departure with
// flight following. The pilot picks a request from the radio panel (the sim's "push to talk"); controllers answer
// from the airport's runway in use, wind and altimeter, and speak up on their own when the flight calls for it
// (cleared to land on a stabilised final, contact departure after takeoff, traffic advisories, exit the runway).
//
// Controllers speak in a baked voice pack when one covers the words (voicepack.js), else in the loaded Piper voice,
// else in the browser's voice. Everything said is written in words the packs are baked from: numbers digit by digit.
import { PHON, digits } from './atis.js';
import { toXZ } from './world.js';
import { playPcm } from './piper.js';
import { fmtMHz } from './radio.js';

const NM = 1852, R2D = 180 / Math.PI, FT = 0.3048;
const norm360 = (a) => ((a % 360) + 360) % 360, norm180 = (a) => ((a + 540) % 360) - 180;
const TYPE_WORD = { C150: 'cessna', SR22: 'cirrus', CJ4: 'citation', B38M: 'boeing', B206: 'helicopter', SR71: 'aspen' };
const say = {
  freq: (mhz) => digits(fmtMHz(mhz)).replace(/ point /, ' point '),
  rwy: (id) => digits(String(id).replace(/^0/, '')).replace(/ ?L$/, ' left').replace(/ ?R$/, ' right').replace(/ ?C$/, ' center'),
  hdg: (deg) => digits(String(Math.round(norm360(deg)) || 360).padStart(3, '0')),
  alt: (ft) => { const r = Math.round(ft / 100) * 100, th = Math.floor(r / 1000), h = (r % 1000) / 100; return [th ? digits(th) + ' thousand' : '', h ? digits(h) + ' hundred' : ''].filter(Boolean).join(' ') || 'zero'; },
  clock: (rel) => { const c = Math.round(norm360(rel) / 30) % 12 || 12; return (c === 10 ? 'ten' : c === 11 ? 'eleven' : c === 12 ? 'twelve' : digits(c)) + " o'clock"; },
  dir8: (brgDeg) => ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'][Math.round(norm360(brgDeg) / 45) % 8],
};
// "John F Kennedy Intl" -> "kennedy", "Westchester County" -> "westchester", "La Guardia" -> "la guardia"
export function facilityName(apt) {
  const w = String(apt.name || apt.id).replace(/\b(Intl|International|Regional|Municipal|Muni|Airport|Airfield|Field|County|Executive|Exec|Memorial|Arpt|Rgnl)\b\.?/gi, ' ').replace(/[^A-Za-z ]/g, ' ').trim().split(/\s+/).filter(Boolean);
  return (w.length <= 2 ? w : w.slice(-1)).join(' ').toLowerCase() || PHON.length && String(apt.id).split('').map((c) => PHON[c.charCodeAt(0) - 65] || c).join(' ').toLowerCase();
}

export class Atc {
  // hooks: { aircraftId(), state(), runwayFor(apt) -> Promise<{ id, end, wind: {dir, kt}|null, altimeter }>, traffic(), sayRadios() }
  constructor(radios, hooks) {
    this.r = radios; this.h = hooks;
    this.log = [];                       // [{ who: 'atc'|'pilot'|'note', text, t }]
    this.callsign = localStorage.getItem('flightsim:callsign') || 'N123FS';
    this.pack = null;                    // a VoicePack
    this.queue = []; this.talking = false; this.last = new Map();   // last transmission per facility, for "say again"
    this.flow = {};                      // per-flight state: { contacted: Set, ff: { code, contact }, landClr, departed, exitTold, ... }
    this.reset();
    this.listeners = [];
  }
  reset() { this.flow = { contacted: new Set(), ff: null, landClr: null, inbound: null, departedFrom: null, exitTold: null, handoff: null, taxi: null, lastTrafficHex: null }; }
  onChange(f) { this.listeners.push(f); }
  changed() { for (const f of this.listeners) f(); }
  setCallsign(cs) { this.callsign = cs.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7) || 'N123FS'; localStorage.setItem('flightsim:callsign', this.callsign); this.changed(); }

  // ---- callsigns: "cessna one two three foxtrot sierra" (N-numbers go by the aircraft type, as ATC says them)
  spokenCallsign(full = true) {
    const cs = this.callsign, type = TYPE_WORD[this.h.aircraftId()] || 'november';
    const body = cs.replace(/^N/, '').split('').map((c) => /\d/.test(c) ? digits(c) : PHON[c.charCodeAt(0) - 65].toLowerCase()).join(' ');
    if (!/^N/.test(cs)) return body;
    if (full) return type + ' ' + body;
    return type + ' ' + body.split(' ').slice(-3).join(' ');
  }
  writtenCallsign() { return this.callsign; }

  // ---- what COM1 is talking to
  station() { const rx = this.r.com[0].rx; return rx && rx.row ? { apt: rx.apt, kind: rx.row.kind, mhz: rx.row.mhz, nm: rx.nm } : null; }
  facility(st) {
    const k = { Ground: 'ground', Tower: 'tower', Approach: 'approach', Departure: 'departure', Clearance: 'clearance delivery', CTAF: 'traffic', UNICOM: 'unicom' }[st.kind] || '';
    return facilityName(st.apt) + ' ' + k;
  }
  freqOf(apt, kinds) {
    const e = [...this.r.stations.values()].find((x) => x.apt === apt); if (!e) return null;
    for (const k of kinds) { const row = e.rows.find((r) => r.kind === k); if (row) return row.mhz; }
    return null;
  }

  // ---- the requests a pilot can make right now, as [{ id, label }]
  options() {
    const st = this.station(), s = this.h.state();
    if (!st) return [{ id: 'check', label: 'Radio check' }];
    const o = [];
    switch (st.kind) {
      case 'Clearance': o.push({ id: 'vfrdep', label: 'Request VFR departure' }); break;
      case 'Ground':
        if (s.onGround && this.flow.landedAt === st.apt) o.push({ id: 'parking', label: 'Taxi to parking' });
        else if (s.onGround) o.push({ id: 'taxi', label: 'Ready to taxi' });
        break;
      case 'Tower':
        if (s.onGround) o.push({ id: 'takeoff', label: 'Ready for departure' }, { id: 'pattern', label: 'Ready, staying in the pattern' });
        else o.push({ id: 'inbound', label: 'Inbound for landing' }, { id: 'report', label: 'Report position' });
        break;
      case 'Approach': case 'Departure':
        if (!s.onGround) o.push(this.flow.ff ? { id: 'cancelff', label: 'Cancel flight following' } : { id: 'ff', label: 'Request flight following' });
        break;
      case 'CTAF': case 'UNICOM': o.push({ id: 'announce', label: 'Announce position' }); break;
      default: break;
    }
    o.push({ id: 'again', label: 'Say again' }, { id: 'check', label: 'Radio check' });
    return o;
  }

  // ---- the pilot keys the mike
  async request(id) {
    const st = this.station(), s = this.h.state(), cs = this.spokenCallsign(), CS = this.writtenCallsign();
    const fac = st ? this.facility(st) : '';
    const pilot = (t) => this.note('pilot', t);
    if (id === 'again') { const l = st && this.last.get(st.apt.id + st.kind); if (l) this.transmit(l.text, st, true); else pilot('Say again.'); return; }
    if (!st) { pilot(`${CS}, radio check.`); this.note('note', 'No one answers on this frequency.'); return; }
    const first = !this.flow.contacted.has(st.apt.id + st.kind); this.flow.contacted.add(st.apt.id + st.kind);
    const lead = first ? `${cs}, ${fac},` : `${cs},`;
    const rw = await this.h.runwayFor(st.apt), R = rw ? say.rwy(rw.id) : null;
    const wind = rw && rw.wind ? (rw.wind.kt < 3 ? 'wind calm' : `wind ${say.hdg(rw.wind.dir)} at ${digits(Math.round(rw.wind.kt))}`) : '';
    const alt = rw && rw.altimeter ? `altimeter ${digits(rw.altimeter.toFixed(2).replace('.', ''))}` : '';
    switch (id) {
      case 'check': pilot(`${fac}, ${CS}, radio check.`); this.reply(st, `${cs}, ${fac}, loud and clear.`); break;
      case 'vfrdep': {
        pilot(`${fac}, ${CS}, request VFR departure.`);
        const code = this.newCode(), dep = this.freqOf(st.apt, ['Departure', 'Approach']);
        this.flow.ff = { code, contact: false, apt: st.apt };
        this.reply(st, `${lead} maintain VFR at or below two thousand five hundred.${dep ? ` departure frequency ${say.freq(dep)},` : ''} squawk ${digits(code)}.`);
        break;
      }
      case 'taxi':
        pilot(`${fac}, ${CS}, ready to taxi with the information.`);
        this.reply(st, R ? `${lead} runway ${R}, taxi to runway ${R}. ${alt}.` : `${lead} taxi to the runway, ${alt}.`); this.flow.taxi = rw && rw.id; break;
      case 'parking': pilot(`${fac}, ${CS}, request taxi to parking.`); this.reply(st, `${lead} taxi to parking.`); break;
      case 'takeoff': case 'pattern': {
        pilot(`${fac}, ${CS}, ready for departure${R ? ' runway ' + rw.id : ''}${id === 'pattern' ? ', staying in the pattern' : ''}.`);
        const t = this.h.traffic();
        if (t && t.dist < 3 * NM && t.dy > -300) { this.reply(st, `${lead} runway ${R}, line up and wait.`); this.later(9000, () => this.transmit(`${cs}, ${wind}, runway ${R}, cleared for takeoff.`, st)); }
        else this.reply(st, `${lead} ${id === 'pattern' ? 'make left traffic, ' : ''}${wind ? wind + ', ' : ''}runway ${R}, cleared for takeoff.`);
        this.flow.departedFrom = st.apt; this.flow.pattern = id === 'pattern'; this.flow.handoff = null;
        break;
      }
      case 'inbound': {
        pilot(`${fac}, ${CS}, ${this.whereWords(st.apt, s)}, inbound for landing.`);
        if (!rw) { this.reply(st, `${lead} make straight in, report final.`); break; }
        const p = this.rel(rw.end, s), aligned = Math.abs(norm180(p.brgFromThr - (rw.end.hdg + 180))) < 25 && Math.abs(norm180(s.trkTrue - rw.end.hdg)) < 45;
        this.flow.inbound = { apt: st.apt, end: rw.end, id: rw.id, straight: aligned };
        this.reply(st, aligned ? `${lead} make straight in runway ${R}, report three mile final. ${alt}.` : `${lead} enter left downwind runway ${R}, report midfield downwind. ${alt}.`);
        break;
      }
      case 'report': {
        const inb = this.flow.inbound;
        pilot(`${fac}, ${CS}, ${inb ? (inb.straight ? 'three mile final' : 'midfield downwind') + ' runway ' + inb.id : this.whereWords(st.apt, s)}.`);
        if (inb && !this.flow.landClr) { this.flow.landClr = inb.id; this.reply(st, `${cs}, ${inb.straight ? '' : 'number one, '}${wind ? wind + ', ' : ''}runway ${say.rwy(inb.id)}, cleared to land.`); }
        else this.reply(st, `${cs}, roger.`);
        break;
      }
      case 'ff': {
        pilot(`${fac}, ${CS}, ${this.whereWords(st.apt, s)}, ${say.alt(s.altFt).replace(/ /g, ' ')} feet, request flight following.`);
        const code = this.newCode(); this.flow.ff = { code, contact: false, apt: st.apt };
        this.reply(st, `${lead} squawk ${digits(code)}.`); break;
      }
      case 'cancelff': pilot(`${fac}, ${CS}, cancel flight following.`); this.flow.ff = null; this.reply(st, `${cs}, radar service terminated, squawk VFR, frequency change approved.`); break;
      case 'announce': pilot(`${facilityName(st.apt)} traffic, ${CS}, ${this.whereWords(st.apt, s)}, ${facilityName(st.apt)}.`); this.note('note', 'Self-announced; no one answers on a common traffic frequency.'); break;
      default: break;
    }
  }

  // ---- controllers speaking up on their own, a few times a second
  update() {
    const st = this.station(), s = this.h.state(); if (!st || !s) return;
    const cs = this.spokenCallsign(false), key = st.apt.id + st.kind;
    // radar contact once the assigned code is squawked
    const ff = this.flow.ff;
    if (ff && !ff.contact && /Approach|Departure/.test(st.kind) && this.r.xpdr.code === ff.code && this.r.xpdr.mode === 'ALT') {
      ff.contact = true;
      this.later(2500, () => this.transmit(`${this.spokenCallsign()}, radar contact, ${this.whereWords(st.apt, s)}. ${this.altimeterFor(st.apt)}`, st));
    }
    // traffic advisories while on flight following, or from the tower near the airport
    const t = this.h.traffic();
    if (t && t.a && t.a.hex !== this.flow.lastTrafficHex && ((ff && ff.contact) || (st.kind === 'Tower' && st.nm < 8)) && !this.talking) {
      this.flow.lastTrafficHex = t.a.hex;
      const rel = t.brg * R2D - s.hdgTrue, ft = (s.altFt + t.dy / FT);
      this.transmit(`${cs}, traffic, ${say.clock(rel)}, ${t.dist < 1.5 * NM ? 'one mile' : digits(Math.round(t.dist / NM)) + ' miles'}, altitude indicates ${say.alt(ft)}.`, st);
    }
    if (st.kind === 'Tower') {
      // cleared to land on a stabilised straight-in final inside three miles, if they asked to come in
      const inb = this.flow.inbound;
      if (inb && inb.apt === st.apt && !this.flow.landClr && !s.onGround) {
        const p = this.rel(inb.end, s);
        if (p.nm < 3.2 && Math.abs(norm180(s.trkTrue - inb.end.hdg)) < 20 && Math.abs(norm180(p.brgFromThr - (inb.end.hdg + 180))) < 15) {
          this.flow.landClr = inb.id; this.transmit(`${cs}, runway ${say.rwy(inb.id)}, cleared to land.`, st);
        }
      }
      // after takeoff: hand off past two miles (to departure if there is one)
      if (this.flow.departedFrom === st.apt && !s.onGround && !this.flow.handoff && !this.flow.pattern && st.nm > 2.2) {
        const dep = this.freqOf(st.apt, ['Departure', 'Approach']); this.flow.handoff = true;
        this.transmit(dep ? `${cs}, contact departure ${say.freq(dep)}. good day.` : `${cs}, frequency change approved. good day.`, st);
      }
      // after landing: off the runway and over to ground
      if (this.flow.landClr && s.onGround && s.gsKt < 35 && this.flow.exitTold !== st.apt) {
        this.flow.exitTold = st.apt; this.flow.landedAt = st.apt; this.flow.inbound = null; this.flow.landClr = null;
        const gnd = this.freqOf(st.apt, ['Ground']);
        this.later(1500, () => this.transmit(`${cs}, exit when able${gnd ? `, contact ground ${say.freq(gnd)}` : ''}.`, st));
      }
    }
    void key;
  }

  // ---- geometry helpers
  rel(end, s) { const [x, z] = toXZ(end.at.lat, end.at.lon); return { nm: Math.hypot(s.x - x, s.z - z) / NM, brgFromThr: norm360(Math.atan2(s.x - x, -(s.z - z)) * R2D) }; }
  whereWords(apt, s) {
    const [x, z] = toXZ(apt.lat, apt.lon), nm = Math.hypot(s.x - x, s.z - z) / NM;
    if (nm < 1.5) return 'over the field';
    return `${digits(Math.round(nm))} ${Math.round(nm) === 1 ? 'mile' : 'miles'} ${say.dir8(Math.atan2(s.x - x, -(s.z - z)) * R2D)} of ${facilityName(apt)}`;
  }
  altimeterFor(apt) { for (const w of this.r.wxCache.values()) { const d = w.m && w.m.decoded; if (d && d.hpa && w.m.icao === (apt.icao || apt.id)) return `${facilityName(apt)} altimeter ${digits((d.hpa / 33.8639).toFixed(2).replace('.', ''))}.`; } return ''; }
  newCode() { let c; do c = String(4000 + Math.floor(Math.random() * 3000)).split('').map((d) => Math.min(7, +d)).join(''); while (/^(7500|7600|7700|1200)$/.test(c)); return c; }

  // ---- transcript and speech
  note(who, text) { this.log.push({ who, text: text.replace(/\s+([,.])/g, '$1').replace(/\s+/g, ' ').trim(), t: Date.now() }); if (this.log.length > 40) this.log.shift(); this.changed(); }
  later(ms, f) { setTimeout(f, ms); }
  reply(st, text) { this.later(1200 + Math.random() * 1300, () => this.transmit(text, st)); }
  transmit(text, st, repeat = false) {
    const cur = this.station(); if (!cur || cur.apt !== st.apt || cur.kind !== st.kind) return;   // tuned away
    if (!repeat) this.last.set(st.apt.id + st.kind, { text });
    this.note('atc', text);
    if (this.r.monitor[0] && !this.r.muted) { this.queue.push(text); this.pump(); }
  }
  async pump() {
    if (this.talking) return; this.talking = true; this.r.atcTalking = true; this.r.hush(); this.r.speaking = null;
    try {
      while (this.queue.length) await this.speak(this.queue.shift());
    } finally { this.talking = false; this.r.atcTalking = false; }
  }
  async speak(text) {
    const words = text.replace(/\s+([,.])/g, '$1');
    const pack = this.pack, pcm = pack && pack.render(words);
    if (pcm) return playPcm(pcm, pack.rate);
    if (this.r.voice) {
      try { const v = this.r.voice, out = await v.synth(words); return playPcm(out, v.config.audio.sample_rate); } catch (e) { console.warn('voice', e); }
    }
    // a pack that lacks a few words (an airport's name, say): baked clips with the browser voice filling the gaps
    if (pack) { for (const s of pack.segments(words)) await (s.miss ? this.tts(s.miss) : playPcm(s, pack.rate)); return; }
    return this.tts(words);
  }
  tts(words) {
    if (!('speechSynthesis' in window)) return;
    const voices = speechSynthesis.getVoices(), v = voices.find((x) => /en-US/i.test(x.lang) && /female|zira|samantha|aria|jenny/i.test(x.name)) || voices.find((x) => /^en/i.test(x.lang));
    return new Promise((res) => { const u = new SpeechSynthesisUtterance(words); u.rate = 1.15; if (v) u.voice = v; u.onend = u.onerror = res; speechSynthesis.speak(u); });
  }
}
