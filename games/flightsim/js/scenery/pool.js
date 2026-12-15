// Two scenery workers, requests spread between them, and a helper to place tile-local geometry in the scene.
import * as THREE from 'three';
import { toXZ } from '../world.js';

const workers = [], waiting = new Map(); let seq = 0, rr = 0;
function worker() {
  if (!workers.length) for (let i = 0; i < 2; i++) {
    const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }) => { const p = waiting.get(data.id); if (!p) return; waiting.delete(data.id); data.ok ? p.res(data) : p.rej(new Error(data.err)); };
    w.onerror = (e) => console.warn('scenery worker', e.message || e);
    workers.push(w);
  }
  return workers[rr++ % workers.length];
}
// kind: 'buildings' | 'airfield'
export function tileJob(kind, z, x, y) {
  const id = ++seq;
  return new Promise((res, rej) => { waiting.set(id, { res, rej }); worker().postMessage({ id, kind, z, x, y }); });
}

// Local metres around (lat0, lon0) (x east, y up, z north, as extrude.js writes them) -> scene matrix, from the
// current projection (so it stays right after the floating origin moves).
const KX = 111320, KY = 110574;
export function localMatrix(lat0, lon0, m = new THREE.Matrix4()) {
  const kx = KX * Math.cos(lat0 * Math.PI / 180), [cx, cz] = toXZ(lat0, lon0);
  const [ex, ez] = toXZ(lat0, lon0 + 100 / kx), [nx, nz] = toXZ(lat0 + 100 / KY, lon0);
  return m.set((ex - cx) / 100, 0, (nx - cx) / 100, cx, 0, 1, 0, 0, (ez - cz) / 100, 0, (nz - cz) / 100, cz, 0, 0, 0, 1);
}
// slippy-map tile helpers
export const lonToTile = (lon, z) => (lon + 180) / 360 * 2 ** z;
export const latToTile = (lat, z) => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z; };
export const tileToLon = (x, z) => x / 2 ** z * 360 - 180;
export const tileToLat = (y, z) => { const n = Math.PI - 2 * Math.PI * y / 2 ** z; return Math.atan(Math.sinh(n)) * 180 / Math.PI; };
