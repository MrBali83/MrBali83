// Where you look from, and where your finger points: the same views and the same feel as in DriverLand and ZombieLand.
import * as THREE from 'three';
import { U } from 'engine';
import { cockpit } from 'driverbro/cockpit.js';
import { startOf, lockOf } from 'driverbro/cars.js';
import { height } from './land.js';
import { ray, over } from './solid.js';
import { CAR } from './stage.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), P = new THREE.Vector3(), V3 = new THREE.Vector3(), v2 = new THREE.Vector2(), R01 = Math.random, span = (a, b) => a + (b - a) * R01();
export const SHOTS = [{ n: 'From above' }, { n: 'Behind', back: 9.6, up: 4.5, ahead: 8, fov: 60 }, { n: 'Low and close', back: 6.4, up: 2.1, ahead: 9, fov: 66 }, { n: 'On the hood', hood: 1, fov: 60 }];
const WIDE = [.86, 1, 1.18], DIST = [.80, 1, 1.24];
export class View {
  constructor(stage, G) { // G: { save, me() your fighter, mode(), two(), pads, input, touch(), say(text), persist(), sheet() }
    this.S = stage; this.G = G; Object.assign(this, { pace: 2.2, headB: 0, rearV: 0, swingOn: false, swingT: 0, yawC: 0, blend: 1, reach: 9, shifted: 0, sitKey: '', shake: 0, zoom: 1, fromF: 50, T: undefined, Y: undefined, t: 0, dead: 0 }); this.turn = { a: 0, up: 0, held: false, home: false }; this.orbit = { yaw: 0, pitch: .20, zoom: 1, idle: 9 }; this.eye = new THREE.Vector3(0, 30, 20); this.at = new THREE.Vector3(); this.look = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0); this.from = new THREE.Vector3(); this.fromL = new THREE.Vector3(); this.ray = new THREE.Raycaster(); this.ray.layers.enable(CAR); this.to = { x: 0, z: 0 }; this.press = { rev: false, ahead: 0 };
  }
  get car() { return this.G.me().car; }
  get parked() { const m = this.G.mode(); return m !== 'play' && m !== 'over'; }
  get driving() { return !this.parked; }
  get seated() { return this.driving && this.G.save.inside && this.G.me().alive; }
  get low() { return this.driving && (this.G.save.inside || this.G.save.view > 0); }
  get hood() { return this.driving && !this.G.save.inside && this.G.save.view === 3 && this.G.me().alive; }
  fly(cut) { this.pace = 2.2; const c = this.car; this.from.copy(this.S.cam.position).sub(c.p); this.fromL.copy(this.at).sub(c.p); this.fromF = this.S.cam.fov; this.blend = cut ? 1 : 0; }
  set(v, inside) { const s = this.G.save; this.fly(inside || s.inside || v === 3 || s.view === 3); s.view = v; s.inside = inside; this.yawC = this.car.a; this.turn.a = this.turn.up = 0; this.G.say(inside ? 'Inside' : SHOTS[v].n); this.G.persist(); }
  next() { const s = this.G.save; if (s.inside) this.set(0, false); else if (s.view === 3) this.set(3, true); else this.set(s.view + 1, false); }
  quake(v) { this.shake = Math.min(1.1, Math.max(this.shake, v)); }

  /* ---- the finger: hold it where you want to drive ---- */
  finger(o) { const c = this.car, i = this.G.input; this.ray.setFromCamera(v2.set(i.x / innerWidth * 2 - 1, 1 - i.y / innerHeight * 2), this.S.cam); const { origin: a, direction: d } = this.ray.ray, k = d.y < -.03 ? (c.y + .5 - a.y) / d.y : 60; o.x = a.x + d.x * k - c.x; o.z = a.z + d.z * k - c.z; return o; }
  aims(o) {
    const c = this.car, i = this.G.input, v = Math.sqrt(c.vx ** 2 + c.vz ** 2), pr = this.press; if (this.low) { // the camera turns with the car, so the finger says how hard to turn; the bottom edge brakes and, once stopped, reverses
      const q = clamp((i.x / innerWidth - .5) * 2.3, -1, 1), e = Math.sign(q) * Math.abs(q) ** 1.4 * 1.5, down = i.y > innerHeight * (pr.rev ? .72 : .86), back = down && (c.rev || v < .9), a = back ? c.a + Math.PI + (this.headB > .5 || this.rearV > .5 ? e : -e) * .7 : c.a + e, l = down && !back ? 1 : 32; o.x = Math.cos(a) * l; o.z = Math.sin(a) * l; return o; }
    if (this.G.touch().turning) return o; const to = this.to; this.finger(to); const d = Math.sqrt(to.x * to.x + to.z * to.z), e = wrap(Math.atan2(to.z, to.x) - c.a), far = d > 7 && Math.abs(e) > 1.3 && !pr.rev && (v > 1.5 || Math.abs(e) < 1.9), q = far ? c.a + 1.3 * Math.sign(e) : c.a + e, l = Math.abs(e) > 1.9 && d > 2.2 && !far ? 12 : d < 3 ? d : 3 + (d - 3) * 2.2; o.x = Math.cos(q) * l; o.z = Math.sin(q) * l; return o;
  }
  want(o, dt) { // one press: once it has put the car in reverse it stays there, until the finger lifts or clearly goes in front of the car
    const c = this.car, i = this.G.input, pr = this.press; this.aims(o); if (c.rev) pr.rev = true; if (!pr.rev) return o; const front = this.low ? i.y < innerHeight * .72 : Math.abs(wrap(Math.atan2(o.z, o.x) - c.a)) < 1.2; pr.ahead = front ? pr.ahead + dt : 0; if (pr.ahead > .45 && c.vx ** 2 + c.vz ** 2 < .8) { pr.rev = false; return o; } if (!this.low && this.G.touch().turning) return o;
    const e = wrap(Math.atan2(o.z, o.x) - c.a), l = front ? 1 : Math.max(8, Math.sqrt(o.x * o.x + o.z * o.z)), a = c.a + (front ? Math.PI : Math.abs(e) < 2 ? 2 * (Math.sign(e) || 1) : e); o.x = Math.cos(a) * l; o.z = Math.sin(a) * l; return o;
  }
  let() { this.press.rev = false; this.press.ahead = 0; }

  /* ---- inside ---- */
  sit(on) { // seated: clear glass, and only the cab frame of the cockpit. Outside while driving nobody can look in, so what is inside is not drawn
    const f = this.G.me(), m = f.model, s = f.spec, see = on ? 1 : this.parked ? .7 : 0, key = see + m.key; if (key === this.sitKey) return; this.sitKey = key; if (on && !m.pit) m.pit = cockpit(m, { id: s.id, top: f.car.s.h / (m.k || 1), lean: !!s.own && s.own.b === 'van', dial: 160, key: startOf(s), lock: lockOf(s) }); if (m.pit) m.pit.show(on); U.uIn.value = see;
    const Q = m.parts, g = m.glassMat, clear = see > 0; if (g && g.transparent !== clear) { g.transparent = clear; g.needsUpdate = true; } if (Q.lid) { Q.lid.mesh.visible = !clear && !m.roofless; for (const n of ['cabin', 'bay', 'well']) if (Q[n]) Q[n].mesh.visible = clear && (!on || n === 'cabin'); } if (Q.dash) Q.dash.mesh.visible = !on && (clear || !!m.roofless || !Q.lid);
  }
  hoodAt() { const f = this.G.me(), m = f.model; if (m.hoodAt) return m.hoodAt; const g = f.car.geo; if (m.cab) return m.hoodAt = new THREE.Vector3(g.x1 + .2, 2.1, 0); const x = g.x1 - .75; let y = .6; for (const p of Object.values(m.parts)) { if (p.kind !== 'paint' && p.kind !== 'trim') continue; const a = p.mesh.geometry.attributes.position; for (let i = 0; i < a.count; i++) if (Math.abs(a.getX(i) + p.pv[0] - x) < .4 && Math.abs(a.getZ(i) + p.pv[2]) < .5) y = Math.max(y, a.getY(i) + p.pv[1]); } return m.hoodAt = new THREE.Vector3(x, y + .5, 0); } // a hand higher than in the other games: the guns stand there
  turning(dt) { // turned with two fingers. Standing still it stays, until you drive
    const T = this.turn, G = this.G, s = G.save; if (!this.driving || this.seated || this.hood) { T.a = T.up = 0; T.held = T.home = false; return; } const c = this.car, go = G.two() ? G.pads.gas > .1 || G.pads.brake > .1 : G.input.on; if (G.touch().turning) { T.home = false; T.held = c.vx ** 2 + c.vz ** 2 < 1; return; } if (T.held) { if (!go) return; T.held = false; T.home = true; } if (T.home) { const k = Math.exp(-dt * 3.2); T.a *= k; T.up *= k; if (Math.abs(T.a) + Math.abs(T.up) < .01) T.home = false; return; } if (SHOTS[s.view].back || Math.abs(T.a) < .14) { const k = Math.exp(-dt * 2.2); T.a *= k; if (SHOTS[s.view].back || Math.abs(T.up) < .08) T.up *= k; }
  }
  open(x, y, z, bx, by, bz) { return ray(x, y, z, bx, by, bz, c => !!c.brk || c.door !== undefined && !(c.pr > 0)); }

  /* ---- the camera ---- */
  step(dt, jump) {
    this.t += dt; const { S, G } = this, cam = S.cam, s = G.save, f = G.me(), c = f.car, m = f.model, st = Math.max(1, f.spec.len ? f.spec.len / 4.3 : 1), big = m.cab ? 1.36 : m.tall ? Math.max(1.05, st) : 1, wide = clamp(cam.aspect, .45, 1.9), v = Math.sqrt(c.vx ** 2 + c.vz ** 2), eye = this.eye, at = this.at, look = this.look, tall = innerWidth < innerHeight, T = this.turn, two = G.two(); let fov = 50, near = 1; this.shake = Math.max(0, this.shake - dt * 1.9); const q = this.shake ** 2 * 1.1; this.dead = f.alive || this.parked ? 0 : this.dead + dt;
    const isIn = this.seated, onHood = this.hood, V = SHOTS[s.view === 3 && !onHood ? 1 : s.inside && !isIn ? 1 : s.view]; this.sit(isIn); this.turning(dt); this.zoom += ((1 + v * .011) * big - this.zoom) * Math.min(1, dt * 2.2); const k = jump ? 1 : 1 - Math.exp(-dt * 4.5), ax = c.x + c.vx * .42, az = c.z + c.vz * .42; look.x += (ax - look.x) * k; look.z += (az - look.z) * k; look.y += (Math.max(c.y, height(look.x, look.z)) + 1 - look.y) * k;
    { const bv = this.low && !isIn && V.back, on = bv && c.rev, fast = on ? v > .8 : v > 1.5 || !bv; this.swingT = on === this.swingOn ? 0 : this.swingT + (fast ? dt : dt * .3); if (this.swingT > (on ? .7 : .35)) { this.swingOn = on; this.swingT = 0; } if (!bv) { this.swingOn = false; this.rearV = 0; } this.rearV += clamp((this.swingOn ? 1 : 0) - this.rearV, -dt * 1.25, dt * 1.05); } this.headB += ((isIn || onHood) && c.rev ? 1 - this.headB : -this.headB) * (1 - Math.exp(-dt * 6)); if (f.alive) this.yawC += wrap(c.a - this.yawC) * (jump ? 1 : 1 - Math.exp(-dt * 5.5)); this.up.set(0, 1, 0); S.reach = 14; S.look.set(c.x, 0, c.z);
    if (this.parked) { // the garage camera: it walks slowly round the car, one finger turns it and two zoom
      const O = this.orbit; O.idle += dt; if (O.idle > 6) O.yaw += dt * .14; const a = c.a + .60 + O.yaw, d = (tall ? 14.5 : 11.5) * big * st ** .6 * O.zoom, h = Math.cos(O.pitch) * d; eye.set(c.x + Math.cos(a) * h, c.y + Math.sin(O.pitch) * d + .5, c.z + Math.sin(a) * h); eye.y = Math.max(eye.y, height(eye.x, eye.z) + 1.2); const w = this.open(c.x, c.y + 1.6, c.z, eye.x, eye.y, eye.z); if (w < 1) eye.lerpVectors(P.set(c.x, c.y + 1.6, c.z), V3.copy(eye), Math.max(.4, w - .06)); at.set(c.x, c.y + (tall ? -1.15 * O.zoom : .7), c.z); fov = 50; S.look.set(c.x, 0, c.z);
    } else if (!this.low) { const back = mix(33, 22, clamp((wide - .45) / 1.1, 0, 1)), D = back * this.zoom * DIST[s.dist + 1] * s.zoom, T1 = clamp(1.0 + T.up, .5, 1.36), kt = jump ? 1 : Math.min(1, dt * (G.touch().turning ? 14 : 2.5)); this.T = jump || this.T === undefined ? T1 : this.T + (T1 - this.T) * kt; this.Y = jump || this.Y === undefined ? T.a : this.Y + wrap(T.a - this.Y) * kt; const h = Math.cos(this.T) * D; eye.set(look.x + Math.sin(this.Y) * h, look.y + Math.sin(this.T) * D, look.z + Math.cos(this.Y) * h); eye.y = Math.max(eye.y, height(eye.x, eye.z) + 1.2); at.copy(look); S.reach = eye.distanceTo(look); S.look.copy(look);
    } else if (!isIn && !onHood) { // behind the car. What is in the way brings the camera closer; while reversing it walks round and looks where the car goes
      const L = Math.max(.9, (f.spec.len || 2.2) / 2.2), rv = this.rearV, sw = rv * rv * (3 - 2 * rv), yw = this.yawC + T.a + sw * Math.PI + this.dead * .22, C = Math.cos(yw), Z = Math.sin(yw), full = V.back * (.55 + .45 * L) * (1 + v / 36 * .22) * DIST[s.dist + 1] * (1 + Math.min(.5, this.dead * .16)), hy = V.up * L * (1 + T.up * 1.6) + Math.min(2.6, this.dead); const w = this.open(c.x, c.y + 1.9, c.z, c.x - C * (full + .5), c.y + hy, c.z - Z * (full + .5)), b = Math.max(2.6, Math.min(full, w * (full + .5) - .5)); this.reach += (b - this.reach) * (jump ? 1 : 1 - Math.exp(-dt * (b < this.reach ? 14 : 2.5))); const R = this.reach;
      eye.set(c.x - C * R, c.y + mix(2.3, hy, clamp((R - 2.6) / Math.max(.1, full - 2.6), 0, 1)), c.z - Z * R); eye.y = Math.max(eye.y, height(eye.x, eye.z) + 1.1); at.set(c.x + C * V.ahead, c.y + 1.1 - (two && tall ? 2.1 : tall ? .9 : 0), c.z + Z * V.ahead); fov = V.fov + v / 5; S.look.set(c.x + C * 24, 0, c.z + Z * 24);
    } else { // bolted to the car
      m.root.updateMatrixWorld(true); near = isIn ? .12 : .15; const g = c.geo, back = this.headB > .5, rh = Math.min(2.3, c.s.h * .86); if (isIn && !back) { const p = m.pit; p.turn(-c.steer * 4.2); p.key && p.key(1); eye.copy(p.eye); at.set(p.eye.x + 6, p.eye.y - (tall ? 1.25 : .8), p.eye.z + c.steer * 1.6 + .25); fov = tall ? 78 : 58; } else if (back) { eye.set(g.x0 - .15, rh, 0); at.set(g.x0 - 6, rh - 1.4, 0); fov = tall ? 78 : 58; } else { const p = this.hoodAt(); eye.copy(p); at.set(p.x + 8, p.y - (tall ? 1.3 : .9), c.steer * 1.4); fov = tall ? 76 : 58; } if (isIn) m.pit.gauges(v * 5.04, c.rpm, c.rev || c.thr < -.05 ? 'R' : c.gear, f.life / f.most * 100, S.dark, 'run', 1);
      m.body.localToWorld(eye); m.body.localToWorld(at); this.up.copy(c.U); this.up.y += 1.1; this.up.normalize(); S.look.set(c.x + Math.cos(c.a) * 24, 0, c.z + Math.sin(c.a) * 24);
    }
    { const sh = this.parked && !tall ? innerWidth * .19 : 0; if (sh !== this.shifted) { this.shifted = sh; if (sh) cam.setViewOffset(innerWidth, innerHeight, sh, 0, innerWidth, innerHeight); else cam.clearViewOffset(); } } // the card is on the right
    if (this.blend < 1) { this.blend = Math.min(1, this.blend + dt * this.pace); const e = 1 - (1 - this.blend) ** 3; eye.lerpVectors(P.copy(c.p).add(this.from), V3.copy(eye), e); at.lerpVectors(P.copy(c.p).add(this.fromL), V3.copy(at), e); fov = mix(this.fromF, fov, e); } if (!this.parked) fov = Math.min(100, fov * WIDE[s.fov + 1]); if (Math.abs(cam.fov - fov) > .01 || cam.near !== near) { cam.fov = fov; cam.near = near; cam.updateProjectionMatrix(); }
    const q1 = this.low ? q * (isIn ? .06 : .3) : q; cam.position.set(eye.x + span(-q1, q1), eye.y + span(-q1, q1), eye.z + span(-q1, q1)); cam.up.copy(this.up); cam.lookAt(at); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  }
}
