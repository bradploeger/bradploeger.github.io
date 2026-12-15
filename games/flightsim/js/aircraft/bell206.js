// Bell 206B JetRanger III (Allison 250-C20J, 420 shp, rated 317 shp for takeoff). Approximations from published
// specifications: max gross 3,200 lb, two-blade teetering rotor 33.3 ft across at 394 rpm, Vne 130 KIAS at sea level,
// cruise about 115 KTAS, hover in ground effect to about 12,800 ft. The pilot sits on the right.
// Body axes in metres, three.js style: x right, y up, z aft. The origin is the centre of gravity (under the mast).
export default {
  id: 'B206', name: 'Bell 206 JetRanger', kind: 'rotor',
  mass: 1300,                          // kg (about 2,870 lb: pilot, two passengers, 3/4 fuel)
  lights: { left: [-1.0, 0.45, 5.9], right: [1.0, 0.45, 5.9], tail: [0, 0.2, 7.9], beacon: [0, 1.75, 6.6], landing: [0, -0.75, -1.8] },
  inertia: { pitch: 2300, yaw: 2000, roll: 750 },
  wing: { S: 81, b: 10.16, c: 1 },     // the rotor disc (for scaling the chase camera and readouts)
  aero: { flaps: [{ name: '—', dCL: 0, dCD: 0 }], flapVfe: [null] },
  rotor: {
    radius: 5.08, omega: 41.3, hub: [0, 1.75, 0], fm: 0.72, profile: 0.12,
    t0: 0.2, t1: 1.15,                  // thrust = weight × (t0 + t1 × collective) at sea level, before the power limit
    etl: 0.18, etlSpeed: 9,             // translational lift: up to +18%, mostly in by about 18 kt
    maxTilt: 0.15, trimTilt: 0.06, blowback: 0.0015, lag: 0.12, hubStiff: 1500,
    damp: [5200, 0, 2200], assist: 1.2,      // assist: cyclic (rad) per radian of attitude error
    tailComp: 0.975, pedal: 2600, yawDamp: 2500,
  },
  body: { front: 0.95, side: 4.0, top: 6.0 },
  tail: { arm: 6.0, fin: 1.0, stab: 0.9 },
  engine: { type: 'turboshaft', powerW: 236000, spool: 0.5, totIdle: 420, totMax: 738, ngIdle: 62, ngMax: 105 },
  gear: [
    { name: 'skid LF', pos: [-1.0, -1.25, -1.3], k: 40000, c: 6000, steer: 0, brake: 0, skid: true },
    { name: 'skid RF', pos: [1.0, -1.25, -1.3], k: 40000, c: 6000, steer: 0, brake: 0, skid: true },
    { name: 'skid LA', pos: [-1.0, -1.25, 1.0], k: 40000, c: 6000, steer: 0, brake: 0, skid: true },
    { name: 'skid RA', pos: [1.0, -1.25, 1.0], k: 40000, c: 6000, steer: 0, brake: 0, skid: true },
  ],
  hardPoints: [{ name: 'Main rotor strike', pos: [-4.9, 1.75, 0] }, { name: 'Main rotor strike', pos: [4.9, 1.75, 0] }, { name: 'Main rotor strike', pos: [0, 1.6, -4.9] },
    { name: 'Tail rotor strike', pos: [0, -0.05, 7.4] }, { name: 'Crashed (inverted)', pos: [0, 1.4, 0] }],
  limits: { vs0: 0, vs1: 0, vfe: 0, vno: 110, vne: 130, vr: 0, vy: 52, maxGearKt: null, ceilingFt: 13500 },
  takeoff: { flaps: 0, trim: 0 },
  fuel: { capLb: 610, startLb: 455 },   // 91 US gal of Jet A, three-quarters full
  eye: [0.35, 0.45, -1.05],
};
