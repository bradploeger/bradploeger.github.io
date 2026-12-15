// Voice packs: ATC phrases baked ahead of time from a Piper voice model, so a voice can ship with the game without
// shipping the model (and a private voice can be baked and kept on one device). bake.html makes them.
//
// File format (.voicepack): "FSVP", a little-endian uint32 header length, a UTF-8 JSON header, then the audio:
//   header: { v: 1, name, license, rate: 8000, encoding: 'mulaw', clips: { "<phrase>": [offset, samples], ... } }
//   audio:  8-bit mu-law samples (8 kHz is all a VHF radio passes, and mu-law keeps a full pack near a megabyte).
// Phrases are lower-case words separated by single spaces; an utterance is spoken from the longest phrases that
// cover it, with short pauses at commas and full stops. If any word is missing the caller falls back to a live
// voice for the whole utterance.
import { PHON } from './atis.js';

const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'niner'];
// Everything ATC says in this sim is built from these. Keep phrases common to many transmissions as one clip, so
// they sound natural, and single words for everything that combines.
export const VOCAB = [
  ...NUM, 'nine', 'hundred', 'thousand', 'point', 'decimal', 'minus', 'and', 'or',
  ...PHON.map((p) => p.toLowerCase()),
  'left', 'right', 'center', 'runway', 'runways', 'wind', 'winds', 'calm', 'variable', 'at', 'gusting', 'knots', 'feet', 'miles', 'mile', 'flight level', 'heading', 'altimeter',
  'ground', 'tower', 'approach', 'departure', 'center', 'clearance', 'clearance delivery', 'unicom', 'traffic',
  'taxi to', 'taxi to runway', 'taxi to parking', 'via', 'hold short of runway', 'cross runway', 'line up and wait', 'cleared for takeoff', 'cleared to land', 'cleared for the option',
  'make left traffic', 'make right traffic', 'make straight in', 'enter left downwind', 'enter right downwind', 'enter left base', 'enter right base', 'report', 'report midfield downwind', 'report final',
  'report two mile final', 'report three mile final', 'number', 'follow', 'go around', 'continue', 'extend downwind', 'i will call your base', 'turn left', 'turn right', 'exit',
  'contact', 'contact ground', 'contact departure', 'contact tower', 'contact approach', 'frequency change approved', 'monitor', 'good day', 'so long',
  'squawk', 'squawk vfr', 'ident', 'radar contact', 'radar service terminated', 'resume own navigation', 'say altitude', 'say intentions', 'say again', 'verify', 'altitude indicates', 'unverified',
  'climb and maintain', 'descend and maintain', 'maintain', 'maintain vfr', 'fly heading', 'proceed direct', 'expect', 'remain outside', 'class bravo', 'class charlie', 'class delta', 'airspace',
  'cleared into the class bravo airspace', 'o\'clock', 'opposite direction', 'same direction', 'converging', 'crossing', 'type unknown', 'no factor', 'traffic no longer a factor', 'in sight', 'negative contact',
  'roger', 'wilco', 'affirmative', 'negative', 'unable', 'stand by', 'standby', 'information', 'advise you have', 'have', 'the', 'is', 'current', 'check', 'readability', 'loud and clear', 'radio check',
  'caution wake turbulence', 'departing', 'arriving', 'landing', 'takeoff', 'for', 'of', 'from', 'to', 'with', 'on', 'your', 'you', 'are', 'when', 'able', 'ready', 'request', 'flight following', 'vfr', 'ifr',
  'north', 'south', 'east', 'west', 'northeast', 'northwest', 'southeast', 'southwest', 'of the airport', 'airport', 'field', 'position', 'welcome', 'shortly',
  'alpha', 'juliet', 'cleared', 'taxi', 'radar', 'service', 'terminated', 'line up', 'wait', 'land', 'hold', 'short', 'cross', 'direct', 'mike', 'straight in',
  'november', 'cessna', 'cirrus', 'citation', 'boeing', 'helicopter', 'jetranger', 'heavy', 'blackbird', 'aspen', 'lima', 'triple',
];

