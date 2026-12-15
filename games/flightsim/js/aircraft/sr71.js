// Lockheed SR-71 (two Pratt & Whitney J58, about 25,000 lbf dry and 34,000 lbf with afterburner each). Approximations
// from published figures: wing area 1,800 sq ft, span 55.6 ft, length 107.4 ft, cruise Mach 3.2 at 80,000 ft and
// above, landing about 155 KIAS, a limit of about 450 KEAS. A slender delta with chines: low lift slope, high alpha.
// Body axes in metres, three.js style: x right, y up, z aft. The origin is the centre of gravity.
export default {
  id: 'SR71', name: 'SR-71', kind: 'fixed',
  mass: 55000,                         // kg (about 121,000 lb: partly fuelled after a tanker)
  inertia: { pitch: 1.15e6, yaw: 1.25e6, roll: 1.4e5 },
  wing: { S: 167.2, b: 16.94, c: 9.0 },
  aero: {
    CL0: 0.0, CLa: 2.6, CLmax: 1.0, CLq: 2.5, CLde: -0.12,
    flaps: [{ name: '—', dCL: 0, dCD: 0, dCm: 0 }], flapVfe: [null],
    CD0: 0.010, e: 0.9, stallBlend: 18, supersonic: { chine: 1.25, peak: 0.022 },
    CYb: -0.35, CYdr: -0.08,
    Clb: -0.05, Clp: -0.25, Clr: 0.05, Clda: 0.06, Cldr: 0.005,
    Cm0: 0.0, Cma: -0.12, Cmq: -1.6, Cmde: 0.22, Cmadot: -0.6,
    Cnb: 0.10, Cnp: -0.01, Cnr: -0.25, Cnda: -0.002, Cndr: 0.06,
    maxDe: 0.4, maxDa: 0.35, maxDr: 0.35, trimDe: 0.2,
  },
  engine: { type: 'jet', count: 2, staticThrust: 111000, idleThrust: 0.05, densityExp: 0.85, ram: { a: 0.5, b: 0.5, max: 3.3 }, ab: { from: 0.8, gain: 0.36 },
    spool: 4, n1Idle: 45, n1Max: 100, ittIdle: 400, ittMax: 870, egtLabel: 'EGT', tsfc: 1.9 },
  gear: [
    { name: 'nose',  pos: [0, -2.15, -9.0], k: 420000, c: 46000, steer: 0.35, brake: 0 },
    { name: 'left',  pos: [-2.6, -2.15, 1.2], k: 2100000, c: 230000, steer: 0, brake: 1 },
    { name: 'right', pos: [2.6, -2.15, 1.2], k: 2100000, c: 230000, steer: 0, brake: 1 },
  ],
  retract: { time: 10, dCD: 0.012, belly: [{ name: 'Gear-up landing', pos: [0, -1.0, -3] }, { name: 'Gear-up landing', pos: [0, -0.9, 6] }] },
  hardPoints: [{ name: 'Left wingtip strike', pos: [-8.4, -0.6, 9.5] }, { name: 'Right wingtip strike', pos: [8.4, -0.6, 9.5] },
    { name: 'Tail strike', pos: [0, -0.85, 13.5], bump: true }, { name: 'Engine strike', pos: [-4.4, -1.55, 4], }, { name: 'Engine strike', pos: [4.4, -1.55, 4] }, { name: 'Crashed (inverted)', pos: [0, 2.2, 0] }],
  limits: { vs0: 150, vs1: 155, vfe: 0, vno: 400, vne: 450, mmo: 3.3, vr: 205, vy: 400, maxGearKt: 300, ceilingFt: 85000, citMax: 427 },
  fuel: { capLb: 80000, startLb: 53000 },  // after the tanker; burned fuel does not lighten the airplane yet
  takeoff: { flaps: 0, trim: 0.2, gear: true },
  eye: [-0.0, 0.85, -10.8],
};
