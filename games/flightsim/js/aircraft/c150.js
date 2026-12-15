// Cessna 150 (Continental O-200, 100 hp, fixed-pitch propeller). Approximations from published specifications:
// max takeoff weight 1,600 lb, wing area 160 sq ft, span 32.7 ft, stall about 48 KIAS clean and 42 KIAS with
// 40° flaps, cruise about 105 KTAS, Vne 141 KIAS, best climb about 670 fpm at 70 KIAS.
// Body axes in metres, three.js style: x right, y up, z aft. The origin is the centre of gravity.
export default {
  id: 'C150', name: 'Cessna 150', kind: 'fixed',
  mass: 680,                           // kg (about 1,500 lb: two people, half fuel)
  fuel: { capLb: 135, startLb: 80, tanks: ['L', 'R'] }, busV: 14,   // 22.5 US gal usable, a bit over half; 14-volt system
  inertia: { pitch: 600, yaw: 880, roll: 425 },
  wing: { S: 14.86, b: 9.97, c: 1.49 },
  aero: {
    CL0: 0.30, CLa: 4.9, CLmax: 1.40, CLq: 3.9, CLde: -0.35,
    flaps: [
      { name: 'UP', dCL: 0, dCD: 0, dCm: 0 }, { name: '10°', dCL: 0.15, dCD: 0.006, dCm: -0.02, dCLmax: 0.12 }, { name: '20°', dCL: 0.30, dCD: 0.016, dCm: -0.04, dCLmax: 0.25 },
      { name: '30°', dCL: 0.42, dCD: 0.032, dCm: -0.05, dCLmax: 0.36 }, { name: '40°', dCL: 0.50, dCD: 0.050, dCm: -0.06, dCLmax: 0.45 },
    ],
    flapVfe: [null, 85, 85, 85, 85],
    CD0: 0.032, e: 0.75, stallBlend: 40,
    CYb: -0.31, CYdr: -0.19,
    Clb: -0.09, Clp: -0.47, Clr: 0.096, Clda: 0.18, Cldr: 0.015,
    Cm0: 0.02, Cma: -0.89, Cmq: -12.4, Cmde: 0.95, Cmadot: -5.2,
    Cnb: 0.065, Cnp: -0.03, Cnr: -0.099, Cnda: -0.012, Cndr: 0.066,
    maxDe: 0.42, maxDa: 0.30, maxDr: 0.40, trimDe: 0.18,
  },
  engine: { type: 'piston', powerW: 74600, staticThrust: 1450, propEff: 0.75, spool: 1.2, rpmMax: 2750, rpmIdle: 600, propPos: [0, -0.05, -2.0] },
  gear: [
    { name: 'nose',  pos: [0, -1.2, -1.35], k: 22000, c: 2600, steer: 0.35, brake: 0 },
    { name: 'left',  pos: [-0.99, -1.2, 0.35], k: 30000, c: 3200, steer: 0, brake: 1 },
    { name: 'right', pos: [0.99, -1.2, 0.35], k: 30000, c: 3200, steer: 0, brake: 1 },
  ],
  hardPoints: [{ name: 'Propeller strike', pos: [0, -0.93, -2.05] }, { name: 'Left wingtip strike', pos: [-4.95, 0.7, 0.1] }, { name: 'Right wingtip strike', pos: [4.95, 0.7, 0.1] },
    { name: 'Tail strike', pos: [0, -0.35, 4.6], bump: true }, { name: 'Crashed (inverted)', pos: [0, 1.25, 0] }],
  limits: { vs0: 42, vs1: 48, vfe: 85, vno: 107, vne: 141, vr: 50, vy: 70, maxGearKt: null, ceilingFt: 14000 },
  eye: [-0.24, 0.5, -0.15],
};
