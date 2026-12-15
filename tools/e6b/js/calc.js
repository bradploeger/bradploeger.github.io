// E6B flight computer math. Pure functions, no DOM: the calculator cards, the analog wheel guides and the flight sim
// all use these. Units are aviation units, named in the parameters: knots, nautical miles, feet, degrees, °C, inHg.
//
// The altitude and airspeed functions use the 1976 standard atmosphere (troposphere and the isothermal layer above
// it, to 65,617 ft) with compressible flow, so they stay right for jets and the SR-71, where the classic E6B's
// incompressible slide rule reads high. `tasFromCasSimple` gives the slide-rule answer for comparison.

export const D2R = Math.PI / 180, R2D = 180 / Math.PI;
export const norm360 = (a) => ((a % 360) + 360) % 360;
export const norm180 = (a) => { const x = norm360(a); return x > 180 ? x - 360 : x; };

// ---------------------------------------------------------------- standard atmosphere
const T0 = 288.15, P0 = 29.92126, LAPSE = 0.0019812;     // K, inHg, K per ft
const TROPO_FT = 36089.24, T11 = T0 - LAPSE * TROPO_FT;     // 216.65 K
const EXP = 5.255877;                                       // g / (R L)
const P11 = P0 * Math.pow(T11 / T0, EXP);
const A0 = 661.4786;                                        // speed of sound at sea level, kt
const SCALE_ISO = 20805.7;                                  // R T11 / g, ft

export const isaTempC = (paFt) => (paFt <= TROPO_FT ? T0 - LAPSE * paFt : T11) - 273.15;
export function pressureAtPA(paFt) {                         // inHg
  return paFt <= TROPO_FT ? P0 * Math.pow(1 - LAPSE * paFt / T0, EXP) : P11 * Math.exp(-(paFt - TROPO_FT) / SCALE_ISO);
}
export function paFromPressure(pInHg) {
  return pInHg >= P11 ? T0 / LAPSE * (1 - Math.pow(pInHg / P0, 1 / EXP)) : TROPO_FT + SCALE_ISO * Math.log(P11 / pInHg);
}
export const speedOfSoundKt = (oatC) => 38.96785 * Math.sqrt(oatC + 273.15);

// Pressure altitude from what the altimeter reads with a given setting in the Kollsman window.
export function pressureAltitude(indicatedFt, altimeterInHg) {
  // the altimeter shows the height, in a standard atmosphere based on the setting, of the pressure it senses
  const p = altimeterInHg * Math.pow(1 - LAPSE * indicatedFt / T0, EXP);
  return paFromPressure(p);
}
// The pilot's rule of thumb, for reference: 1,000 ft per inch.
export const pressureAltitudeRule = (indicatedFt, altimeterInHg) => indicatedFt + (P0 - altimeterInHg) * 1000;

export function densityAltitude(paFt, oatC) {
  const sigma = (pressureAtPA(paFt) / P0) / ((oatC + 273.15) / T0);
  return densityAltFromSigma(sigma);
}
export function densityAltFromSigma(sigma) {
  const sig11 = (P11 / P0) / (T11 / T0);
  return sigma >= sig11 ? T0 / LAPSE * (1 - Math.pow(sigma, 1 / (EXP - 1))) : TROPO_FT + SCALE_ISO * Math.log(sig11 / sigma);
}
export const sigmaAtDA = (daFt) => {
  const sig11 = (P11 / P0) / (T11 / T0);
  return daFt <= TROPO_FT ? Math.pow(1 - LAPSE * daFt / T0, EXP - 1) : sig11 * Math.exp(-(daFt - TROPO_FT) / SCALE_ISO);
};

// True altitude from indicated altitude, corrected for non-standard temperature (the altimeter assumes ISA lapse).
// Uses the column between the station and the aircraft, as the CX-3 and ICAO cold-temperature tables do.
export function trueAltitude(indicatedFt, altimeterInHg, oatC, stationElevFt = 0) {
  const pa = pressureAltitude(indicatedFt, altimeterInHg);
  const isaDev = oatC - isaTempC(pa);
  const tIsaK = isaTempC(pa) + 273.15;
  return indicatedFt + (indicatedFt - stationElevFt) * isaDev / tIsaK;
}

// ---------------------------------------------------------------- airspeeds
// Static OAT from a probe reading: a total (ram) temperature probe reads warmer by the recovery of v²/2cp.
export function staticFromTotal(tatC, mach, recovery = 1) { return (tatC + 273.15) / (1 + 0.2 * recovery * mach * mach) - 273.15; }

