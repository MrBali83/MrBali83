// What a hit can tear off one of the dead: head, arm, forearm, hand, leg, shin, foot. A body carries one number, z.lost, and the shader folds away what
// is gone and closes the stump (cutOff in people.js). A loose limb is drawn by the same crowd: the same body with everything but that piece folded away.
import * as THREE from 'three';
export const HEAD = 1, ARM = 2, FORE = 8, HAND = 32, LEG = 128, SHIN = 512, FOOT = 2048, ONLY = 8192; // the left one, the right one is twice that
const PIECE = { [HEAD]: [1.68, 0, .15], [ARM]: [1.08, .232, .36], [FORE]: [.96, .232, .22], [HAND]: [.83, .232, .08], [LEG]: [.42, .105, .40], [SHIN]: [.26, .105, .24], [FOOT]: [.06, .105, .08] }; // middle of the piece: height, distance from the middle of the body; half its length
const BELOW = { [ARM]: FORE | HAND, [FORE]: HAND, [LEG]: SHIN | FOOT, [SHIN]: FOOT }, ABOVE = { [HAND]: FORE | ARM, [FORE]: ARM, [FOOT]: SHIN | LEG, [SHIN]: LEG };
const base = b => b === HEAD || PIECE[b] ? b : b >> 1, right = b => b !== HEAD && !PIECE[b], both = b => b | b << 1;
export const fits = z => z.kind !== 'giant' && !z.beast && !z.burst && !z.boss;
export const allowed = (m, b) => { const k = base(b), s = right(b) ? 1 : 0; return !(m & (b | (ABOVE[k] || 0) << s)); }; // it is still there
export const lame = m => !!(m & (both(LEG) | both(SHIN))), limps = m => !!(m & both(FOOT)), arms = m => (m & (ARM | FORE | HAND) ? 1 : 0) + (m & (ARM | FORE | HAND) << 1 ? 1 : 0);
export function choose(z, hurt, end, how, rnd) { // which piece this hit takes, or 0. how: '' a bullet, 'car', 'blast'. end: it dies of it
  if (!fits(z)) return 0; const w = Math.min(1, hurt / (z.full || 60)), odds = how === 'blast' ? .8 : how === 'car' ? .35 : end ? .24 + .36 * w : .05 + .45 * w; if (rnd() > odds) return 0; const q = rnd(), side = rnd() < .5 ? 0 : 1, big = w > .7 || how === 'blast', m = z.lost | 0; let k;
  if (how === 'car') k = q < .55 ? big ? LEG : SHIN : q < .75 ? FOOT : q < .92 ? FORE : HEAD; else if (end && q < .30) k = HEAD; else if (q < .68) k = big && rnd() < .6 ? ARM : rnd() < .6 ? FORE : HAND; else k = big && rnd() < .5 ? LEG : rnd() < .6 ? SHIN : FOOT;
  if (k === HEAD) return end && !(m & HEAD) ? HEAD : 0; const b = k << side; return allowed(m, b) ? b : allowed(m, k << 1 - side) ? k << 1 - side : 0;
}
export function weaken(z) { // what it can do without them. The speed only goes down once for each step
  const m = z.lost | 0, step = lame(m) ? 2 : limps(m) ? 1 : 0; if (step > (z.lameAt || 0)) { z.v *= step === 2 ? z.lameAt ? .6 : .42 : .7; z.lameAt = step; z.limp = 1; } z.crawl = step === 2; z.weak = [1, .55, .25][arms(m)];
}
const Q = new THREE.Quaternion(), A = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), E = new THREE.Euler(), P = new THREE.Vector3(), MOST = 28, STAY = 8;
export class Limbs {
  constructor(height) { this.height = height; this.l = []; this.share = 1; this.crawler = {}; }
  clear() { this.l.length = 0; }
  off(z, b, dx, dz, push) { // the piece flies off. z keeps the stump
    const k = base(b), [cy, cz, half] = PIECE[k], s = right(b) ? 1 : 0, m = z.lost | 0, was = m & (BELOW[k] || 0) << s; z.lost = m | b; weaken(z); if (this.l.length >= Math.max(6, MOST * this.share)) this.l.shift();
    const side = k === HEAD ? 0 : (s ? 1 : -1) * cz * (z.broad && k < LEG ? 1.28 : 1), c = Math.cos(z.dir), q = Math.sin(z.dir), low = z.fall > .5 ? .25 : 1, r = () => Math.random() - .5, v = 1.2 + Math.min(6, push * .8);
    const o = { mask: ONLY | b | was, broad: z.broad, size: z.size, shirt: z.shirt, pants: z.pants, skin: z.skin, cy, cz: side, half: half * z.size, x: z.x - q * side * z.size, y: (z.y || 0) + cy * z.size * low, z: z.z + c * side * z.size, vx: dx * v + r() * 2.4 - q * side * 4, vy: 1.6 + Math.random() * 2.6 + (k === HEAD ? 1.4 : 0), vz: dz * v + r() * 2.4 + c * side * 4, on: new THREE.Quaternion().setFromAxisAngle(UP, -z.dir), ax: new THREE.Vector3(r(), r() * .4, r()).normalize(), spin: 5 + Math.random() * 9, t: 0, drip: 0, down: false, head: k === HEAD }; this.l.push(o); return o;
  }
  update(dt, bleed) { // falls, bounces, comes to lie flat, sinks after a while
    for (let i = this.l.length - 1; i >= 0; i--) { const o = this.l[i]; o.t += dt; if (o.t > STAY + 1.5) { this.l.splice(i, 1); continue; } if (o.t > STAY) { o.y -= dt * .3; continue; } if (o.down) continue;
      o.vy -= 11 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.on.premultiply(Q.setFromAxisAngle(o.ax, o.spin * dt)); const g = this.height(o.x, o.z), thick = (o.head ? .11 : .055) * o.size; if ((o.drip -= dt) < 0 && o.y > g + .2) { o.drip = .09; bleed(o.x, o.y, o.z, false); }
      if (o.y < g + thick) { o.y = g + thick; if (o.vy < -1.6) { bleed(o.x, o.y, o.z, true); o.vy *= -.28; o.vx *= .55; o.vz *= .55; o.spin *= .5; } else { o.vy = 0; const f = Math.exp(-dt * 7); o.vx *= f; o.vz *= f; o.spin *= Math.exp(-dt * 9); if (!o.head) { A.set(0, 1, 0).applyQuaternion(o.on); if (Math.abs(A.y) > .02) { P.set(A.x, 0, A.z); if (P.lengthSq() < 1e-4) P.set(1, 0, 0); Q.setFromUnitVectors(A, P.normalize()); o.on.premultiply(E0.identity().slerp(Q, Math.min(1, dt * 12))); } } if (Math.abs(o.vx) + Math.abs(o.vz) < .05 && o.t > 1.2) o.down = true; } } }
  }
  draw(thin, broad) { for (const o of this.l) { P.set(0, o.cy, o.cz).multiplyScalar(o.size).applyQuaternion(o.on); (o.broad ? broad : thin).put({ ...LOOSE, x: o.x - P.x, y: o.y - P.y, z: o.z - P.z, on: o.on, size: o.size, shirt: o.shirt, pants: o.pants, skin: o.skin, lost: o.mask }); } }
  creep(z, t) { // without a leg it pulls itself along with the arms
    const o = Object.assign(this.crawler, z), k = z.phase * .8, u = z.crawlT = Math.min(1, (z.crawlT || 0) + .04); o.fall = .97 * u; o.back = -1; o.arms = 1.1 + u * (1.35 + .45 * Math.sin(k)); o.elbow = .35 + .35 * Math.cos(k); o.stride = .22; o.run = 0; o.clim = 0; o.hang = 0; o.hunch = 0; o.lean = -.12 * u; o.sway = .10 * Math.sin(k * .5); o.y = z.y - .02; return o;
  }
}
const E0 = new THREE.Quaternion(), LOOSE = { dir: 0, phase: 0, stride: 0, arms: 0, fall: 0, lean: 0, sway: 0, elbow: 0, back: 1, tilt: 0, flash: 0, glow: 0, limp: 0 };
