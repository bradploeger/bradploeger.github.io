// Flight dynamics: a 6-degree-of-freedom rigid body with coefficient aerodynamics, a propeller or jet engine and
// spring-damper landing gear. World axes are the scene's: x east, y up, z south (metres). Body axes are three.js
// style (x right, y up, z aft); aerodynamics use the usual aircraft axes (X forward, Y right, Z down) internally.
import * as THREE from 'three';
import { atmosphere, RHO0 } from './atmos.js';

const KT = 0.514444, G = 9.80665, R_EARTH = 6371008.8;
const v3 = () => new THREE.Vector3();
const sigmoidStall = (a, a0, M) => {   // Beard & McLain blend: 0 attached flow, 1 fully stalled
  const e1 = Math.exp(-M * (a - a0)), e2 = Math.exp(M * (a + a0));
  return (1 + e1 + e2) / ((1 + e1) * (1 + e2));
};

export class Aircraft {
  constructor(cfg) {
    this.cfg = cfg;
    this.pos = v3(); this.vel = v3(); this.quat = new THREE.Quaternion(); this.omega = v3();   // omega in body axes
    this.ctl = { pitch: 0, roll: 0, yaw: 0, throttle: 0, flaps: 0, brakes: 0, parking: false, trim: 0, tiller: 0, gear: 1, spoilers: 0 };
    this.gearPos = 1;                        // 1 down and locked, 0 up (retractable gear only)
    this.spoilerPos = 0;
    this.eng = { n: 0, running: true };     // n: 0..1 engine output (spools toward the throttle)
    this.flapPos = 0;                        // actual flap position (moves at a finite rate), in steps
    this.out = {};                           // readouts for the instruments
    this.ground = null;                      // ground(x, z) -> { h, surface }
    this.wind = () => [0, 0, 0];
    this.wx = {};
    this.crashed = null; this.onGround = false; this.alphaPrev = 0;
    this.Ivec = new THREE.Vector3(cfg.inertia.pitch, cfg.inertia.yaw, cfg.inertia.roll);
    this._t = { a: v3(), b: v3(), c: v3(), d: v3(), F: v3(), M: v3(), q: new THREE.Quaternion(), qi: new THREE.Quaternion() };
  }
  // Place on the ground (or in the air), heading in degrees true. y is the height of the wheels' contact.
  place(x, groundY, z, hdgDeg, airborne = null) {
    const c = this.cfg, lowest = Math.min(...c.gear.map((g) => g.pos[1]));
    this.quat.setFromEuler(new THREE.Euler(0, -hdgDeg * Math.PI / 180, 0, 'YXZ'));
    this.omega.set(0, 0, 0); this.crashed = null;
    if (airborne) {
      this.pos.set(x, airborne.y, z);
      const f = v3().set(0, 0, -1).applyQuaternion(this.quat);
      this.vel.copy(f).multiplyScalar(airborne.speed);
    } else {
      // settle onto the gear: static deflection under the weight shared by the struts
      const k = c.gear.reduce((s, g) => s + g.k, 0);
      this.pos.set(x, groundY - lowest - c.mass * G / k, z); this.vel.set(0, 0, 0);
    }
  }
  forward(out = v3()) { return out.set(0, 0, -1).applyQuaternion(this.quat); }

