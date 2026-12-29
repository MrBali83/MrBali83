// Cars without a make that just drive about in the yard, until somebody destroys them. They are drawn like DriverLand's traffic, with wheels that turn and dents that stay.
import * as THREE from 'three';
import { CARS } from 'driverbro/cars.js';
import { Life, CARSET } from 'driverbro/life.js';
import { body, join, leave, shape, step, rescue, bodies } from './bodies.js';
import { rooms, Path } from './ways.js';
import { over } from './solid.js';
import { Driver } from './wheel.js';
import { sound } from 'engine';
const R01 = Math.random, span = (a, b) => a + (b - a) * R01(), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), P = new THREE.Vector3(), P2 = new THREE.Vector3(), M = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1), S = new THREE.Vector3(), Q = new THREE.Quaternion(), D = new THREE.Vector3(), J = new THREE.Vector3();
const TINT = [[.80, .78, .72], [.55, .13, .10], [.12, .24, .40], [.70, .55, .26], [.22, .30, .24], [.38, .40, .43], [.75, .38, .12], [.30, .15, .32], [.13, .33, .33]];
const SHAPE = [{ x: [-2.13, 2.14], hw: .88, w: [[1.32, .32, .78, .32], [-1.32, .32, .78, .32]], like: 'astra', life: 34 }, { x: [-2.44, 2.44], hw: .97, w: [[1.55, .36, .86, .36], [-1.5, .36, .86, .36]], like: 'zafira', life: 46, m: 1.9, h: 2.2 }, { x: [-2.48, 2.48], hw: .95, w: [[1.55, .40, .82, .40], [-1.5, .40, .82, .40]], like: 'atlas', life: 42, m: 1.8, h: 1.8 }];
export const CARS_OUT = 8;
class Runner {
  constructor(T, i) { Object.assign(this, { T, i, soft: true, alive: false, on: false, life: 0, most: 1, k: 0, tint: TINT[0], dents: [], wait: i * .7, dead: 0, path: new Path(2.2), goal: null, calm: 1, spin: 0, o: {}, by: null, sink: 0 }); this.car = body(this); this.want = { x: 1, z: 0, go: false, gas: 0, brake: 0, steer: 0, hands: 1 }; this.hand = new Driver(this.car, this.want); this.hand.path = this.path; }
  enter(x, z, a) { const k = this.k = R01() * 3 | 0, s = SHAPE[k], c = CARS.find(q => q.id === s.like), ph = { ...c.phys, ...(s.m ? { m: s.m, h: s.h } : {}) }; this.car.setup({ ...c, vmax: 17, acc: 8, phys: ph }, { wheels: s.w, x0: s.x[0], x1: s.x[1], hw: s.hw }); this.life = this.most = s.life; this.tint = TINT[R01() * TINT.length | 0]; this.dents.length = 0; const v = this.car; v.x = x; v.z = z; v.a = a; v.y = over(x, z) + .1; v.stop(); v.over = v.lying = v.pin.t = 0; shape(v); join(v); this.alive = this.on = true; this.goal = null; this.dead = this.sink = 0; this.calm = 1; this.by = null; this.path.l = null; }
  leave() { this.on = this.alive = false; leave(this.car); this.wait = span(3, 8); }
  hit(h, other) { // dents, and what a knock costs
    if (!this.on || h.v < 2.5) return; const c = this.car, G = this.T.G; P.copy(h.p).applyQuaternion(c.q).add(c.ref(P2)); const near = G.near(P.x, P.z); this.push(h.p.x, h.p.z, h.d.x, h.d.z, Math.min(.40, h.v * .022)); if (near > .08 && h.v > 3.5) { sound.crash(Math.min(.8, h.v * .045) * near); G.debris.sparks(3 + h.v * .5 | 0, P.x, P.y, P.z, c.vx * .4, c.vz * .4, 7); if (h.v > 8) G.debris.burst('glass', 9, P.x, P.y + .4, P.z, c.vx * .5, c.vz * .5, 5, .8); }
    if (this.alive) { const w = other && other.who; this.hurt(other ? Math.max(0, h.v - 4) * 2.1 * Math.sqrt(clamp(other.m / c.m, .5, 3)) : Math.max(0, h.v - 9) * .7, w && w.score !== undefined ? w : null, 'ram'); }
  }
  push(x, z, dx, dz, s) { const T = SHAPE[this.k]; if (s < .04) return; x = clamp(x, T.x[0], T.x[1]); z = clamp(z, -T.hw, T.hw); const l = Math.sqrt(dx * dx + dz * dz) || 1, u = dx / l * s, v = dz / l * s; let q = this.dents.find(d => Math.abs(d[0] - x) + Math.abs(d[1] - z) < .9); if (!q && this.dents.length === 3) q = this.dents[0]; if (q) { q[2] += u; q[3] += v; const n = Math.sqrt(q[2] * q[2] + q[3] * q[3]); if (n > .5) { q[2] *= .5 / n; q[3] *= .5 / n; } } else this.dents.push([x, z, u, v]); }
  dent(x, y, z, e) { D.set(x, y, z).sub(this.car.ref(P2)); Q.copy(this.car.q).conjugate(); D.applyQuaternion(Q); this.push(D.x, D.z, -D.x, -D.z, .3 * e); }
  hurt(n, by, how) { if (!this.alive || !(n > 0)) return 0; if (this.far) { this.far.hurt(this, n, by, how); return n; } if (by) this.by = by; this.life -= n; this.calm = 0; this.path.t = Math.min(this.path.t, .3); if (this.life <= 0) this.explode(by || this.by, how); return n; }
  explode(by, how) { const c = this.car, G = this.T.G; this.alive = false; this.dead = 0; G.blast(c.x, c.y + .6, c.z, { power: 0, R: 3.6, by: this, big: 1 }); c.rest = null; c.impulse(J.set(span(-1.5, 1.5), 5.4, span(-1.5, 1.5)).multiplyScalar(c.m), P2.set(span(-.6, .6), 0, span(-.5, .5))); for (let i = 0; i < 2; i++) this.push(span(-2, 2), span(-1, 1) > 0 ? .9 : -.9, span(-1, 1), span(-1, 1), .4); if (by && by.score !== undefined) G.smashed(by, this, how); }
  think(dt) { // drives from one corner of the yard to another, and away from whoever shoots at it
    const c = this.car, o = this.o; this.calm = Math.min(1, this.calm + dt / 7); if (!this.goal || (this.goal[0] - c.x) ** 2 + (this.goal[1] - c.z) ** 2 < 60 || this.path.lost > 2 || (this.age = (this.age || 0) + dt) > 24) { this.age = 0; const f = this.calm < 1 && this.by && this.by.car; let b = null, w = -1; for (let i = 0; i < (f ? 7 : 2); i++) { const q = rooms[R01() * rooms.length | 0], d = f ? (q[0] - f.x) ** 2 + (q[1] - f.z) ** 2 : R01(); if (d > w) { w = d; b = q; } } this.goal = b; this.path.lost = 0; this.path.t = 0; }
    this.path.go(o, c.x, c.z, this.goal[0], this.goal[1], dt); const top = this.calm < .9 ? 17 : 10.5; let v = Math.min(o.v, top); for (const b of bodies) { if (b === c) continue; const dx = b.p.x - c.x, dz = b.p.z - c.z, u = dx * c.F.x + dz * c.F.z, s = Math.abs(dz * c.F.x - dx * c.F.z); if (u > 0 && u < 12 && s < 1.9) v = Math.min(v, Math.max(this.calm < .9 ? 6 : 0, (u - 5.2) * 1.4)); } this.v = v; this.hand.wheel(dt, o.x || 1, o.z || 0, v); if (this.hand.freed(dt)) this.goal = null;
  }
}
export class Traffic {
  constructor(G) { this.G = G; const life = new Life(new THREE.Scene(), { cols: [] }); this.m = life.cm.slice(0, 3); for (const q of this.m) { q.removeFromParent(); q.visible = true; G.scene.add(q); } this.l = Array.from({ length: CARS_OUT }, (_, i) => new Runner(this, i)); this.most = CARS_OUT; }
  clear() { for (const r of this.l) if (r.on) { r.leave(); r.wait = r.i * .7; } }
  start(n = CARS_OUT) { this.clear(); this.most = n; for (let i = 0; i < n; i++) this.arrive(this.l[i], true); }
  arrive(r, any) { // somewhere nobody looks
    for (let i = 0; i < 30; i++) { const [x, z] = rooms[R01() * rooms.length | 0]; if (bodies.some(b => Math.abs(b.p.x - x) + Math.abs(b.p.z - z) < 13) || !any && this.G.seen(x, z)) continue; r.enter(x, z, R01() * 6.28); return true; } r.wait = .5; return false; }
  steps(h) { for (const r of this.l) if (r.on) { const c = r.car; if (!r.alive) { if (r.dead < 6) step(c, h, true); continue; } const w = r.want; if (w.hands === 2) c.manual(h, { gas: w.gas, brake: w.brake, steer: w.steer, hand: 0, lever: 0 }); else { const sp = Math.sqrt(c.vx ** 2 + c.vz ** 2); c.pilot(h, w.x, w.z, w.go); if (sp > r.v * .9 && c.thr > 0) c.thr *= .4; } step(c, h, false); } }
  step(dt) {
    const G = this.G; for (const r of this.l) { if (!r.on) { if (r.i < this.most && G.deals && (r.wait -= dt) < 0) this.arrive(r); continue; } const c = r.car, near = G.near(c.x, c.z); if (r.alive) { r.think(dt); rescue(c, dt, true); if (r.life < r.most * .5 && near > .05 && R01() < dt * 7) G.dust.emit(c.x + c.F.x * 1.5, c.y + .9, c.z + c.F.z * 1.5, c.vx * .3, 1.4, c.vz * .3, .3, 1.6, 1.4, .34, 2, .3); if (near > .3 && c.ground && R01() < dt * r.v * .5) { const w = c.wheels[2 + (R01() * 2 | 0)]; if (w.surf === 'gravel') G.dust.emit(w.px, w.py + .2, w.pz, c.vx * .2, .6, c.vz * .2, .3, 1.5, .8, .2, 0); } }
      else { r.dead += dt; if (near > .03 && r.dead < 9) { const f = clamp(1.3 - r.dead / 8, .15, 1); if (R01() < dt * 16 * f) G.dust.emit(c.x + span(-1.2, 1.2) * c.F.x, c.y + span(.4, 1), c.z + span(-1.2, 1.2) * c.F.z, span(-.4, .4), span(1.2, 2.2), span(-.4, .4), .3, 1, span(.3, .6), .9 * f, 3); if (R01() < dt * 8 * f) G.dust.emit(c.x, c.y + 1.1, c.z, .3, 2, .1, .6, 3, 2.4, .4 * f, 2, .10); } if (r.dead > 11) r.sink += dt * .7; if (r.sink > 1) { r.leave(); continue; } } }
  }
  draw() {
    const n = [0, 0, 0]; for (const r of this.l) { if (!r.on) continue; const c = r.car, m = this.m[r.k], i = n[r.k]++; if (i >= 10) continue; c.ref(P); if (r.sink) P.y -= r.sink * 1.5; m.setMatrixAt(i, M.compose(P, c.q, S.copy(ONE))); for (let j = 0; j < 3; j++) { const d = r.dents[j]; d ? m.hit[j].setXYZW(i, d[0], d[1], d[2], d[3]) : m.hit[j].setXYZW(i, 0, 0, 0, 0); } m.aG.setXYZW(i, c.wheels[2].spin, clamp(Math.tan(c.steer) / 2.8, -.25, .25), 0, 0); m.aS.setXYZW(i, 0, 0, r.alive && c.brake > .1 ? 1 : 0, 0); const k = r.alive ? 1 - .25 * (1 - r.life / r.most) : .07; m.instanceColor.setXYZ(i, r.tint[0] * k, r.tint[1] * k, r.tint[2] * k); }
    this.m.forEach((m, i) => { m.count = Math.min(10, n[i]); m.visible = m.count > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = m.aG.needsUpdate = m.aS.needsUpdate = true; for (const a of m.hit) a.needsUpdate = true; });
  }
}
