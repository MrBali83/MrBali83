import * as THREE from 'three';
import { MONT, montX, WORKS, worksX, HW, LINK, PORT, harbK, harbX, harbZ, yardX, townK, townX, portX, portK, shore, roadD, height, inTown, inDist, linkD } from './terrain.js';
import { onRoad, lonePlan } from './town.js';
import { districtSpot } from './district.js';
import { earn } from './garage.js';
// Transfers: a call comes in, people wait at the roadside, walk to the car and get in, the way is shown along the real roads, and at the end they pay by how good the ride was.
//   save.job = { won: Scrap Metal earned in all, xp, done: rides, people: passengers carried, last: the latest rides [{ at, k, n, km, stars, pay }], off: true when no calls are wanted }. Up to 5.33 the pay was in euros
export const KM = 1.4 / 1000 * 8; // metres of the world to the kilometres the game shows (see KM_SCALE in main.js)
const num = (v, hi) => typeof v === 'number' && v >= 0 && v <= hi ? v : 0, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), big = t => t.replace('the ', '').replace(/^./, c => c.toUpperCase()), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), int = Math.floor;
export const KINDS = { air: ['Airport transfer', 1], night: ['Night airport transfer', 1.3], vip: ['VIP transfer', 1.8], taxi: ['City taxi', .9], far: ['Long-distance transfer', 1.15], hotel: ['Hotel transfer', 1.1], multi: ['Shared ride', 1.35], car: ['Car delivery', 1.9], sos: ['Emergency trip', 2.2], train: ['Train transfer', 1.1], biz: ['Business trip', 1.6], rent: ['Rental car delivery', 1.6] };
export const hauls = k => k === 'car' || k === 'rent', LATE = { sos: 1.5, biz: 1.5 }, EASE = [{ time: 1.5, cost: .6, pay: .8 }, { time: 1, cost: 1, pay: 1 }, { time: .8, cost: 1.3, pay: 1.25 }]; // LATE: how much more being late counts. EASE: easy, normal, hard, chosen in Settings
const EURO = 20, BASE = 1100, SHORT = 500, price = (kind, v) => Math.round(((kind === 'taxi' ? SHORT : BASE) + 8 * v * KINDS[kind][1]) / 10) * 10; // Scrap Metal of a trip: with five stars an airport transfer pays well over 1,000. The account believes 5,000 for one trip
export function readJobs(j) { // from a file, so nothing in it is trusted
  const q = j && typeof j === 'object' ? j : {}, o = { won: int(num(q.won, 1e9)) || int(num(q.sum, 5e7)) * EURO, xp: int(num(q.xp, 1e9)), done: int(num(q.done, 1e7)), people: int(num(q.people, 1e8)), last: [], off: q.off === true, lvl: [0, 1, 2].includes(q.lvl) ? q.lvl : 1 };
  if (Array.isArray(q.last)) for (const l of q.last.slice(-20)) if (l && Object.hasOwn(KINDS, l.k)) o.last.push({ at: num(l.at, 1e14), k: l.k, n: clamp(int(num(l.n, 20)), 1, 20), km: num(l.km, 1e4), stars: clamp(num(l.stars, 5), 1, 5), pay: int(num(l.pay, 1e6)) || int(num(l.euro, 5e4)) * EURO }); return o;
}
export function takeJobs(save) { const e = int(num(save.job && save.job.euro, 5e7)); save.job = readJobs(save.job); if (e) earn(save, 'euros', e * EURO); return e * EURO; } // money of older versions becomes Scrap Metal, once: the field is gone in the same step
export const SEATS = { nomad: 3, astra: 4, zafira: 6, leon: 4, mazda: 3, bmw: 4, scorpion: 1, sprinter: 6, atlas: 4, hauler: 1, hxcrane: 3, hxcargo: 3, own1: 3, own2: 3 }; // free places beside the driver

