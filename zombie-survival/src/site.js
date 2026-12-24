import { GAP } from 'driverbro/engine/drivein.js';
import { height, inland, street } from './land.js';
// Where the workshop stands on an island: a free, flat place near the parked car, and the way the car rolls there. No picture is made in here.
// Everything with u and v is in the hangar's own space: the gate is at u = -HX, the car ends at 0, 0 and faces +u.
export const HX = 10.5, Z0 = -9.5, Z1 = 14, APRON = 5.2, RAMP = 6; // the hangar, the concrete in front of its gate and the ramp down to the ground
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), lerp = (a, b, t) => a + (b - a) * t;
export const toHouse = (S, x, z) => { const dx = x - S.x, dz = z - S.z, c = Math.cos(S.a), s = Math.sin(S.a); return [dx * c + dz * s, -dx * s + dz * c]; };
export const toWorld = (S, u, v) => { const c = Math.cos(S.a), s = Math.sin(S.a); return [S.x + u * c - v * s, S.z + u * s + v * c]; };
// The way from where the car stands to the gate. It ends in a straight line
export function way(S, car, half) { let best = null; for (const f of [1.05, .75, 1.4, 1.8]) { const w = line(S, car, half, f); if (w && (!best || w.bend < best.bend - .02)) best = w; if (best && best.bend < .16) break; } return best; }
function line(S, car, half, far) { // far: how wide the bends are
  const [x0, z0] = toHouse(S, car.x, car.z), a0 = wrap(car.a - S.a), x1 = -(HX + half + GAP + 3), D = Math.hypot(x1 - x0, z0); if (x1 - x0 < 4 || Math.abs(a0) > 2.4) return null;
  const m = D * far, P = []; let len = 0; for (let i = 0; i <= 80; i++) { const t = i / 80, t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = 1 - h0, h3 = t3 - t2, x = h0 * x0 + h1 * m * Math.cos(a0) + h2 * x1 + h3 * m, z = h0 * z0 + h1 * m * Math.sin(a0); if (i) len += Math.hypot(x - P[i - 1].x, z - P[i - 1].z); P.push({ x, z, s: len, a: a0 }); }
  for (let i = 1; i < 80; i++) P[i].a = Math.atan2(P[i + 1].z - P[i - 1].z, P[i + 1].x - P[i - 1].x); P[80].a = 0; if (P.some(p => p.x > -HX - half - 1)) return null;
  let bend = 0; for (let j = 2; j < 80; j += 2) bend = Math.max(bend, Math.abs(wrap(P[j + 1].a - P[j - 1].a)) / (P[j + 1].s - P[j - 1].s || 1));
  const run = len + 3, base = HX + half + GAP, o = { x: 0, z: 0, a: 0, k: 0, s: 0 };
  return { run, bend, points: P, floor: (u, v) => floor(S, u, v), at(x) { const s = o.s = x + run + base; if (s >= len) { o.x = x; o.z = o.a = o.k = 0; return o; } let i = 1; while (i < 80 && P[i].s < s) i++; const p = P[i - 1], q = P[i], t = Math.max(0, (s - p.s) / (q.s - p.s || 1)); o.x = lerp(p.x, q.x, t); o.z = lerp(p.z, q.z, t); o.a = p.a + wrap(q.a - p.a) * t; o.k = wrap(q.a - p.a) / (q.s - p.s || 1); return o; } };
}
const land = (S, u, v) => height(...toWorld(S, u, v)) - S.y;
export function floor(S, u, v) { // the ground on the way: the island, the ramp, the concrete
  if (u > -HX - APRON) return 0; const g = land(S, u, v), t = (-HX - APRON - u) / RAMP; return t > 1 || Math.abs(v) > 3.6 ? g : Math.max(g, lerp(0, land(S, -HX - APRON - RAMP, v), t));
}
way.foot = S => land(S, -HX - APRON - RAMP, 0); // how high the ground is at the foot of the ramp
// things: what stands around, { x, z, r }. seen(x, z): does the camera see this place now? eye: the camera, it must not stand in the house. Returns null when there is no good place
export function findSite(car, half, { things, seen, eye, most = 60 }) {
  let best = null; const near = things.filter(c => Math.hypot(c.x - car.x, c.z - car.z) < 85);
  for (let i = 0; i < 23; i++) { const da = (i & 1 ? 1 : -1) * (i + 1 >> 1) * .2; for (const D of [30, 35, 40, 46, 52, 58]) for (const k of [.5, 0, 1]) {
    if (!i && k !== .5) continue; const b = car.a + da, S = { x: car.x + Math.cos(b) * D, z: car.z + Math.sin(b) * D, a: b + da * k, y: 0 }; let cost = Math.abs(da) * 5 + (D - 30) * .25; if (best && cost >= best.cost) continue; const w = way(S, car, half); if (!w) continue; if (w.bend > .18) cost += (w.bend - .18) * 60; if (best && cost >= best.cost) continue; // a car cannot turn on the spot
    let lo = 1e9, hi = -1e9; for (let u = -HX - APRON; u <= HX + .1; u += 5.24) for (let v = Z0 - .5; v <= Z1 + .6; v += 4.9) { const [x, z] = toWorld(S, u, v), h = height(x, z); if (inland(x, z) < 3) cost += 200; if (street(x, z) < 2.5) cost += 8; lo = Math.min(lo, h); hi = Math.max(hi, h); }
    S.y = hi + .05; cost += (hi - lo) * 9; if (hi - lo > 2.6) cost += 100; if (seen && seen(S.x, S.z)) cost += 40; if (eye) { const [u, v] = toHouse(S, eye.x, eye.z); if (u > -HX - 3 && u < HX + 3 && v > Z0 - 3 && v < Z1 + 3) cost += 300; }
    for (const c of near) { const [u, v] = toHouse(S, c.x, c.z), r = c.r; if (u > -HX - APRON - r && u < HX + r + .4 && v > Z0 - r - .4 && v < Z1 + r + .4 || u > -HX - APRON - RAMP - 4 - r && u < 0 && Math.abs(v) < 4 + r) cost += 100; else for (let j = 4; j <= 80; j += 4) { const p = w.points[j]; if (Math.hypot(p.x - u, p.z - v) < r + 2.1) { cost += 100; break; } } if (best && cost > best.cost) break; }
    { const zs = w.points[0].z, s = Math.abs(zs) > 4 ? -Math.sign(zs) : 1, big = half > 3.5, B = half + (big ? 12 : 9), W = big ? 6.5 : 4.5; for (const c of near) { if (!(c.h > 3) || best && cost > best.cost) continue; const [u, v] = toHouse(S, c.x, c.z); // nothing tall between the camera, which follows behind and beside the car, and the car
      for (let j = 16; j <= 88; j += 8) { const p = w.points[Math.min(80, j)], x = p.x + Math.max(0, j - 80) * .4, dx = B, dz = -s * W, k = Math.min(1, Math.max(0, ((u - x + B) * dx + (v - p.z - s * W) * dz) / (dx * dx + dz * dz))); if (Math.hypot(x - B + dx * k - u, p.z + s * W + dz * k - v) < Math.max(c.r, 1.4) + .9) { cost += 9; break; } } } }
    for (let j = 0; j <= 80; j += 8) { const [x, z] = toWorld(S, w.points[j].x, w.points[j].z); if (inland(x, z) < 1.5) cost += 100; }
    if (!best || cost < best.cost) best = Object.assign(S, { cost, way: w });
  } }
  return best && best.cost < most ? best : null;
}
