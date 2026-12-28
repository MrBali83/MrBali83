import { townPlan, lonePlan } from './town.js';
import { townK } from './terrain.js';
// Fuel. Every town has one station, and some stand alone at the straight desert road; a car that stands under its roof fills up by itself. An empty car rolls out, and the tow truck brings a can.
// litres: size of the tank. range: km on the odometer with a full tank in normal driving
export const TANK = { nomad: [32, 170], astra: [52, 260], zafira: [58, 250], leon: [50, 190], bmw: [63, 200], mazda: [60, 170], scorpion: [40, 140], sprinter: [93, 260], atlas: [95, 200], hauler: [300, 300], hxcrane: [400, 400], hxcargo: [400, 400] };
export const LOW = .15, CAN = .3, NEAR = 7.5; // share that counts as low, what the truck brings, how close to the station counts
const spots = new Map();
export function station(k) { // where the pumps of town k are
  if (!spots.has(k)) { const e = townPlan(k).L.find(q => q.t === 'fuel'), c = Math.cos(e.ry), s = Math.sin(e.ry); spots.set(k, { x: e.x + 3.4 * s, z: e.z + 3.4 * c, ca: c, sa: -s, k }); if (spots.size > 40) spots.delete(spots.keys().next().value); } return spots.get(k);
}
function desert(k) { const p = lonePlan(k); return p && { x: p.X, z: p.z - 3.4, ca: -1, sa: 0, k, lone: true }; }
export function nearest(x, z) { let b = null, d = 1e9; const K = townK(x); for (const s of [station(K - 1), station(K), station(K + 1), desert(K - 2), desert(K - 1), desert(K), desert(K + 1)]) { if (!s) continue; const q = Math.hypot(s.x - x, s.z - z); if (q < d) { d = q; b = s; } } return { ...b, d }; }
// share of the tank used for `km` on the odometer at throttle `thr` 0..1; a standing engine uses a little too
export const burn = (id, km, thr, dt, hurt = 0) => (km / TANK[id][1] * (.55 + .75 * thr) + dt / 5400) * (1 + .4 * hurt);
