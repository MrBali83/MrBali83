// One of the four in the battle: a car with its driver, its damage, its weapons and its points. You, the computer and a friend are all the same here.
// far: another phone drives this car. Then it only shows here what that phone says, and what happens to it is told to that phone (see party.js).
import * as THREE from 'three';
import { crash, dress, fresh, swing, sound, Nitro } from 'engine';
import { petrol } from 'driverbro/cars.js';
import { body, join, leave, shape, step, rescue } from './bodies.js';
import { carModel, arm, lifeOf } from './fleet.js';
import { CAR } from './stage.js';
import { over } from './solid.js';
import * as noise from 'zombie/noise.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, R01 = Math.random, span = (a, b) => a + (b - a) * R01(), P = new THREE.Vector3(), P2 = new THREE.Vector3(), J = new THREE.Vector3();
export const TOP = 27, BACK = 4, SAFE = 3; // metres a second at the most, seconds until a wreck is replaced, seconds nobody can hurt a new car
const STAYS = n => n === 'hood' || n.startsWith('wheel'); // the hood carries the guns, and nobody fights on three wheels
export class Fighter {
  constructor(G, i) { Object.assign(this, { G, i, name: '', human: false, far: null, friend: null, brain: null, seat: '', lives: 0, life: 100, most: 100, alive: false, on: false, back: 0, shield: 0, score: 0, kills: 0, smashed: 0, flags: 0, deaths: 0, carry: null, by: null, byT: 9, aim: null, special: { k: '', n: 0 }, hot: 0, jam: false, cool: 0, side: 0, fireT: 0, want: { x: 0, z: 0, go: false, gas: 0, brake: 0, steer: 0, hands: 1 }, smokeT: 0, wreckT: 0, tell: 0, sore: 0, nos: 0 }); this.car = body(this); this.D = fresh(); this.nitro = null; }
  get x() { return this.car.x; } get y() { return this.car.y; } get z() { return this.car.z; }
  get person() { return !this.brain; } // you or a friend
  get speed() { return Math.sqrt(this.car.vx ** 2 + this.car.vz ** 2); }
  suit(spec, look, gear, env) { // the car this driver sits in
    const m = carModel(spec.id, look, env, 'f' + this.i); this.model = m; this.spec = spec; this.look = look; this.gearWant = gear; this.G.scene.add(m.root); this.gear = arm(m, this.i, gear, env); m.root.traverse(o => { o.userData.ly ??= o.layers.mask; if (!this.human) o.layers.mask = o.userData.ly; else o.layers.set(CAR); }); // see CAR in stage.js
    const vmax = Math.min(TOP, spec.vmax); this.car.setup({ ...spec, vmax }, m.geo); this.car.power = 1; this.most = lifeOf(spec.phys.m); this.plate = [1, .85, .72, .62][gear && gear.armour || 0]; this.nitro = null; this.car.nos = 1; if (look && look.x && petrol(spec.id)) this.nitro = new Nitro(this.car);
    this.clean(); return this;
  }
  clean() { this.D = fresh(); this.car.mech = this.D.mech; this.model.rebuild([]); dress(this.model, this.D); for (const m of this.model.mats) m.color.setScalar(1); for (const k in this.model.open) this.model.open[k] = 0; if (this.model.pod) this.model.pod.visible = true; this.burnt = false; this.life = this.most; this.sore = 0; }
  fresher() { this.D = fresh(); this.car.mech = this.D.mech; this.model.rebuild([]); dress(this.model, this.D); } // the dents are beaten out
  place(x, z, a) { const c = this.car; c.x = x; c.z = z; c.a = a; c.y = over(x, z) + .12; c.stop(); c.over = 0; c.pin.t = 0; c.lying = 0; shape(c); }
  enter(x, z, a) { this.clean(); this.place(x, z, a); this.alive = this.on = true; this.shield = SAFE; this.back = 0; this.by = null; this.byT = 9; this.hot = 0; this.jam = false; this.nos = 1; if (this.nitro) this.nitro.rest(); join(this.car); this.model.root.visible = true; }
  gone() { this.alive = this.on = false; leave(this.car); if (this.model) this.model.root.visible = false; }

