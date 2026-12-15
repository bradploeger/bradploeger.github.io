// A Piper voice (a .onnx model and its .onnx.json) speaking in the browser. The work happens in piper-worker.js;
// this side keeps the picked model in this browser's IndexedDB and plays the audio through a radio-sounding filter.

// ---- IndexedDB: the picked model stays in this browser only
const DB = 'flightsim-voice';
function idb(mode, fn) {
  return new Promise((res, rej) => {
    const rq = indexedDB.open(DB, 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore('files');
    rq.onerror = () => rej(rq.error);
    rq.onsuccess = () => {
      const tx = rq.result.transaction('files', mode), st = tx.objectStore('files'), r = fn(st);
      tx.oncomplete = () => res(r && 'result' in r ? r.result : undefined); tx.onerror = () => rej(tx.error);
    };
  });
}
export const savedVoice = () => idb('readonly', (st) => st.get('voice')).catch(() => null);
export const saveVoice = (v) => idb('readwrite', (st) => st.put(v, 'voice'));
export const forgetVoice = () => idb('readwrite', (st) => st.delete('voice'));
// a baked voice pack (an ArrayBuffer) kept the same way, for packs that must not be published (a personal voice)
export const savedPack = () => idb('readonly', (st) => st.get('pack')).catch(() => null);
export const savePack = (p) => idb('readwrite', (st) => st.put(p, 'pack'));
export const forgetPack = () => idb('readwrite', (st) => st.delete('pack'));

export class PiperVoice {
  // model: ArrayBuffer of the .onnx (copied to the worker); config: the parsed .onnx.json
  static create(model, config) {
    const v = new PiperVoice(); v.config = config; v.n = 0; v.wait = new Map();
    v.w = new Worker(new URL('./piper-worker.js', import.meta.url), { type: 'module' });
    return new Promise((resolve, reject) => {
      v.w.onerror = (e) => reject(new Error(e.message || 'voice worker failed'));
      v.w.onmessage = (e) => {
        const d = e.data;
        if ('ready' in d) { if (d.ready) resolve(v); else reject(new Error(d.error)); return; }
        const p = v.wait.get(d.id); if (!p) return; v.wait.delete(d.id);
        if (d.error) p.reject(new Error(d.error)); else p.resolve(d.pcm);
      };
      v.w.postMessage({ init: { model, config } });
    });
  }
  // text -> Float32Array PCM at config.audio.sample_rate
  synth(text) { const id = ++this.n; return new Promise((resolve, reject) => { this.wait.set(id, { resolve, reject }); this.w.postMessage({ id, text: text.trim() }); }); }
  close() { this.w.terminate(); }
}

// ---- playback through a VHF-radio-ish chain: band-pass 300 to 3,000 Hz, a little drive and hiss
let ctx = null;
function audioCtx() { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; }
export function playPcm(pcm, rate, { radio = true } = {}) {
  const ac = audioCtx(), buf = ac.createBuffer(1, pcm.length, rate);
  buf.copyToChannel(pcm instanceof Float32Array ? pcm : Float32Array.from(pcm), 0);
  const src = ac.createBufferSource(); src.buffer = buf;
  let node = src;
  if (radio) {
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 300;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3000;
    const sh = ac.createWaveShaper(); const k = 2.5, c = new Float32Array(1024);
    for (let i = 0; i < c.length; i++) { const x = i / 512 - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); }
    sh.curve = c;
    node.connect(hp); hp.connect(lp); lp.connect(sh); node = sh;
  }
  const g = ac.createGain(); g.gain.value = 0.9; node.connect(g); g.connect(ac.destination);
  return new Promise((res) => { src.onended = res; src.start(); playPcm.stop = () => { try { src.stop(); } catch (e) { /* already stopped */ } res(); }; });
}
playPcm.stop = () => {};
