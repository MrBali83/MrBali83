// What the workshop sells, and how it works in a fight. Kept and used in this game only.
import * as THREE from 'three';
import * as noise from './noise.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), R01 = Math.random;

/* ================= the workshop ================= */
export const EARN = { walker: 1, runner: 2, brute: 8, saved: 20, level: 20 }; // scrap
export const ARMOUR = [ // crash: how much of a crash still hurts. glass: how much longer a window holds
  { crash: 1, glass: 1 }, { cost: 40, crash: .7, glass: 1.15, name: 'Body plates', text: 'Steel on the doors, hood and sides. Crashes hurt 30% less.' },
  { cost: 120, crash: .55, glass: 1.9, name: 'Window grilles', text: 'Bars on every window. They hold out almost twice as long.' },
  { cost: 240, crash: .45, glass: 2.2, name: 'Spikes and wheel plates', text: 'Zombies you hit are impaled. Wheels cannot be torn off.' }];
export const AMMO = { guns: 2000, gatling: 5000, turrets: 4000 }; // rounds on board, for all barrels of a kind together. Only the gas station has more
const suv = (m, ride) => !m.cab && (ride.own ? ['suv', 'pickup'].includes(ride.own.b) : ride.id === 'atlas');
export const WEAPONS = {
  shock: { cost: 200, name: 'Anhilator', text: 'Solar powered. One press kills every zombie within 2 metres.', who: 'the Zafira, the ML 550 and the truck', fits: m => m.cab || m.top >= 1.6 },
  guns: { cost: 180, name: 'Machine guns', text: 'Two on the hood, 2000 rounds. Hold to fire, tap for automatic.', who: 'the Zafira, BMW, Mazda and ML 550', fits: (m, ride) => !m.cab && !!m.parts.hood && (ride.own ? ride.own.b !== 'hatch' : ['bmw', 'zafira', 'mazda', 'atlas'].includes(ride.id)) },
  gatling: { cost: 300, name: 'Gatling gun', text: 'Turns on the roof, 5000 rounds. Hold to fire, tap to lock on by itself.', who: 'the ML 550 and the truck', fits: (m, ride) => m.cab || suv(m, ride) },
  turrets: { cost: 300, name: 'Four roof guns', text: 'They turn and find zombies. 4000 rounds. Hold to fire, tap for automatic.', who: 'the truck', fits: m => m.cab },
};
export const EMPTY = { armour: 0, shock: 0, guns: 0, gatling: 0, turrets: 0 };
export const gearOf = (save, id) => { const g = save.gear && typeof save.gear === 'object' ? save.gear[id] : null, o = { ...EMPTY }; if (g && typeof g === 'object') { o.armour = clamp(Math.floor(+g.armour) || 0, 0, 3); for (const k in WEAPONS) o[k] = g[k] ? 1 : 0; } return o; };

/* ================= numbers to tune ================= */
const TYPE = { // heat: seconds of fire until it is too hot. cool: seconds until it is cold again. arc: how far it turns from straight ahead
  guns: { hurt: 9, rate: 5.5, reach: 19, spread: .07, arc: 1.35, heat: 5, cool: 6, sound: 'rifle', len: .8, up: .17 }, gatling: { hurt: 12, rate: 17, reach: 23, spread: .09, arc: 9, heat: 6, cool: 8, sound: 'truck', len: 1.35, up: .46 }, turrets: { hurt: 8, rate: 2.6, reach: 14, spread: .06, arc: 9, heat: 1e9, cool: 1, sound: 'pistol', len: .72, up: .19 },
};
const TURN = 2.2; // radians a second: the gatling is heavy
export const RIP = 3; // seconds a big one needs to tear something off
const REACH = 2, SUN = 16, DARK = 32; // metres round the car; seconds to charge in the sun and at night (the battery helps)