  /* ---- knocks ---- */
  hit(h, other) {
    const G = this.G, c = this.car; if (h.kind === 'dead' || !this.on) return; P.copy(h.p).applyQuaternion(c.q).add(c.ref(P2)); const near = G.near(P.x, P.z);
    if (!this.alive) { if (h.v > 4) { G.debris.sparks(5, P.x, P.y, P.z, c.vx * .4, c.vz * .4, 6); if (near > .1) sound.crash(Math.min(.6, h.v * .03) * near); } return; }
    const D = this.D, r = crash(D, other && h.v > 4 ? { ...h, e: h.e * 3 } : h, this.model, this.spec.armor * this.plate); if (!r) return; for (const l of [r.off, D.off]) for (let i = l.length - 1; i >= 0; i--) if (STAYS(l[i])) l.splice(i, 1);
    { const m = D.mech; m.blown = 0; m.gone.fill(0); for (const [k, v] of [['engine', .22], ['rad', .2], ['trans', .1], ['brake', .15], ['steer', .15]]) m[k] = Math.min(m[k], v); m.align = clamp(m.align, -.12, .12); for (const [l, v] of [[m.susp, .2], [m.tyre, .08], [m.rub, 0]]) for (let i = 0; i < l.length; i++) l[i] = Math.min(l[i], v); } // it gets worse, but it always drives
    const S = Math.min(1, r.S); if (near > .06) { sound.crash(S * near); if (r.glass) sound.glass(); } if (this.human) { G.haptics.buzz(18 + S * 90); G.quake(S * .9); } G.debris.sparks(4 + S * 18 | 0, P.x, P.y, P.z, c.vx * .4, c.vz * .4, 6 + S * 6); if (r.glass) G.debris.burst('glass', 14, P.x, P.y + .3, P.z, c.vx * .5, c.vz * .5, 5, .9);
    for (const n of r.off) if (this.model.parts[n] && !n.startsWith('win')) G.debris.part(this.model, this.model.parts[n], c, 3 + S * 5); dress(this.model, D);
    if (this.far || other && G.net && !G.net.first(this, other.who, h.v)) return; const front = h.p.x > c.geo.x1 * .62; let loss = r.loss * .16; if (other) { const w = other.who, v = Math.max(0, h.v - 4); loss = v * 1.5 * Math.sqrt(clamp(other.m / c.m, .4, 2.5)) * (front ? .4 : 1) * (w && w.gear && w.gear.want.armour > 2 && !front ? 1.35 : 1); if (loss > 0) this.hurt(loss * this.plate, w && w.hurt && w.alive !== undefined ? w : null, 'ram'); } else this.hurt(Math.min(12, loss * this.plate), null, 'wall');
  }
  hurt(n, by, how) { // by: the fighter who did it
    if (!this.alive || !(n > 0) || this.G.calm) return 0; if (this.shield > 0 && how !== 'void') return 0; if (this.far) { this.far.hurt(n, by, how); return n; } if (by && by !== this) { this.by = by; this.byT = 0; if (by.dmg !== undefined) n *= by.dmg; } this.life = Math.max(0, this.life - n); this.tell = 1; this.sore = Math.min(1, this.sore + n / 30); if (this.human && how !== 'wall') this.G.felt(n, by, how); if (this.life <= 0) this.explode(by && by !== this ? by : this.byT < 6 ? this.by : null, how); return n;
  }
  heal(n) { const was = this.life; this.life = Math.min(this.most, this.life + n); return this.life - was; }
  explode(by, how) { // everything that can come off flies, the rest burns where it stands
    const G = this.G, c = this.car, m = this.model, D = this.D; this.alive = false; this.life = 0; this.back = BACK; this.deaths++; this.lives++; if (G.net && !this.far) G.net.died(this, by, how); this.wreckT = 0; this.burnt = true; c.brake = 0; if (this.nitro) this.nitro.rest(); G.blast(c.x, c.y + .7, c.z, { power: 0, R: 4, by: this, big: 1 });
    for (const n of ['doorL', 'doorR', 'doorBL', 'doorBR', 'boot', 'bumperF', 'bumperR', 'mirrorL', 'mirrorR']) if (m.parts[n] && !D.off.includes(n) && R01() < .75) { D.off.push(n); G.debris.part(m, m.parts[n], c, 7); } for (const i of [R01() * 2 | 0, m.wheels.length - 1 - (R01() * 2 | 0)]) { D.mech.gone[i] = 1; G.debris.wheel(m, i, c, 8); } dress(m, D); for (const q of m.mats) q.color.setScalar(.085); if (m.pod) m.pod.visible = false;
    c.impulse(J.set(span(-1.2, 1.2), 5.2, span(-1.2, 1.2)).multiplyScalar(c.m), P2.set(span(-.6, .6), 0, span(-.5, .5))); G.fell(this, by, how);
  }