// Pitot pressure ratio pt/p: isentropic below Mach 1, Rayleigh (behind the normal shock at the probe) above it.
const pitotRatio = (m) => m <= 1 ? Math.pow(1 + 0.2 * m * m, 3.5) : 166.9216 * Math.pow(m, 7) / Math.pow(7 * m * m - 1, 2.5);
function machFromPitotRatio(r) {
  if (r <= Math.pow(1.2, 3.5)) return Math.sqrt(5 * (Math.pow(r, 2 / 7) - 1));
  let lo = 1, hi = 10;                                   // supersonic: solve by bisection
  for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (pitotRatio(mid) < r) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}
export function machFromCas(casKt, paFt) {
  const qc = P0 * (pitotRatio(casKt / A0) - 1);           // impact pressure, inHg
  return machFromPitotRatio(qc / pressureAtPA(paFt) + 1);
}
export function casFromMach(mach, paFt) {
  const qc = pressureAtPA(paFt) * (pitotRatio(mach) - 1);
  return A0 * machFromPitotRatio(qc / P0 + 1);
}
// Equivalent airspeed (the SR-71's KEAS): CAS without the compressibility correction.
export const easFromMach = (mach, paFt) => A0 * mach * Math.sqrt(pressureAtPA(paFt) / P0);
// tempIs: 'oat' (static air temperature) or 'tat' (a ram probe, recovery factor 1)
export function tasFromCas(casKt, paFt, tempC, tempIs = 'oat') {
  const mach = machFromCas(casKt, paFt);
  const oat = tempIs === 'tat' ? staticFromTotal(tempC, mach) : tempC;
  return { tas: mach * speedOfSoundKt(oat), mach, eas: easFromMach(mach, paFt), oatC: oat, da: densityAltitude(paFt, oat) };
}
export function casFromTas(tasKt, paFt, oatC) {
  const mach = tasKt / speedOfSoundKt(oatC);
  return { cas: casFromMach(mach, paFt), mach, eas: easFromMach(mach, paFt) };
}
// The slide rule's answer: TAS = CAS / sqrt(density ratio). Close below about 200 kt.
export const tasFromCasSimple = (casKt, paFt, oatC) => casKt / Math.sqrt((pressureAtPA(paFt) / P0) / ((oatC + 273.15) / T0));

// ---------------------------------------------------------------- wind triangle
// Course and wind direction are both true (or both magnetic). Wind direction is where it blows FROM.
export function windTriangle({ course, tas, windDir, windKt }) {
  const rel = (windDir - course) * D2R;
  const cross = windKt * Math.sin(rel);                 // + from the right
  const sinWca = cross / tas;
  if (Math.abs(sinWca) > 1) return { error: 'The wind is stronger than the airspeed across the course: no heading holds it.' };
  const wca = Math.asin(sinWca) * R2D;
  const gs = tas * Math.cos(wca * D2R) - windKt * Math.cos(rel);
  if (gs <= 0) return { error: 'The headwind is stronger than the airspeed: groundspeed would be zero or backward.' };
  return { wca, heading: norm360(course + wca), gs, headwind: windKt * Math.cos(rel), crosswind: cross };
}
// Wind from what is flown (heading, TAS) and what is made good (track, groundspeed).
export function findWind({ heading, tas, track, gs }) {
  const ax = tas * Math.sin(heading * D2R), ay = tas * Math.cos(heading * D2R);
  const gx = gs * Math.sin(track * D2R), gy = gs * Math.cos(track * D2R);
  const wx = gx - ax, wy = gy - ay;                      // wind vector, blowing TO
  const kt = Math.hypot(wx, wy);
  return { windDir: kt < 1e-9 ? 0 : norm360(Math.atan2(wx, wy) * R2D + 180), windKt: kt, wca: norm180(heading - track) };
}
// Heading and TAS needed... the other way round: what course and groundspeed result from a heading flown.
export function trackFromHeading({ heading, tas, windDir, windKt }) {
  const to = (windDir + 180) * D2R;
  const x = tas * Math.sin(heading * D2R) + windKt * Math.sin(to), y = tas * Math.cos(heading * D2R) + windKt * Math.cos(to);
  return { track: norm360(Math.atan2(x, y) * R2D), gs: Math.hypot(x, y), drift: norm180(Math.atan2(x, y) * R2D - heading) };
}

// Runway wind components. Runway is a heading in degrees or a runway number (1 to 36). Gust adds a gust row.
export function windComponents({ runway, windDir, windKt, gustKt }) {
  const rwyHdg = runway <= 36 && runway === Math.round(runway) ? runway * 10 : runway;
  const comp = (kt) => {
    const a = (windDir - rwyHdg) * D2R;
    return { head: kt * Math.cos(a), cross: kt * Math.sin(a) };      // head < 0 is a tailwind; cross > 0 from the right
  };
  return { rwyHdg, steady: comp(windKt), gust: gustKt ? comp(gustKt) : null, angle: norm180(windDir - rwyHdg) };
}

