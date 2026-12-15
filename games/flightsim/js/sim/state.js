// The sim state: one plain object, rebuilt every frame by the systems that own each part (dynamics, engines,
// systems, radios, world) and only read by everything else (instruments, the cockpit and its controls, the
// overlay, the map, audio). Nothing that draws ever writes it; knobs and keys send commands to the owning system.
//
// Position is kept Earth-centered (WGS-84 ECEF, metres, double precision) with geodetic latitude, longitude and
// altitude beside it, so vehicles that leave the local flat world (SR-71, spacecraft) need no new contract.
// The local scene frame (x east, y up, z south, around a moving origin) is a rendering detail carried in `local`.
//
// Bump STATE_VERSION when a field changes meaning; adding fields keeps the version. Instruments declare the
// version they were written for and the groups they need, so older packs keep working as the state grows.
export const STATE_VERSION = 1;

const A = 6378137, F = 1 / 298.257223563, E2 = F * (2 - F);
export function ecef(latDeg, lonDeg, h) {
  const la = latDeg * Math.PI / 180, lo = lonDeg * Math.PI / 180, s = Math.sin(la), c = Math.cos(la);
  const N = A / Math.sqrt(1 - E2 * s * s);
  return [(N + h) * c * Math.cos(lo), (N + h) * c * Math.sin(lo), (N * (1 - E2) + h) * s];
}

// The groups and their fields. Units are in the names where they are not SI.
export function newState() {
  return {
    v: STATE_VERSION, t: 0,
    vehicle: { id: '', name: '', config: '', dynamics: '' },
    pos: { lat: 0, lon: 0, altM: 0, ecef: [0, 0, 0], local: { x: 0, y: 0, z: 0 } },
    att: { pitch: 0, bank: 0, hdgTrue: 0, hdgMag: 0, magvar: 0, turnRate: 0, fpmX: 0, fpmY: 0 },   // radians, degrees for headings
    air: { iasKt: 0, tasKt: 0, gsKt: 0, trkMag: 0, vsFpm: 0, altFt: 0, baroInHg: 29.92, oatC: 15, alpha: 0, slip: 0, g: 1, aglFt: 0, stall: false, overspeed: false, mach: 0, citC: 15 },
    engines: [],            // [{ rpm, mapInHg, powerPct, n, rpmMax }]
    systems: { flaps: { name: 'UP', pos: 0, moving: false, notches: 1 }, trim: 0, brakes: 0, parking: false, onGround: true, speedBands: [], limits: {}, gear: null, spoilers: null },
    controls: { pitch: 0, roll: 0, yaw: 0, throttle: 0 },
    nav: null,              // { src, needle, gsNeedle, toFrom, line }
    radios: { xpdr: '', xpdrWarn: false, com: [], navr: [] },
    env: { wind: null, airspace: [], traffic: null, info: [] },
    sim: { paused: false, crashed: null, parkingHint: false, view: 'cockpit' },
  };
}