/* ---------- places ---------- */
// where people wait: { x, z, road: 'C' coast road or 'S' straight road, name }
export function townSpot(k, rnd = Math.random) { const u = [-56, -30, -14, 14, 30, 56][int(rnd() * 6)], side = rnd() < .5 ? -1 : 1, p = onRoad(townX(k) + u, side * 7.2); return { x: p.x, z: p.z, road: 'C', name: ['the market', 'the coast road', 'the town'][int(rnd() * 3)], k }; }
export const portSpot = k => ({ x: portX(k) + 20, z: HW + 47, road: 'S', name: 'the airport', k });
export const stopSpot = k => { const p = lonePlan(k); return p && { x: p.X - 9.500, z: HW + 9.500, road: 'S', name: 'the gas station', k }; };
export function carOffer(x, rnd = Math.random) { // for the truck with the crane: a car that broke down beside the coast road goes to the car dealer, the gas station or the airport
  const k = townK(x), s = rnd() < .5 ? -1 : 1, p = onRoad(townX(k) + s * (130 + rnd() * 120), 6.400), from = { x: p.x, z: p.z, road: 'C', name: 'the broken-down car', k }, q = rnd(), to = q < .4 ? districtSpot(k, rnd, 'motors') : q < .7 && stopSpot(k & 1 ? k - 1 : k) || portSpot(portK(x)), m = length(route(from.x, from.z, to)), km = m * KM; return { kind: 'car', from, to, via: null, first: 0, n: 0, m, km, time: Math.round(70 + m / 8), pay: price('car', 14 + km * 4) };
}
export function rentOffer(x, rnd = Math.random) { // also for the crane truck: a rental car, whole, that is needed somewhere else
  const k = townK(x), P = portSpot(portK(x)), M = districtSpot(townK(P.x), rnd, 'motors'), H = districtSpot(k, rnd, 'hotel'), q = rnd(), [a, to] = q < .4 ? [M, P] : q < .7 ? [P, M] : [P, H], from = { ...a, at: a.name, name: 'the rental car' }, m = length(route(from.x, from.z, to)), km = m * KM; return { kind: 'rent', from, to, via: null, first: 0, n: 0, m, km, time: Math.round(70 + m / 8), pay: price('rent', 14 + km * 4) };
}
export function cityOffer(x, seats, rnd = Math.random) { // to and from the train station, and people from the offices who have to be on time
  const k = townK(x), other = k + (rnd() < .5 ? -1 : 1), port = portSpot(portK(x)), S = districtSpot(k, rnd, 'station'), q = rnd(); let kind = 'train', from, to;
  if (q < .55) { to = rnd() < .5 ? port : rnd() < .5 ? districtSpot(other, rnd, 'hotel') : townSpot(other, rnd); from = S; if (rnd() < .5) [from, to] = [to, from]; } else { kind = 'biz'; from = districtSpot(k, rnd, 'office'); to = rnd() < .4 ? port : rnd() < .4 ? worksSpot(harbK(x)) : districtSpot(other, rnd, rnd() < .5 ? 'office' : 'station'); if (rnd() < .4) [from, to] = [to, from]; }
  const n = 1 + int(rnd() * (kind === 'biz' ? Math.min(2, seats) : seats)), m = length(route(from.x, from.z, to)), km = m * KM; return { kind, from, to, via: null, first: 0, n, m, km, time: Math.round(kind === 'biz' ? 40 + m / 13 : 55 + m / 10), pay: price(kind, (8 + km * 4) * (1 + .2 * (n - 1))) };
}
export const worksSpot = k => ({ x: worksX(k) + WORKS.G[0] - 1.5, z: HW + 44, road: 'S', name: 'the industrial area', k });
export const NEAREST = { mountain: x => ({ x: montX(harbK(x)), z: HW + 70, road: 'S', name: 'the mountain road', k: harbK(x) }), works: x => worksSpot(harbK(x)), air: x => portSpot(portK(x)), gas: x => { const k = townK(x); return [k - 2, k - 1, k, k + 1, k + 2].map(stopSpot).filter(Boolean).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]; }, hall: x => ({ x: portX(portK(x)) + PORT.G[0], z: HW + 34, road: 'S', name: 'my garage', k: portK(x) }), shop: x => ({ x: portX(portK(x)) + PORT.S[0], z: HW + 34, road: 'S', name: 'the workshop', k: portK(x) }), harbour: x => { const k = harbK(x); return { x: harbX(k), z: harbZ(k) + 58, road: 'C', name: 'the harbour', k }; }, yard: x => ({ x: yardX(townK(x)), z: HW + 34, road: 'S', name: 'the showroom', k: townK(x) }), next: x => ({ ...townSpot(townK(x) + 1, () => .5), name: 'the next town' }) }; // places the player can choose with the navigation button. Everything else is a building of the new quarter
export const placeNear = (x, t) => NEAREST[t] ? NEAREST[t](x) : districtSpot(townK(x), Math.random, t);
export function sosOffer(x, seats, rnd = Math.random) { // somebody feels unwell and has to get to the clinic of the nearest town fast. No speed limit here, but knocks, hard braking and red lights still cost, and being late costs more
  const k = townK(x), q = rnd(), port = portSpot(portK(x)), stop = stopSpot(k & 1 ? k - 1 : k), from = q < .35 ? port : q < .55 && stop || townSpot(k + (rnd() < .5 ? -1 : 1), rnd), to = districtSpot(townK(from.x), rnd, 'clinic'), m = length(route(from.x, from.z, to)), km = m * KM, n = 1 + int(rnd() * Math.min(2, seats));
  return { kind: 'sos', from, to, via: null, first: 0, n, m, km, time: Math.round(20 + m / 20), pay: price('sos', 14 + km * 4) };
}
export function offer(x, seats, night, rnd = Math.random) { // a call for somebody who is at x
  const k = townK(x), spot = k => rnd() < .5 ? districtSpot(k, rnd) : townSpot(k, rnd), a = spot(k), p = portSpot(portK(x)), q = rnd(); let kind = 'air', from, to;
  if (q < .30) [from, to] = [a, p]; else if (q < .55) [from, to] = [p, a]; else if (q < .72) { kind = 'taxi'; [from, to] = [a, rnd() < .4 && stopSpot(k & 1 ? k - 1 : k) || spot(k + (rnd() < .5 ? -1 : 1))]; } else if (q < .86) { kind = 'vip'; [from, to] = rnd() < .5 ? [a, p] : [p, a]; } else { kind = 'far'; [from, to] = [a, portSpot(portK(x) + (rnd() < .5 ? -2 : 2))]; }
  if (kind === 'air' && rnd() < .3) { kind = 'hotel'; const o = districtSpot(k, rnd, 'hotel'); if (from === a) from = o; else to = o; } let via = null; if (seats > 1 && kind === 'far' && rnd() < .55) { kind = 'multi'; via = p; to.name = 'the next airport'; } if (kind === 'taxi' && seats > 1 && to.road === 'C' && rnd() < .4) { kind = 'multi'; via = stopSpot(k & 1 ? k - 1 : k) || p; via = Math.abs(via.x - from.x) < 1500 ? via : p; }
  if (night && kind === 'air') kind = 'night'; const n = kind === 'multi' ? 2 + int(rnd() * (seats - 1)) : kind === 'vip' ? 1 + int(rnd() * Math.min(2, seats)) : 1 + int(rnd() * seats), m = via ? length(route(from.x, from.z, via)) + length(route(via.x, via.z, to)) : length(route(from.x, from.z, to)), km = m * KM; return { kind, from, to, via, first: via ? int(n / 2) : 0, n, m, km, time: Math.round((via ? 80 : 55) + m / 10), pay: price(kind, (8 + km * 4) * (1 + .2 * (n - 1))) };
}

