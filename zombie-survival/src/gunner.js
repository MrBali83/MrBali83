// The driver with the rocket launcher: sees a giant, leans out, puts the tube on the shoulder, follows it, fires, takes the kick and
// sits down again. Only with AUTO on. And what a rocket does where it goes off: the phone that fired it counts the damage, once.
import { RPG, blur, share } from './rocket.js';
import { KINDS } from './breaks.js';
import { ANIMALS } from './animals.js';
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), TOUGH = { wood: .62, clay: .52, snow: 1, brick: .42, concrete: .34, metal: .5 }; // how much of a building one rocket takes
export class Gunner { // G: me, car, dead, folk, run, save, ways, height, rockets, hit, stray, fell(o, x, z), wound(o, c, x, z, power), made, cols(), friends(), down(), say, noise, haptics, rnd, shake, told(kind, data), kept(), dares()
  constructor(G) { this.G = G; this.reset(); }
  reset() { this.z = null; this.up = 0; this.rest = 0; this.look = 0; this.phase = ''; this.t = 0; this.bad = 0; this.vx = this.vz = 0; this.kick = 0; this.yaw = this.bump = 0; this.was = null; this.lift = 0; }
  get has() { return this.G.save.rocket; }
  get aim() { return this.phase === 'aim' || this.phase === 'fired' ? this.z : null; } // whom the body turns to
  get busy() { return this.phase !== ''; }
  high(rel) { const { car, me } = this.G, side = rel > .30 && rel < 2.85; return side ? Math.max(0, car.y + car.s.h + .22 - (me.gy - me.up * .2 + .30)) : 0; } // how far up, so that the rocket clears the own roof
  clear(z) { // nothing in the way, nobody living near, not too close
    const { me, car, ways, folk, friends } = this.G, x = me.gx ?? car.x, y = me.gz ?? car.z, dx = z.x - x, dz = z.z - y, d = Math.hypot(dx, dz) || 1, a = dx / d, b = dz / d; if (z.life <= 0 || z.slot || z.burst || d > RPG.reach || d < RPG.least) return false;
    if (this.high(wrap(Math.atan2(dz, dx) - car.a)) > .75) return false; // the own truck is in the way
    if (!ways.sight(x, y, z.x, z.z)) return false; const line = (o, w) => { const ex = o.x - x, ez = o.z - y, u = ex * a + ez * b; return u > 0 && u < d && Math.abs(-ex * b + ez * a) < w; };
    for (const p of folk) if (p.life > 0 && !p.home && !ANIMALS[p.k] && (line(p, 1.2) || Math.hypot(p.x - z.x, p.z - z.z) < RPG.blast + .5)) return false; for (const f of friends()) if (line(f, 2.4)) return false; return true;
  }
  find() { const { dead, me } = this.G; let best = 1e9, got = null; for (const z of dead) { if (z.kind !== 'giant' || z.life <= 0) continue; const d = Math.hypot(z.x - me.x, z.z - me.z); if (d < best && this.clear(z)) { best = d; got = z; } } return got; }
  update(dt, on) { // before the driver's gun: it says whom to turn to
    const { car, noise } = this.G, q = this.has, w = this.was || (this.was = { a: car.a, y: car.y }); { const k = Math.min(1, dt * 6), d = Math.max(dt, .001); this.yaw += (wrap(car.a - w.a) / d - this.yaw) * k; this.bump += ((car.y - w.y) / d - this.bump) * k; w.a = car.a; w.y = car.y; }
    this.kick *= Math.exp(-dt * 7); this.rest = Math.max(0, this.rest - dt); this.t += dt; const live = on && q.own && q.auto;
    if (!this.phase) { if (live && q.n > 0 && !this.rest && (this.look -= dt) <= 0) { this.look = .25; const z = this.find(); if (z) { this.z = z; this.phase = 'aim'; this.t = this.bad = this.vx = this.vz = 0; this.lx = z.x; this.lz = z.z; noise.raise(); } } }
    else if (this.phase === 'aim') { const z = this.z, k = Math.min(1, dt * 4), d = Math.max(dt, .001); this.vx += ((z.x - this.lx) / d - this.vx) * k; this.vz += ((z.z - this.lz) / d - this.vz) * k; this.lx = z.x; this.lz = z.z; this.bad = this.clear(z) ? 0 : this.bad + dt; if (!live || z.life <= 0 || this.bad > 1.2) this.go('down'); }
    else if (this.phase === 'fired') { if (this.t > .75 || !on) this.go('down'); }
    else if (this.up <= 0) { this.phase = ''; this.z = null; }
    const to = this.phase === 'aim' || this.phase === 'fired' ? 1 : 0; this.up = to ? Math.min(1, this.up + dt / RPG.raise) : Math.max(0, this.up - dt / RPG.lower);
  }
  go(p) { this.phase = p; this.t = 0; }
  fire(dt, x, y, z0, dir, face, out) { // the body is out and turned: is it time?
    const { me, car, save, rnd, height } = this.G, z = this.z; this.lift += (this.high(wrap(face - car.a)) - this.lift) * Math.min(1, dt * 8); if (this.phase !== 'aim' || this.up < 1 || this.t < 1.0 || out < .9 || this.bad || Math.abs(wrap(face - dir)) > .06 || !(save.rocket.n > 0)) return;
    const c0 = Math.cos(dir), s0 = Math.sin(dir), X = x + c0 * .95 - s0 * .215, Y = y + .30 + this.lift, Z = z0 + s0 * .95 + c0 * .215, d0 = Math.hypot(z.x - X, z.z - Z), T = d0 / 38, tx = z.x + this.vx * T, tz = z.z + this.vz * T, d = Math.hypot(tx - X, tz - Z), b = blur(Math.hypot(car.vx, car.vz), this.yaw, this.bump), e = () => (rnd() + rnd() - 1) * b;
    const o = { x: X, y: Y, z: Z, dir: Math.atan2(tz - Z, tx - X) + e(), slope: (Math.max(z.y, height(z.x, z.z)) + 1.05 * z.size - Y) / d + e() * .6, mine: true }; save.rocket.n--; this.rest = RPG.rest; this.kick = 1; this.go('fired'); this.G.told('q', [r2(o.x), r2(o.y), r2(o.z), r3(o.dir), r3(o.slope)]); this.G.rockets.launch(o); this.G.launched(o, c0, s0); this.G.kept(); if (!save.rocket.n) this.G.say('That was the last rocket', 'More in the workshop, or in a red crate.', 3);
  }
  meets(o) { // what a rocket runs into on the way. A friend's rocket waits for the word of the friend's phone
    const { dead, folk, height, cols } = this.G, Y = height(o.x, o.z); if (o.y <= Math.max(Y, 0) + .05) return { ground: 1, wet: Y < -.15 }; if (!o.mine) return null;
    for (const z of dead) if (z.life > 0 && !z.slot && !z.burst) { const w = .45 * z.size + .14; if (Math.abs(z.x - o.x) < w && Math.abs(z.z - o.z) < w && Math.hypot(z.x - o.x, z.z - o.z) < w && o.y > z.y - .2 && o.y < z.y + 1.95 * z.size) return { z }; }
    for (const p of folk) if (p.life > 0 && !p.home && !p.hid && Math.hypot(p.x - o.x, p.z - o.z) < (ANIMALS[p.k] ? ANIMALS[p.k].hw + .5 : .5) && o.y < height(p.x, p.z) + (ANIMALS[p.k] ? 2 : 1.9)) return { p };
    if (o.u > 1) for (const c of cols()) { const dx = o.x - c.x, dz = o.z - c.z; if (Math.abs(dx) > c.r || Math.abs(dz) > c.r) continue; if (c.hx ? Math.abs(dx * c.ca + dz * c.sa) < c.hx && Math.abs(-dx * c.sa + dz * c.ca) < c.hz : Math.hypot(dx, dz) < c.r) if (o.y < height(c.x, c.z) + (c.h || 2)) return { c }; } return null;
  }
  boom(o, met) { if (!o.mine) return; if (met.end) { met = { air: 1 }; } const torn = this.blast(o, met); this.G.told('Q', [r2(o.x), r2(o.y), r2(o.z), met.wet ? 1 : 0, torn]); }
  blast(o, met) { // everything in reach, each thing once
    const { G } = this, { dead, folk, hit, stray, rockets, rnd } = G, torn = []; rockets.burst(o.x, o.y, o.z, met.wet);
    for (const z of [...dead]) { if (z.life <= 0 || z.burst) continue; const dx = z.x - o.x, dz = z.z - o.z, D = Math.hypot(dx, dz), d = Math.max(0, D - .45 * z.size), k = z === met.z ? 1 : share(d) * (Math.abs(z.y - o.y) > 7 ? 0 : 1); if (!k) continue; const direct = z === met.z, giant = z.kind === 'giant', full = z.max || z.life, hurt = direct ? z.boss === 1 ? Math.max(RPG.giant, full * RPG.xxl) : giant ? 1e5 + z.life : 1e4 : (giant ? RPG.giant : RPG.near) * k, c = D > .1 ? dx / D : Math.cos(o.dir), s = D > .1 ? dz / D : Math.sin(o.dir), end = hurt >= z.life;
      if (end && direct || end && !giant && d < 1.6 && rnd() < .7) { torn.push(z.id || 0); this.tear(z); } G.by('blast', () => hit(z, hurt, c, s, 3 + 7 * k)); if (z.life > 0 && !giant && !z.far) z.wait = Math.max(z.wait, 1.4 * k); if (z.life > 0 && giant && !z.boss) z.wait = Math.max(z.wait, .5); }
    for (const p of [...folk]) { if (p.life <= 0 || p.home || p.hid) continue; const k = p === met.p ? 1 : share(Math.hypot(p.x - o.x, p.z - o.z) * 1.15); if (k > .05) stray(p, 300 * k); }
    const seen = new Map(); for (const c of G.cols()) { if (!c.brk || !c.brk.t || c.brk.gone) continue; const d = c === met.c ? 0 : G.gap(c, o.x, o.z), was = seen.get(c.brk); if (d < 3.6 && (!was || d < was[1])) seen.set(c.brk, [c, d]); }
    for (const [b, [c, d]] of seen) { const K = KINDS[b.t], p = c === met.c ? 1 : .55 * (1 - d / 3.6); if (b.house) { b.hurt = Math.min(1, Math.max(b.hurt || 0, b.sorer || 0) + (TOUGH[G.made(b)] || .5) * p * 1.12); b.sorer = b.hurt; if (b.hurt >= .97) G.fell(b, o.x, o.z); else if (d < 2) G.wound(b, c, o.x, o.z, p); } else { b.hurt = Math.min(1, (b.hurt || 0) + p * 16 / Math.max(1, K.J)); if (b.hurt >= .9) G.fell(b, o.x, o.z); } }
    if (met.c && !met.c.brk) G.wound(null, met.c, o.x, o.z, 1); return torn;
  }
  tear(z) { z.burst = true; this.G.rockets.gore(z.x, z.y + .95 * z.size, z.z, z.size, z.kind === 'giant'); }
  heard(k, v) { // from a friend's phone
    const { rockets, dead } = this.G; if (k === 'q') { rockets.launch({ x: v[0], y: v[1], z: v[2], dir: v[3], slope: v[4], far0: 1 }); return; }
    let i = -1, best = 40; rockets.fly.forEach((o, n) => { const d = o.mine ? 1e9 : Math.hypot(o.x - v[0], o.z - v[2]); if (d < best) { best = d; i = n; } }); if (i >= 0) rockets.fly.splice(i, 1); rockets.burst(v[0], v[1], v[2], v[3] === 1); for (const id of v[4]) { const z = dead.find(q => q.id === id); if (z && !z.burst) this.tear(z); }
  }
}
const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
