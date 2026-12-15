// The E6B flight computer (tools/e6b/) in an overlay over the sim. J or the E6B button opens and closes it.
// Its "From aircraft" button asks for a snapshot of the instruments, sent over postMessage (same origin only).
const SRC = '../../tools/e6b/?embed=1';

export class E6BOverlay {
  constructor(snapshot) {
    this.snapshot = snapshot;
    const css = document.createElement('style');
    css.textContent = `
#e6b-btn { position: fixed; left: 10px; bottom: 10px; z-index: 4; font: 600 13px var(--f-ui); padding: 6px 10px; border-radius: 8px;
  background: rgba(12, 19, 29, 0.85); color: var(--fg); border: 1px solid var(--line-strong); cursor: pointer; display: none; }
#e6b-wrap { position: fixed; inset: 3vh 3vw; z-index: 6; display: none; border: 1px solid var(--line-strong); border-radius: 12px; overflow: hidden;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.6); background: #070c13; }
#e6b-wrap.on { display: block; }
#e6b-wrap iframe { width: 100%; height: 100%; border: 0; display: block; }`;
    document.head.appendChild(css);
    this.btn = document.createElement('button'); this.btn.id = 'e6b-btn'; this.btn.textContent = 'E6B (J)'; this.btn.title = 'E6B flight computer';
    this.btn.addEventListener('click', () => this.toggle());
    this.wrap = document.createElement('div'); this.wrap.id = 'e6b-wrap';
    document.body.append(this.btn, this.wrap);
    addEventListener('message', (e) => {
      if (e.origin !== location.origin || !this.frame || e.source !== this.frame.contentWindow || !e.data) return;
      if (e.data.type === 'e6b:close') this.toggle(false);
      if (e.data.type === 'e6b:want') this.frame.contentWindow.postMessage({ type: 'e6b:data', data: this.snapshot() }, location.origin);
    });
  }
  get open() { return this.wrap.classList.contains('on'); }
  showButton(on) { this.btn.style.display = on ? 'block' : 'none'; }
  toggle(on = !this.open) {
    if (on && !this.frame) { this.frame = document.createElement('iframe'); this.frame.title = 'E6B flight computer'; this.frame.src = SRC; this.wrap.appendChild(this.frame); }
    this.wrap.classList.toggle('on', on);
    if (on) this.frame.focus(); else document.activeElement && document.activeElement.blur();
  }
}