/* ---------- the way along the roads ---------- */
const STEP = 12, coast = x => { const z = shore(x) + 74; return [x, z]; };
function along(P, road, x0, x1) { const n = Math.max(1, Math.ceil(Math.abs(x1 - x0) / STEP)); for (let i = 1; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; P.push(road === 'C' ? coast(x) : [x, HW]); } }
export function roadOf(x, z) { if (linkD(x, z) < 9 || inDist(x, z)) return 'L'; return Math.abs(roadD(x, z)) < Math.abs(z - HW) ? 'C' : 'S'; }
export function route(x, z, to) { // points [x, z] from here to the place, on the roads. The first one is on the road next to x, z. P.turn: the places where the road changes
  if (to.road === 'L') { // a building of the new quarter: to the side road of its town first, then along it
    const L = townX(to.k) + LINK, down = (P, z0) => { const n = Math.max(1, Math.ceil(Math.abs(to.z - z0) / STEP)); for (let i = 1; i <= n; i++) P.push([L, z0 + (to.z - z0) * i / n]); P.push([to.x, to.z]); return P; }; if (roadOf(x, z) === 'L' && townK(x) === to.k) { const P = [[L, z]]; P.turn = []; return down(P, z); }
    const from = roadOf(x, z), road = from === 'S' || from === 'L' && 2 * HW - z - to.z < z + to.z - coast(x)[1] - coast(L)[1] ? 'S' : 'C', P = route(x, z, { x: L, z: road === 'S' ? HW : coast(L)[1], road }); P.pop(); P.turn.push(P.length - 1); return down(P, P[P.length - 1][1]);
  }
  const P = []; P.turn = []; let r = roadOf(x, z), X = x; if (r === 'L') { X = townX(townK(x)) + LINK; P.push([X, z]); const e = to.road === 'C' ? coast(X)[1] : HW, n = Math.max(1, Math.ceil(Math.abs(e - z) / STEP)); for (let i = 1; i <= n; i++) P.push([X, z + (e - z) * i / n]); P.turn.push(P.length - 1); r = to.road; } else P.push(r === 'C' ? coast(x) : [x, HW]);
  if (r !== to.road) { let best = 1e9, L = X; const c = townK((X + to.x) / 2); for (let k = c - 2; k <= c + 2; k++) { const l = townX(k) + LINK, d = Math.abs(X - l) + Math.abs(to.x - l); if (d < best) { best = d; L = l; } }
    along(P, r, X, L); P.turn.push(P.length - 1); const a = P[P.length - 1][1], b = to.road === 'C' ? coast(L)[1] : HW, n = Math.ceil(Math.abs(b - a) / STEP); for (let i = 1; i <= n; i++) P.push([L, a + (b - a) * i / n]); P.turn.push(P.length - 1); X = L; }
  along(P, to.road, X, to.x); if (to.road === 'S' && to.z > HW + 20) P.push([to.x, HW + 22]); P.push([to.x, to.z]); return P;
}
export const length = P => { let s = 0; for (let i = 1; i < P.length; i++) s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return s; };
export function pointAt(P, d) { for (let i = 1; i < P.length; i++) { const dx = P[i][0] - P[i - 1][0], dz = P[i][1] - P[i - 1][1], l = Math.hypot(dx, dz); if (l < 1e-6) continue; if (d <= l) return { x: P[i - 1][0] + dx * d / l, z: P[i - 1][1] + dz * d / l, a: Math.atan2(dz, dx) }; d -= l; } return null; }
export function nextTurn(P) { // { d: metres to it, side: 'left' or 'right' }
  let s = 0; for (let i = 1; i < P.length; i++) { s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (P.turn.includes(i) && i + 1 < P.length) { const a = Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0]), b = Math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0]), w = wrap(b - a); if (Math.abs(w) > .5) return { d: s, side: w > 0 ? 'right' : 'left' }; } } return null;
}

