import * as THREE from 'three';
import { height, inland, surface } from './terrain.js';
// The last seconds of driving, played back with film cameras. Everything that moved is recorded 30 times a second into buffers that are reused.
const HZ = 30, N = 360, CARS = 9, HERD = 64, CF = 16, HF = 10, lerp = (a, b, t) => a + (b - a) * t, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export class Replay {
  constructor(o) { this.o = o; this.f = []; this.i = 0; this.n = 0; this.t = 0; this.acc = 0; this.ev = []; this.on = false; this.base = null; this.qa = new THREE.Quaternion(); this.qb = new THREE.Quaternion(); this.P = new THREE.Vector3(); this.T = new THREE.Vector3(); this.fov = 40; }
  clear() { this.n = 0; this.i = 0; this.ev = []; this.t = 0; this.acc = 0; this.base = JSON.stringify(this.o.dmg()); this.crash = null; }
  note(e) { if (!this.on) { e.t = this.t; if (e.k !== 'smash') e.D = JSON.stringify(this.o.dmg()); e.hp = this.o.hp(); this.ev.push(e); } }
  get length() { return Math.max(0, this.n - 1) / HZ; }
  put(f, car, life, hp) {
    const a = f.a, { p, q, v } = car; a.set([p.x, p.y, p.z, q.x, q.y, q.z, q.w, v.x, v.y, v.z, car.rpm, car.gear, car.steer, car.thr, car.brake, car.slip, +car.ground, +car.rev, hp]); car.wheels.forEach((w, i) => { a[20 + i * 2] = w.comp; a[21 + i * 2] = w.spin; f.s[i] = w.surf; });
    f.nc = Math.min(CARS, life.cars.length); for (let i = 0; i < f.nc; i++) { const c = f.cr[i] = life.cars[i], k = i * CF; f.c[k] = c.x; f.c[k + 1] = c.y; f.c[k + 2] = c.z; f.c[k + 3] = c.a; f.c[k + 4] = c.bend; f.c[k + 5] = c.hit; f.c[k + 6] = +!!c.brake; f.c[k + 7] = c.roll; f.c[k + 8] = c.lift + c.hop; f.c[k + 9] = c.nd; f.c[k + 10] = c.spin || 0; f.c[k + 11] = c.kap || 0; f.c[k + 12] = c.lean || 0; f.c[k + 13] = c.dive || 0; f.c[k + 14] = (c.py ?? c.y) - c.y; f.c[k + 15] = c.pz || 0; }
    let n = 0; for (const h of life.herd) { if (n >= HERD || Math.abs(h.x - p.x) > 80 || Math.abs(h.z - p.z) > 80) continue; f.hr[n] = h; const k = n++ * HF; f.h[k] = h.x; f.h[k + 1] = h.y ?? 0; f.h[k + 2] = h.z; f.h[k + 3] = h.a; f.h[k + 4] = h.ph; f.h[k + 5] = h.amp; f.h[k + 6] = h.leap || 0; f.h[k + 7] = h.v; f.h[k + 8] = h.gait || 0; f.h[k + 9] = h.look || 0; } f.nh = n; return f;
  }
  frame() { return { a: new Float64Array(20 + 16), s: [], c: new Float64Array(CARS * CF), cr: [], nc: 0, h: new Float64Array(HERD * HF), hr: [], nh: 0 }; }
  record(dt, car, life, hp) {
    this.t += dt; if ((this.acc += dt) < 1 / HZ - .001) return; this.acc = Math.max(0, Math.min(this.acc - 1 / HZ, 1 / HZ)); const f = this.f[this.i] || (this.f[this.i] = this.frame()); this.put(f, car, life, hp); f.t = this.t; this.i = (this.i + 1) % N; this.n = Math.min(N, this.n + 1);
    const t0 = this.at(0).t; while (this.ev.length && this.ev[0].t < t0) { const e = this.ev.shift(); if (e.D) this.base = e.D; }
  }
  at(k) { return this.f[(this.i - this.n + k + N * 2) % N]; }
  start(car, life) { // returns false when there is too little to show
    if (this.n < 45 || this.on) return false; this.now = this.put(this.now || this.frame(), car, life, this.o.hp()); this.keep = { cars: life.cars, herd: life.herd, om: car.om.clone(), wh: car.wheels.map(w => [w.u, w.on]) }; this.on = true; this.k = 0; this.e = 0; this.pt = this.at(0).t; this.end = this.at(this.n - 1).t; this.shotT = 0; this.shot = null; this.rest = 0; this.o.dress(this.base); this.o.restore(this.ev.filter(e => e.ids).flatMap(e => e.ids)); this.show(car, life, this.at(0), this.at(0), 0); return true;
  }
  show(car, life, A, B, t) {
    const a = A.a, b = B.a; car.p.set(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)); car.q.copy(this.qa.set(a[3], a[4], a[5], a[6]).slerp(this.qb.set(b[3], b[4], b[5], b[6]), t)).normalize(); car.v.set(lerp(a[7], b[7], t), lerp(a[8], b[8], t), lerp(a[9], b[9], t)); car.rpm = lerp(a[10], b[10], t); car.gear = a[11]; car.steer = lerp(a[12], b[12], t); car.thr = a[13]; car.brake = a[14]; car.slip = lerp(a[15], b[15], t); car.ground = !!a[16]; car.rev = !!a[17]; this.hp = a[18];
    car.wheels.forEach((w, i) => { w.comp = lerp(a[20 + i * 2], b[20 + i * 2], t); w.spin = lerp(a[21 + i * 2], b[21 + i * 2], t); w.surf = A.s[i]; }); car.axes();
    const near = (R, n, x, i) => R[i] === x ? i : R.indexOf(x) < n ? R.indexOf(x) : -1; life.cars = []; for (let i = 0; i < A.nc; i++) { const c = A.cr[i], j = near(B.cr, B.nc, c, i), k = i * CF, m = (j < 0 ? i : j) * CF, C = j < 0 ? A.c : B.c; c.x = lerp(A.c[k], C[m], t); c.y = lerp(A.c[k + 1], C[m + 1], t); c.z = lerp(A.c[k + 2], C[m + 2], t); c.a = A.c[k + 3] + wrap(C[m + 3] - A.c[k + 3]) * t; c.bend = A.c[k + 4]; c.hit = A.c[k + 5]; c.brake = !!A.c[k + 6]; c.roll = lerp(A.c[k + 7], C[m + 7], t); c.lift = lerp(A.c[k + 8], C[m + 8], t); c.hop = 0; c.nd = A.c[k + 9]; c.spin = A.c[k + 10] + wrap(C[m + 10] - A.c[k + 10]) * t; c.kap = lerp(A.c[k + 11], C[m + 11], t); c.lean = lerp(A.c[k + 12], C[m + 12], t); c.dive = lerp(A.c[k + 13], C[m + 13], t); c.py = c.y + lerp(A.c[k + 14], C[m + 14], t); c.pz = lerp(A.c[k + 15], C[m + 15], t); life.cars.push(c); }
    life.herd = []; for (let i = 0; i < A.nh; i++) { const h = A.hr[i], j = near(B.hr, B.nh, h, i), k = i * HF, m = (j < 0 ? i : j) * HF, C = j < 0 ? A.h : B.h; h.x = lerp(A.h[k], C[m], t); h.y = lerp(A.h[k + 1], C[m + 1], t); h.z = lerp(A.h[k + 2], C[m + 2], t); h.a = A.h[k + 3] + wrap(C[m + 3] - A.h[k + 3]) * t; h.ph = lerp(A.h[k + 4], C[m + 4], t); h.amp = A.h[k + 5]; h.leap = A.h[k + 6]; h.gait = lerp(A.h[k + 8], C[m + 8], t); h.look = lerp(A.h[k + 9], C[m + 9], t); life.herd.push(h); }
  }
  // the next big hit decides where time slows down
  get hit() { for (const e of this.ev) if (e.S > .22 && this.pt > e.t - .45 && this.pt < e.t + .8) return e; return null; }
  advance(dt, car, life) { // moves the playback and returns how much game time passed
    const want = this.hit ? .28 : 1; this.sp = lerp(this.sp ?? 1, want, 1 - Math.exp(-dt * 9)); const d = dt * this.sp, last = this.pt >= this.end; if (last) { this.rest += dt; if (this.rest > .7) return -1; return 0; } this.pt = Math.min(this.end, this.pt + d);
    while (this.k < this.n - 2 && this.at(this.k + 1).t <= this.pt) this.k++; const A = this.at(this.k), B = this.at(this.k + 1); this.show(car, life, A, B, clamp((this.pt - A.t) / Math.max(1e-4, B.t - A.t), 0, 1));
    while (this.e < this.ev.length && this.ev[this.e].t <= this.pt) { const e = this.ev[this.e++]; if (e.D) this.o.dress(e.D); this.o.act(e); } return d;
  }
  get part() { const t0 = this.at(0).t; return clamp((this.pt - t0) / Math.max(.1, this.end - t0), 0, 1); }
  stop(car, life) {
    if (!this.on) return; const f = this.now; this.show(car, life, f, f, 0); life.cars = this.keep.cars; life.herd = this.keep.herd; for (const c of life.cars) { const o = c.col; o.x = c.x; o.y = c.y; o.z = c.z; o.ca = Math.cos(c.a); o.sa = Math.sin(c.a); } car.om.copy(this.keep.om); car.wheels.forEach((w, i) => { [w.u, w.on] = this.keep.wh[i]; }); this.on = false; this.sp = 1;
    this.o.dress(JSON.stringify(this.o.dmg())); this.o.restore(null, this.ev.filter(e => e.ids).flatMap(e => e.ids));
  }
  /* ---------- film cameras ---------- */
  later(s) { const t = Math.min(this.end, this.pt + s); let k = this.k; while (k < this.n - 1 && this.at(k).t < t) k++; return this.at(k).a; }
  camera(dt, car, clear, tall) { // fills P (eye) and T (target) in world space, and fov
    this.shotT -= dt; const h = this.hit; if (this.shotT <= 0 || h && this.seen !== h) { const side = Math.random() < .5 ? -1 : 1, prev = this.shot?.k; this.seen = h || this.seen; let k = h ? 'side' : ['side', 'air', 'wheel', 'front', 'chase'].filter(x => x !== prev)[(Math.random() * 4) | 0]; const s = this.shot = { k, side, t: 0, a: Math.random() * 6.28 }; this.shotT = h ? 3.6 : 2.6 + Math.random() * 1.2; this.cut = true;
      if (k === 'side') { const L = car.spec.len, w = this.later(h ? (h.t - this.pt) : 1.1), v = Math.hypot(w[7], w[9]), ux = v > 1 ? w[7] / v : car.F.x, uz = v > 1 ? w[9] / v : car.F.z; s.k = 'air'; for (const q of [side, -side]) for (const d of [5.5 + L * 1.5, 9 + L * 1.5]) { const x = w[0] - uz * q * d + ux * 2, z = w[2] + ux * q * d + uz * 2; if (s.k === 'air' && clear(x, z) && inland(x, z) > 1) { s.k = 'side'; s.x = x; s.z = z; s.y = height(x, z) + (h ? 1.7 : 1.1); } } } }
    const s = this.shot, L = car.spec.len / 2.2, { x, y, z } = car, fx = Math.cos(car.a), fz = Math.sin(car.a); s.t += dt; const P = this.P, T = this.T; T.set(x, y + .7 * tall, z); let fov = 42;
    if (s.k === 'side') { P.set(s.x, s.y, s.z); fov = clamp(2 * Math.atan(3.6 * L / Math.max(4, P.distanceTo(T))) * 57.3, 14, 62); }
    else if (s.k === 'air') { const a = s.a + s.t * .22; P.set(x + Math.cos(a) * 15 * L, y + 9 * L, z + Math.sin(a) * 15 * L); }
    else if (s.k === 'wheel') { const w = car.geo.hw + 1.15, o = -.4 * L; P.set(x + fx * o - fz * w * s.side, y + .62 * tall, z + fz * o + fx * w * s.side); T.set(x + fx * 4.5 * L - fz * .55 * s.side, y + .45, z + fz * 4.5 * L + fx * .55 * s.side); fov = 66; }
    else { const d = s.k === 'front' ? 6.2 * L : -6.6 * L, w = 1.7 * s.side; P.set(x + fx * d - fz * w, y + 1.0 + .5 * tall, z + fz * d + fx * w); T.x += fx * (s.k === 'front' ? .6 : 3); T.z += fz * (s.k === 'front' ? .6 : 3); fov = 52; }
    P.y = Math.max(P.y, surface(P.x, P.z) + .45); this.fov = fov; return this.cut ? (this.cut = false, true) : false;
  }
}
