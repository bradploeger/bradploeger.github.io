// The instrument library. An instrument is { id, name, fits: [slot kinds], aspect?, draw(g, w, h, state, ctx) } for
// screens, or draw(g, size, state, ctx) for round gauges. It only reads the state (and, for maps, the world data in
// ctx); it never writes anything. Packs register more instruments here.
import { STEAM } from './steam.js';
import { GLASS } from './glass.js';

export const INSTRUMENTS = new Map();
export function register(list) { for (const i of list) INSTRUMENTS.set(i.id, i); }
register(STEAM); register(GLASS);
export const instrument = (id) => INSTRUMENTS.get(id);
