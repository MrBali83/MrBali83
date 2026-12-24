// The people who were saved look after the gas station: after an attack they climb out of the bunker and repair pumps, doors, the wall and roof guns, for free. The more of them, the faster.
import { HATCH } from './bunker.js';
export const PACE = 1.1; // what one person mends in a second. A pump and a gun have 100 each
const SHOW = 6, WALK = 2.7, RUN = 4.4, CLIMB = 1.9, STAIR = 2.7;
export const ROOF = 5.92, TOP = [HATCH[0], .06, HATCH[1] + 2], PIT = [HATCH[0], -2.15, HATCH[1] - 1.05]; // all seen from the middle of the station
const FOOT = [-9.88, 0, -2.7], HEAD = [-9.88, ROOF, 3.75], LAND = [-9.4, ROOF, 4.6], EDGE = [-8, ROOF, 4.6]; // the stairs: their foot, their top, and across the landing onto the roof
export const climb = (p, to) => { const up = to[1] > 1, y = p.y; return y > 5.8 ? up ? [to] : [EDGE, LAND, HEAD, FOOT, to] : y > .1 ? up ? [HEAD, LAND, EDGE, to] : [FOOT, to] : up ? [FOOT, HEAD, LAND, EDGE, to] : [to]; }; // from anywhere to anywhere, by the stairs
const ROUND = [[0, 1.0], [1.35, -.2], [-1.35, -.2], [.75, -1.05], [-.75, -1.05], [1.2, .9]], wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export class Crew { // G: { person() makes somebody, liven, knock(x, y, z), fixed(job, last), start(n) }
  constructor(depot, G) { this.depot = depot; this.G = G; this.l = []; this.job = null; this.done = this.sum = 0; this.rest = 2; this.next = 0; this.told = false; }
  clear() { this.l.length = 0; this.stop(); }
  stop() { this.job = null; this.done = this.sum = 0; this.rest = 2; this.told = false; }
  jobs() { const D = this.depot, l = D.life.map((v, i) => ({ k: 'pump', i, x: D.pumps[i][0].position.x, z: D.pumps[i][0].position.z, need: 100 - v })).filter(j => j.need > 1).sort((a, b) => b.need - a.need); for (const w of D.guns) if (D.up(w) && D.gunLife(w) < 80) l.push({ k: 'gun', i: w.n, w, x: w.x, z: w.z, need: 100 - D.gunLife(w) }); D.base.life.forEach((v, i) => { if (v < 99) l.push({ k: 'gate', i, x: i === 2 ? 8.5 : 0, z: i === 2 ? -3 : D.base.doors[i].z, need: 100 - v }); }); return l; }
  get busy() { return !!this.job; }
  get left() { return this.jobs().reduce((a, j) => a + j.need, 0) - this.done; }
  get part() { const l = this.left; return Math.min(99, Math.max(0, Math.round((1 - l / Math.max(this.sum, l, 1)) * 100))); }
  get moving() { return this.l.some(p => p.up || p.y < -.01 || p.path.some(q => q === PIT)); } // the hatch stays open for them
  spot(j, n) { const [a, b] = ROUND[n % ROUND.length], m = n % ROUND.length; if (j.k === 'gate') return j.i === 2 ? [7.4, 0, -6 + m * 1.1] : [-3 + m * 1.2, 0, j.z - Math.sign(j.z) * 1.1]; const roof = j.k === 'gun', c = (v, m) => Math.max(-m, Math.min(m, v)); return roof ? [c(j.x + a * .8, 8.2), ROOF, c(j.z + b * .8, 9)] : [j.x + a, 0, j.z + b]; }
  way(p, to) { return climb(p, to); }
  send(p, n) { p.n = n; const under = p.y < -.05; p.path = this.job ? [...under ? [TOP] : [], ...this.way(p, this.spot(this.job, n))] : under ? [PIT] : [...this.way(p, TOP), PIT]; }
  update(dt, n, safe, lead) { // n: people saved in this level; safe: nobody attacks; lead: this phone decides when something is whole again
    const list = safe && n > 0 ? this.jobs() : []; if (!list.length) { this.rest = 2; if (this.job) { const all = !this.jobs().length; this.stop(); if (all) this.G.fixed(null); } }
    else if ((this.rest -= dt) <= 0) {
      const j = this.job && list.find(o => o.k === this.job.k && o.i === this.job.i) || list[0]; if (!this.job || j.k !== this.job.k || j.i !== this.job.i) { this.job = j; this.done = 0; this.l.forEach((p, i) => this.send(p, i)); if (!this.told) { this.told = true; this.sum = this.left; this.G.start(n); } } this.job.need = j.need;
      if (this.l.some(p => p.busy)) { this.done = Math.min(this.done + n * PACE * dt, lead ? 1e9 : j.need * .99); if (this.done >= j.need) { this.done = 0; if (j.k === 'pump') this.depot.fix(j.i); else if (j.k === 'gate') this.depot.fixShell(j.i); else this.depot.repair(j.w); this.G.fixed(j); this.job = null; } }
    }
    this.walk(dt, n);
  }
  walk(dt, n) {
    const D = this.depot, X = D.home.x, Z = D.home.z; if (this.job && this.l.length < Math.min(SHOW, n) && (this.next -= dt) < 0) { this.next = .55; const p = this.G.person(); Object.assign(p, { home: true, far: null, up: true, y: PIT[1], u: PIT[0] + (this.l.length % 2 ? .4 : -.4), w: PIT[2], path: [], t: 0, dir: Math.PI / 2, busy: false }); this.l.push(p); p.n = this.l.length - 1; p.path = [TOP, ...this.way({ y: 0 }, this.spot(this.job, p.n))]; }
    for (let i = this.l.length - 1; i >= 0; i--) {
      const p = this.l[i]; if (!this.job && !(p.path.length && p.path.at(-1) === PIT)) this.send(p, p.n); p.busy = false; p.v = 0; const q = p.path[0];
      if (q && !(p.up && !this.G.open())) { const dx = q[0] - p.u, dy = q[1] - p.y, dz = q[2] - p.w, flat = Math.hypot(dx, dz), d = Math.hypot(flat, dy), v = flat < .05 ? CLIMB : Math.abs(dy) > .5 ? p.y < -.05 || q === PIT ? 1.5 : STAIR : this.job ? WALK : RUN, s = Math.min(1, v * dt / Math.max(d, 1e-4)); p.u += dx * s; p.y += dy * s; p.w += dz * s; p.v = v; const to = flat > .05 ? Math.atan2(dz, dx) : Math.PI / 2; p.dir += wrap(to - p.dir) * Math.min(1, dt * 10); if (s >= 1) { p.up = false; p.path.shift(); if (q === PIT) { this.l.splice(i, 1); continue; } } }
      else if (!q && this.job) { p.busy = true; p.dir += wrap((this.job.k === 'gate' ? this.job.i === 2 ? 0 : Math.sign(this.job.z) * Math.PI / 2 : Math.atan2(this.job.z - p.w, this.job.x - p.u)) - p.dir) * Math.min(1, dt * 8); }
      p.x = X + p.u; p.z = Z + p.w; p.sink = D.y + p.y - this.G.height(p.x, p.z); this.G.liven(p, dt);
      if (p.busy) { p.t += dt * (3.4 + p.n * .3); p.wave = .5 + .5 * Math.sin(p.t * 2); p.look = 0; if (p.t > 3.1416) { p.t -= 3.1416; this.G.knock(p, p.n); } }
    }
  }
}
