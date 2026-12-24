// The gas station as a place to defend: two pumps that the dead can tear down, and guns on the roof that keep them off.
import * as THREE from 'three';
import { geo } from 'engine';
import { mg, gatBase, gatHead, gatBarrels } from './gear.js';
import { seeThrough } from './town.js';
import { DIAMOND } from './arms.js';
import * as noise from './noise.js';
import { Crew } from './crew.js';
import { NIGHT } from './base.js';
const { box, cyl, merge } = geo, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), R01 = Math.random;
export const PRICE = { mg: [150, 250, 400, 600], gat: [500, 900, 1400, 2000] }, REBUILD = 300, PUMP = 100; // scrap for the first to the fourth, for new pumps, and what a pump takes
export const GRIP = { walker: .5, runner: .6, brute: 5, giant: 5 }; // and to the nearest gun on the roof: only the big ones shake it apart quickly
export const CLAW = { walker: .65, runner: .8, brute: 2, giant: 7 }; // damage to a pump in a second
const ROOF = 5.9, EDGE = 12.7, GUN = { mg: { hurt: 9, rate: 4.5, reach: 28, spread: .05, turn: 5, s: 1.35, up: .17, len: .8, sound: 'mg' }, gat: { hurt: 12, rate: 11, reach: 33, spread: .06, turn: 2.6, s: 1.25, up: .46, len: 1.35, sound: 'gat' } };
const AT = { mg: [[-8, -1, Math.PI], [8, -1, 0], [-3.4, -8.8, -Math.PI / 2], [3.4, -8.8, -Math.PI / 2]], gat: [[7.3, 8, .8], [-7.3, -8, -2.4], [-7.3, 8, 2.4], [7.3, -8, -.8]] }; // on the roof, and where each looks while there is nothing to do
export const PUMPS = [[-7.7, 2.65], [7.7, 2.65]]; // each right beside the middle post, out of the way
const whole = () => merge([box(.75, 1.6, .5, '#a4372b', 0, 1, 0), box(.6, .45, .54, '#14181a', 0, 1.45, 0), box(.79, .16, .54, '#d8d2c2', 0, 1.86, 0), box(.10, .34, .16, '#23272a', .43, 1.2, 0), cyl(.025, .025, .7, '#14181a', .47, .85, .08, 0, 0, .1, 6)]);
const torn = () => merge([box(.75, .5, .5, '#6e2a20', 0, .45, 0), box(.72, .10, .47, '#1c1a18', .02, .72, 0, 0, 0, .12), at(box(.75, 1.0, .5, '#7d2d22', 0, 0, 0), .95, .42, .45), box(.5, .38, .10, '#14181a', -.55, .32, .62, .5, .4, 0), cyl(.05, .05, .5, '#57544d', -.1, .9, .05, .3, 0, .25, 6), box(.34, .04, .3, '#d8d2c2', .3, .30, -.62, .2, .7, 0)]);
function at(g, x, y, z) { return g.rotateZ(1.35).rotateY(.5).translate(x, y, z); }

