// Cessna Citation CJ4 (two Williams FJ44-4A, 3,621 lbf each). Approximations from published specifications:
// max takeoff weight 17,110 lb, wing area 330 sq ft, span 50.8 ft, 12.5° sweep, Vmo 305 KIAS / Mmo 0.77,
// ceiling 45,000 ft, flaps 0 / 15 / 35 (Vfe 200 / 161 KIAS), gear Vlo 250 KIAS, Vref about 110 KIAS at mid weight.
// Body axes in metres, three.js style: x right, y up, z aft. The origin is the centre of gravity.
export default {
  id: 'CJ4', name: 'Citation CJ4', kind: 'fixed',
  mass: 7300,                          // kg (about 16,100 lb: two crew, four passengers, 3/4 fuel)
  fuel: { capLb: 5828, startLb: 4370, tanks: ['L', 'R'] },   // usable Jet A, three-quarters full
  inertia: { pitch: 34000, yaw: 50000, roll: 15000 },
  wing: { S: 30.66, b: 15.49, c: 2.13 },
  aero: {
    CL0: 0.24, CLa: 5.0, CLmax: 1.35, CLq: 5.0, CLde: -0.30,
    flaps: [ { name: 'UP', dCL: 0, dCD: 0, dCm: 0 }, { name: '15°', dCL: 0.30, dCD: 0.014, dCm: -0.03, dCLmax: 0.35 }, { name: '35°', dCL: 0.60, dCD: 0.055, dCm: -0.06, dCLmax: 0.70 } ],
    flapVfe: [null, 200, 161],
    CD0: 0.024, e: 0.80, stallBlend: 40, mcrit: 0.68,
    spoiler: { dCL: 0.25, dCD: 0.05 },
    CYb: -0.5, CYdr: -0.15,
    Clb: -0.10, Clp: -0.45, Clr: 0.12, Clda: 0.14, Cldr: 0.012,
    Cm0: 0.03, Cma: -1.0, Cmq: -20, Cmde: 1.1, Cmadot: -6,
    Cnb: 0.12, Cnp: -0.02, Cnr: -0.16, Cnda: -0.005, Cndr: 0.07,
    maxDe: 0.40, maxDa: 0.35, maxDr: 0.40, trimDe: 0.22,
  },
  engine: { type: 'jet', count: 2, staticThrust: 16100, idleThrust: 0.05, machLapse: 0.65, spool: 3.5, n1Idle: 24, n1Max: 100, ittIdle: 470, ittMax: 840, tsfc: 0.65, pos: [[-1.25, 0.55, 3.4], [1.25, 0.55, 3.4]] },
  retract: { time: 6, dCD: 0.018, belly: [{ name: 'Gear-up landing', pos: [0, -1.05, -1.5] }, { name: 'Gear-up landing', pos: [0, -0.95, 2.5] }] },
  gear: [
    { name: 'nose',  pos: [0, -1.55, -5.2], k: 160000, c: 16000, steer: 0.4, brake: 0 },
    { name: 'left',  pos: [-1.7, -1.55, 1.0], k: 330000, c: 36000, steer: 0, brake: 1 },
    { name: 'right', pos: [1.7, -1.55, 1.0], k: 330000, c: 36000, steer: 0, brake: 1 },
  ],
  hardPoints: [{ name: 'Left wingtip strike', pos: [-7.7, -0.45, 1.4] }, { name: 'Right wingtip strike', pos: [7.7, -0.45, 1.4] },
    { name: 'Tail strike', pos: [0, -0.75, 6.8], bump: true }, { name: 'Nose strike', pos: [0, -0.7, -7.6] }, { name: 'Crashed (inverted)', pos: [0, 1.5, 0] }],
  limits: { vs0: 85, vs1: 100, vfe: 200, vno: 305, vne: 305, mmo: 0.77, vr: 105, vy: 160, maxGearKt: 250, ceilingFt: 45000 },
  takeoff: { flaps: 1, trim: 0.25, gear: true },
  eye: [-0.42, 0.42, -5.55],
};
