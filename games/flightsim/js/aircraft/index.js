// The aircraft packages: each names its flight model, exterior model, cockpit (interior, panel slots, controls) and
// the panel configurations a player can choose. Instruments come from the shared library (../instruments).
import SR22 from './sr22.js';
import C150 from './c150.js';
import { sr22Model, c150Model } from '../model.js';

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
export const AIRCRAFT_LIST = ['C150', 'SR22'];