export class Depot { // G: the game's side, see main.js
  constructor(scene, home, station, G) {
    this.home = home; this.G = G; this.base = station; this.no = 0; this.life = [PUMP, PUMP]; this.have = { mg: 0, gat: 0 }; this.worn = Array(8).fill(0); this.quiet = 0; this.wait = 0; this.targets = []; this.crew = new Crew(this, G.crew); const g = this.g = new THREE.Group(), mat = this.mat = seeThrough(new THREE.MeshLambertMaterial({ vertexColors: true })); scene.add(g); const A = whole(), B = torn();
    this.pumps = PUMPS.map(([x, z]) => { const m = [A, B].map(q => { const o = new THREE.Mesh(q, mat); o.position.set(x, 0, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; }); m[1].visible = false; return m; });
    const foot = merge([cyl(.09, .13, .22, '#33383a', 0, .11, 0, 0, 0, 0, 10), cyl(.24, .24, .03, '#7d8386', 0, .015, 0, 0, 0, 0, 12)]), M = mg(2), base = gatBase(), head = gatHead(2), spin = gatBarrels(), mesh = q => { const m = new THREE.Mesh(q, mat); m.castShadow = true; return m; };
    this.guns = []; for (const k of ['mg', 'gat']) AT[k].forEach(([x, z, a], i) => { const T = GUN[k], o = new THREE.Group(); o.position.set(x, ROOF, z); o.scale.setScalar(T.s); o.visible = false; let m, sp = null; if (k === 'mg') { o.add(mesh(foot)); m = mesh(M); m.position.y = .2; o.add(m); } else { o.add(mesh(base)); m = mesh(head); m.position.y = .46; sp = mesh(spin); sp.position.set(.18, 0, 0); m.add(sp); o.add(m); } g.add(o); this.guns.push({ k, i, n: this.guns.length, T, o, m, spin: sp, x, z, a, rest: a, tilt: 0, aim: null, look: 0, cool: 0, speed: 0, kick: 0 }); });
  }
  place(height) { this.crew.clear(); this.y = height(this.home.x, this.home.z); this.g.position.set(this.home.x, this.y, this.home.z); }
  spot(i) { return [this.home.x + PUMPS[i][0], this.home.z + PUMPS[i][1]]; }
  get flow() { return ((this.life[0] > 0) + (this.life[1] > 0)) / 2; } // how fast it still fills a tank
  get gone() { return this.flow === 0; }
  get left() { return Math.round((this.life[0] + this.life[1]) / 2 / PUMP * 100); }
  get armed() { return this.have.mg + this.have.gat; }
  reset() { this.no = 0; this.base.whole3(); this.life = [PUMP, PUMP]; this.worn.fill(0); this.crew.stop(); this.show(); } // a new level: everything stands again
  fix(i) { this.no++; this.life[i] = PUMP; this.show(); } // the survivors have repaired this one
  fixShell(i) { this.no++; this.base.fix(i); }
  rebuild() { this.no++; this.base.whole3(); this.life = [PUMP, PUMP]; this.show(); }
  state() { return [this.no, ...this.life.map(v => Math.ceil(v)), ...this.base.life.map(v => Math.ceil(v))]; }
  heard([no, a, b, ...shell]) { if (no < this.no) return; this.base.heard(shell, no > this.no); if (no > this.no) { this.no = no; this.life = [a, b]; this.show(); return; } [a, b].forEach((v, i) => { if (v < this.life[i]) this.hurt(i, this.life[i] - v); }); } // what a friend's phone knows. Pumps only get worse until somebody builds new ones
  /* The guns: one number each that only ever grows, so phones agree by taking the larger one. Every repair adds 101, and what is missing from 100 comes on top. */
  gunLife(w) { return 100 - this.worn[w.n] % 101; }
  up(w) { return w.i < this.have[w.k]; } // on the roof
  works(w) { return this.up(w) && this.gunLife(w) > 0; }
  get ready() { return this.guns.filter(w => this.works(w)).length; }
  get broken() { return this.guns.filter(w => this.up(w) && this.gunLife(w) <= 0).length; }
  wearOut(w, to) { const was = this.gunLife(w), no = Math.floor(this.worn[w.n] / 101); this.worn[w.n] = to; if (this.up(w) && was > 0 && this.gunLife(w) <= 0 && Math.floor(to / 101) === no) { w.aim = null; this.G.broke(w, [this.home.x + w.x, this.y + ROOF + .6, this.home.z + w.z]); } }
  shake(i, n) { let best = 1e9, got = null; for (const w of this.guns) if (this.works(w)) { const d = Math.hypot(w.x - PUMPS[i][0], w.z - PUMPS[i][1]); if (d < best) { best = d; got = w; } } if (got) this.wearOut(got, this.worn[got.n] + Math.min(n, this.gunLife(got))); } // somebody tears at the pump below
  get worst() { return this.guns.filter(w => this.up(w) && this.gunLife(w) < 80).sort((a, b) => this.gunLife(a) - this.gunLife(b))[0] || null; }
  repair(w) { this.worn[w.n] = (Math.floor(this.worn[w.n] / 101) + 1) * 101; }
  wear() { return this.worn.map(Math.floor); }
  heardWear(l) { l.forEach((v, n) => { if (v > this.worn[n]) this.wearOut(this.guns[n], v); }); }
  hurt(i, n) { const was = this.life[i]; if (was <= 0) return; this.life[i] = Math.max(0, was - n); if (this.life[i] <= 0) { this.show(); this.G.down(i, this.spot(i)); } }
  show() { this.pumps.forEach(([a, b], i) => { a.visible = this.life[i] > 0; b.visible = !a.visible; a.rotation.set(0, 0, 0); }); }
  arm(have) { this.have = { ...have }; this.base.arm(have); for (const w of this.guns) w.o.visible = w.i < have[w.k]; }
  sees(w, z) { const hx = this.home.x, hz = this.home.z, dx = z.x - hx, dz = z.z - hz, d = Math.hypot(dx, dz); return d < EDGE + 1 || this.G.sight(hx + dx / d * EDGE, hz + dz / d * EDGE, z.x, z.z); } // the roof itself hides nobody
  pick(w) {
    const wx = this.home.x + w.x, wz = this.home.z + w.z; let best = 1e9, got = null; for (const z of this.targets) { if (z.life <= 0) continue; const d = Math.hypot(z.x - wx, z.z - wz); if (d > w.T.reach * (this.base.shining ? NIGHT : 1)) continue; const v = d + (z === w.aim ? -3 : 0) + (z.raid !== undefined && z.raid !== null ? -8 : 0) + (this.taken.has(z) ? 5 : 0); if (v < best) { const e = this.G.blocked(wx, wz, (z.x - wx) / d, (z.z - wz) / d, d, .5) ? this.targets.length >= 5 && this.G.dares(w, true) ? 6 : 99 : 0; if (e < 99 && v + e < best) { best = v + e; got = z; } } }
    if (got) this.taken.add(got); return got;
  }
  update(dt, on) {
    this.quiet -= dt; const { dead, dust } = this.G, hx = this.home.x, hz = this.home.z;
    this.pumps.forEach(([a, b], i) => { if (this.life[i] <= 0) { const [x, z] = this.spot(i); if (R01() < dt * 5) dust.emit(x + .3 * (R01() - .5), this.y + .9, z, 0, 1.4, 0, .4, 2.2, 1.6, .34, 2, .15); return; } const h = 1 - this.life[i] / PUMP, was = a.userData.hit || 0; a.userData.hit = Math.max(0, was - dt * 5); a.rotation.z = h * .16 + was * .05 * Math.sin(performance.now() / 26); if (h > .55 && R01() < dt * 3 * h) dust.emit(x0(this, i), this.y + 1.6, hz + PUMPS[i][1], 0, 1.2, 0, .25, 1.4, .8, .3, 2, .3); });
    this.busy = this.armed || this.base.up.lamp || this.G.manned(); if (!this.busy) { this.targets = []; return; } this.wait -= dt; if (this.wait < 0) { this.wait = .2; this.targets = on ? dead.filter(z => z.life > 0 && (!z.slot || z.kind === 'giant') && Math.hypot(z.x - hx, z.z - hz) < 38 && this.sees(null, z)) : []; } this.taken = new Set();
    for (const w of this.guns) {
      if (!w.o.visible) continue; const T = w.T; if (!this.works(w)) { w.aim = null; w.speed *= Math.exp(-dt * 2); w.m.rotation.z += (-.62 - w.m.rotation.z) * Math.min(1, dt * 5); w.m.rotation.x += (.38 - w.m.rotation.x) * Math.min(1, dt * 5); if (R01() < dt * 4) dust.emit(hx + w.x, this.y + ROOF + .7, hz + w.z, 0, 1.3, 0, .3, 1.8, 1.2, .32, 2, .14); continue; } w.m.rotation.x = 0; w.look -= dt; if (w.look < 0 || w.aim && w.aim.life <= 0) { w.look = .2; w.aim = on ? this.pick(w) : null; } const z = on ? w.aim : null, wx = hx + w.x, wz = hz + w.z, y0 = this.y + ROOF + T.up * T.s; let to = w.k === 'gat' || !on ? w.a : w.rest, tilt = z ? 0 : -.08; if (z) { to = Math.atan2(z.z - wz, z.x - wx); tilt = Math.atan2(z.y + 1.1 * z.size - y0, Math.hypot(z.x - wx, z.z - wz)); }
      const e = wrap(to - w.a); w.a = wrap(w.a + clamp(e * 7, -T.turn, T.turn) * dt); w.tilt += (tilt - w.tilt) * Math.min(1, dt * 6); w.kick *= Math.exp(-dt * 20); w.o.rotation.y = -w.a; w.m.rotation.z = clamp(w.tilt, -1.2, .2); w.m.position.x = -w.kick * .04; const go = !!z && Math.abs(e) < .16; if (w.spin) { w.speed += ((go ? 1 : 0) - w.speed) * Math.min(1, dt * (go ? 7 : 1.6)); w.spin.rotation.x += w.speed * dt * 34; }
      w.cool -= dt; if (go && w.cool <= 0 && (!w.spin || w.speed > .7)) { w.cool = Math.max(w.cool, -dt) + 1 / T.rate; this.fire(w, z, wx, y0, wz); }
    }
  }
  fire(w, z, x, y, zz) { // the zombie's own phone counts the hit. The others only show the shot
    const { shots, flash, hard, hit, me } = this.G, T = w.T, d = Math.hypot(z.x - x, z.z - zz), a = w.a + (R01() + R01() - 1) * T.spread, c = Math.cos(a), s = Math.sin(a), out = Math.min(T.len * T.s * Math.cos(w.tilt), d); w.kick = 1; const by = y + Math.sin(w.tilt) * out, far = Math.max(.4, d - out), miss = Math.abs(wrap(a - Math.atan2(z.z - zz, z.x - x))) * d > .55 * z.size; shots.push({ x: x + c * out, y: by, z: zz + s * out, a, u: 0, far, s: (z.y + 1.1 * z.size - by) / Math.max(1, far), told: 1, d: hard() ? 1 : 0 }); if (shots.length > 48) shots.shift();
    if (!miss && !z.far) { z.raid = z.raid === undefined ? null : z.raid; hit(z, T.hurt * (hard() ? DIAMOND.more : 1), c, s, .4, 'base'); } { const p = this.G.blocked(x, zz, c, s, d, .3, true); if (p && !p.far && (p.x - x) * c + (p.z - zz) * s > d * .8) this.G.stray(p, T.hurt, 'The gas station'); } /* it comes down from the roof: only somebody right in front of the target is in its way */ const near = Math.hypot(this.home.x - me.x, this.home.z - me.z); if (near < 30) { flash.position.set(x + c * out, by + .2, zz + s * out); flash.userData.v = Math.max(flash.userData.v || 0, .8); } if (this.quiet <= 0 && near < 70) { this.quiet = T.sound === 'gat' ? .13 : .08; noise.shot(T.sound, clamp(.75 - near / 90, .06, .7)); }
  }
}
const x0 = (d, i) => d.home.x + PUMPS[i][0];
