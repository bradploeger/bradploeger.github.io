// Rotorcraft dynamics: a single main rotor with a tail rotor, on skids. Shares the rigid body, ground contacts and
// integration with the fixed-wing model (fdm.js) and replaces its forces.
//
// Controls: ctl.pitch / ctl.roll = cyclic (tilts the rotor disc), ctl.throttle = collective, ctl.yaw = pedals
// (tail rotor), ctl.trim = longitudinal cyclic trim. The turbine is governed, so rotor speed stays at 100%.
//
// The rotor: thrust from collective, limited by the engine's power (which falls with density); less thrust as the
// rotor climbs into its own inflow, more in ground effect and through translational lift; the disc flaps back with
// forward speed. Power = induced (momentum theory, Glauert's forward-flight inflow) + profile + parasite + climb.
import * as THREE from 'three';
import { Aircraft } from '../fdm.js';
import { atmosphere, RHO0 } from '../atmos.js';

const G = 9.80665;
export class Rotorcraft extends Aircraft {
  constructor(cfg) {
    super(cfg);
    this.disc = { lon: 0, lat: 0 };   // disc tilt (radians): lon positive = aft, lat positive = right
    this.nr = 1;                       // rotor speed, fraction of 100%
    this.eng.n = 0;                    // collective, as moved (for the state)
  }
  forces(dt) {
    const c = this.cfg, R = c.rotor, T = this._t, ctl = this.ctl;
    const atm = atmosphere(this.pos.y, this.wx), rho = atm.rho, sigma = rho / RHO0;
    const wv = this.wind(this.pos);
    const air = T.a.set(this.vel.x - wv[0], this.vel.y - wv[1], this.vel.z - wv[2]);
    T.qi.copy(this.quat).invert();
    const vb = air.applyQuaternion(T.qi).clone();           // body-axes airflow: x right, y up, z aft
    const V = vb.length(), Vh = Math.hypot(vb.x, vb.z);
    const om = this.omega;
    // ---- disc tilt follows the cyclic (a quick lag), plus blowback with forward speed
    let lonCmd = Math.max(-1, Math.min(1, ctl.pitch)) * R.maxTilt + ctl.trim * R.trimTilt - vb.z * R.blowback;
    let latCmd = Math.max(-1, Math.min(1, ctl.roll)) * R.maxTilt * 0.8 - vb.x * R.blowback * 0.5;
    if (R.assist) {
      // stability assist (keyboards and game pads center themselves): when the cyclic is let go, it holds the attitude
      // it was released at, so a nose-down attitude for forward flight stays put. Small banks level out.
      const f = this.forward(T.d), pitch = Math.asin(Math.max(-1, Math.min(1, f.y)));
      const rgt = T.b.set(1, 0, 0).applyQuaternion(this.quat), upy = T.c.set(0, 1, 0).applyQuaternion(this.quat).y, bank = Math.atan2(rgt.y, upy);   // bank > 0: right wing up
      const h = this.hold || (this.hold = { pitch, bank: 0, ip: 0, ib: 0 });
      if (Math.abs(ctl.pitch) > 0.03 || this.onGround) { h.pitch = pitch; h.ip = 0; }
      if (Math.abs(ctl.roll) > 0.03 || this.onGround) { h.bank = Math.abs(bank) < 0.09 ? 0 : bank; h.ib = 0; }
      const ep = pitch - h.pitch, eb = bank - h.bank;
      h.ip = Math.max(-0.1, Math.min(0.1, h.ip + ep * dt * R.assist * 0.4)); h.ib = Math.max(-0.1, Math.min(0.1, h.ib + eb * dt * R.assist * 0.4));
      const sp = 1 - Math.min(1, Math.abs(ctl.pitch) * 3), sb = 1 - Math.min(1, Math.abs(ctl.roll) * 3);
      lonCmd -= sp * (R.assist * ep + h.ip + 0.15 * om.x); latCmd += sb * (R.assist * eb + h.ib + 0.15 * om.z);   // om.z > 0: rolling left
    }
    const k = Math.min(1, dt / R.lag); this.disc.lon += (lonCmd - this.disc.lon) * k; this.disc.lat += (latCmd - this.disc.lat) * k;
    // ---- thrust
    const W = c.mass * G, A = Math.PI * R.radius ** 2;
    const coll = this.eng.n;                                                        // collective, as moved (step() lags it)
    let thrust = W * (R.t0 + R.t1 * coll) * sigma;
    const vh = Math.sqrt(Math.max(1, thrust) / (2 * rho * A));                     // hover induced velocity
    const climb = vb.y;                                                             // along the shaft, up
    thrust *= 1 - Math.max(-0.3, Math.min(0.6, climb / (2 * vh)));
    thrust *= 1 + R.etl * (1 - Math.exp(-((Vh / R.etlSpeed) ** 2)));                // translational lift
    const gh = this.ground ? this.ground(this.pos.x, this.pos.z).h : -1e9;
    const hAgl = Math.max(0.3, this.pos.y - gh + Math.min(...c.gear.map((g) => g.pos[1])));
    const z = hAgl + R.hub[1] - Math.min(...c.gear.map((g) => g.pos[1]));
    const gef = Math.min(1.15, 1 / Math.max(0.5, 1 - (R.radius / (4 * z)) ** 2)), fade = Math.min(1, Vh / 15);
    thrust *= gef * (1 - fade) + fade;                                               // ground effect, fading with speed
    // ---- power: induced + profile + parasite + climb, and the limit
    const vi = vh * vh / Math.sqrt(Vh * Vh + vh * vh);
    const D = 0.5 * rho * V * V * c.body.front;
    let P = thrust * vi / R.fm + R.profile * c.engine.powerW + D * Vh + Math.max(-0.5 * thrust * vh, thrust * climb);
    const Pmax = c.engine.powerW * Math.pow(sigma, 0.8);
    if (P > Pmax) { thrust *= Math.pow(Pmax / P, 2 / 3); P = Pmax; this.out.droop = true; } else this.out.droop = false;
    this.out.power = Math.max(0, P); this.out.thrust = thrust;
    // ---- rotor force at the hub, along the tilted shaft
    const Fb = T.F.set(Math.sin(this.disc.lat) * thrust, Math.cos(this.disc.lon) * Math.cos(this.disc.lat) * thrust, Math.sin(this.disc.lon) * thrust);
    const hub = new THREE.Vector3(...R.hub);
    const Mb = T.M.copy(new THREE.Vector3().crossVectors(hub, Fb));
    Mb.x += R.hubStiff * this.disc.lon; Mb.z -= R.hubStiff * this.disc.lat;           // hub moment from flapping
    Mb.x -= R.damp[0] * om.x; Mb.z -= R.damp[2] * om.z;                              // rotor damping
    // ---- fuselage drag (front, side, top)
    const b = c.body;
    Fb.x += -0.5 * rho * V * b.side * vb.x; Fb.y += -0.5 * rho * V * b.top * vb.y; Fb.z += -0.5 * rho * V * b.front * vb.z;
    // ---- torque and the tail rotor (pedals); the fin and stabilizer at the tail
    const Q = P / (R.omega * this.nr);
    Mb.y += -Q * (1 - R.tailComp) - ctl.yaw * R.pedal - R.yawDamp * om.y;
    const arm = c.tail.arm;
    const vtx = vb.x + om.y * arm, vty = vb.y - om.x * arm;
    const Ffin = -0.5 * rho * Math.max(V, 1) * c.tail.fin * vtx, Fst = -0.5 * rho * Math.max(V, 1) * c.tail.stab * vty;
    Fb.x += Ffin; Fb.y += Fst; Mb.y += arm * Ffin; Mb.x += -arm * Fst;
    // readouts
    const alpha = Math.atan2(-vb.y, Math.max(0.01, -vb.z)), beta = Math.asin(Math.max(-1, Math.min(1, vb.x / Math.max(V, 3))));
    this.air = { alpha, beta, V, atm, mach: V / atm.a, hAgl, gh, stall: false };
    this.out.torque = P / c.engine.powerW;
    return { Fb, Mb };
  }
}
