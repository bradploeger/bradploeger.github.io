// The instrument library. An instrument is { id, name, fits: [slot kinds], aspect?, draw(g, w, h, state, ctx) } for
// screens, or draw(g, size, state, ctx) for round gauges. It only reads the state (and, for maps, the world data in
// ctx); it never writes anything. Packs register more instruments here.
import { STEAM } from './steam.js';
import { GLASS } from './glass.js';
import { SR71 } from './sr71.js';
import { B206 } from './b206.js';
import { B38M_INSTRUMENTS } from '../cockpit/b38m.js';
import { CJ4_INSTRUMENTS } from '../cockpit/cj4.js';
import { SR22_INSTRUMENTS } from '../cockpit/sr22.js';

export const INSTRUMENTS = new Map();
export function register(list) { for (const i of list) INSTRUMENTS.set(i.id, i); }
register(STEAM); register(GLASS); register(SR71); register(B206); register(B38M_INSTRUMENTS); register(CJ4_INSTRUMENTS); register(SR22_INSTRUMENTS);
export const instrument = (id) => INSTRUMENTS.get(id);
