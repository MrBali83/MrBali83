import { townX, townK, LINK, HW, RD, shore, slope, roadD } from './terrain.js';
import { onRoad } from './town.js';
import { glide, bendSpeed } from './ride.js';
// Where the cars of the traffic go, and what goes on in the driver's head: turning off at the junctions, keeping his distance, passing what stands in the way, and how patient he is.
// The way: along the coast road, up the side road of a town, along the straight road to the next town and down again. Only the gaps without an airfield are used, a runway is no place for traffic.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), R = Math.random, SIDE = 1.55, EDGE = 3.5, OUT = -1.9, PI = Math.PI;
// go: how fast he likes to drive, gap: the time he leaves to the car in front (s), push: how hard he uses the pedal and takes a bend, horn: how long he waits before he hoots, pass: whether he overtakes somebody slow
export const WHO = [
  { go: .84, gap: 1.7, push: .75, horn: 6, pass: 0 }, // careful
  { go: 1, gap: 1.2, push: 1, horn: 2.5, pass: 0 }, // normal
  { go: 1.22, gap: .9, push: 1.2, horn: 2.5, pass: 1 }, // fast
  { go: 1.14, gap: .6, push: 1.3, horn: 1, pass: 1 }, // impatient
];
export const anyone = () => { const r = R(); return r < .25 ? 0 : r < .7 ? 1 : r < .9 ? 2 : 3; };
const mid = k => townX(k) + LINK, free = k => k % 2 === 0 ? 1 : -1; // which way the straight road leads on without an airfield
export const mouth = x => shore(x) + RD + 8; // where the side road begins

// a bend between two roads: from P with direction a to Q with direction b
function bend(k, P, a, Q, b, then) {
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), det = ca * sb - sa * cb, dx = Q.x - P.x, dz = Q.z - P.z, u = (dx * sb - dz * cb) / det, v = (ca * dz - sa * dx) / det, h = .552, p = [[P.x, P.z], [P.x + ca * u * h, P.z + sa * u * h], [Q.x - cb * v * h, Q.z - sb * v * h], [Q.x, Q.z]], T = [[P.x, P.z, a, 0]]; let L = 0;
  for (let i = 1; i <= 20; i++) { const t = i / 20, s = 1 - t, w = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t], d = [-s * s, s * s - 2 * s * t, 2 * s * t - t * t, t * t], X = j => p.reduce((q, c, n) => q + c[j] * w[n], 0), D = j => p.reduce((q, c, n) => q + c[j] * d[n], 0), x = X(0), z = X(1), o = T[i - 1]; L += Math.hypot(x - o[0], z - o[1]); T.push([x, z, Math.atan2(D(1), D(0)), L]); }
  return { t: 'turn', k, s: 0, T, L, r: Math.min(Math.abs(u), Math.abs(v)) * .95, sig: det > 0 ? 1 : -1, then };
}
const offCoast = (k, dir) => { const X = mid(k), s = X - dir * (dir > 0 ? 7 : 8), p = onRoad(s, 2 * dir), x = X - SIDE; return { s, bend: () => bend(k, p, dir > 0 ? p.a : p.a + PI, { x, z: mouth(x) }, PI / 2, { t: 'up', k, s: mouth(x) }) }; };
const toCoast = (k, d) => { const X = mid(k), x = X + SIDE, s = X + d * 7.5, p = onRoad(s, 2 * d); return bend(k, { x, z: mouth(x) }, -PI / 2, p, d > 0 ? p.a : p.a - PI, { t: '', s, dir: d }); };
const toDesert = k => { const X = mid(k), d = free(k); return bend(k, { x: X - SIDE, z: HW - 8 }, PI / 2, { x: X + d * 8, z: HW + 2 * d }, d > 0 ? 0 : PI, { t: 'hw', k, s: X + d * 8, dir: d }); };
const offDesert = (k, d) => { const X = mid(k); return bend(k, { x: X - d * 8, z: HW + 2 * d }, d > 0 ? 0 : -PI, { x: X + SIDE, z: HW - 8 }, -PI / 2, { t: 'down', k, s: HW - 8, d: R() < .5 ? 1 : -1 }); };

