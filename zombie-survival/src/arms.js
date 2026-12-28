// What the workshop sells, and how it works in a fight. Kept and used in this game only.
import { AP, HE } from './rounds.js';
import { ANIMALS } from './animals.js';
import * as THREE from 'three';
import * as noise from './noise.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), R01 = Math.random;

/* ================= the workshop ================= */
export const EARN = { walker: 1, runner: 2, brute: 8, giant: 60, saved: 20, level: 20 }; // scrap
export const ARMOUR = [ // crash: how much of a crash still hurts. glass: how much longer a window holds
  { crash: 1, glass: 1 }, { cost: 40, crash: .7, glass: 1.15, name: 'Body plates', text: 'Steel on the doors, hood and sides. Crashes hurt 30% less.' },
  { cost: 120, crash: .55, glass: 1.9, name: 'Window grilles', text: 'Bars on every window. They hold out almost twice as long.' },
  { cost: 240, crash: .45, glass: 2.2, name: 'Spikes and wheel plates', text: 'Zombies you hit are impaled. Wheels cannot be torn off.' }];
export const HULL = [ // the truck's second layer, on top of armour 3
  { crash: 1, glass: 1 }, { cost: 300, crash: .85, glass: 1.25, name: 'Outer plates', text: 'Thick steel in front of the body. Crashes hurt 15% less again.' },
  { cost: 900, crash: .7, glass: 1.6, name: 'Window cages', text: 'Steel cages stand off the windows. They hold out 60% longer, crashes hurt 30% less.' },
  { cost: 2000, crash: .55, glass: 2.1, name: 'Plough and full shell', text: 'A steel plough and plates all round. Windows hold out twice as long, crashes hurt almost half less.' }];
