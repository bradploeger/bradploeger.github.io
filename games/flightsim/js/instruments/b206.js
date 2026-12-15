// Bell 206 JetRanger engine and system gauges (Allison 250 turboshaft) and the GPS navigator in the pod's center.
// Original drawings; markings follow the 206B's published limits (TOT 810 °C, gas producer 105%).
import { small, rect } from './sr71.js';
import { txt, FONT } from './steam.js';
import { drawMap } from '../map.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const e0 = (s) => s.engines[0] || { tqPct: 0, tot: 15, ng: 0, n: 0 };
const lit = (s) => (e0(s).ng || 0) > 20;

const GAUGES = [
  small({ id: 'b206.tot', name: 'Turbine outlet temperature', lab: 'TOT', sub: '°C X100', max: 10, step: 1, every: 2, green: [3, 7.38], red: 8.1, value: (s) => (e0(s).tot || 15) / 100 }),
  small({ id: 'b206.ng', name: 'Gas producer (N1)', lab: 'GAS PROD', sub: '% RPM', max: 110, step: 10, every: 2, green: [62, 105], red: 105, value: (s) => e0(s).ng || 0 }),
  small({ id: 'b206.fuel', name: 'Fuel quantity', lab: 'FUEL', sub: 'LBS X100', max: 7, step: 1, every: 1, red: 0.6, value: (s) => (s.systems.fuel ? s.systems.fuel.lb : 0) / 100 }),
  small({ id: 'b206.fuelp', name: 'Fuel pressure', lab: 'FUEL', sub: 'PSI', max: 30, step: 5, every: 2, green: [8, 25], red: 25, value: (s) => (lit(s) ? 15 + (e0(s).tqPct || 0) * 0.03 : 4) }),
  small({ id: 'b206.oilp', name: 'Engine oil pressure', lab: 'ENG OIL', sub: 'PSI', max: 150, step: 25, every: 2, green: [115, 130], red: 130, value: (s) => (lit(s) ? 90 + (e0(s).ng || 0) * 0.3 : 0) }),
  small({ id: 'b206.oilt', name: 'Engine oil temperature', lab: 'ENG OIL', sub: '°C', max: 150, step: 25, every: 2, green: [0, 107], red: 107, value: (s) => (lit(s) ? 55 + (e0(s).tqPct || 0) * 0.25 : 20) }),
  small({ id: 'b206.xmsnp', name: 'Transmission oil pressure', lab: 'XMSN OIL', sub: 'PSI', max: 100, step: 20, every: 1, green: [30, 50], red: 70, value: (s) => (lit(s) ? 42 : 0) }),
  small({ id: 'b206.xmsnt', name: 'Transmission oil temperature', lab: 'XMSN OIL', sub: '°C', max: 150, step: 25, every: 2, green: [15, 110], red: 110, value: (s) => (lit(s) ? 60 + (e0(s).tqPct || 0) * 0.2 : 20) }),
  small({ id: 'b206.amps', name: 'Ammeter', lab: 'AMPS', sub: 'DC', max: 150, step: 50, every: 1, green: [0, 150], value: (s) => (lit(s) ? 28 : 0) }),
  small({ id: 'b206.oat', name: 'Outside air temperature', lab: 'OAT', sub: '°C', min: -50, max: 50, step: 25, every: 1, value: (s) => s.air.oatC }),
];

// the panel-mount GPS navigator: a moving map over the active leg's data
const gps = { id: 'b206.gps', name: 'GPS navigator', fits: ['screen'], draw(g, w, h, s, ctx) {
  const H = rect(g, w, h, 100);
  g.fillStyle = '#0b1118'; g.fillRect(6, 8, 88, H - 30);
  if (ctx && ctx.ac) { const S = 88; g.save(); g.translate(6, 8); g.scale(S / 400, S / 400); drawMap(g, 400, ctx.mapRange || 10, { ac: ctx.ac, airspace: ctx.airspace, airports: ctx.airports, radios: ctx.radios, traffic: ctx.traffic, hdgTrue: s.att.hdgTrue }, { frame: false, footer: null }); g.restore(); }
  const n = s.nav || {}, y = 8 + 92;
  const f = (lab, v, x, yy) => { txt(g, lab, x, yy, 6, '#8fd3ff', 'left'); txt(g, v, x, yy + 9, 9, '#f2f2ee', 'left'); };
  f('GS', Math.round(s.air.gsKt) + 'KT', 8, y); f('TRK', String(Math.round(s.air.trkMag)).padStart(3, '0') + '°', 52, y);
  f('DTK', n.crs != null ? String(Math.round(n.crs)).padStart(3, '0') + '°' : '---', 8, y + 22); f('DIS', n.distNm != null ? n.distNm.toFixed(1) + 'NM' : '---', 52, y + 22);
  // knobs and keys along the bottom of the bezel
  g.fillStyle = '#2a2c30'; g.fillRect(4, H - 18, 92, 14);
  for (let i = 0; i < 6; i++) { g.fillStyle = '#4a4d52'; g.fillRect(8 + i * 14, H - 15, 11, 8); }
  g.fillStyle = '#111'; g.beginPath(); g.arc(90, H - 11, 6, 0, 7); g.fill();
} };

export const B206 = [...GAUGES, gps];
