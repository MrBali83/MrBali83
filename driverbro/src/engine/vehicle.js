import { Vector3 as V3, Quaternion } from 'three';
// Rigid-body car on four, six or eight independent wheels. Units: metres, seconds, tonnes, kN.
// Body frame: x forward, y up, z right. Tyres are stronger than real ones so that one finger on a small screen can steer.
//
// new Vehicle(world), then setup(spec, geo) and every step pilot(dt, tx, tz, go) (drive to a point) or manual(dt, { gas, brake, steer }), and step(dt).
// world: { ground(x, z, yRef, out) -> out {y, nx, ny, nz, s}, height(x, z), wall(x, z, y) or null, cols() -> [{x, z, r, h, ...}], smash(col, vehicle, speed), nudge(col, n, share, speed) (optional: touched, but not hard enough to break), open(x, z) (optional: may a stuck car be put here) }
//        lean(wall, vehicle, speed, dt) (optional: the body pushes against what wall() gave back; the world may break it)
// spec:  { vmax top speed on asphalt, acc pull in first gear, first (optional: speed at the red line in first gear as a share of vmax), turn, phys }. geo: { wheels: [[x, y, z, r]] one per axle, x0, x1, hw }
// spec.phys: br brake strength, rg grip of the rear tyres against the front (above 1 the nose pushes wide first, below 1 the tail comes round),
// m mass, ff share of weight on the front axle, hc centre of mass height, h roof height, sag static spring travel, z damping, mu tyre grip,
// drift how far the rear tyres let go under power in a bend, 0 (never) to 1, on: grip of this car's tyres on single surfaces, { mud: 1.2 },
// soft how much loose ground slows it down at speed (1 a road car, less with big tyres), lat how much cornering leans the body, drive 'f' 'r' or '4', gears, lock differential lock, pk rpm of peak torque, turbo, steer speed of the steering, aero downforce at 40 m/s as a share of the weight, aids: abs, tc, esc
export const G = 18;
// grip, rolling drag, slip at which the tyre peaks
export const SURF = { sand: [1, .022, .20], wet: [.90, .022, .16], damp: [.64, .024, .17], snow: [.37, .045, .26], water: [.62, .10, .22], deck: [1.18, .010, .11], road: [1.20, .011, .13], wroad: [.70, .012, .15], gravel: [1.06, .020, .17], mud: [.48, .050, .24] };
export const ROUGH = { sand: .011, damp: .009, wet: .004, road: .0015, wroad: .0015, snow: .006, gravel: .008, mud: .007 };
export const SOFT = { sand: .0007, snow: .0018, damp: .0006, wet: .0004, gravel: .0006, mud: .0020 }; // extra rolling drag per m/s: loose ground eats speed
export const LOOSE = { sand: .13, snow: .10, damp: .05, wet: .04, gravel: .06, mud: .15 }; // how much loose ground pushes back against a sliding tyre
export const SINK = { sand: .10, mud: .15, snow: .10, damp: .06, wet: .05, gravel: .03 }; // how deep a wheel that keeps spinning digs itself in, metres
const SLIDE = .62; // the angle at which a power slide stops growing, radians
const HOT = { road: 1, deck: 1 };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const tyre = s => Math.sin(1.42 * Math.atan(1.95 * s)); // rises to 1 near s=1, then falls slowly as the tyre slides
const T = Array.from({ length: 12 }, () => new V3()), Q1 = new Quaternion();
const on0 = c => c.on > 1 ? 1 : 0;
export const turnOf = (axle, axles) => axle === 0 ? 1 : axle === 1 && axles > 3 ? .62 : 0; // how much an axle follows the steering wheel: with four axles the second one steers too
export const LIMP = 25 / 5.04; // m/s: all that a blown engine still gives (mech.blown = 1), 25 km/h on the speedometer. A game with another scale sets car.limp
export const freshMech = () => ({ blown: 0, engine: 0, rad: 0, trans: 0, brake: 0, steer: 0, align: 0, susp: Array(8).fill(0), tyre: Array(8).fill(0), gone: Array(8).fill(0), rub: Array(8).fill(0) }); // gone: this wheel was torn off, the car stands on the stub of its axle