export const AMMO = { guns: 2000, gatling: 5000, turrets: 4000, front: 5000 }, SUV_GAT = 3000; // rounds on board, for all barrels of a kind together. Only the gas station has more
const suv = (m, ride) => !m.cab && (ride.own ? ['suv', 'pickup', 'van', 'bus'].includes(ride.own.b) : ['atlas', 'van'].includes(ride.id));
export const WEAPONS = {
  shock: { cost: 200, name: 'Anhilator', text: 'Every press kills everything within 2 metres, animals and survivors too. After 3 presses it reloads for 1 minute, or 30 seconds with solar in daylight. The Tesla coil outside the gas station fills it at once.', more: ['', '', 'Reaches 2.4 metres.', 'Reaches 2.8 metres.'], who: 'the Zafira, the Mercedes ML550 and the truck', fits: m => m.cab || m.top >= 1.6 },
  guns: { cost: 180, name: 'Machine guns', text: 'Two on the hood. Hold to fire, tap for automatic.', who: 'the Zafira, Leon, BMW, Mazda and Mercedes ML550', fits: (m, ride) => !m.cab && !!m.parts.hood && (ride.own ? ride.own.b !== 'hatch' : ['bmw', 'zafira', 'leon', 'mazda', 'atlas', 'van'].includes(ride.id)) },
  gatling: { cost: 300, name: 'Gatling gun', text: 'Turns on the roof. Hold to fire, tap to lock on by itself.', who: 'the Mercedes ML550 and the truck', fits: (m, ride) => m.cab || suv(m, ride) },
  turrets: { cost: 300, name: 'Four roof guns', text: 'They turn and find zombies. Hold to fire, tap for automatic.', who: 'the truck', fits: m => m.cab },
  front: { cost: 300, name: 'Front gatling', text: 'A second gatling on the bumper. It covers everything ahead. Hold to fire, tap to lock on by itself.', who: 'the truck', fits: m => m.cab },
};
export const BELTS = ['gatling', 'front']; // what takes special bullets
export const DIAMOND = { cost: 2500, more: 1.5 }, AK = { most: 500, each: .5 }; // hard bullets for everything mounted on a car, bought once for all cars. The driver's rifle: rounds at most, and scrap for each
export const EMPTY = { armour: 0, shock: 0, guns: 0, gatling: 0, turrets: 0, front: 0, hull: 0, ram: 0, tank: 0 };
export const MOVE = 50, MOVES = [...Object.keys(WEAPONS), 'tank']; // from one car to another, taking off and putting on together. Armour and plates are made for one car
export const RAM = { cost: 500, crash: .5 }, TANK = { cost: 500 }; // thick plates on the nose: what the car rams hurts half as much. A second tank as big as the first
const MORE = ['', '', 'Hits a third harder, shoots further and stays cool longer.', 'Hits almost twice as hard, shoots furthest and hardly gets hot.'];
export const moreOf = (k, n) => (WEAPONS[k].more || MORE)[n], costOf = (k, n) => Math.round(WEAPONS[k].cost * [0, 1, 3, 8][n] / 10) * 10; // of level n
export const valueOf = g => { let v = (g.ram ? RAM.cost : 0) + (g.tank ? TANK.cost : 0); for (let i = 1; i <= g.armour; i++) v += ARMOUR[i].cost; for (let i = 1; i <= g.hull; i++) v += HULL[i].cost; for (const k in WEAPONS) for (let i = 1; i <= g[k]; i++) v += costOf(k, i); return v; }; // what was paid for all of it
/* ================= weight ================= */
const KG = { armour: [0, 70, 130, 210], shock: [0, 60, 80, 105], guns: [0, 60, 90, 130], gatling: [0, 140, 200, 280], turrets: [0, 170, 240, 330], front: [0, 140, 200, 280], hull: [0, 90, 170, 260], ram: [0, 70], tank: [0, 55] }, ROUND = { guns: .025, gatling: .025, front: .025, turrets: .012 }, ten = v => Math.round(v / 5) * 5; // armour for a car of 4 m, more for a bigger one
export const roundsFor = m => ({ ...AMMO, gatling: m.cab ? AMMO.gatling : SUV_GAT });
export const kgOf = (m, k, n) => ten(KG[k][n] * (k === 'armour' || k === 'hull' || k === 'ram' || k === 'tank' ? (m.geo.x1 - m.geo.x0) * m.top / 5.6 : 1));
export function weigh(m, gear) { const armour = kgOf(m, 'armour', gear.armour) + kgOf(m, 'hull', gear.hull || 0) + kgOf(m, 'ram', gear.ram || 0), tank = kgOf(m, 'tank', gear.tank || 0), R = roundsFor(m); let weapons = 0, ammo = 0; for (const k in WEAPONS) { weapons += kgOf(m, k, gear[k] || 0); if (gear[k] && ROUND[k]) ammo += ten(R[k] * ROUND[k]); } return { armour, weapons, ammo, tank, roof: kgOf(m, 'gatling', gear.gatling) + kgOf(m, 'turrets', gear.turrets) + kgOf(m, 'shock', gear.shock), all: armour + weapons + ammo + tank }; }
/* what a car can carry: the level of its armour and of its best weapon together. The truck takes everything */
export const limitOf = (m, ride) => m.cab ? 6 : Math.min(6, (suv(m, ride) ? 5 : WEAPONS.guns.fits(m, ride) ? 4 : 6) + strong(ride)); // a strong engine carries more: one level from stage 4 on, everything with stage 5 or 500 hp
const strong = ride => ride.stage >= 5 || ride.hp >= 500 ? 2 : ride.stage >= 4 ? 1 : 0;
export const nimble = ride => 1 - .13 * Math.min(5, ride.stage || 0); // how much of the weight an engine with more power still feels
export const bestGun = g => Math.max(0, ...Object.keys(WEAPONS).map(k => g[k]));
export function split(own, limit, guns) { const W = bestGun(own), A = own.armour; if (A + W <= limit) return [A, W]; return guns ? [Math.min(A, limit - W), W] : [A, Math.min(W, limit - A)]; } // [armour, weapons] when armour or the guns come first
export function carried(own, limit, guns) { const [A, W] = split(own, limit, guns), o = { ...own, armour: A }; for (const k in WEAPONS) o[k] = Math.min(o[k], W); return o; }
export const gearOf = (save, id) => { const g = save.gear && typeof save.gear === 'object' ? save.gear[id] : null, o = { ...EMPTY }; if (g && typeof g === 'object') { o.armour = clamp(Math.floor(+g.armour) || 0, 0, 3); o.hull = clamp(Math.floor(+g.hull) || 0, 0, 3); o.ram = g.ram ? 1 : 0; o.tank = g.tank ? 1 : 0; for (const k in WEAPONS) o[k] = g[k] ? clamp(Math.floor(+g[k]) || 1, 1, 3) : 0; } return o; };

