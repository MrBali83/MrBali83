// The people who were saved defend the gas station: while its doors are shut they take the stairs up to the roof and shoot from there. When the doors open they come down and go into the bunker.
import { climb, TOP, PIT, ROOF } from './crew.js';
const POSTS = [[4.5, 8.6], [-4.5, 8.6], [7.9, 4.6], [7.9, -4.6], [1.2, -8.6], [-1.4, -8.6], [-7.9, -4.6], [5.5, -8.6], [-5.5, -8.6], [7.9, 6]], wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), R = Math.random;
const PLAIN = { hurt: 8, rate: 1.5, reach: 24, spread: .09, s: 1, len: .8, sound: 'pistol' }, COVER = { ...PLAIN, hurt: 12, reach: 30, spread: .05 }; // behind sandbags they take their time
export const ROOFTOP = bags => bags ? 10 : 6;

export class Guards { // G: { person(), liven(p, dt), open() }, the same as the crew's
  constructor(depot, G) { this.depot = depot; this.G = G; this.l = []; this.next = 0; this.shown = []; }
  clear() { this.l.length = 0; this.shown.length = 0; }
  get moving() { return this.l.some(p => p.up || p.y < -.01 || p.path.includes(PIT)); } // the hatch stays open for them
  get posted() { return this.l.filter(p => p.on).length; }
  join(x, z, tint, no) { const D = this.depot; if (no >= POSTS.length) return false; const p = this.make(x - D.home.x, 0, z - D.home.z); p.tint = tint; return true; } // straight from the car
  make(u, y, w) { const p = this.G.person(), at = POSTS.findIndex((_, i) => !this.l.some(q => q.at === i)); Object.assign(p, { home: true, far: null, up: y < 0, u, y, w, at, path: [], t: 0, on: false, aim: null, look: R() * .3, cool: R(), kick: 0, tilt: 0, dir: Math.PI / 2 }); this.l.push(p); return p; }
  update(dt, n, want, fight) { // n: how many are free for it. want: the doors are meant to be shut
    const D = this.depot, X = D.home.x, Z = D.home.z, T = D.base.up.bags ? COVER : PLAIN, most = want ? Math.min(n, ROOFTOP(D.base.up.bags)) : 0; if (this.l.length < most && (this.next -= dt) < 0) { this.next = .5; this.make(PIT[0] + (this.l.length % 2 ? .4 : -.4), PIT[1], PIT[2]); }
    this.shown.length = 0; for (let i = this.l.length - 1; i >= 0; i--) {
      const p = this.l[i], stay = i < most, [a, b] = POSTS[Math.max(0, p.at)]; if (p.stay !== stay) { p.stay = stay; p.path = stay ? [...p.y < -.05 ? [TOP] : [], ...climb({ y: Math.max(0, p.y) }, [a, ROOF, b])] : p.y < -.05 ? [PIT] : [...climb(p, TOP), PIT]; }
      p.v = 0; const q = p.path[0]; p.on = !q && stay; if (q && !((p.up || q === PIT) && !this.G.open())) { const dx = q[0] - p.u, dy = q[1] - p.y, dz = q[2] - p.w, flat = Math.hypot(dx, dz), d = Math.hypot(flat, dy), v = Math.abs(dy) > .5 ? p.y < -.05 || q === PIT ? 1.5 : 3.2 : 4.2, s = Math.min(1, v * dt / Math.max(d, 1e-4)); p.u += dx * s; p.y += dy * s; p.w += dz * s; p.v = v; if (flat > .05) p.dir += wrap(Math.atan2(dz, dx) - p.dir) * Math.min(1, dt * 10); if (s >= 1) { p.up = false; p.path.shift(); if (q === PIT) { this.l.splice(i, 1); continue; } } }
      p.x = X + p.u; p.z = Z + p.w; p.sink = D.y + p.y - this.G.height(p.x, p.z); this.G.liven(p, dt); if (!p.on) { p.aim = null; continue; }
      /* at the edge of the roof */ const w = { x: p.u, z: p.w, T, aim: p.aim, dareK: p.dareK, dare: p.dare, a: p.dir, tilt: 0, kick: 0 }, h = D.y + ROOF, by = h + 1.25; p.cool -= dt; p.kick *= Math.exp(-dt * 14); if ((p.look -= dt) < 0 || p.aim && p.aim.life <= 0) { p.look = .3; D.taken = D.taken || new Set(); p.aim = fight ? D.pick(w) : null; p.dareK = w.dareK; p.dare = w.dare; } const z = p.aim; let to = Math.atan2(b, a), up = 0; if (z) { const d = Math.hypot(z.x - p.x, z.z - p.z); to = Math.atan2(z.z - p.z, z.x - p.x); up = Math.atan2(z.y + 1.1 * z.size - by, d); }
      const e = wrap(to - p.dir); p.dir += e * Math.min(1, dt * 9); p.tilt += (up - p.tilt) * Math.min(1, dt * 8); if (z && Math.abs(e) < .15 && p.cool <= 0) { p.cool = (.8 + R() * .4) / T.rate; p.kick = 1; w.a = p.dir; w.tilt = p.tilt; D.fire(w, z, p.x, by, p.z); }
      this.shown.push({ x: p.x, y: h, z: p.z, dir: p.dir, kick: p.kick, tilt: p.tilt, tint: p.tint });
    }
  }
}
