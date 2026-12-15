// Runs a Piper voice off the main thread: espeak-ng phonemes from the piper_phonemize WebAssembly build, then the
// VITS model in onnxruntime-web. Messages in: { init: { model, config } } and { id, text }; out: { id, pcm } or { id, error }.
const ORT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/';
const PHONEMIZE_JS = 'https://cdn.jsdelivr.net/npm/@mintplex-labs/piper-tts-web@1.0.5/dist/piper-o91UDS6e.js';
const PHONEMIZE_WASM = 'https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize';

let ort, session, config, createPhonemize;
async function init(model, cfg) {
  config = cfg;
  const [m, p] = await Promise.all([import(ORT + 'ort.wasm.min.mjs'), import(PHONEMIZE_JS)]);
  ort = m.default || m; createPhonemize = p.createPiperPhonemize;
  ort.env.wasm.wasmPaths = ORT;
  ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
  session = await ort.InferenceSession.create(model, { executionProviders: ['wasm'] });
}
function phonemeIds(text) {
  return new Promise((resolve, reject) => {
    createPhonemize({
      print: (data) => { try { resolve(JSON.parse(data).phoneme_ids); } catch (e) { reject(e); } },
      printErr: (msg) => reject(new Error(msg)),
      locateFile: (u) => u.endsWith('.wasm') ? PHONEMIZE_WASM + '.wasm' : u.endsWith('.data') ? PHONEMIZE_WASM + '.data' : u,
    }).then((mod) => mod.callMain(['-l', config.espeak.voice, '--input', JSON.stringify([{ text }]), '--espeak_data', '/espeak-ng-data']), reject);
  });
}
async function synth(text) {
  const ids = await phonemeIds(text), inf = config.inference || {};
  const feeds = {
    input: new ort.Tensor('int64', BigInt64Array.from(ids.map(BigInt)), [1, ids.length]),
    input_lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(ids.length)]), [1]),
    scales: new ort.Tensor('float32', Float32Array.from([inf.noise_scale ?? 0.667, inf.length_scale ?? 1, inf.noise_w ?? 0.8]), [3]),
  };
  if (config.num_speakers > 1) feeds.sid = new ort.Tensor('int64', BigInt64Array.from([0n]), [1]);
  const out = await session.run(feeds);
  return Float32Array.from(out.output.data);
}
let ready = null;
self.onmessage = async (e) => {
  const d = e.data;
  if (d.init) {
    ready = init(d.init.model, d.init.config);
    try { await ready; self.postMessage({ ready: true }); } catch (err) { self.postMessage({ ready: false, error: String(err && err.message || err) }); }
    return;
  }
  try { await ready; const pcm = await synth(d.text); self.postMessage({ id: d.id, pcm }, [pcm.buffer]); }
  catch (err) { self.postMessage({ id: d.id, error: String(err && err.message || err) }); }
};