// the place and the direction of a car that is not on the coast road
export function where(c) {
  const t = c.tr, o = c.o ?? 2; if (t.t === 'up') return { x: mid(t.k) - SIDE, z: t.s, a: PI / 2 }; if (t.t === 'down') return { x: mid(t.k) + SIDE, z: t.s, a: -PI / 2 };
  if (t.t === 'hw') return { x: t.s, z: HW + o * c.dir, a: c.dir > 0 ? 0 : PI }; const T = t.T; let i = 1; while (i < T.length - 1 && T[i][3] < t.s) i++; const A = T[i - 1], B = T[i], q = clamp((t.s - A[3]) / (B[3] - A[3] || 1), 0, 1); return { x: A[0] + (B[0] - A[0]) * q, z: A[1] + (B[1] - A[1]) * q, a: A[2] + Math.atan2(Math.sin(B[2] - A[2]), Math.cos(B[2] - A[2])) * q };
}
const enter = (c, t) => { if (t.t) { c.tr = t; if (t.dir) c.dir = t.dir; } else { c.tr = null; c.sx = t.s; c.dir = t.dir; c.jk = townK(t.s); } };
export function go(c, ds) { // on by ds metres
  const t = c.tr; if (!t) { c.sx += ds * c.dir / Math.sqrt(1 + slope(c.sx) ** 2); if (c.turn !== undefined) { const j = offCoast(c.turn, c.dir), over = (c.sx - j.s) * c.dir; if (over >= 0) { delete c.turn; delete c.o; c.ov = 0; enter(c, j.bend()); c.tr.s = over; } } return; }
  if (t.t === 'up') { t.s += ds; if (t.s >= HW - 8) { const n = toDesert(t.k); n.s = t.s - HW + 8; enter(c, n); } } else if (t.t === 'down') { t.s -= ds; const e = mouth(mid(t.k) + SIDE); if (t.s <= e) { const n = toCoast(t.k, t.d); n.s = e - t.s; enter(c, n); } }
  else if (t.t === 'hw') { t.s += ds * c.dir; const k = t.k + free(t.k), e = mid(k) - c.dir * 8, over = (t.s - e) * c.dir; if (over >= 0) { const n = offDesert(k, c.dir); n.s = over; delete c.o; c.ov = 0; enter(c, n); } } else { t.s += ds; if (t.s >= t.L) { const over = t.s - t.L; enter(c, t.then); c.pa = undefined; if (over > 0) go(c, over); } }
}
// a car for somebody who is on the straight road or on a side road: null, or its place
export function elsewhere(me) {
  const k0 = townK(me.x), s0 = R() < .5 ? 1 : -1, s = R() < .5 ? -1 : 1, D = 112 + R() * 26; if (Math.abs(me.z - HW) < 70) { const x = me.x + s * D, k = Math.floor((townK(x) - (mid(townK(x)) > x ? 1 : 0)) / 2) * 2; if (x > mid(k) + 14 && x < mid(k + 1) - 14) { const dir = R() < .72 ? -s : s; return { x, z: HW, tr: { t: 'hw', k: dir > 0 ? k : k + 1, s: x }, dir }; } }
  if (Math.abs(me.x - mid(k0)) < 60) { const z = me.z + s * D; if (z > mouth(mid(k0)) + 14 && z < HW - 22) return { x: mid(k0), z, tr: { t: s > 0 ? 'down' : 'up', k: k0, s: z, d: R() < .5 ? 1 : -1 }, dir: 1 }; if (s < 0 && me.z > mouth(mid(k0)) + 30) { const x = mid(k0) - s0 * (55 + R() * 20); return { x, z: shore(x) + RD, tr: null, dir: s0, turn: k0 }; } } return null;
}
// is somebody about to drive through the point x, z within the next few seconds?
const coming = (L, c, x, z, time) => { const at = o => { if (o === c) return false; const v = Math.hypot(o.vx, o.vz), dx = x - o.x, dz = z - o.z; if (v < 1) return false; const u = (dx * o.vx + dz * o.vz) / v, w = Math.abs(dx * o.vz - dz * o.vx) / v; return w < 2.6 && u > -4 && u < v * time + 4; }; return L.cars.some(at) || L.who.some(at); };
// is somebody turning at this junction right now? low: the one at the coast road. Nobody drives in before it is free again, so they never block each other
const taken = (L, c, k, low) => L.cars.some(o => o !== c && o.tr && o.tr.t === 'turn' && o.tr.k === k && !o.hit && o.z < HW - 40 === low);
// a car in the lane next to the one a bend leads into. The nose points at it for a moment, but it is not in the way
export const opposite = (to, o) => { const t = o.tr ? o.tr.t : ''; return to.t === 'up' ? t === 'down' : to.t === 'down' ? t === 'up' : t === (to.t || '') && o.dir !== to.dir; };
// along the road he is on: how far ahead and how far to his right (2: his own lane, -2: the other one)
const along = (c, x, z) => c.tr ? [(x - c.tr.s) * c.dir, (z - HW) * c.dir] : [(x - c.sx) * c.dir * Math.sqrt(1 + slope(c.sx) ** 2), roadD(x, z) * c.dir];