// text -> the words a pack is keyed by
export const normWords = (text) => String(text).toLowerCase().replace(/[^a-z0-9',. -]/g, ' ').replace(/-/g, ' ').replace(/\s+/g, ' ').trim();

// ---- mu-law
const BIAS = 0x84;
export function muEncode(x) {
  let s = Math.max(-32635, Math.min(32635, Math.round(x * 32767))); const sign = s < 0 ? 0x80 : 0; if (sign) s = -s;
  s += BIAS; let exp = 7; for (let m = 0x4000; (s & m) === 0 && exp > 0; m >>= 1) exp--;
  const man = (s >> (exp + 3)) & 0x0f; return ~(sign | (exp << 4) | man) & 0xff;
}
const MU = new Float32Array(256);
for (let i = 0; i < 256; i++) { const u = ~i & 0xff, sign = u & 0x80, exp = (u >> 4) & 7, man = u & 0x0f; const s = (((man << 3) + BIAS) << exp) - BIAS; MU[i] = (sign ? -s : s) / 32768; }

// ---- pack I/O
export function buildPack(header, clips /* Map phrase -> Uint8Array mu-law */) {
  let off = 0; const index = {}, parts = [];
  for (const [k, v] of clips) { index[k] = [off, v.length]; parts.push(v); off += v.length; }
  const json = new TextEncoder().encode(JSON.stringify({ v: 1, rate: 8000, encoding: 'mulaw', ...header, clips: index }));
  const out = new Uint8Array(8 + json.length + off); out.set([70, 83, 86, 80], 0); new DataView(out.buffer).setUint32(4, json.length, true);
  out.set(json, 8); let p = 8 + json.length; for (const v of parts) { out.set(v, p); p += v.length; }
  return out;
}
export class VoicePack {
  static parse(buf) {
    const u8 = new Uint8Array(buf);
    if (String.fromCharCode(...u8.subarray(0, 4)) !== 'FSVP') throw new Error('not a voice pack');
    const n = new DataView(u8.buffer, u8.byteOffset).getUint32(4, true);
    const head = JSON.parse(new TextDecoder().decode(u8.subarray(8, 8 + n)));
    const p = new VoicePack(); p.head = head; p.data = u8.subarray(8 + n); p.rate = head.rate || 8000; p.name = head.name || 'Voice pack';
    p.keys = new Set(Object.keys(head.clips)); p.maxWords = Math.max(1, ...[...p.keys].map((k) => k.split(' ').length));
    return p;
  }
  // phrases covering the text, or null when a word is missing. Punctuation becomes pauses.
  plan(text) { const p = this.cover(text); return p.some((k) => typeof k === 'object') ? null : p; }
  // like plan, but runs of words the pack lacks come back as { miss: 'words' }
  cover(text) {
    const out = [];
    for (const chunk of normWords(text).split(/([,.])/)) {
      if (chunk === ',' || chunk === '.') { out.push(chunk); continue; }
      const w = chunk.trim().split(' ').filter(Boolean);
      for (let i = 0; i < w.length;) {
        let hit = 0;
        for (let n = Math.min(this.maxWords, w.length - i); n > 0; n--) if (this.keys.has(w.slice(i, i + n).join(' '))) { hit = n; break; }
        if (!hit) { const l = out[out.length - 1]; if (l && typeof l === 'object') l.miss += ' ' + w[i]; else out.push({ miss: w[i] }); i++; continue; }
        out.push(w.slice(i, i + hit).join(' ')); i += hit;
      }
    }
    return out;
  }
  missing(text) { return this.cover(text).filter((k) => typeof k === 'object').map((k) => k.miss); }
  // the utterance as a list of PCM pieces (at this.rate) and { miss } runs for a live voice to fill in
  segments(text) {
    const segs = []; let run = [];
    const flush = () => { if (run.length) segs.push(this.join(run)); run = []; };
    for (const k of this.cover(text)) {
      if (typeof k === 'object') { flush(); segs.push(k); continue; }
      run.push(k);
    }
    flush(); return segs;
  }
  // the utterance as PCM at this.rate
  render(text) { const plan = this.plan(text); return plan && this.join(plan); }
  join(plan) {
    const gap = (s) => new Float32Array(Math.round(this.rate * s)), pieces = [];
    for (const k of plan) {
      if (k === ',') { pieces.push(gap(0.12)); continue; } if (k === '.') { pieces.push(gap(0.3)); continue; }
      const [o, n] = this.head.clips[k], pcm = new Float32Array(n); for (let i = 0; i < n; i++) pcm[i] = MU[this.data[o + i]];
      pieces.push(pcm, gap(0.035));
    }
    const all = new Float32Array(pieces.reduce((a, p) => a + p.length, 0)); let p = 0; for (const x of pieces) { all.set(x, p); p += x.length; }
    return all;
  }
}

// ---- turning synthesized speech into clips (used by the baker)
// trim leading and trailing silence, resample to 8 kHz (box filter + linear), and mu-law encode
export function clipFrom(pcm, rate) {
  let a = 0, b = pcm.length - 1; const th = 0.012;
  while (a < b && Math.abs(pcm[a]) < th) a++; while (b > a && Math.abs(pcm[b]) < th) b--;
  a = Math.max(0, a - Math.round(rate * 0.01)); b = Math.min(pcm.length - 1, b + Math.round(rate * 0.02));
  const r = rate / 8000, n = Math.max(1, Math.floor((b - a) / r)), out = new Uint8Array(n);
  let peak = 0; for (let i = a; i <= b; i++) peak = Math.max(peak, Math.abs(pcm[i]));
  const g = peak > 0 ? Math.min(4, 0.9 / peak) : 1;
  for (let i = 0; i < n; i++) {
    const c = a + i * r, w = Math.max(1, Math.floor(r)); let s = 0;
    for (let k = 0; k < w; k++) s += pcm[Math.min(b, Math.floor(c) + k)];
    out[i] = muEncode((s / w) * g);
  }
  return out;
}
