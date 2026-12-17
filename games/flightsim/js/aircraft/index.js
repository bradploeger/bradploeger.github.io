// The aircraft packages: each names its flight model, exterior model, cockpit (interior, panel slots, controls) and
// the panel configurations a player can choose. Instruments come from the shared library (../instruments).
import C150 from './c150.js';
import B206 from './bell206.js';
import { b206Interior, B206_PANEL, B206_SLOTS, B206_GLASS, B206_TABLET } from '../cockpit/b206.js';
import { c150Model, b206Model } from '../model.js';

export const AIRCRAFT = {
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
// The web sim keeps the free starter and the helicopter; the full fleet lives in the desktop app.
export const AIRCRAFT_LIST = ['C150', 'B206'];
