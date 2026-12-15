// Cirrus SR22 (IO-550-N, 310 hp). Figures are approximations from published specifications:
// max takeoff weight 3,600 lb, wing area 144.9 sq ft, span 38.3 ft, stall 60 KIAS (flaps 100%) / 70 KIAS (clean),
// cruise about 183 KTAS at 8,000 ft, Vne 205 KIAS. Stability derivatives are typical light-single values.
// Body axes in metres, three.js style: x right, y up, z aft. The origin is the centre of gravity.
export default {
  id: 'SR22', name: 'Cirrus SR22', kind: 'fixed',
  mass: 1500,                          // kg (about 3,300 lb: two people, 3/4 fuel)
  fuel: { capLb: 552, startLb: 414, tanks: ['L', 'R'] },   // 92 US gal usable avgas, three-quarters full
  inertia: { pitch: 1825, yaw: 2667, roll: 1285 },   // kg m²
  wing: { S: 13.46, b: 11.68, c: 1.2 },
  aero: {
    CL0: 0.25, CLa: 5.2, CLmax: 1.52, CLq: 3.9, CLde: -0.30,
    flaps: [ { name: 'UP', dCL: 0, dCD: 0, dCm: 0 }, { name: '50%', dCL: 0.30, dCD: 0.012, dCm: -0.03, dCLmax: 0.28 }, { name: '100%', dCL: 0.55, dCD: 0.035, dCm: -0.06, dCLmax: 0.55 } ],
    flapVfe: [null, 150, 110],          // KIAS
    CD0: 0.025, e: 0.78, stallBlend: 40,
    CYb: -0.31, CYdr: -0.19,
    Clb: -0.089, Clp: -0.47, Clr: 0.096, Clda: 0.18, Cldr: 0.015,
    Cm0: 0.02, Cma: -0.9, Cmq: -15, Cmde: 0.85, Cmadot: -5.2,
    Cnb: 0.065, Cnp: -0.03, Cnr: -0.099, Cnda: -0.012, Cndr: 0.066,
    maxDe: 0.40, maxDa: 0.30, maxDr: 0.40, trimDe: 0.18,
  },
  engine: { type: 'piston', powerW: 231000, staticThrust: 4200, propEff: 0.82, spool: 1.5, rpmMax: 2700, rpmIdle: 700, propPos: [0, 0, -2.3] },
  gear: [
    { name: 'nose',  pos: [0, -1.12, -1.55], k: 45000, c: 5000, steer: 0.35, brake: 0 },
    { name: 'left',  pos: [-1.6, -1.15, 0.3], k: 65000, c: 7000, steer: 0, brake: 1 },
    { name: 'right', pos: [1.6, -1.15, 0.3], k: 65000, c: 7000, steer: 0, brake: 1 },
  ],
  // points that mean a crash if they touch the ground
  hardPoints: [{ name: 'Propeller strike', pos: [0, -0.86, -2.4] }, { name: 'Left wingtip strike', pos: [-5.8, -0.55, 0.25] }, { name: 'Right wingtip strike', pos: [5.8, -0.55, 0.25] },
    { name: 'Tail strike', pos: [0, 0.1, 5.2], bump: true }, { name: 'Crashed (inverted)', pos: [0, 1.2, 0] }],
  limits: { vs0: 60, vs1: 70, vfe: 110, vno: 176, vne: 205, vr: 72, vy: 101, maxGearKt: null, ceilingFt: 17500 },
  eye: [-0.27, 0.55, -0.35],
};