  /* ---- driving ---- */
  steps(h) { // one step of the physics
    const c = this.car, w = this.want; if (!this.alive) { step(c, h, true); return; } if (this.nitro && this.human) this.G.boost(this, h); if (w.hands === 2) c.manual(h, { gas: w.gas, brake: w.brake, steer: w.steer, hand: 0, lever: 0 }); else c.pilot(h, w.x, w.z, w.go); step(c, h, false);
  }
  after(dt) { // once a picture, after the steps
    const c = this.car, G = this.G; this.shield = Math.max(0, this.shield - dt); this.byT += dt; this.tell = Math.max(0, this.tell - dt * .4); this.sore = Math.max(0, this.sore - dt * 1.6); if (this.model) this.model.settle(2); if (this.alive) this.far || rescue(c, dt, !!this.brain); else this.wreckT += dt;
    const k = this.life / this.most, near = G.near(c.x, c.z); if (near < .02) return; const g = c.geo, fx = c.F.x, fz = c.F.z, x = c.x + fx * g.x1 * .62, z = c.z + fz * g.x1 * .62, y = c.y + c.s.h * .62;
    if (!this.alive) { if (this.wreckT < 14) { const f = clamp(1.4 - this.wreckT / 9, .15, 1); if (R01() < dt * 20 * f) G.dust.emit(c.x + span(-1.4, 1.4) * fx + span(-.5, .5), c.y + span(.4, 1.1), c.z + span(-1.4, 1.4) * fz + span(-.5, .5), span(-.4, .4), span(1.2, 2.4), span(-.4, .4), .35, 1.1, span(.35, .7), .9 * f, 3); if (R01() < dt * 11 * f) G.dust.emit(c.x + span(-.8, .8), c.y + 1.2, c.z + span(-.8, .8), .3, 2.1, .1, .6, 3.2, 2.6, .42 * f, 2, .10); } }
    else if (k < .5) { if (R01() < dt * (k < .25 ? 13 : 6)) G.dust.emit(x + span(-.25, .25), y, z + span(-.25, .25), c.vx * .3, 1.5, c.vz * .3, .3, 1.6, 1.5, k < .25 ? .45 : .28, 2, k < .25 ? .12 : .5); if (k < .25 && R01() < dt * 12) G.dust.emit(x + span(-.3, .3), y - .1, z + span(-.3, .3), c.vx * .55, 1.3, c.vz * .55, .22, .5, .4, .85, 3); }
    const v = this.speed; if (c.ground && v > 3 && near > .2) { const b = c.wheels.slice(-2), soft = b[0].surf === 'gravel'; if (R01() < dt * v * (soft ? 1.5 : .22) * near) for (const w of b) G.dust.emit(w.px, w.py + .2, w.pz, c.vx * .25 + span(-.4, .4), .7, c.vz * .25 + span(-.4, .4), .35, soft ? 1.9 : 1.2, .9, soft ? .24 : .12, 0); if ((c.slip > .55 || c.burn > .4) && b[0].surf === 'road' && R01() < dt * 26) { const w = b[R01() * 2 | 0]; G.dust.emit(w.px, w.py + .15, w.pz, c.vx * .2, .6, c.vz * .2, .4, 2.2, 1.3, .30, 2, .8); } }
    if (this.human || near > .5) { const b = c.wheels.slice(-2), t = this.tracks; if (t) t.add([b[0].px, b[0].pz], [b[1].px, b[1].pz], .24, c.ground && (b[0].surf === 'gravel' || c.slip > .5), 0, 0); }
  }
  show(dt, dark, blink) { // the model follows the body
    const m = this.model, c = this.car, D = this.D; if (!m) return; const br = c.brake > .1 && this.speed > .5; swing(m, dt * 1.8, true); m.root.position.copy(c.ref(P)); m.root.quaternion.copy(c.q); for (let i = 0; i < c.wheels.length; i++) { const w = c.wheels[i], q = m.wheels[i]; q.steer.position.y = q.y0 + w.comp - c.s.sag; q.steer.rotation.set(-q.side * D.mech.susp[i] * .16, -c.steer * w.turn, 0); q.spin.rotation.z = -w.spin; }
    const on = this.alive && dark > .15 ? Math.max(.75, dark) : 0; if (this.alive) { m.beam(on, false); m.tailMat.color.setRGB(.35 + on * .6 + (br ? .8 : 0), .03, .03); m.backMat.color.setScalar(c.rev || c.thr < -.05 ? 1.6 : .55); const f = this.shield > 0 && blink; for (const q of [m.blinkL, m.blinkR]) q.color.setRGB(f ? 2.3 : .42, f ? 1 : .2, f ? .07 : .04); } else m.beam(0, false);
    for (const q of m.mats) if (q.userData.env) q.envMapIntensity = q.userData.env * mix(.95, .30, dark) * (this.burnt ? .15 : 1);
    if (this.gear) { const a = this.aim, yaw = a ? a.yaw : 0, up = a ? a.up : 0, k = Math.min(1, dt * 12); for (const w of this.gear.guns) { w.a += (clamp(yaw, -.3, .3) - w.a) * k; w.look += (clamp(up, -.15, .25) - w.look) * k; w.m.rotation.set(0, -w.a, w.look); w.kick = Math.max(0, w.kick - dt * 9); w.m.position.x = -w.kick * .06; } const g = this.gear.gat; if (g) { const e = Math.atan2(Math.sin(yaw - g.a), Math.cos(yaw - g.a)); g.a += clamp(e, -dt * 7, dt * 7); g.o.rotation.y = -g.a; g.look += (clamp(up, -.3, .3) - g.look) * k; g.m.rotation.z = g.look; this.spin = Math.max(0, (this.spin || 0) - dt * 1.4); g.turn += this.spin * dt * 34; g.spin.rotation.x = g.turn; } }
  }
  muzzle(o, k) { // where the next bullet leaves
    const g = this.gear, c = this.car; if (g.guns.length) { const w = g.guns[k % g.guns.length]; o.set(w.at[0] + .85, w.at[1] + .17, w.at[2]); } else if (g.gat) { const s = g.gat.s, w = g.gat; o.set(w.at[0] + Math.cos(w.a) * 1.4 * s, w.at[1] + .92 * s, w.at[2] + Math.sin(w.a) * 1.4 * s); } else o.set(c.geo.x1, c.s.h * .6, 0); return o.applyQuaternion(c.q).add(c.ref(P2));
  }
  mount(o) { const p = this.model.pod.position; return o.set(p.x + .5, p.y + .15, p.z).applyQuaternion(this.car.q).add(this.car.ref(P2)); } // where a rocket leaves
}