/* ================= numbers to tune ================= */
export const TYPE = { // heat: seconds of fire until it is too hot. cool: seconds until it is cold again. arc: how far it turns from straight ahead
  guns: { hurt: 9, rate: 5.5, reach: 19, spread: .07, arc: 1.35, heat: 5, cool: 6, sound: 'mg', len: .8, up: .17 }, gatling: { hurt: 12, rate: 17, reach: 23, spread: .09, arc: 9, heat: 6, cool: 8, sound: 'gat', len: 1.35, up: .46, big: 1 }, front: { hurt: 12, rate: 17, reach: 23, spread: .09, arc: 1.45, heat: 6, cool: 8, sound: 'gat', len: 1.35, up: .46, big: 1 }, turrets: { hurt: 8, rate: 2.6, reach: 14, spread: .06, arc: 9, heat: 1e9, cool: 1, sound: 'turret', len: .72, up: .19 },
};
export const LV = [0, { hurt: 1, rate: 1, heat: 1, reach: 0 }, { hurt: 1.35, rate: 1.1, heat: 1.25, reach: 1.5 }, { hurt: 1.8, rate: 1.2, heat: 1.6, reach: 3 }]; // what a weapon's level does
const TURN = 2.2; // radians a second: the gatling is heavy
export const RIP = 3; // seconds a big one needs to tear something off
export const REACH = [2, 2, 2.4, 2.8], SUN = 30, DARK = 60, ZAPS = 3; // metres round the car; seconds to reload in daylight and at night, after three presses