export class Vehicle {
  constructor(world) { // world: { ground(x,z,yRef,out), cols(), walls() }, hooks: onHit, onLand
    this.world = world; this.p = new V3(0, 5, 0); this.v = new V3(); this.q = new Quaternion(); this.om = new V3(); this.c = new V3(); this.F = new V3(1, 0, 0); this.U = new V3(0, 1, 0); this.R = new V3(0, 0, 1);
    this.wheels = []; this.steer = 0; this.gear = 1; this.shift = 0; this.rpm = 0; this.boost = 0; this.temp = .5; this.hot = 0; this.thr = 0; this.brake = 0; this.hb = 0; this.ground = true; this.air = 0; this.t = 0; this.stuck = 0; this.back = 0; this.rev = this.kept = false; this.ahead = 0; this.over = 0; this.slip = this.slide = this.beta = 0; this.pin = { x: 0, z: 0, t: 0 }; this.tries = 0; this.mech = freshMech(); this.gale = { x: 0, z: 0 }; /* the wind, m/s */ this.aids = true; this.power = 1; this.flap = 0; this.g = { y: 0, nx: 0, ny: 1, nz: 0, s: 'sand' };
  }
  setup(spec, geo) { // geo: { wheels: [[x, y, z, r]...] one per axle, x0, x1, hw }
    const s = this.s = spec.phys; this.spec = spec; this.geo = geo; const ref = this.ref(new V3()), ax = geo.wheels, n = ax.length; this.m = s.m;
    const cx = n === 2 ? ax[1][0] + (ax[0][0] - ax[1][0]) * s.ff : ax.reduce((a, w) => a + w[0], 0) / n; this.c.set(cx, s.hc, 0);
    const L = geo.x1 - geo.x0, W = geo.hw * 2, H = s.h; this.I = new V3(s.m * (H * H + W * W) / 12 * 1.15, s.m * (L * L + W * W) / 12, s.m * (L * L + H * H) / 12);
    this.wheels = []; ax.forEach(([x, y, z, r], i) => { const load = n === 2 ? (i === 0 ? s.ff : 1 - s.ff) / 2 : 1 / (2 * n); for (const q of [-1, 1]) { const N0 = s.m * G * load, k = N0 / s.sag; this.wheels.push({ x: x - cx, y: y - s.hc, z: q * z, r, side: q, axle: i, front: i === 0 || i === 1 && n > 3, turn: turnOf(i, n), N0, k, d: 2 * s.z * Math.sqrt(k * s.m * load), comp: s.sag, N: N0, u: 0, lag: 0, deep: 0, dig: 0, heat: 0, spin: 0, on: true, sx: 0, sy: 0, drive: s.drive === '4' || (s.drive === 'f') === (i === 0), surf: 'sand', px: 0, pz: 0, py: 0 }); } });
    this.nd = this.wheels.filter(w => w.drive).length; this.lf = ax[0][0] - cx; this.lr = cx - ax[n - 1][0];
    // speed at the red line in each gear
    const top = spec.vmax * 1.12, first = spec.vmax * (spec.first || .30); this.S = [first, ...Array.from({ length: s.gears }, (_, i) => first * (top / first) ** (i / (s.gears - 1)))]; this.S[0] = Math.max(first, spec.vmax * .17); this.Fmax = s.m * spec.acc * 1.18;
    this.kd = (this.Fmax * this.S[1] / this.S[s.gears] * this.curve(1 / 1.12) - s.m * G * SURF.road[1]) / spec.vmax ** 2;
    const x0 = geo.x0 - cx, x1 = geo.x1 - cx, w = geo.hw, lo = Math.min(.36, s.hc * .7) - s.hc, up = s.h - s.hc, mid = s.h * .55 - s.hc; this.hull = []; for (const z of [-w, w]) this.hull.push([x0, lo, z], [x1, lo + (n > 2 ? .42 : 0), z], [x0, mid, z], [x1, mid, z], [x0 * .55, up, z * .72], [x1 * (n > 2 ? .9 : .22), up, z * .72]); this.x0 = x0; this.x1 = x1;
    this.gear = 1; this.setRef(ref.x, ref.y, ref.z);
  }
  curve(r) { const s = this.s; return clamp(1 - 1.5 * (r - s.pk) ** 2 * (r > s.pk ? 1.4 : 1), 0, 1) * (r > 1.02 ? Math.max(0, 1 - (r - 1.02) * 12) : 1); }
  axes() { this.F.set(1, 0, 0).applyQuaternion(this.q); this.U.set(0, 1, 0).applyQuaternion(this.q); this.R.set(0, 0, 1).applyQuaternion(this.q); }
  ref(o) { return o.copy(this.c).applyQuaternion(this.q).negate().add(this.p); }
  setRef(x, y, z) { this.p.copy(this.c).applyQuaternion(this.q).add(T[0].set(x, y, z)); }
  get x() { return this.ref(T[1]).x; } set x(v) { this.p.x += v - this.x; } get y() { return this.ref(T[1]).y; } set y(v) { this.p.y += v - this.y; } get z() { return this.ref(T[1]).z; } set z(v) { this.p.z += v - this.z; }
  get vx() { return this.v.x; } set vx(v) { this.v.x = v; } get vy() { return this.v.y; } set vy(v) { this.v.y = v; } get vz() { return this.v.z; } set vz(v) { this.v.z = v; }
  get a() { return Math.atan2(this.F.z, this.F.x); } set a(v) { const r = this.ref(new V3()); this.q.setFromAxisAngle(T[1].set(0, 1, 0), -v); this.om.set(0, 0, 0); this.axes(); this.setRef(r.x, r.y, r.z); for (const w of this.wheels) w.comp = this.s.sag; }
  get w() { return -this.om.y; } set w(v) { this.om.set(0, -v, 0); }
  // after a broken number: everything that carries over from step to step starts afresh, so that one bad step can never spoil the next
  sane() { const ok = (k, v) => { if (!Number.isFinite(this[k])) this[k] = v; }; this.boost = this.rpm = this.shift = this.twist = this.slip = this.slide = this.beta = this.burn = this.air = 0; ok('temp', .5); ok('t', 0); ok('m', this.s.m); ok('park', 0); ok('power', 1); ok('flap', 0); ok('vyIn', 0); this.rest = null; this.axes(); for (const k of ['x', 'z']) if (!Number.isFinite(this.gale[k])) this.gale[k] = 0; for (const w of this.wheels) { w.comp = w.deep = 0; w.N = 0; w.on = false; if (!Number.isFinite(w.spin)) w.spin = 0; } }
  stop() { this.v.set(0, 0, 0); this.om.set(0, 0, 0); this.gear = 1; this.steer = this.thr = this.brake = this.hb = 0; this.stuck = this.back = this.over = this.ahead = 0; this.rev = this.kept = false; this.hot = this.slide = this.beta = 0; for (const w of this.wheels) { w.u = w.lag = w.dig = w.heat = 0; w.sx = w.sy = 0; } }
  // world-space inverse inertia applied to a torque
  inv(t, o) { Q1.copy(this.q).conjugate(); o.copy(t).applyQuaternion(Q1); o.x /= this.I.x; o.y /= this.I.y; o.z /= this.I.z; return o.applyQuaternion(this.q); }
  velAt(r, o) { return o.crossVectors(this.om, r).add(this.v); }
  impulse(j, r) { this.v.addScaledVector(j, 1 / this.m); this.om.add(this.inv(T[2].crossVectors(r, j), T[3])); }
  // effective inverse mass at r along n
  em(r, n) { T[4].crossVectors(r, n); this.inv(T[4], T[5]); T[6].crossVectors(T[5], r); return 1 / this.m + T[6].dot(n); }