// Everything the driver does with the wheel and what he knows of the road. Returns how fast he may go because of it, and sets the indicator: 1 right, -1 left
export function steer(L, c, T, dt) {
  const W = WHO[c.who], t = c.tr; let max = 99, sig = 0; const slow = (d, v) => { max = Math.min(max, Math.sqrt(v * v + 5 * Math.max(0, d))); }, bendV = r => Math.min(6, Math.sqrt(T.lat * W.push * r));
  const hold = d => { max = Math.min(max, Math.sqrt(Math.max(0, d - .3) * 7)); if (d < 3) c.stop = 0; }; // waits at the junction without a word
  if (t && t.t === 'turn') { c.sig = t.sig; return bendV(t.r); }
  if (t && (t.t === 'up' || t.t === 'down')) {
    const up = t.t === 'up', d = up ? HW - 8 - t.s : t.s - mouth(mid(t.k) + SIDE); if (d < 45) { const n = up ? free(t.k) < 0 : t.d > 0; sig = n ? 1 : -1; slow(d, 4); }
    if (d < 30) { const X = mid(t.k), l = up ? '' : L.signal ? L.signal(t.k, 0) : ''; const nose = d - T.L / 2; if (l) { if (l === 'red' || l === 'yellow' && nose > c.v * c.v / 12) { if (nose > -1.5) hold(nose - 1.5 + .3); } } else if (nose > -1.5 && ( coming(L, c, X, up ? HW + 2 : shore(X) + RD + 2, 4) || coming(L, c, X, up ? HW - 2 : shore(X) + RD - 2, 4))) hold(nose); if (d < 14 && taken(L, c, t.k, !up)) hold(d - .5); }
    c.sig = sig; return max;
  }
  if (t) { const d = (mid(t.k + free(t.k)) - c.dir * 8 - t.s) * c.dir, k = t.k + free(t.k); if (d < 60) { sig = c.dir > 0 ? -1 : 1; slow(d, 4); if (d < 25 && (c.dir > 0 && coming(L, c, mid(k), HW - 2, 4) || taken(L, c, k, false))) hold(d - .5); } }
  else { const k = townK(c.sx + c.dir * 60), d = (mid(k) - c.sx) * c.dir; if (!c.em && c.wave === undefined && c.jk !== k && d > 45 && d < 80) { c.jk = k; if (R() < (L.turns ?? .34) && c.o === undefined && !c.pass) c.turn = k; }
    if (c.turn !== undefined) { const j = offCoast(c.turn, c.dir), e = (j.s - c.sx) * c.dir; if (e < 48) { sig = c.dir; slow(e, 4); if (e < 25 && (c.dir < 0 && coming(L, c, mid(c.turn), onRoad(mid(c.turn), 2).z, 4.2) || taken(L, c, c.turn, true))) hold(e - .5); } } }
  // sideways: out of the way, past what stands there, or in the middle of his lane
  let to = c.easy ? EDGE : 2; if ((c.shy = (c.shy || 0) - dt) > 0) { to = EDGE; max = Math.min(max, 7); }
  for (const m of L.who) { const [u, v] = along(c, m.x, m.z), vu = (t ? m.vx * c.dir : (m.vx + m.vz * slope(c.sx)) / Math.sqrt(1 + slope(c.sx) ** 2) * c.dir); if (vu < -2 && u > 0 && u < 70 && v > .2 && v < 5 && u / (c.v - vu) < 3) { to = EDGE; max = Math.min(max, 5); } } // somebody comes towards him in his own lane
  if (c.pass) { const [u] = along(c, c.pass.x, c.pass.z), len = (c.pass.col ? 2.5 : 3.4) + T.L / 2; if (u < -len - 1.2 || (c.pt += dt) > 14 || !L.cars.includes(c.pass) && !L.who.some(m => Math.hypot(m.x - c.pass.x, m.z - c.pass.z) < 4)) { c.pass = null; } else { to = OUT; sig = -1; } }
  else if (to === 2 && c.turn === undefined && !c.easy && (c.look = (c.look || 0) - dt) <= 0) { c.look = .3; let b = null, ub = 38, vb = 0; for (const o of L.cars.concat(L.who)) { if (o === c || o.crane) continue; const [u, v] = along(c, o.x, o.z), len = o.col ? 2.5 : 3.4; if (u > 0 && u - len - T.L / 2 < ub && Math.abs(v - 2) < 2) { ub = u - len - T.L / 2; b = o; vb = Math.hypot(o.vx, o.vz); } }
    const still = b && vb < .4 && (b.hit || !b.col), lazy = b && !b.hit && vb > 1 && vb < 7.5 && W.pass && !(L.town && L.town(c)) && ub < 16; c.held = still ? (c.held || 0) + .3 : 0; const X = mid(townK(c.sx)), jd = t ? 99 : Math.abs(X - c.sx);
    if (b && (still && ub > 3.6 && c.held > .8 || lazy) && jd > 22 && bendSpeed(c, T) > 7) { const room = still ? 34 + ub : 95; let ok = true; for (const o of L.cars.concat(L.who)) { if (o === c || o === b) continue; const [u, v] = along(c, o.x, o.z), sp = Math.hypot(o.vx, o.vz); if (v < .6 && v > -4 && u > -12 && u < room + sp * (still ? 6 : 5) || v >= .6 && v < 4 && u > 0 && u < ub + 16) ok = false; } if (ok) { c.pass = b.col ? b : { x: b.x, z: b.z }; c.pt = 0; c.o = c.o ?? 2; } } }
  if (c.o === undefined && to !== 2) c.o = 2; if (c.o !== undefined) { if (c.v > .5) glide(c, to, Math.min(1.9, c.v * .62), dt); else c.ov = 0; if (to === 2 && c.o < 1.4) sig = 1; else if (to === EDGE && c.o < 3.2) sig = 1; if (to === 2 && c.o === 2) { delete c.o; c.ov = 0; } }
  c.sig = sig; return max;
}
// how fast he may go behind something that is gap metres ahead and moves away with v. stand: how far behind it he stops
export function behind(c, gap, v, stand) { const W = WHO[c.who], h = .2 + (W.gap - .2) * Math.min(1, v / 6); return Math.sqrt(Math.max(0, (gap - stand - c.v * h) * 9 + v * v)); }
// the horn of the player: whoever drives right in front of him makes room
export function hoot(L, me) { for (const c of L.cars) { if (c.hit || c.em || c.crane || c.tr && c.tr.t !== 'hw') continue; const dx = c.x - me.x, dz = c.z - me.z, d = Math.hypot(dx, dz); if (d < 26 && Math.cos(c.a) * dx + Math.sin(c.a) * dz > 2 && Math.abs(-Math.sin(c.a) * dx + Math.cos(c.a) * dz) < 3) c.shy = 5; } }
