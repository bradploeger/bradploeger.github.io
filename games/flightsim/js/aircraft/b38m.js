// Boeing 737 MAX 8 (two CFM LEAP-1B, about 27,000 lbf each as typically rated). Approximations from published
// specifications: max takeoff weight 181,200 lb, wing area 1,370 sq ft, span 117.8 ft, length 129.7 ft,
// Vmo 340 KIAS / Mmo 0.82, ceiling 41,000 ft, flaps 1/2/5/10/15/25/30/40 with leading-edge slats.
// Body axes in metres, three.js style: x right, y up, z aft. The origin is the centre of gravity.
export default {
  id: 'B38M', name: '737 MAX 8', kind: 'fixed',
  mass: 65000,                         // kg (about 143,000 lb: a typical domestic load)
  lights: { left: [-17.9, 0.9, 3.6], right: [17.9, 0.9, 3.6], tail: [0, 0.5, 16.5], beacon: [0, 2.05, -2.0], beaconLow: [0, -2.1, 0.5], landing: [-2.6, -0.9, -1.2] },
  fuel: { capLb: 45900, startLb: 26000, tanks: ['L', 'CTR', 'R'] },   // about 6,850 US gal of Jet A
  inertia: { pitch: 2.8e6, yaw: 4.2e6, roll: 1.5e6 },
  wing: { S: 127.0, b: 35.9, c: 3.96 },
  aero: {
    CL0: 0.30, CLa: 5.3, CLmax: 1.38, CLq: 6.0, CLde: -0.35,
    flaps: [
      { name: 'UP', dCL: 0, dCD: 0, dCm: 0 }, { name: '1', dCL: 0.10, dCD: 0.003, dCm: -0.01, dCLmax: 0.30 }, { name: '2', dCL: 0.18, dCD: 0.006, dCm: -0.02, dCLmax: 0.45 },
      { name: '5', dCL: 0.30, dCD: 0.012, dCm: -0.03, dCLmax: 0.62 }, { name: '10', dCL: 0.40, dCD: 0.018, dCm: -0.04, dCLmax: 0.75 }, { name: '15', dCL: 0.50, dCD: 0.025, dCm: -0.05, dCLmax: 0.85 },
      { name: '25', dCL: 0.65, dCD: 0.040, dCm: -0.06, dCLmax: 0.98 }, { name: '30', dCL: 0.80, dCD: 0.060, dCm: -0.07, dCLmax: 1.15 }, { name: '40', dCL: 0.95, dCD: 0.085, dCm: -0.08, dCLmax: 1.28 },
    ],
    flapVfe: [null, 250, 250, 250, 210, 200, 190, 175, 162],
    CD0: 0.021, e: 0.82, stallBlend: 40, mcrit: 0.72,
    spoiler: { dCL: 0.30, dCD: 0.06 },
    CYb: -0.7, CYdr: -0.15,
    Clb: -0.12, Clp: -0.42, Clr: 0.12, Clda: 0.12, Cldr: 0.01,
    Cm0: 0.03, Cma: -1.1, Cmq: -24, Cmde: 1.2, Cmadot: -7,
    Cnb: 0.13, Cnp: -0.02, Cnr: -0.18, Cnda: -0.004, Cndr: 0.07,
    maxDe: 0.40, maxDa: 0.35, maxDr: 0.40, trimDe: 0.25,
  },
  engine: { type: 'jet', count: 2, staticThrust: 120000, idleThrust: 0.05, machLapse: 0.75, spool: 5.5, n1Idle: 21, n1Max: 101, ittIdle: 520, ittMax: 1000, egtLabel: 'EGT', tsfc: 0.37, pos: [[-4.9, -2.2, -3.6], [4.9, -2.2, -3.6]] },
  retract: { time: 9, dCD: 0.02, belly: [{ name: 'Gear-up landing', pos: [0, -1.9, -5] }] },
  gear: [
    { name: 'nose',  pos: [0, -3.3, -14.4], k: 450000, c: 48000, steer: 0.45, brake: 0 },
    { name: 'left',  pos: [-2.86, -3.3, 1.2], k: 2500000, c: 270000, steer: 0, brake: 1 },
    { name: 'right', pos: [2.86, -3.3, 1.2], k: 2500000, c: 270000, steer: 0, brake: 1 },
  ],
  hardPoints: [{ name: 'Engine pod strike', pos: [-4.9, -2.95, -3.8] }, { name: 'Engine pod strike', pos: [4.9, -2.95, -3.8] },
    { name: 'Left wingtip strike', pos: [-17.9, 0.2, 5.5] }, { name: 'Right wingtip strike', pos: [17.9, 0.2, 5.5] },
    { name: 'Tail strike', pos: [0, -1.25, 14.0], bump: true }, { name: 'Crashed (inverted)', pos: [0, 2.2, 0] }],
  limits: { vs0: 108, vs1: 150, vfe: 250, vno: 340, vne: 340, mmo: 0.82, vr: 145, vy: 280, maxGearKt: 270, ceilingFt: 41000 },
  takeoff: { flaps: 3, trim: 0.3, gear: true },
  eye: [-0.55, 0.75, -15.7],
};
