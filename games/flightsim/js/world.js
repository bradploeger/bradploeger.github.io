// The floating origin: everything in the scene is placed in metres around a projection center near the aircraft,
// which moves (and everything is re-placed) when the aircraft gets far from it.
import { makeProjection } from '../../../tools/airspace/core/geo.js';

export const W = { P: makeProjection(40, -100), listeners: [] };
export function setOrigin(lat, lon) { W.P = makeProjection(lat, lon); for (const f of W.listeners) f(); }
export function onOrigin(f) { W.listeners.push(f); }
export function toXZ(lat, lon) { const q = W.P.fwd(lat, lon); return [q.x * 1000, q.z * 1000]; }
export function toLL(x, z) { return W.P.inv(x / 1000, z / 1000); }
