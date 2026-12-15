// Exterior lights required for night and IFR flight (14 CFR 91.205(c)): position lights (red left, green right,
// white tail), the anticollision system (a flashing red beacon and white wingtip strobes), and a landing light.
// Glowing sprites on the model plus a real spot light for the landing light. Positions come from the package's
// `lights`, or from its wingtip and tail strike points.
import * as THREE from 'three';

function glowTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv);
}
let TEX = null;
function glow(color, size) {
  TEX = TEX || glowTexture();
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  s.scale.setScalar(size); s.userData.exterior = true; return s;
}

export function exteriorLights(model, fdm) {
  const hp = (re) => (fdm.hardPoints || []).find((h) => re.test(h.name));
  const L = fdm.lights || {}, lw = hp(/^Left wingtip/), rw = hp(/^Right wingtip/), tl = hp(/^Tail/);
  const left = L.left || (lw && [lw.pos[0] - 0.05, lw.pos[1] + 0.05, lw.pos[2] - 0.3]);
  const right = L.right || (rw && [rw.pos[0] + 0.05, rw.pos[1] + 0.05, rw.pos[2] - 0.3]);
  const tail = L.tail || (tl && [0, tl.pos[1] + 0.6, tl.pos[2] + 0.2]);
  const beacon = L.beacon || (tl && [0, tl.pos[1] + 2.2, tl.pos[2] - 0.6]);
  const big = Math.max(0.35, (fdm.wing ? fdm.wing.b : 10) * 0.03);
  const parts = [];
  const add = (pos, color, size, kind) => { if (!pos) return; const s = glow(color, size); s.position.set(...pos); model.add(s); parts.push({ s, kind, size }); };
  add(left, 0xff2a20, big, 'steady'); add(right, 0x20ff50, big, 'steady'); add(tail, 0xffffff, big * 0.8, 'steady');
  add(beacon, 0xff2010, big * 1.4, 'beacon'); if (L.beaconLow) add(L.beaconLow, 0xff2010, big * 1.4, 'beacon');
  add(left, 0xffffff, big * 2.2, 'strobe'); add(right, 0xffffff, big * 2.2, 'strobe');
  // landing light: a spot light shining ahead and down, with its glow on the airframe
  const land = L.landing || (fdm.gear && fdm.gear.find((g) => g.name === 'nose') ? [0, fdm.gear[0].pos[1] + 0.6, fdm.gear[0].pos[2] - 0.2] : left && [left[0] * 0.4, left[1], left[2] - 0.5]);
  let spot = null;
  if (land) {
    add(land, 0xfff4d8, big * 1.2, 'landing');
    spot = new THREE.SpotLight(0xfff4e0, 0, 900, 0.2, 0.5, 1.2); spot.position.set(...land);
    spot.target.position.set(land[0], land[1] - 20, land[2] - 300); model.add(spot, spot.target);
  }
  return {
    update(state, timeS, inside) {
      const on = (state.engines || []).some((e) => e.running);
      const lowSun = 1;   // the sprites are additive, so they hardly show in daylight and stand out at dusk
      const landOn = on && (state.air.aglFt < 2500 || state.systems.onGround);
      for (const p of parts) {
        let v = 0;
        if (p.kind === 'steady') v = 1;
        else if (p.kind === 'beacon') v = on ? Math.max(0, Math.sin(timeS * Math.PI * 2 * 0.75)) ** 6 : 0;   // about 45 flashes a minute
        else if (p.kind === 'strobe') v = on && !state.systems.onGround && (timeS % 1.2) < 0.06 ? 1 : 0;
        else if (p.kind === 'landing') v = landOn ? 1 : 0;
        if (inside && (p.kind === 'landing' || p.kind === 'beacon' || p.kind === 'steady' && p !== parts[0] && p !== parts[1])) v = 0;   // from the cockpit, only the wingtips show
        p.s.material.opacity = v * lowSun; p.s.visible = v > 0.01;
      }
      if (spot) spot.intensity = landOn ? 60 : 0;
    },
  };
}