  // how much of the wished turn a sliding car still takes: from 24 degrees on the driver steers against the slide
  ease(st) { return this.s.drift ? 1 - clamp((-(this.beta || 0) * Math.sign(st) - .42) * 3, 0, 1.3) : 1; }
  /* ---- one finger -> wheel, throttle, brake, handbrake ---- */
  pilot(dt, tx, tz, go) {
    this.hold = false;
    const { F, v } = this, fl = Math.hypot(F.x, F.z) || 1, fx = F.x / fl, fz = F.z / fl, vf = v.x * fx + v.z * fz, vl = -v.x * fz + v.z * fx, sp = Math.hypot(v.x, v.z), w = -this.om.y, muG = this.s.mu * G;
    let thr = 0, brk = 0, hb = 0, st = this.steer * (1 - clamp((sp - .25) * dt * 4, 0, 1)); if (this.back > 0) this.back -= dt;
    if (go) {
      const dist = Math.hypot(tx, tz), e = wrap(Math.atan2(tz, tx) - this.a), ae = Math.abs(e); this.err = e;
      // reverse goes in only from a standstill with the finger behind the car. It stays in as long as that finger is down (kept): only a finger that is
      // clearly moved to the front, with the car at rest for .8 s, or a new press, gives first gear again
      if (sp < .9 && this.back <= 0) { if (!this.rev && ae > 1.9 && dist > 2.2) { this.rev = this.kept = true; this.ahead = 0; } else if (this.rev && !this.kept && ae < 1.5) this.rev = false; else if (this.rev && this.kept) { this.ahead = ae < .9 && dist > 2.2 ? this.ahead + dt : 0; if (this.ahead > .8) this.rev = this.kept = false; } }
      if (this.rev) {
        const er = wrap(e - Math.PI), front = Math.abs(er) > (this.kept ? 2.24 : 1.75); st = clamp(-er * 1.5, -.6, .6); this.stuck = 0;
        if (dist < 2.2 || front) brk = front ? .9 : .5; else if (-vf > 9) thr = 0; else thr = -clamp((dist - 1.5) / 9, .4, 1) * (1 - .3 * clamp(Math.abs(er), 0, 1));
      } else if (dist > 2.2) {
        const lim = Math.min(this.spec.turn, muG / Math.max(sp, 4) * 1.15 * (1 - .3 * this.s.drift * this.slide || 1)), want = clamp(e * 3.4, -lim, lim) * this.ease(e);
        if (this.back > 0) { thr = -.8; st = clamp(-e * 1.4, -.6, .6); if (vf > 2) { brk = 1; thr = 0; } }
        else {
          const bf = Math.atan2(vl + w * this.lf, Math.max(Math.abs(vf), 2.5)), slow = clamp(sp / 6, 0, 1); st = clamp(bf + clamp((want - w) * .55 + want * .05, -.30, .30), -.62, .62) * slow + clamp(e * 1.3, -.62, .62) * (1 - slow);
          thr = clamp((dist - 1.5) / 9, .35, 1); const k = clamp((ae - .45) / 1.1, 0, 1), vt = this.spec.vmax * (1 - k) + (this.s.m > 5 ? 8 : 12.5) * k; if (sp > vt + 1.5) { thr = 0; brk = clamp((sp - vt) / 9, 0, 1); } else thr *= 1 - .35 * k;
          if (ae > 1.25 && sp > 9 && this.s.m < 5) { hb = .3; brk *= .4; } // flick the tail round for tight turns
          this.stuck = Math.abs(vf) < .45 && this.ground ? this.stuck + dt : 0; if (this.stuck > .8) { this.tries = this.t - (this.tried ?? -9) < 6 ? Math.min(this.tries + 1, 4) : 0; this.back = 1.1 + this.tries * .5; this.tried = this.t + this.back; this.stuck = 0; } // back out further each time
        }
      } else brk = .5;
    } else { brk = sp > 1 ? .30 : .8; this.stuck = 0; this.back = 0; this.kept = false; if (sp < .9) this.rev = false; if (this.cruise) { brk = 0; st = clamp(Math.atan2(vl + w * this.lf, Math.max(Math.abs(vf), 2.5)) - w * .55, -.3, .3); } } // cruise control: no finger means straight on
    if (this.cruise) thr = Math.min(thr, 0);
    this.controls(dt, st, thr, brk, hb, go, Math.hypot(tx, tz) > 4);
  }
  /* ---- two hands: pedals and a wheel. gas and brake 0..1, steer -1..1 ---- */
  // lever: the handbrake, 0..1, locks the rear wheels (not `hand`: that is the finger on the wheel in pads.js, and games pass the pads as they are). The brake stops the car; held on from a standstill it reverses, until the car stands still again.
  manual(dt, { gas, brake, steer, lever = 0 }) { const hand = lever > 0 ? Math.min(1, lever) : 0;
    const { F, v } = this, fl = Math.hypot(F.x, F.z) || 1, fx = F.x / fl, fz = F.z / fl, vf = v.x * fx + v.z * fz, vl = -v.x * fz + v.z * fx, sp = Math.hypot(v.x, v.z), w = -this.om.y; let thr = 0, brk = 0, st; this.back = this.stuck = 0; this.err = 0; this.hold = gas > .5 && brake > .3 && sp < 4 && !this.rev; // both pedals from a standstill: a burnout
    if (sp < .9) { if (gas > .5 && brake > .3) this.rev = false; else if (!this.rev && brake > .1 && gas < .1) this.rev = true; else if (this.rev && brake < .1) this.rev = false; }
    if (this.rev) { if (gas > .1) brk = gas; else if (-vf < 9) thr = -brake * .8; st = steer * .6; }
    else {
      thr = brake > .1 && !this.hold ? 0 : gas; brk = this.hold ? 0 : brake; if (!thr && !brk) brk = sp < .8 ? 1 : .04; // it rolls out, and does not creep downhill
      const lim = Math.min(this.spec.turn, this.s.mu * G / Math.max(sp, 4) * 1.15 * (1 - .3 * this.s.drift * this.slide || 1) * (1 + .3 * (this.s.wild || 0) * (gas > .7 ? 1 : 0))), want = steer * lim * this.ease(steer), bf = Math.atan2(vl + w * this.lf, Math.max(Math.abs(vf), 2.5)), slow = clamp(sp / 6, 0, 1); st = clamp(bf + clamp((want - w) * .55 + want * .05, -.30, .30), -.62, .62) * slow + steer * .6 * (1 - slow);
    }
    this.controls(dt, st, hand ? 0 : thr, brk, hand, gas > .1 || brake > .1, true);
  }
  controls(dt, st, thr, brk, hb, go, pushing) { // the wheel and pedals move at their own speed; damage pulls at them
    if (this.park > .3) { this.hold = pushing = false; this.stuck = this.back = 0; } // parking brake on (see airbrake.js): it does not try to break free
    if (this.off) { thr = 0; this.rev = this.hold = pushing = false; this.stuck = this.back = 0; if (this.v.length() < .8) brk = Math.max(brk, .8); } // engine switched off (see ignition.js): it stands still by itself
    const cr = this.cruise; if (cr && !this.rev && thr >= 0) { if (brk < .1) brk = thr > cr.thr ? 0 : cr.brk; thr = brk > 0 ? 0 : Math.max(thr, cr.thr); } // see cruise.js
    const { mech } = this, sp = Math.hypot(this.v.x, this.v.z), k = this.pin; if (!go || Math.hypot(this.p.x - k.x, this.p.z - k.z) > 3) { k.x = this.p.x; k.z = this.p.z; k.t = 0; } else if (pushing) k.t += dt;
    st += mech.align * .22 * Math.min(1, sp / 8) + mech.steer * .10 * Math.sin(this.t * 7) * Math.min(1, sp / 10);
    const rate = this.s.steer * (1 - .75 * mech.steer) * dt; if (!Number.isFinite(st)) st = 0; this.steer += clamp(st - this.steer, -rate, rate); this.thr += (thr - this.thr) * Math.min(1, dt * 9); this.brake += (brk - this.brake) * Math.min(1, dt * 12); this.hb = hb > 0 ? Math.min(1, hb) : 0;
  }