  // Aerodynamic and propulsive forces and moments in body axes (three style). Writes this.air for the readouts.
  // Other dynamics modules (rotorcraft) override this and share the gear, contacts and integration.
  forces(dt) {
    const c = this.cfg, A = c.aero, W = c.wing, T = this._t, ctl = this.ctl;
    // ---- air data
    const atm = atmosphere(this.pos.y, this.wx);
    const wv = this.wind(this.pos);
    const air = T.a.set(this.vel.x - wv[0], this.vel.y - wv[1], this.vel.z - wv[2]);
    T.qi.copy(this.quat).invert();
    const vb = air.applyQuaternion(T.qi);                    // airflow in body axes (three style)
    const u = -vb.z, v = vb.x, w = -vb.y;                     // aircraft axes: forward, right, down
    const V = Math.hypot(u, v, w), Vs = Math.max(V, 3);
    const alpha = Math.atan2(w, Math.max(Math.abs(u), 0.01) * Math.sign(u || 1)), beta = Math.asin(Math.max(-1, Math.min(1, v / Vs)));
    const p = -this.omega.z, q = this.omega.x, r = -this.omega.y;
    const qbar = 0.5 * atm.rho * V * V, mach = V / atm.a;
    const alphaDot = (alpha - this.alphaPrev) / dt; this.alphaPrev = alpha;

    // ---- controls -> surface deflections (radians; positive = the pilot's positive input)
    const de = Math.max(-1, Math.min(1, ctl.pitch)) * A.maxDe + ctl.trim * A.trimDe;
    const da = Math.max(-1, Math.min(1, ctl.roll)) * A.maxDa;
    const dr = Math.max(-1, Math.min(1, ctl.yaw)) * A.maxDr;

    // ---- flaps: interpolate between notches
    const fi = Math.min(A.flaps.length - 1, Math.floor(this.flapPos)), ff = this.flapPos - fi, F2 = A.flaps[Math.min(A.flaps.length - 1, fi + 1)], F1 = A.flaps[fi];
    const lerp = (k) => (F1[k] || 0) + ((F2[k] || 0) - (F1[k] || 0)) * ff;
    const CL0 = A.CL0 + lerp('dCL'), CLmax = A.CLmax + lerp('dCLmax');
    const a0 = (CLmax - CL0) / A.CLa;

    // ---- ground effect (less induced drag, a little more lift, within about a span of the ground)
    const gh = this.ground ? this.ground(this.pos.x, this.pos.z).h : -1e9;
    const hAgl = Math.max(0.5, this.pos.y - gh + Math.min(...c.gear.map((g) => g.pos[1])));
    const ge = hAgl < W.b ? (16 * hAgl / W.b) ** 2 / (1 + (16 * hAgl / W.b) ** 2) : 1;

    // ---- coefficients
    const sig = sigmoidStall(alpha, a0, A.stallBlend);
    // lift slope with Mach (Prandtl-Glauert below, Ackeret's 4/sqrt(M²-1) above), for aircraft that go supersonic
    const CLa = A.supersonic ? (mach < 0.9 ? A.CLa / Math.sqrt(1 - mach * mach * 0.8) : mach < 1.2 ? A.CLa * 1.15 : Math.min(A.CLa * 1.15, 4 / Math.sqrt(mach * mach - 1) * A.supersonic.chine)) : A.CLa;
    const CLatt = CL0 + CLa * alpha;
    const CLflat = 2 * Math.sign(alpha) * Math.sin(alpha) ** 2 * Math.cos(alpha);
    let CL = (1 - sig) * CLatt + sig * CLflat + A.CLq * q * W.c / (2 * Vs) + A.CLde * de;
    if (ge < 1) CL *= 1 + 0.08 * (1 - ge);
    const AR = W.b * W.b / W.S;
    let k = ge / (Math.PI * A.e * AR);
    if (A.supersonic && mach > 1) k = Math.max(k, Math.sqrt(mach * mach - 1) / (4 * A.supersonic.chine));
    let CD = A.CD0 + lerp('dCD') + k * Math.min(CLatt, CLmax * 1.1) ** 2 + sig * 1.2 * Math.sin(alpha) ** 2 + 0.3 * beta * beta;
    if (A.supersonic) {   // transonic drag rise peaking near Mach 1.1, then easing off
      const S2 = A.supersonic; CD += mach < 0.85 ? 0 : mach < 1.1 ? S2.peak * ((mach - 0.85) / 0.25) ** 2 : S2.peak * Math.pow(1.1 / mach, 1.5);
    } else if (A.mcrit) { const dm = mach - A.mcrit; if (dm > 0) CD += 20 * dm ** 4 + (dm > 0.08 ? 6 * (dm - 0.08) ** 2 : 0); }   // wave drag past the critical Mach
    if (c.retract) CD += c.retract.dCD * this.gearPos;
    if (A.spoiler) { CL -= A.spoiler.dCL * this.spoilerPos; CD += A.spoiler.dCD * this.spoilerPos; }
    const CY = A.CYb * beta + A.CYdr * dr;
    const bh = W.b / (2 * Vs), ch = W.c / (2 * Vs);
    const Cl = A.Clb * beta + A.Clp * p * bh + A.Clr * r * bh + A.Clda * da + A.Cldr * dr;
    const Cm = A.Cm0 + lerp('dCm') + A.Cma * (1 - sig * 0.5) * alpha - sig * 0.3 * Math.sin(alpha) + A.Cmq * q * ch + (A.Cmadot || 0) * Math.max(-2, Math.min(2, alphaDot)) * ch + A.Cmde * de;
    const Cn = A.Cnb * beta + A.Cnp * p * bh + A.Cnr * r * bh + A.Cnda * da + A.Cndr * dr;

    // ---- aerodynamic forces in aircraft axes
    const L = qbar * W.S * CL, D = qbar * W.S * CD, Y = qbar * W.S * CY;
    const vx = u / Vs, vy = v / Vs, vz = w / Vs;              // unit airflow (from where the air comes, as body velocity)
    let FX = -D * vx, FY = -D * vy + Y, FZ = -D * vz;
    FX += L * Math.sin(alpha); FZ -= L * Math.cos(alpha);
    const Fb = T.F.set(FY, -FZ, -FX);                         // to three body axes
    const Mb = T.M.set(qbar * W.S * W.c * Cm, -qbar * W.S * W.b * Cn, -qbar * W.S * W.b * Cl);

    // ---- engine
    const e = c.engine, sigma = atm.rho / RHO0;
    let thrust = 0, power = 0;
    if (e.type === 'piston') {
      power = e.powerW * this.eng.n * Math.max(0, (sigma - 0.12) / 0.88);
      const V0 = e.propEff * e.powerW / e.staticThrust;
      thrust = e.propEff * power / Math.pow(Math.max(0, u) ** 4 + V0 ** 4, 0.25);
      Mb.y += thrust * 0.06 * Math.max(0, 1 - V / 60);         // P-factor and torque: a left yaw at high power and low speed
    } else if (e.type === 'jet') {
      // turbofan: thrust from idle to takeoff along the spool, falling with air density and with Mach
      const nMil = e.ab ? Math.min(1, this.eng.n / e.ab.from) : this.eng.n;
      let per = e.staticThrust * (e.idleThrust + (1 - e.idleThrust) * nMil ** 1.4) * sigma ** (e.densityExp || 0.75);
      if (e.ram) per *= (1 + e.ram.a * mach + e.ram.b * mach * mach) * (mach > e.ram.max ? Math.max(0, 1 - (mach - e.ram.max) / 0.3) : 1);   // inlet ram recovery (high-Mach turbojet)
      else per *= Math.max(0.2, 1 - (e.machLapse || 0.6) * mach * Math.sqrt(sigma));   // ram recovery offsets more of the lapse up high
      if (e.ab && this.eng.n > e.ab.from) per *= 1 + e.ab.gain * (this.eng.n - e.ab.from) / (1 - e.ab.from);   // afterburner
      thrust = per * (e.count || 1);
      this.out.thrustPer = per;
    }
    Fb.z -= thrust;
    this.out.thrust = thrust; this.out.power = power;

    this.air = { alpha, beta, V, atm, mach, hAgl, gh, stall: sig > 0.2 || (CLatt > CLmax * 0.92 && V > 5 && !this.onGround) };
    return { Fb, Mb };
  }

