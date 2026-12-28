import { height, raw, inland, paved, inTown, PAD, padAt } from './terrain.js';
import { GAP } from './engine/drivein.js';
// Where the workshop stands in the desert: a flat place in front of the parked car, and the way the car rolls there. No picture is made in here.
export const HX = 11, HZ = 9.6; // half the size of the house
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), lerp = (a, b, t) => a + (b - a) * t;
const toHouse = (S, x, z) => { const dx = x - S.x, dz = z - S.z, c = Math.cos(S.a), s = Math.sin(S.a); return [dx * c + dz * s, -dx * s + dz * c]; };
export const toWorld = (S, x, z) => { const c = Math.cos(S.a), s = Math.sin(S.a); return [S.x + x * c - z * s, S.z + x * s + z * c]; };
export const inHouse = (S, x, z, m = 0) => { const [u, v] = toHouse(S, x, z); return Math.abs(u) < HX + m && Math.abs(v) < HZ + m; };
// The way from where the car stands to the gate, in the house's own space (the gate is at x = -HX, the car ends at 0, 0). It ends in a straight line.
export function way(S, car, half) {
  const [x0, z0] = toHouse(S, car.x, car.z), a0 = wrap(car.a - S.a), x1 = -(HX + half + GAP + 4.5), D = Math.hypot(x1 - x0, z0); if (x1 - x0 < 5 || Math.abs(a0) > 2.4) return null;
  const m = D * 1.05, P = []; let len = 0; for (let i = 0; i <= 80; i++) { const t = i / 80, t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = 1 - h0, h3 = t3 - t2, x = h0 * x0 + h1 * m * Math.cos(a0) + h2 * x1 + h3 * m, z = h0 * z0 + h1 * m * Math.sin(a0); if (i) len += Math.hypot(x - P[i - 1].x, z - P[i - 1].z); P.push({ x, z, s: len, a: a0 }); }
  for (let i = 1; i < 80; i++) P[i].a = Math.atan2(P[i + 1].z - P[i - 1].z, P[i + 1].x - P[i - 1].x); P[80].a = 0; if (P.some(p => p.x > -HX - half - 1)) return null; // it must not swing through the wall
  const run = len + 4.5, base = HX + half + GAP, o = { x: 0, z: 0, a: 0, k: 0, s: 0 };
  return { run, at(x) { const s = o.s = x + run + base; if (s >= len) { o.x = x; o.z = o.a = o.k = 0; return o; } let i = 1; while (i < 80 && P[i].s < s) i++; const p = P[i - 1], q = P[i], t = Math.max(0, (s - p.s) / (q.s - p.s || 1)); o.x = lerp(p.x, q.x, t); o.z = lerp(p.z, q.z, t); o.a = p.a + wrap(q.a - p.a) * t; o.k = wrap(q.a - p.a) / (q.s - p.s || 1); return o; } };
}
// seen(x, z): does the camera see this place now? The house then rather goes somewhere else, so that it never pops up in the picture
export function findSite(car, half, seen, eye) {
  let best = null; const y0 = raw(car.x, car.z);
  for (const da of [0, .3, -.3, .6, -.6, .9, -.9, 1.25, -1.25, 1.6, -1.6]) for (const D of half > 3.5 ? [38, 45] : [33, 40]) {
    const b = car.a + da, S = { x: car.x + Math.cos(b) * D, z: car.z + Math.sin(b) * D, a: b + da * .5 }, w = way(S, car, half); if (!w) continue;
    let cost = Math.abs(da) * 5 + (D > 39 ? 3 : 0), sum = 0, n = 0; const H = []; for (let x = -HX - 9; x <= HX + 4; x += 5) for (let z = -HZ - 3; z <= HZ + 3; z += 5.05) { const [X, Z] = toWorld(S, x, z), d = inland(X, Z), h = raw(X, Z); if (d < 8) cost += 400 + (8 - d) * 20; if (paved(X, Z)) cost += 60; if (inTown(X, Z, 4)) cost += 12; H.push(h); sum += h; n++; }
    for (let i = 0; i < 6; i++) { const p = w.at(-w.run * (1 - i / 6) - HX - half - GAP), [X, Z] = toWorld(S, p.x, p.z); if (inland(X, Z) < 3) cost += 300; }
    S.y = Math.max(y0 - 1.6, Math.min(y0 + 1.6, lerp(sum / n, y0, .4))); for (const h of H) cost += Math.abs(h - S.y) * .5; if (seen && seen(S.x, S.z)) cost += 90; if (eye && inHouse(S, eye.x, eye.z, 2)) cost += 200; if (!best || cost < best.cost) best = Object.assign(S, { cost });
  }
  return best;
}
export const setPad = S => { PAD.on = !!S; if (S) Object.assign(PAD, { x: S.x, z: S.z, y: S.y, c: Math.cos(S.a), s: Math.sin(S.a), x0: -HX - 6, x1: HX + 1.5, hz: HZ + 1.5 }); };
// the walls a car bumps into, for everything that asks the world. A house in the desert is one shut box; the one at the airfield can be driven into: walls with a gate between them, and the cars and tools that stand inside
export const wallsOf = S => { const b = (u, v, hx, hz, h = 7, t = 0) => { const [x, z] = toWorld(S, u, v), a = S.a + t; return { x, z, hx, hz, pr: Math.min(.5, Math.min(hx, hz) * .9), ca: Math.cos(a), sa: Math.sin(a), r: Math.hypot(hx, hz) + .1, h }; }; if (S.port === undefined) return [{ ...b(0, 0, HX + .35, HZ + .45), pr: .3 }];
  const w = (HZ + .4 - GATE) / 2; return [...[-1, 1].flatMap(k => [b(-HX - .1, k * (GATE + w), .35, w), b(0, k * (HZ - .1), HX, .5)]), b(HX - .1, 0, .5, HZ), b(-HX + 2.9, -HZ + 2.6, 2.3, 1.1, 4, .5), b(-HX + 3.2, HZ - 1.9, 2.3, 1, 2, -.25), b(HX - 3, -HZ + 2.3, 2.3, 1, 2, -.35)]; }, GATE = 3.2;
export { height, padAt };