export class Arms { // G: the game's side, see main.js
  constructor(scene, G) {
    this.G = G; this.gear = null; this.guns = { guns: {}, gatling: {}, turrets: {} }; this.load(); this.reset(); const n = 420; this.bolts = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: new THREE.Color(1.6, 3.2, 6), transparent: true, depthWrite: false })); this.bolts.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); this.bolts.frustumCulled = false; this.bolts.geometry.setDrawRange(0, 0); scene.add(this.bolts);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 2.6, 5), transparent: true, opacity: 0, depthWrite: false })); this.ring.visible = true; this.ring.frustumCulled = false; scene.add(this.ring); this.P = new THREE.Vector3(); this.Q = new THREE.Vector3();
  }
  reset() { this.charge = 1; for (const k in this.guns) Object.assign(this.guns[k], { heat: 0, hot: false, held: false }); this.zap = 0; this.targets = []; this.wait = 0; this.speed = 0; this.quiet = 0; }
  load(o) { this.ammo = {}; for (const k in AMMO) this.ammo[k] = o ? clamp(Math.floor(+o[k]) || 0, AMMO[k] * .3, AMMO[k]) : AMMO[k]; } // a level never starts with empty guns
  barrels(k) { const g = this.gear; return !g ? [] : k === 'gatling' ? g.gat ? [g.gat] : [] : g[k]; }
  get fitted() { return Object.keys(AMMO).filter(k => this.barrels(k).length); }
  get low() { return this.fitted.some(k => this.ammo[k] < AMMO[k] * .15); }
  get short() { return this.fitted.some(k => this.ammo[k] < AMMO[k] * .9); }
  release() { for (const k in this.guns) this.guns[k].held = false; }
  refill(dt) { let more = false; for (const k of this.fitted) if (this.ammo[k] < AMMO[k]) { this.ammo[k] = Math.min(AMMO[k], this.ammo[k] + AMMO[k] * dt / 4); more = true; } return more; } // true while there is something to fill
  shock() { // everything dead within reach of the bodywork dies, also what hangs on it
    if (!this.gear || !this.gear.wires || this.charge < 1) { noise.dry(); return false; } this.charge = 0; this.zap = .55; const { car, dead, hit } = this.G, g = car.geo, l = [];
    for (const z of [...dead]) { if (z.life <= 0) continue; const ex = z.x - car.x, ez = z.z - car.z, u = ex * car.F.x + ez * car.F.z - (g.x0 + g.x1) / 2, w = -ex * car.F.z + ez * car.F.x, du = Math.max(0, Math.abs(u) - (g.x1 - g.x0) / 2), dw = Math.max(0, Math.abs(w) - g.hw), d = Math.hypot(du, dw); if (d > REACH + .2 && !z.slot) continue; l.push(z); const n = Math.hypot(ex, ez) || 1; hit(z, 1e6, ex / n, ez / n, 3); z.fry = 1.1; }
    this.struck = l; noise.zap(l.length); return true;
  }
  look() { // who could be shot at, nearest first
    const { car, dead, sight } = this.G, l = []; for (const z of dead) { if (z.life <= 0) continue; const d = Math.hypot(z.x - car.x, z.z - car.z); if (d < 25) l.push([d, z]); } l.sort((a, b) => a[0] - b[0]); this.targets.length = 0; for (const [d, z] of l.slice(0, 14)) if (z.slot || sight(car.x, car.z, z.x, z.z)) this.targets.push([d, z]);
  }
  pick(w, T, i) { const { car } = this.G; let best = 1e9, got = null; this.at(w, this.P); for (const [, z] of this.targets) { if (z.life <= 0 || z.slot && T !== TYPE.turrets) continue; const dx = z.x - this.P.x, dz = z.z - this.P.z, d = Math.hypot(dx, dz), a = Math.abs(wrap(Math.atan2(dz, dx) - car.a)); if (d > T.reach || a > T.arc || d < 1.2 && !z.slot) continue; const v = d + (z === w.aim ? -1.5 : 0) + (z.slot ? -6 : 0) + (this.taken.has(z) ? 5 : 0) + (z.kind === 'brute' ? -2 : 0) + Math.abs(wrap(Math.atan2(dz, dx) - car.a - w.a)) * .8; if (v < best) { best = v; got = z; } } if (got) this.taken.add(got); return got; }
  at(w, o) { return this.G.local(w.at[0], w.at[1], w.at[2], o); }
  fire(w, T, i) {
    const { car, dead, hit, sight, shots, dust, debris, flash } = this.G, big = w.s || 1, kind = T === TYPE.guns ? 'guns' : T === TYPE.gatling ? 'gatling' : 'turrets'; if (this.ammo[kind] < 1) return; this.ammo[kind] = Math.floor(this.ammo[kind]) - 1; if (this.ammo[kind] < 1) this.G.empty(kind); const P = this.at(w, this.P), dir = car.a + w.a + (R01() + R01() - 1) * T.spread, dx = Math.cos(dir), dz = Math.sin(dir), side = T === TYPE.turrets ? .05 : 0, tl = w.m.rotation.z, piv = w.base ? .46 : 0, out = (T.len * Math.cos(tl) - (T.up - piv) * Math.sin(tl)) * big, bx = P.x + dx * out - dz * side, bz = P.z + dz * out + dx * side, by = P.y + (piv + T.len * Math.sin(tl) + (T.up - piv) * Math.cos(tl)) * big; w.kick = 1; let best = T.reach + 4, got = null;
    if (w.aim && w.aim.slot) { got = w.aim; best = Math.hypot(got.x - bx, got.z - bz); } else { for (const z of dead) { if (z.life <= 0 || z.slot) continue; const ex = z.x - bx, ez = z.z - bz, u = ex * dx + ez * dz; if (u < -.6 || u > best || Math.abs(-ex * dz + ez * dx) > .45 * z.size) continue; best = u; got = z; } if (got && !sight(P.x, P.z, got.x, got.z)) got = null; }
    const drop = got ? got.y + 1.2 * got.size - by : this.G.height(bx + dx * best, bz + dz * best) + .3 - by; shots.push({ x: bx, y: by, z: bz, a: dir, u: 0, far: Math.max(.4, best), s: drop / Math.max(1, best) }); if (shots.length > 48) shots.shift(); if (got) hit(got, T.hurt * (got.slot ? .22 : 1), dx, dz, T === TYPE.gatling ? .5 : .7);
    flash.position.set(bx, by + .2, bz); flash.userData.v = Math.max(flash.userData.v || 0, T === TYPE.turrets ? .5 : 1); if (R01() < .5) dust.emit(bx + dx * .1, by, bz + dz * .1, car.vx + dx * 3, .3, car.vz + dz * 3, .16, .5, .07, .95, 3); if (R01() < .4) debris.shard('metal', P.x, by, P.z, car.vx - dz * 2, 2.4, car.vz + dx * 2, .28, [.85, .6, .2]); if (this.quiet <= 0) { this.quiet = .075; noise.shot(T.sound); }
  }
  aimAt(w, T, z, dt) { const { car } = this.G, heavy = T === TYPE.gatling; w.aim = z; let to = heavy ? w.a : 0, tilt = heavy ? w.tilt || 0 : 0; /* the gatling stays where it last pointed */ if (z) { this.at(w, this.P); to = wrap(Math.atan2(z.z - this.P.z, z.x - this.P.x) - car.a); tilt = Math.atan2(z.y + 1.2 - this.P.y - T.up * (w.s || 1), Math.hypot(z.x - this.P.x, z.z - this.P.z)); } to = clamp(to, -T.arc, T.arc); const e = T.arc > 3 ? wrap(to - w.a) : to - w.a; if (heavy) { const v = z ? clamp(e * 6, -TURN, TURN) : 0; w.v = (w.v || 0) + clamp(v - (w.v || 0), -dt * 9, dt * 9); w.a = wrap(w.a + w.v * dt); w.tilt = (w.tilt || 0) + (tilt - (w.tilt || 0)) * Math.min(1, dt * 4); tilt = w.tilt; } else w.a = wrap(w.a + e * Math.min(1, dt * (z ? 11 : 3))); w.kick *= Math.exp(-dt * 20); w.o.rotation.set(0, -w.a, 0); w.m.rotation.z = clamp(tilt, -.5, .2); w.m.position.x = -w.kick * .035; return !!z && Math.abs(e) < .14; }
  update(dt, play, sun) {
    const { car, height } = this.G, g = this.gear; this.zap = Math.max(0, this.zap - dt); this.quiet -= dt; if (g && play) {
      if ((this.wait -= dt) < 0) { this.wait = .15; this.look(); } this.taken = new Set(); if (g.wires && this.charge < 1 && (this.charge += dt / (DARK + (SUN - DARK) * sun)) >= 1) { this.charge = 1; this.G.ready(); }
      for (const k in this.guns) {
        const S = this.guns[k], T = TYPE[k], l = this.barrels(k), gat = k === 'gatling' && g.gat, auto = this.G.auto(k); let fired = false; if (!l.length || k === 'turrets') continue; if (S.heat <= .02) S.hot = false; const may = !S.hot && this.ammo[k] >= 1 && (S.held || auto); for (const w of l) { w.look -= dt; if (w.look < 0 || w.aim && w.aim.life <= 0) { w.look = .12; w.aim = this.pick(w, T); } const on = this.aimAt(w, T, w.aim, dt), go = may && (S.held && !w.aim || on && (S.held || w.aim)); w.go = go; fired = fired || go; }
        if (gat) { this.speed += ((fired ? 1 : 0) - this.speed) * Math.min(1, dt * (fired ? 7 : 1.6)); g.gat.turn += this.speed * dt * 34; g.gat.spin.rotation.x = g.gat.turn; } for (const w of l) { w.cool -= dt; if (w.go && w.cool <= 0 && (!gat || this.speed > .7)) { w.cool = Math.max(w.cool, -dt) + 1 / T.rate; this.fire(w, T); } }
        S.heat = clamp(S.heat + (fired ? dt / T.heat : -dt / T.cool), 0, 1); if (S.heat >= 1 && !S.hot) { S.hot = true; noise.dry(); }
      }
      { const S = this.guns.turrets, auto = this.G.auto('turrets'); for (const w of g.turrets) { const T = TYPE.turrets; w.look -= dt; if (w.look < 0 || w.aim && w.aim.life <= 0) { w.look = .2; w.aim = this.pick(w, T); } const on = this.aimAt(w, T, w.aim, dt); w.cool -= dt; if ((on && (auto || S.held) || S.held && !w.aim) && w.cool <= 0 && this.ammo.turrets >= 1) { w.cool = (.9 + .2 * R01()) / T.rate; this.fire(w, T); } } }
    }
    /* what the current looks like */
    const L = this.zap, a = this.bolts.geometry.attributes.position; let n = 0; if (g && g.wires) { const b = L > 0 ? 4 : this.charge >= 1 ? .55 + .2 * Math.sin(performance.now() / 260) : .06 + this.charge * .22; g.wires.color.setRGB(.25 * b, .8 * b, 1.5 * b); }
    this.ring.material.opacity = L * 1.2; if (L > 0) { const G0 = car.geo, half = (G0.x1 - G0.x0) / 2, x = (G0.x0 + G0.x1) / 2, e = REACH * Math.min(1, (.55 - L) * 6 + .2); this.G.local(x, 0, 0, this.P); this.ring.position.set(this.P.x, height(this.P.x, this.P.z) + .15, this.P.z); this.ring.rotation.set(0, -car.a, 0); this.ring.scale.set(half + e, 1, G0.hw + e);
      const arc = (A, B, k) => { let px = A.x, py = A.y, pz = A.z; const N = 7; for (let i = 1; i <= N && n < a.count - 1; i++) { const q = i / N, j = i < N ? k : 0, x1 = A.x + (B.x - A.x) * q + (R01() - .5) * j, y1 = A.y + (B.y - A.y) * q + (R01() - .5) * j, z1 = A.z + (B.z - A.z) * q + (R01() - .5) * j; a.setXYZ(n++, px, py, pz); a.setXYZ(n++, x1, y1, z1); px = x1; py = y1; pz = z1; } };
      if (L > .12) { const ends = (this.struck || []).slice(0, 12).map(z => [z.x, z.y + 1.1 * z.size * (1 - z.fall * .7), z.z]); for (let i = 0; i < 9; i++) { const q = R01() * 6.283; this.G.local(x + Math.cos(q) * (half + 1.7), .1, Math.sin(q) * (G0.hw + 1.7), this.Q); ends.push([this.Q.x, height(this.Q.x, this.Q.z) + .1, this.Q.z]); } for (const [ex, ey, ez] of ends) { this.Q.set(ex, ey, ez); const c = Math.cos(car.a), s = Math.sin(car.a), dx = ex - car.x, dz = ez - car.z, u = clamp(dx * c + dz * s, G0.x0, G0.x1), w = clamp(-dx * s + dz * c, -G0.hw, G0.hw); this.G.local(u, .75, w, this.P); arc(this.P, this.Q, .5); if (R01() < .5) arc(this.P, this.Q, .8); } }
      this.G.flash.position.set(car.x, car.y + 2.2, car.z); this.G.flash.color.set('#8fc8ff'); this.G.flash.userData.v = L * 5; } else if (this.was > 0) this.G.flash.color.set('#ffb060'); this.was = L; this.bolts.geometry.setDrawRange(0, n); if (n) a.needsUpdate = true;
  }
}