  step(dt) {
    if (this.crashed) return;
    const c = this.cfg, A = c.aero, W = c.wing, T = this._t, ctl = this.ctl;
    // ---- actuators
    const flapTarget = Math.round(ctl.flaps);
    this.flapPos += Math.sign(flapTarget - this.flapPos) * Math.min(Math.abs(flapTarget - this.flapPos), dt / 4);   // ~4 s per notch
    const thr = this.eng.running ? ctl.throttle : 0;
    this.eng.n += (thr - this.eng.n) * Math.min(1, dt / c.engine.spool);
    if (c.retract) {   // retractable gear: about retract.time seconds each way, and it will not retract with weight on the wheels
      const want = ctl.gear ? 1 : (this.onGround ? this.gearPos : 0);
      this.gearPos += Math.sign(want - this.gearPos) * Math.min(Math.abs(want - this.gearPos), dt / (c.retract.time || 7));
    }
    this.spoilerPos += Math.sign(ctl.spoilers - this.spoilerPos) * Math.min(Math.abs(ctl.spoilers - this.spoilerPos), dt / 1.5);

    const { Fb, Mb } = this.forces(dt);
    const { alpha, beta, V, atm, mach, hAgl, gh } = this.air;

    // ---- to world, add gravity
    const Fw = T.b.copy(Fb).applyQuaternion(this.quat);
    Fw.y -= c.mass * G;

    // ---- landing gear and hard points
    this.onGround = false; this.out.scrape = null;
    const Mw = T.c.set(0, 0, 0);                              // world-frame moments from contacts
    if (this.ground) {
      const fwd = this.forward(T.d);
      for (const g of (c.retract && this.gearPos < 0.98 ? [] : c.gear)) {
        const rw = new THREE.Vector3(...g.pos).applyQuaternion(this.quat);
        const px = this.pos.x + rw.x, py = this.pos.y + rw.y, pz = this.pos.z + rw.z;
        const gr = this.ground(px, pz), pen = gr.h - py;
        if (pen <= 0) continue;
        this.onGround = true;
        const omw = this.omega.clone().applyQuaternion(this.quat);
        const vp = new THREE.Vector3().crossVectors(omw, rw).add(this.vel);
        let N = g.k * pen - g.c * vp.y; if (N < 0) N = 0;
        // wheel axes on the ground plane
        let hx = fwd.x, hz = fwd.z; const hl = Math.hypot(hx, hz) || 1; hx /= hl; hz /= hl;
        if (g.steer) { const s = (ctl.tiller || ctl.yaw) * g.steer * Math.max(0.2, 1 - Math.hypot(this.vel.x, this.vel.z) / 40); const cs = Math.cos(s), sn = Math.sin(s); [hx, hz] = [hx * cs - hz * sn, hx * sn + hz * cs]; }
        const sx = -hz, sz = hx;                                   // right of the wheel
        const vl = vp.x * hx + vp.z * hz, vs = vp.x * sx + vp.z * sz;
        const roll = g.skid ? 0.4 : gr.surface === 'grass' ? 0.07 : 0.015;   // skids slide, wheels roll
        const brake = g.brake ? Math.max(ctl.brakes, ctl.parking ? 1 : 0) * 0.7 : 0;
        const mu = roll + brake;
        const fl = -mu * N * Math.tanh(vl / 0.15), fs = -0.85 * N * Math.tanh(vs / 0.25);
        const f = new THREE.Vector3(hx * fl + sx * fs, N, hz * fl + sz * fs);
        Fw.add(f); Mw.add(new THREE.Vector3().crossVectors(rw, f));
        if (vp.y < -4.5 && pen > 0.02) this.crash('Hard landing (' + Math.round(-vp.y * 196.85) + ' ft/min)');
      }
      for (const h of (c.retract && this.gearPos < 0.98 ? c.hardPoints.concat(c.retract.belly || []) : c.hardPoints)) {
        const rw = new THREE.Vector3(...h.pos).applyQuaternion(this.quat);
        const pen = this.ground(this.pos.x + rw.x, this.pos.z + rw.z).h - (this.pos.y + rw.y);
        if (pen <= 0) continue;
        if (h.bump) {
          // a scrape the aircraft survives (a tail strike on rotation): stiff spring, sliding friction, fatal only if hard
          const vp = new THREE.Vector3().crossVectors(this.omega.clone().applyQuaternion(this.quat), rw).add(this.vel);
          if (vp.y < -3) { this.crash(h.name); return; }
          const N = Math.max(0, 80000 * pen - 8000 * vp.y), hv = Math.hypot(vp.x, vp.z) || 1;
          const f = new THREE.Vector3(-0.5 * N * vp.x / hv, N, -0.5 * N * vp.z / hv);
          Fw.add(f); Mw.add(new THREE.Vector3().crossVectors(rw, f)); this.out.scrape = h.name; continue;
        }
        this.crash(this.onGround || this.vel.y > -3 ? h.name : 'Crashed into terrain'); return;
      }
      if (gh > this.pos.y + 0.3) { this.crash('Crashed into terrain'); return; }
    }
    // ---- load factor: everything but gravity, along the aircraft's up axis
    const upw = T.d.set(0, 1, 0).applyQuaternion(this.quat);
    this.out.load = (Fw.x * upw.x + (Fw.y + c.mass * G) * upw.y + Fw.z * upw.z) / (c.mass * G);
    // ---- integrate
    this.vel.addScaledVector(Fw, dt / c.mass);
    this.pos.addScaledVector(this.vel, dt);
    const Mtot = Mb.add(Mw.applyQuaternion(T.qi));
    const I = this.Ivec, om = this.omega;
    const Iw = T.a.set(I.x * om.x, I.y * om.y, I.z * om.z);
    const gyro = new THREE.Vector3().crossVectors(om, Iw);
    om.x += (Mtot.x - gyro.x) / I.x * dt; om.y += (Mtot.y - gyro.y) / I.y * dt; om.z += (Mtot.z - gyro.z) / I.z * dt;
    const ang = om.length() * dt;
    if (ang > 0) { T.q.setFromAxisAngle(T.d.copy(om).normalize(), ang); this.quat.multiply(T.q).normalize(); }
    // round Earth: the scene is the Earth unrolled (y is height above sea level), so moving over the curved surface
    // turns the local vertical. Turn the aircraft and its velocity the other way to match: a straight line in space
    // climbs away from the surface (at Mach 3 that is ~0.01°/s, and the centrifugal relief is ~1.6% of g).
    const vhx = this.vel.x, vhz = this.vel.z, vh = Math.hypot(vhx, vhz);
    if (vh > 1 && !this.onGround) {
      T.q.setFromAxisAngle(T.d.set(-vhz / vh, 0, vhx / vh), vh * dt / R_EARTH);   // axis = horizontal velocity × up
      this.quat.premultiply(T.q).normalize(); this.vel.applyQuaternion(T.q);
    }
    // parked: kill creep
    if (this.onGround && ctl.parking && this.vel.lengthSq() < 0.01) { this.vel.set(0, this.vel.y, 0); }

    // ---- readouts
    const o = this.out;
    o.alpha = alpha; o.beta = beta; o.tas = V; o.ias = V * Math.sqrt(atm.rho / RHO0); o.mach = mach; o.rho = atm.rho; o.agl = hAgl;
    o.stall = this.air.stall;
    o.flap = this.flapPos; o.n = this.eng.n; o.gear = c.retract ? this.gearPos : 1; o.spoilers = this.spoilerPos;
    if (o.ias / KT > (c.limits.vne || 1e9) * 1.15 && !this.crashed) this.crash('Structural failure (overspeed)');
  }
  crash(why) { if (!this.crashed) { this.crashed = why; this.vel.set(0, 0, 0); this.omega.set(0, 0, 0); } }
}
export { KT };