// ---------------------------------------------------------------- time, speed, distance, fuel
// Give any two of { gs (kt), distNm, timeMin }; returns all three.
export function tsd({ gs, distNm, timeMin }) {
  const has = (v) => v != null && isFinite(v);
  if (has(gs) && has(distNm) && !has(timeMin)) timeMin = distNm / gs * 60;
  else if (has(gs) && has(timeMin) && !has(distNm)) distNm = gs * timeMin / 60;
  else if (has(distNm) && has(timeMin) && !has(gs)) gs = distNm / (timeMin / 60);
  return { gs, distNm, timeMin };
}
// Give any two of { rate (per hour), used, timeMin }. Units of fuel are whatever the user uses.
export function fuel({ rate, used, timeMin }) {
  const r = tsd({ gs: rate, distNm: used, timeMin });
  return { rate: r.gs, used: r.distNm, timeMin: r.timeMin };
}
export function endurance({ onBoard, rate, reserveMin = 0, gs }) {
  const minutes = onBoard / rate * 60;
  const usable = Math.max(0, minutes - reserveMin);
  return { minutes, usable, rangeNm: gs ? gs * usable / 60 : null };
}

// ---------------------------------------------------------------- climb, descent, turns, off-course
export const FT_PER_NM = 6076.115;
export function descent({ fromFt, toFt, gs, angleDeg, gradientFtNm, fpm }) {
  const drop = fromFt - toFt;
  let ftPerNm = gradientFtNm ?? (angleDeg != null ? Math.tan(angleDeg * D2R) * FT_PER_NM : null);
  if (ftPerNm == null && fpm != null) ftPerNm = fpm / (gs / 60);
  if (ftPerNm == null) ftPerNm = Math.tan(3 * D2R) * FT_PER_NM;
  const rate = ftPerNm * gs / 60;
  return { ftPerNm, angleDeg: Math.atan(ftPerNm / FT_PER_NM) * R2D, fpm: rate, distNm: drop / ftPerNm, timeMin: drop / rate };
}
// Climb gradient, e.g. a departure procedure's ft/nm, to feet per minute and percent.
export const climbRate = (ftPerNm, gs) => ({ fpm: ftPerNm * gs / 60, pct: ftPerNm / FT_PER_NM * 100 });

export function turn({ tas, bankDeg, rateDegSec }) {
  const v = tas * 0.514444, g = 9.80665;
  if (rateDegSec != null) bankDeg = Math.atan(v * rateDegSec * D2R / g) * R2D;
  const w = g * Math.tan(bankDeg * D2R) / v;            // rad/s
  return { bankDeg, rateDegSec: w * R2D, radiusNm: v / w / 1852, min360: 2 * Math.PI / w / 60, loadG: 1 / Math.cos(bankDeg * D2R) };
}
// 1-in-60 rule, exact trigonometry: how far off course, and the heading change to reach the destination.
export function offCourse({ offNm, flownNm, remainingNm }) {
  const tke = Math.atan2(offNm, flownNm) * R2D;
  const closing = Math.atan2(offNm, remainingNm) * R2D;
  return { trackError: tke, closing, correction: tke + closing };
}

// ---------------------------------------------------------------- weight and balance
export function weightBalance(items) {
  let w = 0, m = 0;
  for (const it of items) { if (!isFinite(it.weight) || !isFinite(it.arm)) continue; w += it.weight; m += it.weight * it.arm; }
  return { weight: w, moment: m, cg: w ? m / w : null };
}

// ---------------------------------------------------------------- conversions
export const UNITS = {
  distance: { nm: 1852, sm: 1609.344, km: 1000, ft: 0.3048, m: 1 },
  speed: { kt: 0.514444, mph: 0.44704, 'km/h': 1 / 3.6, 'm/s': 1, 'ft/min': 0.00508 },
  weight: { lb: 0.45359237, kg: 1 },
  volume: { 'US gal': 3.785411784, L: 1, 'Imp gal': 4.54609, qt: 0.946352946 },
  pressure: { inHg: 33.8639, hPa: 1, mmHg: 1.333224, psi: 68.94757 },
};
export const convert = (kind, value, from, to) => value * UNITS[kind][from] / UNITS[kind][to];
export const cToF = (c) => c * 9 / 5 + 32, fToC = (f) => (f - 32) * 5 / 9;
// Typical fuel densities, lb per US gallon at 15 °C. They change with temperature; the POH or fuel slip wins.
export const FUELS = { '100LL avgas': 6.0, 'Jet A / Jet A-1': 6.7, 'JP-7 (SR-71)': 6.6, 'Mogas': 6.0, 'Oil': 7.5 };