/* ---------- how good the ride was ---------- */
export const newRide = () => ({ t: 0, hits: 0, brakes: 0, fast: 0, reds: 0, v: 0, hard: 0, over: 0, rest: 0 });
export function feel(r, dt, v, kmh, town, rush = false) { // v: m/s along the ground. rush: the speed does not count
  r.t += dt; r.rest -= dt; const a = (r.v - v) / Math.max(dt, 1e-3); r.v = v; r.hard = a > 9 ? r.hard + dt : 0; if (r.hard > .8 && r.rest <= 0) { r.brakes++; r.rest = 3; r.hard = 0; return 'brake'; }
  r.over = !rush && kmh > (town ? 80 : 150) ? r.over + dt : Math.max(0, r.over - dt); if (r.over > 4) { r.over = 0; r.fast++; return 'fast'; } return '';
}
export const starsOf = (r, time, late = 1, cost = 1) => clamp(Math.round((5 - (r.hits + r.brakes * .34 + r.fast * .5 + (r.reds || 0) * .5 + (r.t > time * 1.7 ? 2 : r.t > time ? 1 : 0) * late) * cost) * 2) / 2, 1, 5);
export const payOf = (o, stars) => Math.round(o.pay * (.7 + .06 * stars)), xpOf = (o, stars) => Math.max(1, Math.round(o.km * stars * .4));

