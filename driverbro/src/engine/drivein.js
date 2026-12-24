import * as THREE from 'three';
import { rollIn, shutter } from './sound.js';
// Driving into a building as one shot, and out again: the car rolls off from where the game's camera sees it, the doors open, it drives in and the camera goes in behind it.
// Only times and paths are in here. The building, its doors and what is around it belong to the game. Everything is in the building's own space: the car ends at 0,0,0 and faces +x, the gate is at x = -hx.
// The camera starts and ends exactly where the game's own camera stands. In the middle of the shot swap(out) is called: the game then puts its camera where it is wanted at the other end, and nobody sees it.
const mid = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const TIMES = { near: [0, 2.2], open: [1, 2.5], go: [1.9, 4.6], shut: [4.75, 5.45], end: 6, swap: 2.9 }, BACK = 1.25; // seconds on the way in. The way out is the same film backwards, a bit faster
export const GAP = 3.2; // the last stretch before the gate, always straight
// how much of the way is done: a soft start, one steady roll right through the gate, a longer soft stop
const ROLL = [.15, 1.3, 2.9, 4.85], ramp = u => u * u * u - u * u * u * u / 2, rolled = t => { const [a, b, c, d] = ROLL, up = b - a, down = d - c, all = up / 2 + c - b + down / 2; return (t <= a ? 0 : t < b ? ramp((t - a) / up) * up : t < c ? up / 2 + t - b : t < d ? all - ramp((d - t) / down) * down : all) / all; };
const LOOK = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), T = new THREE.Vector3(), P2 = new THREE.Vector3(), T2 = new THREE.Vector3();
export class DriveIn {
  constructor() { this.t = 0; this.live = false; this.out = false; this.done = null; this.swap = null; this.hx = 8; this.half = 2; this.run = 9; this.side = 1; this.way = null; this.rate = 1; }
  // hx: how far the gate is from where the car ends, half: half the length of the car, run: how far away it starts, out: drive out instead
  // way: optional, the ground plan of a longer way to the gate: { run, at(x) } gives x, z and the heading a for every x of the car, and floor(x, z) the height there.
  // The game's camera is then given where it really stands (in the building's space), not as for a car at 0,0,0, until swap() is called
  start(hx, half, out = false, run = 9, way = null) { this.hx = hx; this.half = half; this.out = out; this.way = way; this.run = way ? way.run : Math.min(21, Math.max(8, run)); this.rate = way ? Math.min(1, Math.max(.72, 15 / this.run)) : 1; /* a longer way takes a little longer */ this.side = 0; this.swapped = false; this.t = out ? TIMES.end : 0; this.live = true; if (!out) rollIn(TIMES.near[1] / this.rate); }
  get on() { return this.live; }
  finish() { if (!this.swapped) { this.swapped = true; if (this.swap) this.swap(this.out); } if (this.done) this.done(this.out); this.live = false; }
  skip() { if (this.live) this.finish(); }
  tick(dt) {
    if (!this.live) return; dt *= this.rate; const o = this.out, a = this.t, b = this.t = o ? Math.max(0, a - dt * BACK) : a + dt, at = s => o ? a > s && b <= s : a < s && b >= s, S = TIMES, len = ([x, y]) => (y - x) / (o ? BACK : 1) / this.rate, k = o ? 1 : 0;
    if (at(S.open[k])) shutter(len(S.open)); if (at(S.go[k])) rollIn(len(S.go)); if (at(S.shut[k])) shutter(len(S.shut)); if (o && at(S.near[1])) rollIn(len(S.near));
    if (!this.swapped && at(S.swap)) { this.swapped = true; if (this.swap) this.swap(o); } if (o ? b <= 0 : b >= S.end) this.finish();
  }
  get x() { return this.live ? -(this.run + this.hx + this.half + GAP) * (1 - rolled(this.t)) : 0; } // where the car is
  get door() { return this.live ? mid(...TIMES.open, this.t) * (1 - mid(...TIMES.shut, this.t)) : 0; } // 1 open, 0 shut
  get outside() { return this.live ? 1 - mid(3.5, 4.7, this.t) : 0; } // for the light
  // moves the camera. It is given as the game has it, for a car that stands at 0,0,0
  view(pos, quat, tall) {
    if (!this.live) return; const t = this.t, early = t < TIMES.swap, W = this.way; let x = this.x, z = 0, y = 0, ys = 0, xs = 0, zs = 0;
    if (W) { const f = W.floor || (() => 0); let o = W.at(-this.run - this.hx - this.half - GAP); xs = o.x; zs = o.z; ys = f(xs, zs); o = W.at(x); x = o.x; z = o.z; y = f(x, z); if (early) { pos.x -= xs; pos.z -= zs; } else ys = y = 0; }
    const u = early ? W ? 1 - mid(.05, 2.55, t) : 1 - mid(.2, 1.9, t) : mid(4.5, TIMES.end, t); if (!this.side) this.side = W && early ? (Math.abs(zs) > 4 ? -Math.sign(zs) : pos.z < 0 ? -1 : 1) : this.out && pos.z < 0 ? -1 : 1; const s = this.side, far = tall ? 1.55 : 1, a = W ? mid(1.6, 3.2, t) : mid(1.5, 3, t);
    P.set(-this.hx - (this.half * 2 + 13.5 - t * 1.2) * far, 3 * (tall ? 1.15 : 1), s * (8 - t * .7)); T.set(tall ? x + this.half * 1.5 : -this.hx - 4.5 + t, 1.9, 0); if (W) { const e = 1 - mid(1.2, 2.5, t); T.x += (x - T.x) * e; T.z = z * e; T.y += (y - .3) * e; } // on a longer way the camera first watches the car
    { // behind the car: far enough back, up and to the side that the gate can be seen beside it, and close behind it when it is the camera's turn to go through
      const big = this.half > 3.5, c = mid(2.8, 4.3, t), to = (p, q) => p + (q - p) * c, near = Math.min(tall ? 7 : big ? 5 : 4.4, this.hx - this.half - .9); P2.set(x - this.half - to(big ? 12 : 9, near), y + to(big ? 6 : 4, big ? 3.6 : 2.5), z + s * to(tall ? 2 : big ? 6.5 : 4.5, tall ? .5 : 1.1)); } P.lerp(P2, a); P2.set(x + this.half * .6, y + 1.35, z); T.lerp(P2, a);
    if (u > 0) { // between the shot and the game's own camera: round the car, never through it
      T2.set(0, 0, -1).applyQuaternion(quat); T2.multiplyScalar(Math.max(1, -pos.dot(T2))).add(pos); P2.copy(pos); const most = -this.hx - 1 - x; if (early && !W && P2.x > most && Math.abs(P2.z) < 14) { const k = Math.max(.3, most / P2.x); P2.x *= k; P2.z *= k; P2.y = T2.y + (P2.y - T2.y) * k; } // not inside the house yet
      const a0 = Math.atan2(P.z - z, P.x - x), r0 = Math.hypot(P.x - x, P.z - z), w = a0 + wrap(Math.atan2(P2.z, P2.x) - a0) * u, c = Math.cos(w), r = Math.min(r0 + (Math.hypot(P2.x, P2.z) - r0) * u, !early && c < 0 ? Math.max(r0, (this.hx - .8) / -c) : 1e9); /* not back out through the front wall */ T2.x += x; T2.z += z; T2.y += y - ys; P2.y += y - ys; P.set(x + c * r, P.y + (P2.y - P.y) * u, z + Math.sin(w) * r); T.lerp(T2, u); if (early) { const over = P.x + this.hx + .8; if (over > 0) P.x -= over * (W ? 1 - u : 1); } } // it stays outside, but starts exactly where the game's camera is
    if (W && W.floor && P.x < -this.hx) P.y = Math.max(P.y, W.floor(P.x, P.z) + 1.3);
    LOOK.lookAt(P, T, UP); quat.setFromRotationMatrix(LOOK); pos.copy(P);
  }
}
