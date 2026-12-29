// The hands and feet of everybody the computer drives: the rivals, and the cars that just drive about.
import { free } from './solid.js';
import { spot } from './bodies.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), R01 = Math.random, span = (a, b) => a + (b - a) * R01();
export class Driver {
  constructor(car, want) { Object.assign(this, { car, want, side: 1, back: 0, still: 0, tries: 0, triedT: 0, held: 0, hx: 0, hz: 0 }); }
  wheel(dt, x, z, v) { // hands and feet: towards there at this speed. Stuck, or the goal is behind and there is no room to turn: back out with the wheel turned, as anybody would
    const c = this.car, w = this.want, F = c.F, sp = Math.sqrt(c.vx ** 2 + c.vz ** 2), D = Math.sqrt(x * x + z * z); let e = wrap(Math.atan2(z, x) - c.a); const s = e < 0 ? -1 : 1, vf = c.vx * F.x + c.vz * F.z; c.kept = false; c.stuck = c.back = 0;
    c.power = 1;
    if (this.back > 0) { this.back -= dt; c.power = 1.9; if ((c.x - this.bx) ** 2 + (c.z - this.bz) ** 2 > this.far * this.far) this.back = 0; w.hands = 2; w.gas = 0; w.brake = vf < -5 ? 0 : 1; w.steer = -this.side; w.go = true; if (this.back > .2 && vf < -1.2 && !this.room(-c.geo.x0 + 1.2, 0, -1)) this.back = .1; if (this.back <= 0) { if (this.path) this.path.t = 0; w.brake = 0; c.rev = false; } return; }
    w.hands = 1; w.go = v > .3 && sp < v + 1.5 && D > .8; if (!w.go) { this.still = 0; w.x = x; w.z = z; if (sp > v + 3 && vf > 0) { w.hands = 2; w.gas = 0; w.brake = clamp((sp - v) / 9, .3, 1); w.steer = clamp(e * 1.6, -1, 1); } return; }
    if (Math.abs(e) > 1.7 && sp < 3 && !this.room(3.4, s * 3.2, 1) && this.room(-c.geo.x0 + 2, 0, -1)) { this.side = s; this.out(3.4); return; }
    if (Math.abs(e) > 1.7) e = s * 1.7; const d = 1.5 + 9 * clamp((v + 1.5 - sp) / 5 + Math.max(0, F.y) * 1.6, .36, 1), a = c.a + e; w.x = Math.cos(a) * d; w.z = Math.sin(a) * d; c.rev = false;
    if (sp < 1.2 && v > 2) { if ((this.still += dt) > .7) { this.still = 0; this.tries = this.triedT > 0 ? this.tries + 1 : 0; this.triedT = 5; if (this.room(-c.geo.x0 + 1.4, 0, -1) || this.tries > 1) { this.side = this.tries % 3 === 2 ? -s : s; this.out(2.6 + Math.min(this.tries, 4) * .8); } } } else this.still = Math.max(0, this.still - dt * 2); this.triedT = Math.max(0, this.triedT - dt);
  }
  room(u, s, dir) { const c = this.car, x = c.x + c.F.x * u * dir - c.F.z * s, z = c.z + c.F.z * u * dir + c.F.x * s; return Math.abs(x) < 85 && Math.abs(z) < 85 && free(x, z, .95, q => !!q.brk); }
  out(m) { this.back = 2.6; this.far = m * span(.85, 1.2); this.bx = this.car.x; this.bz = this.car.z; } // back out so many metres
  freed(dt) { // seven seconds without getting anywhere: put down on a free place nearby
    const c = this.car; if (!this.want.go || (c.x - this.hx) ** 2 + (c.z - this.hz) ** 2 >= 12) { this.held = 0; this.hx = c.x; this.hz = c.z; return false; } if ((this.held += dt) < 7) return false; this.held = 0; this.back = 0; c.upright(spot(c.x, c.z, c.col.r * .8, 3) || undefined); return true;
  }
}
