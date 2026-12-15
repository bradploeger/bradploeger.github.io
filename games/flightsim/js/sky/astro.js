// Sun and Moon positions for a time and place (low-precision Meeus / NOAA formulas: a few arc-minutes for the
// Sun, under a degree for the Moon, plenty for lighting and for what you see out the window).
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const jd = (t) => t / 86400000 + 2440587.5;
const norm = (a) => ((a % 360) + 360) % 360;

// right ascension / declination (deg) -> elevation and azimuth (deg, azimuth from true north, clockwise)
function horizontal(ra, dec, t, lat, lon) {
  const d = jd(t) - 2451545.0;
  const gmst = norm(280.46061837 + 360.98564736629 * d);
  const H = (gmst + lon - ra) * D2R, φ = lat * D2R, δ = dec * D2R;
  const el = Math.asin(Math.sin(φ) * Math.sin(δ) + Math.cos(φ) * Math.cos(δ) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(δ) * Math.cos(φ) - Math.sin(φ) * Math.cos(H));
  return { el: el * R2D, az: norm(az * R2D) };
}
function eclToEq(lam, beta, eps) {
  const l = lam * D2R, b = beta * D2R, e = eps * D2R;
  const ra = Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l)) * R2D;
  const dec = Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l)) * R2D;
  return { ra: norm(ra), dec };
}
function sunEcl(t) {
  const n = jd(t) - 2451545.0, L = norm(280.46 + 0.9856474 * n), g = norm(357.528 + 0.9856003 * n) * D2R;
  return { lam: L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g), eps: 23.439 - 0.0000004 * n };
}
export function sunPosition(t, lat, lon) {
  const s = sunEcl(t), q = eclToEq(s.lam, 0, s.eps);
  return horizontal(q.ra, q.dec, t, lat, lon);
}
// Moon: position, and the lit fraction and which way the bright limb faces (phase angle)
export function moonPosition(t, lat, lon) {
  const d = jd(t) - 2451545.0;
  const L = norm(218.316 + 13.176396 * d), M = norm(134.963 + 13.064993 * d) * D2R, F = norm(93.272 + 13.22935 * d) * D2R;
  const lam = L + 6.289 * Math.sin(M), beta = 5.128 * Math.sin(F);
  const s = sunEcl(t), q = eclToEq(lam, beta, s.eps), h = horizontal(q.ra, q.dec, t, lat, lon);
  const elong = Math.acos(Math.cos((lam - s.lam) * D2R) * Math.cos(beta * D2R));   // Sun–Moon angle
  return { ...h, illum: (1 - Math.cos(elong)) / 2, waxing: norm(lam - s.lam) < 180 };
}
// 0 at night, 1 in full day, a smooth twilight between (sun elevation in degrees)
export function daylight(sunEl) { return Math.max(0, Math.min(1, (sunEl + 6) / 14)) ** 1.5; }
