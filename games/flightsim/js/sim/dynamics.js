// Dynamics modules: each kind of vehicle brings its own physics behind one interface, and they all write the same
// sim state. Today: 'fixed' (fixed-wing, fdm.js) and 'rotor' (main and tail rotor, sim/rotor.js). Later: 'glider',
// 'spacecraft' (thrusters, attitude control, orbital coast, ballistic reentry).
//
// A dynamics module is a class constructed with the vehicle's flight-model config and exposing:
//   pos, vel (THREE.Vector3, scene frame), quat (THREE.Quaternion), omega (body rates)
//   ctl            control inputs it reads: { pitch, roll, yaw, throttle, flaps, brakes, parking, trim, ... }
//   ground(x, z)   set by the host: -> { h, surface }        wind(pos) -> [x, y, z] m/s        wx: atmosphere setup
//   place(x, groundY, z, hdgDeg, airborne?)                  step(dt)                          forward(out)
//   out            readouts for the state: { ias, alpha, beta, load, power, stall, ... }
//   crashed, onGround
// Vehicles that leave the flat local world (orbital) will also report position Earth-centered; the state already
// carries pos.ecef for them.
import { Aircraft } from '../fdm.js';
import { Rotorcraft } from './rotor.js';

export const DYNAMICS = { fixed: Aircraft, rotor: Rotorcraft };
export function createDynamics(cfg) {
  const D = DYNAMICS[cfg.kind || 'fixed'];
  if (!D) throw new Error('No dynamics module for ' + cfg.kind);
  return new D(cfg);
}
