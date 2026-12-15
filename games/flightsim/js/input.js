// Keyboard, mouse and gamepad -> the pilot's controls.
// Keyboard axes move toward the held direction and center when released, so taps make small corrections.
export const KEYS_HELP = [
  ['↑ / ↓', 'Nose down / up (elevator)'], ['← / →', 'Roll left / right (ailerons)'], ['Q / E', 'Rudder left / right (and nosewheel)'],
  ['+ / −  or  PgUp / PgDn', 'Throttle up / down (collective in the helicopter)'], ['F / Shift+F', 'Flaps down / up a notch'], ['G', 'Landing gear up / down (jets)'], ['/', 'Speed brakes / spoilers (jets)'], ['[ / ]', 'Trim nose down / up'],
  ['B (hold)', 'Brakes'], ['P', 'Parking brake'], ['V', 'Cockpit / chase view'], ['Drag mouse', 'Look around'],
  ['C', 'Show or hide the radio panel'], ['N', 'CDI source: GPS, NAV1, NAV2'], ['O / Shift+O', 'Course (OBS) +5° / −5°'], ['M', 'Moving map'], ['Z / X', 'Map zoom in / out'], ['K', 'Mute ATIS audio'], ['1 – 5', 'Talk to ATC on COM1 (the requests in the radio panel)'], ['I', 'Instrument overlay in the cockpit view'], ['J', 'E6B flight computer (also installable on its own)'], ['U', 'Show or hide 3D buildings'], ['L / Shift+L', 'Time of day: an hour later / earlier'],
  ['Space', 'Pause'], ['A', 'Show or hide airspace'], ['T', 'Show or hide traffic'], ['R', 'Restart on the runway'], ['H', 'This help'],
];

export class Input {
  constructor(target) {
    this.down = new Set(); this.pressed = [];
    this.axes = { pitch: 0, roll: 0, yaw: 0 }; this.throttle = 0; this.trim = 0; this.flaps = 0; this.brakes = 0; this.parking = true; this.gear = 1; this.spoilers = 0;
    this.look = { yaw: 0, pitch: 0 }; this.pad = null;
    addEventListener('keydown', (e) => {
      if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'PageUp', 'PageDown'].includes(e.key)) e.preventDefault();
      if (!this.down.has(e.code)) this.pressed.push({ code: e.code, key: e.key, shift: e.shiftKey });
      this.down.add(e.code);
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => this.down.clear());
    let drag = null;
    target.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, ...this.look }; target.setPointerCapture(e.pointerId); });
    target.addEventListener('pointermove', (e) => { if (!drag) return; this.look.yaw = drag.yaw - (e.clientX - drag.x) * 0.005; this.look.pitch = Math.max(-1.2, Math.min(1.2, drag.pitch - (e.clientY - drag.y) * 0.005)); });
    target.addEventListener('pointerup', () => { drag = null; });
    target.addEventListener('dblclick', () => { this.look.yaw = 0; this.look.pitch = 0; });
    addEventListener('gamepadconnected', (e) => { this.pad = e.gamepad.index; });
  }
  takePresses() { const p = this.pressed; this.pressed = []; return p; }
  update(dt) {
    const k = (c) => this.down.has(c);
    const axis = (cur, neg, pos, rate = 2.2, center = 3.5) => {
      const want = (pos ? 1 : 0) - (neg ? 1 : 0);
      if (want) return Math.max(-1, Math.min(1, cur + want * rate * dt * (Math.sign(cur) === -want ? 2.5 : 1)));
      const d = Math.min(Math.abs(cur), center * dt); return cur - Math.sign(cur) * d;
    };
    this.axes.pitch = axis(this.axes.pitch, k('ArrowUp'), k('ArrowDown'), 0.9, 2.5);
    this.axes.roll = axis(this.axes.roll, k('ArrowLeft'), k('ArrowRight'), 2.5);
    this.axes.yaw = axis(this.axes.yaw, k('KeyQ'), k('KeyE'), 2.0);
    if (k('Equal') || k('NumpadAdd') || k('PageUp')) this.throttle = Math.min(1, this.throttle + 0.5 * dt);
    if (k('Minus') || k('NumpadSubtract') || k('PageDown')) this.throttle = Math.max(0, this.throttle - 0.5 * dt);
    if (k('BracketLeft')) this.trim = Math.max(-1, this.trim - 0.35 * dt);
    if (k('BracketRight')) this.trim = Math.min(1, this.trim + 0.35 * dt);
    this.brakes = k('KeyB') || k('Period') ? 1 : 0;
    // gamepad: standard mapping (left stick pitch/roll, right stick X rudder, triggers throttle down/up);
    // other sticks: axes 0/1 pitch/roll, axis 2 rudder (twist), axis 3 throttle
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = this.pad != null ? pads[this.pad] : [...pads].find(Boolean);
    if (gp) {
      const dz = (v) => Math.abs(v) < 0.06 ? 0 : v;
      if (Math.abs(dz(gp.axes[0] || 0)) || Math.abs(dz(gp.axes[1] || 0))) { this.axes.roll = dz(gp.axes[0]); this.axes.pitch = dz(gp.axes[1]); }
      if (gp.mapping === 'standard') {
        if (dz(gp.axes[2] || 0)) this.axes.yaw = dz(gp.axes[2]);
        const up = gp.buttons[7] ? gp.buttons[7].value : 0, dn = gp.buttons[6] ? gp.buttons[6].value : 0;
        this.throttle = Math.max(0, Math.min(1, this.throttle + (up - dn) * 0.6 * dt));
        if (gp.buttons[0] && gp.buttons[0].pressed) this.brakes = 1;
      } else {
        if (gp.axes.length > 2 && dz(gp.axes[2])) this.axes.yaw = dz(gp.axes[2]);
        if (gp.axes.length > 3) { const t = (1 - gp.axes[3]) / 2; if (this.padThr == null || Math.abs(t - this.padThr) > 0.01) { this.throttle = t; this.padThr = t; } }
        if (gp.buttons[0] && gp.buttons[0].pressed) this.brakes = 1;
      }
    }
  }
}
