// The aircraft packages: each names its flight model, exterior model, cockpit (interior, panel slots, controls) and
// the panel configurations a player can choose. Instruments come from the shared library (../instruments).
import SR22 from './sr22.js';
import C150 from './c150.js';
import CJ4 from './cj4.js';
import B38M from './b38m.js';
import B206 from './bell206.js';
import SR71 from './sr71.js';
import { sr22Model, c150Model, cj4Model, b38mModel, b206Model, sr71Model } from '../model.js';

export const AIRCRAFT = {
  SR22: {
    id: 'SR22', name: 'Cirrus SR22', sub: 'Piston single, side yoke', fdm: SR22, model: sr22Model,
    bands: [[60, 110, '#e8e8e8'], [70, 176, '#3ccf6e'], [176, 205, '#e8c83a'], [205, 400, '#e5675a']],
    cockpit: {
      eye: SR22.eye, viewPitch: 0.18, cabinHalfWidth: 0.62, roofY: 1.05, sillY: 0.2, glareDepth: 0.3, doorPostZ: 0.5,
      windshield: { baseZ: -1.38, topZ: -0.78 },
      panel: { center: [0, 0.25, -1.05], width: 1.15, height: 0.27, tilt: 0.14, color: 0x34373b,
        slots: [{ id: 'pfd', kind: 'screen', x: -0.27, y: 0, w: 0.26, h: 0.195 }, { id: 'mfd', kind: 'screen', x: 0.04, y: 0, w: 0.26, h: 0.195 }] },
      console: { pos: [0, 0.02, -0.65], w: 0.22, h: 0.24, d: 0.6 },
      cowl: { r: 0.42, len: 1.0, y: 0.0, z: -1.95 },
      controls: { stick: { pos: [-0.6, 0.22, -0.7], side: -1 }, throttle: { type: 'lever', pos: [0.0, 0.15, -0.62] }, pedals: { pos: [-0.27, -0.28, -1.15] } },
    },
    configs: [{ id: 'glass', name: 'Two-screen glass', slots: { pfd: 'glass.pfd', mfd: 'glass.mfd' } }],
  },
  C150: {
    id: 'C150', name: 'Cessna 150', sub: 'Trainer, control wheel', fdm: C150, model: c150Model,
    bands: [[42, 85, '#e8e8e8'], [48, 107, '#3ccf6e'], [107, 141, '#e8c83a'], [141, 400, '#e5675a']],
    cockpit: {
      eye: C150.eye, viewPitch: 0.22, cabinHalfWidth: 0.53, roofY: 0.98, sillY: 0.12, glareDepth: 0.22, doorPostZ: 0.45, highWing: true, frameColor: 0xe6e3da,
      windshield: { baseZ: -1.08, topZ: -0.62 },
      panel: { center: [0, 0.17, -0.82], width: 1.0, height: 0.32, tilt: 0.08, color: 0x4a4c50,
        slots: [
          { id: 'asi', kind: 'round', x: -0.35, y: 0.06, w: 0.095 }, { id: 'ai', kind: 'round', x: -0.24, y: 0.06, w: 0.095 }, { id: 'alt', kind: 'round', x: -0.13, y: 0.06, w: 0.095 },
          { id: 'tc', kind: 'round', x: -0.35, y: -0.05, w: 0.095 }, { id: 'hi', kind: 'round', x: -0.24, y: -0.05, w: 0.095 }, { id: 'vsi', kind: 'round', x: -0.13, y: -0.05, w: 0.095 },
          { id: 'cdi', kind: 'round', x: -0.005, y: 0.06, w: 0.095 }, { id: 'tach', kind: 'round', x: -0.005, y: -0.05, w: 0.095 },
        ],
        // the six-pack can be replaced by one screen (a glass retrofit)
        groups: { sixpack: { slots: ['asi', 'ai', 'alt', 'tc', 'hi', 'vsi'], screen: { x: -0.24, y: 0.005, w: 0.31, h: 0.225 } } } },
      cowl: { r: 0.45, len: 0.9, y: -0.05, z: -1.55 },
      controls: { wheel: { pos: [-0.24, 0.07, -0.64] }, throttle: { type: 'knob', pos: [0.08, 0.06, -0.8] }, pedals: { pos: [-0.24, -0.38, -0.95] } },
    },
    configs: [
      { id: 'six', name: 'Six-pack (round gauges)', slots: { asi: 'steam.asi', ai: 'steam.ai', alt: 'steam.alt', tc: 'steam.tc', hi: 'steam.hi', vsi: 'steam.vsi', cdi: 'steam.cdi', tach: 'steam.tach' } },
      { id: 'glass', name: 'Glass retrofit', replace: { sixpack: 'glass.pfd' }, slots: { cdi: 'steam.cdi', tach: 'steam.tach' } },
    ],
  },
};
// glass screens are 4:3; w is the width in metres
const scr = (id, x, w, y = 0) => ({ id, kind: 'screen', x, y, w, h: w * 0.75 });
AIRCRAFT.CJ4 = {
  id: 'CJ4', name: 'Citation CJ4', sub: 'Light jet, two engines', fdm: CJ4, model: cj4Model,
  bands: [[85, 200, '#e8e8e8'], [100, 305, '#3ccf6e'], [305, 600, '#e5675a']],
  cockpit: {
    eye: CJ4.eye, viewPitch: 0.13, cabinHalfWidth: 0.74, roofY: 0.98, sillY: 0.22, glareDepth: 0.32, doorPostZ: 0.55, centerPost: true, frameColor: 0x3a3d42, trimColor: 0x2c2f34,
    windshield: { baseZ: -6.55, topZ: -5.95 },
    panel: { center: [0, 0.12, -6.22], width: 1.46, height: 0.3, tilt: 0.1, color: 0x34373b,
      slots: [scr('pfd1', -0.42, 0.25), scr('mfd', 0, 0.25), scr('pfd2', 0.42, 0.25)] },
    console: { pos: [0, -0.2, -5.75], w: 0.3, h: 0.34, d: 0.7 },
    controls: { wheel: { pos: [-0.42, 0.02, -5.98] }, throttle: { type: 'lever', count: 2, spacing: 0.07, length: 0.12, pos: [0, -0.03, -5.72] }, pedals: { pos: [-0.42, -0.5, -6.4] },
      gearHandle: { pos: [-0.18, 0.04, -6.2] } },
  },
  configs: [{ id: 'glass3', name: 'Three-screen glass', slots: { pfd1: 'glass.pfd', mfd: 'glass.mfd', pfd2: 'glass.pfd' } }],
};
AIRCRAFT.B38M = {
  id: 'B38M', name: '737 MAX 8', sub: 'Airliner, two engines', fdm: B38M, model: b38mModel,
  bands: [[108, 250, '#e8e8e8'], [150, 340, '#3ccf6e'], [340, 600, '#e5675a']],
  cockpit: {
    eye: B38M.eye, viewPitch: 0.12, cabinHalfWidth: 1.3, roofY: 1.5, sillY: 0.5, glareDepth: 0.45, doorPostZ: 0.7, centerPost: true, postRadius: 0.05, frameColor: 0x7d8288, trimColor: 0x5b6066,
    windshield: { baseZ: -16.75, topZ: -16.05 },
    panel: { center: [0, 0.34, -16.48], width: 2.2, height: 0.34, tilt: 0.12, color: 0x6b7077,
      slots: [scr('pfd1', -0.72, 0.31), scr('nd1', -0.38, 0.31), scr('eicas', 0, 0.31), scr('nd2', 0.38, 0.31), scr('pfd2', 0.72, 0.31)] },
    console: { pos: [0, 0.0, -15.75], w: 0.5, h: 0.5, d: 1.1 },
    controls: { wheel: { pos: [-0.55, 0.28, -16.15] }, throttle: { type: 'lever', count: 2, spacing: 0.1, length: 0.18, pos: [0, 0.25, -15.85] }, pedals: { pos: [-0.55, -0.35, -16.7] },
      gearHandle: { pos: [0.2, 0.22, -16.48] } },
  },
  configs: [{ id: 'glass5', name: 'Five wide screens', slots: { pfd1: 'glass.pfd', nd1: 'glass.mfd', eicas: 'glass.eicas', nd2: 'glass.mfd', pfd2: 'glass.pfd' } }],
};
AIRCRAFT.B206 = {
  id: 'B206', name: 'Bell 206 JetRanger', sub: 'Turbine helicopter', fdm: B206, model: b206Model,
  bands: [[0, 110, '#3ccf6e'], [110, 130, '#e8c83a'], [130, 400, '#e5675a']],
  cockpit: {
    eye: B206.eye, viewPitch: 0.3, cabinHalfWidth: 0.72, roofY: 0.95, sillY: -0.15, glareDepth: 0.12, doorPostZ: 0.5, centerPost: true, postRadius: 0.025, frameColor: 0x2b2d30,
    windshield: { baseZ: -1.95, topZ: -1.1 },
    panel: { center: [0.06, -0.06, -1.62], width: 0.68, height: 0.27, tilt: 0.35, color: 0x3a3c40,
      slots: [
        { id: 'asi', kind: 'round', x: 0.13, y: 0.06, w: 0.082 }, { id: 'ai', kind: 'round', x: 0.23, y: 0.06, w: 0.082 }, { id: 'alt', kind: 'round', x: 0.33, y: 0.06, w: 0.082 },
        { id: 'tq', kind: 'round', x: 0.13, y: -0.045, w: 0.082 }, { id: 'hi', kind: 'round', x: 0.23, y: -0.045, w: 0.082 }, { id: 'vsi', kind: 'round', x: 0.33, y: -0.045, w: 0.082 },
        { id: 'nr', kind: 'round', x: 0.0, y: 0.06, w: 0.082 }, { id: 'cdi', kind: 'round', x: 0.0, y: -0.045, w: 0.082 },
      ],
      groups: { sixpack: { slots: ['asi', 'ai', 'alt', 'tq', 'hi', 'vsi'], screen: { x: 0.23, y: 0.006, w: 0.28, h: 0.21 } } } },
    controls: { cyclic: { pos: [0.35, -0.65, -1.2], length: 0.55 }, collective: { pos: [0.0, -0.4, -0.75], length: 0.5 }, pedals: { pos: [0.35, -0.6, -1.75] } },
  },
  configs: [
    { id: 'six', name: 'Round gauges', slots: { asi: 'steam.asi', ai: 'steam.ai', alt: 'steam.alt', tq: 'steam.tq', hi: 'steam.hi', vsi: 'steam.vsi', nr: 'steam.nr', cdi: 'steam.cdi' } },
    { id: 'glass', name: 'Glass retrofit', replace: { sixpack: 'glass.pfd' }, slots: { nr: 'steam.nr', cdi: 'steam.tq' } },
  ],
};
AIRCRAFT.SR71 = {
  id: 'SR71', name: 'SR-71', sub: 'Mach 3, 80,000 ft', fdm: SR71, model: sr71Model,
  bands: [[150, 450, '#3ccf6e'], [450, 900, '#e5675a']],
  cockpit: {
    eye: SR71.eye, viewPitch: 0.1, cabinHalfWidth: 0.48, roofY: 1.38, sillY: 0.62, glareDepth: 0.22, doorPostZ: 0.6, postRadius: 0.03, frameColor: 0x22252b, trimColor: 0x1d2025,
    windshield: { baseZ: -11.95, topZ: -11.2 },
    panel: { center: [0, 0.5, -11.6], width: 0.86, height: 0.32, tilt: 0.1, color: 0x26292e,
      slots: [
        { id: 'asi', kind: 'round', x: -0.2, y: 0.07, w: 0.09 }, { id: 'ai', kind: 'round', x: -0.095, y: 0.07, w: 0.09 }, { id: 'alt', kind: 'round', x: 0.01, y: 0.07, w: 0.09 },
        { id: 'mach', kind: 'round', x: -0.2, y: -0.035, w: 0.09 }, { id: 'hi', kind: 'round', x: -0.095, y: -0.035, w: 0.09 }, { id: 'vsi', kind: 'round', x: 0.01, y: -0.035, w: 0.09 },
        { id: 'cdi', kind: 'round', x: 0.14, y: 0.07, w: 0.09 }, { id: 'tc', kind: 'round', x: 0.14, y: -0.035, w: 0.09 },
      ],
      groups: { sixpack: { slots: ['asi', 'ai', 'alt', 'mach', 'hi', 'vsi'], screen: { x: -0.095, y: 0.018, w: 0.29, h: 0.217 } } } },
    cowl: { r: 0.62, len: 5.5, y: 0.22, z: -14.6, color: 0x1c1f26 },
    controls: { cyclic: { pos: [0, 0.05, -11.05], length: 0.42 }, throttle: { type: 'lever', count: 2, spacing: 0.06, length: 0.12, pos: [-0.36, 0.5, -10.95] }, pedals: { pos: [0, -0.1, -11.7] },
      gearHandle: { pos: [-0.3, 0.5, -11.55] } },
  },
  configs: [
    { id: 'six', name: 'Round gauges and Machmeter', slots: { asi: 'steam.asi', ai: 'steam.ai', alt: 'steam.alt', mach: 'steam.mach', hi: 'steam.hi', vsi: 'steam.vsi', cdi: 'steam.cdi', tc: 'steam.tc' } },
    { id: 'glass', name: 'Glass retrofit', replace: { sixpack: 'glass.pfd' }, slots: { cdi: 'steam.mach', tc: 'steam.cdi' } },
  ],
};
export const AIRCRAFT_LIST = ['C150', 'SR22', 'CJ4', 'B38M', 'B206', 'SR71'];
