// The aircraft packages: each names its flight model, exterior model, cockpit (interior, panel slots, controls) and
// the panel configurations a player can choose. Instruments come from the shared library (../instruments).
import SR22 from './sr22.js';
import C150 from './c150.js';
import CJ4 from './cj4.js';
import B38M from './b38m.js';
import B206 from './bell206.js';
import SR71 from './sr71.js';
import { b38mInterior, B38M_PANEL, B38M_GLARE, B38M_CDU, B38M_SLOTS } from '../cockpit/b38m.js';
import { b206Interior, B206_PANEL, B206_SLOTS, B206_GLASS, B206_TABLET } from '../cockpit/b206.js';
import { cj4Interior, CJ4_PANEL, CJ4_GLARE, CJ4_SLOTS } from '../cockpit/cj4.js';
import { sr71Interior, SR71_PANEL, SR71_SLOTS } from '../cockpit/sr71.js';
import { sr22Model, c150Model, cj4Model, b38mModel, b206Model, sr71Model } from '../model.js';

export const AIRCRAFT = {
  SR22: {
    id: 'SR22', name: 'Cirrus SR22', sub: 'Piston single, side yoke', fdm: SR22, model: sr22Model,
    bands: [[60, 110, '#e8e8e8'], [70, 176, '#3ccf6e'], [176, 205, '#e8c83a'], [205, 400, '#e5675a']],
    cockpit: {
    compass: { pos: [0, 0.98, -0.8] },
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
    compass: { pos: [0, 0.9, -0.66] },
      eye: C150.eye, viewPitch: 0.22, cabinHalfWidth: 0.53, roofY: 0.98, sillY: 0.12, glareDepth: 0.22, doorPostZ: 0.45, highWing: true, frameColor: 0xe6e3da,
      windshield: { baseZ: -1.08, topZ: -0.62 },
      panel: { center: [0, 0.17, -0.82], width: 1.0, height: 0.32, tilt: 0.08, color: 0x4a4c50,
        slots: [
          { id: 'asi', kind: 'round', x: -0.35, y: 0.06, w: 0.095 }, { id: 'ai', kind: 'round', x: -0.24, y: 0.06, w: 0.095 }, { id: 'alt', kind: 'round', x: -0.13, y: 0.06, w: 0.095 },
          { id: 'tc', kind: 'round', x: -0.35, y: -0.05, w: 0.095 }, { id: 'hi', kind: 'round', x: -0.24, y: -0.05, w: 0.095 }, { id: 'vsi', kind: 'round', x: -0.13, y: -0.05, w: 0.095 },
          { id: 'cdi', kind: 'round', x: -0.005, y: 0.06, w: 0.095 }, { id: 'tach', kind: 'round', x: -0.005, y: -0.05, w: 0.095 },
          { id: 'clock', kind: 'round', x: 0.1, y: 0.075, w: 0.065 }, { id: 'fuel', kind: 'round', x: 0.19, y: 0.07, w: 0.075 },
          { id: 'oil', kind: 'round', x: 0.19, y: -0.04, w: 0.075 }, { id: 'amps', kind: 'round', x: 0.28, y: -0.04, w: 0.06 },
        ],
        // the six-pack can be replaced by one screen (a glass retrofit)
        groups: { sixpack: { slots: ['asi', 'ai', 'alt', 'tc', 'hi', 'vsi'], screen: { x: -0.24, y: 0.005, w: 0.31, h: 0.225 } } } },
      cowl: { r: 0.45, len: 0.9, y: -0.05, z: -1.55 },
      controls: { wheel: { pos: [-0.24, 0.07, -0.64] }, throttle: { type: 'knob', pos: [0.08, 0.06, -0.8] }, pedals: { pos: [-0.24, -0.38, -0.95] } },
    },
    configs: [
      { id: 'six', name: 'Six-pack (round gauges)', slots: { asi: 'steam.asi', ai: 'steam.ai', alt: 'steam.alt', tc: 'steam.tc', hi: 'steam.hi', vsi: 'steam.vsi', cdi: 'steam.cdi', tach: 'steam.tach', clock: 'steam.clock', fuel: 'steam.fuel', oil: 'steam.oil', amps: 'steam.amps' } },
      { id: 'glass', name: 'Glass retrofit', replace: { sixpack: 'glass.pfd' }, slots: { cdi: 'steam.cdi', tach: 'steam.tach', clock: 'steam.clock', fuel: 'steam.fuel', oil: 'steam.oil', amps: 'steam.amps' } },
    ],
  },
};
// glass screens are 4:3; w is the width in metres
const scr = (id, x, w, y = 0) => ({ id, kind: 'screen', x, y, w, h: w * 0.75 });
AIRCRAFT.CJ4 = {
  id: 'CJ4', name: 'Citation CJ4', sub: 'Light jet, two engines', fdm: CJ4, model: cj4Model,
  bands: [[85, 200, '#e8e8e8'], [100, 305, '#3ccf6e'], [305, 600, '#e5675a']],
  cockpit: {
    compass: { pos: [0, 0.85, -6.04] },
    eye: CJ4.eye, viewPitch: 0.13, cabin: false, interior: cj4Interior, trimColor: 0x55595f,
    panel: CJ4_PANEL, extraPanels: [CJ4_GLARE],
    controls: { wheel: [{ style: 'ramshorn', pos: [-0.42, 0.05, -5.95], floorY: -0.5 }, { style: 'ramshorn', pos: [0.42, 0.05, -5.95], floorY: -0.5, hand: false }],
      throttle: { type: 'lever', count: 2, spacing: 0.065, length: 0.12, pos: [0, -0.1, -5.76], grip: 0xe8e6e0 },
      pedals: [{ pos: [-0.42, -0.45, -6.35] }, { pos: [0.42, -0.45, -6.35] }], gearHandle: { pos: [-0.6, -0.08, -6.16] } },
  },
  configs: [{ id: 'glass3', name: 'Three-screen glass (Pro Line style)', slots: CJ4_SLOTS }],
};
AIRCRAFT.B38M = {
  id: 'B38M', name: '737 MAX 8', sub: 'Airliner, two engines', fdm: B38M, model: b38mModel,
  bands: [[108, 250, '#e8e8e8'], [150, 340, '#3ccf6e'], [340, 600, '#e5675a']],
  cockpit: {
    compass: { pos: [0, 1.06, -16.2] },
    eye: B38M.eye, viewPitch: 0.14, cabin: false, interior: b38mInterior, trimColor: 0x5b6066,
    panel: B38M_PANEL, extraPanels: [B38M_GLARE, B38M_CDU(-0.12), B38M_CDU(0.12)],
    controls: { wheel: [{ pos: [-0.55, 0.28, -16.15] }, { pos: [0.55, 0.28, -16.15], hand: false }], throttle: { type: 'lever', count: 2, spacing: 0.07, length: 0.2, pos: [0, 0.15, -15.85] },
      pedals: [{ pos: [-0.55, -0.35, -16.6] }, { pos: [0.55, -0.35, -16.6] }], gearHandle: { pos: [0.07, 0.24, -16.42] } },
  },
  configs: [{ id: 'glass5', name: 'Four large displays (MAX)', slots: B38M_SLOTS }],
};
AIRCRAFT.B206 = {
  id: 'B206', name: 'Bell 206 JetRanger', sub: 'Turbine helicopter', fdm: B206, model: b206Model,
  bands: [[0, 110, '#3ccf6e'], [110, 130, '#e8c83a'], [130, 400, '#e5675a']],
  cockpit: {
    compass: { pos: [0, 0.72, -1.32] },
    eye: B206.eye, viewPitch: 0.3, cabin: false, interior: b206Interior, trimColor: 0x2a2c30,
    panel: B206_PANEL, extraPanels: [B206_TABLET],
    // pilot in the right seat: cyclic between the knees, collective at the left hand; dual controls on the left
    controls: { cyclic: [{ pos: [0.35, -0.68, -1.22], length: 0.52, curve: true }, { pos: [-0.36, -0.68, -1.22], length: 0.52, curve: true, hand: false }],
      collective: [{ pos: [0.08, -0.42, -0.62], length: 0.52 }, { pos: [-0.64, -0.42, -0.62], length: 0.52, hand: false }],
      pedals: [{ pos: [0.35, -0.6, -1.65] }, { pos: [-0.36, -0.6, -1.65] }] },
  },
  configs: [
    { id: 'six', name: 'Round gauges', slots: { ...B206_SLOTS, efb: 'glass.mfd' } },
    { id: 'glass', name: 'Glass retrofit', replace: { sixpack: 'glass.pfd' }, slots: { ...B206_GLASS, efb: 'glass.mfd' } },
  ],
};
AIRCRAFT.SR71 = {
  id: 'SR71', name: 'SR-71', sub: 'Mach 3, 80,000 ft', fdm: SR71, model: sr71Model,
  bands: [[150, 450, '#3ccf6e'], [450, 900, '#e5675a']],
  cockpit: {
    compass: { pos: [0, 1.0, -11.54] },
    eye: SR71.eye, viewPitch: 0.24, cabin: false, interior: sr71Interior, trimColor: 0x1d2025,
    panel: SR71_PANEL,
    cowl: { r: 0.62, len: 5.5, y: 0.22, z: -14.6, color: 0x1c1f26 },
    controls: { cyclic: { pos: [0, 0.05, -11.24], length: 0.4 }, throttle: { type: 'lever', count: 2, spacing: 0.04, length: 0.12, pos: [-0.36, 0.47, -11.0] }, pedals: { pos: [0, -0.1, -11.7] },
      gearHandle: { pos: [-0.272, 0.41, -11.445] } },
  },
  configs: [
    { id: 'six', name: 'Original 1960s panel', slots: SR71_SLOTS },
    { id: 'glass', name: 'Glass retrofit', replace: { sixpack: 'glass.pfd' }, slots: SR71_SLOTS },
  ],
};
export const AIRCRAFT_LIST = ['C150', 'SR22', 'CJ4', 'B38M', 'B206', 'SR71'];