/* ---------- what is drawn ---------- */
function chevron() { const s = new THREE.Shape([[-.9, -1.1], [.5, 0], [-.9, 1.1], [0, 1.1], [1.4, 0], [0, -1.1]].map(p => new THREE.Vector2(...p))); const g = new THREE.ShapeGeometry(s); g.rotateX(Math.PI / 2); return g; }
function beacon() {
  const g = new THREE.Group(), h = 30, c = new THREE.CylinderGeometry(.7, 1.1, h, 20, 6, true).toNonIndexed(), p = c.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const f = Math.pow(Math.max(0, .5 - p.getY(i) / h), 1.6); a[i * 3] = .25 * f; a[i * 3 + 1] = f; a[i * 3 + 2] = .85 * f; } c.setAttribute('color', new THREE.BufferAttribute(a, 3)); c.translate(0, h / 2, 0);
  const beam = new THREE.Mesh(c, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })), ring = new THREE.Mesh(new THREE.RingGeometry(2.500, 3.100, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#4fe0cf', transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide })); beam.renderOrder = -1; ring.renderOrder = -2; /* before the windows of the car, or they are missing in the view from inside */ g.add(beam, ring); return { g, beam, ring };
}
const CLOTHES = [[.20, .26, .42], [.75, .70, .62], [.55, .20, .18], [.18, .18, .20], [.36, .48, .40], [.82, .62, .30]], N = 22, GAP = 6.500, FIRST = 40, LATER = 100, NOT_NOW = 300, NEARBY = 9;

const tintOf = (o, i) => o.kind === 'vip' ? [.12, .12, .14] : CLOTHES[(i * 5 + o.n) % CLOTHES.length];
export class Jobs {
  // h: { save, scene, life, car(), model(), kmh(), night(), free() is the player simply driving, say(text), tell(title, text): on the phone, quiet(), call(offer or null), done(result), beep(), door(name, open), persist() }
  constructor(h) {
    this.h = h; this.st = ''; this.o = null; this.wait = FIRST; this.men = []; this.P = null; this.tick = 0; this.t = 0; this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler(); this.V = new THREE.Vector3(); this.S = new THREE.Vector3(1, 1, 1);
    this.ar = new THREE.InstancedMesh(chevron(), new THREE.MeshBasicMaterial({ color: '#4fe0cf', transparent: true, opacity: .85, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), N); this.ar.frustumCulled = false; this.ar.count = 0; this.ar.visible = false; this.ar.renderOrder = -2; h.scene.add(this.ar); this.b = beacon(); this.b.g.visible = false; h.scene.add(this.b.g);
  }
  get on() { return this.st === 'nav' || this.st === 'to' || this.st === 'in' || this.st === 'ride' || this.st === 'out'; }
  get goal() { return this.st === 'to' || this.st === 'in' ? this.o.from : this.st === 'ride' || this.st === 'out' || this.st === 'nav' ? this.o.via && !this.half ? this.o.via : this.o.to : null; }
  go(to) { if (this.on && this.st !== 'nav') return false; if (this.st === 'call') this.no(); this.wait = Math.max(this.wait, 20); this.o = { kind: 'nav', n: 0, to, via: null }; this.st = 'nav'; this.half = false; this.P = null; this.tick = 0; return true; } // the player only wants to be shown the way // via: some get out there. half: that is done
  propose(o) { const e = EASE[this.h.save.job.lvl] || EASE[1]; this.o = o = { ...o, time: Math.round(o.time * e.time), pay: Math.min(5000, e.pay === 1 ? o.pay : Math.round(o.pay * e.pay / 10) * 10), cost: e.cost }; this.st = 'call'; this.half = this.told = this.told2 = false; this.load = null; this.i = 0; this.left = 14; this.h.call(o); }
  no() { if (this.st !== 'call') return; this.st = ''; this.o = null; this.wait = NOT_NOW; this.h.call(null); }
  yes() { if (this.st !== 'call') return; this.h.call(null); this.st = 'to'; this.P = null; this.tick = 0; this.h.tell(this.o.kind === 'sos' ? 'Hurry!' : 'Pick up', this.o.kind === 'sos' ? `Drive to ${this.o.from.name}. Somebody feels unwell` : `Drive to ${this.o.from.name}. The arrows on the road show the way`); this.people(this.o.from); }
  people(at) { // they stand in a row beside the road and look at it
    const { life } = this.h; this.men = Array.from({ length: this.o.n }, (_, i) => { const u = (i - (this.o.n - 1) / 2) * 1.1, v = (i % 2) * .5, L = at.road === 'L', x = at.x + (L ? v * at.side : u), z = at.z + (L ? u : v); return { k: 'man', x, z, hx: x, hz: z, tx: x, tz: z, a: -Math.PI / 2, v: 0, ph: i, amp: 0, wait: 3, fear: 0, cell: 'job', tint: tintOf(this.o, i), s: .96 + (i * 37 % 10) / 100, roam: 0 }; }); life.herd = [...this.men, ...life.herd.filter(q => q.cell !== 'job')];
  }
  stop(why) { if (this.st) this.wait = Math.max(this.wait, 45); if (this.st) this.h.quiet(); if (this.on && why) this.h.say(why); if (this.gate) this.h.door(this.gate, 0); this.gate = ''; for (const m of this.men) m.cell = 'gone'; this.h.life.herd = this.h.life.herd.filter(q => q.cell !== 'gone' && q.cell !== 'left'); this.men = []; this.st = ''; this.o = null; this.P = null; this.hide(); }
  hit() { if (this.st === 'ride') { this.r.hits++; this.h.say(hauls(this.o.kind) ? 'The car on the bed took a knock' : 'Your passengers felt that. That costs stars'); } }
  red() { if (this.st === 'ride') { this.r.reds++; this.h.say('That was red! That costs stars'); } }
  get aboard() { return this.st === 'in' ? this.o.n - this.men.length : this.st === 'ride' || this.st === 'out' ? this.o.n - this.i : 0; }
  get tints() { const o = this.o; return o ? Array.from({ length: o.n }, (_, i) => tintOf(o, i)) : []; }
  hide() { this.ar.visible = this.b.g.visible = false; this.ar.count = 0; }
  gateOf(m) { // the door on the side where the person stands: its name, and the place in front of it
    const c = this.h.car(), md = this.h.model(), l = Math.hypot(c.F.x, c.F.z) || 1, fx = c.F.x / l, fz = c.F.z / l, side = (m.x - c.x) * -fz + (m.z - c.z) * fx < 0 ? -1 : 1, s = side < 0 ? 'L' : 'R', n = ['doorB' + s, 'door' + s].find(q => md.parts[q] && !(q === 'doorBR' && md.cab) && !(q === 'doorBL' && md.aft)) || '', u = n ? md.parts[n].pv[0] - .55 : 0, v = side * (c.geo.hw + 1.050);
    return { n, x: c.x + fx * u - fz * v, z: c.z + fz * u + fx * v };
  }
  update(dt, ox, oz) {
    const { h } = this, c = h.car(); this.t += dt; const free = h.free(); if (!this.st) { if (free && !h.save.job.off && !window.DB_ALL && (this.wait -= dt) <= 0) this.propose(h.crane().has && Math.random() < .55 ? Math.random() < .4 ? rentOffer(c.x) : carOffer(c.x) : Math.random() < .14 ? sosOffer(c.x, SEATS[c.spec.id] || 3) : Math.random() < .32 ? cityOffer(c.x, SEATS[c.spec.id] || 3) : offer(c.x, SEATS[c.spec.id] || 3, h.night())); return; }
    if (!free) { if (this.st === 'call') { this.no(); this.wait = 60; } else if (h.lost()) this.stop(this.st === 'nav' ? '' : 'Your passengers take another car'); this.hide(); return; }
    if (this.st === 'call') { if ((this.left -= dt) <= 0) { this.no(); this.wait = LATER; } return; }
    const g = this.goal, sp = Math.hypot(c.vx, c.vz), d = Math.hypot(g.x - c.x, g.z - c.z), stands = sp < .7, near = NEARBY + c.geo.hw + Math.max(0, (c.x1 - c.x0) / 2 - 2);
    if (this.st === 'nav') { this.way(dt, c, ox, oz, d); if (d < 13) { h.beep(); h.tell('You are there', big(g.name)); this.wait = Math.max(this.wait, 40); this.st = ''; this.o = null; this.P = null; this.hide(); } return; }
    for (const m of this.men) if (!h.life.herd.includes(m)) h.life.herd.unshift(m); // a new part of the world was filled
    if (hauls(this.o.kind)) { this.haul(dt, c, sp, d); if (this.on) this.way(dt, c, ox, oz, d); return; }
    if (this.st === 'to') { if (stands && d < near) { this.st = 'in'; h.beep(); } else if (d < 45) for (const m of this.men) m.wait = Math.max(m.wait, .5); }
    if (this.st === 'in') this.board(dt, stands, d, near); else if (this.st === 'ride') { const f = feel(this.r, dt, sp, h.kmh(), inTown(c.x, c.z) || inDist(c.x, c.z), this.o.kind === 'sos'); if (f) h.say(f === 'brake' ? 'Gently! Hard braking costs stars' : 'Too fast for your passengers'); if (stands && d < near + 3) { this.st = 'out'; this.gap = .4; } }
    if (this.st === 'out') this.leave(dt, sp); if (!this.on) return; this.way(dt, c, ox, oz, d);
  }
  haul(dt, c, sp, d) { // a car on the bed instead of people in the seats. The player works the crane
    const { h, o } = this, K = h.crane(), L = h.life; if (!K.has) { this.stop('Only the truck with the crane can do this'); return; } if (this.load && !L.cars.includes(this.load)) { this.load = null; if (this.st === 'ride') this.st = 'to'; }
    if (this.st === 'to') { const rent = o.kind === 'rent'; if (!this.load && d < 110) { for (let i = 0; i < 12 && !rent && L.solid(o.from.x, o.from.z, 2.600); i++) { const p = onRoad(o.from.x + 6, 6.400); o.from.x = p.x; o.from.z = p.z; } const q = L.addCar(o.from.x, 1); q.hit = .5; q.v = q.vx = q.vz = 0; q.bend = rent ? 0 : .3; q.x = o.from.x; q.z = o.from.z; q.a = o.from.road === 'L' ? Math.PI / 2 : o.from.road === 'S' ? 0 : onRoad(o.from.x, 0).a; L.place(q); this.load = q; }
      if (this.load && K.load === this.load) { this.st = 'ride'; this.r = newRide(); this.P = null; this.tick = 0; h.tell('Loaded', `Bring it to ${o.to.name}`); } else if (this.load && d < 16 && sp < .6 && !this.told) { this.told = true; h.say('Press the crane to load the car'); } return; }
    if (K.load === this.load) { const f = feel(this.r, dt, sp, h.kmh(), inTown(c.x, c.z) || inDist(c.x, c.z)); if (f) h.say(f === 'brake' ? 'Gently! The car on the bed moves' : 'Too fast with a car on the bed'); if (d < 18 && sp < .6 && !this.told2) { this.told2 = true; h.say('Press the crane to set the car down'); } return; }
    const q = this.load; if (Math.hypot(q.x - o.to.x, q.z - o.to.z) < 30) { this.load = null; this.pay(); } else { this.st = 'to'; this.told = false; o.from = { x: q.x, z: q.z, road: inDist(q.x, q.z) ? 'L' : roadOf(q.x, q.z) === 'C' ? 'C' : 'S', side: q.x < townX(townK(q.x)) + LINK ? -1 : 1, name: o.from.name, k: townK(q.x) }; this.P = null; this.tick = 0; h.say(`Not here. It goes to ${o.to.name}`); }
  }
  board(dt, stands, d, near) {
    const { h } = this; if (!stands || d > near + 4) { for (const m of this.men) { m.tx = m.hx; m.tz = m.hz; } if (this.gate) { h.door(this.gate, 0); this.gate = ''; } if (d > near + 4) this.st = 'to'; return; }
    const first = this.men[0]; if (!first) return; const w = this.gateOf(first); for (const [i, m] of this.men.entries()) { const a = i ? 1 + i * .9 : 0, l = Math.hypot(m.hx - w.x, m.hz - w.z) || 1; m.tx = w.x + (m.hx - w.x) / l * a; m.tz = w.z + (m.hz - w.z) / l * a; m.wait = 0; m.lost = 0; }
    const e = Math.hypot(first.x - w.x, first.z - w.z); if (e < 3 && w.n && this.gate !== w.n) { if (this.gate) h.door(this.gate, 0); this.gate = w.n; h.door(w.n, 1); } this.slow = (this.slow || 0) + dt; // somebody who is held up by a wall gets in all the same
    if (e < .75 || this.slow > 14) { this.men.shift(); this.slow = 0; h.life.herd = h.life.herd.filter(q => q !== first); h.thud(); if (!this.men.length) { if (this.gate) h.door(this.gate, 0); this.gate = ''; this.st = 'ride'; this.i = 0; this.r = newRide(); this.P = null; this.tick = 0; h.tell('On the way', `${this.o.n > 1 ? this.o.n + ' passengers' : 'Your passenger'} to ${this.goal.name}. ${this.o.kind === 'sos' ? 'Be quick, but no knocks' : 'Drive gently'}`); } }
  }
  leave(dt, sp) {
    const { h, o } = this, c = h.car(); if (sp > 2.500) { this.st = 'ride'; if (this.gate) h.door(this.gate, 0); this.gate = ''; return; } if ((this.gap -= dt) > 0) return; const g = this.goal, to = o.via && !this.half ? o.first : o.n, w = this.gateOf(g); if (w.n && this.gate !== w.n) { this.gate = w.n; h.door(w.n, 1); this.gap = .7; return; }
    if (this.i < to) { const i = this.i++, L = g.road === 'L', u = (i - (o.n - 1) / 2) * 1.2, w2 = (i % 2) * .8, x = g.x + (L ? g.side * (.8 + w2) : u), z = g.z + (L ? u : (g.road === 'S' ? 3.500 : Math.sign(roadD(g.x, g.z)) * 2.200) + w2); h.life.herd.unshift({ k: 'man', x: w.x, z: w.z, hx: x, hz: z, tx: x, tz: z, a: Math.atan2(z - c.z, x - c.x), v: 0, ph: i, amp: 0, wait: 0, fear: 0, cell: 'left', tint: tintOf(o, i), s: .96 + (i * 37 % 10) / 100, roam: 1 }); this.gap = 1.1; return; }
    if (this.gate) h.door(this.gate, 0); this.gate = ''; if (o.via && !this.half) { this.half = true; this.st = 'ride'; this.P = null; this.tick = 0; h.tell('Next stop', `Now to ${o.to.name}`); return; } this.pay();
  }
  pay() {
    const { h, o } = this, stars = starsOf(this.r, o.time, LATE[o.kind] || 1, o.cost), pay = payOf(o, stars), xp = xpOf(o, stars), J = h.save.job; earn(h.save, 'trip', pay, o.kind); J.won += pay; J.xp += xp; J.done++; J.people += o.n; J.last.push({ at: h.now(), k: o.kind, n: o.n || 1, km: +o.km.toFixed(1), stars, pay }); if (J.last.length > 20) J.last.shift(); this.st = ''; this.o = null; this.P = null; this.wait = LATER * .6; this.hide(); h.persist(); h.done({ stars, pay, xp, n: o.n, kind: o.kind, late: this.r.t > o.time });
  }
  way(dt, c, ox, oz, d) { // the arrows on the road and the light over the goal
    const g = this.goal; if ((this.tick -= dt) <= 0 || !this.P) { this.tick = .4; this.P = route(c.x, c.z, g); this.off = Math.hypot(this.P[0][0] - c.x, this.P[0][1] - c.z); this.m = length(this.P) + this.off; this.turn = nextTurn(this.P); this.ahead = this.off > 14 ? { x: this.P[0][0], z: this.P[0][1] } : pointAt(this.P, 24) || g; if (d < 30) this.ahead = g; }
    let n = 0; const flow = this.t * 5 % GAP; if (d > 10) for (let i = 0; i < N; i++) { const p = pointAt(this.P, c.x1 + 2 + i * GAP + flow); if (!p) break; const lane = Math.hypot(g.x - p.x, g.z - p.z) < 16 ? 0 : 2, x = p.x - Math.sin(p.a) * lane, z = p.z + Math.cos(p.a) * lane, y = height(x, z), f = 1.5, pitch = Math.atan2(height(x + Math.cos(p.a) * f, z + Math.sin(p.a) * f) - y, f); this.Q.setFromEuler(this.E.set(0, -p.a, pitch, 'YXZ')); this.ar.setMatrixAt(n++, this.M.compose(this.V.set(x - ox, y + .1, z - oz), this.Q, this.S.setScalar(clamp(.45 + (i + flow / GAP) * .4, .45, 1)))); }
    this.ar.count = n; this.ar.visible = n > 0; if (n) this.ar.instanceMatrix.needsUpdate = true; const b = this.b, y = height(g.x, g.z); b.g.visible = d < 420; b.g.position.set(g.x - ox, y + .12, g.z - oz); b.beam.material.opacity = clamp(d / 60, .10, .5) * (.9 + .1 * Math.sin(this.t * 3)); const s = 1 + .08 * Math.sin(this.t * 4); b.ring.scale.set(s, 1, s);
  }
}
