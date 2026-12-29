// The computer's drivers. Each one hunts, collects, looks after its car and, when flags are played, steals them. How good they are is a matter of patience and aim, never of a faster car.
import { Path, passable } from './ways.js';
import { ray, free, cut } from './solid.js';
import { BASES } from './land.js';
import { KIT } from './guns.js';
import { DEEP } from './bases.js';
import { spot } from './bodies.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), R01 = Math.random, span = (a, b) => a + (b - a) * R01();
export const LEVELS = [ // name, how much their weapons do, how far they miss, seconds until they fire at somebody new, seconds between two rockets, how fast they drive, how many may be after you at once
  { n: 'Easy', dmg: .42, miss: .085, slow: .75, wait: 5.5, pace: .74, pack: 1, sharp: .25 },
  { n: 'Normal', dmg: .68, miss: .055, slow: .40, wait: 3.4, pace: .88, pack: 2, sharp: .5 },
  { n: 'Hard', dmg: .95, miss: .035, slow: .18, wait: 2.1, pace: 1, pack: 3, sharp: .85 },
];
export class Brain {
  constructor(G, f, style, level) { Object.assign(this, { G, f, style, L: LEVELS[level], path: new Path(.55), o: {}, goal: null, kind: '', t: R01() * .3, rest: 2 + R01() * 2, side: R01() < .5 ? 1 : -1, sideT: 0, back: 0, still: 0, mineT: 3, doorT: 0, lx: 0, lz: 0, mark: null, markT: 0, tries: 0, triedT: 0, held: 0, hx: 0, hz: 0 }); f.punch = this.L.dmg; f.miss = this.L.miss; f.slow = this.L.slow; f.wide = 1; }
  near(l, q = o => 0) { const c = this.f.car; let b = null, w = 1e9; for (const o of l) { const d = Math.sqrt((o.x - c.x) ** 2 + (o.z - c.z) ** 2) + q(o); if (d < w) { w = d; b = o; } } return b && { o: b, d: w }; }
  choose() { // four times a second: what now
    const { G, f, L } = this, B = G.battle, home = BASES[f.i], k = f.life / f.most, S = this.style, rivals = G.fighters.filter(o => o !== f && o.alive && !(o.shield > 1)), pads = G.pickups.pads.filter(p => p.kind && (p.open ??= passable(p.x, p.z)));
    if (B.flags && f.carry !== null) return this.set('home', home.x, home.z); // with a flag on board there is only one way
    if (k < .30 + .12 * (1 - S.brave) || this.kind === 'mend' && k < .80) { const p = this.near(pads.filter(p => p.kind === 'fix')), d = Math.sqrt((home.x - f.x) ** 2 + (home.z - f.z) ** 2); if (p && p.d < d * .8) return this.set('fix', p.o.x, p.o.z); return this.set('mend', home.x, home.z); }
    if (B.flags) { const own = B.flags[f.i]; if (own && own.state === 'taken' && own.by.alive && (this.kind === 'chase' || R01() < .35 + .5 * L.sharp)) { this.mark = own.by; return this.set('chase', own.by.x, own.by.z); } if (own && own.state === 'down' && Math.sqrt((own.x - f.x) ** 2 + (own.z - f.z) ** 2) < 45) return this.set('save', own.x, own.z);
      if (this.kind === 'steal' && this.prey && this.prey.state !== 'taken') return this.set('steal', this.prey.x, this.prey.z); if (R01() < .06 + .22 * S.thief) { const l = B.flags.filter((q, i) => q && i !== f.i && q.state !== 'taken'), n = this.near(l, q => span(0, 45)); if (n) { this.prey = n.o; return this.set('steal', n.o.x, n.o.z); } } }
    const s = f.special; if (!s.n || s.n < 2 && R01() < .3) { const p = this.near(pads.filter(p => KIT[p.kind]), p => p.best ? -14 : 0); if (p && (p.d < 34 || !s.n && p.d < 70)) return this.set('arm', p.o.x, p.o.z); }
    if (k < .7 || !f.shield) { const p = this.near(pads.filter(p => p.kind === 'shield' || p.kind === 'fix' && k < .72)); if (p && p.d < 20) return this.set('fix', p.o.x, p.o.z); }
    if ((this.markT -= .25) <= 0 || !this.mark || !this.mark.alive) { // somebody new to go for. Not everybody after you at the same time
      this.markT = span(5, 12); const pack = G.fighters.filter(o => o !== f && o.brain && o.brain.mark && o.brain.mark.human && o.alive).length, n = this.near(rivals, o => (o.human ? pack >= L.pack ? 90 : 4 : 0) - (o === f.by && f.byT < 5 ? 25 : 0) - (1 - o.life / o.most) * 22 - (o.carry !== null ? 26 : 0) + span(0, 14)); this.mark = n ? n.o : null;
      const cars = G.traffic.l.filter(r => r.alive), c = this.near(cars); if (c && c.d < 38 && (!n || c.d < n.d * (1.15 - .5 * S.brave))) { this.mark = c.o; this.markT = 7; } }
    if (this.mark) return this.set('hunt', this.mark.car.x, this.mark.car.z); if (!this.goal || this.kind !== 'roam') { const p = this.near(pads, () => span(0, 60)); if (p) this.set('roam', p.o.x, p.o.z); else this.set('roam', span(-40, 40), span(-40, 40)); }
  }
  set(kind, x, z) { this.kind = kind; this.goal ||= { x, z }; this.goal.x = x; this.goal.z = z; }
  wheel(dt, x, z, v) { // hands and feet: towards there at this speed. Stuck, or the goal is behind and there is no room to turn: back out with the wheel turned, as anybody would
    const f = this.f, c = f.car, w = f.want, F = c.F, sp = f.speed, D = Math.sqrt(x * x + z * z); let e = wrap(Math.atan2(z, x) - c.a); const s = e < 0 ? -1 : 1, vf = c.vx * F.x + c.vz * F.z; c.kept = false; c.stuck = c.back = 0;
    if (this.back > 0) { this.back -= dt; w.hands = 2; w.gas = 0; w.brake = vf < -5 ? 0 : 1; w.steer = -this.side; w.go = true; if (this.back > .2 && vf < -1.2 && !this.room(-c.geo.x0 + 1.2, 0, -1)) this.back = .1; if (this.back <= 0) { this.path.t = 0; w.brake = 0; c.rev = false; } return; }
    w.hands = 1; w.go = v > .3 && sp < v + 1.5 && D > .8; if (!w.go) { this.still = 0; w.x = x; w.z = z; if (sp > v + 3 && vf > 0) { w.hands = 2; w.gas = 0; w.brake = clamp((sp - v) / 9, .3, 1); w.steer = clamp(e * 1.6, -1, 1); } return; }
    if (Math.abs(e) > 1.7 && sp < 3 && !this.room(3.4, s * 3.2, 1) && this.room(-c.geo.x0 + 2, 0, -1)) { this.side = s; this.back = span(.9, 1.3); return; }
    if (Math.abs(e) > 1.7) e = s * 1.7; const d = 1.5 + 9 * clamp((v + 1.5 - sp) / 5 + Math.max(0, F.y) * 1.6, .36, 1), a = c.a + e; w.x = Math.cos(a) * d; w.z = Math.sin(a) * d; c.rev = false;
    if (sp < 1.2 && v > 2) { if ((this.still += dt) > .7) { this.still = 0; this.tries = this.triedT > 0 ? this.tries + 1 : 0; this.triedT = 5; if (this.room(-c.geo.x0 + 1.4, 0, -1) || this.tries > 1) { this.side = this.tries % 3 === 2 ? -s : s; this.back = span(.7, 1.1) + Math.min(this.tries, 4) * .25; } } } else this.still = Math.max(0, this.still - dt * 2); this.triedT = Math.max(0, this.triedT - dt);
  }
  gate(gx, gz) { // garages are driven through: out by the door in front, in along the middle
    const c = this.f.car; for (const b of this.G.bases) { const dx = b.x - c.x, dz = b.z - c.z, d = dx * dx + dz * dz; if (d > 1100) continue; const goal = b.inside(gx, gz), here = b.inside(c.x, c.z, .4); if (here && !goal) return b.world(((c.F.x * b.ca + c.F.z * b.sa) > 0 ? 1 : -1) * (DEEP + 5), 0); if (goal && !here) { const [u, v] = b.local(c.x, c.z), e = u < 0 ? -1 : 1; if (Math.abs(v) > 2.4 + Math.max(0, Math.abs(u) - DEEP - 1) * .5 || Math.abs(u) < DEEP) return b.world(e * (DEEP + 5.5), 0); } } return [gx, gz];
  }
  door(x, z) { // a shut door on the way: how far it is, or 99. Doors can be shot down
    const c = this.f.car, D = Math.sqrt(x * x + z * z) || 1, k = Math.min(1, 13 / D); for (const b of this.G.bases) { if ((b.x - c.x) ** 2 + (b.z - c.z) ** 2 > 460) continue; for (const i of [0, 1]) if (b.shut(i)) { const t = cut(b.gate[i], c.x, c.z, x * k, z * k); if (t >= 0) { if (b === this.f.home) { if (b.state === 'shut') b.press(); return 99; } return t * D * k; } } } return 99;
  }
  room(u, s, dir) { const c = this.f.car, x = c.x + c.F.x * u * dir - c.F.z * s, z = c.z + c.F.z * u * dir + c.F.x * s; return Math.abs(x) < 85 && Math.abs(z) < 85 && free(x, z, .95, q => !!q.brk); }
  step(dt) {
    const { G, f, L } = this, c = f.car, w = f.want; if (!f.alive) { this.mark = null; this.kind = ''; this.back = 0; w.go = false; return; } if ((this.t -= dt) < 0) { this.t = .25; this.choose(); } this.rest -= dt; this.mineT -= dt; this.sideT -= dt; const g = this.goal, o = this.o, sp = f.speed, B = G.battle; if (!g) { w.go = false; return; }
    const m = this.mark && this.mark.alive && (this.kind === 'hunt' || this.kind === 'chase') ? this.mark : null, mc = m && m.car, dx = m ? mc.x - c.x : 0, dz = m ? mc.z - c.z : 0, d = m ? Math.sqrt(dx * dx + dz * dz) : 99, e = m ? wrap(Math.atan2(dz, dx) - c.a) : 9, sees = m && d < 46 && ray(c.x, c.y + 1.3, c.z, mc.x, mc.y + .9, mc.z, q => !!q.brk) > .97;
    let gx = g.x, gz = g.z, v = 99; if (m) { const lead = clamp(d / 24, 0, .9); gx = mc.x + mc.vx * lead; gz = mc.z + mc.vz * lead; }
    if (m && sees && d < 26 && !m.soft && this.kind === 'hunt') { // in a fight: circle round, come back at them, ram when it pays
      if (this.sideT < 0) { this.sideT = span(1.6, 3.6); this.side = R01() < .5 ? 1 : -1; this.mood = R01() < .30 + .35 * this.style.brave && c.m >= mc.m * .8 ? 'ram' : 'ring'; } if (this.mood === 'ring' && d < 15) { const a = Math.atan2(dz, dx) + this.side * (d < 8 ? 1.5 : .75), r = 14, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; if (free(x, z, 1.5) && Math.abs(x) < 82 && Math.abs(z) < 82) { gx = x; gz = z; } } }
    [gx, gz] = this.gate(gx, gz); this.path.go(o, c.x, c.z, gx, gz, dt); v = Math.min(v, o.v * (.75 + .25 * L.pace)); let x = o.x, z = o.z, top = Math.min(27, f.spec.vmax) * L.pace;
    if (this.kind === 'mend' || this.kind === 'home') { const D = Math.sqrt((g.x - c.x) ** 2 + (g.z - c.z) ** 2); if (this.kind === 'mend') { v = Math.min(v, 3 + D * .9); if (D < 1.6) v = 0; } else v = Math.min(v, 8 + D * .8); }
    for (const q of G.fighters) if (q !== f && q !== m && q.on && !q.alive) { const px = q.x - c.x, pz = q.z - c.z, u = px * c.F.x + pz * c.F.z, s = pz * c.F.x - px * c.F.z; if (u > 0 && u < 11 && Math.abs(s) < 2.4) { x -= -c.F.z * Math.sign(s || 1) * 5; z -= c.F.x * Math.sign(s || 1) * 5; } } // round a burning wreck
    { const d = this.door(x, z); if (d < 13) { v = Math.min(v, Math.max(0, d - 5) * 1.3); if (d < 6 && Math.abs(wrap(Math.atan2(z, x) - c.a)) > .22) v = 2.2; } } this.wheel(dt, x, z, Math.min(v, top)); if (w.go && (c.x - this.hx) ** 2 + (c.z - this.hz) ** 2 < 12) { if ((this.held += dt) > 7) { this.held = 0; c.upright(spot(c.x, c.z, c.col.r * .8, 3) || undefined); this.back = 0; this.path.t = 0; } } else { this.held = 0; this.hx = c.x; this.hz = c.z; }
    /* weapons */
    const s = f.special, K = KIT[s.k]; if (K && s.n && this.rest < 0) { if (s.k === 'mine') { if (this.mineT < 0) { const chased = G.fighters.some(q => { if (q === f || !q.alive) return false; const px = q.x - c.x, pz = q.z - c.z, u = px * c.F.x + pz * c.F.z; return u < -4 && u > -17 && Math.abs(pz * c.F.x - px * c.F.z) < 5; }); if (chased || R01() < .10) { G.guns.fireSpecial(f); this.rest = L.wait * .5; } this.mineT = .8; } }
      else if (m && sees && !(m.shield > .5) && d > 7 && d < (s.k === 'homing' ? 48 : 34) && Math.abs(e) < (s.k === 'homing' ? .7 : .13 + 1.2 / d) && (!m.soft || s.n > 3 && R01() < .02)) { if (G.guns.fireSpecial(f)) this.rest = L.wait * span(.75, 1.4); } }
    /* the doors: shut them while the car is being mended or somebody comes for the flag */
    if ((this.doorT -= dt) < 0) { this.doorT = .5; const b = f.home; if (b && b.state === 'open') { const inside = b.inside(c.x, c.z), foe = G.fighters.some(q => q !== f && q.alive && (q.x - b.x) ** 2 + (q.z - b.z) ** 2 < 26 * 26), one = G.fighters.some(q => q !== f && q.alive && b.inside(q.x, q.z, 3)); if (foe && !one && (inside && this.kind === 'mend' || B.flags && B.flags[f.i].state === 'home' && R01() < .25 * L.sharp)) b.press(); } else if (b && b.state === 'shut' && b.inside(c.x, c.z) && f.life > f.most * .8) b.press(); }
  }
}
