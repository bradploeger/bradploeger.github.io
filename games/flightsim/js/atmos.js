// International Standard Atmosphere, shifted by the field's temperature and altimeter setting.
const g0 = 9.80665, Rgas = 287.053, gamma = 1.4;
const LAYERS = [[0, 288.15, -0.0065, 101325], [11000, 216.65, 0, 22632.1], [20000, 216.65, 0.001, 5474.89], [32000, 228.65, 0.0028, 868.019], [47000, 270.65, 0, 110.906]];
function isa(h) {
  let L = LAYERS[0]; for (const l of LAYERS) if (h >= l[0]) L = l;
  const [hb, Tb, lapse, pb] = L, dh = h - hb, T = Tb + lapse * dh;
  const p = lapse === 0 ? pb * Math.exp(-g0 * dh / (Rgas * Tb)) : pb * (T / Tb) ** (-g0 / (lapse * Rgas));
  return { T, p };
}
export const RHO0 = 1.225;
// Weather: { qnhHpa, tempC at fieldM } -> conditions at altitude h (m MSL).
export function atmosphere(h, wx = {}) {
  const s = isa(Math.max(-500, h));
  const dT = wx.tempC != null && wx.fieldM != null ? (wx.tempC + 273.15) - isa(wx.fieldM).T : 0;
  const Ta = wx.tAt ? wx.tAt(h) : null, T = Ta != null && Number.isFinite(Ta) ? Ta : s.T + dT, p = s.p * ((wx.qnhHpa || 1013.25) / 1013.25);
  return { T, p, rho: p / (Rgas * T), a: Math.sqrt(gamma * Rgas * T) };
}
