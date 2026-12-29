// Every car in the yard as a body: what its wheels stand on, what it runs into, and what two cars do to each other.
import * as THREE from 'three';
import { Vehicle, SURF, ROUGH } from 'engine';
import { height, soil } from './land.js';
import { near, deckAt, over, free } from './solid.js';
SURF.oil = [.36, .010, .20]; ROUGH.oil = .001; // the puddles are slippery
const V = () => new THREE.Vector3(), J = V(), A = V(), L = V(), D = V(), Q = new THREE.Quaternion(), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const bodies = []; let turn = 0, moving = null, met = null;
export function ground(x, z, y, o) { // a ramp or the top of a container, otherwise the earth
  const h = height(x, z), d = deckAt(x, z, y); if (d && deckAt.y > h) { const l = Math.sqrt(1 + d.k * d.k); o.y = deckAt.y; o.nx = -d.k * d.ca / l; o.ny = 1 / l; o.nz = -d.k * d.sa / l; o.s = 'deck'; return o; }
  const e = .3, nx = h - height(x + e, z), nz = h - height(x, z + e), l = Math.sqrt(nx * nx + e * e + nz * nz); o.y = h; o.nx = nx / l; o.ny = e / l; o.nz = nz / l; o.s = soil(x, z); return o;
}
// who: whoever sits in it. who.hit(h, other) is told about every knock, other is the car on the other side of it
export function body(who) {
  const list = [], v = new Vehicle({ height: over, ground, wall: () => null, cols: () => list, smash: (c, w, vn) => { if (c.give) c.give(w, vn); }, nudge: (c, n, share, vn) => { if (c.lean) c.lean(share, vn); } });
  v.near = list; v.who = who; v.lying = 0; v.onHit = h => who.hit(h, h.kind === 'car' ? met : null);
  v.col = { body: v, x: 0, z: 0, hx: 1, hz: 1, pr: .5, ca: 1, sa: 0, r: 1, h: 1.4, y: 0, kind: 'car', m: 1, vx: 0, vz: 0, push(jx, jz, px, pz, vn) { const by = moving; if (who.far) who.far.bump(jx, jz, px - v.p.x, pz - v.p.z, vn, by.who); knock(v, jx, jz, px - v.p.x, pz - v.p.z, vn, by); met = v; } }; // the other half of a crash
  return v;
}
export function knock(v, jx, jz, rx, rz, vn, by) { // by: the car that did it. One that another phone drives only gets its dents here, that phone moves it
  const a = A.set(rx, clamp(v.col.y + .7 - v.p.y, -v.s.hc * .55, .25) * .5, rz), n = Math.sqrt(jx * jx + jz * jz) || 1; v.rest = null; if (!v.who.far) v.impulse(J.set(jx, 0, jz), a); if (!(vn > 2)) return;
  Q.copy(v.q).conjugate(); v.who.hit({ p: L.copy(a).applyQuaternion(Q).add(v.c).clone(), d: D.set(jx / n, 0, jz / n).applyQuaternion(Q).clone(), e: .5 * n * vn / v.m, j: n, v: vn, soft: 1, kind: 'car' }, by);
}
const G0 = { y: 0, nx: 0, ny: 1, nz: 0, s: 'dirt' };
export function pose(v, o, dt) { // another phone drives it: put it where that phone says. o: { p, v, q } as arrays, steer
  v.p.fromArray(o.p); v.v.fromArray(o.v); v.q.fromArray(o.q); v.om.set(0, 0, 0); v.axes(); v.rest = null; v.steer = o.steer; const vf = v.v.dot(v.F), side = Math.abs(v.v.dot(v.R)); let on = 0;
  for (const w of v.wheels) { const s = v.s.sag, k = w.y - s - w.r, x = v.p.x + v.F.x * w.x + v.U.x * k + v.R.x * w.z, y = v.p.y + v.F.y * w.x + v.U.y * k + v.R.y * w.z, z = v.p.z + v.F.z * w.x + v.U.z * k + v.R.z * w.z; ground(x, z, y + s, G0); const c = v.U.y < .2 ? 0 : clamp(G0.y - y, 0, s * 2.1); w.comp += (c - w.comp) * Math.min(1, dt * 14); w.spin += vf / w.r * dt; w.surf = G0.s; w.px = x; w.py = G0.y; w.pz = z; w.on = c > 0; if (c > 0) on++; }
  v.ground = on > 1; v.slip = on > 1 && side > 2.5 ? Math.min(1, side / 6) : 0; v.burn = 0; shape(v);
}
export function join(v) { if (!bodies.includes(v)) bodies.push(v); shape(v); return v; }
export function leave(v) { const i = bodies.indexOf(v); if (i >= 0) bodies.splice(i, 1); }
export function shape(v) { // its box as others run into it
  const c = v.col, g = v.geo, l = Math.sqrt(v.F.x * v.F.x + v.F.z * v.F.z) || 1, m = (g.x0 + g.x1) / 2, r = v.ref(A); c.ca = v.F.x / l; c.sa = v.F.z / l; c.x = r.x + c.ca * m; c.z = r.z + c.sa * m; c.y = r.y - .1; c.hx = (g.x1 - g.x0) / 2; c.hz = g.hw; c.r = Math.sqrt(c.hx * c.hx + c.hz * c.hz); c.h = v.s.h; c.m = v.m; c.vx = v.v.x; c.vz = v.v.z;
}
export function gather() { // once a picture: what stands or drives near each of them. Every pair of cars is settled once, by turns from either side
  turn ^= 1; for (const v of bodies) shape(v); const n = bodies.length; for (let i = 0; i < n; i++) { const v = bodies[i], R = 8 + v.col.hx; if (v.who.far) continue; near(v.p.x, v.p.z, R, v.near); for (let k = 0; k < n; k++) { if (k === i || (k > i) === !turn && !bodies[k].who.far) continue; const c = bodies[k].col, d = R + c.r; if (bodies[k].ghost || v.ghost) continue; if (Math.abs(c.x - v.p.x) < d && Math.abs(c.z - v.p.z) < d) v.near.push(c); } }
}
export function step(v, h, dead) { moving = v; met = null; for (const c of v.near) if (c.body) shape(c.body); v.step(h, dead); moving = null; }
// lying on its roof, or wedged: back on its wheels at the nearest free place. auto: the computer drives and frees itself, see wheel.js
export function rescue(v, dt, auto) {
  if (v.U.y < .35 && v.v.lengthSq() < 9) v.lying += dt; else v.lying = Math.max(0, v.lying - dt * 2); if (v.lying < 1.3 && (auto || v.pin.t < 3.2) && v.p.y > -30) return false; v.lying = 0; v.pin.t = 0;
  const r = v.col.r * .8, s = spot(v.p.x, v.p.z, r); v.upright(s || undefined); return true;
}
export function spot(x, z, r, from = 0, to = 26) { // free ground near a place
  for (let d = from; d < to; d += 1.4) for (let i = 0, n = d ? 14 : 1; i < n; i++) { const a = i / n * 6.283 + d * 1.7, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (Math.abs(X) < 84 && Math.abs(Z) < 84 && over(X, Z) < height(X, Z) + .05 && free(X, Z, r) && bodies.every(b => Math.abs(b.p.x - X) + Math.abs(b.p.z - Z) > (Math.abs(b.p.x - x) + Math.abs(b.p.z - z) < .5 ? 0 : r + b.col.r))) return [X, Z]; } return null;
}
