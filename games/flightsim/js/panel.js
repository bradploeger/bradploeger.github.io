// The radio panel: an HTML overlay for tuning (typing a frequency, swapping active and standby, picking a
// nearby station), the transponder, the CDI source and the GPS direct-to and approach.
import { fmtMHz } from './radio.js';
import { PiperVoice, savedVoice, saveVoice, forgetVoice, savedPack, savePack, forgetPack } from './piper.js';
import { VoicePack } from './voicepack.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export class RadioPanel {
  constructor(radios, hooks) {
    this.r = radios; this.h = hooks;
    const el = this.el = document.createElement('div'); el.id = 'radios'; el.className = 'panel';
    el.innerHTML = `
      <div class="rhead"><b>Radios</b><span class="hint">C hides</span></div>
      ${[0, 1].map((i) => `<div class="rrow"><span class="lab">COM${i + 1}</span><span class="act" id="com${i}a"></span><button class="sw" data-k="com" data-i="${i}" title="Swap">⇄</button><input id="com${i}s" inputmode="decimal" aria-label="COM${i + 1} standby"><label class="mon" title="Listen"><input type="checkbox" id="com${i}m"${this.r.monitor[i] ? ' checked' : ''}>🔊</label><span class="rx" id="com${i}r"></span></div>`).join('')}
      ${[0, 1].map((i) => `<div class="rrow"><span class="lab">NAV${i + 1}</span><span class="act" id="nav${i}a"></span><button class="sw" data-k="nav" data-i="${i}" title="Swap">⇄</button><input id="nav${i}s" inputmode="decimal" aria-label="NAV${i + 1} standby"><span class="obs">OBS <input id="nav${i}o" inputmode="numeric" aria-label="NAV${i + 1} course"></span><span class="rx" id="nav${i}r"></span></div>`).join('')}
      <div class="rrow"><span class="lab">XPDR</span><input id="xpdr" maxlength="4" inputmode="numeric" aria-label="Transponder code"><span class="seg" id="xmode"><button data-m="STBY">STBY</button><button data-m="ALT">ALT</button></span></div>
      <div class="rrow"><span class="lab">CDI</span><span class="seg" id="cdi"><button data-c="GPS">GPS</button><button data-c="NAV1">NAV1</button><button data-c="NAV2">NAV2</button></span><span class="hint">N cycles</span></div>
      <div class="rrow"><span class="lab">GPS</span><input id="dto" placeholder="Direct to: KHPN, CMK" spellcheck="false"><button id="dtogo">Go</button></div>
      <div class="rrow"><span class="lab"></span><select id="appr"><option value="">Approach: pick a runway</option></select><button id="gpsclr">Clear</button></div>
      <div class="rrow"><span class="lab">Tune</span><select id="near"></select></div>
      <div class="rrow"><span class="lab">Voice</span><span class="rx" id="voicest">Browser voice</span><button id="voiceload" title="Pick a Piper .onnx and its .onnx.json">Load voice…</button><button id="voiceforget" hidden>Forget</button><input type="file" id="voicefile" accept=".onnx,.json" multiple hidden></div>
      <div class="rrow"><span class="lab">ATC</span><span class="rx" id="packst">No voice pack</span><button id="packload" title="A .voicepack baked with bake.html">Load pack…</button><button id="packforget" hidden>Forget</button><input type="file" id="packfile" accept=".voicepack" hidden></div>
      <div class="rrow"><span class="lab">Call</span><input id="callsign" maxlength="7" spellcheck="false" aria-label="Callsign"><span class="hint">ATC on COM1 · keys 1–5 talk</span></div>
      <div class="atcbtns" id="atcbtns"></div>
      <div class="atclog" id="atclog"></div>
`;
    document.body.appendChild(el);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.classList.contains('sw')) { this.r.swap(b.dataset.k, +b.dataset.i); }
      else if (b.dataset.m) { this.r.xpdr.mode = b.dataset.m; this.r.changed(); }
      else if (b.dataset.c) { this.r.cdi = b.dataset.c; this.r.changed(); }
      else if (b.id === 'dtogo') this.directTo();
      else if (b.id === 'gpsclr') { this.r.gps.wp = null; this.r.changed(); }
      b.blur();
    });
    for (const i of [0, 1]) {
      $('com' + i + 's').addEventListener('change', (e) => this.setFreq('com', i, e.target.value));
      $('nav' + i + 's').addEventListener('change', (e) => this.setFreq('nav', i, e.target.value));
      $('nav' + i + 'o').addEventListener('change', (e) => { const v = parseInt(e.target.value, 10); if (isFinite(v)) { this.r.nav[i].obs = ((v % 360) + 360) % 360; } this.r.changed(); });
      $('com' + i + 'm').addEventListener('change', (e) => { this.r.monitor[i] = e.target.checked; });
    }
    $('xpdr').addEventListener('change', (e) => { if (/^[0-7]{4}$/.test(e.target.value)) this.r.xpdr.code = e.target.value; this.r.changed(); });
    $('dto').addEventListener('keydown', (e) => { if (e.key === 'Enter') this.directTo(); });
    $('appr').addEventListener('change', (e) => { const v = e.target.value; if (v) this.h.approach(v); e.target.blur(); });
    $('near').addEventListener('change', (e) => {
      const [kind, i, mhz] = e.target.value.split('|'); if (!kind) return;
      this.r[kind][+i].stby = +mhz; this.r.changed(); e.target.value = ''; e.target.blur();
    });
    for (const inp of el.querySelectorAll('input')) inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') inp.blur(); });
    $('voiceload').addEventListener('click', () => $('voicefile').click());
    $('voicefile').addEventListener('change', (e) => { this.loadVoiceFiles([...e.target.files]); e.target.value = ''; });
    $('voiceforget').addEventListener('click', async () => { await forgetVoice().catch(() => {}); this.r.setVoice(null); this.voiceStatus('Browser voice'); });
    savedVoice().then((v) => v && this.useVoice(v, false));
    // ATC: requests, transcript, callsign and voice pack
    const atc = this.atc = hooks.atc;
    if (atc) {
      $('callsign').value = atc.callsign;
      $('callsign').addEventListener('change', (e) => { atc.setCallsign(e.target.value); e.target.value = atc.callsign; });
      $('atcbtns').addEventListener('click', (e) => { const b = e.target.closest('button[data-req]'); if (b) { atc.request(b.dataset.req); b.blur(); } });
      $('packload').addEventListener('click', () => $('packfile').click());
      $('packfile').addEventListener('change', async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const buf = await f.arrayBuffer(); if (this.usePack(buf, f.name)) await savePack(buf).catch((x) => console.warn('saving pack', x)); });
      $('packforget').addEventListener('click', async () => { await forgetPack().catch(() => {}); atc.pack = null; this.packStatus('No voice pack'); this.loadShippedPack(); });
      savedPack().then((b) => { if (b) this.usePack(b, 'saved'); else this.loadShippedPack(); });
      atc.onChange(() => this.renderAtc());
      radios.onChange(() => this.renderAtc());
      this.renderAtc();
    }
    radios.onChange(() => this.render());
    this.render();
  }
  setFreq(kind, i, text) {
    let v = parseFloat(String(text).replace(',', '.'));
    if (isFinite(v)) {
      if (v < 100) v += 100;                                    // "18.3" -> 118.3 for quick typing
      const ok = kind === 'com' ? v >= 118 && v < 137 : v >= 108 && v < 118;
      if (ok) this.r[kind][i].stby = Math.round(v * 1000) / 1000;
    }
    this.r.changed();
  }
  async directTo() {
    const q = $('dto').value.trim(); if (!q) return;
    $('dto').blur();
    const ok = await this.h.directTo(q);
    if (!ok) { $('dto').value = ''; $('dto').placeholder = 'Not found: ' + q.toUpperCase(); }
  }
  voiceStatus(t, loaded) { $('voicest').textContent = t; $('voiceforget').hidden = !loaded; }
  // a Piper voice: the .onnx model and its .onnx.json, picked together; kept in this browser only
  async loadVoiceFiles(files) {
    const onnx = files.find((f) => /\.onnx$/i.test(f.name)), json = files.find((f) => /\.json$/i.test(f.name));
    if (!onnx || !json) { this.voiceStatus('Pick both the .onnx and the .onnx.json'); return; }
    this.voiceStatus('Reading ' + onnx.name + '…');
    try {
      const v = { name: onnx.name.replace(/\.onnx$/i, ''), model: await onnx.arrayBuffer(), config: JSON.parse(await json.text()) };
      if (await this.useVoice(v, true)) await saveVoice(v).catch((e) => console.warn('saving voice', e));
    } catch (e) { console.warn(e); this.voiceStatus('Could not read those files'); }
  }
  async useVoice(v, fresh) {
    this.voiceStatus((fresh ? 'Loading ' : 'Loading saved voice ') + v.name + '…');
    try {
      const voice = await PiperVoice.create(v.model, v.config);
      this.r.setVoice(voice); this.voiceStatus(v.name.replace(/^[a-z]{2}_[A-Z]{2}-/, '').replace(/-(x_low|low|medium|high)$/, '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()), true);
      return true;
    } catch (e) { console.warn('voice', e); this.voiceStatus('Voice failed to load, using the browser voice'); return false; }
  }
  packStatus(t, own) { $('packst').textContent = t; $('packforget').hidden = !own; }
  usePack(buf, from) {
    try { const p = VoicePack.parse(buf); this.atc.pack = p; this.packStatus(p.name + (from === 'shipped' ? '' : ' (this device)'), from !== 'shipped'); return true; }
    catch (e) { console.warn('voice pack', e); this.packStatus('Not a voice pack'); return false; }
  }
  // public packs that ship with the game, listed in voices/index.json ([{ file, name, license }])
  async loadShippedPack() {
    try {
      const list = await (await fetch(new URL('../voices/index.json', import.meta.url))).json(); if (!list.length) return;
      const buf = await (await fetch(new URL('../voices/' + list[0].file, import.meta.url))).arrayBuffer();
      if (!this.atc.pack) this.usePack(buf, 'shipped');
    } catch (e) { /* none shipped */ }
  }
  renderAtc() {
    const atc = this.atc; if (!atc) return;
    const opts = atc.options(), key = opts.map((o) => o.id).join();
    if (key !== this.atcKey) { this.atcKey = key; $('atcbtns').innerHTML = opts.map((o, i) => `<button data-req="${o.id}" title="Key ${i + 1}">${i < 9 ? `<kbd>${i + 1}</kbd> ` : ''}${esc(o.label)}</button>`).join(''); }
    const log = $('atclog'), lines = atc.log.slice(-7);
    log.innerHTML = lines.map((l) => `<div class="${l.who}">${l.who === 'atc' ? '◂ ' : l.who === 'pilot' ? '▸ ' : ''}${esc(l.text)}</div>`).join('');
    log.scrollTop = log.scrollHeight;
    log.scrollTop = log.scrollHeight;
  }
  toggle() { this.el.classList.toggle('off'); }
  render() {
    const r = this.r, f = (v) => v ? fmtMHz(v) : '———';
    const focus = document.activeElement;
    for (const i of [0, 1]) {
      const c = r.com[i], n = r.nav[i];
      $('com' + i + 'a').textContent = f(c.act);
      if (focus !== $('com' + i + 's')) $('com' + i + 's').value = c.stby ? fmtMHz(c.stby) : '';
      $('com' + i + 'r').textContent = c.rx ? c.rx.apt.id + ' ' + c.rx.row.kind + (c.rx.row.note ? ' · ' + c.rx.row.note : '') : c.act ? 'no station' : '';
      $('nav' + i + 'a').textContent = f(n.act);
      if (focus !== $('nav' + i + 's')) $('nav' + i + 's').value = n.stby ? fmtMHz(n.stby) : '';
      if (focus !== $('nav' + i + 'o')) $('nav' + i + 'o').value = String(Math.round(n.obs)).padStart(3, '0');
      $('nav' + i + 'r').textContent = n.rx ? n.rx.n.id + ' ' + n.rx.n.kind : n.act ? 'no signal' : '';
    }
    if (focus !== $('xpdr')) $('xpdr').value = r.xpdr.code;
    for (const b of $('xmode').children) b.setAttribute('aria-pressed', String(b.dataset.m === r.xpdr.mode));
    for (const b of $('cdi').children) b.setAttribute('aria-pressed', String(b.dataset.c === r.cdi));
    // approach choices for the GPS destination (an airport)
    const wp = r.gps.wp, apt = wp && wp.apt;
    const appr = $('appr');
    const opts = apt ? apt.runways.flatMap((rw, ri) => rw.ends.map((e, ei) => `<option value="${ri}|${ei}"${wp.approach && wp.approach.rwy === e.id ? ' selected' : ''}>Approach ${esc(apt.id)} runway ${esc(e.id)}</option>`)) : [];
    appr.innerHTML = `<option value="">${apt ? 'Approach: pick a runway' : 'Approach: go direct to an airport first'}</option>` + opts.join('');
    appr.disabled = !apt;
    // nearby frequencies and navaids
    const near = this.h.nearby ? this.h.nearby() : { apts: [], navs: [] };
    const o = ['<option value="">Nearby stations…</option>'];
    for (const { apt, rows, nm } of near.apts) {
      if (!rows.length) continue;
      o.push(`<optgroup label="${esc(apt.id)} ${esc(apt.name)} · ${nm.toFixed(0)} nm">`);
      for (const row of rows) o.push(`<option value="com|0|${row.mhz}">COM1 ← ${fmtMHz(row.mhz)} ${esc(row.kind)}${row.note ? ' · ' + esc(row.note) : ''}</option><option value="com|1|${row.mhz}">COM2 ← ${fmtMHz(row.mhz)} ${esc(row.kind)}</option>`);
      o.push('</optgroup>');
    }
    if (near.navs.length) {
      o.push('<optgroup label="VORs">');
      for (const { n, nm } of near.navs) o.push(`<option value="nav|0|${n.mhz}">NAV1 ← ${fmtMHz(n.mhz)} ${esc(n.id)} ${esc(n.name)} ${esc(n.kind)} · ${nm.toFixed(0)} nm</option><option value="nav|1|${n.mhz}">NAV2 ← ${fmtMHz(n.mhz)} ${esc(n.id)}</option>`);
      o.push('</optgroup>');
    }
    if (focus !== $('near')) $('near').innerHTML = o.join('');
  }
}
