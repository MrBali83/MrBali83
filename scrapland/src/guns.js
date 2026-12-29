// Bullets, rockets and mines, and what a blast does to everything around it.
import * as THREE from 'three';
import { geo, sound } from 'engine';
import { rocketGeometry } from 'zombie/rocket.js';
import * as noise from 'zombie/noise.js';
import { ray, over } from './solid.js';
import { height } from './land.js';
const { box, cyl, merge } = geo, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), R01 = Math.random, span = (a, b) => a + (b - a) * R01();
export const MG = { rate: .11, dmg: 1.5, far: 31, cone: .26, heat: 3.4, cool: 1.5 }; // seconds between two bullets, damage of each, how far and how wide it finds something, seconds until it is hot, seconds until it fires again
export const KIT = { // what lies about: how many of it, damage, reach of the blast, name
  rocket: { n: 3, most: 9, dmg: 32, R: 5.5, v: 44, name: 'Rockets', wait: .38 },
  homing: { n: 2, most: 6, dmg: 24, R: 4.5, v: 29, name: 'Homing rockets', wait: .6 },
  mine: { n: 3, most: 9, dmg: 36, R: 5, name: 'Mines', wait: .45 },
};
export const ORDER = Object.keys(KIT);
const ZERO = { yaw: 0, up: 0 }, P = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), X = new THREE.Vector3(1, 0, 0), D = new THREE.Vector3(), J = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
// does the line from a to b touch this car? 0..1 along the line, or -1. more: metres added all round
export function strikes(c, ax, ay, az, bx, by, bz, more = 0) {
  const k = c.col, m = k; let t0 = 0, t1 = 1; const px = ax - m.x, pz = az - m.z, dx = bx - ax, dz = bz - az, dy = by - ay; for (const [p, d, h] of [[px * m.ca + pz * m.sa, dx * m.ca + dz * m.sa, m.hx + more], [pz * m.ca - px * m.sa, dz * m.ca - dx * m.sa, m.hz + more], [ay - m.y - m.h / 2, dy, m.h / 2 + .15 + more]]) { if (Math.abs(d) < 1e-6) { if (Math.abs(p) > h) return -1; continue; } let a = (-h - p) / d, b = (h - p) / d; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) return -1; } return t0;
}
const mineGeo = () => merge([cyl(.42, .50, .13, '#3a3f38', 0, .075, 0, 0, 0, 0, 14), cyl(.30, .34, .07, '#5b6152', 0, .16, 0, 0, 0, 0, 14), ...[0, 1, 2, 3, 4, 5].map(i => cyl(.03, .045, .09, '#9a7b3a', Math.cos(i * 1.047) * .38, .17, Math.sin(i * 1.047) * .38, 0, 0, 0, 6))]);
export class Guns {
  constructor(G) { // G: scene, dust, debris, foes(me) -> what can be shot, bases, toys, near(x, z), quake, haptics
    this.G = G; this.list = []; this.mines = []; this.lines = []; this.t = 0; const I = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.count = 0; o.frustumCulled = false; G.scene.add(o); return o; };
    this.rm = I(rocketGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true }), 16); this.mm = I(mineGeo(), new THREE.MeshLambertMaterial({ vertexColors: true }), 24); this.mm.castShadow = this.rm.castShadow = true; this.eye = I(new THREE.SphereGeometry(.075, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 24); this.eye.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(72), 3);
    this.beam = I(new THREE.BoxGeometry(1, .035, .035), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.4, 1.3), transparent: true, opacity: .8, depthWrite: false }), 60); this.fire = I(new THREE.SphereGeometry(.2, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3.6, 1.2) }), 24); this.light = new THREE.PointLight('#ffb060', 0, 26, 1.3); this.light.v = 0; G.scene.add(this.light);
  }
  clear() { this.list.length = this.mines.length = this.lines.length = 0; this.light.v = 0; for (const o of [this.rm, this.mm, this.eye, this.beam, this.fire]) o.count = 0; }

  /* ---- machine guns: by themselves, at whoever is in front ---- */
  look(f) { // the best thing in front of this car
    const c = f.car, a = c.a, wide = MG.cone * (f.wide || 1); let best = null, w = 1e9; for (const o of this.G.foes(f)) { const dx = o.x - c.x, dz = o.z - c.z, d = Math.sqrt(dx * dx + dz * dz); if (d > MG.far || d < .5) continue; const e = Math.abs(wrap(Math.atan2(dz, dx) - a)), lim = Math.max(wide, Math.atan2(o.r, d)); if (e > lim) continue; const v = d * (o.soft ? 1.35 : 1) + e * 26 - (f.aim && f.aim.o === o.o ? 5 : 0); if (v < w) { f.muzzle(A, 0); if (!this.sees(A.x, A.y, A.z, o)) continue; w = v; best = o; } } return best;
  }
  sees(x, y, z, o) { const t = ray(x, y, z, o.x, o.y + .8, o.z, c => o.door !== undefined && c.base === o.base && c.door === o.door || !!c.toy); return t > .97; }
  shoot(f, dt) {
    f.cool -= dt; f.lookT = (f.lookT || 0) - dt; if (f.lookT <= 0) { f.lookT = .1; const o = f.mute ? null : this.look(f); f.aim = o ? f.aim && f.aim.o === o.o ? Object.assign(f.aim, { q: o }) : { o: o.o, q: o, t: 0, yaw: 0, up: 0 } : null; }
    const a = f.aim, c = f.car; if (a) { const o = a.o, x = o.car ? o.car.x : a.q.x, z = o.car ? o.car.z : a.q.z, y = (o.car ? o.car.y : a.q.y) + .75; f.muzzle(A, 0); a.t += dt; a.yaw = wrap(Math.atan2(z - c.z, x - c.x) - c.a); a.up = Math.atan2(y - A.y, Math.sqrt((x - A.x) ** 2 + (z - A.z) ** 2)) - Math.asin(clamp(c.F.y, -1, 1)); }
    if (f.jam) { f.hot -= dt / MG.cool; if (f.hot <= 0) { f.hot = 0; f.jam = false; } return; } if (!a || a.t < (f.slow || .05) || f.shield > 1.5) { f.hot = Math.max(0, f.hot - dt / MG.cool * .7); return; } f.hot += dt / MG.heat; if (f.hot >= 1) { f.jam = true; return; } if (f.cool > 0) return; f.cool = MG.rate; f.side++; f.firedAt = this.t; if (f.spin !== undefined || f.gear.gat) f.spin = 1; for (const w of f.gear.guns) w.kick = f.side % 2 === f.gear.guns.indexOf(w) ? 1 : w.kick;
    const o = a.o, q = a.q, x = o.car ? o.car.x : q.x, z = o.car ? o.car.z : q.z, y = (o.car ? o.car.y : q.y) + span(.45, 1), d = Math.sqrt((x - c.x) ** 2 + (z - c.z) ** 2), off = (f.miss ?? .025) * d + .12; f.muzzle(A, f.side); B.set(x + span(-off, off), y + span(-off, off) * .4, z + span(-off, off)).sub(A).normalize().multiplyScalar(MG.far + 6).add(A); this.bullet(f, A, B, q);
  }
  far(f, dt) { // another phone's car: its fire as that phone tells it. What it hits is settled there
    f.cool -= dt; if (!f.firing || !f.alive || f.cool > 0) return; f.cool = MG.rate; f.side++; if (f.gear.gat) f.spin = 1; for (const w of f.gear.guns) w.kick = f.side % 2 === f.gear.guns.indexOf(w) ? 1 : w.kick; const c = f.car, a = f.aim || ZERO, yaw = c.a + a.yaw + span(-.012, .012), up = a.up + Math.asin(clamp(c.F.y, -1, 1)); f.muzzle(A, f.side); B.set(Math.cos(yaw) * Math.cos(up), Math.sin(up), Math.sin(yaw) * Math.cos(up)).multiplyScalar(MG.far + 6).add(A); this.bullet(f, A, B, null);
  }
  bullet(f, a, b, q) {
    const G = this.G; let t = ray(a.x, a.y, a.z, b.x, b.y, b.z), hit = null, what = ray.hit; for (const o of G.foes(f, 1)) { if (!o.o.car) continue; const s = strikes(o.o.car, a.x, a.y, a.z, b.x, b.y, b.z); if (s >= 0 && s < t) { t = s; hit = o.o; } }
    P.copy(b).sub(a).multiplyScalar(t).add(a); const near = G.near(a.x, a.z), nearB = G.near(P.x, P.z); this.lines.push({ ax: a.x, ay: a.y, az: a.z, dx: (P.x - a.x), dy: (P.y - a.y), dz: (P.z - a.z), t: 0, L: a.distanceTo(P) }); if (this.lines.length > 60) this.lines.shift(); if (near > .05) { noise.shot(f.gear.gat ? 'gat' : 'mg', near * (f.human ? .5 : .42)); this.flash(a.x, a.y, a.z, .16 * near, 1); }
    if (hit) { if (!f.far) hit.hurt(MG.dmg * (f.punch || 1), f, 'gun'); if (nearB > .1) { G.debris.sparks(2, P.x, P.y, P.z, 0, 0, 4); if (hit.human && R01() < .5) noise.tap(.8); } } else if (!f.far && what && what.toy) what.toy.shot(MG.dmg, f, P); else if (!f.far && what && what.base && what.door !== undefined) what.base.hurt(what.door, MG.dmg); if (!hit && t < 1 && nearB > .1) { if (what) G.debris.sparks(1, P.x, P.y, P.z, 0, 0, 3); G.dust.emit(P.x, P.y, P.z, 0, .6, 0, .12, .6, .4, .3, 0); }
  }

  /* ---- the big button ---- */
  fireSpecial(f) { const s = f.special, K = KIT[s.k]; if (!K || s.n < 1 || f.fireT > 0 || !f.alive) return false; f.fireT = K.wait; s.n--; const c = f.car, id = f.i * 1e5 + ++this.G.ids % 1e5; f.shield = Math.min(f.shield, .2); let o;
    if (s.k === 'mine') { const x = c.x + c.F.x * (c.geo.x0 - .9), z = c.z + c.F.z * (c.geo.x0 - .9); o = this.lay({ k: s.k, by: f, x, z, id }); }
    else { f.mount(A); const yaw = this.lead(f, K, s.k === 'homing' ? .8 : .20); o = this.launch({ k: s.k, by: f, x: A.x, y: A.y, z: A.z, a: yaw.a, up: yaw.up, v: K.v + clamp(f.speed * .5, 0, 12), to: yaw.o, id }); } if (this.G.net) this.G.net.fired(o);
    if (f.human) this.G.haptics.buzz(35); if (!s.n) s.k = ''; return true;
  }
  lay(o) { this.mines.push({ ...o, y: over(o.x, o.z), t: o.t || 0 }); if (this.mines.length > 24) this.mines.shift(); if (this.G.near(o.x, o.z) > .3) { noise.dry(); noise.thump(.5); } return o; }
  launch(o) { this.list.push({ ...o, t: 0, puff: 0 }); const c = o.by.car, x = Math.cos(o.a), z = Math.sin(o.a); noise.launch(G2(this.G, c)); this.flash(o.x, o.y, o.z, .7, .6); for (let i = 0; i < 5; i++) this.G.dust.emit(o.x - x, o.y, o.z - z, -x * 4 + span(-1, 1), .4, -z * 4 + span(-1, 1), .3, 1.6, .7, .4, 2, .8); return o; }
  burst(id, k, x, y, z, by, to) { // it blows up here. to: whoever it hit gets all of it. Told by the phone that fired it, or for a mine by the one whose car drove over it
    for (const l of [this.list, this.mines]) { const i = l.findIndex(o => o.id === id); if (i >= 0) l.splice(i, 1); } const K = KIT[k]; this.blast(x, y, z, { power: K.dmg * (by.punch || 1), R: K.R, by, to });
  }
  lead(f, K, wide) { const c = f.car; let best = null, w = wide; for (const o of this.G.foes(f)) { const dx = o.x - c.x, dz = o.z - c.z, d = Math.sqrt(dx * dx + dz * dz); if (d > 62) continue; const t = d / K.v, vx = o.o.car ? o.o.car.vx : 0, vz = o.o.car ? o.o.car.vz : 0, a = Math.atan2(dz + vz * t * .8, dx + vx * t * .8), e = Math.abs(wrap(a - c.a)) + (o.soft ? .06 : 0); if (e < w && this.sees(c.x, c.y + 1.4, c.z, o)) { w = e; best = { a, up: Math.atan2(o.y + .6 - A.y, d), o: o.o }; } } return best || { a: c.a, up: clamp(Math.asin(clamp(c.F.y, -1, 1)), -.2, .35), o: null }; }
  flash(x, y, z, v, s) { const l = this.light; if (v < l.v * .7) return; l.v = v; l.position.set(x, y + .6, z); }

  /* ---- a blast ---- */
  blast(x, y, z, { power, R, by, big = 0, skip = null, to = null }) { // every phone does this to the cars it drives
    const G = this.G, near = G.near(x, z), n = near > .05 ? big ? 16 : 10 : 0; for (let i = 0; i < n; i++) G.dust.emit(x + span(-.7, .7), y + span(0, .8), z + span(-.7, .7), span(-3.4, 3.4), span(1.5, 5.5), span(-3.4, 3.4), .7, 2.7, span(.35, .8), .95, 3); for (let i = 0; i < n * .8; i++) G.dust.emit(x + span(-1, 1), y + .4, z + span(-1, 1), span(-2, 2), span(1.5, 3.5), span(-2, 2), 1, 4.2, span(1.2, 2.6), .5, 2, .18); for (let i = 0; i < n; i++) { const a = i / n * 6.283; G.dust.emit(x, height(x, z) + .2, z, Math.cos(a) * 9, .3, Math.sin(a) * 9, .5, 2.4, .7, .32, 0); }
    if (near > .05) { G.debris.sparks(big ? 26 : 16, x, y, z, 0, 0, 12); G.debris.burst('metal', big ? 16 : 9, x, y + .3, z, 0, 0, 9, .5, [.16, .13, .11]); noise.boom(near * (big ? .8 : .62)); this.flash(x, y + 1, z, 2.2 * near, 1); } G.quakeAt(x, z, big ? .95 : .7); if (G.scar) G.scar(x, z, R * .42);
    if (power > 0 || big) for (const f of G.hittable()) { if (f === skip || f.far) continue; const c = f.car, k = c.col, dx = c.x - x, dz = c.z - z, u = clamp(-dx * k.ca - dz * k.sa, -k.hx, k.hx), v = clamp(dx * k.sa - dz * k.ca, -k.hz, k.hz), qx = c.x + k.ca * u - k.sa * v - x, qz = c.z + k.sa * u + k.ca * v - z, d = Math.sqrt(qx * qx + qz * qz + (c.y - y > 2 || y - c.y > 3 ? 40 : 0)); if (d > R && f !== to) continue; const e = f === to ? 1 : (1 - d / R) ** .7, l = Math.sqrt(dx * dx + dz * dz) || 1, m = Math.sqrt(c.m), F = (big ? 2.6 : 2.2 + power * .055) * e * m; if (f === by && big && !power) continue; c.rest = null; c.impulse(J.set(dx / l * F, F * .85, dz / l * F), D.set(-dx / l * k.hx * .5, -.1, -dz / l * k.hz * .5)); if (power > 0) { f.hurt(power * e * (f === by ? .5 : 1), by, 'blast'); if (f.dent) f.dent(x, y, z, e); } else if (f !== by) f.hurt(9 * e, by && by.by, 'blast'); }
    for (const o of G.toys.near(x, z, R)) o.shake(x, z, 1 - Math.sqrt((o.x - x) ** 2 + (o.z - z) ** 2) / R, by && by.score !== undefined && !big ? by : by && by.by || null); if (power > 0) for (const b of G.bases) for (const k of [0, 1]) if (!b.far && b.shut(k)) { const [u, v] = b.local(x, z), d = Math.sqrt((u - b.doors[k].x) ** 2 + Math.max(0, Math.abs(v) - 4) ** 2); if (d < R) b.hurt(k, power * 1.25 * (1 - d / R) ** .5); }
  }

  /* ---- everything in the air and on the ground ---- */
  step(dt) {
    const G = this.G; this.t += dt; let n = 0; for (let i = this.list.length - 1; i >= 0; i--) { const o = this.list[i], K = KIT[o.k]; o.t += dt; let gone = o.t > 3.2;
      if (o.k === 'homing') { let T = o.to; if (!T || !T.alive) T = o.to = this.seek(o); if (T) { const dx = T.car.x - o.x, dz = T.car.z - o.z, d = Math.sqrt(dx * dx + dz * dz), e = wrap(Math.atan2(dz, dx) - o.a); o.a += clamp(e, -dt * 2.6, dt * 2.6); o.up += (Math.atan2(T.car.y + .7 - o.y, Math.max(d, 1)) - o.up) * Math.min(1, dt * 5); } else o.up *= 1 - dt * 2; }
      else { const h = over(o.x, o.z) + .95; o.up += (clamp((h - o.y) * .22, -.35, .35) - o.up) * Math.min(1, dt * 4); } // it keeps to the height of a car's body over every bump
      const c = Math.cos(o.up), L = o.v * dt, bx = o.x + Math.cos(o.a) * c * L, by = o.y + Math.sin(o.up) * L, bz = o.z + Math.sin(o.a) * c * L; let t = ray(o.x, o.y, o.z, bx, by, bz, q => o.t < .5 && q.base && q.base === o.by.home), got = t < 1, to = null; for (const f of G.hittable()) { if (f === o.by && o.t < .6) continue; const s = strikes(f.car, o.x, o.y, o.z, bx, by, bz, .25); if (s >= 0 && s < t) { t = s; got = true; to = f; } }
      if (o.by.far) { if (gone) { this.list.splice(i, 1); continue; } if (got || o.held) { o.held = (o.held || 0) + dt; if (o.held > 1) this.list.splice(i, 1); continue; } } // the phone that fired it says where it hits
      else if (got || gone) { const x = o.x + (bx - o.x) * t, y = o.y + (by - o.y) * t, z = o.z + (bz - o.z) * t; if (G.net) G.net.burst(o, x, y, z, to); this.burst(o.id, o.k, x, y, z, o.by, to); continue; }
      o.x = bx; o.y = by; o.z = bz; if ((o.puff -= dt) < 0) { o.puff = .022; G.dust.emit(o.x - Math.cos(o.a) * .6, o.y, o.z - Math.sin(o.a) * .6, 0, .25, 0, .16, .95, .75, .42, 2, .75); G.dust.emit(o.x - Math.cos(o.a) * .5, o.y, o.z - Math.sin(o.a) * .5, 0, 0, 0, .13, .32, .12, .9, 3); }
      if (n < 16) { D.set(Math.cos(o.a) * c, Math.sin(o.up), Math.sin(o.a) * c); this.rm.setMatrixAt(n, M.compose(P.set(o.x, o.y, o.z), Q.setFromUnitVectors(X, D), S.setScalar(1.7))); this.fire.setMatrixAt(n, M.compose(P.addScaledVector(D, -.7), Q, S.setScalar(.7 + R01() * .5))); n++; } }
    this.rm.count = n; this.fire.count = n; if (n) this.rm.instanceMatrix.needsUpdate = this.fire.instanceMatrix.needsUpdate = true;
    let k = 0; const blink = this.t * 2.2 % 1 < .5; for (let i = this.mines.length - 1; i >= 0; i--) { const o = this.mines[i]; o.t += dt; let hit = o.t > 90; if (o.t > .7) for (const f of G.hittable()) { if (f === o.by && o.t < 3 || !f.alive || f.far) continue; const c = f.car.col, dx = o.x - c.x, dz = o.z - c.z; if (Math.abs(dx * c.ca + dz * c.sa) < c.hx + .7 && Math.abs(dz * c.ca - dx * c.sa) < c.hz + .7 && Math.abs(f.car.y - o.y) < 1.6) { hit = f; break; } } if (hit) { if (hit === true) { this.mines.splice(i, 1); this.blast(o.x, o.y + .3, o.z, { power: 0, R: 1, by: o.by }); continue; } if (G.net) G.net.burst(o, o.x, o.y + .3, o.z, hit); this.burst(o.id, 'mine', o.x, o.y + .3, o.z, o.by, hit); continue; }
      this.mm.setMatrixAt(k, M.compose(P.set(o.x, o.y, o.z), Q.identity(), S.setScalar(1.15))); this.eye.setMatrixAt(k, M.compose(P.set(o.x, o.y + .27, o.z), Q, S.setScalar(blink ? 1.25 : .7))); const mine = o.by.human; blink && o.t > .7 ? this.eye.instanceColor.setXYZ(k, mine ? .5 : 5, mine ? 4 : .5, .4) : this.eye.instanceColor.setXYZ(k, .12, .10, .09); k++; } this.mm.count = this.eye.count = k; if (k) { this.mm.instanceMatrix.needsUpdate = this.eye.instanceMatrix.needsUpdate = this.eye.instanceColor.needsUpdate = true; }
    n = 0; for (let i = this.lines.length - 1; i >= 0; i--) { const o = this.lines[i], len = Math.min(3.4, o.L); o.t += dt; const u = o.t * 150; if (u > o.L) { this.lines.splice(i, 1); continue; } const m = Math.min(o.L, u + len) - u; D.set(o.dx, o.dy, o.dz).divideScalar(o.L || 1); this.beam.setMatrixAt(n++, M.compose(P.set(o.ax, o.ay, o.az).addScaledVector(D, u + m / 2), Q.setFromUnitVectors(X, D), S.set(Math.max(.05, m), 1, 1))); } this.beam.count = n; if (n) this.beam.instanceMatrix.needsUpdate = true; S.setScalar(1);
    const l = this.light; l.v *= Math.exp(-dt * 11); l.intensity = l.v < .01 ? 0 : l.v * 70;
  }
  seek(o) { let best = null, w = 55; for (const f of this.G.foes(o.by)) { if (f.soft || !f.o.car) continue; const dx = f.x - o.x, dz = f.z - o.z, d = Math.sqrt(dx * dx + dz * dz) + Math.abs(wrap(Math.atan2(dz, dx) - o.a)) * 12; if (d < w) { w = d; best = f.o; } } return best; }
}
const G2 = (G, c) => .25 + .55 * G.near(c.x, c.z);