export class Arms { // G: the game's side, see main.js
  constructor(scene, G) {
    this.G = G; this.gear = null; this.max = { ...AMMO }; this.guns = { guns: {}, gatling: {}, front: {}, turrets: {} }; this.load(); this.tips(); this.reset(); const n = 420; this.bolts = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: new THREE.Color(1.6, 3.2, 6), transparent: true, depthWrite: false })); this.bolts.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); this.bolts.frustumCulled = false; this.bolts.geometry.setDrawRange(0, 0); scene.add(this.bolts);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 2.6, 5), transparent: true, opacity: 0, depthWrite: false })); this.ring.visible = true; this.ring.frustumCulled = false; scene.add(this.ring); this.P = new THREE.Vector3(); this.Q = new THREE.Vector3();
  }
  reset() { this.charge = 1; this.zaps = ZAPS; for (const k in this.guns) Object.assign(this.guns[k], { heat: 0, hot: false, held: false, speed: 0 }); this.zap = 0; this.targets = []; this.wait = 0; this.quiet = 0; }
  load(o) { this.ammo = {}; for (const k in AMMO) this.ammo[k] = o && o[k] !== undefined ? clamp(Math.floor(+o[k]) || 0, this.max[k] * .3, this.max[k]) : this.max[k]; } // a level never starts with empty guns
  tips(o) { this.sp = {}; for (const k of BELTS) this.sp[k] = o && o[k] !== undefined ? clamp(Math.floor(+o[k]) || 0, 0, this.max[k]) : this.max[k]; } // special bullets on board, for the gatlings only
  special(k) { const q = BELTS.includes(k) ? this.G.kind() : ''; if (!q) return ''; if (this.sp[k] < 1) return this.G.load(); this.sp[k] = Math.floor(this.sp[k]) - 1; if (this.sp[k] < 1) this.G.out(q); return q; }
  get belts() { return this.fitted.filter(k => BELTS.includes(k)); }
  room(k) { return this.ammo[k] < this.max[k] || BELTS.includes(k) && !!this.G.kind() && this.sp[k] < this.max[k]; }
  hold(max) { this.max = max; for (const k in max) this.ammo[k] = Math.min(this.ammo[k], max[k]); for (const k of BELTS) this.sp[k] = Math.min(this.sp[k], max[k]); } // what fits into this car
  lv(k) { return LV[this.gear && this.gear.want[k] || 1] || LV[1]; }
  barrels(k) { const g = this.gear; return !g ? [] : k === 'gatling' ? g.gat ? [g.gat] : [] : k === 'front' ? g.fro ? [g.fro] : [] : g[k]; }
  get fitted() { return Object.keys(AMMO).filter(k => this.barrels(k).length); }
  get low() { return this.fitted.some(k => this.ammo[k] < this.max[k] * .15); }
  get hungry() { return this.fitted.some(k => this.room(k)); }
  get short() { return this.fitted.some(k => this.ammo[k] < this.max[k] * .9); }
  release() { for (const k in this.guns) this.guns[k].held = false; }
  refill(dt) { let more = false; for (const k of this.fitted) if (this.room(k)) { const n = this.max[k] * dt / 4; this.ammo[k] = Math.min(this.max[k], this.ammo[k] + n); if (BELTS.includes(k) && this.G.kind()) this.sp[k] = Math.min(this.max[k], this.sp[k] + n); more = true; } return more; } // true while there is something to fill
  get reach() { return REACH[this.gear && this.gear.want.shock || 1]; }
  blocked(x, z, dx, dz, far, wide, all) { let got = null; for (const p of this.G.folk) { if (p.life <= 0 || p.home || p.hid) continue; const b = ANIMALS[p.k]; if (b && !all) continue; const ex = p.x - x, ez = p.z - z, u = ex * dx + ez * dz, w = b ? Math.abs(Math.cos(p.dir) * dz - Math.sin(p.dir) * dx) * b.hl + b.hw : wide; if (u > .2 && u < far && Math.abs(-ex * dz + ez * dx) < w) { if (!all) return p; far = u; got = p; } } return got; } // somebody living in the line of fire. A gun waits for people only; all: what the bullet meets first, animals too, as long and wide as they are
  game(w, T, more) { let best = T.reach + more, got = null; this.at(w, this.P); const { car, folk, sight } = this.G; for (const p of folk) if (ANIMALS[p.k] && p.life > 0) { const dx = p.x - this.P.x, dz = p.z - this.P.z, d = Math.hypot(dx, dz); if (d < best && Math.abs(wrap(Math.atan2(dz, dx) - car.a)) < .5 && sight(car.x, car.z, p.x, p.z)) { best = d; got = p; } } return got; } // a finger on the button and no zombie near: an animal ahead of the car
  risky(w) { const z = w.aim; if (!z || z.slot) return false; this.at(w, this.P); const a = this.G.car.a + w.a; return !!this.blocked(this.P.x, this.P.z, Math.cos(a), Math.sin(a), Math.hypot(z.x - this.P.x, z.z - this.P.z), .5) && !this.G.dares(w); } // the automatic waits as long as it is calm, a finger on the button does not
  get reload() { return Math.ceil((1 - this.charge) * (DARK + (SUN - DARK) * this.sun)); } sun = 1; // seconds left
  near(x, z, r = 0) { const { car } = this.G, g = car.geo, ex = x - car.x, ez = z - car.z, u = ex * car.F.x + ez * car.F.z - (g.x0 + g.x1) / 2, w = -ex * car.F.z + ez * car.F.x; return Math.hypot(Math.max(0, Math.abs(u) - (g.x1 - g.x0) / 2 - r), Math.max(0, Math.abs(w) - g.hw - r)) <= this.reach + .2; } // within reach of the bodywork
  zapped(x, z, r = 0) { return this.near(x, z, r) || this.wet && this.G.inland(x, z) < 0; } // water conducts: with the car in the sea, everything that stands in it is hit
  shock() { // everything dead within reach of the bodywork dies, also what hangs on it
    if (!this.gear || !this.gear.wires || this.charge < 1) { noise.dry(); return false; } if (this.zap > 0) return false; /* the last one is still flashing: a double tap costs only one */ if (--this.zaps < 1) this.charge = 0; this.zap = .55; const { car, dead, hit } = this.G, l = []; this.wet = this.G.inland(car.x, car.z) < 0;
    for (const z of [...dead]) { if (z.life <= 0) continue; const ex = z.x - car.x, ez = z.z - car.z; if (!z.slot && !this.zapped(z.x, z.z)) continue; if (z.slot || this.near(z.x, z.z)) l.push(z); else if (this.wet) this.G.fizz(z.x, z.z); const n = Math.hypot(ex, ez) || 1, giant = z.kind === 'giant'; if (giant) this.G.daze(z); /* too fat to die of it: it lets go and stands still for a moment */ this.G.by('burn', () => hit(z, giant ? 1100 * (this.gear.want.shock || 1) : 1e6, ex / n, ez / n, 3)); z.fry = 1.1; }
    this.struck = l; noise.zap(l.length); return true;
  }
  look() { // who could be shot at, nearest first
    const { car, dead, sight } = this.G, l = []; for (const z of dead) { if (z.life <= 0) continue; const d = Math.hypot(z.x - car.x, z.z - car.z); if (d < 28) l.push([d, z]); } l.sort((a, b) => a[0] - b[0]); this.targets.length = 0; for (const [d, z] of l.slice(0, 14)) if (z.slot || sight(car.x, car.z, z.x, z.z)) this.targets.push([d, z]);
  }
  pick(w, T, more) { const { car } = this.G; let best = 1e9, got = null; this.at(w, this.P); for (const [, z] of this.targets) { if (z.life <= 0 || z.slot && T !== TYPE.turrets && z.kind !== 'giant') continue; const dx = z.x - this.P.x, dz = z.z - this.P.z, d = Math.hypot(dx, dz), a = Math.abs(wrap(Math.atan2(dz, dx) - car.a)); if (d > T.reach + more || a > T.arc || d < 1.2 && !z.slot) continue; const v = d + (z === w.aim ? -1.5 : 0) + (z.slot ? -6 : 0) + (this.taken.has(z) ? 5 : 0) + (z.kind === 'brute' ? -2 : 0) + Math.abs(wrap(Math.atan2(dz, dx) - car.a - w.a)) * .8 + (!z.slot && this.blocked(this.P.x, this.P.z, dx / d, dz / d, d, .5) ? this.G.wild() ? 3 : 9 : 0); if (v < best) { best = v; got = z; } } if (got) this.taken.add(got); return got; }
  extra(load, got, h, x, z, dx, dz, reach) { // what a bought bullet does beside its hit
    const { dead, hit, sight, ignite } = this.G; if (load === 'fire') { ignite(got, h); return; }
    if (load === 'he') { for (const o of [...dead]) { if (o === got || o.life <= 0 || o.slot) continue; const ex = o.x - got.x, ez = o.z - got.z, d = Math.hypot(ex, ez); if (d < HE.reach) hit(o, h * HE.share, ex / (d || 1), ez / (d || 1), .3); } this.G.blast(got); return; }
    const at = (got.x - x) * dx + (got.z - z) * dz; let u1 = reach, next = null; for (const o of dead) { if (o === got || o.life <= 0 || o.slot) continue; const ex = o.x - x, ez = o.z - z, u = ex * dx + ez * dz; if (u <= at || u > u1 || Math.abs(-ex * dz + ez * dx) > .45 * o.size) continue; u1 = u; next = o; } if (next && sight(got.x, got.z, next.x, next.z)) hit(next, h * AP.next, dx, dz, .4);
  }
  at(w, o) { return this.G.local(w.at[0], w.at[1], w.at[2], o); }
  feed(k) { const n = this.G.spare(this.max[k] - Math.floor(this.ammo[k]), k); if (!n) return false; this.ammo[k] += n; if (BELTS.includes(k) && this.G.kind()) this.sp[k] = Math.min(this.max[k], this.sp[k] + n); /* the same kind as the gun has loaded */ return true; } // from the bought pack, as soon as a gun is half empty
  fire(w, T, i) {
    const { car, dead, hit, sight, shots, dust, debris, flash } = this.G, big = w.s || 1, kind = Object.keys(TYPE).find(k => TYPE[k] === T), lv = this.lv(kind); if (this.ammo[kind] < 1) return; this.ammo[kind] = Math.floor(this.ammo[kind]) - 1; if (this.ammo[kind] <= this.max[kind] / 2) this.feed(kind); if (this.ammo[kind] < 1) this.G.empty(kind); const load = this.special(kind); const P = this.at(w, this.P), dir = car.a + w.a + (R01() + R01() - 1) * T.spread, dx = Math.cos(dir), dz = Math.sin(dir), side = T === TYPE.turrets ? .05 : 0, tl = w.m.rotation.z, piv = w.base ? .46 : 0, out = (T.len * Math.cos(tl) - (T.up - piv) * Math.sin(tl)) * big, bx = P.x + dx * out - dz * side, bz = P.z + dz * out + dx * side, by = P.y + (piv + T.len * Math.sin(tl) + (T.up - piv) * Math.cos(tl)) * big; w.kick = 1; let best = T.reach + lv.reach + 4, got = null, victim = null;
    if (w.aim && w.aim.slot) { got = w.aim; best = Math.hypot(got.x - bx, got.z - bz); } else { for (const z of dead) { if (z.life <= 0 || z.slot) continue; const ex = z.x - bx, ez = z.z - bz, u = ex * dx + ez * dz; if (u < -.6 || u > best || Math.abs(-ex * dz + ez * dx) > .45 * z.size) continue; best = u; got = z; } if (got && !sight(P.x, P.z, got.x, got.z)) got = null; }
    if (!got || !got.slot) { const p = this.blocked(bx, bz, dx, dz, best, .3, true); if (p && sight(P.x, P.z, p.x, p.z)) { victim = p; got = null; best = Math.max(.4, (p.x - bx) * dx + (p.z - bz) * dz); } } // a bullet asks nobody
    if (!victim && !(got && got.slot)) { const q = this.G.door(bx, bz, dx, dz, best, T.hurt * lv.hurt); if (q >= 0) { best = q; got = null; } } // the wooden door of a castle
    const drop = victim ? this.G.height(victim.x, victim.z) + 1.1 - by : got ? got.y + 1.2 * got.size - by : this.G.height(bx + dx * best, bz + dz * best) + .3 - by; shots.push({ x: bx, y: by, z: bz, a: dir, u: 0, far: Math.max(.4, best), s: drop / Math.max(1, best), d: this.G.hard() ? 1 : 0, c: load, w: T.big ? 3 : 2 }); if (shots.length > 48) shots.shift(); if (victim) this.G.stray(victim, T.hurt * lv.hurt); else if (got) { const h = T.hurt * lv.hurt * (this.G.hard() ? DIAMOND.more : 1) * (got.slot && got.kind !== 'giant' ? .22 : 1), more = load === 'ap' && (got.kind === 'brute' || got.kind === 'giant') ? AP.big : 1; hit(got, h * more, dx, dz, T.big ? .5 : .7); if (load) this.extra(load, got, h, bx, bz, dx, dz, T.reach + lv.reach + 4); }
    flash.position.set(bx, by + .2, bz); flash.userData.v = Math.max(flash.userData.v || 0, T === TYPE.turrets ? .5 : 1); if (R01() < .5) dust.emit(bx + dx * .1, by, bz + dz * .1, car.vx + dx * 3, .3, car.vz + dz * 3, .16, .5, .07, .95, 3); if (R01() < .4) debris.shard('metal', P.x, by, P.z, car.vx - dz * 2, 2.4, car.vz + dx * 2, .28, [.85, .6, .2]); if (this.quiet <= 0 && !T.big) { this.quiet = .075; noise.shot(T.sound); }
  }
  aimAt(w, T, z, dt) { const { car } = this.G, heavy = !!T.big; w.aim = z; let to = heavy ? w.a : 0, tilt = heavy ? w.tilt || 0 : 0; /* the gatling stays where it last pointed */ if (z) { this.at(w, this.P); to = wrap(Math.atan2(z.z - this.P.z, z.x - this.P.x) - car.a); tilt = Math.atan2((z.y ?? this.G.height(z.x, z.z)) + (ANIMALS[z.k] ? .9 : 1.2) - this.P.y - T.up * (w.s || 1), Math.hypot(z.x - this.P.x, z.z - this.P.z)); } to = clamp(to, -T.arc, T.arc); const e = T.arc > 3 ? wrap(to - w.a) : to - w.a; if (heavy) { const v = z ? clamp(e * 6, -TURN, TURN) : 0; w.v = (w.v || 0) + clamp(v - (w.v || 0), -dt * 9, dt * 9); w.a = wrap(w.a + w.v * dt); w.tilt = (w.tilt || 0) + (tilt - (w.tilt || 0)) * Math.min(1, dt * 4); tilt = w.tilt; } else w.a = wrap(w.a + e * Math.min(1, dt * (z ? 11 : 3))); w.kick *= Math.exp(-dt * 20); w.o.rotation.set(0, -w.a, 0); w.m.rotation.z = clamp(tilt, -.5, .2); w.m.position.x = -w.kick * .035; return !!z && Math.abs(e) < .14; }
  update(dt, play, sun) {
    const { car, height } = this.G, g = this.gear; this.zap = Math.max(0, this.zap - dt); this.quiet -= dt; if (g && play) {
      if ((this.wait -= dt) < 0) { this.wait = .15; this.look(); } this.taken = new Set(); this.sun = sun; if (g.wires && this.charge < 1 && (this.charge += dt / (DARK + (SUN - DARK) * sun)) >= 1) { this.charge = 1; this.zaps = ZAPS; this.G.ready(); }
      for (const k in this.guns) {
        const S = this.guns[k], T = TYPE[k], V = this.lv(k), l = this.barrels(k), gat = T.big && l[0], auto = this.G.auto(k); let fired = false; if (!l.length || k === 'turrets') continue; if (S.heat <= .02) S.hot = false; const may = !S.hot && this.ammo[k] >= 1 && (S.held || auto); for (const w of l) { w.look -= dt; if (w.look < 0 || w.aim && w.aim.life <= 0) { w.look = .12; w.aim = this.pick(w, T, V.reach) || (S.held ? this.game(w, T, V.reach) : null); } const on = this.aimAt(w, T, w.aim, dt), go = may && (S.held && !w.aim || on && (S.held || w.aim && !this.risky(w))); w.go = go; fired = fired || go; }
        if (gat) { S.speed += ((fired ? 1 : 0) - S.speed) * Math.min(1, dt * (fired ? 7 : 1.6)); gat.turn += S.speed * dt * 34; gat.spin.rotation.x = gat.turn; const w0 = l[0], swing = Math.abs(wrap(w0.a - (S.was ?? w0.a))) / Math.max(dt, 1e-3); S.was = w0.a; S.swing = (S.swing || 0) + (swing - (S.swing || 0)) * Math.min(1, dt * 14); noise.gatling(k, S.speed, fired && S.speed > .7, clamp((S.swing - .12) / .9, 0, 1)); } for (const w of l) { w.cool -= dt; if (w.go && w.cool <= 0 && (!gat || S.speed > .7)) { w.cool = Math.max(w.cool, -dt) + 1 / (T.rate * V.rate); this.fire(w, T); } }
        S.heat = clamp(S.heat + (fired ? dt / (T.heat * V.heat) : -dt / T.cool), 0, 1); if (S.heat >= 1 && !S.hot) { S.hot = true; noise.dry(); }
      }
      { const S = this.guns.turrets, V = this.lv('turrets'), auto = this.G.auto('turrets'); for (const w of g.turrets) { const T = TYPE.turrets; w.look -= dt; if (w.look < 0 || w.aim && w.aim.life <= 0) { w.look = .2; w.aim = this.pick(w, T, V.reach); } const on = this.aimAt(w, T, w.aim, dt); w.cool -= dt; if ((on && (S.held || auto && !this.risky(w)) || S.held && !w.aim) && w.cool <= 0 && this.ammo.turrets >= 1) { w.cool = (.9 + .2 * R01()) / (T.rate * V.rate); this.fire(w, T); } } }
    }
    /* what the current looks like */
    const L = this.zap, a = this.bolts.geometry.attributes.position; let n = 0; if (g && g.wires) { const b = L > 0 ? 4 : this.charge >= 1 ? .55 + .2 * Math.sin(performance.now() / 260) : .06 + this.charge * .22; g.wires.color.setRGB(.25 * b, .8 * b, 1.5 * b); }
    this.ring.material.opacity = L * 1.2; if (L > 0) { const G0 = car.geo, half = (G0.x1 - G0.x0) / 2, x = (G0.x0 + G0.x1) / 2, e = this.reach * Math.min(1, (.55 - L) * 6 + .2); this.G.local(x, 0, 0, this.P); this.ring.position.set(this.P.x, height(this.P.x, this.P.z) + .15, this.P.z); this.ring.rotation.set(0, -car.a, 0); this.ring.scale.set(half + e, 1, G0.hw + e);
      const arc = (A, B, k) => { let px = A.x, py = A.y, pz = A.z; const N = 7; for (let i = 1; i <= N && n < a.count - 1; i++) { const q = i / N, j = i < N ? k : 0, x1 = A.x + (B.x - A.x) * q + (R01() - .5) * j, y1 = A.y + (B.y - A.y) * q + (R01() - .5) * j, z1 = A.z + (B.z - A.z) * q + (R01() - .5) * j; a.setXYZ(n++, px, py, pz); a.setXYZ(n++, x1, y1, z1); px = x1; py = y1; pz = z1; } };
      if (L > .12) { const ends = (this.struck || []).slice(0, 12).map(z => [z.x, (z.y ?? height(z.x, z.z)) + 1.1 * (z.size || z.s || 1) * (1 - (z.fall || 0) * .7), z.z]); for (let i = 0; i < 9; i++) { const q = R01() * 6.283, far = this.wet ? 2 + 6 * R01() : 1.7; /* it runs over the water */ this.G.local(x + Math.cos(q) * (half + far), .1, Math.sin(q) * (G0.hw + far), this.Q); ends.push([this.Q.x, Math.max(this.wet ? 0 : -99, height(this.Q.x, this.Q.z)) + .1, this.Q.z]); } for (const [ex, ey, ez] of ends) { this.Q.set(ex, ey, ez); const c = Math.cos(car.a), s = Math.sin(car.a), dx = ex - car.x, dz = ez - car.z, u = clamp(dx * c + dz * s, G0.x0, G0.x1), w = clamp(-dx * s + dz * c, -G0.hw, G0.hw); this.G.local(u, .75, w, this.P); arc(this.P, this.Q, .5); if (R01() < .5) arc(this.P, this.Q, .8); } }
      this.G.flash.position.set(car.x, car.y + 2.2, car.z); this.G.flash.color.set('#8fc8ff'); this.G.flash.userData.v = L * 5; } else if (this.was > 0) this.G.flash.color.set('#ffb060'); this.was = L; this.bolts.geometry.setDrawRange(0, n); if (n) a.needsUpdate = true;
  }
}