  step(dt, dead) {
    if (this.off) dead = true;
    this.t = (this.t || 0) + dt; this.axes(); const { p, v, om, F, U, R, s, m, mech, g } = this, S = this.S, tq = T[7].set(0, 0, 0), fo = T[8].set(0, -G * m, 0), aids = this.aids;
    const vf = v.dot(F), sp = v.length();
    /* engine and gearbox */
    const lost = mech.gone || [], out = i => lost[i] > .5, limp = this.wheels.some((w, i) => out(i)), pulls = i => !out(i) && (this.wheels[i].drive || limp); /* on a missing wheel the others all help, so a wreck can always crawl home */ let ud = 0, nu = 0; this.wheels.forEach((w, i) => { if (pulls(i)) { ud += w.u; nu++; } }); ud /= nu || 1; const rev = this.rev || this.thr < -.05, gi = rev ? 0 : this.gear, r = Math.max(0, rev ? -ud : ud) / S[gi]; /* rolling the wrong way the clutch slips: full pull, so a car that slides back down a dune can always climb again */ const gas = dead ? 0 : Math.abs(this.thr), thr = this.park ? gas * (1 - this.park) : gas;
    if (this.shift > 0) this.shift -= dt; else if (this.rev) this.gear = 1; else if (!rev) { const top = Math.max(2, s.gears - Math.floor(mech.trans * 2.4)); if (r > (thr > .6 ? .95 : .72) && (this.jack > 0 ? Math.abs(ud) : Math.abs(vf)) - Math.max(0, F.y) * G * (m > 5 ? .32 : .18) > S[gi] * .68 && this.gear < top && (r > 1.02 || this.Fmax * S[1] / S[gi + 1] * this.curve(Math.max(.22, r * S[gi] / S[gi + 1])) * Math.max(.3, thr) > m * G * (Math.max(0, F.y) * 1.25 + .04))) { /* uphill only when enough speed is left after the shift and the next gear can pull it too */ this.gear++; this.shift = (.13 + mech.trans * .5) * (m > 5 ? 1.8 : 1); this.onShift && this.onShift(); } else if (this.gear > 1 && (Math.abs(vf) < S[this.gear - 1] * .60 || this.gear > top)) { this.gear--; this.shift = .07; } }
    const miss = mech.engine > .45 && Math.sin(this.t * 31) * Math.sin(this.t * 7.3) > 1.15 - mech.engine ? 0 : 1; // misfire
    this.boost += ((s.turbo ? thr * clamp((r - .25) * 3, 0, 1) : 1) - this.boost) * Math.min(1, dt * 3.5); const tur = s.turbo ? .72 + .42 * this.boost : 1;
    let Fe = this.shift > 0 ? 0 : this.Fmax * S[1] / S[gi] * this.curve(Math.max(r, .22)) * thr * tur * (1 - .72 * mech.engine * clamp(.3 + sp / 9, 0, 1)) * miss * this.power * (this.nos ?? 1) * (rev ? m > 5 ? -1.05 : -.75 : 1); // reverse is a low gear: strong enough to climb out of a hollow backwards
    if (limp) { Fe *= clamp((11 - sp) / 4, 0, 1); if (!dead && thr > .2 && sp < 5) Fe = Math.sign(Fe || (rev ? -1 : 1)) * Math.max(Math.abs(Fe), m * 6.5 * thr * (rev ? .6 : 1)); } // on three wheels about 50 km/h is all there is
    if (mech.blown) { const top = this.limp ?? LIMP; Fe *= clamp((top - sp) / .8, 0, 1); if (sp > top + .4 && this.ground) Fe = -Math.sign(vf) * m * Math.min(4, (sp - top) * 2); }
    this.rpm += (clamp(Math.max(r, .16 + gas * .10 + (gas - thr) * .34) + (this.shift > 0 ? -.08 : 0), 0, 1.08) - this.rpm) * Math.min(1, dt * 14); if (dead) this.rpm = this.off && this.rpm < .05 ? 0 : this.rpm * Math.exp(-dt * (this.off ? 40 : 4));
    /* cooling: a holed radiator overheats, overheating wears the engine */
    let sea = 0; for (const w of this.wheels) if (w.on && w.surf === 'water') sea += 1 / this.wheels.length; // wheels in the sea: the water carries the heat away, also with a holed radiator
    const heat = this.off ? .32 : .45 + thr * .25 + mech.rad * (.35 + thr * .75) - Math.min(.12, sp * .004); this.temp += (.32 + (heat - .32) * (1 - .8 * sea) - this.temp) * dt * (.06 + .20 * sea * (1 + (this.dip || 0))); if (this.temp > 1 && !dead) mech.engine = Math.min(1, mech.engine + (this.temp - 1) * dt * .05);
    const engBrk = (1 - thr) * m * 1.1 * S[1] / S[gi];
    this.hot += (on0(this) * this.brake * Math.min(sp, 40) * (m > 5 ? .030 : .020) - this.hot * .085) * dt; const fade = 1 - clamp((this.hot - .9) * .55, 0, .38), float = 1 - .34 * clamp((sp - 19) / 13, 0, 1); // brakes that work hard get hot and weak; fast on a soaked road the tyres float
    const beta = Math.abs(vf) > 4 ? Math.atan2(v.dot(R), vf) : 0; this.beta = beta;
    // Power slide. These tyres hold about twice as much as real ones, so that one finger can steer. Under much gas in a bend, or with the handbrake, the rear tyres of a rear-wheel drive
    // let go bit by bit down to what a real tyre holds: then the torque of the engine really spins them and the tail comes round. Off the gas they bite again, a little slower
    const side = Math.abs(om.y) * sp / (G * s.mu), want = this.hb ? this.hb : !s.drift || dead || rev || this.hold ? 0 : clamp((thr - .5) / .35, 0, 1) * clamp(Math.max(side * 2.6 - .4, (Math.abs(beta) - .08) * 6), 0, 1) * clamp((sp - 2) / 4, 0, 1) * clamp((SLIDE - Math.abs(beta) - Math.max(0, om.y * Math.sign(beta)) * .10) / .20, 0, 1); /* past about 30 degrees the driver lifts a little, so a slide can be held */
    this.slide += (want - this.slide) * Math.min(1, dt * (want > this.slide ? 5 : 2.6)); const dr = s.drift || 1 /* other cars only slide on the handbrake */, bite = 1 - dr * .30 * this.slide;
    /* wheels */
    let on = 0, slip = 0, burn = 0; 
    for (let i = 0; i < this.wheels.length; i++) {
      const w = this.wheels[i], sd = mech.susp[i], sag = s.sag, tr = sag * 2.1, flat = mech.tyre[i], stub = out(i), drv = pulls(i);
      const mt = T[0].copy(F).multiplyScalar(w.x).addScaledVector(U, w.y - sag - w.r).addScaledVector(R, w.z), wx = p.x + mt.x, wz = p.z + mt.z, wy = p.y + mt.y; // tyre bottom at full droop
      this.world.ground(wx, wz, wy + sag, g); const rough = ROUGH[g.s]; if (rough) g.y += rough * (Math.sin(wx * 2.7 + Math.sin(wz * .9) * 2) * Math.sin(wz * 3.1 + 1.3) + .6 * Math.sin(wx * 7.3 + wz * 5.1)); const drop = flat * w.r * .12 + sd * sag * .75 + w.dig * (SINK[g.s] || 0) + (stub ? w.r * .80 : 0); let c = (g.y - drop - wy) * g.ny / Math.max(.35, U.x * g.nx + U.y * g.ny + U.z * g.nz); if (U.y < .2) c = 0;
      const was = w.comp; w.surf = g.s; w.gy = g.y;
      if (c <= 0) { w.comp = Math.max(0, was - dt * 2.5); w.on = false; w.N = 0; w.px = wx; w.pz = wz; w.py = wy; w.sx = w.sy = w.lag = 0; if (w.drive) w.u += (clamp(S[gi] * thr * (rev ? -1 : 1) * (this.jack > 0 ? 1.12 : .9), -40, 60) - w.u) * Math.min(1, dt * 3 * thr); w.u *= Math.exp(-dt * (this.brake * 8 + this.hb * (w.front ? 0 : 10) + .3)); w.spin += w.u / w.r * dt; continue; }
      on++; const cv = clamp((c - (was < tr - 1e-6 ? was : w.deep)) / dt, -6, 9); w.deep = c; /* deep: past the end of its travel comp stands still, the wheel does not */ w.comp = Math.min(c, tr); w.on = true; const mate = this.wheels[i ^ 1];
      let N = w.k * (1 - .45 * sd) * Math.min(c, tr) + w.d * (1 - .7 * sd) * (cv > 0 ? cv * .8 : cv * 1.15) + (c > tr ? w.k * (cv > 0 ? 7 : 2.2) * (c - tr) : 0) /* the rubber stop eats most of a hard landing, so the car does not jump back up */ + w.k * .45 * (w.comp - mate.comp); N = clamp(N, 0, w.N0 * 7); w.N = N;
      const P = T[9].set(wx, g.y, wz), rr = T[10].copy(P).sub(p), n = T[11].set(g.nx, g.ny, g.nz), [sg, roll, pk] = SURF[g.s];
      // wheel directions on the ground plane
      const ang = this.steer * w.turn + (w.front ? mech.align * .05 * w.side : 0), ca = Math.cos(ang), sa = Math.sin(ang); const fd = T[1].copy(F).multiplyScalar(ca).addScaledVector(R, sa); fd.addScaledVector(n, -fd.dot(n)).normalize(); const sd2 = T[2].crossVectors(fd, n).normalize();
      const pv = this.velAt(rr, T[3]), vx = pv.dot(fd), vy = pv.dot(sd2), den = Math.max(Math.abs(vx), 3.2), mu = s.mu * sg * (s.on && s.on[g.s] || 1) * (g.s === 'wroad' ? float : 1) * (1 - .42 * flat) * (stub ? .34 : 1) * (1 - .17 * clamp(w.heat - 1, 0, 1)) * Math.max(.6, 1.13 - .13 * N / w.N0) * (w.front ? 1 : s.rg * (stub ? 1 : bite)) * (this.hold && w.drive && !(s.drive === '4' && w.front) ? .45 : 1), D = mu * N;
      const held = this.hold && (s.drive === '4' ? w.front : !w.drive), free = this.hold && !held; let Fd = drv && !held ? Fe / (limp ? nu : this.nd) * (free ? 2.6 : 1) : 0; if (drv && !held) { const o = this.wheels[i ^ 1]; if (!out(i ^ 1)) Fd += clamp((o.u - w.u) * m * 6 * s.lock, -this.Fmax * .5, this.Fmax * .5) * .5 - Math.sign(w.u) * Math.min(engBrk / this.nd, Math.abs(w.u) * m * .05 / dt); }
      if (s.wild && w.drive && !stub && !this.hold && thr > .8 && this.gear < 3 && !rev) Fd *= 1 + s.wild * 1.3 * clamp(1.25 - sp / 9, 0, 1); // a tuned engine lights up the tyres at the start
      if (s.drift && this.slide > .02 && w.drive && !w.front && !rev && Fd > 0) Fd *= 1 + s.drift * 1.2 * this.slide; // the engine sings at high revs in a slide
      if (s.tc && aids && w.drive && !this.hold && Math.abs(w.u - vx) > den * pk * 1.5) Fd *= .35; // traction control
      const cap = m / this.wheels.length / dt * .35 * den * pk, mw = m * .035 + .012, cl = Math.min(D * 2.7, cap) / (pk * den); // cap: no tyre may overshoot in one step
      let u = (w.u + dt / mw * (Fd + cl * vx)) / (1 + dt * cl / mw); // implicit while gripping
      let Fb = this.brake * m * G * 1.5 * s.br * (w.front ? .62 : .38) / (this.wheels.length / 2) * .85 * fade * (1 - .75 * mech.brake); if (s.abs && aids && Math.abs(vx) > 2.5 && w.u / vx < 1 - pk * 1.3) Fb *= .25; // anti-lock
      if (this.hb && !w.front || held) Fb = m * G; if (this.park) Fb = Math.max(Fb, this.park * m * G * .12); if (s.esc && aids && !this.hb && w.front && Math.abs(beta) > .16 && beta * w.side > 0) Fb += m * G * .35 * Math.min(1, (Math.abs(beta) - .16) * 4); // stability control brakes the outer front wheel
      const rb = w.front && mech.rub && mech.rub[i] ? mech.rub[i] * clamp((Math.abs(this.steer) - .10) / .3, 0, 1) : 0; if (rb > .05 && Math.abs(vx) > 1) this.rasp = i + 1; Fb += (flat * .12 + sd * .05 + rb * .35) * N; const db = Fb * dt / mw; u = Math.abs(u) < db && Fb > D * .2 && Math.abs(vx) > .4 ? 0 : u - Math.sign(u) * Math.min(Math.abs(u), db * (1 / (1 + dt * cl / mw)));
      let sx = (u - vx) / den / pk, sy = w.lag += (vy / den / (pk * 1.05) - w.lag) * Math.min(1, dt * (Math.abs(vx) + 6) / (w.r * .9)), sl = Math.hypot(sx, sy); let f = sl > 1e-5 ? D * tyre(sl) / sl : D * 2.7; if (sl < 1 && f > cap) f = cap; let Fx = f * sx, Fy = -f * sy * (w.front ? 1 : 1 - dr * .50 * this.slide) * (s.wild && w.drive && !w.front && thr > .6 ? 1 - s.wild * .46 * clamp((sp - 4) / 6, 0, 1) : 1); if (Math.abs(sx) > 1) { u = w.u + dt / mw * (Fd - Fx); const b2 = Fb * dt / mw; u -= Math.sign(u) * Math.min(Math.abs(u), b2); }
      if (stub) u = 0; w.u = clamp(u, -45, 75); w.sx = sx; w.sy = sy; w.spin += w.u / w.r * dt; slip = Math.max(slip, Math.min(1.5, sl * .5) * Math.min(1, sp / 5)); if (w.drive && thr > .2) burn = Math.max(burn, clamp((Math.abs(w.u) - Math.abs(vx) - 1.6) / 7, 0, 1)); w.heat += (HOT[g.s] ? Math.min(.9, Math.max(0, sl - .8) * den * .030) : 0) * dt - w.heat * (HOT[g.s] ? .10 : .28) * dt; /* sliding on asphalt cooks the rubber, and overheated tyres grip less until they have cooled down */ const loose = LOOSE[g.s] || 0; w.dig += ((loose && sx * Math.sign(w.u) > 2 && Math.abs(vx) < 6 ? 1 : 0) - w.dig) * Math.min(1, dt * (w.dig > .02 && Math.abs(vx) > 1.5 ? 3 : .9)); if (loose) Fy -= Math.sign(vy) * Math.min(1, Math.abs(vy) * .25) * loose * N; Fx -= Math.sign(vx) * Math.min(1, Math.abs(vx)) * (roll + (SOFT[g.s] || 0) * (s.soft ?? 1) * Math.min(Math.abs(vx), 45) + w.dig * loose * .9) * N * (g.s === 'water' ? Math.min(3, sp * .2) : 1);
      // forces: spring along the normal, tyre in the plane but with a raised lever arm so the car leans without tripping over
      const fn = T[4].copy(n).multiplyScalar(N); fo.add(fn); tq.add(T[5].crossVectors(rr, fn)); const ft = T[4].copy(fd).multiplyScalar(Fx); fo.add(ft); const r2 = T[6].copy(rr).addScaledVector(U, -rr.dot(U) * .10); tq.add(T[5].crossVectors(r2, ft)); ft.copy(sd2).multiplyScalar(Fy); fo.add(ft); r2.copy(rr).addScaledVector(U, -rr.dot(U) * (1 - s.lat * 1.35)); tq.add(T[5].crossVectors(r2, ft)); w.px = P.x; w.py = P.y; w.pz = P.z;
    }
    this.on = on; const grounded = on > 1; if (grounded) { if (!this.ground && this.air > .22) this.onLand && this.onLand(this.air, this.vyIn); this.air = 0; } else { this.air += dt; this.vyIn = v.y; } this.ground = grounded; this.burn = grounded ? burn : 0; /* driven wheels that spin faster than the car moves */ this.slip = grounded ? Math.min(1, slip) : 0;
    fo.addScaledVector(v, -this.kd * sp); if (s.aero && vf > 6 && on) fo.addScaledVector(U, -s.aero * m * G * Math.min(1.3, (vf / 40) ** 2)); // wings and a flat floor press the car onto the road
    { // the wind leans on the side of the car, a little ahead of its middle and above its centre of mass: tall cars sway and drift, more at speed
      if (this.flap) { const vf2 = v.dot(F); fo.addScaledVector(F, -this.flap * .0013 * m * vf2 * Math.abs(vf2)); } // open or missing panels catch the air
      const side = (this.gale.x * R.x + this.gale.z * R.z) - v.dot(R) * .4, f = clamp(.0016 * s.h * (this.x1 - this.x0) * side * Math.abs(side) * clamp(sp / 8, 0, 1), -m * 3.2, m * 3.2); if (f) { fo.addScaledVector(R, f); tq.add(T[5].crossVectors(T[4].copy(U).multiplyScalar((s.h * .55 - s.hc) * 2.6 + .25).addScaledVector(F, (this.x1 - this.x0) * .05), T[6].copy(R).multiplyScalar(f))); } }
    if (s.drive !== 'f' && on) { const most = m * G * this.geo.hw * .07; this.twist = (this.twist || 0) + (clamp(Math.abs(Fe) * s.hc * .4, 0, most) - (this.twist || 0)) * Math.min(1, dt * 9); tq.addScaledVector(F, -this.twist); } // an engine that lies lengthways twists the body when it pulls
    if (!on && U.y > .1) { // in the air: gently line the car up with its flight path
      const want = T[0].copy(F).multiplyScalar(clamp(-v.y * .028, -.4, .4)); want.y += 1; want.normalize(); const c = T[1].crossVectors(U, want); om.addScaledVector(c, dt * 5); om.multiplyScalar(Math.exp(-dt * 1.3)); }
    v.addScaledVector(fo, dt / m); om.addScaledVector(this.inv(tq, T[0]), dt); om.multiplyScalar(Math.exp(-dt * .25)); const wl = om.length(); if (wl > 9) om.multiplyScalar(9 / wl);
    if (grounded && (Math.abs(this.thr) < .05 || this.park > .5) && sp < .7) { const k = Math.exp(-dt * 9); v.x *= k; v.z *= k; om.y *= k;
      if (sp < .12) { const a = this.rest ||= { x: this.p.x, z: this.p.z }, x = a.x - this.p.x, z = a.z - this.p.z; if (x * x + z * z > .0025) this.rest = null; else { v.x = x * 5; v.z = z * 5; } } else this.rest = null; // standing means standing: tyres do not creep down a slope. A push moves it on
    } else this.rest = null;
    if (this.jack > 0) { const h = this.held ||= { x: p.x, y: p.y, z: p.z }; v.set(0, 0, 0); om.set(0, 0, 0); p.set(h.x, h.y + this.jack, h.z); this.air = this.burn = this.slip = 0; this.ground = true; } else this.held = null; // jack: metres the game lifts the car off its wheels (support legs, a lift). It stands still, the wheels hang and spin with the gas
    p.addScaledVector(v, dt); Q1.set(om.x * dt / 2, om.y * dt / 2, om.z * dt / 2, 0).multiply(this.q); this.q.set(this.q.x + Q1.x, this.q.y + Q1.y, this.q.z + Q1.z, this.q.w + Q1.w).normalize(); this.axes();
    this.bodyHits(dt); this.obstacles(dt);
    this.over = U.y < .45 && sp < 3 && on < 3 ? this.over + dt : 0;
    if (!Number.isFinite(p.x + p.y + p.z + v.x + om.x + this.q.w)) { this.p.copy(this.safe || new V3(0, 6, 20)); this.p.y += 1; this.q.identity(); this.stop(); this.sane(); this.onFault && this.onFault(); } else if (grounded && U.y > .8) (this.safe || (this.safe = new V3())).copy(p);
  }
  upright(at) { const a = this.a, x = at ? at[0] : this.p.x, z = at ? at[1] : this.p.z; this.pin.t = 0; this.a = a; this.p.set(x, this.world.height(x, z) + this.s.hc + 1, z); this.stop(); this.axes(); }
  // wedged against things: the nearest open spot, or null when nothing holds the car (it touches nothing and is not beached on a ramp)
  wayOut() {
    const { x, z } = this.p, R = (this.x1 - this.x0) / 2, near = this.world.cols().filter(c => Math.hypot(c.x - x, c.z - z) < 36); if (this.on === this.wheels.length && !this.wheels.some(w => w.surf === 'deck') && !near.some(c => Math.hypot(c.x - x, c.z - z) < c.r + R + .8)) return null;
    const again = this.t - (this.saved ?? -99) < 25; this.saved = this.t;
    for (const gap of [3, 1]) for (let d = again ? 12 : 5; d < 28; d += 1.5) for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + d, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if ((!this.world.open || this.world.open(X, Z)) && near.every(c => Math.hypot(c.x - X, c.z - Z) > c.r + R + gap) && this.flat(X, Z, R)) return [X, Z]; }
    return null;
  }
  flat(X, Z, R) { return [[0, 0], [R, 0], [-R, 0], [0, R], [0, -R]].every(([a, b]) => { const h = this.world.height(X + a, Z + b); this.world.ground(X + a, Z + b, h + 6, this.g); return this.g.y < h + .1; }); }
  // corners of the body against the ground and the sides of ramps
  bodyHits(dt) {
    const { g } = this; for (const h of this.hull) {
      const r = T[0].copy(this.F).multiplyScalar(h[0]).addScaledVector(this.U, h[1]).addScaledVector(this.R, h[2]), x = this.p.x + r.x, y = this.p.y + r.y, z = this.p.z + r.z; const wall = this.world.wall(x, z, y); let n = T[9], pd;
      if (wall) { n.set(wall.x, 0, wall.z); pd = Math.min(wall.d, .25); } else { if (y > this.p.y + 3 && this.U.y > .5) continue; this.world.ground(x, z, y, g); pd = (g.y - y) * g.ny; if (pd <= 0) continue; n.set(g.nx, g.ny, g.nz); }
      const vn = this.velAt(r, T[1]).dot(n); if (wall && this.world.lean) this.world.lean(wall, this, Math.max(0, -vn), dt); if (vn < 0) { const j = -vn * (wall ? 1.12 : 1.04) / this.em(r, n); this.hitAt(r, n, j, -vn, wall ? 1 : .35, 'ground', .45); } this.p.addScaledVector(n, Math.min(pd, .3) * .35);
    }
  }
  hitAt(r0, n0, j, vn, soft, kind, mu) { // apply an impulse with friction and report it
    const r = T[10].copy(r0), n = T[11].copy(n0), J = new V3().copy(n).multiplyScalar(j), vt = this.velAt(r, T[1]).clone(); vt.addScaledVector(n, -vt.dot(n)); const l = vt.length(); if (l > .05) J.addScaledVector(vt, -Math.min(mu * j, l / this.em(r, vt.clone().divideScalar(l))) / l); this.impulse(J, r);
    if (l > 2.5 && Math.hypot(this.v.x, this.v.z) > 2 && kind !== 'wood' && (!this.rub || l > this.rub.v)) /* bouncing on the spot is no scrape */ this.rub = { x: this.p.x + r.x, y: this.p.y + r.y, z: this.p.z + r.z, v: l, r: r.clone(), n: n.clone(), kind }; // metal drags along something; the game takes it and sets it back to null
    if (vn > 2 && this.onHit) { Q1.copy(this.q).conjugate(); const lp = r.clone().applyQuaternion(Q1).add(this.c), ld = n.clone().applyQuaternion(Q1); this.onHit({ p: lp, d: ld, e: .5 * j * vn / this.m, j, v: vn, soft, kind }); }
  }
  // round obstacles against the car's box. A breakable one gives way once it has taken its impulse J, so heavy cars plough through.
  obstacles() {
    const fl = Math.hypot(this.F.x, this.F.z) || 1, fx = this.F.x / fl, fz = this.F.z / fl, hx = (this.x1 - this.x0) / 2, mx = (this.x1 + this.x0) / 2, hw = this.geo.hw; const cs = this.world.cols();
    for (let i = cs.length - 1; i >= 0; i--) {
      const c = cs[i]; if (!c) continue; const dx = c.x - this.p.x, dz = c.z - this.p.z, R = c.r + hx + hw + 1; if (dx * dx + dz * dz > R * R) continue; const base = c.y ?? (c.y = this.world.height(c.x, c.z)); if (this.p.y - this.s.hc * .55 > base + c.h) continue;
      if (!c.hx) { this.round(c, c.x, c.z, c.r, base, fx, fz, hx, mx, hw); continue; }
      for (const [a, b] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { // walls and other cars: a disc rolls along inside the box, next to the middle and each corner of the car
        const pr = c.pr || .2; if (pr < 0) break; // a game takes a smashed box out of the way at once with pr = -99
        const px = this.p.x + (mx + a * hx) * fx - b * hw * fz - c.x, pz = this.p.z + (mx + a * hx) * fz + b * hw * fx - c.z, u = clamp(px * c.ca + pz * c.sa, pr - c.hx, c.hx - pr), v = clamp(-px * c.sa + pz * c.ca, pr - c.hz, c.hz - pr); this.round(c, c.x + u * c.ca - v * c.sa, c.z + u * c.sa + v * c.ca, pr, base, fx, fz, hx, mx, hw); }
    }
  }
  round(c, X, Z, cr, base, fx, fz, hx, mx, hw) {
      const dx = X - this.p.x, dz = Z - this.p.z;
      const lx = dx * fx + dz * fz - mx, lz = -dx * fz + dz * fx, qx = clamp(lx, -hx, hx), qz = clamp(lz, -hw, hw); let ex = qx - lx, ez = qz - lz, d = Math.hypot(ex, ez), pen; if (!(d <= cr)) return;
      let bx = qx, bz = qz; if (d < 1e-4) { const a = hx - Math.abs(lx), b = hw - Math.abs(lz); if (a < b) { ex = -Math.sign(lx) || -1; ez = 0; pen = a + cr; bx = Math.sign(lx) * hx; } else { ex = 0; ez = -Math.sign(lz) || -1; pen = b + cr; bz = Math.sign(lz) * hw; } } else { ex /= d; ez /= d; pen = cr - d; }
      const n = T[9].set(ex * fx - ez * fz, 0, ex * fz + ez * fx), r = T[0].set((bx + mx) * fx - bz * fz, clamp(base + Math.min(c.h * .6, .75) - this.p.y, -this.s.hc * .55, .25) * .5, (bx + mx) * fz + bz * fx), vn = -this.velAt(r, T[1]).dot(n) + (c.push ? c.vx * n.x + c.vz * n.z : 0);
      if (!(vn > 0)) { if (!c.brk) this.p.addScaledVector(n, pen * .6); return; }
      const j = vn * (c.brk ? 1.05 : 1.16) / (this.em(r, n) + (c.push ? 1 / c.m : 0)); if (c.push) c.push(-n.x * j, -n.z * j, this.p.x + r.x, this.p.z + r.z, vn);
      if (c.brk) { c.load = (c.load || 0) * Math.exp((c.at - this.t) / .25 || 0) + j; c.at = this.t; } // what leans on it adds up: a heavy car that keeps pushing breaks it slowly, a light one is held
      if (c.brk && (j > c.J || c.J < .5 || c.load > c.J * 1.15)) { c.load = 0; this.hitAt(r, n, Math.min(j, c.J), vn, 2 * (c.soft ?? 1), c.kind || 'wood', .2); this.world.smash(c, this, vn); }
      else { if (c.brk && this.world.nudge) this.world.nudge(c, n, j / c.J, vn); this.hitAt(r, n, j, vn, 1, c.kind || 'rock', .4); this.p.addScaledVector(n, pen * .8); }
  }
}
