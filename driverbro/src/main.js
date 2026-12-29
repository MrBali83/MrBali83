import * as THREE from 'three';
import { PLAIN, lensSet } from './body.js';
import { portK, portNear, height, inland as coastD, harbNear, harbK, montNear, MONT, worksX, onQuay, RH, surface, seaTop, shore, paved, straight, HW, gravel, muddy, roadD, townX, setOrigin, SHAPE, townX as townAt, townK } from './terrain.js';
import { Nitro, Mirror, softShadows, AirBrake, FULL, GO, rest, Ignition, IgnitionButtons, Lobby, commonLobby, joinLink, linkCode, GAMES, Cruise, lightShadow, U, makeGround, groundGeometry, tileGround, vistaGeometry, skirtGeometry, makeSky, Weather, KINDS, fromReal, fetchReal, wmo, Post, Vehicle, Steps, adopt as takeOver, numbers, Dust, MIST, Tracks, Drips, Debris, ROUGH, Touch, manyFingers, Pads, Haptics, Save, parse, Governor, Timer, sound as A } from './engine/index.js';
import { complete, valid, setOwn, SLOTS } from './own.js';
import { nameOf, newKey, goodKey, readSync, stamp, drove, merge } from './sync.js';
import { importer } from './importer.js';
import { CARS, buildCar, loaded, STOCK, PAINTS, RIMS, RIMC, TYRES, lookOf, lookKey, PLATES, petrol, HORN, CRUISE, startOf, lockOf, TUNE, STAGES, tuned, hasSnorkel, SNORK, reach } from './cars.js';
import { shod, isTruck } from './setup.js';
import { CHANGES } from './changes.js';
import { Crew } from './crew.js';
import { Lights } from './lights.js';
import { Phone, stars5 } from './phone.js';
import { Hangar } from './hangar.js';
import { Harbour, SHIPS } from './harbour.js';
import { portSpot, stopSpot, Jobs, KINDS as RIDES, KM as TO_KM, readJobs, takeJobs, placeNear, route, length as wayLen } from './jobs.js';
import { montPlan, roadAt } from './mountain.js'; import { worksPlan } from './works.js'; import { districtPlan } from './district.js';
import { LogoPick } from './logopick.js';
import { Licence, readPro, readPic, drive as counted, hit as hardHit, wrecked, HARD_HIT } from './licence.js';
import { Tow } from './tow.js';
import { Planes, inHall, garageSpot, shopSpot, inPort, yardSpot, inYard } from './airport.js';
import { readBackup, damage as readDamage } from './backup.js';
import { TANK, LOW, CAN, NEAR, nearest, burn } from './fuel.js';
import { Chests, readChest, count as chestCount, MAX as CHESTS } from './chest.js';
import { cockpit } from './cockpit.js';
import { Workshop, lamplight } from './workshop.js';
import { shutter } from './engine/sound.js';
import { Crane } from './crane.js';
import { Legs } from './legs.js';
import { findSite, setPad, inHouse, toWorld, HX, HZ } from './site.js';
import { wheelArt } from './wheels.js';
import { onRoad } from './town.js';
import { RESCUE, FIRST } from './rescue.js';
import { Life } from './life.js';
import { Friends, nice, cleanCode, goodCode, CODE, FLAG } from './friends.js';
import { Replay } from './replay.js';
import { World, CH, RAMP } from './world.js';
import { Gulls } from './fx.js';
import { parkAt, priceFor, AT, BY, DREAM, NEED_EACH, placesOf, free as places, slots, buySlot, SLOT, MOST, SHOW, KIND, total as sumKm, unlocked as isOpen, inGarage, loan, ordered, offer, arrive, newGar, readGar, readScrap, pay, TOW, fuelCost } from './garage.js';
import { connect } from './cloud.js';
import { Deals, WHY, span, wait as waitFor, priceOf } from './deals.js';
import { ServerClock } from './clock.js';
import { under as inBay } from './lift.js';
import { HOMES, STEP_MS, steps as fitSteps, fitted, progress, stepName, readFit } from './fitting.js';
import { crash, landing, dress, swing, fresh, mechList, PARTS, MECH, WINS, wheelName } from './engine/damage.js';

const app = window.PhoneApp; // the Android side, absent in a plain browser
const VERSION = __VERSION__, BUILD = __BUILD__, BUILD_ID = __BID__; // both come from android/AndroidManifest.xml
const KM_SCALE = 8;         // odometer runs 8x so 1000 km is roughly an hour of driving, not eight
const REPAIR_MS = 10 * 60000; // a totaled car; lighter damage takes its share of this
const wade = () => reach(car.s.h, false); // without a snorkel: metres out from the waterline where the engine drowns. A warning shows 4.5 m before
const pipe = () => hasSnorkel(car.spec.id, worn(car.spec.id)), brimP = new THREE.Vector3(); // with a snorkel only one thing counts: does the water reach its top? The place of the top turns and tilts with the car, and the water has waves
function brim() { model.body.updateWorldMatrix(true, false); model.body.localToWorld(brimP.set(...model.inlet)); return brimP.y - seaTop(brimP.x + world.ox, brimP.z + world.oz); } // metres that the top still stands above the water
const STORE = 'https://cncvzoekquuegkclkbtg.supabase.co', KEY = 'sb_publishable_4ikqCCz5pf331tPYWErzHQ_bF-z99t4'; // public read-only key, same as the store page
const $ = id => document.getElementById(id);

/* ---------- save ---------- */
const SAVE = 'driverbro1';
const each = v => Object.fromEntries(CARS.map(c => [c.id, v]));
const save = { zoom: 1, km: each(0), car: 'nomad', q: 'auto', autoQ: null, test: null, sound: true, loud: 6, fps: false, time: 'cycle', seen: {}, hp: each(100), fix: {}, fit: {}, wet: {}, dmg: {}, aids: true, view: 0, sight: 0, inside: false, hands: 1, side: false, swap: false, wheel: true, hap: true, key: false, nick: '', fov: 0, max: 120, dist: 0, fuel: each(1), nos: {}, top: {}, best: {}, look: {}, fx: true, gfx: {}, mb: false, dof: true, rung: 0, weather: 'auto', src: 'me', real: null, chests: 0, scrap: 0, chest: null, own: {}, sync: readSync(), air: {}, airAt: {}, acct: null, was: null };
const phone = window.PhoneStore; // app only: a file written at once, because localStorage reaches the disk late and lost km
const store = new Save(SAVE, phone, 3), sum = s => s && s.km ? Object.values(s.km).reduce((a, b) => a + (+b || 0), 0) : -1;
{ const s = store.load();
  if (s) { // every version of the progress since 1.0 is read; what is missing gets its default, what is damaged is left out
    if (s.max === undefined && s.hz === false) s.max = 60; delete s.hz; takeOver(save, s); save.km = { ...each(0), ...numbers(s.km, 0, 1e7) }; save.hp = { ...each(100), ...numbers(s.hp, 0, 100) }; save.fuel = { ...each(1), ...numbers(s.fuel, 0, 1) }; save.nos = numbers(s.nos, 0, 1); save.air = numbers(s.air, 0, FULL); save.airAt = numbers(s.airAt, 0, 1e14); save.fix = numbers(s.fix, 0, 1e14); save.fit = readFit(s.fit, Object.keys(save.km), Date.now()); save.top = numbers(s.top, 0, 400); save.best = s.bestV || s.real === 1 || s.fit ? numbers(s.best, .5, 600) : {}; save.bestV = 1; // times from before the real figures of 3.2 no longer count (3.2 to 3.4 marked them with real: 1)
    if (!(save.real && save.real.c && typeof save.real.c.weather_code === 'number' && Number.isFinite(save.real.at))) save.real = null; // the last real weather
    save.chests = chestCount(s.chests); save.scrap = readScrap(s.scrap); save.chest = readChest(s.chest);
    save.own = {}; for (const id of SLOTS) { const d = valid(s.own && s.own[id]); if (d) { d.key = goodKey(s.own[id].key) ? s.own[id].key : newKey(); save.own[id] = d; setOwn(id, d); } } save.sync = readSync(s.sync, Date.now());
    { // a counter that was saved broken (5.1.0): the best value that is still known. No other car is touched
      const g = store.spare, G = numbers(g && g.km, 0, 1e7), Y = readSync(g && g.sync, Date.now()); for (const id in save.km) if (s.km && id in s.km && !Number.isFinite(s.km[id])) { const n = nameOf(save, id); if (n && !(n in save.sync.km) && n in Y.km) save.sync.km[n] = Y.km[n]; save.km[id] = Math.max(G[id] || 0, n && save.sync.km[n] || 0, n && save.sync.seen[n] || 0); } }
    save.dmg = {};
    for (const id in save.km) { const d = s.dmg && s.dmg[id]; if (d) { const c = readDamage(d, [...Object.keys(PARTS), ...WINS], fresh); if (c) save.dmg[id] = c; } } if (!CARS.some(c => c.id === save.car)) save.car = 'nomad'; if (![0, 1, 2, 3].includes(save.view)) save.view = 0; if (![-1, 0, 1].includes(save.fov)) save.fov = 0; if (![-1, 0, 1].includes(save.dist)) save.dist = 0; if (!(save.loud >= 1 && save.loud <= 10)) save.loud = 6; if (!(save.zoom >= .3 && save.zoom <= 2)) save.zoom = 1; if (![30, 60, 90, 120].includes(save.max)) save.max = 120; }
  if (phone) { const l = parse(phone.oldRecords()) || []; let best = sum(save), hit = null; for (const t of l) { const km = parse(t), n = sum({ km }); if (km && n > best + .5) { best = n; hit = km; } } if (hit) { for (const k in save.km) save.km[k] = Math.max(save.km[k], +hit[k] || 0); save.back = Math.round(best); } } }
const time = new ServerClock(STORE + '/rest/v1/apps?select=id&limit=1', { apikey: KEY }, save.clk > 1.7e12 && save.clk < 1e14 ? save.clk : 0);
const lastKm = { ...save.km }, persist = () => { for (const [o, v] of [[save.km, lastKm], [save.hp, 100], [save.fuel, 1]]) for (const k in o) if (!Number.isFinite(o[k])) o[k] = v === lastKm ? lastKm[k] || 0 : v; Object.assign(lastKm, save.km); save.clk = time.now(); stamp(save, Date.now()); return store.write(save); };
const total = () => sumKm(save);
const unlocked = id => isOpen(save, id);
const known = id => unlocked(id) && (!SLOTS.includes(id) || !!save.own[id]); // an import slot is ready once a car is in it
const mine = window.DB_ALL ? known : id => known(id) && (inGarage(save, id) || loan(save, id)), home = () => save.gar.cars[0] || 'nomad'; // DB_ALL: the tests drive every car they unlocked
save.scrap = readScrap(save.scrap); save.gar = readGar(save.gar, save, save.clk || Date.now()) || newGar(save, total() > .1 || Object.keys(save.own).length > 0); if (!mine(save.car)) save.car = home(); save.pro = readPro(save.pro, save.clk || Date.now()); takeJobs(save); save.pic = readPic(save.pic);

/* ---------- damage ---------- */
// save.fix[id] is the time the workshop finishes. It is a clock time, so repairs go on while the game is closed.
const fixLeft = id => { const f = save.fix[id]; if (!f) return 0; const l = Math.min(f - Date.now(), REPAIR_MS); if (l > 0) return l; delete save.fix[id]; save.hp[id] = 100; mend(id); persist(); return 0; };
const dmgOf = id => save.dmg[id] || (save.dmg[id] = fresh());
function mend(id) { delete save.dmg[id]; delete save.wet[id]; if (models[id]) { models[id].rebuild([]); dress(models[id], fresh()); if (car.spec.id === id) car.mech = dmgOf(id).mech; } }
const fixTime = id => Math.max(5000, REPAIR_MS * (1 - save.hp[id] / 100));
const mmss = ms => { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
// While the workshop works, the car is shown as far as it has got: dents are pulled out one by one, lost parts go back on, glass comes last.
let job = null; const repaired = id => { const l = fixLeft(id); return l ? Math.min(1, Math.max(0, 1 - l / fixTime(id))) : 1; };
function worked(id) {
  const D = dmgOf(id), p = repaired(id), r = 1 - p, late = n => n.startsWith('win') ? 2 : /^(lamp|tail|mirror)/.test(n) ? 1 : 0, off = [...D.off].sort((a, b) => late(a) - late(b)), n = D.hits.length + off.length, at = p * n, k = Math.floor(at), left = Math.max(0, D.hits.length - k), hits = D.hits.slice(0, left), done = Math.max(0, k - D.hits.length); let now = '', spot = null;
  if (hits.length) { const h = spot = hits[left - 1]; hits[left - 1] = { ...h, s: h.s * (1 - (at - k)) }; now = 'Pulling out dents'; } else if (off[done]) now = (late(off[done]) === 2 ? 'Fitting glass: ' : 'Fitting: ') + (PARTS[off[done]] || 'Side window'); else now = 'Working on the engine';
  const z = {}, mech = {}; for (const q in D.z) z[q] = D.z[q] * r; for (const q in D.mech) mech[q] = Array.isArray(D.mech[q]) ? D.mech[q].map(v => v * r) : D.mech[q] * r; const rest = off.slice(done), nw = model.wheels.length; mech.gone = (D.mech.gone || []).map((g, i) => g > .5 && rest.includes(wheelName(i, nw)) ? 1 : 0); return { id, p, hits, off: rest, z, mech, now, spot };
}
const seen = () => rep.on ? rep.D : job && job.id === car.spec.id && mode === 'menu' ? job : dmgOf(car.spec.id);
let jobT = 0;
function jobTick(dt) {
  const id = car.spec.id; if (mode !== 'menu' || testing || !fixLeft(id)) { job = null; return; }
  if ((jobT += dt) > .3 || !job || job.id !== id) { jobT = 0; job = worked(id); car.mech = job.mech; model.shown = null; model.rebuild(clean ? [] : job.hits); dress(model, job, clean); if (save.hp[id] <= 0 && !save.wet[id]) model.mats.forEach(m => m.color.setScalar(clean ? 1 : burnt(job.p))); }
  if (job.spot && !clean && Math.random() < dt * 9) { const q = X.fromArray(job.spot.p).applyQuaternion(car.q).add(car.ref(new THREE.Vector3())); for (let i = 0; i < 5; i++) dust.emit(q.x, q.y, q.z, (Math.random() - .5) * 5, 1 + Math.random() * 3, (Math.random() - .5) * 5, .07, .02, .2 + Math.random() * .25, 1, 3); } // welding sparks
}
const burnt = p => .035 + .965 * Math.min(1, p / .35); // soot is cleaned off first
// Changes to a car: `want` is what the player is looking at in the customising panel, save.look what is on the car, save.fit what is being fitted.
let want = null, bench = null, cloud = null; // cloud: the account of our three games, made at the end of this file
 const worn = id => lookOf(id, save.look[id]), shown = id => want && want.id === id ? want.l : worn(id);
function fitLeft(id) { const f = save.fit[id]; if (!f) return 0; const s = progress(f, Date.now()); if (s.done) { for (const e of f.q.splice(0, s.done)) { save.look[id] = fitted(worn(id), e); if (e[0] === 'x') { delete save.nos[id]; if (cloud) cloud.nitro(id, e[1]); } } if (!f.q.length) delete save.fit[id]; persist(); } return s.left; }
function remount() { offBench(); const id = car.spec.id, open = { ...model.open }, sw = { ...model.sw }; job = null; setCar(id, false); Object.assign(model.open, open); Object.assign(model.sw, sw); if (clean) before(true); }
function offBench() { if (!bench) return; bench.m.wheels.forEach((w, i) => { w.spin.geometry = bench.own[i]; }); if (bench.hood !== undefined) bench.m.open.hood = bench.hood; scrap(bench.next); bench = null; }
function fitTick(dt) { // the work on the car in the garage: panels are painted one by one, wheels swapped one by one, sparks and mist where it happens
  const id = car.spec.id; if (mode !== 'menu' || testing || rep.on) { offBench(); return; } const left = fitLeft(id); if (model.look !== lookKey(id, shown(id))) { remount(); if (tuning) tuner(); garage(true); return; } if (!left) { offBench(); return; }
  const f = save.fit[id], e = f.q[0], p = progress(f, Date.now()).p, k = e[0], key = JSON.stringify(e); if (!bench || bench.m !== model || bench.key !== key) { offBench(); const next = buildCar(id, env, fitted(worn(id), e)); bench = { m: model, key, next, own: model.wheels.map(w => w.spin.geometry), n: 0, list: Object.keys(model.parts).filter(n => model.parts[n].kind !== 'inner' && model.parts[n].kind !== 'glass' && next.parts[n]).sort((a, b) => model.parts[b].c.x - model.parts[a].c.x) }; }
  if (inBay(k) && bench.hood === undefined && model.groups.hood && tuning) { bench.hood = model.open.hood || 0; model.open.hood = 1; } // the hood stands open for work on the engine
  const n = k === 'c' ? bench.list.length : k === 'w' ? model.wheels.length : 0, at = Math.min(n, Math.floor(p * n)); let spot = null;
  for (; bench.n < at; bench.n++) if (k === 'c') { const a = model.parts[bench.list[bench.n]].mesh.geometry.attributes.color, b = bench.next.parts[bench.list[bench.n]].mesh.geometry.attributes.color; if (a && b && a.array.length === b.array.length) { a.array.set(b.array); a.needsUpdate = true; } } else model.wheels[bench.n].spin.geometry = bench.next.wheels[bench.n].spin.geometry;
  if (Math.random() > dt * 9) return; const g = car.geo, r = Math.random; if (k === 'c') spot = X.copy(model.parts[bench.list[Math.min(at, n - 1)]].c); else if (k === 'w') { const w = model.wheels[Math.min(at, n - 1)]; spot = X.set(w.steer.position.x, w.steer.position.y, w.steer.position.z); } else if (k === 'g') spot = X.set(-r() * 1.2, model.top, (r() - .5) * g.hw); else spot = k === 'b2' ? X.set(g.x0 + .1, .35, 0) : X.set(g.x1 * .72, model.top * .55, (r() - .5) * g.hw);
  const q = spot.applyQuaternion(car.q).add(car.ref(new THREE.Vector3())); for (let i = 0; i < 5; i++) if (k === 'c') dust.emit(q.x, q.y, q.z, (r() - .5) * 1.6, r() * .9, (r() - .5) * 1.6, .16, .5, .5 + r() * .4, .4, 1); else dust.emit(q.x, q.y, q.z, (r() - .5) * 5, 1 + r() * 3, (r() - .5) * 5, .07, .02, .2 + r() * .25, 1, 3);
}
const startFix = id => { save.fix[id] = Date.now() + fixTime(id); persist(); };
let wreck = 0; // seconds since the explosion, 0 = fine
const DOORS = ['doorL', 'doorR', 'doorBL', 'doorBR'], AIR = { hood: [.55, .3], boot: [.4, .1], doorL: [.5, .2], doorR: [.5, .2], doorBL: [.4, .15], doorBR: [.4, .15], bumperF: [0, .15], winF: [0, .25] }; // air drag when open, and when gone
function doors(D, v) { // open doors: the wind slams them shut, and whatever they hit tears them off
  let a = 0; for (const n in AIR) if (model.parts[n] || n === 'winF') a += D.off.includes(n) ? AIR[n][1] : (model.sw[n] || 0) * AIR[n][0]; car.flap = a;
  for (const n of DOORS) { const p = model.parts[n]; if (!p || D.off.includes(n) || !((model.sw[n] || 0) > .5)) continue; const back = n === 'doorBR' && model.cab || n === 'doorBL' && model.aft, aft = n === 'doorBL' && model.aft, f = car.vx * car.F.x + car.vz * car.F.z;
    if (v > 1.5) { const s = n.endsWith('L') ? -1 : 1, L = back ? .5 : .95, q = (aft ? X.set(p.pv[0] - .5, p.pv[1], p.pv[2]) : X.set(p.pv[0] + (back ? L : -L) * .5, p.pv[1], p.pv[2] + s * L * .86)).applyQuaternion(car.q).add(car.ref(new THREE.Vector3())); if (life.solid(q.x, q.z, .12)) { D.off.push(n); if (n === 'doorL' || n === 'doorR') D.off.push('mirror' + n[4], 'winD' + n[4]); else if (!back) D.off.push('winB' + n[5]); model.open[n] = 0; fly([n], 5); debris.sparks(20, q.x, q.y + .3, q.z, car.vx * .5, car.vz * .5, 9); dress(model, D); A.crash(.35); shake = Math.max(shake, .4); toast((aft ? 'Back door' : PARTS[n]) + ' torn off', 1800); lose(Math.min(4, Math.max(0, save.hp[car.spec.id] - 1))); continue; } }
    if (!back && f > 10 && model.open[n] > .5) { model.open[n] = 0; A.thud(.6); toast('The wind slams the door shut', 1400); }
  }
}
let flapT = -9; function lose(loss) { // take points off the car's condition
  const id = car.spec.id; save.hp[id] = Math.max(0, save.hp[id] - loss); if (loss > 1.5) { $('hurt').classList.remove('on'); void $('hurt').offsetWidth; $('hurt').classList.add('on'); }
  if (save.hp[id] <= 0) explode(); persist(); hud();
}
const TELL = { rad: 'Radiator leaking', engine: 'Engine damaged', trans: 'Gearbox damaged', brake: 'Brakes damaged', steer: 'Steering damaged', align: 'Wheels out of line', susp: 'Suspension damaged', tyre: 'Flat tyre' };
let lastHit = 0, lastHard = -9;
const HARD = { road: 1, wroad: 1, deck: 1 }, steelC = () => { const c = new THREE.Color(shown(car.spec.id).c || STOCK[car.spec.id][0]); return [c.r, c.g, c.b]; };
function fly(names, kick, m = model, body = car) { // these parts leave the car
  for (const n of names) { if (n.startsWith('wheel')) { const i = m.wheels.findIndex((_, i) => wheelName(i, m.wheels.length) === n); if (i >= 0) debris.wheel(m, i, body, Math.min(7, kick)); } else { const p = m.parts[n]; if (p && p.kind === 'paint') debris.part(m, p, body, kick); } }
}
function bang(q, S, wood, col, vx, vz) { // sparks, splinters of paint and plastic, and a cloud of dust where it hit
  const k = Q.dust / 1100 * .6 + .4; if (!wood) { debris.sparks((8 + S * 46) * k | 0, q.x, q.y, q.z, vx * .45, vz * .45, 9 + S * 9); if (S > .3) { debris.burst('metal', S * 16 * k | 0, q.x, q.y + .2, q.z, vx * .55, vz * .55, 6 + S * 6, .9, col); debris.burst('metal', S * 12 * k | 0, q.x, q.y + .1, q.z, vx * .55, vz * .55, 5 + S * 5, .6, [.05, .05, .055]); } }
  const g = height(q.x, q.z); if (S > .35) for (let i = 0; i < S * 16 * k; i++) { const a = Math.random() * 6.28, v = 2 + Math.random() * 5 * S; dust.emit(q.x + Math.cos(a), g + .3 + Math.random() * .8, q.z + Math.sin(a), vx * .35 + Math.cos(a) * v, 1 + Math.random() * 2.4, vz * .35 + Math.sin(a) * v, 1.2, 5 + S * 3, 1.5 + Math.random() * .8, .5); }
}
function impact(h) { // every contact of the body comes through here
  if (testing || mode !== 'drive' || wreck) return; const D = dmgOf(car.spec.id), was = mechList(D.mech), res = crash(D, h, model, car.spec.armor); if (!res) return;
  const o = car.ref(new THREE.Vector3()), q = h.p.clone().applyQuaternion(car.q).add(o), S = Math.min(1, res.S); shake = Math.max(shake, S * 1.5); hap.buzz(18 + S * 120); if (clockT - lastHit > .07) { h.kind === 'wood' ? A.wood(S) : A.crash(S); if (h.kind === 'rock') A.stone(S * .6); if (S > .25) life.stir(car.x, car.z); lastHit = clockT; } if (S > HARD_HIT && clockT - lastHard > 1) { lastHard = clockT; hardHit(save.pro); jobs.hit(); } if (navigator.vibrate && S > .25) navigator.vibrate(20 + S * 60);
  bang(q, S, h.kind === 'wood', steelC(), car.vx, car.vz); puff(3 + S * 6, 1); if (res.glass) { A.glass(); debris.burst('glass', 26, q.x, q.y + .3, q.z, car.vx * .6, car.vz * .6, 6, .9); }
  fly(res.off, 3 + S * 6); dress(model, D); rep.note({ k: 'hit', S, glass: res.glass, off: res.off, wood: h.kind === 'wood', p: h.p.toArray() });
  const big = res.off.find(n => n.startsWith('wheel')) || res.off.find(n => PARTS[n] && !n.startsWith('win')), now = mechList(D.mech), mech = Object.keys(now).find(k => was[k] < .4 && now[k] >= .4); lose(res.loss); if (!wreck && D.mech.blown && S > .12 && clockT - blownAt > 1.5) die(); if (!wreck) { if (big && big.startsWith('wheel')) toast(PARTS[big] + ' lost! Tap R for the tow truck, or limp on', 3000); else if (mech) toast(TELL[mech], 1800); else if (big) toast(PARTS[big] + ' lost', 1500); }
}
let raspT = -99; const puff2 = w => dust.emit(w.px, w.py + .55, w.pz, car.vx * .4, .8, car.vz * .4, .35, 1.6, .8, .55, 1); // a wisp of tyre smoke
let rubV = 0, rubAt = null; // metal that drags along a wall, a rock or the road: sparks, a rasp, and scratches that stay until the repair
function scrape(dt) {
  const q = car.rub; car.rub = null; rubV = Math.max(0, rubV - dt * 7); if (!q || testing || mode !== 'drive' || wreck) return; const road = q.kind === 'ground' && car.wheels.some(w => HARD[w.surf]), hard = q.kind !== 'ground' || road || car.world.wall(q.x, q.z, q.y); rubV = Math.max(rubV, Math.min(1, q.v / 16) * (hard ? 1 : .3));
  if (!hard) { if (Math.random() < dt * 20) dust.emit(q.x, q.y + .2, q.z, car.vx * .3, 1.2, car.vz * .3, .6, 3, 1, .5); return; } if (Math.random() < dt * 40) debris.sparks(2 + q.v * .15 | 0, q.x, q.y + .05, q.z, car.vx * .6, car.vz * .6, 5);
  if (rubAt && Math.hypot(q.x - rubAt[0], q.z - rubAt[1]) < .7) return; rubAt = [q.x, q.z]; const D = dmgOf(car.spec.id), i = car.q.clone().conjugate(), p = q.r.applyQuaternion(i).add(car.c), d = q.n.applyQuaternion(i), h = { p: [p.x, p.y, p.z], d: [d.x, d.y, d.z], s: .006 }; for (const k of ['p', 'd']) h[k] = h[k].map(v => Math.round(v * 1000) / 1000);
  if (D.hits.length < 40) { D.hits.push(h); model.dent(h); } if (save.hp[car.spec.id] > 25) lose(.3);
}
function fireball() {
  const j = () => Math.random() - .5;
  puff(8, 1.7);
  for (let i = 0; i < 26; i++) dust.emit(car.x + j() * 2, car.y + 1.5, car.z + j() * 2, j() * 7, 4 + Math.random() * 5, j() * 7, 2, 7 + Math.random() * 3, 2.4 + Math.random() * 1.6, .8, 2, .1);
  for (let i = 0; i < 46; i++) dust.emit(car.x + j() * 2, car.y + .8 + j(), car.z + j() * 2, j() * 15, 2 + Math.random() * 7, j() * 15, 1.2, 4 + Math.random() * 3, 1 + Math.random() * .7, 1, 3);
}
function explode() {
  $('wreck').firstElementChild.textContent = 'Totaled'; delete save.wet[car.spec.id];
  wreck = .001; wrecked(save.pro); input.on = false; startFix(car.spec.id); A.boom(); shake = 1.5; car.v.multiplyScalar(.5); car.v.y += 4.5; car.om.x += (Math.random() - .5) * 2.4; car.om.z += (Math.random() - .5) * 2.4;
  $('flash').classList.remove('on'); void $('flash').offsetWidth; $('flash').classList.add('on'); const j = () => Math.random() - .5;
  fireball();
  for (const n of ['hood', 'doorL', 'doorR', 'doorBL', 'doorBR', 'boot', 'bumperF']) { const D = dmgOf(car.spec.id); if (model.parts[n] && !D.off.includes(n) && Math.random() < .5) { D.off.push(n); if (n === 'doorL') D.off.push('mirrorL', 'winDL'); if (n === 'doorR') D.off.push('mirrorR', 'winDR'); if (n === 'doorBL' || n === 'doorBR') D.off.push('winB' + n[5]); debris.part(model, model.parts[n], car, 7); } } { const D = dmgOf(car.spec.id), gone = D.mech.gone || (D.mech.gone = [0, 0, 0, 0, 0, 0]), nw = model.wheels.length, i = (Math.random() < .5 ? 0 : nw - 2) + (Math.random() * 2 | 0); if (!gone[i] && !gone[i ^ 1]) { gone[i] = 1; D.off.push(wheelName(i, nw)); fly([wheelName(i, nw)], 6); } debris.sparks(60, car.x, car.y + .8, car.z, 0, 0, 20); } { const D = dmgOf(car.spec.id); for (const n of ['winF', 'winB', 'winL', 'winR']) if (!D.off.includes(n)) D.off.push(n); dress(model, D); } A.glass(); debris.burst('glass', 40, car.x, car.y + 1.2, car.z, 0, 0, 12, 1);
  for (let i = 0; i < 5; i++) world.toss('part', car.x + j(), car.y + 1, car.z + j(), .6 + Math.random() * .7, j() * 20, 7 + Math.random() * 7, j() * 20);
  model.mats.forEach(m => m.color.setScalar(.035)); rep.note({ k: 'boom', S: 1 }); $('toast').classList.remove('on'); $('wreck').classList.add('on'); hud();
}
function flood() { // drove into deep water: totaled, but it dies quietly instead of exploding
  wreck = .001; wrecked(save.pro); input.on = false; save.hp[car.spec.id] = 0; save.wet[car.spec.id] = 1; dmgOf(car.spec.id).mech.engine = 1; startFix(car.spec.id); A.splash(); car.vx *= .3; car.vz *= .3; const j = () => Math.random() - .5;
  for (let i = 0; i < 50; i++) dust.emit(car.x + j() * 3, .2, car.z + j() * 3, j() * 9, 4 + Math.random() * 7, j() * 9, .4, 2.6, 1, .8, 1);
  rep.note({ k: 'splash', S: .5 }); flood.on = 1; $('toast').classList.remove('on'); $('wreck').firstElementChild.textContent = 'Flooded'; $('wreck').classList.add('on'); hud();
}
// nitro: save.nos[id] is 0 while the bottle is empty. Shot after shot overheats the engine until it blows up: the hood flies off and the car stands
const hasNos = id => !!worn(id).x, nosFull = id => save.nos[id] !== 0; let nosSaid = -99, nosT = 0;
function nitroRun(dt) {
  const id = car.spec.id; if (mode !== 'drive' || testing || demo || wreck || rep.on || car.mech.blown || !hasNos(id)) { if (nitro.on || nitro.strain || car.nos !== 1) nitro.rest(); return; }
  if (nitro.feel(dt, two() ? pads.gas > .5 && pads.brake < .1 : input.on, two() ? 0 : .2) && !car.off && !dry() && !car.rev && !tow.busy && !crane.busy && legs.up) {
    if (nosFull(id)) { save.nos[id] = 0; nitro.fire(); A.nitro(); hap.buzz(45); persist(); } else if (clockT - nosSaid > 8) { nosSaid = clockT; toast('Nitro is empty. Gas stations fill it', 1800); } }
  const r = nitro.run(dt); if (r === 'hot') toast('Engine too hot! No more nitro until it cools down', 2600); else if (r === 'blown') blow();
}
const smokeOut = (n, q) => { const j = () => Math.random() - .5; debris.sparks(30, q.x, q.y, q.z, car.vx * .5, car.vz * .5, 9); for (let i = 0; i < n; i++) dust.emit(q.x + j(), q.y, q.z + j(), car.vx * .5 + j() * 4, 3 + Math.random() * 4, car.vz * .5 + j() * 4, .7, 3.4, 1.4 + Math.random(), .6, 2, i % 3 ? .9 : .12); }, bay = () => X.set(car.geo.x1 * (car.spec.id === 'scorpion' ? -.6 : .62), model.top * .62, 0).applyQuaternion(car.q).add(car.ref(new THREE.Vector3()));
const HOT = 1.2; let blownAt = -9, warmSaid = false; // from this temperature on the engine gives up, whatever made it hot
function blow() { // too much nitro, or it ran hot for too long: the hood flies off and the engine only limps on, 25 km/h at most, until it is repaired
  const id = car.spec.id, D = dmgOf(id); if (D.mech.blown) return; D.mech.blown = 1; D.mech.engine = Math.max(.5, D.mech.engine); save.hp[id] = Math.min(28, save.hp[id]); blownAt = clockT; run.said = 0; nitro.rest(); cruise.stop(); const q = bay(), off = model.parts.hood && !D.off.includes('hood') ? ['hood'] : [];
  A.blown(); hap.buzz(200); shake = 1.1; model.open.hood = 0; if (off.length) { D.off.push('hood'); fly(off, 8); } dress(model, D); smokeOut(26, q); rep.note({ k: 'blow', off }); persist(); hud(); toast('Engine blown! 25 km/h is all it still does. One more hit and the car is dead', 4600);
}
function die() { // a hit with a blown engine
  const id = car.spec.id; wreck = .001; wrecked(save.pro); input.on = false; save.hp[id] = 0; save.wet[id] = 2; dmgOf(id).mech.engine = 1; startFix(id); A.blown(); hap.buzz(200); shake = 1.1; smokeOut(34, bay()); rep.note({ k: 'blow', off: [] }); $('toast').classList.remove('on'); $('wreck').firstElementChild.textContent = 'Car is dead'; $('wreck').classList.add('on'); hud();
}
const heal = () => { wreck = 0; hooked = false; $('wTow').hidden = true; flood.on = flood.t = 0; $('wreck').classList.remove('on'); };

/* ---------- renderer ---------- */
const LEVELS = {
  low: { pr: 1, seg: 130, sh: 0, dens: .3, dust: 300, gulls: 3, detail: 0, fx: 0, label: 'Low' },
  medium: { pr: 1.4, seg: 150, sh: 1024, dens: .55, dust: 520, gulls: 5, detail: 1, fx: 0, label: 'Medium' },
  high: { pr: 2, wide: 1, seg: 190, sh: 2048, dens: .85, dust: 800, gulls: 7, detail: 1, fx: 1, label: 'High' },
  ultra: { pr: 3, wide: 1, seg: 220, sh: 3072, dens: 1, dust: 1100, gulls: 7, detail: 1, fx: 2, label: 'Ultra' },
};
const ORDER = ['low', 'medium', 'high', 'ultra'];
const canvas = $('c');
// with the light effects the scene is smoothed in its own buffer, so a second smoothing of the finished picture would only cost time
const effects = save.fx && !save.fxDead && LEVELS[save.q === 'auto' ? save.autoQ || 'medium' : save.q]?.fx > 0 && (save.rung || 0) < 8;
let R;
try { R = new THREE.WebGLRenderer({ canvas, antialias: !effects, powerPreference: 'high-performance' }); }
catch (e) { $('nogl').hidden = false; throw e; }
R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = 1.16;
R.shadowMap.type = THREE.PCFShadowMap;
R.info.autoReset = false; const post = new Post(R, SHAPE); post.onDead = w => { __log('effects off: ' + w); save.fxDead = true; persist(); };
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, 1, 420);
scene.background = new THREE.Color('#caa877'); scene.fog = new THREE.Fog('#caa877', 900, 1000); const dome = makeSky(); scene.add(dome);
const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1), sun = new THREE.DirectionalLight(0xffffff, 3);
sun.castShadow = true; scene.add(hemi, sun, sun.target);
sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; sun.shadow.intensity = .92;
const ground = makeGround(SHAPE); ground.renderOrder = 2; scene.add(ground); const lofty = { t: 0, m: null }; // lofty: how much of the wide view from the mountain is open, 0 to 1. The ground comes after everything that stands on it: its shader is the dearest, and hidden pixels are skipped
const env = (() => { // tiny sky/sand reflection so paint looks like paint
  const s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 24, 16), c = new Float32Array(g.attributes.position.count * 3), k = new THREE.Color();
  for (let i = 0; i < g.attributes.position.count; i++) { const y = g.attributes.position.getY(i) / 10; y > 0 ? k.set('#ffe2b4').lerp(new THREE.Color('#6fa8d8'), Math.min(1, y * 1.6)) : k.set('#d9a866').lerp(new THREE.Color('#7d5630'), -y); k.toArray(c, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const sb = new THREE.Mesh(new THREE.SphereGeometry(1.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 8, 6) })); sb.position.set(-5, 6, 4); s.add(sb);
  const p = new THREE.PMREMGenerator(R), t = p.fromScene(s, .03).texture; p.dispose(); return t;
})();
const world = new World(scene), dust = new Dust(scene), tracks = new Tracks(scene, height), gulls = new Gulls(scene), debris = new Debris(scene, height), drips = new Drips(scene, height), weather = new Weather(scene); weather.onThunder = d => A.thunder(d);
const planes = new Planes(scene), pilots = { x: 0, z: 0, vx: 0, vz: 0, fx: 1, fz: 0 }; // everybody the pilots watch out for: this car, then friends
const traffic = dt => { const q = pilots; q.x = car.x; q.z = car.z; q.vx = car.vx; q.vz = car.vz; q.fx = Math.cos(car.a); q.fz = Math.sin(car.a); planes.update(dt, [q, ...pals.bodies], weather.fog < .45 && weather.sand < .4 && weather.storm < .5); };
const life = new Life(scene, world, (what, c, vn) => { if (mode !== 'drive' || testing) return; const near = 1 - Math.min(1, Math.hypot(c.x - car.x, c.z - car.z) / 60); if (what === 'horn') A.horn(near); else if (what === 'rescue') toast(RESCUE[c.k - FIRST].name + (vn ? ' is behind you. Keep to the right' : ' is coming. Keep to the right'));  else if (what === 'roll') { A.thud(Math.min(1, vn * .25) * near); debris.burst('glass', 10, c.x, c.y + .7, c.z, c.vx * .5, c.vz * .5, 5, .8); for (let i = 0; i < 9; i++) dust.emit(c.x + (Math.random() - .5) * 3, c.y + .4, c.z + (Math.random() - .5) * 3, c.vx * .4 + (Math.random() - .5) * 4, 1.2, c.vz * .4 + (Math.random() - .5) * 4, .8, 3.6, 1.3, .42); } else if (c.bend > .25 && clockT - (c.rang || -9) > .3) { c.rang = clockT; debris.burst('glass', 12, c.x, c.y + 1, c.z, c.vx * .5, c.vz * .5, 5, .8); if (vn > 7) for (let i = 0; i < 1 + vn / 7; i++) world.toss('part', c.x + (Math.random() - .5) * 2, c.y + .8, c.z + (Math.random() - .5) * 2, .4 + Math.random() * .5, c.vx * .8 + (Math.random() - .5) * 9, 3 + Math.random() * 4, c.vz * .8 + (Math.random() - .5) * 9); } });
const lights = new Lights(scene, world), crew = new Crew(scene); life.red = (c, half) => lights.room(c, half); life.signal = (k, way) => lights.light(k, way);
// the crane of the HX2 (crane.js): its button shows green when a car can be taken and yellow while it carries one
const crane = new Crane({ life, world, say: { toast: t => toast(t, 2600), click: () => A.click(), work: () => A.pump(.46), thud: () => A.thud(.4), done: () => A.airSound('brake') } }); life.riding = (c, p, q) => Crane.show(c, model, p, q); let craneN = 0, craneOn = null;
const legs = new Legs(crane.say);
function craneTick(dt) {
  const has = mode === 'drive' && !!model.crane && !wreck && !rep.on && !testing; if (has !== craneOn) { craneOn = has; $('kCrane').hidden = $('kLeg').hidden = !has; document.body.dataset.crane = has ? 1 : 0; } if (!model.crane || wreck) { if (crane.st !== 'rest') crane.drop(); if (!legs.up) legs.reset(model); car.jack = 0; return; }
  if (tow.busy) legs.reset(model); if (crane.busy) legs.set(1); legs.tick(dt, model, world.ox, world.oz, !crane.busy && (two() ? pads.gas > .1 : input.on)); car.jack = legs.lift; if (+$('kLeg').dataset.v !== legs.want) $('kLeg').dataset.v = legs.want;
  crane.want = jobs.load || null; const kg = crane.tick(dt, model, car); car.m = car.s.m + kg; if (has && ++craneN % 12 === 0) { const v = crane.st === 'on' ? 2 : crane.busy ? 0 : Math.hypot(car.vx, car.vz) < .6 && crane.find(model) ? 1 : 0; if (+$('kCrane').dataset.v !== v) $('kCrane').dataset.v = v; }
}
const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.28, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .75, depthTest: false })); ring.rotation.x = -Math.PI / 2; ring.renderOrder = 6; ring.visible = false; scene.add(ring);

let Q, level = 'medium', fit = 1, CLEAR = [34, 108]; // CLEAR: where the haze begins and where it closes, in metres
const wideView = () => save.sight === 2 || save.sight !== 1 && !!Q.wide; // how far one sees: 1 near, 2 far, otherwise as the graphics level has it
function applyLevel(l) {
  level = l; Q = LEVELS[l]; ladder = null; const px = shadowMap(), sh = px > 0;
  if (R.shadowMap.enabled !== sh) { R.shadowMap.enabled = sh; scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => m.needsUpdate = true); }); }
  if (sh && sun.shadow.mapSize.x !== px) { sun.shadow.mapSize.set(px, px); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  if (vista.on) { vista.near.dispose(); vista.near = groundGeometry(230, Q.seg); } else { ground.geometry.dispose(); ground.geometry = groundGeometry(wideView() ? 300 : 230, Q.seg); } CLEAR = wideView() ? [52, 142] : [34, 108]; world.reach = wideView() ? 4 : 3; U.uDetail.value = Q.detail;
  dust.max = Q.dust; dust.i = 0; for (const p of dust.p) p.t = p.life; world.density = Q.dens; world.rich = rich(); blob.material.opacity = sh ? .55 : 1; originKey = ''; resize();
}
const blob = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 6, 32, 32, 31); r.addColorStop(0, 'rgba(30,14,4,.75)'); r.addColorStop(1, 'rgba(30,14,4,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -10 })); m.rotation.order = 'YXZ'; m.renderOrder = 2; scene.add(m); return m; })();
let W = 1, H = 1;
// The light effects step down gently: first the 3D picture behind them gets smaller (it is sharpened to the full screen), then single effects go.
// Then one thing at a time rests, first what costs most for what one sees of it. What the player did not switch on is no step.
const STEPS = { 1: ['aa', 'soft', 'mirror', .74, 'fog', 'caus', .64, 0], 2: ['aa', 'soft', 'mirror', .74, 'fog', 'caus', 1, .64, 0] }; let ladder = null; // a word: this extra rests; below 1: the size of the 3D picture; 0 and 1: the level of the effects
function rungs() { if (ladder) return ladder; const f = save.fx ? Q.fx : 0; let l = f, k = .86, r = []; const L = [[l, f ? k : 1, r]]; for (const s of STEPS[f] || []) { if (typeof s === 'string') { if (!save.gfx[s]) continue; r = [...r, s]; } else if (s === 0 || s === 1) l = s; else { if (res()) continue; k = s; } L.push([l, l ? k : 1, r]); } return ladder = L; }
const rung = () => Math.min(save.rung || 0, rungs().length - 1), resting = k => rungs()[rung()][2].includes(k);
const fxNow = () => { const [l, k] = rungs()[rung()]; if (res()) return [l, res()]; return [l, canvas.width * canvas.height > 1.7e6 ? k : Math.min(1, k + .14)]; }, FXN = ['off', 'some', 'all'], fxLog = { on: 0, all: 0, drop: '' };
function resize() { ladder = null;
  W = innerWidth; H = innerHeight; cam.aspect = W / H; fit = W < H ? 1 : .74; cam.updateProjectionMatrix();
  R.setPixelRatio(Math.min(devicePixelRatio || 1, Q.pr) * gov.scale * (res() && !fxNow()[0] ? res() : 1)); R.setSize(W, H, false); post.size(canvas.width, canvas.height, ...fxNow(), !!save.gfx.aa);
  shadowBox(); originKey = '';
}
addEventListener('resize', () => Q && resize());
// Extra graphics: every one costs speed, so all of them are off until the player switches them on. [key, name, what it does, needs the light effects]
const rich = () => level === 'ultra' && !!save.gfx.fine; // the richest picture: more plants, stones and house details
const GFX = [['fog', 'Volumetric fog', 'Mist with depth and sun rays between houses and palms', 1], ['soft', 'Soft shadows', 'Shadows get softer the further they fall', 0], ['caus', 'Water caustics', 'Nets of sunlight on the sea floor and finer waves', 2], ['fine', 'Surface detail', 'Stones, grit, grained leather and rubber, metallic paint', 2], ['mirror', 'Mirror reflections', 'Cars, houses and clouds reflected in the sea and on wet ground', 2], ['sky', 'Cinematic sky', 'Glowing sunrise and sunset, finer clouds, more stars', 2], ['film', 'Cinematic colours', 'Brightness adapts like your eyes, film look', 1], ['aa', 'Smoother edges', 'Less stair steps on roofs, wires and cars', 1]];
const PRESET = { off: [], low: ['caus', 'sky'], medium: ['caus', 'sky', 'film', 'aa'], high: ['caus', 'sky', 'film', 'aa', 'mirror', 'fog'], ultra: GFX.map(q => q[0]) }; // one tap for all of them
const shadowMap = () => save.gfx.sh ? [0, 1024, 2048, 4096][save.gfx.sh] : Q.sh, res = () => [0, .64, .82, 1][save.gfx.res || 0]; // 0 = automatic
const picked = (id, v, set) => document.querySelectorAll(`#${id} button`).forEach(b => { b.classList.toggle('on', b.dataset.v === String(v)); b.setAttribute('aria-pressed', b.dataset.v === String(v)); b.onclick = () => { set(b.dataset.v); gov.reset(); applyLevel(level); persist(); settings(); }; });
const gx = k => { const g = GFX.find(q => q[0] === k); return !!save.gfx[k] && !resting(k) && (g && g[3] === 1 ? post.on > 0 : level !== 'low'); };
const mirror = new Mirror(R); let mirX = 0, mirZ = 0;
function reflect(scene, inShop) { // the sea when it is near, otherwise the wet ground around the car
  U.uCaus.value = gx('caus') ? 1 : 0; U.uFine.value = gx('fine') ? 1 : 0; U.uRich.value = gx('sky') ? 1 : 0; if (!gx('mirror') || vista.on) { if (mirror.t) mirror.off(); return false; } const d = inland(car.x, car.z), sea = d < 85 && !(weather.wet > .3 && d > 25), wet = Math.min(1, weather.wet * 2);
  if (inShop || !sea && wet < .05) { mirror.rest(); return false; } const k = level === 'ultra' ? .42 : .32, T = world.types; mirror.update(scene, cam, { y: sea ? -.02 : height(car.x, car.z), w: canvas.width * k, h: canvas.height * k, strength: sea ? 1 : wet, fresh: mirX !== world.ox || mirZ !== world.oz, hide: [ground, blob, ring, dust.mesh, tracks.mesh, weather.mesh, drips.o, T.grass, world.grassFar, T.pebble, T.pool] }); mirX = world.ox; mirZ = world.oz; return true;
}
function gfxRows() { // the switches in Settings, and what holds them back at the moment
  const L = $('gfxL'); if (!L.children.length) for (const [k, n, t] of GFX) { const b = document.createElement('button'), s = document.createElement('span'), m = document.createElement('small'); b.className = 'sw'; b.id = 'g_' + k; b.setAttribute('role', 'switch'); s.textContent = n; m.textContent = t; s.append(m); b.append(s, document.createElement('i')); b.onclick = () => { save.gfx[k] = !save.gfx[k]; gov.reset(); resize(); persist(); settings(); }; L.append(b); }
  { const now = GFX.filter(q => save.gfx[q[0]]).map(q => q[0]).sort().join(); picked('gfxP', Object.keys(PRESET).find(p => [...PRESET[p]].sort().join() === now) || '', v => { for (const [k] of GFX) save.gfx[k] = PRESET[v].includes(k); }); picked('gfxS', save.gfx.sh || 0, v => { save.gfx.sh = +v; }); picked('gfxR', save.gfx.res || 0, v => { save.gfx.res = +v; }); picked('gfxA', save.gfx.noao ? 0 : 1, v => { save.gfx.noao = v === '0'; }); }
  for (const [k] of GFX) $('g_' + k).setAttribute('aria-checked', !!save.gfx[k]); const on = GFX.filter(q => save.gfx[q[0]]), rest = on.filter(q => !gx(q[0])), tired = level !== 'low' && Q.fx > 0 && save.fx && rung() > 0; $('gfxM').textContent = rest.length && tired ? `Resting right now to keep the game smooth: ${rest.map(q => q[1]).join(', ')}. ${res() ? 'Picture sharpness on Auto or a lower value' : 'Switching off another one'} makes room for ${rest.length > 1 ? 'them' : 'it'}.` : !rest.length ? on.length ? driveFps < 50 && res() ? `The last drive ran at ${Math.round(driveFps)} FPS. Picture sharpness on Auto makes it smoother.` : 'If the game gets slow, switch one off again.' : '' : level === 'low' ? 'All of these need Medium graphics or better.' : `${rest.map(q => q[1]).join(' and ')} ${rest.length > 1 ? 'need' : 'needs'} High or Ultra graphics with "Light effects and reflections" on.`;
}
const FOGL = new THREE.Color(), FOGD = new THREE.Color(), FOGO = { thick: 0, high: 8, patchy: .7, far: 120, sun, light: FOGL, dark: FOGD };
function mist() { // how thick: a breath of haze by day, morning and evening mist near the ground, real banks in foggy weather
  const w = weather, n = U.uNight.value, lowSun = Math.max(0, Math.min(1, (.46 - sunDir.y) / .26)), up = Math.max(0, Math.min(1, (cam.position.y - car.y - 12) / 26)); FOGO.thick = (.0022 + .0075 * lowSun * (1 - n) + .0055 * n + .036 * w.fog + .007 * w.rain + .016 * w.sand) * (1 - .55 * up); FOGO.high = 7 + 9 * w.fog + 16 * w.sand + 6 * w.rain; FOGO.thick *= 1 - .8 * lofty.t; FOGO.patchy = .85 - .12 * w.fog; FOGO.far = 130;
  FOGL.copy(U.uSunC.value).multiplyScalar((.62 + .45 * w.fog) * (1 - .55 * w.cloud) * (1 - .45 * n)); if (w.sand > .1) FOGL.lerp(GREY.setRGB(FOGL.r, FOGL.r * .7, FOGL.r * .42), w.sand); FOGD.copy(U.uSkyH.value).multiplyScalar(.50 + .16 * w.cloud).lerp(U.uSkyT.value, .18); return FOGO;
}

/* ---------- light through the day ---------- */
const C3 = s => new THREE.Color(s);
const SKY = [ // t, sun, intensity, sky, ground, hemi, elevation, azimuth, night
  [0, '#ffdcaa', 3.7, '#c6cede', '#a8784a', .74, .40, 2.5, 0],
  [.30, '#fff1d8', 4.0, '#c2d2e8', '#b0845a', .84, .56, 2.15, 0],
  [.52, '#ffd29a', 3.8, '#c4c4d8', '#a0704c', .72, .38, 3.6, 0],
  [.63, '#ffa873', 3.3, '#a9a4d6', '#7d5a58', .80, .25, 3.8, .3],
  [.70, '#e07a8c', .7, '#7f7cc4', '#54486a', .95, .2, 3.85, .8],
  [.74, '#8fb0ff', .5, '#5a74b8', '#2c3050', .85, .7, 1.1, 1],
  [.90, '#a5bfff', 1.3, '#5a78c4', '#30365a', .85, .62, 1.3, 1],
  [.945, '#d898b0', .4, '#9a92cc', '#6a5868', .95, .36, 2.6, .7],
  [1, '#ffdcaa', 3.7, '#c6cede', '#a8784a', .74, .40, 2.5, 0],
].map(k => [k[0], C3(k[1]), k[2], C3(k[3]), C3(k[4]), ...k.slice(5)]);
const FIX = { day: .12, sunset: .60, night: .86 };
let clock = .08; const sunDir = new THREE.Vector3(), lightC = new THREE.Color();
const GREY = new THREE.Color(), BLUE = new THREE.Color('#2f7fd6');
let pals = null, shineEnv = 1, heaven = null; // heaven: the sky of the friend who opened the room
function sky(dt) {
  if (heaven) { heaven.clock = (heaven.clock + (heaven.run ? dt / 260 : 0)) % 1; clock = (clock + wrap((heaven.clock - clock) * 6.2832) / 6.2832 * Math.min(1, dt * 1.5) + 1) % 1; } else if (save.time === 'cycle') clock = (clock + dt / 260) % 1; else { let d = FIX[save.time] - clock; clock += d * Math.min(1, dt * 2.5); }
  let i = 0; while (SKY[i + 1][0] < clock) i++; const a = SKY[i], b = SKY[i + 1], k = (clock - a[0]) / (b[0] - a[0]), L = j => a[j] + (b[j] - a[j]) * k;
  sun.color.lerpColors(a[1], b[1], k); sun.intensity = L(2); hemi.color.lerpColors(a[3], b[3], k); hemi.groundColor.lerpColors(a[4], b[4], k).multiplyScalar(1.65 - .65 * L(8)); /* sunlit sand lights the shaded sides from below */ hemi.intensity = L(5);
  { const c = weather.cloud, f = weather.flash * (1 - .4 * c); const thick = Math.max(0, c - .8) * 5, dull = Math.max(weather.rain, weather.fog, weather.storm, weather.snow); /* broken cloud lets the sun through, a closed cover much less */ sun.intensity *= 1 - .34 * c - .22 * thick - .24 * c * dull; sun.shadow.intensity = .92 * (1 - .22 * c - .22 * thick - .30 * dull); hemi.intensity *= 1 + .16 * c - .25 * weather.storm; hemi.color.lerp(GREY.copy(hemi.color).multiplyScalar(.2).addScalar(.62 * (1 - .7 * L(8))), .30 * c + .45 * c * dull); hemi.intensity += f * 2.2; dome.material.uniforms.uFl.value = f; }
  const el = L(6), az = L(7); sunDir.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)); U.uNight.value = L(8); U.uSun.value.copy(sunDir);
  U.uSunC.value.copy(sun.color).multiplyScalar(Math.min(1.5, sun.intensity * .5));
  { const w = weather, s = w.snow || 0; U.uBnc.value.copy(U.uSunC.value).multiply(GREY.setRGB(.80 + .12 * s, .56 + .36 * s, .32 + .64 * s)).multiplyScalar(.17 * Math.max(0, sunDir.y) ** .6 * (1 - U.uNight.value) * (1 - .8 * w.cloud) * (1 - .4 * w.wet)); } // warm light that comes back up from the sunlit sand
  lightC.copy(sun.color).multiplyScalar(sun.intensity * .21).add(new THREE.Color().copy(hemi.color).multiplyScalar(hemi.intensity * .32)); { const q = dome.material.uniforms, n = U.uNight.value, l = (1 - .86 * n) * Math.min(1, .45 + sun.intensity * .16); q.uTop.value.copy(hemi.color).lerp(BLUE, .8 - .3 * n).multiplyScalar(l * 1.05); q.uHor.value.copy(hemi.color).lerp(sun.color, .62).multiplyScalar(l * .92); q.uSunC.value.copy(sun.color).multiplyScalar(1 - .75 * n); q.uDir.value.copy(sunDir); { const c = weather.cloud, g = (q.uHor.value.r + q.uHor.value.g + q.uHor.value.b) / 3; GREY.setRGB(g * .72, g * .82, g * .95); q.uHor.value.lerp(GREY, .9 * c).multiplyScalar(1 - .22 * weather.storm); GREY.multiplyScalar(.80); q.uTop.value.lerp(GREY, c * (.12 + .73 * Math.min(1, Math.max(0, c - .8) * 2.5 + Math.max(weather.rain, weather.fog, weather.storm, weather.snow)))); } scene.fog.color.copy(q.uHor.value); U.uSkyC.value.copy(q.uHor.value).lerp(q.uTop.value, .45); { const s = weather.sand, l = Math.max(q.uHor.value.r, .02); GREY.setRGB(l * .92, l * .66, l * .38); q.uHor.value.lerp(GREY, .92 * s); q.uTop.value.lerp(GREY, .85 * s); scene.fog.color.lerp(GREY, .92 * s); sun.intensity *= 1 - .45 * s; } U.uSkyT.value.copy(q.uTop.value); U.uSkyH.value.copy(q.uHor.value); shineEnv = Math.min(1, .30 + .22 * (hemi.intensity * .6 + sun.intensity * .75)); }
  dust.mat.uniforms.uLight.value.copy(lightC); dust.mat.uniforms.uSunV.value.copy(sunDir).transformDirection(cam.matrixWorldInverse);
}

/* ---------- car ---------- */
const harbour = new Harbour({ sound: n => testing || (n === 'horn' ? A.shipHorn(1) : n === 'ramp' ? shutter(1.7) : n === 'beep' ? A.beep() : A.shipEngine(6)), spray: (x, y, z, vx, vy, vz) => dust.emit(x, y, z, vx, vy, vz, 1.2, 5.5, 1.5, .42, 1.25) });
const inland = (x, z) => harbour.near && harbour.deckAt(x, z) ? 40 : coastD(x, z); // on board of a ship it is dry
const deck = { x: 0, z: 0, r: null };
const terrain = { // what the wheels and the body touch
  ground(x, z, y, o) {
    const h = height(x, z), f = harbour.near ? harbour.deckAt(x, z) : null; if (f && f.y >= h && f.y - y < .75) { o.y = f.y; o.nx = 0; o.nz = f.n; o.ny = f.c; o.s = 'road'; return o; } const r = world.rampAt(x, z); if (r && r.y >= h && r.y - y < .75) { const l = Math.hypot(RAMP.L, RAMP.H); o.y = r.y; o.nx = -r.r.cx * RAMP.H / l; o.nz = -r.r.cz * RAMP.H / l; o.ny = RAMP.L / l; o.s = 'deck'; return o; }
    const e = .35, nx = h - height(x + e, z), nz = h - height(x, z + e), l = Math.hypot(nx, e, nz), d = inland(x, z); o.y = h; o.nx = nx / l; o.ny = e / l; o.nz = nz / l; o.s = onQuay(x, z) ? weather.wet > .45 ? 'wroad' : 'road' : d < .3 ? 'water' : d < 4 ? 'wet' : d > 30 && d < 480 && weather.white < .5 && paved(x, z) ? weather.wet > .45 ? 'wroad' : 'road' : weather.white > .5 ? 'snow' : d > 60 && d < 90 && gravel(x, z) ? 'gravel' : weather.wet > .45 ? d > 9 && muddy(x, z) ? 'mud' : 'damp' : 'sand'; return o;
  },
  wall(x, z, y) { // inside a ramp's footprint but well under its deck: push out through the nearest side
    const q = world.rampAt(x, z); if (!q || q.y - y < .75 || q.y < height(x, z)) return null; const r = q.r, u = (x - r.x) * r.cx + (z - r.z) * r.cz, v = -(x - r.x) * r.cz + (z - r.z) * r.cx, side = RAMP.W / 2 - Math.abs(v), back = RAMP.L - u; if (back < side) return { x: r.cx, z: r.cz, d: back, r }; const s = Math.sign(v) || 1; return { x: -r.cz * s, z: r.cx * s, d: side, r };
  },
  lean(w, v, vn, dt) { // a truck does not stop at a wooden ramp: it breaks when it is hit hard or when the truck keeps pushing
    const r = w.r; if (v.s.m < 8 || Math.abs(v.thr) < .2 && vn < 2.5) return; if (clockT - (r.at || 0) > .4) r.push = 0; r.at = clockT; r.push += dt; if (vn > 3 || r.push > .5) this.smash({ brk: r.brk, x: r.x + r.cx * 4, z: r.z + r.cz * 4 }, v, Math.max(4, vn));
  },
  cols: () => { const a = pals ? pals.cols : [], b = planes.cols, c = hall.cols, d = yard.cols, e = harbour.cols; return a.length || b.length || c.length || d.length || e.length ? world.cols.concat(a, b, c, d, e) : world.cols; }, height, open: (x, z) => inland(x, z) > 2,
  nudge(c, n, f, vn) { world.nudge(c, n, f); if (mode === 'drive' && !testing && vn > .6) A.rustle(Math.min(.3, vn * .05)); },
  smash(c, v, vn) { world.log = []; const hit = { x: v.x, z: v.z, vx: v.vx, vz: v.vz, m: v.m, vn }, t = world.break(c, hit, debris), hard = Math.min(1.5, .35 + vn * .055); if (t) rep.note({ k: 'smash', c: { brk: c.brk }, v: hit, ids: world.log, S: t === 'collapse' ? .5 : 0 }); pals.broke(world.log); world.log = null; if (!t) return; const big = t === 'collapse'; if (mode === 'drive') { t === 'rock' ? A.stone(.8 * Math.min(1, hard)) : t === 'metal' || t === 'lamp' ? A.crash(.5 * Math.min(1, hard)) : t === 'cactus' || t === 'palm' ? A.crack(Math.min(1, hard)) : A.wood(big ? 1 : .5 * hard); shake = Math.max(shake, big ? .8 : .3 * hard); } for (let i = 0; i < (big ? 26 : 7); i++) dust.emit(c.x + (Math.random() - .5) * (big ? 6 : 2), v.y + .5 + Math.random() * (big ? 2 : 1), c.z + (Math.random() - .5) * (big ? 6 : 2), (Math.random() - .5) * 6 + v.vx * .2, 1.5, (Math.random() - .5) * 6 + v.vz * .2, 1, big ? 5.5 : 3.4, big ? 2 : 1.2, .4); if (big && mode === 'drive' && !testing) toast('Demolished!', 1300); },
};
world.fell = (x, z) => { if (Math.hypot(x - car.x, z - car.z) > 90) return; const y = height(x, z); if (mode === 'drive' && !testing) { A.wood(.8); A.thud(.5); shake = Math.max(shake, .35); } for (let i = 0; i < 16; i++) dust.emit(x + (Math.random() - .5) * 5, y + .3, z + (Math.random() - .5) * 5, (Math.random() - .5) * 6, 1.5, (Math.random() - .5) * 6, 1, 4, 1.6, .4); }; // a wind pump hits the ground
const car = new Vehicle(terrain); car.spec = CARS[0]; car.onHit = h => hits.push(h); const hits = [];
const nitro = new Nitro(car);
car.onLand = (t, vy) => { land(-Math.min(0, vy), t); }; car.onFault = () => __log('physics reset'); car.onShift = () => { if (mode === 'drive' && !testing) hap.buzz(16); }; let models = {}, model;
car.setup(CARS[0], buildCar.dims()); car.x = 0; car.z = shore(0) + 13; car.y = height(0, car.z); car.a = -.25;
const scrap = m => { m.root.traverse(o => { if (o.geometry) o.geometry.dispose(); }); for (const q of [...m.mats, m.lampMat, ...(m.farMat ? [m.farMat] : []), m.tailMat, m.blinkL, m.blinkR, m.backMat, m.dead]) q.dispose(); };
let imp = { on: false };
function setCar(id, bounce = true) {
  if (model) scene.remove(model.root); { const L = shown(id), old = models[id]; if (old && old.look !== lookKey(id, L)) { delete models[id]; scene.remove(old.root); scrap(old); } model = models[id] || (models[id] = slim(buildCar(id, env, L))); }  $('whlA').innerHTML = wheelArt(id); scene.add(model.root); car.setup(shod(loaded(tuned(CARS.find(c => c.id === id), shown(id).t), shown(id).g), shown(id).y), model.geo); const D = dmgOf(id); if (model.shown !== D) { model.rebuild(D.hits); model.shown = D; } dress(model, D); car.mech = D.mech; car.aids = save.aids; if (bounce) { car.y += .16; } blob.scale.set((model.geo.x1 - model.geo.x0) * 1.35, 1, 1);
  const ok = known(id) || imp.on; model.mats.forEach(m => m.color.setScalar(ok ? 1 : .07));
}
const input = { on: false, x: 0, y: 0 }, hap = new Haptics(); hap.on = save.hap !== false;
// the handbrake, above the brake pedal in every car, for two hands only (one finger pulls it by itself in tight turns)
const handB = document.createElement('button'); handB.id = 'kHb'; handB.hidden = true; handB.setAttribute('aria-label', 'Handbrake'); handB.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6.500"/><path d="M4.500 6a10 10 0 0 0 0 12M19.500 6a10 10 0 0 1 0 12M10.300 15.500v-7h2.200a2 2 0 0 1 0 4.100h-2.200"/></svg>';
/* hold it while driving: the rear wheels lock. A short tap while standing leaves it on, until the next tap or the gas */ { let was = false, at = 0; const pull = on => { if (!!pads.lever === on) return; pads.lever = on ? 1 : 0; if (on) { A.initAudio(); A.click(); hap.buzz(12); } }; handB.addEventListener('pointerdown', e => { e.stopPropagation(); handB.setPointerCapture(e.pointerId); was = !!pads.lever; handB.held = true; at = performance.now(); pull(true); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) handB.addEventListener(t, () => { if (!handB.held) return; handB.held = false; if (was || performance.now() - at > 350 || car.v.length() > 1.2) pull(false); }); }
const pads = new Pads($('ped'), $('whl'), () => { A.initAudio(); if ($('hint').classList.contains('on')) { $('hint').classList.remove('on'); save.seen.hint = 1; persist(); } }, 74, on => honk(on)); const grips = () => { const d = document.body.dataset; d.hands = save.hands; d.side = save.side ? 'l' : 'r'; d.swap = save.swap ? 1 : 0; d.wheel = save.wheel ? 1 : 0; pads.flip = !!save.swap; (save.hands === 2 ? $('ped').querySelector('.gs') : $('hud')).append($('kCru')); $('ped').querySelector('.bk').append(handB); if (save.hands === 2 && save.wheel) $('whl').append(GG); else $('wl').before(GG); }, GG = $('fu').parentNode; grips();
const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), tgt = new THREE.Vector3();
function aim() { // finger -> point on the ground plane under the car
  v2.set(input.x / W * 2 - 1, -(input.y / H) * 2 + 1); ray.setFromCamera(v2, cam); const o = ray.ray.origin, d = ray.ray.direction; const t = (car.y + .4 - o.y) / Math.min(-.02, d.y); tgt.set(o.x + d.x * t, car.y + .4, o.z + d.z * t);
  return [tgt.x + world.ox - car.x, tgt.z + world.oz - car.z];
}
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
let tx = 0, tz = 0;
const honk = on => { const go = on && mode === 'drive' && !wreck && !document.hidden; A.honk(go ? HORN[car.spec.id] : null); if (go) { hap.buzz(8); life.honk(car.x, car.z); } };
for (const [b, k] of [['kLamp', 'lights'], ['kHaz', 'hazard'], ['kAux', 'aux']]) $(b).onclick = () => { if (mode === 'drive' && !wreck) work(k); }; $('kCrane').onclick = () => { if (mode === 'drive' && !wreck && model.crane) crane.press(model, car); }; $('kLeg').onclick = () => { if (mode === 'drive' && !wreck && model.legs && !crane.busy) legs.press(car); };
{ const b = $('kHorn'), off = () => honk(false); b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); A.initAudio(); honk(true); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, off); }
// cruise control: a button above the gas pedal, or at the edge of the screen when one finger drives
const cruise = new Cruise(car, why => { if (why !== 'brake') toast(why === 'slow' ? 'Too steep, cruise control off' : 'Cruise control off', 1400); A.click(); }), hasCruise = () => CRUISE.includes(car.spec.id);
{ const b = $('kCru'); b.addEventListener('pointerdown', e => e.stopPropagation()); /* it sits on the pedals */ b.onclick = () => { if (mode !== 'drive' || wreck || tow.busy || rep.on) return; A.initAudio(); A.click(); hap.buzz(12); if (cruise.on) { cruise.stop(); toast('Cruise control off', 1200); } else toast(cruise.start() ? `Cruise control: ${Math.round(kmh())} km/h` : car.off ? 'The engine is off' : 'Cruise control works from 20 km/h', 1600); cruiseKey(); }; }
const ign = new Ignition(car), ignUI = new IgnitionButtons($('hud'), turnKey); let keyA = .62, ignT = 0;
function turnKey(which = ign.kind === 'button' ? 'button' : 'key') { // engine on and off, in every car
  if (mode !== 'drive' || testing || wreck || tow.busy || rep.on) return; A.initAudio(); hap.buzz(ign.on ? 12 : 26); const e = ev(), r = ign.press(which, e, !dry()); if (r === 'off') cruise.stop();
  toast({ on: e ? 'Ready to drive' : 'Engine on', off: e ? 'Car switched off, no power used' : 'Engine off, no fuel used', empty: e ? 'Battery empty. Tap R for the tow truck' : 'No fuel. Tap R for the tow truck', power: 'Now press start', dark: 'Key turned off', locked: 'Turn the key first' }[r], r === 'empty' ? 2400 : 1500); if (r === 'locked' || r === 'power') ignUI.call(ign); ignKey();
}
// air brakes of the big trucks. save.air and save.airAt: how much air is left in each, and when that was
const air = new AirBrake(car); let airT = 0;
function airUp() { // a truck comes out of the garage: parked, and what has leaked away since then is gone
  const id = car.spec.id; if (!isTruck(id) || mode !== 'drive' || testing) { air.off(); return; } const b = save.air[id], t = save.airAt[id]; air.start(b === undefined || !t ? 2.2 : rest(b, (Date.now() - t) / 1000)); airT = 0;
}
function airRun(dt, go) {
  if (!air.has) return; if (mode !== 'drive' || wreck || testing) { air.off(); return; } if (tow.busy) { car.park = 0; return; }
  const s = air.run(dt, { on: ign.on && !dry(), rpm: car.rpm, foot: two() ? pads.brake : go ? car.brake : 0, want: two() ? pads.gas > .05 || pads.brake > .1 : go }); save.air[car.spec.id] = Math.round(air.bar * 100) / 100; save.airAt[car.spec.id] = Date.now();
  airT = Math.max(0, airT - dt); if (s && !airT) { airT = 3; toast(`Filling the air brakes: ${air.bar.toFixed(1)} of ${GO} bar`, 1700); }
}
function ignKey() { ignUI.show(ign, mode === 'drive' && !testing && !wreck && !rep.on); }
function keyHint(dt, go) { // gas with the engine off: say what is missing
  ignT = Math.max(0, ignT - dt); if (ign.on || ignT || mode !== 'drive' || wreck || dry() || !(two() ? pads.gas > .3 : go && car.v.length() < 3)) return; ignT = 3.5; const key = ign.kind === 'key' || ign.kind === 'both' && !ign.power; toast(`The ${ev() ? 'car is switched' : 'engine is'} off. ${key ? 'Turn the key' : 'Press start'}`, 1800); ignUI.call(ign);
}
let cruShown = ''; function cruiseKey() { if (handB.classList.contains('on') !== !!pads.lever) handB.classList.toggle('on', !!pads.lever); const hb = two() && mode === 'drive' && !wreck && !rep.on; if (handB.hidden === hb) handB.hidden = !hb; const show = hasCruise() && mode === 'drive' && !wreck && !rep.on, t = show + (cruise.on ? 'on' + Math.round(cruise.v * 5.04) : ''); if (t === cruShown) return; cruShown = t; const b = $('kCru'); b.hidden = !show; b.dataset.v = cruise.on ? 1 : 0; b.lastElementChild.textContent = cruise.on ? Math.round(cruise.v * 5.04) : ''; }
const two = () => save.hands === 2, pressing = () => two() ? pads.gas > .1 : input.on; // one hand or two hands, chosen in Settings
function control() { // where the finger (or the demo driver) wants to go
  const go = (input.on && mode === 'drive' && !two() || demo) && !wreck; if (!go) return false;
  if (demo) { const q = clockT * .55; tx = Math.cos(Math.sin(q) * 1.1) * 25; tz = (Math.sin(Math.sin(q) * 1.1) - (inland(car.x, car.z) - 34) * .03) * 25; } else if (low()) { // the camera turns with the car, so the finger sets how hard to turn; the bottom edge brakes and, once stopped, reverses
    const q = Math.max(-1, Math.min(1, (input.x / W - .5) * 2.3)), e = Math.sign(q) * Math.abs(q) ** 1.4 * 1.5, down = input.y > H * (car.rev && car.kept ? .62 : .86), back = down && (car.rev || car.v.length() < .9), a = back ? car.a + Math.PI + (headB > .5 || rearV > .5 ? e : -e) * .7 : car.a + e, l = down && !back ? 1 : 32; tx = Math.cos(a) * l; tz = Math.sin(a) * l;
  } else if (!touch.turning) [tx, tz] = aim(); return true;
}
function gale() { // the wind that pushes the car: from the same side as the rain and the sand that fly past, in gusts
  const k = mode === 'drive' && !testing ? Math.max(0, weather.wind - .4) / .6 : 0, g = 15 * k * (.62 + .30 * Math.sin(clockT * .7) * Math.sin(clockT * .23 + 1) + .18 * Math.sin(clockT * 1.9)); car.gale.x = .965 * g; car.gale.z = .262 * g;
}
function warm() { // the coolant decides, with nitro or without
  if (mode !== 'drive' || testing || demo || wreck || rep.on || tow.busy || car.mech.blown || ev()) { warmSaid = false; return; } if (car.temp >= HOT) { blow(); return; }
  if (car.temp > 1.04 && !warmSaid && !nitro.strain) { warmSaid = true; toast('Engine too hot! Go easy on the gas, or cool it in shallow water', 3000); } else if (car.temp < .95) warmSaid = false;
}
function physics(dt, go) {
  gale(); ign.run(dt); keyHint(dt, go); airRun(dt, go); if (cruise.on) { if (mode !== 'drive' || wreck || tow.busy || !hasCruise()) cruise.stop(); else cruise.run(dt, two() ? pads.brake > .1 || pads.lever : go && (Math.hypot(tx, tz) < 2.2 || Math.abs(wrap(Math.atan2(tz, tx) - car.a)) > 1.9)); }
  if (pads.lever && !handB.held && (pads.gas > .1 || pads.brake > .1 && car.rev || mode !== 'drive' || wreck)) pads.lever = 0; const d = inland(car.x, car.z); if (two() && mode === 'drive' && !demo && !wreck) car.manual(dt, { gas: pads.gas, brake: pads.brake, steer: pads.steer, lever: pads.lever && !handB.hidden ? 1 : 0 }); else car.pilot(dt, tx, tz, go); if (mode === 'menu') { car.brake = 1; car.thr = 0; } if (crane.busy || !legs.up && legs.t < 1) { car.thr = 0; car.brake = 1; car.hb = 1; } nitroRun(dt); warm(); const lx = car.p.x, lz = car.p.z; car.step(dt, wreck > 0 || dry());
  if (mode === 'drive' && !testing && !wreck) { if (pipe()) { const a = d < 0 ? brim() : 9; flood.t = a <= 0 ? (flood.t || 0) + dt : 0; if (flood.t > .1) flood(); else if (a < .4 && !flood.w) { flood.w = 1; toast('Water almost at the top of the snorkel! Turn back.', 2200); } else if (a > .8) flood.w = 0; } else { const L = wade(); if (d < L) flood(); else if (d < L + 4.5 && !flood.w) { flood.w = 1; toast('Too deep! Turn back.', 1800); } else if (d > 0) flood.w = 0; } }
  if (d > 1) physics.sea = 0; else if (d < 0 && !physics.sea && mode === 'drive' && !testing && !wreck && car.temp > .8) { physics.sea = 1; toast('The sea cools the engine', 1800); }
  if (flood.on) { car.vx *= Math.exp(-dt * 1.5); car.vz *= Math.exp(-dt * 1.5); }
  { const L = pipe() ? -58 : wade() - 4; if (d < L) car.vz += (L - d) * 5 * dt; car.dip = d < 0 ? Math.min(1.4, -d * .07) : 0; if (d < -9 && !flood.on) { const k = Math.exp(-dt * .5 * (car.dip - .6)); car.vx *= k; car.vz *= k; } } // deep water holds the car back; // the sea gently hands the car back
  if (mode === 'drive' && !testing && !wreck) { const m = Math.min(1, Math.hypot(car.p.x - lx, car.p.z - lz)) || 0; /* never a broken number */ odo(m); if (m > .02) save.pro.sec += dt; use(m, dt); clocks(dt); }
}
function crates() { const m = car.s.m; world.smash(car, 1.25 + (car.spec.len - 2) * .35, (c, v) => { rep.note({ k: 'crate', ids: [c.id], S: 0 }); pals.broke([c.id]); A.wood(.2); shake = Math.max(shake, Math.min(.3, v * .012)); const k = m / (m + .06); car.vx *= k; car.vz *= k; debris.burst('wood', 4, c.x, c.y + .5, c.z, car.vx * .6, car.vz * .6, 6, .8, [.5, .34, .18]); for (let i = 0; i < 4; i++) dust.emit(c.x, c.y + .5, c.z, (Math.random() - .5) * 5, 2, (Math.random() - .5) * 5, .6, 2.4, .9, .3); }); }
const kmh = () => car.jack > 0 ? Math.abs(car.wheels[car.wheels.length - 1].u) * 5.04 : Math.hypot(car.vx, car.vz) * 3.6 * 1.4;
let airX = 0, airZ = 0;
function land(v, t) {
  const m = Math.hypot(car.x - airX, car.z - airZ); if (v < 3) return; A.thud(v * .04); if (mode === 'drive') hap.buzz(14 + v * 5); shake = Math.max(shake, Math.min(1, v * .04)); puff(18, 1.4); if (wreck || mode !== 'drive' || testing) return;
  const loss = landing(dmgOf(car.spec.id), v) * car.spec.armor; if (loss > .3) lose(loss); if (t > .75 && m > 9 && !wreck) toast(`Big air: ${m.toFixed(0)} m`, 1400);
}
function puff(n, k) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28; dust.emit(car.x + Math.cos(a) * 1.4, car.y + .3, car.z + Math.sin(a) * 1.4, Math.cos(a) * 5 * k + car.vx * .3, 1.4, Math.sin(a) * 5 * k + car.vz * .3, 1, 4.5 * k, 1.5, .42); } }

/* ---------- progress ---------- */
let since = 0;
function odo(m) {
  const before = CARS.map(c => unlocked(c.id)); { const k = m * 1.4 / 1000 * KM_SCALE; save.km[car.spec.id] = (save.km[car.spec.id] || 0) + k; counted(save.pro, k); drove(save, car.spec.id, k); }
  CARS.forEach((c, i) => { if (!before[i] && unlocked(c.id)) unlockQ.push(c); });
  if (unlockQ.length && !$('unlock').classList.contains('on')) showUnlock(); if ((since += m) > 40) { since = 0; persist(); }
}
// how fast each car has been on asphalt, and its best time from a standstill to 100 km/h
const run = { t: -1, top: 0, v: 0, said: 0, last: 0 }; let onLong = false;
function clocks(dt) {
  const id = car.spec.id, v = kmh(), hard = car.ground && paved(car.x, car.z); onLong = Math.abs(car.z - HW) < 12; if (run.id !== id) Object.assign(run, { id, t: -1, v: 0, said: 0, last: 0 });
  if (v < 1.5) run.t = 0; else if (run.t >= 0) { run.t = hard && !car.rev && !tow.busy ? run.t + dt : -1; if (run.t > 0 && v >= 100) { run.last = run.t; run.t = -1; const b = save.best[id], n = Math.round(run.last * 100) / 100; if (!b || n < b) save.best[id] = n; if (onLong) toast(`0 to 100 in ${n.toFixed(1)} s`, 1800); persist(); } }
  if (hard && !tow.busy && v > (save.top[id] || 0) + .05) { save.top[id] = Math.round(v * 10) / 10; run.said = 1; } if (run.said && v < save.top[id] - 10) { run.said = 0; if (onLong) toast(`New top speed: ${Math.round(save.top[id])} km/h`, 2200); persist(); }
}
// fuel: tank.use can be set to 0 by the tests. Electric cars use the same store as their battery and take longer to fill
const isEV = id => !!save.own[id] && save.own[id].f === 'electric', ev = () => isEV(car.spec.id);
const tank = { use: 1, at: null, look: 0, fill: 0, low: 0, out: 0 }, dry = () => mode === 'drive' && !testing && !demo && save.fuel[car.spec.id] <= 0;
function use(m, dt) { const id = car.spec.id; if (!tank.use || tow.busy || car.off) return; const was = save.fuel[id]; if (was <= 0) return; save.fuel[id] = Math.max(0, was - (burn(id, m * 1.4 / 1000 * KM_SCALE, Math.abs(car.thr), dt, car.mech.engine) * (car.spec.thirst || 1) || 0)); if (!save.fuel[id]) { toast(isEV(id) ? 'Battery empty' : 'Out of fuel', 2200); persist(); } }
function pumps(dt) { // finds the nearest station and fills the car that stands there
  if (mode !== 'drive' || testing || wreck) { tank.at = null; tank.fill = 0; return; } const id = car.spec.id; if ((tank.look -= dt) < 0) { tank.look = .25; tank.at = nearest(car.x, car.z); } const f = save.fuel[id], still = Math.hypot(car.vx, car.vz) < 1.2, here = tank.at && Math.hypot(tank.at.x - car.x, tank.at.z - car.z) < NEAR;
  if (here && still && f < 1 && !tow.busy) { if (!tank.fill && f < .97) { const n = pay(save, 'fuel', fuelCost(id, car.spec.own), id); toast(`${isEV(id) ? 'Charging' : 'Filling up'}${n ? `, ${n} scrap` : ', free this time'}`, 1800); A.click(); persist(); } if (f < .97 || tank.fill) { tank.fill = 1; save.fuel[id] = Math.min(1, f + dt * (isEV(id) ? .085 : .22)); if (save.fuel[id] >= 1) { tank.fill = 0; tank.low = 0; toast(isEV(id) ? 'Fully charged' : 'Full tank', 1400); A.chime(); persist(); } } } else if (tank.fill) { tank.fill = 0; persist(); }
  if (here && still && !tow.busy && hasNos(id) && !nosFull(id)) { if ((nosT += dt) > 1.2) { nosT = 0; delete save.nos[id]; A.click(); toast('Nitro filled', 1400); persist(); } } else nosT = 0;
  if (f > LOW + .03) tank.low = 0; else if (f > 0 && f < LOW && !tank.low) { tank.low = 1; toast(isEV(id) ? 'Battery is low. Follow the arrow to a charger' : 'Fuel is low. Follow the arrow to a gas station', 2800); }
  if (f > 0) tank.out = 0; else if (still && !tow.busy && !here && !tank.out) { tank.out = 1; told = 1; toast(isEV(id) ? 'Tap R and the tow truck charges your battery' : 'Tap R and the tow truck brings fuel', 3200); }
}
const cell = new Phone({ names: RIDES, mmss, ring: () => A.ring(), click: () => A.click(), yes: () => jobs.yes(), no: () => jobs.no() }); // calls for trips come on it
const jobs = new Jobs({ save, scene, life, car: () => car, model: () => model, kmh: () => kmh(), night: () => U.uNight.value > .5, now: () => time.now(), persist: () => persist(), beep: () => A.beep(), thud: () => A.thud(.35), say: t => toast(t, 2600), tell: (a, b) => cell.note(a, b),
  crane: () => ({ has: !!model.crane, load: crane.st === 'on' ? crane.c : null }), free: () => mode === 'drive' && !testing && !demo && !wreck && !tow.busy && !rep.on && !crane.busy, lost: () => wreck > 0, door(n, v) { const D = dmgOf(car.spec.id); if (model.parts[n] && !D.off.includes(n) && !!model.open[n] !== !!v) { model.open[n] = v; A.thud(.4); } },
  call: o => cell.call(o), quiet: () => cell.shut(),
  done(r) { A.chime(); hap.buzz(40); cell.note(stars5(r.stars) || '★', `${RIDES[r.kind][0]} done${r.late ? ', a little late' : ''}`, `${r.xp} points. You have ${save.scrap.toLocaleString('en-US')}`, `+${r.pay.toLocaleString('en-US')} scrap`, 7); } });
const chests = new Chests({ save, scene, solid: (x, z, r) => !!life.solid(x, z, r), full: () => toast(`You already carry ${CHESTS} time chests`, 2400), got: (n, q) => { A.chime(); hap.buzz(40); toast(`Time chest ${n} of ${CHESTS}. Use it in the garage`, 2800); for (let i = 0; i < 40; i++) dust.emit(q.x, q.y + 1.2, q.z, (Math.random() - .5) * 9, 2 + Math.random() * 6, (Math.random() - .5) * 9, .10, .02, .5 + Math.random() * .7, 1, 3); persist(); } });
function speedUp() { // one time chest finishes everything the workshop is doing to this car
  const id = CARS[idx].id, a = fixLeft(id), b = fitLeft(id); if (!save.chests || !a && !b) return; save.chests--; if (a) save.fix[id] = Date.now() - 1; if (b) save.fit[id].at = Date.now() - 1; fixLeft(id); fitLeft(id); persist(); A.initAudio(); A.chime(); job = null; model.shown = null; model.mats.forEach(m => m.color.setScalar(1)); remount(); dress(model, dmgOf(id), clean); if (tuning) tuner(); garage(true); toast(a ? 'Repaired' : 'Done', 1600);
}
const unlockQ = [];
function showUnlock() {
  const l = unlockQ.splice(0); $('uTop').textContent = 'Unlocked'; $('uName').textContent = l.map(c => c.name).join(' + '); $('uSub').textContent = l[0].id === 'own2' ? `You drove ${DREAM} km in the truck. Import any car you dream of, in the garage.` : l[0].id === 'hauler' ? 'Scorpion and Mercedes ML550 both passed 500 km. You can order the truck now.' : BY[l[0].id] ? `You drove ${BY[l[0].id][1]} km in the ${carName(BY[l[0].id][0])}. You can order it now.` : `You drove ${f0(AT[l[0].id])} km. You can order ${l.length > 1 ? 'them' : 'it'} now.`;
  $('unlock').classList.add('on'); A.chime(); persist(); clearTimeout(showUnlock.t); showUnlock.t = setTimeout(() => $('unlock').classList.remove('on'), 6500);
}
const carName = id => CARS.find(c => c.id === id).name, SHORT = { hxcrane: '8x8 Crane', hxcargo: '8x8 Cargo' }, by = id => [`${SHORT[id]}: ${carName(BY[id][0])}`, save.km[BY[id][0]], BY[id][1]];
function next() { // [label, done, need]
  for (const id in BY) if (BY[id][0] === car.spec.id && !unlocked(id)) return by(id); // the car you sit in unlocks a truck of its own
  for (const id in AT) if (!unlocked(id)) return [CARS.find(c => c.id === id).name, total(), AT[id]];
  if (!unlocked('hauler')) { const id = car.spec.id === 'atlas' && save.km.atlas < NEED_EACH ? 'atlas' : car.spec.id === 'scorpion' && save.km.scorpion < NEED_EACH ? 'scorpion' : save.km.scorpion < NEED_EACH ? 'scorpion' : 'atlas'; return [`Truck: ${CARS.find(c => c.id === id).name}`, save.km[id], NEED_EACH]; }
  for (const id in BY) if (!unlocked(id)) return by(id);
  if (!unlocked('own2')) return ['Dream car: truck', save.km.hauler, DREAM];
  return null;
}
const f0 = n => Math.floor(n).toLocaleString('en-US');
let toastT; function toast(s, ms = 2200) { const t = $('toast'); t.textContent = s; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }

/* ---------- frame ---------- */
let mode = 'menu', demo = false, testing = false, clockT = 0, shake = 0, originKey = '', camK = 0, view = 0; const camP = new THREE.Vector3(), look = new THREE.Vector3(), la = new THREE.Vector2();
const M4 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
const DIST = [.80, 1, 1.24], above = () => DIST[save.dist + 1] * save.zoom; // how far away the view from above is: the setting times the player's own pinch
 let ringN = 0, zoomS = 0, dustAcc = 0, smokeAcc = 0, smokeT = 0, was = false, look0 = false;
function origin(force) {
  const cx = Math.floor(car.x / CH), cz = Math.floor(car.z / CH), k = cx + ',' + cz, near = W < H && !turnV.a && car.v.length() < 27 && above() < 1.1 ? 2 : 3; if (near > ringN && !far()) force = true; if (k === originKey && !force) return;
  const [px, pz] = originKey ? originKey.split(',').map(Number) : [NaN, NaN]; // hysteresis stops refills when weaving over a border
  if (originKey && !force && Math.abs(car.x - (px + .5) * CH) < CH * .62 && Math.abs(car.z - (pz + .5) * CH) < CH * .62) return;
  const dx = world.ox - cx * CH, dz = world.oz - cz * CH; originKey = k; world.wide = far(); world.refill(cx, cz, ringN = world.wide ? world.reach : near); setOrigin(world.ox, world.oz); tracks.rebase(world.ox, world.oz); drips.rebase(world.ox, world.oz); camP.x += dx; camP.z += dz; look.x += dx; look.z += dz;
}
const WAKE = []; let wakeT = 0, sprayT = 0; // newest place first
function pose(dt) {
  const fx = Math.cos(car.a), fz = Math.sin(car.a), s = car.spec;
  if (!car.air) { airX = car.x; airZ = car.z; } model.root.quaternion.copy(car.q); car.ref(Z); model.root.position.set(Z.x - world.ox, Z.y, Z.z - world.oz);
  const sp = Math.hypot(car.vx, car.vz), D = seen(), mech = D.mech; model.gust = mode === 'drive' && car.ground ? Math.min(1, sp / 28) * .45 : 0; model.gustT = clockT; swing(model, dt, mode === 'drive', () => { if (mode === 'menu') A.thud(.35); }); model.body.position.y = car.ground && !wreck ? Math.sin(clockT * (30 + car.rpm * 40)) * (.002 + mech.engine * .008) : 0;
  car.wheels.forEach((w, i) => { const v = model.wheels[i], f = mech.tyre[i]; v.steer.position.y = v.y0 + w.comp - car.s.sag; v.steer.rotation.set(-v.side * mech.susp[i] * .16, -car.steer * w.turn, 0); v.spin.rotation.z = -w.spin; v.spin.scale.set(1, 1 - f * .10, 1 + f * .15); });
  blob.position.set(car.x - world.ox, (world.rampAt(car.x, car.z)?.y > height(car.x, car.z) && car.y > height(car.x, car.z) + .4 ? world.rampAt(car.x, car.z).y : height(car.x, car.z)) + .24, car.z - world.oz); blob.rotation.set(-Math.PI / 2, -car.a, 0); blob.scale.set(s.len * 2.75, R.shadowMap.enabled ? 3.5 : 5, 1); if (!R.shadowMap.enabled) { blob.position.x += .5; blob.position.z -= .35; } blob.visible = car.y - blob.position.y < .6;
  // the wake it leaves on the water, and the wave its body pushes
  { const L = U.uWake.value, g = model.geo, at = inland(car.x, car.z), on = car.ground && sp > .8 && at < .6, k = on ? Math.min(1, .3 + sp * .06) : 0, b = g.x0 * .55; if (WAKE.length && Math.hypot(WAKE[0].x - car.x, WAKE[0].z - car.z) > 25) WAKE.length = 0; for (const w of WAKE) w.t += dt; while (WAKE.length && WAKE.at(-1).t > 4.2) WAKE.pop(); wakeT += dt * (.5 + sp * .10);
    if (on || WAKE.length && WAKE[0].k) { const w = { x: car.x + fx * b, z: car.z + fz * b, t: 0, k }; if (!WAKE.length || wakeT > .42 || !on) { wakeT = 0; WAKE.unshift(w); if (WAKE.length > 10) WAKE.pop(); } else Object.assign(WAKE[0], w); }
    WAKE.forEach((w, i) => L[i].set(w.x - world.ox, w.z - world.oz, w.t, w.k)); U.uWakeN.value = WAKE.length;
    const c = (g.x1 + g.x0) / 2; U.uHull.value.set(fx, fz, (g.x1 - g.x0) / 2, g.hw); U.uHullP.value.set(car.x + fx * c - world.ox, car.z + fz * c - world.oz, on ? Math.min(1, sp / 13) : 0, at < 3 && car.ground ? inNow ? car.y < -.75 ? 3 + Math.min(.98, Math.max(0, ((g.room ? g.room.x1 - .1 : .7) - c) / ((g.x1 - g.x0) / 2))) : 2 : 1 : 0); }
  // dust, spray, tracks
  const rw = model.rear, rx = rw[0], rz = rw[2], d = inland(car.x, car.z), wl = [car.x + fx * rx + fz * rz, car.z + fz * rx - fx * rz], wr = [car.x + fx * rx - fz * rz, car.z + fz * rx + fx * rz];
  const pulling = car.wheels.filter(q => q.drive && q.on), rolling = car.wheels.filter(q => q.on), any = l => l[Math.random() * l.length | 0], work = Math.abs(car.thr) * 24 + car.burn * 90; // sand and smoke fly from the wheels that drive the car, a little also from the others
  if (car.burn > .12 && paved(car.x, car.z) && weather.wet < .5) { smokeT += dt * car.burn * 70 * (Q.dust / 1100 * .6 + .4); const spun = pulling.filter(q => Math.abs(q.u) > 2); while (smokeT > 1) { smokeT--; const q = spun[Math.random() * spun.length | 0]; if (!q) break; const j = () => Math.random() - .5; dust.emit(q.px + j() * .4, q.py + .25, q.pz + j() * .4, car.vx * .3 - fx * 2.6 + j() * 2, .7 + Math.random() * .9, car.vz * .3 - fz * 2.6 + j() * 2, .6, 4.4, 1.7 + Math.random() * 1.3, .32 + .30 * car.burn, 2, .95); } } // rubber smoke
  if (car.ground && sp > 2.5) {
    const wet = d < .5, wetsand = d < 4.5, hard = paved(car.x, car.z); dustAcc += (hard ? Math.min(.9, .02 + car.slip * .8 + car.burn * .9) : 1) * dt * (wetsand ? 12 : 1) * (wet ? 0 : wetsand ? sp / 14 : (12 + sp * 4.6 + car.slip * 90 + Math.abs(car.thr) * 24)) * (Q.dust / 1100 * .6 + .4) * (wet ? 1 : 1 - .88 * Math.max(weather.wet, weather.white));
    while (dustAcc > 1) { dustAcc--; const o = any(pulling.length && Math.random() < work / (work + 5 + sp * 2.2) ? pulling : rolling); if (!o) break; const w = [o.px, o.pz], j = () => Math.random() - .5, kx = j() * .5, kz = j() * .5, back = Math.random() * sp * dt;
      const x = w[0] + kx - car.vx * dt * Math.random(), z = w[1] + kz - car.vz * dt * Math.random();
      if (wetsand) dust.emit(x, car.y + .15, z, car.vx * .3 + j() * 2, 1 + Math.random() * 1.8, car.vz * .3 + j() * 2, .16, .5, .45, .45, 1); // drops from the wet sand
      else dust.emit(x, car.y + .25, z, -car.vx * .10 + fx * -2 + j() * 2.2, .7 + Math.random() * 1.1, -car.vz * .10 + fz * -2 + j() * 2.2, .7, 3.2 + sp * .11 + car.slip * 1.6, 1.5 + Math.random() * 1.7, .34 + Math.min(.42, sp * .011 + car.slip * .22)); }
  }
  if (car.ground && sp > 1.5 && d < 4 && car.wheels.length) { // every wheel that stands in the water throws it up and to the side, the front ones most
    sprayT += dt * Math.min(9, sp * .55) * 26 * (Q.dust / 1100 * .6 + .4); const j = () => Math.random() - .5;
    while (sprayT > 1) { sprayT--; const w = car.wheels[Math.random() * car.wheels.length | 0]; if (!w.on || inland(w.px, w.pz) > .3) continue;
      const o = (w.px - car.x) * -fz + (w.pz - car.z) * fx > 0 ? 1 : -1, F = Math.min(1, sp / 17), out = (1.2 + sp * .24 * (w.front ? 1 : .6)) * (.45 + Math.random() * .8), up = (1.1 + sp * .20) * (.4 + Math.random() * .8), t = Math.random() * dt, x = w.px + j() * .35 - car.vx * t - fz * o * .15, z = w.pz + j() * .35 - car.vz * t + fx * o * .15, vx = car.vx * .52 - fz * o * out + j(), vz = car.vz * .52 + fx * o * out + j();
      if (Math.random() < .58) dust.emit(x, .08, z, vx, up, vz, .22 + .16 * F, .7 + 1.1 * F, .45 + Math.random() * .4 + .15 * F, .95, 1);
      else dust.emit(x, .10, z, vx * .9, up * .8, vz * .9, .3 + .2 * F, 1.0 + 2.2 * F, .55 + Math.random() * .5, .34 + .34 * F, MIST); }
  }
  if (!wreck && mode === 'drive' && !testing) { // leaks: steam from the radiator, oil on the sand
    const j = () => Math.random() - .5, nx = model.geo.x1 * .8; if ((mech.rad > .3 || d < 0 && car.temp > .7) && Math.random() < dt * (mech.rad * 10 + Math.max(0, car.temp - .7) * 60)) dust.emit(car.x + fx * nx + j() * .6, car.y + 1, car.z + fz * nx + j() * .6, car.vx * .5 + j(), 2.4, car.vz * .5 + j(), .4, 2.2, 1.1, .4, 2, 1);
    if (mech.engine > .35 && sp > 1 && Math.random() < dt * mech.engine * 7) drips.add(car.x + fx * .8 + j() * .3, car.z + fz * .8 + j() * .3, .08 + Math.random() * .16, world.ox, world.oz); }
  const hp = testing ? 100 : rep.on ? rep.hp : save.hp[s.id], fixing = mode === 'menu' && fixLeft(s.id) > 0; if (wreck || hp < 55 || fixing) {
    smokeAcc += dt * (wreck ? 26 : hp < 30 ? 22 : 9); const bx = wreck && save.wet[s.id] !== 2 ? 0 : s.len * (s.id === 'scorpion' ? -.55 : .6), j = () => Math.random() - .5;
    while (smokeAcc > 1) { smokeAcc--; if (save.wet[s.id] === 1 && hp <= 0) { dust.emit(car.x + j() * 2, .3, car.z + j() * 2, j(), 1.4, j(), .4, 1.8, .9, .35, 2, 1); continue; } const dark = wreck ? .05 : hp < 30 ? .25 : .9; dust.emit(car.x + fx * bx + j() * .5, car.y + 1.1, car.z + fz * bx + j() * .5, car.vx * .3 + j(), 2.2 + Math.random(), car.vz * .3 + j(), .5, 2.6 + (wreck ? 1.8 : 0), 1.3 + Math.random() * (wreck ? 1.6 : .8), .55, 2, dark); if ((wreck || hp < 15) && Math.random() < .5) dust.emit(car.x + fx * bx + j() * .8, car.y + .9, car.z + fz * bx + j() * .8, j(), 2.5, j(), .5, 1.3, .45, .95, 3); }
  }
  // exhaust: a thin breath at idle, more when the engine works; the diesel truck smokes darker. Clods fly from wheels that spin on loose ground
  if (mode === 'drive' && !testing && !wreck && !dry() && !car.off && !inNow && view < .5 && inland(car.x, car.z) > 0) { const j = () => Math.random() - .5, big = isTruck(s.id), load = Math.max(0, car.thr) * (sp < 12 ? 1 : .35); if (!ev() && sp < 24 && Math.random() < dt * (2.2 + load * (big ? 20 : 9)) * (Q.dust / 1100 * .6 + .4)) { const e = pipeEnd(Math.random() * 9 | 0), up = e.d[1] > .5, v = up ? 2.4 : 1.6; dust.emit(e.x, e.y, e.z, car.vx * .6 + (fx * e.d[0] - fz * e.d[2]) * v + j() * .4, up ? 2.3 : .5, car.vz * .6 + (fz * e.d[0] + fx * e.d[2]) * v + j() * .4, .16, big ? 1.5 : .9, big ? 1.1 : .7, .10 + load * (big ? .22 : .10) + mech.engine * .2, 2, big ? .22 : .75 - mech.engine * .5); }
    for (const w of car.wheels) if (w.drive && w.on && w.dig > .12 && w.surf !== 'snow' && w.surf !== 'water' && Math.random() < dt * 55 * w.dig * (Q.dust / 1100 * .6 + .4)) dust.emit(w.px, w.py + .12, w.pz, car.vx * .4 - fx * Math.sign(w.u) * (4 + Math.random() * 6) + j() * 2, 2.2 + Math.random() * 3.4, car.vz * .4 - fz * Math.sign(w.u) * (4 + Math.random() * 6) + j() * 2, .10, .30, .55 + Math.random() * .3, .85, 0, 0); }
  // tuned petrol engine: flames from the twin pipes when you lift off at speed
  if (s.id === 'mazda' && was && !pressing() && sp > 13 && !wreck) { A.crack(); for (let i = 0; i < 9; i++) for (let q = 0; q < model.vents.length; q++) { const k = i * .11, e = pipeEnd(q); dust.emit(e.x - fx * k, e.y, e.z - fz * k, car.vx * .85 - fx * 3, .3, car.vz * .85 - fz * 3, .45, .85, .16 + i * .03, 1, 3); } } was = pressing();
  { const hard = paved(car.x, car.z), nose = hard && car.burn > .25 && car.s.drive === 'f', [L, R] = car.wheels; if (nose !== tracks.nose) { tracks.last = null; tracks.nose = nose; } // rubber on the road from the axle that spins
    tracks.add(nose ? [L.px, L.pz] : wl, nose ? [R.px, R.pz] : wr, rw[4] * 1.5, car.ground && d > 1 && !world.rampAt(car.x, car.z) && (!hard || car.slip > .4 || car.burn > .25), world.ox, world.oz); }
  const n = U.uNight.value, br = car.brake > .15 && sp > 1 ? 1 : 0;
  for (const m of model.mats) if (m.userData.env) m.envMapIntensity = m.userData.env * shineEnv; U.uCar.value.set(car.x - world.ox, car.y, car.z - world.oz); lamps(dt, n, br, fx, fz);
}
const show = { lights: null, high: false, hazard: false, aux: false }, turnL = { on: 0, t: 0 }; let tick = 0, keyed = -1, auxKey = null; // garage extras: null lights means automatic
function lamps(dt, n, br, fx, fz) {
  const D = seen(), on = !rep.on && show.lights !== null ? show.lights : n > .15, k = on ? Math.max(.75, n) : 0, L = !D.off.includes('lampL'), R = !D.off.includes('lampR'); model.beam(k, on && show.high && !rep.on); model.tailMat.color.setRGB(.35 + k * .5 + br * .6, .03, .03);
  const hz = show.hazard && !rep.on || wreck > 0 && flood.on, t = clockT * 1.5 % 1 < .5; if (hz && t !== !!tick) { tick = t ? 1 : 0; if (mode === 'menu' || mode === 'drive' && show.hazard) A.click(); } if (two()) { const l = (on ? 1 : 0) + (on && show.high ? 1 : 0), z = hz && t ? 1 : 0; if (l + z * 4 !== keyed) { keyed = l + z * 4; $('kLamp').dataset.v = l; $('kHaz').dataset.v = z; } } { // indicators come on by themselves in a longer turn at town speed and go out when the wheels are straight again
    const sp = Math.hypot(car.vx, car.vz), s = car.steer, turn = mode === 'drive' && !wreck && sp > 1.5 && sp < 13 && Math.abs(s) > .17 ? Math.sign(s) : 0; if (turn) { turnL.t = turnL.dir === turn ? Math.min(.8, turnL.t + dt) : 0; turnL.dir = turn; } else turnL.t = Math.max(0, turnL.t - dt * 1.4); turnL.on = turnL.t > .35 ? turnL.dir : turnL.t > 0 && turnL.on ? turnL.on : 0; }
  for (const [m, q] of [[model.blinkL, -1], [model.blinkR, 1]]) { const y = t && (hz || turnL.on === q); m.color.setRGB(y ? 2.3 : .42, y ? 1.0 : .2, y ? .07 : .04); }
  const back = mode === 'drive' && !wreck && (car.rev || car.thr < -.05); model.backMat.color.setScalar(back ? 1.6 : .55); { const dark = Math.min(1, n * 1.3 + weather.cloud * .10), TL = !D.off.includes('tailL'), TR = !D.off.includes('tailR'), k = ((TL ? .5 : 0) + (TR ? .5 : 0)) * dark; U.uRear.value.set(fx, fz, -model.geo.x0, br || back ? k : 0); U.uTailC.value.setRGB(br * 1.5 + (back ? .9 : 0), br * .10 + (back ? .88 : 0), br * .06 + (back ? .8 : 0)); }
  craneTick(dt);
  { const x = model.auxMat, a = show.aux && !!x && !wreck && !rep.on, g = model.geo; if (x) x.color.setScalar(a ? 2.1 : .5); if (model.roomMat) model.roomMat.emissiveIntensity = .30 + 2.4 * U.uNight.value; /* lamps in the living box */ U.uAux.value.set((g.x1 + g.x0) / 2, (g.x1 - g.x0) / 2, g.hw, a ? (mode === 'menu' ? .6 : .10 + Math.max(0, n - .1) * .85) : 0); if (!!x !== auxKey) { auxKey = !!x; document.body.dataset.aux = x ? 1 : 0; } }
  U.uHead.value.set(fx, fz, on && show.high ? 1 : 0, on && !wreck ? (mode === 'menu' ? .55 : Math.max(Math.max(0, n - .15) * 1.2, (weather.rain * .4 + weather.fog * .3))) * ((L ? .5 : 0) + (R ? .5 : 0)) : 0);
}
// Map view on the home screen: the garage camera pulled out until the whole coast is in the picture. A still scene, so it may show far more than the game can while driving.
// High up on the mountain the haze lies below: the coast, the towns and the harbour come into view
function wideFromAbove(dt) {
  const h = mode === 'drive' && Math.hypot(car.x - montNear(car.x), car.z - HW - MONT.Z) < MONT.R + 20 ? Math.min(1, Math.max(0, (car.y - RH - 5) / 9)) : 0; lofty.t += (h - lofty.t) * (1 - Math.exp(-dt * 1.4)); if (!h && lofty.t < .01) lofty.t = 0;
  const on = lofty.t > .06; if (on !== !!world.high) { world.high = on; originKey = ''; } if (on && !lofty.m) { lofty.m = new THREE.Mesh(skirtGeometry(832, 128, 16), ground.material); lofty.m.frustumCulled = false; lofty.m.receiveShadow = true; lofty.m.renderOrder = 3; scene.add(lofty.m); } if (lofty.m) { lofty.m.visible = on; if (on) lofty.m.position.set(Math.round(ground.position.x / 16) * 16, -.0, Math.round(ground.position.z / 16) * 16); }
}
const MAPZ = 20, vista = { on: false, t: 0, go: 0, geo: null, near: null, k: 0, sx: 1 };
const REACH = { low: 320, medium: 440, high: 600, ultra: 760 };
function toMap(on, now) { if (on === (orbit.zoom > 3) && !vista.go) return; vista.go = on ? MAPZ : 1; orbit.ty = null; orbit.idle = 0; if (on) { inspect(false); const x = townAt(townK(car.x)) - car.x; vista.sx = x < 0 ? -1 : 1; vista.yaw = Math.atan2(.32, -vista.sx) - car.a - 1.02; } if (now) { orbit.zoom = vista.go; orbit.pitch = on ? .27 : .5; orbit.yaw = on ? vista.yaw : 0; vista.go = 0; vista.t = on ? 1 : 0; } }
function mapView(dt) {
  if (vista.go) { const k = 1 - Math.exp(-dt * 2.6), on = vista.go > 1; orbit.zoom = Math.exp(Math.log(orbit.zoom) + (Math.log(vista.go) - Math.log(orbit.zoom)) * k); orbit.pitch += ((on ? .27 : .5) - orbit.pitch) * k; orbit.yaw += wrap((on ? vista.yaw : 0) - orbit.yaw) * k; if (Math.abs(Math.log(orbit.zoom / vista.go)) < .012) { orbit.zoom = vista.go; vista.go = 0; } }
  const want = mode === 'menu' && !testing && (vista.go > 1 || orbit.zoom > 2.2), u = mode === 'menu' ? Math.min(1, Math.max(0, Math.log(orbit.zoom / 1.6) / Math.log(8 / 1.6))) : 0; vista.t = u * u * (3 - 2 * u); document.body.classList.toggle('far', mode === 'menu' && orbit.zoom > 3);
  if (want) { world.vista(true, REACH[level], vista.rush ? 1e9 : 60); vista.rush = false; }
  if (want !== vista.on) { vista.on = want; if (want) { vista.near = ground.geometry; ground.geometry = vista.geo || (vista.geo = vistaGeometry(1700, level === 'low' ? 150 : 230)); } else { world.vista(false); if (vista.near) { ground.geometry = vista.near; vista.near = null; } if (vista.geo) { vista.geo.dispose(); vista.geo = null; } R.shadowMap.autoUpdate = true; } shadowBox(); }
  if (want && R.shadowMap.enabled) { R.shadowMap.autoUpdate = false; if (vista.k++ % 10 === 0) R.shadowMap.needsUpdate = true; }
}
function slim(m) { lightShadow(m.root, sun); return m; } // a coarse twin of the car throws its shadow
function shadowBox() { try { return shadowBox0(); } finally { softShadows(sun, gx('soft') && !vista.on); } }
function shadowBox0() { const e = (W < H ? 50 : 62) * (vista.on ? 5 : 1), s = sun.shadow.camera; s.left = s.bottom = -e; s.right = s.top = e; s.near = 10; s.far = vista.on ? 1300 : 260; s.updateProjectionMatrix(); }
const orbit = { yaw: 0, pitch: .50, zoom: 1, idle: 9, ty: null, tp: .5, tz: 1 }; // garage camera, moved by finger
/* ---------- driving views: from above, behind, low, and inside the car ---------- */
const SHOTS = [{ n: 'From above' }, { n: 'Behind', back: 9.2, up: 4.3, ahead: 7, fov: 58 }, { n: 'Low and close', back: 6.2, up: 1.9, ahead: 9, fov: 66 }, { n: 'On the hood', hood: 1, fov: 60 }], WIDE = [.86, 1, 1.18];
let room = null; // the hangar or the workshop at the airfield, while the car is inside
let rearV = 0, swingOn = false, swingT = 0; // the behind views while reversing: 0 looks ahead, 1 looks back
const pits = {}, eyeP = new THREE.Vector3(), eyeL = new THREE.Vector3(), from = new THREE.Vector3(), fromL = new THREE.Vector3(), UPV = new THREE.Vector3(); let headB = 0, haze = 0, blend = 1, fromF = 38, yawC = 0, inNow = false;
const towed = () => !!tow.hold, seated = () => mode === 'drive' && !harbour.sail && !rep.on && !towed() && save.inside && !wreck && !testing, shotN = () => room && !save.view ? 1 : save.view, low = () => mode === 'drive' && !testing && !towed() && (seated() || shotN() > 0), far = () => mode === 'menu' || low() || rep.on, onHood = () => mode === 'drive' && !harbour.sail && !testing && !towed() && !seated() && !wreck && !!SHOTS[save.view].hood && !rep.on;
function glide(cut) { // ease from where the camera is now to the next view
  from.copy(cam.position).sub(X.set(car.x - world.ox, car.y, car.z - world.oz)); fromL.copy(look).sub(X); fromF = cam.fov; blend = cut ? 1 : 0;
}
function setView(v, inside) {
  glide(inside || save.inside); save.view = v; save.inside = inside; yawC = car.a; toast(inside ? two() ? 'Inside' : 'Inside. Slide left or right to steer' : SHOTS[v].n, 1500); if (!save.seen.low && (v || inside)) save.seen.low = 1; persist(); if (world.wide !== far()) origin(true);
}
function onCar(x, y) { // is this screen point on the car?
  X.set(car.x - world.ox, car.y + .7, car.z - world.oz).project(cam); const d = Math.hypot((X.x + 1) / 2 * W - x, (1 - X.y) / 2 * H - y); Y.set(car.x - world.ox, car.y + .7, car.z - world.oz); const px = H / (2 * Math.tan(cam.fov * Math.PI / 360) * cam.position.distanceTo(Y)); return d < Math.max(52, px * car.spec.len * 1.05);
}
let tapWait = 0, lookT = 0;
function tapCar() { if (wreck || towed() || mode !== 'drive' || testing) return; if (model.crane) turnV.a = turnV.up = 0; if (save.inside) setView(0, false); else if (save.view === SHOTS.length - 1) setView(save.view, true); else setView(save.view + 1, false); } // above, behind, low, inside, and round again
function tapPart(x, y) { // one tap while driving: the touched part, as in the garage. It waits a moment, because a second tap means the camera
  clearTimeout(tapWait); if (wreck || towed() || testing || !(save.inside || onHood() || onCar(x, y))) return; const k = partAt(x, y); // looked up now, the car moves on
  if (k) tapWait = setTimeout(() => { if (mode === 'drive' && !wreck && !towed() && !testing) work(k); }, 390);
}
function doubleTap() { clearTimeout(tapWait); tapCar(); } // anywhere: the next view
// a camera bolted to the hood: just above the highest metal there, found from the car's own panels
const hoods = {}; function hoodAt() { const id = car.spec.id; if (hoods[id]) return hoods[id]; const g = car.geo; if (isTruck(id)) return hoods[id] = new THREE.Vector3(g.x1 + .2, 2.1, 0); /* no hood: in front of the cab */ const x = Math.min(g.x1 - .45, pit().eye.x + 1.05); let y = .6; for (const p of Object.values(model.parts)) { if (p.kind !== 'paint' && p.kind !== 'trim') continue; const a = p.mesh.geometry.attributes.position; for (let i = 0; i < a.count; i++) if (Math.abs(a.getX(i) + p.pv[0] - x) < .4 && Math.abs(a.getZ(i) + p.pv[2]) < .5) y = Math.max(y, a.getY(i) + p.pv[1]); } return hoods[id] = new THREE.Vector3(x, y + .24, 0); }
function pit() { return pits[car.spec.id] || (pits[car.spec.id] = cockpit(model, { id: car.spec.id, key: startOf(car.spec), lock: lockOf(car.spec), top: car.s.h / (model.k || 1), lean: !!car.spec.own && car.spec.own.b === 'van', dial: Math.max(200, Math.ceil(car.spec.vmax * 5.04 * 1.1 / 50) * 50) })); }
let sitCar = null, sitKey = '';
const PEEK = ['doorL', 'doorR', 'doorBL', 'doorBR', 'boot', 'hood', 'winF', 'winB', 'winL', 'winR', 'winDL', 'winDR'], ajar = () => { const D = seen(); return PEEK.some(n => (model.sw[n] || 0) > .02 || D.off.includes(n)); }; // something is open or gone, so you see into the cabin
function sit(on) { // what is hidden and how clear the glass is: seated, open or in the garage (you can look in), or driving seen from outside
  const see = on ? 1 : mode === 'menu' || rep.on || ajar() || crew.on ? .70 : 0, hood = onHood(), peek = (model.sw.hood || 0) > .02 || seen().off.includes('hood'), key = see + model.look + hood + peek; if (key === sitKey && model === sitCar) return; sitKey = key; sitCar = model; inNow = on; for (const id in pits) pits[id].show(false); if (on) pit().show(true); U.uIn.value = see; cam.near = on ? .12 : hood ? .15 : rep.on ? .3 : 1; document.body.classList.toggle('in', on);
  for (const id in models) { const m = models[id].glassMat, clear = see > 0 && models[id] === model, P = models[id].parts; if (m.transparent !== clear) { m.transparent = clear; m.needsUpdate = true; } if (P.lid) P.lid.mesh.visible = !clear && !models[id].roofless; if (models[id].box) for (const n in P) P[n].mesh.layers.set(on && models[id] === model ? 1 : 0); /* seen from inside, only the cab frame of the cockpit */ if (!models[id].roofless && P.lid) for (const n of ['cabin', 'bay', 'well']) if (P[n]) P[n].mesh.visible = models[id] !== model || see > 0 && (!on || n === 'cabin' || peek && n === 'bay'); /* with everything shut nobody can see inside, so it is not drawn while driving */ if (P.dash) P.dash.mesh.visible = models[id] !== model || !on && (see > 0 || models[id].roofless || !P.lid); }
}
// the view turned with two fingers: a around the car, up its height. While driving it snaps home when it is let go nearly straight, and behind the car it always swings back.
// Standing still it stays as the player left it, and swings home once gas or brake is pressed (one hand: a finger that drives)
const turnV = { a: 0, up: 0, held: false, home: false }, push = { x: 0, z: 0, vf: 0, vl: 0 };
// the open end of exhaust pipe n of this car, in the world
const pipeP = new THREE.Vector3(), pipeEnd = n => { const l = model.vents, d = l.length ? l[n % l.length] : [model.geo.x0 - .1, .38, model.geo.hw * .5, -1, 0, 0]; model.body.updateWorldMatrix(true, false); model.body.localToWorld(pipeP.set(d[0], d[1], d[2])); return { x: pipeP.x + world.ox, y: pipeP.y, z: pipeP.z + world.oz, d: d.slice(3) }; };
function turnView(dt) {
  if (mode !== 'drive' || testing || rep.on || inNow || onHood()) { if (mode !== 'drive') { turnV.a = turnV.up = 0; turnV.held = turnV.home = false; } return; }
  const go = two() ? pads.gas > .1 || pads.brake > .1 : input.on; if (touch.turning) { turnV.home = false; turnV.held = Math.hypot(car.vx, car.vz) < 1; return; }
  if (model.crane && Math.hypot(turnV.a, turnV.up) > .12) { turnV.held = turnV.home = false; return; } // around the crane truck the view stays where it was turned, also with gas or on its legs. Turned back nearly straight, or with the next view, it is as before
  if (turnV.held) { if (!go) return; turnV.held = false; turnV.home = true; } if (turnV.home) { const k = Math.exp(-dt * 3.2); turnV.a *= k; turnV.up *= k; if (Math.abs(turnV.a) + Math.abs(turnV.up) < .01) turnV.home = false; return; }
  if (SHOTS[save.view].back || Math.abs(turnV.a) < .14) { const k = Math.exp(-dt * 2.2); turnV.a *= k; if (SHOTS[save.view].back || Math.abs(turnV.up) < .08) turnV.up *= k; }
}
function weigh(dt) { // how hard the car pushes the driver: x forwards, z to the right, in m/s2, smoothed
  const vf = car.v.dot(car.F), hard = car.ground && !wreck && mode === 'drive' && dt > 0, ax = hard ? Math.max(-30, Math.min(30, (vf - push.vf) / dt)) : 0, az = hard ? Math.max(-30, Math.min(30, car.w * vf)) : 0, k = 1 - Math.exp(-dt * 5); push.vf = vf; push.x += (ax - push.x) * k; push.z += (az - push.z) * k;
}
let under = false; // the eye is below the surface of the sea
function camera(dt) {
  mapView(dt); turnView(dt); if (!rep.on) weigh(dt); const speed = Math.hypot(car.vx, car.vz), hum = car.ground && !wreck ? Math.min(1, speed / 40) * (ROUGH[car.wheels[0].surf] || .002) * 1.6 : 0, HX = Math.sin(clockT * 47) * hum, HY = Math.sin(clockT * 61 + 1) * hum;
  const cx = car.x - world.ox, cz = car.z - world.oz, sp = Math.hypot(car.vx, car.vz), k = 1 - Math.exp(-dt * 2.6);
  view += ((mode === 'menu' ? 1 : 0) - view) * (1 - Math.exp(-dt * 3.4)); if (Math.abs(view - (mode === 'menu' ? 1 : 0)) < .0005) view = mode === 'menu' ? 1 : 0;
  { // look ahead: centred when slow or reversing, near the edge of the screen at full speed
    const cA = Math.cos(turnV.a), sA = Math.sin(turnV.a), rx = (car.vx * cA - car.vz * sA) / (sp || 1), rz = (car.vx * sA + car.vz * cA) / (sp || 1), half = Math.tan(cam.fov * Math.PI / 360) * (60 + zoomS * 16) * fit * above(), mx = Math.min(half * W / H * .58, 17), mz = half * (W < H ? .72 : .52), t = Math.min(1, Math.max(0, (sp - 3) / 19)), q = car.rev || car.back > 0 || sp < .5 ? 0 : t * t * (3 - 2 * t) / Math.hypot(rx / mx, rz / mz), kk = 1 - Math.exp(-dt * (q ? 1.7 : 2.4)); la.x += ((sp > .5 ? car.vx / sp * q : 0) - la.x) * kk; la.y += ((sp > .5 ? car.vz / sp * q : 0) - la.y) * kk; }
  zoomS += (sp / 36 + Math.max(0, sp - 27) / 26 - zoomS) * (1 - Math.exp(-dt * 1.2));
  const isIn = seated(); crew.show(model, car.spec.id, pit().eye, mode === 'drive' ? jobs.aboard : 0, jobs.tints, isIn, car.rev); sit(isIn); haze += ((far() ? 1 : 0) - haze) * (1 - Math.exp(-dt * 7)); if (blend === 1 && isIn) haze = 1; { const w = Math.max(weather.fog, weather.sand * .9) * (gx('fog') && !vista.on ? .62 : 1); /* the fog with depth does the rest */ wideFromAbove(dt); const vz = (1 + 3.4 * lofty.t * (1 - w * .8)) * (1 + vista.t * Math.max(0, orbit.zoom * 1.05 - 1) * (1 - w * .8)); scene.fog.near = vz / (haze / (CLEAR[0] - (CLEAR[0] - 3) * w) + (1 - haze) * (1 / 900 + w / 26)); scene.fog.far = vz / (haze / (CLEAR[1] - (CLEAR[1] - 46) * w) + (1 - haze) * (1 / 1000 + w / 175)); dome.visible = haze > .02; dome.material.uniforms.uHills.value.set(0, 1, Math.max(0, 1 - 1.6 * w - .5 * weather.rain)); }
  const D = (60 + zoomS * 16) * fit * above(), el = Math.min(1.36, Math.max(.52, .98 + turnV.up)), az = .10 + turnV.a; const vr = view * view * (3 - 2 * view);
  X.set(cx + la.x + Math.sin(az) * Math.cos(el) * D, car.y + Math.sin(el) * D, cz + la.y + Math.cos(az) * Math.cos(el) * D); Y.set(cx + la.x, car.y, cz + la.y);
  let fov = 38; const V = SHOTS[towed() ? 0 : shotN()]; yawC += wrap(car.a - yawC) * (1 - Math.exp(-dt * 5.5)); U.uClear.value = 6 * view;
  { // reversing for longer than a moment: the camera walks round the car and looks where it is going
    const bv = mode === 'drive' && !testing && V.back, on = bv && car.rev && !wreck && !(model.crane && Math.abs(turnV.a) > .12), fast = on ? sp > .8 : sp > 1.5 || !bv; swingT = on === swingOn ? 0 : swingT + (fast ? dt : dt * .3); if (swingT > (on ? .7 : .35)) { swingOn = on; swingT = 0; } if (!bv) { swingOn = false; rearV = 0; } rearV += Math.max(-dt * 1.25, Math.min(dt * 1.05, (swingOn ? 1 : 0) - rearV)); }
  if (mode === 'drive' && !testing && V.back) { const L = car.spec.len / 2.2; let b = V.back * (.55 + .45 * L) * (1 + zoomS * .22) * DIST[save.dist + 1], sw = rearV * rearV * (3 - 2 * rearV), yw = yawC + turnV.a + sw * Math.PI, c = Math.cos(yw), s = Math.sin(yw); b += push.x * .045 * L; X.set(cx - c * b, car.y + V.up * L * (1 + turnV.up * 1.6) + HY * 2, cz - s * b); Y.set(cx + c * V.ahead, car.y + 1.1 - (two() && W < H ? 2.3 : 0), cz + s * V.ahead); X.y = Math.max(X.y, surface(X.x + world.ox, X.z + world.oz) + 1.1); fov = V.fov + zoomS * 6; }
  if (blend < 1) { blend = Math.min(1, blend + dt * 2.2); const e = 1 - (1 - blend) ** 3; X.lerpVectors(eyeP.set(cx, car.y, cz).add(from), X.clone(), e); Y.lerpVectors(eyeL.set(cx, car.y, cz).add(fromL), Y.clone(), e); fov = fromF + (fov - fromF) * e; }
  fov += (38 + 14 * vista.t - fov) * vr;
  orbit.idle += dt; if (orbit.idle > 6 && !inspecting && !tuning) orbit.yaw += dt * (.16 - .13 * vista.t); if (orbit.ty !== null) { const k = Math.min(1, dt * 5); orbit.yaw += wrap(orbit.ty - orbit.yaw) * k; orbit.pitch += (orbit.tp - orbit.pitch) * k; orbit.zoom += (orbit.tz - orbit.zoom) * k; }
  const oa = car.a + 1.02 + orbit.yaw, big = car.spec.len > 3 ? 1.62 : 1, md = (W < H ? 19 : 13.5) * big * orbit.zoom, me = orbit.pitch; const vs = vista.t * 60 * vista.sx; Z.set(cx + vs + Math.cos(oa) * Math.cos(me) * md, car.y + Math.sin(me) * md + .6, cz + Math.sin(oa) * Math.cos(me) * md);
  Z.y = Math.max(Z.y, surface(Z.x + world.ox, Z.z + world.oz) + 1.5);
  if (room && !rep.on) { const [a, b, c, d, e] = room.box, k = (v, lo, hi) => Math.min(hi, Math.max(lo, v)); for (const q of [X, Z]) { q.x = k(q.x + world.ox, a, b) - world.ox; q.z = k(q.z + world.oz, q === X ? c - 30 : c, d) - world.oz; q.y = Math.min(q.y, car.y + e); } } /* a roof overhead: the camera stays below it and inside the walls */
  camP.lerpVectors(X, Z, vr); X.set(cx + vs, car.y + (W < H ? -.9 : .4) - vista.t * (W < H ? 12 : 0), cz); if (W >= H) X.x += 0; look.lerpVectors(Y, X, vr);
  // smooth vertical motion so bumps do not shake the view
  cam.position.copy(camP); if (!look0) { car.cy = car.y; look0 = true; } car.cy += (car.y - car.cy) * (1 - Math.exp(-dt * 3.5)); const dy = (car.cy - car.y) * (1 - vr); cam.position.y += dy; look.y += dy;
  shake *= Math.exp(-dt * 6); if (shake > .01) { cam.position.x += (Math.random() - .5) * shake * 1.1; cam.position.y += (Math.random() - .5) * shake * 1.1; }
  if (rep.on) { const cut = rep.camera(dt, car, (x, z) => !life.solid(x, z, 1.6), car.s.h / 1.42); cam.position.set(rep.P.x - world.ox, rep.P.y, rep.P.z - world.oz); look.set(rep.T.x - world.ox, rep.T.y, rep.T.z - world.oz); fov = rep.fov * (W < H ? 1.15 : .8); if (shake > .01) cam.position.y += (Math.random() - .5) * shake * .25; if (cut) haze = 1; }
  if (onHood()) { model.root.updateMatrixWorld(true); const q = hoodAt(), back = headB > .5; headB += ((car.rev ? 1 : 0) - headB) * (1 - Math.exp(-dt * 6)); eyeP.copy(q); if (back) eyeP.set(car.geo.x0 - .15, Math.min(2.3, car.s.h * .86), 0); if (shake > .01) eyeP.y += (Math.random() - .5) * shake * .08; eyeL.set(back ? eyeP.x - 6 : q.x + 8, eyeP.y - (back ? 1.6 : W < H ? 1.1 : .7), back ? 0 : car.steer * 1.4); model.body.localToWorld(eyeP); model.body.localToWorld(eyeL); cam.position.copy(eyeP); look.copy(eyeL); fov = W < H ? 74 : 56; UPV.copy(car.U); UPV.y += .9; cam.up.copy(UPV.normalize()); }
  else if (isIn) { // the driver's head: rides with the car but leans only part of the way with it
    const P = pit(); P.turn(-car.steer * 4.2); P.key(keyA += (ign.turn - keyA) * .3); P.gauges(kmh(), car.rpm, car.rev || car.thr < -.05 ? 'R' : car.gear, save.hp[car.spec.id], U.uNight.value, ign.stage, 1 - ign.wake / ign.lamps); model.root.updateMatrixWorld(true); eyeP.copy(P.eye); eyeP.x -= Math.max(-.06, Math.min(.05, push.x * .0032)); eyeP.z -= Math.max(-.05, Math.min(.05, push.z * .0028)); eyeP.y += HY; eyeP.z += HX * .6; model.body.localToWorld(eyeP); const T = eyeL.set(P.eye.x + 6, P.eye.y - (W < H ? 1.25 : .8), P.eye.z + car.steer * 1.6 + .25); model.body.localToWorld(T); if (shake > .01) eyeP.y += (Math.random() - .5) * shake * .07; cam.position.copy(eyeP); look.copy(T); fov = W < H ? 78 : 58;
    headB += ((car.rev ? 1 : 0) - headB) * (1 - Math.exp(-dt * 6)); if (headB > .005) { // reversing: the driver turns round and looks out of the back
      const e = headB * headB * (3 - 2 * headB), g = car.geo, van = car.spec.id !== 'scorpion', rh = Math.min(2.3, car.s.h * .86); // closed cars: past the rear window, because the cabin would hide the ground 
      Z.set(van ? g.x0 - .15 : P.eye.x - .15, van ? rh : P.eye.y + .1, van ? 0 : P.eye.z * (1 - e)); model.body.localToWorld(Z); eyeP.lerp(Z, van ? (e > .5 ? 1 : 0) : e); const th = Math.PI * e * (P.eye.z < 0 ? 1 : -1); T.set(P.eye.x + Math.cos(th) * 6, P.eye.y - (W < H ? 1.25 : .8) * (1 - e) - .9 * e, P.eye.z * (1 - e) + Math.sin(th) * 6); if (van && e > .5) T.set(g.x0 - 6, rh - 1.4, 0); model.body.localToWorld(T); cam.position.copy(eyeP); look.copy(T); }
    UPV.copy(car.U); UPV.y += 1.3; cam.up.copy(UPV.normalize());
  } else { cam.up.set(0, 1, 0); headB = 0; if (mode === 'drive' && SHOTS[save.view].back && !rep.on) cam.up.addScaledVector(car.R, Math.max(-.05, Math.min(.05, push.z * .0024)) * (1 - 2 * rearV)).normalize(); }
  if (harbour.sail) { fov = harbour.camera(cam.position, look, W < H); cam.position.x -= world.ox; cam.position.z -= world.oz; look.x -= world.ox; look.z -= world.oz; cam.up.set(0, 1, 0); }
  else if (mode === 'drive' && !testing && !rep.on) fov = Math.min(100, fov * WIDE[save.fov + 1]);
  { const n = 1 + vista.t * 12, f = 420 + vista.t * 2600 + (lofty.t > .01 ? 420 : 0); if (vista.t > 0 || cam.far !== 420) { cam.near = n; cam.far = f; cam.userData.n = -1; } }
  if (Math.abs(cam.fov - fov) > .01 || cam.userData.n !== cam.near) { cam.fov = fov; cam.userData.n = cam.near; cam.updateProjectionMatrix(); }
  { const x = cam.position.x + world.ox, z = cam.position.z + world.oz, on = mode === 'drive' && inland(x, z) < 0 && cam.position.y < seaTop(x, z); if (on !== under) { under = on; document.body.classList.toggle('under', on); } } cam.lookAt(look); if (W >= H && vr > 0) { cam.setViewOffset(W, H, W * .17 * vr, 0, W, H); } else if (cam.view) cam.clearViewOffset(); cam.updateMatrixWorld();
  const lo = mode === 'drive' && far(), sx = Math.round((lo ? cx + car.F.x * 26 : look.x) / 2) * 2, sz = Math.round((lo ? cz + car.F.z * 26 : look.z - 6 * (1 - vr)) / 2) * 2; sun.target.position.set(sx, 0, sz); sun.position.copy(sun.target.position).addScaledVector(sunDir, vista.on ? 650 : 120);
  if (!shop.ride.on) world.cull(cam, sunDir, dt); tileGround(ground); const st = ground.geometry.userData.step, gA = far() ? 0 : 14; ground.position.set(Math.round((cx - Math.sin(turnV.a) * gA) / st) * st, 0, Math.round((cz - Math.cos(turnV.a) * gA) / st) * st);
}
/* ---------- wind ---------- */
const devil = { t: -1, next: 25, x: 0, z: 0, a: 0, acc: 0 };
function wind(dt) { // a dust devil now and then on hot dry ground, and a side wind that pushes tall light cars
  const calm = !testing && weather.wet < .1 && weather.sand < .2 && U.uNight.value < .3 && weather.cloud < .6; if (devil.t < 0) { if (calm && mode === 'drive' && (devil.next -= dt) < 0) { const a = car.a + (Math.random() - .5) * 1.6, d = 34 + Math.random() * 22, x = car.x + Math.cos(a) * d, z = car.z + Math.sin(a) * d; devil.next = 6; if (inland(x, z) > 12 && Math.abs(roadD(x, z)) > 14 && Math.abs(x - townX(Math.round((x - 420) / 900))) > 110) Object.assign(devil, { t: 0, x, z, dir: Math.random() * 6.28, next: 45 + Math.random() * 50 }); } }
  else { devil.t += dt; devil.dir += Math.sin(devil.t * .7) * dt; devil.x += Math.cos(devil.dir) * 2.4 * dt; devil.z += Math.sin(devil.dir) * 2.4 * dt; const k = Math.min(1, devil.t / 2) * Math.min(1, (16 - devil.t) / 3); if (devil.t > 16 || !calm) devil.t = -1; else { devil.acc += dt * 42 * (Q.dust / 1100 * .6 + .4) * k; while (devil.acc > 1) { devil.acc--; devil.a += 2.4; const h = Math.random(), r = .5 + h * 2.1, y = height(devil.x, devil.z) + h * 9; dust.emit(devil.x + Math.cos(devil.a) * r, y, devil.z + Math.sin(devil.a) * r, -Math.sin(devil.a) * 6, 2.6, Math.cos(devil.a) * 6, .7 + h * .7, 1.8 + h * 2.2, 1.1 + Math.random() * .5, .34 * k); } if (mode === 'drive' && car.ground && Math.hypot(car.x - devil.x, car.z - devil.z) < 3) { car.vx += Math.cos(clockT * 9) * 7 * dt / car.m; car.vz += Math.sin(clockT * 9) * 7 * dt / car.m; } } }
  const w = weather.wind - .7; if (w > 0 && mode === 'drive' && !testing && Math.hypot(car.vx, car.vz) > 5) { const f = w * (1 + .6 * Math.sin(clockT * 1.7) * Math.sin(clockT * .9)) * car.s.h * car.spec.len / 4 / car.m * 2.2; car.vx += f * .96 * dt; car.vz += f * .27 * dt; }
  if (weather.sand > .3 && mode === 'drive' && Math.random() < dt * 16 * weather.sand) { const a = Math.random() * 6.28, d = 6 + Math.random() * 20, x = car.x + Math.cos(a) * d - 8, z = car.z + Math.sin(a) * d; if (inland(x, z) > 3) dust.emit(x, height(x, z) + .6, z, 17, .3, 4.5, 2.4, 6.5, 1.5, .20 * weather.sand); }
  if (car.hot > .95 && mode === 'drive' && !wreck) { if (!hotSaid) { hotSaid = 1; toast('Brakes are hot', 1500); } if (Math.random() < dt * 14 * (car.hot - .8)) { const w = car.wheels[(Math.random() * 2) | 0]; dust.emit(w.px, w.py + .4, w.pz, car.vx * .4, 1.3, car.vz * .4, .3, 1.3, .9, .3, 2, .8); } } else if (car.hot < .5) hotSaid = 0;
}
let hotSaid = 0;
/* ---------- replay ---------- */
const rep = new Replay({ dmg: () => dmgOf(car.spec.id), hp: () => save.hp[car.spec.id],
  dress: j => { const D = JSON.parse(j); rep.D = D; for (const k in model.open) model.open[k] = 0; model.shown = null; model.rebuild(D.hits); dress(model, D); model.mats.forEach(m => m.color.setScalar(1)); },
  restore: (back, gone) => { if (back) for (const id of back) world.hit.delete(id); if (gone) for (const id of gone) world.hit.add(id); if (world.cc) world.refill(...world.cc); },
  act: e => { const j = () => Math.random() - .5;
    if (e.k === 'smash') { const t = world.break(e.c, e.v, debris); t === 'rock' ? A.stone(.5) : t === 'metal' ? A.crash(.4) : A.wood(.6); }
    else if (e.k === 'boom') { fireball(); model.mats.forEach(m => m.color.setScalar(.035)); A.boom(); shake = 1.2; }
    else if (e.k === 'splash') A.splash(); else if (e.k === 'blow') { A.blown(); shake = 1.1; fly(e.off, 8); }
    else if (e.k === 'hit') { const q = X.fromArray(e.p).applyQuaternion(car.q).add(car.ref(new THREE.Vector3())); e.wood ? A.wood(e.S) : A.crash(e.S); shake = Math.max(shake, e.S); bang(q, e.S, e.wood, steelC(), car.vx, car.vz); if (e.glass) { A.glass(); debris.burst('glass', 26, q.x, q.y + .3, q.z, car.vx * .6, car.vz * .6, 6, .9); } fly(e.off, 3 + e.S * 6); } } });
let repFrom = 'drive';
function startReplay() {
  if (testing || rep.on || tow.busy || wreck || mode === 'menu' && rep.crash !== CARS[idx].id) return; const from = mode; if (from === 'menu') { inspect(false); setCar(CARS[idx].id); } heal(); input.on = false; clearTimeout(tapWait); A.initAudio();
  if (!rep.start(car, life)) { toast('Drive a little first', 1200); return; } repFrom = from; mode = 'drive'; view = 0; document.body.dataset.mode = 'replay'; closeSheets(); $('toast').classList.remove('on'); origin(true);
}
function endReplay() { if (!rep.on) return; rep.stop(car, life); mode = 'drive'; look0 = false; blend = 1; headB = rearV = 0; yawC = car.a; document.body.dataset.mode = 'drive'; if (repFrom === 'menu') setMode('menu'); else { hud(); toast('Drive on!', 900); } origin(true); }
$('rep').onclick = $('repC').onclick = startReplay;

/* ---------- tow truck ---------- */
const TOLD = { fill: 'Here is some fuel', come: 'Tow truck on its way', lift: '', pull: '', away: 'Drive on!' }; let beepT = 0, told = 0;
const tow = new Tow(scene, { say: p => { if ((p === 'come' || p === 'away') && (save.view || save.inside)) { glide(save.inside); yawC = car.a; origin(true); } if (TOLD[p] && !(wreck && p === 'away')) toast(p === 'fill' && ev() ? 'Here is some charge' : TOLD[p], 1500); if (p === 'hook') A.click(); if (p === 'fill') { A.click(); const id = car.spec.id; save.fuel[id] = Math.max(CAN, save.fuel[id]); tank.out = 0; persist(); } if (p === 'lift') A.winch(tow.turned ? 1.8 : .8); if (p === 'drop') A.thud(.3); }, dust: (x, y, z) => { if (Math.random() < .5) dust.emit(x, y, z, (Math.random() - .5) * 3, 1, (Math.random() - .5) * 3, .8, 3.2, 1.1, .3); } });
function towTo() { // open, flat, dry ground near the car, with a way out for the truck behind it
  const { x, z } = car.p, R = Math.max(car.x1, -car.x0), near = world.cols.concat(planes.cols).filter(c => Math.hypot(c.x - x, c.z - z) < 90); let best = null, bs = 1e9;
  for (const [gap, even] of [[1.2, true], [.3, false]]) { for (let d = 7; d < 28; d += 1.75) for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8 + d * .1, ux = Math.cos(a), uz = Math.sin(a), X = x + ux * d, Z = z + uz * d; let s = d; if (s >= bs || inland(X, Z) < 5 || !near.every(c => Math.hypot(c.x - X, c.z - Z) > c.r + R + gap) || even && !car.flat(X, Z, R)) continue;
      for (let f = 0; f <= 56; f += 7) if (inland(X + ux * f, Z + uz * f) < 2) s += 12; for (const c of near) { const f = (c.x - x) * ux + (c.z - z) * uz, w = Math.abs((c.z - z) * ux - (c.x - x) * uz); if (f > R && f < d + 50 && w < c.r + 1.6) s += f < d + 14 ? 6 : 2; } if (s < bs) { bs = s; best = { x: X, z: Z, ux, uz }; } } if (best) return best; }
  const a = inland(x, z + 4) > inland(x, z) ? 1 : -1; return { x, z, ux: 0, uz: a };
}
let hooked = false, towSure = -9; const towPrice = () => { const n = Math.min(save.scrap, TOW); return n ? `${n} scrap` : 'free this time'; };
function towWreck() { // the dead car goes to the garage on the hook
  if (!wreck || hooked || mode !== 'drive') return; A.initAudio(); hooked = true; pay(save, 'tow', TOW, car.spec.id); persist(); $('wTow').hidden = true; $('wreck').classList.remove('on'); tow.start(car, towTo());
}
$('wTow').onclick = () => { A.click(); towWreck(); };
function askTow() { // it costs something, so the first tap only asks
  if (wreck) { if (wreck > 1) towWreck(); return; } if (mode !== 'drive' || testing || tow.busy) return; if (clockT - towSure > 4) { towSure = clockT; toast(`Tow truck: ${towPrice()}. Tap R again`, 2600); return; } towSure = -9; callTow();
}
function callTow() { if (mode !== 'drive' || testing || wreck || tow.busy) return; pay(save, 'tow', TOW, car.spec.id); persist(); A.initAudio(); input.on = false; clearTimeout(tapWait); told = 0; if (aboard()) ashore(); tow.start(car, towTo(), dry() && car.U.y > .8); }
$('tow').onclick = askTow;
const comp = []; let bumpV = 0;
function sound(dt) { // what the ears need to know
  const on = mode === 'drive' && !testing && !wreck, w = car.wheels, D = seen().mech; let near = null, bd = 60; bumpV = 0; w.forEach((q, i) => { if (dt > 0) bumpV = Math.max(bumpV, Math.abs(q.comp - (comp[i] ?? q.comp)) / dt); comp[i] = q.comp; }); if (on && car.ground && bumpV > 1.3) A.bump((bumpV - 1.3) * .07); hap.run(dt, { on: on && !rep.on, slip: car.ground && car.v.length() > 4 ? Math.max(0, car.slip * 1.6 - .5) : 0, abs: car.s.abs && car.aids && car.brake > .7 && car.v.length() > 6, bump: car.ground ? bumpV : 0, sp: car.v.length() / 36 });
  for (const c of life.cars.concat(pals.sounds())) { if (c.hit) continue; const dx = c.x - car.x, dz = c.z - car.z, d = Math.hypot(dx, dz); if (d < bd) { bd = d; const r = X.set(1, 0, 0).applyQuaternion(cam.quaternion), vr = ((c.vx - car.vx) * dx + (c.vz - car.vz) * dz) / (d || 1); near = { d, side: (dx * r.x + dz * r.z) / (d + 3), v: c.v, rate: Math.max(.8, Math.min(1.25, 1 - vr / 110)) }; } }
  { const c = life.help.state === 1 && life.help.c; let o = null; if (on && c) { const dx = c.x - car.x, dz = c.z - car.z, d = Math.hypot(dx, dz) || 1, r = X.set(1, 0, 0).applyQuaternion(cam.quaternion), vr = ((c.vx - car.vx) * dx + (c.vz - car.vz) * dz) / d; o = { v: Math.max(0, 1 - d / 175) / (1 + (d / 45) ** 2) * (inNow ? .6 : 1), side: (dx * r.x + dz * r.z) / (d + 6), rate: Math.max(.86, Math.min(1.16, 1 - vr / 340)) }; } A.siren(o); }
  A.drive({ on, off: car.off, id: car.spec.sound || car.spec.id, motor: car.spec.motor, dt: Math.max(dt, .001), sp: Math.min(1.15, Math.hypot(car.vx, car.vz) / 36), thr: Math.abs(car.thr), rpm: car.rpm, gear: car.rev || car.thr < -.05 ? 0 : car.gear, reverse: car.rev || car.thr < -.05, slip: car.slip, burn: car.burn, rub: rubV, brake: car.brake, air: !car.ground, surf: w[w.length - 1].surf, sea: tuning ? 400 : inland(car.x, car.z), dip: car.ground ? car.dip : 0, t: clockT, inside: inNow, mech: { engine: D.engine, rad: D.rad, susp: Math.max(...D.susp), steer: D.steer }, near, fly: planes.near });
}
function scenery(dt, real) { // everything that is drawn; dt is game time, real is the camera's time
  origin(); world.ahead(); pose(dt); pals.update(dt, rep.on || testing); world.update(dt, clockT); weather.update(dt, testing ? 'clear' : save.weather, X.set(car.x - world.ox, car.y + 6, car.z - world.oz), world.ox, world.oz, { low: 350, medium: 700, high: 1100, ultra: 1500 }[level], lightC, !far()); A.weather(weather.rain, weather.wind, inNow, clockT); dust.wind = .9 + weather.wind * 4; dust.update(dt, world.ox, world.oz); tracks.update(dt); debris.update(dt, world.ox, world.oz); gulls.update(dt, clockT, car, world.ox, world.oz, Q.gulls); camera(real); life.draw(world.ox, world.oz), lights.draw(car.x, car.z, world.ox, world.oz), planes.draw(world.ox, world.oz, cam); pals.tags(cam, W, H, !rep.on && !testing && !inspecting); sound(dt);
}
const steps = new Steps(180);
function step(dt) {
  if (rep.on) { const d = rep.advance(dt, car, life); if (d < 0) { endReplay(); return; } clockT += dt; U.uTime.value = clockT % 3600; $('repB').style.transform = `scaleX(${rep.part})`; ring.visible = false; scenery(d, dt); return; }
  if (wreck) { wreck += dt; if (mode === 'drive') { if (hooked) { if (!tow.busy || tow.phase === 'away') setMode('menu'); } else if (wreck > 2) { if ($('wTow').hidden) { $('wTow').textContent = `Call the tow truck, ${towPrice()}`; $('wTow').hidden = false; } if (wreck > 25) towWreck(); /* nobody touches the screen */ } } }
  clockT += dt; U.uTime.value = clockT % 3600; sky(dt); const go = control(); if (two()) { pads.roll = Math.hypot(car.v.x, car.v.z); pads.update(dt); } if (harbour.sail) { car.thr = 0; car.v.set(0, 0, 0); steps.left = 0; car.z -= harbour.tick(dt); if (harbour.sail.t >= 5 && (ticket.done || harbour.sail.t >= 7)) landed(); } else if (tow.hold) { car.thr = 0; steps.left = 0; } else { steps.run(dt, h => physics(h, go)); crates(); } pumps(dt); if (mode === 'drive' && !testing) chests.update(dt, car.x, car.y, car.z, world.ox, world.oz, wreck > 0 || tow.busy); else chests.hide(); if (mode === 'drive' && !testing && lights.watch(car.x, car.z, car.vx, car.vz) === 'red' && !tow.busy) jobs.red(); jobs.update(dt, world.ox, world.oz); if (tow.busy) { tow.update(dt, world.ox, world.oz, clockT); if (tow.phase === 'come' && (beepT += dt) > .55) { beepT = 0; A.beep(); } }
  if (mode === 'drive' && !testing && !wreck && !rep.on) { const D = dmgOf(car.spec.id), v = Math.hypot(car.vx, car.vz); // fast driving rips off a hood or a trunk that hangs open, and a missing wheel drags sparks or sand
    for (const [n, lim] of [['hood', 16], ['boot', 20]]) if (model.sw[n] > .5 && model.parts[n] && !D.off.includes(n)) { // left open: the wind gets under it
      if (v > lim && Math.random() < dt * (v - lim + 2) * .3) { D.off.push(n); model.open[n] = 0; fly([n], 6); dress(model, D); A.thud(1); shake = Math.max(shake, .5); toast(PARTS[n] + ' ripped off by the wind!', 2200); lose(Math.min(4, Math.max(0, save.hp[car.spec.id] - 1))); }
      else if (v > lim * .6 && clockT - flapT > 7) { flapT = clockT; toast(`${PARTS[n]} is open! Above ${Math.round(lim * 5.04 / 10) * 10} km/h the wind takes it`, 2400); }
    }
    doors(D, v);
    if (v > 24) for (const n of ['hood', 'boot']) if (D.z[n] > .66 && !D.off.includes(n) && model.parts[n] && Math.random() < dt * (v - 22) * .06) { D.off.push(n); fly([n], 4); dress(model, D); A.thud(.8); toast(PARTS[n] + ' torn off by the wind', 1700); }
    for (const n of ['bumperF', 'bumperR']) if (model.bent && model.bent[n] > .1 && v > 3 && car.ground && Math.random() < dt * 22) { const f = n === 'bumperF', w = car.wheels[f ? 0 : car.wheels.length - 1], q = X.set(f ? car.geo.x1 : car.geo.x0, 0, model.low[n] * car.geo.hw * .9).applyQuaternion(car.q).add(car.ref(new THREE.Vector3())); if (HARD[w.surf]) { debris.sparks(2, q.x, w.py + .06, q.z, car.vx * .6, car.vz * .6, 4); rubV = Math.max(rubV, .22); } else dust.emit(q.x, w.py + .1, q.z, car.vx * .3, .9, car.vz * .3, .5, 2.4, .9, .4); } // its low end drags along the road
    if (car.rasp) { const w = car.wheels[car.rasp - 1]; car.rasp = 0; if (v > 3 && w.on && Math.random() < dt * 14) puff2(w); if (clockT - raspT > 25) { raspT = clockT; toast('The bent fender rubs on the tyre', 1700); } }
    (D.mech.gone || []).forEach((g, i) => { const w = car.wheels[i]; if (g > .5 && w && w.on && v > 2 && Math.random() < dt * 26) { if (HARD[w.surf]) { debris.sparks(3, w.px, w.py + .08, w.pz, car.vx * .5, car.vz * .5, 6); } else dust.emit(w.px, w.py + .2, w.pz, car.vx * .3, 1.4, car.vz * .3, .7, 3, 1.1, .5); } }); }
  if (hits.length) { let b = null; for (const h of hits) { const f = b && Math.hypot(h.p.x - b.p.x, h.p.z - b.p.z) < .8; if (f) { if (h.e * h.soft > b.e * b.soft) b = h; } else { if (b) impact(b); b = h; } } impact(b); hits.length = 0; } model.settle(3); scrape(dt); if (!wreck && mode === 'drive' && (car.over > .9 || car.pin.t > 2.8) && !told) { told = 1; toast('Stuck? Tap R twice for the tow truck', 2600); } if (told && car.over < .2 && car.pin.t < 1 && !tank.out) told = 0;
  if (car.over > (mode === 'drive' ? 7 : 1.6) && !wreck) { // nobody called the truck: help comes anyway
    car.upright(); if (mode === 'drive') toast('Back on your wheels', 1400); }
  if (car.pin.t > 12 && !wreck) { const at = car.wayOut(); car.pin.t = 0; if (at) { car.upright(at); toast('Pulled free', 1400); } }
  wind(dt); life.update(dt, car, { low: 4, medium: 5, high: 6, ultra: 7 }[level], pals.bodies); if (!testing) traffic(dt); jobTick(dt); fitTick(dt); roomTick(dt); shop.tick(dt, tuning && mode === 'menu'); siteTick(); if (shopWait) { if (mode !== 'menu') shopWait = false; else if (vista.t <= .02 && orbit.zoom < 1.3) { vista.go = 0; goShop(true); } } const lead = steps.left; car.p.addScaledVector(car.v, lead); /* the picture shows the car where it is now, between two steps */ if (mode === 'drive' && !testing && !tow.busy && !(wreck > 4.5)) rep.record(dt, car, life, save.hp[car.spec.id]); else if (tow.busy && !wreck) rep.n = 0; scenery(dt, dt); car.p.addScaledVector(car.v, -lead);
  const press = input.on && !two() && mode === 'drive' && !low(); ring.visible = press; if (press) { aim(); ring.position.set(tgt.x, height(tgt.x + world.ox, tgt.z + world.oz) + .4, tgt.z); if (ring.position.y < .3) ring.position.y = .3; ring.scale.setScalar(1.15 + Math.sin(clockT * 7) * .08); }
}
// the engine's governor keeps the picture smooth; this only says how DriverBro steps down
const gov = new Governor({
  effects: () => { if (!post.on) return false; const [l, k] = fxNow(); fxLog.drop = `from ${FXN[l]} at ${Math.round(k * 100)}%${rungs()[rung()][2].length ? ' without ' + rungs()[rung()][2].join(' ') : ''} with ${Math.round(fps)} FPS, ${new Date().toISOString().slice(11, 19)}`; save.rung = Math.min(rungs().length - 1, rung() + (fps < 40 ? 2 : 1)); resize(); persist(); return true; },
  more: () => { if (!save.fx || post.dead || !rung()) return false; save.rung = rung() - 1; resize(); persist(); return true; }, resize: () => resize(),
  lower: () => { if (level === 'low') return false; save.autoQ = ORDER[ORDER.indexOf(level) - 1]; applyLevel(save.autoQ); persist(); return true; },
});
let hzOff = 0, mid = 0; const maxHz = () => { try { return app && app.maxHz ? app.maxHz() : 60; } catch (e) { return 60; } };
const cap = () => hzOff ? 60 : save.max;
function rate() { if (app && app.refresh) app.refresh(Math.max(60, cap())); }
function tune() {
  if (testing || mode !== 'drive' || rep.on) return; if (cap() > 60 && maxHz() > 70) { mid = fps > 62 && fps < 108 ? mid + 1 : 0; if (mid > 6) { mid = 0; if (gov.scale > .66) { gov.scale = Math.max(.64, gov.scale - .12); gov.good = 0; gov.calm = Math.min(240, gov.calm * 2); resize(); } /* a fast screen first gets a smaller 3D picture */ else { hzOff = 1; gov.reset(); resize(); rate(); } } } // an even 60 looks better than a wobbling 80
  fxLog.all++; if (post.on) fxLog.on++;
  if (save.q === 'auto') gov.tick(cap() === 30 ? fps * 2 : fps); // 30 on purpose is not slow
}
let lastT = 0, hudT = 0, fpsN = 0, fpsT = 0, halt = 0, fps = 60, running = true; const frameCbs = [];
let ox0 = 0, oz0 = 0, focus = 8, open = 0;
function draw(dt = 1 / 60) { // the finished picture, with the extra passes when they are on
  R.info.reset(); if (inn.on) { inn.draw({ home: scene, sun, hemi, cam, shadow: R.shadowMap, night: U.uNight.value }, s => paintIt(s, dt)); return; } if (tuning && mode === 'menu' && shop.scene) drawShop(); else { portDoors(dt); paintIt(scene, dt); }
}
const craneJob = () => { const id = car.spec.id, f = save.fit[id]; if (!f || !f.q.length) return null; const [k, v] = f.q[0]; return { id, k, v, s: progress(f, Date.now()).p * STEP_MS / 1000, len: STEP_MS / 1000, geo: model.geo, top: model.top, truck: isTruck(id) }; };
const drawShop = () => shop.draw({ home: scene, root: model.root, wheels: model.wheels.map((w, i) => ({ spin: w.spin, steer: w.steer, turn: car.wheels[i].turn, r: (model.geo.wheels[i >> 1] || model.geo.wheels[0])[3] })), axles: [model.geo.wheels[0][0], model.geo.wheels[model.geo.wheels.length - 1][0]], base: model.geo.wheels[0][0] - model.geo.wheels[model.geo.wheels.length - 1][0], ox: world.ox, oz: world.oz, sun, hemi, dust: dust.mesh, cam, night: U.uNight.value, fit: craneJob() }, (s, inside) => { // the way to the house goes through the desert: what is drawn there follows the camera of this shot, and the lights on the ground follow the car
  if (inside) { paintIt(s); return; } const a = U.uCar.value, h = U.uHead.value, r = U.uRear.value, p = a.clone(), hx = h.x, hy = h.y, m = model.root; world.cull(cam, sunDir, 1 / 60); X.set(1, 0, 0).applyQuaternion(m.quaternion); const l = Math.hypot(X.x, X.z) || 1; a.copy(m.position); h.x = r.x = X.x / l; h.y = r.y = X.z / l; try { paintIt(s); } finally { a.copy(p); h.x = r.x = hx; h.y = r.y = hy; }
});
function paintIt(scene, dt = 1 / 60) {
  const inShop = scene === shop.scene || scene === inn.scene; { const still = vista.t > .9 && mode === 'menu'; if (still !== vista.still) { vista.still = still; R.shadowMap.autoUpdate = !still; } if (still && (vista.n = (vista.n | 0) + 1) % 5 === 0) R.shadowMap.needsUpdate = true; } /* the far view hardly moves: its shadows, half of all the work there, are drawn every fifth time */ const mirrored = reflect(scene, inShop); if (!post.on) { R.setRenderTarget(null); R.render(scene, cam); return; } const g = car.geo, l = Math.hypot(car.F.x, car.F.z) || 1, film = rep.on || mode === 'menu', d = cam.position.distanceTo(X.set(car.x - world.ox, car.y + .6, car.z - world.oz)); focus += (d - focus) * (rep.on && rep.shotT > 2.4 ? 1 : Math.min(1, dt * 8)); const lit = inShop ? 0 : shop.ride.on ? shop.ride.outside : 1; open += ((film && !shop.ride.on && save.dof && !inn.on && !inspecting && !testing ? 1 : 0) - open) * Math.min(1, dt * 5); const low0 = low() || rep.on, n = U.uNight.value;
  post.render(scene, cam, { night: n * lit, air: .5 * lit, glow: .34 + (.22 * n - .04) * lit, heat: low0 && !inShop ? Math.max(0, 1 - n * 2) * (1 - weather.cloud) * (1 - weather.wet) * (1 - weather.sand) : 0, refl: !inShop && !mirrored && (low0 || weather.wet > .05 || mode === 'menu') ? 1 : 0, blur: save.mb && (mode === 'drive' || rep.on) && !testing ? Math.min(1, 1 / 60 / Math.max(dt, .004)) * .55 : 0, focus, open: open < .02 ? 0 : open * (mode === 'menu' ? .55 : .8), box: [car.F.x / l, car.F.z / l, Math.max(g.x1, -g.x0) + .35, g.hw + .35], shift: [ox0 - world.ox, oz0 - world.oz], edge: gx('aa') ? 1 : 0, film: gx('film') ? inShop ? .6 : 1 : 0, dt, ao: !save.gfx.noao, fog: gx('fog') && lit > .5 && !vista.on ? mist() : null, cut: seated() !== cut0 }); cut0 = seated(); ox0 = world.ox; oz0 = world.oz;
}
// A phone needs up to 50 ms to build a shader the first time something is drawn. So everything that can turn up later is drawn once while the garage opens:
// rain, headlights, dust, the tow truck, the time chest. Without this the first of each stops the picture for a moment in the middle of a drive.
// The same materials for a picture without effects. Built in the background, or the first time the effects rest the game would stand still for a moment.
function plainToo() { try {  const f = scene.fog, t = R.getRenderTarget(); R.setRenderTarget(null); const g = model.glassMat, was = g.transparent; R.compileAsync(scene, cam).catch(() => {}); g.transparent = !was; g.needsUpdate = true; R.compile(scene, cam); g.transparent = was; g.needsUpdate = true; R.setRenderTarget(t); } catch { } }
let warmN = 0, preN = 0, lensN = null; function warmUp() { harbour.prepare(scene, readyFx);
  if (!lensN) { const g = new THREE.PlaneGeometry(.01, .01); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(12).fill(1), 3)); const t = new THREE.CanvasTexture(document.createElement('canvas')); t.colorSpace = THREE.SRGBColorSpace; lensN = [...lensSet(), new THREE.MeshBasicMaterial({ map: t }) /* the price boards in the showroom */].map(m => { const o = new THREE.Mesh(g, m); o.visible = false; scene.add(o); return o; }); } /* the waiting cars in the showroom have other lamps than his own */ tow.ready(); const l = []; scene.traverse(o => { if (o.isLight || !(o.isMesh || o.isGroup || o.isPoints || o.isLine)) return; l.push([o, o.visible, o.frustumCulled, o.isInstancedMesh && !o.count]); }); for (const [o, , , none] of l) { o.visible = true; o.frustumCulled = false; if (none) o.count = 1; } /* glass, metal, sparks: nothing there yet, but their shaders are needed in the first crash */
  const a = R.shadowMap.autoUpdate, lamp = model.parts.lampL && model.parts.lampL.mesh, lit = lamp && lamp.material; if (lamp) lamp.material = model.dead; /* a broken lamp */ R.shadowMap.autoUpdate = true; try { draw(); } finally { if (lamp) lamp.material = lit; for (const [o, v, f, none] of l) { o.visible = v; o.frustumCulled = f; if (none) o.count = 0; } R.shadowMap.autoUpdate = a; R.shadowMap.needsUpdate = true; } post.warm(save.mb, gx('fog') ? mist() : null); { const m = model.glassMat, was = m.transparent; m.transparent = !was; m.needsUpdate = true; try { draw(); } finally { m.transparent = was; m.needsUpdate = true; } } /* clear and dark glass */ draw();
}
let cut0 = false, driveFps = 60, slow = { ms: 0, t: 0 }; // slow: the slowest picture of the last drive, for the report
const slowText = () => slow.ms ? `${slow.ms.toFixed(0)} ms (moving things ${slow.a.toFixed(0)}, drawing ${(slow.ms - slow.a).toFixed(0)}) after ${slow.at.toFixed(0)} s at ${slow.v} km/h${slow.hit ? ', in a crash' : ''}` : 'none yet'; const clockF = new Timer(R.getContext());
function frame(t) {
  if (!running) return; requestAnimationFrame(frame); if (!testing && t - lastT < 640 / cap()) return; /* a lower rate skips whole screen refreshes, so the pictures stay evenly spaced */ const raw = (t - lastT) / 1000; lastT = t; if (raw <= 0) return; const dt = Math.min(raw, .05);
  if ($('settings').classList.contains('on') || $('nvs').classList.contains('on')) { A.drive({ on: false, dt: raw, sea: 999, t: clockT }); return; } // paused behind Settings
  if (!testing && mode === 'menu' && ++warmN === 5) warmUp(); if (warmN === 30 && post.on) plainToo(); if (inn.on) hallTick(raw); else if (warmN > 8) { shopReady(raw); if (mode === 'menu' && !testing && !doorT && !tuning && shop.ready && orbit.idle > 2.5 && vista.t < .02 && (hallT += raw) > 1.6) { hallT = 0; if (!harbour.g) harbour.prepare(scene, readyFx); else if (hall.scene && !hall.todo.length && (preN ^= 1)) yard.prepare(); else hall.prepare(); } }
  clockF.begin(); const had = R.info.programs.length, s0 = performance.now(); step(dt); const s1 = performance.now(); draw(raw); clockF.end(); if (performance.now() - s0 > 120 && R.info.programs.length > had) halt = 3; /* the phone was preparing an effect: that says nothing about how fast it is */ if (mode === 'drive' && !testing && !rep.on && (slow.t += raw) > 1) { const ms = performance.now() - s0; if (ms > slow.ms) Object.assign(slow, { ms, a: s1 - s0, at: slow.t, v: Math.round(kmh()), hit: clockT - lastHit < .1 }); } for (const f of frameCbs) f(raw);
  if (halt > 0) { halt--; fpsN = fpsT = 0; } else { fpsN++; fpsT += raw; } if (fpsT > .5) { fps = fpsN / fpsT; fpsN = fpsT = 0; if (mode === 'drive' && !testing) driveFps += (fps - driveFps) * .12; tune(); }
  if ((hudT += raw) > .1) { hudT = 0; hud(); }
}
// fuel, engine temperature and the warning lamps: only what is broken shows
const WARN_ON = { engine: m => m.engine > .15, rad: m => m.rad > .2 || car.temp > 1, trans: m => m.trans > .2, brake: m => m.brake > .2 || car.hot > .95, steer: m => m.steer > .15 || Math.abs(m.align) > .2, susp: m => Math.max(...m.susp) > .2, tyre: m => Math.max(...m.tyre) > .2 };
const bearing = s => { const e = cam.matrixWorld.elements, dx = s.x - car.x, dz = s.z - car.z, l = Math.hypot(e[0], e[2]) || 1; return Math.atan2((dx * e[0] + dz * e[2]) / l, (dx * e[2] - dz * e[0]) / l); }; // where a place is on the screen
let gaugeEV = null;
function gauges() {
  const E = ev(); if (E !== gaugeEV) { gaugeEV = E; $('fu').setAttribute('aria-label', E ? 'Battery charge' : 'Fuel'); $('te').setAttribute('aria-label', E ? 'Battery temperature' : 'Engine temperature'); $('fu').classList.toggle('ev', E); }
  const f = save.fuel[car.spec.id], t = Math.min(1, Math.max(0, (car.temp - .3) / .8)), m = car.mech, lit = mode === 'drive' && ['wake', 'crank'].includes(ign.stage); $('fub').style.transform = `scaleX(${f})`; $('fu').classList.toggle('low', f < LOW); $('teb').style.transform = `scaleX(${t})`; $('te').classList.toggle('low', car.temp > .95); { const h = !hasNos(car.spec.id), l = $('nl'), v = nosFull(car.spec.id) ? '1' : '0'; if (l.hidden !== h) l.hidden = h; if (l.dataset.v !== v) { l.dataset.v = v; l.setAttribute('aria-label', v === '1' ? 'Nitro full' : 'Nitro empty'); } } if (air.has !== !$('ai').hidden) $('ai').hidden = !air.has; if (air.has) { $('aib').style.transform = `scaleX(${air.bar / FULL})`; const v = air.bar.toFixed(1); if (v !== $('ain').textContent) $('ain').textContent = v; $('ai').classList.toggle('low', air.bar < GO); $('aip').style.visibility = air.parked ? 'visible' : 'hidden'; } for (const k in WARN_ON) $('w_' + k).toggleAttribute('hidden', !(lit || WARN_ON[k](m))); // an svg has no hidden property
  const s = tank.at, on = s && f < .3 && !tow.busy && s.d > NEAR; $('gas').hidden = !on; if (on) { const d = Math.hypot(s.x - car.x, s.z - car.z); $('gasA').style.transform = `rotate(${bearing(s)}rad)`; $('gasD').textContent = (d * 1.4 / 1000 * KM_SCALE).toFixed(1) + ' km'; }
  if (navOn !== (jobs.st === 'nav')) $('nav').classList.toggle('on', navOn = !navOn);
  { const j = jobs.on && jobs.ahead && jobs.o && !on && !tow.busy && !wreck; if (room) $('job').hidden = true; else $('job').hidden = !j; if (j) { const t = jobs.turn; $('jobA').style.transform = `rotate(${bearing(jobs.ahead)}rad)`; $('jobT').textContent = jobs.st === 'ride' && lights.ahead && lights.ahead.light === 'red' && lights.ahead.d < 60 ? 'Red light' : t && t.d < 90 ? 'Turn ' + t.side : jobs.st === 'to' || jobs.st === 'in' ? 'Pick up' : (jobs.goal || jobs.o.to).name.replace('the ', '').replace(/^./, c => c.toUpperCase()); $('jobD').textContent = (jobs.m * TO_KM).toFixed(1) + ' km' + (jobs.r && jobs.st === 'ride' ? ', ' + (jobs.o.time > jobs.r.t ? mmss((jobs.o.time - jobs.r.t) * 1000) : 'late') : ''); } }
  const h = save.chest, show = h && !jobs.on && save.chests < CHESTS && !on && !tow.busy && !wreck && chests.d > 9; $('chs').hidden = !show; if (show) { $('chsA').style.transform = `rotate(${bearing(h)}rad)`; $('chsD').textContent = (chests.d * 1.4 / 1000 * KM_SCALE).toFixed(1) + ' km'; } // one arrow at a time: fuel comes first
}
function hud() {
  cruiseKey(); ignKey(); if (mode !== 'drive') return; $('tow').classList.toggle('busy', tow.busy); $('tow').classList.toggle('call', !!told && !tow.busy); { const v = kmh(), w = $('ws').style; $('spd').textContent = $('wsN').textContent = Math.round(v); w.setProperty('--v', Math.min(1, v / 260) * 240 - 120 + 'deg'); w.setProperty('--r', Math.min(1.05, car.rpm) * 240 - 120 + 'deg'); } $('gr').textContent = car.rev || car.thr < -.05 ? 'R' : car.gear; $('rp').style.transform = `scaleX(${Math.min(1, car.rpm)})`; $('odo').textContent = f0(save.km[car.spec.id]) + ' km'; $('tops').hidden = !onLong; if (onLong) { const t = save.top[car.spec.id], b = save.best[car.spec.id]; $('tops').textContent = `Best ${t ? Math.round(t) : 0} km/h` + (b ? `, 0 to 100 in ${b.toFixed(1)} s` : ''); } $('fps').textContent = save.fps ? Math.round(fps) + ' FPS' : ''; gauges();
  const hp = save.hp[car.spec.id]; $('hpb').style.transform = `scaleX(${hp / 100})`; $('hpb').style.background = hp < 30 ? '#ff5a3c' : hp < 55 ? '#ffb648' : '#8fd17a';
  const n = next(); $('goal').hidden = !n; if (n) { $('gl').textContent = n[0]; $('gv').textContent = `${f0(n[1])} / ${f0(n[2])} km`; $('gb').style.transform = `scaleX(${Math.min(1, n[1] / n[2])})`; }
}

/* ---------- phone quality test ---------- */
const gpu = () => { try { const g = R.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)).replace(/ANGLE \(|\)$/g, '').split(',').slice(0, 2).join(' ').trim(); } catch (e) { return 'Unknown'; } };
const wait = ms => new Promise(r => setTimeout(r, ms));
const measure = (skip, secs) => new Promise(res => { let n = 0, T = 0; const l = []; const f = dt => { if (n++ < skip) return; l.push(dt); T += dt; if (T >= secs || document.hidden) { frameCbs.splice(frameCbs.indexOf(f), 1); l.sort((a, b) => a - b); res({ fps: l.length / T, low: 1 / l[Math.min(l.length - 1, Math.floor(l.length * .95))] }); } }; frameCbs.push(f); });
async function phoneTest() {
  if (testing) return; const back = mode; testing = true; demo = true; closeSheets(); save.rung = 0; document.body.dataset.mode = 'test'; mode = 'drive'; $('test').classList.add('on'); $('tDone').hidden = true; $('tRun').hidden = false;
  const res = {}; let pick = 'low';
  for (const [i, l] of [...ORDER].reverse().entries()) {
    $('tLvl').textContent = LEVELS[l].label; $('tBar').style.transform = `scaleX(${(i + .3) / 4})`; applyLevel(l); let m = await measure(30, 2.2); /* the first frames build the shaders, which says nothing about speed */ while (post.on && !(m.fps >= 52 && m.low >= 30)) { save.rung = rung() + 1; resize(); m = await measure(20, 1.4); } res[l] = Math.round(m.fps);
    if (m.fps >= 52 && m.low >= 30) { pick = l; break; }
  }
  $('tBar').style.transform = 'scaleX(1)'; gov.reset(); /* the rung was measured above */  gov.calm = 20; hzOff = 0; applyLevel(pick); save.autoQ = pick; save.q = 'auto';
  save.test = { q: pick, fps: res[pick], gpu: gpu(), res: `${R.domElement.width} × ${R.domElement.height}`, date: new Date().toISOString().slice(0, 10) }; persist();
  $('tRun').hidden = true; $('tDone').hidden = false; $('tRes').textContent = LEVELS[pick].label; $('tInfo').textContent = `${save.test.fps} FPS at ${save.test.res}`; $('tGpu').textContent = save.test.gpu;
  const verdict = { ultra: 'Top phone. Everything is switched on.', high: 'Strong phone. Full shadows, dust and grass.', medium: 'Good phone. Sharp picture with lighter grass and dust.', low: 'Smooth driving first. Shadows are simplified.' }; $('tSay').textContent = verdict[pick];
  await new Promise(r => { $('tOk').onclick = r; });
  $('test').classList.remove('on'); demo = false; testing = false; car.stop(); setMode(back === 'drive' ? 'drive' : 'menu');
}

/* ---------- screens ---------- */
let idx = CARS.findIndex(c => c.id === save.car);
setInterval(() => { if (mode === 'menu' && !testing && (save.fix[CARS[idx].id] || save.fit[CARS[idx].id] || /ing /.test($('go').textContent))) garage(true); }, 500); // the frame loop may end the repair first, so the button is checked too
function setMode(m) { if (inn.on) hallOpen(false); if (m !== 'drive') jobs.stop(''); if (mode === 'drive' && wreck && !hooked) { hooked = true; pay(save, 'tow', TOW, car.spec.id); } /* a dead car gets home on the hook, also when the player leaves by the menu */ crane.drop(); legs.reset(model); if (tuning) custom(false); if (shop.ride.on) shop.ride.skip(); ign.kind = startOf(car.spec); ign.lock = lockOf(car.spec); ign.lamps = ign.kind === 'key' ? .55 : .4; ign.reset(); nitro.rest(); if (m === 'drive' && mode === 'menu') car.temp = .5; if (m === 'drive' && mode !== 'drive') slow = { ms: 0, t: 0 }; if (rep.on) { rep.stop(car, life); } if (m === 'drive') rep.clear(); else if (mode === 'drive' && wreck && rep.n > 60) rep.crash = car.spec.id; tow.end(); clearTimeout(tapWait); heal(); $('toast').classList.remove('on'); orbit.idle = 9; orbit.ty = null; if (m !== 'drive' || orbit.zoom < 3) { orbit.yaw = 0; orbit.pitch = .5; } orbit.zoom = 1; vista.go = 0; inspect(false); for (const k in model.open) model.open[k] = 0; show.hazard = false; show.lights = null; if (m === 'menu') { if (inland(car.x, car.z) < 7) { car.z = shore(car.x) + 13; car.y = height(car.x, car.z); } const a = car.a; car.stop(); car.a = a; car.y = Math.max(car.y, height(car.x, car.z)); } mode = m; document.body.dataset.mode = m; input.on = false; pads.clear(); if (m === 'menu') { idx = CARS.findIndex(c => c.id === save.car); garage(); persist(); } else hud(); }
function garage(tick) { // tick: the timer refresh, which leaves an open inspection alone
  if (!tick) { want = null; custom(false); if (inspecting) inspect(false); if (document.body.classList.contains('hall')) inn.refresh(); }
  const c = CARS[idx], free = unlocked(c.id), ok = mine(c.id), empty = free && !known(c.id), deal = free && !ok && !empty ? offer(save, c.id, time.now()) : null, way = deal && ordered(save, c.id); if (!tick || !save.fix[c.id] && !save.fit[c.id]) setCar(c.id, car.spec.id !== c.id); if (tick && inspecting) { panel(); if (clean) before(true); }
  const q = tuned(c, lookOf(c.id, save.look[c.id]).t); $('repC').hidden = rep.crash !== c.id; $('cName').textContent = c.name; $('cTag').textContent = c.tag + (q.hp > c.hp ? `. ${q.stage ? STAGES[q.stage][0] : 'Tuned'}, ${q.hp} hp` : ''); ['sSpeed', 'sAcc', 'sGrip'].forEach((k, i) => $(k).style.transform = `scaleX(${q.stats[i]})`); $('cKm').textContent = f0(save.km[c.id]) + ' km driven' + (save.top[c.id] ? `, top speed ${Math.round(save.top[c.id])} km/h` : '') + (save.chests ? `. ${save.chests} time chest${save.chests > 1 ? 's' : ''}` : '');
  $('dots').innerHTML = CARS.map((k, i) => i === idx || mine(k.id) ? `<i class="${i === idx ? 'on' : ''}${mine(k.id) ? '' : ' lk'}"></i>` : '').join(''); // only what is his, and the car of the showroom he is looking at
  const left = ok ? fixLeft(c.id) : 0, fit = ok ? fitLeft(c.id) : 0, hp = Math.round(save.hp[c.id]); $('go').disabled = !free || left > 0 || fit > 0 || !!way || !!deal && deal.why === 'day'; $('go').textContent = empty ? 'Import' : way ? 'Coming ' + span(way.to - time.now()) : deal ? deal.why === 'full' ? 'Exchange' : deal.why === 'day' ? 'Tomorrow' : 'Order' : !ok ? 'Locked' : left ? 'Repairing ' + mmss(left) : fit ? 'Fitting ' + mmss(fit) : 'Drive'; if (tuning && (save.fit[c.id] || $('cuJob').dataset.on)) tuner();
  for (const b of ['chU', 'cuCh']) { $(b).hidden = !(save.chests && (left || fit)); $(b).textContent = `Finish now: use 1 of ${save.chests} time chest${save.chests > 1 ? 's' : ''}`; }
  { const s = $('shopB'), to = $('chU').hidden ? $('gos') : $('insp').parentNode; if (s.parentNode !== to) to === $('gos') ? to.insertBefore(s, $('go')) : to.append(s); } // the chest needs the room next to Drive
  $('shopB').hidden = !ok; $('insp').hidden = !ok || (hp >= 100 && !dmgOf(c.id).hits.length); $('fix').hidden = !ok || left > 0 || fit > 0 || (hp >= 100 && !dmgOf(c.id).hits.length); $('fix').textContent = `Repair (${mmss(fixTime(c.id))})`; $('sHp').style.transform = `scaleX(${left ? 1 - left / REPAIR_MS : hp / 100})`; if (ok && left && hp <= 0 && !save.wet[c.id]) model.mats.forEach(m => m.color.setScalar(clean ? 1 : burnt(repaired(c.id)))); const L = $('lock'); L.hidden = ok; $('stats').hidden = !ok && !deal; $('garB').textContent = `My garage ${save.gar.cars.length}/${placesOf(save)}`; $('garB').hidden = $('showB').hidden = !!window.DB_ALL; const own = SLOTS.includes(c.id); $('swap').hidden = own ? !ok || left > 0 || fit > 0 || hp < 100 || dmgOf(c.id).hits.length > 0 : !!save.own.own1; if (!own && !window.DB_ALL) $('swap').hidden = true; /* stands on the garage page */ $('swap').textContent = own ? 'Import another car here' : 'Import your own car'; if (empty) $('cKm').textContent = '';
  if (empty) L.innerHTML = '<p>Type the name of a real car. The game finds its size, weight, power and speed, then builds it for you.</p>'; else if (deal) L.innerHTML = `<p>${KIND[c.id][0]}. ${way ? 'It is on its way to your garage.' : deal.ok ? `${c.id in SHOW ? 'New car. ' : 'Used car. '}${priceOf(deal.price)}. Delivery takes ${waitFor(deal.wait)}.` : WHY[deal.why] + '.'}</p>`; else if (!ok) L.innerHTML = c.id === 'own2' ? row('Mercedes truck', save.km.hauler, DREAM) + `<p>Drive ${DREAM} km in the truck, then import your dream car.</p>` : c.id === 'hauler' ? row('Scorpion', save.km.scorpion, NEED_EACH) + row('Mercedes ML550', save.km.atlas, NEED_EACH) + '<p>Drive 500 km in each of these two cars.</p>' : BY[c.id] ? row(carName(BY[c.id][0]), save.km[BY[c.id][0]], BY[c.id][1]) + `<p>Drive ${BY[c.id][1]} km in the ${carName(BY[c.id][0])} to unlock it.</p>` : row('Total distance', total(), AT[c.id]) + `<p>Drive ${f0(AT[c.id])} km in any car to unlock it.</p>`;
}
const row = (n, a, b) => `<div class="pr"><span>${n}</span><b>${f0(Math.min(a, b))} / ${f0(b)} km</b><u><i style="transform:scaleX(${Math.min(1, a / b)})"></i></u></div>`;
function pickCar(d) { if (orbit.zoom > 3) toMap(false); do idx = (idx + d + CARS.length) % CARS.length; while (!mine(CARS[idx].id)); if (mine(CARS[idx].id)) { save.car = CARS[idx].id; persist(); } garage(); if (inHall(car.x, car.z)) toPlace(); }
$('map').onclick = () => toMap(!(orbit.zoom > 3 || vista.go > 1)); $('prev').onclick = () => pickCar(-1); $('next').onclick = () => pickCar(1);
$('chU').onclick = $('cuCh').onclick = speedUp;
$('fix').onclick = () => { startFix(CARS[idx].id); garage(); };
$('go').onclick = () => { const at = CARS[idx].id; if (unlocked(at) && !known(at)) { if (roomFor(at)) imp.open(at); return; } if (unlocked(at) && !mine(at)) { if (offer(save, at, time.now()).why === 'full') deals.want(at); else { deals.open(1, null, at); deals.ask('o:' + at); deals.show(); } return; } if (!mine(CARS[idx].id) || fixLeft(CARS[idx].id) || fitLeft(CARS[idx].id)) return; if (model.look !== lookKey(CARS[idx].id, shown(CARS[idx].id))) setCar(CARS[idx].id, false); save.car = CARS[idx].id; persist(); A.initAudio(); setMode('drive'); if (save.key) ign.reset(false); else { ign.reset(false); ign.start(ev()); } airUp(); ignKey(); if (!save.seen.hint) $('hint').classList.add('on'); };
/* ---------- the places: orders, showroom, scrapping ---------- */
const roomFor = id => { if (window.DB_ALL || inGarage(save, id) || places(save) > 0) return true; toast(WHY.full, 2400); deals.open(0); return false; };
const licence = new Licence({ $, save, game: __GAME__, click: () => { A.initAudio(); A.click(); }, changed: () => persist(), pick: app && app.pickPhoto ? () => app.pickPhoto() : null });
window.__pic = (st, d) => { if (st !== 'data') toast(d, 2600); else if (!licence.own(d)) toast('This picture does not work. Try another one', 2600); };
const deals = new Deals({ licence, $, save, cars: CARS, now: () => time.now(), real: () => time.real, click: () => { A.initAudio(); A.click(); }, chime: () => A.chime(), toast: t => toast(t, 2400),
  bring: () => { closeSheets(); hallOpen(false); if (roomFor('own1')) { idx = CARS.findIndex(c => c.id === 'own1'); garage(); imp.open('own1'); } },
  look: id => { closeSheets(); if (!mine(id) && unlocked(id) && known(id)) { if (inn.on && inn === yard) hallLook(yard.ids.indexOf(id) + 1); else hallOpen(true, yard, id); return; } hallOpen(false); idx = CARS.findIndex(c => c.id === id); if (mine(id)) save.car = id; garage(); if (inHall(car.x, car.z)) toPlace(); },
  changed(gone) { for (const id of gone) { delete save.fix[id]; delete save.fit[id]; save.hp[id] = 100; mend(id); } if (!mine(save.car)) save.car = home(); if (gone.length && !mine(CARS[idx].id)) idx = CARS.findIndex(c => c.id === save.car); persist(); garage(); haveChanged(); } });
/* ---------- the hangar: the player's own garage beside the runway ---------- */
const still3D = { env, cell: () => ({ low: .06, medium: .034, high: .021, ultra: .015 })[level],
  build: id => { const D = worked(id), l = worn(id), dead = save.hp[id] <= 0 && !save.wet[id]; return { key: [lookKey(id, l), D.hits.length, D.off.join(), dead, level, SLOTS.includes(id) ? JSON.stringify(save.own[id]) : ''].join('|'), make() { let m; PLAIN.on = !D.hits.length; try { m = buildCar(id, env, l); if (D.hits.length) m.rebuild(D.hits); } finally { PLAIN.on = false; } dress(m, D); for (let i = 0; i < 3; i++) swing(m, 1, true); if (dead) m.mats.forEach(q => q.color.setScalar(burnt(repaired(id)))); return [m, D]; } }; } };
const hall = new Hangar({ ...still3D, list: () => slots(save), places: () => placesOf(save), here: id => inGarage(save, id) });
const yard = new Hangar({ ...still3D, sale: true, reach: 230, label: id => [carName(id), !unlocked(id) ? 'LOCKED' : ordered(save, id) ? 'ON ITS WAY' : priceFor(id) ? f0(priceFor(id)) : 'FREE', !unlocked(id) || ordered(save, id) || !priceFor(id) ? carHp(id) : 'Scrap Metal'], list: () => deals.sale(save), places: () => MOST, here: () => true }); // the showroom of the town: whatever is not his yet stands in there
const haveChanged = () => { hall.refresh(); yard.refresh(); if (inn.on) hallCard(); };
let inn = hall; // which of the two halls is on the screen
function toPlace() { const g = garageSpot(portK(car.x)), id = CARS[idx].id, n = slots(save).indexOf(id) + 1; if (n && hall.site && inGarage(save, id)) { hall.away = id; hall.walls(); const s = hall.stood(n); put(s.x, s.z, s.a); } else put(g.x, Math.min(g.z + 6, Math.max(g.z - 18, car.z)), -Math.PI / 2); } // in the hall every car starts from its own place
let hallSure = 0, hallT = 0; const hallCar = id => CARS.find(c => c.id === id);
function hallOpen(on, which = hall, id = '') { if (on && inn.on && which !== inn) { inn.close(); inn.sel = null; } else if (on === inn.on || on && (mode !== 'menu' || tuning || testing || imp.on || doorT)) return; hallSure = 0; clearTimeout(tapWait); if (on) { inspect(false); toMap(false, true); inn = which; inn.open(); if (id) inn.look(inn.ids.indexOf(id) + 1); } else { inn.close(); R.shadowMap.needsUpdate = true; if (inHall(car.x, car.z)) toPlace(); } /* whoever came in by car stands in the lane, nose to the doors */ document.body.classList.toggle('hall', on); $('hal').inert = !on; if (on) hallCard(); }
const carHp = id => `${CARS.find(c => c.id === id).hp} hp`;
// Beside the runway stand his hangar and the workshop. Their doors open for whoever drives up. In the hangar a touch opens the garage; in the workshop the work can start as soon as the car stands still
let roomIn = true, roomWait = 0, ownLit = 0; const portShop = new Map(), shopAt = k => { let S = portShop.get(k); if (!S) portShop.set(k, S = shopSpot(k)); return S; };
const readyFx = g => { const t = R.getRenderTarget(); R.setRenderTarget(post.on ? post.a : null); try { R.compile(g, cam, scene); } finally { R.setRenderTarget(t); } };
function portDoors(dt) {
  const k = portK(car.x), s = garageSpot(k), at = { x: s.x, y: height(s.x, s.z - 25) + .02, z: s.z }, menu = mode === 'menu', say = (n, q) => { if (n && !testing) shutter(q); };
  if (ownLit) { const e = cam.matrixWorld.elements, q = Math.min(1, Math.max(0, (e[10] - .1) / .6)), n = U.uNight.value, k = ownLit * (1 - q * q * (3 - 2 * q) * (1 - .55 * n)); hemi.color.lerp(GREY.set('#e8eefc'), k); hemi.groundColor.lerp(GREY.set('#8b8378'), k); hemi.intensity += (1.55 - hemi.intensity) * k * n; sun.intensity *= 1 - Math.max(k, ownLit * n); } // inside, the light is that of the hall and neither sun nor moon shines on the floor. When the picture looks out through the doors, the day outside stays as it is; at night the hall still needs most of its own light, or the lamps would have to be so strong that every colour bursts
  say(hall.stand(scene, at, { car: { x: car.x, z: car.z, v: Math.hypot(car.vx, car.vz), id: car.spec.id }, ox: world.ox, oz: world.oz, cam, dt, hemi, night: U.uNight.value, menu }), 2.2);
  for (const h of [hall, yard]) if (h.fresh && h.near && !h.on && h.gate === 0) { h.fresh = false; readyFx(h.g); } // the effects of the cars inside are prepared while the doors are still shut, and the chip does it beside the game
  { const y = yardSpot(townK(car.x)); say(yard.stand(scene, { x: y.x, y: height(y.x, y.z - 25) + .02, z: y.z }, { car: { x: car.x, z: car.z, v: Math.hypot(car.vx, car.vz), id: car.spec.id }, ox: world.ox, oz: world.oz, cam, dt, hemi, night: U.uNight.value, menu }), 2.2); }
  say(shop.stand(scene, world.ox, world.oz, cam, menu && !room ? null : { x: car.x, z: car.z, dt, hemi }), 1.7);
  { const to = room && hall.gate + yard.gate + (shop.open || 0) > 0 && save.hp[car.spec.id] > 0 ? 1 : 0, was = ownLit; ownLit += Math.max(-dt * 1.5, Math.min(dt * 1.5, to - ownLit)); if (was || ownLit) { const c = lamplight(hemi, 1.55); if (save.hp[car.spec.id] > 0) model.mats.forEach(m => m.color.setRGB(1 + (c.r - 1) * ownLit, 1 + (c.g - 1) * ownLit, 1 + (c.b - 1) * ownLit)); } } // his own car stands under the same lamps
  harbour.stand(scene, { x: car.x, z: car.z, ox: world.ox, oz: world.oz, dt, night: U.uNight.value }); if (room && !harbour.sail) weather.mesh.visible = false;
}
function roomTick(dt) {
  const was = room, S = shop.site; room = inHall(car.x, car.z) ? { kind: 'hall' } : inYard(car.x, car.z) ? { kind: 'yard' } : S && S.port !== undefined && Math.abs(car.x - S.x) < HZ - .8 && Math.abs(car.z - S.z) < HX - .5 ? { kind: 'shop' } : harbour.near && harbour.inside(car.x, car.z) ? { kind: 'ship' } : null; if (room && room.kind === 'ship') room.box = harbour.box(car.x, car.z); else if (room) { const g = room.kind === 'yard' ? yardSpot(townK(car.x)) : garageSpot(portK(car.x)); room.box = room.kind !== 'shop' ? [g.x - 16.3, g.x + 16.3, g.z - 28, g.z + 30, 5.2] : [S.x - HZ + .5, S.x + HZ - .5, S.z - HX, S.z + HX - .7, 4.2]; }
  if (!was !== !room && mode === 'drive' && !save.view && !save.inside && !testing) { glide(); yawC = car.a; if (world.wide !== far()) origin(true); }
  const free = mode === 'drive' && !harbour.sail && !testing && !rep.on && !tow.busy && !wreck, b = $('inB'), show = free && !!room && room.kind !== 'shop'; if (b.hidden === show) b.hidden = !show; if (show) { const n = room.kind === 'yard' && !--yardN % 8 ? yard.at(car.x, car.z, 4.4, .6) : -1; if (n >= 0) yardId = yard.ids[n - 1] || ''; const t = room.kind === 'ship' ? shipText() : room.kind === 'hall' ? 'Open my garage' : yardId ? `${carName(yardId)}: ${unlocked(yardId) ? priceOf(priceFor(yardId)) : 'locked'}` : 'Open the showroom', s = b.lastElementChild; if (s.textContent !== t) s.textContent = t; if (room.kind === 'hall' && mine(car.spec.id) && Math.hypot(car.vx, car.vz) < .25) { if ((parkT += dt) > .8) { parkT = 0; park(); } } else if (Math.hypot(car.vx, car.vz) > .6) parkT = 0; } else yardId = ''; if (!room) roomIn = false; if (!free || jobs.on && jobs.st !== 'nav' && room && room.kind === 'shop') { roomWait = 0; return; }
  if (room && room.kind === 'shop' && !roomIn && Math.abs(car.z - S.z) < HX - 2 - car.geo.x1 * .5 && Math.hypot(car.vx, car.vz) < 1) { if ((roomWait += dt) > .7) { roomWait = 0; roomIn = true; if (mine(car.spec.id)) rollInShop(); else toast('This car is not yours, so nobody works on it', 2400); } } else roomWait = 0;
}
const put = (x, z, a) => { car.stop(); car.x = x; car.z = z; car.a = a; car.y = height(x, z); car.stop(); car.a = a; look0 = false; origin(); }, atGate = () => { const S = shop.site, [x, z] = toWorld(S, -HX - 13 - car.geo.x1, 0); put(x, z, S.a); }; // the place in front of the workshop's gate
function rollInShop() { freeze(); setMode('menu'); view = 1; atGate(); eye0 = null; custom(true); shopEye(-.25, .36, .82); thaw(420); }
let yardN = 1, yardId = '', parkT = 0; function park() { const n = hall.at(car.x, car.z); if (n && n <= Math.max(placesOf(save), save.gar.cars.length) && parkAt(save, car.spec.id, n)) { persist(); hall.refresh(); toast(`Place ${n} is now the place of your ${carName(car.spec.id)}`, 2600); } } // where he leaves the car, there it stays
$('inB').onclick = () => { A.initAudio(); A.click(); if (room && room.kind === 'ship') { depart(); return; } if (room && room.kind === 'yard') { const id = yardId; freeze(); setMode('menu'); view = 1; hallOpen(true, yard, id); thaw(420); return; } if (mine(car.spec.id)) park(); freeze(); setMode('menu'); view = 1; hallOpen(true); thaw(420); };
/* ---------- the harbour: a ship to each of the other games ---------- */
const aboard = () => harbour.near ? harbour.inside(car.x, car.z) : null, onSpot = () => harbour.parked(car.x, car.z, car.a, car.spec.len) && Math.hypot(car.vx, car.vz) < .4;
function shipText() { const q = aboard(), s = q && SHIPS[q.i]; return !s ? '' : !s.open ? s.name + ' opens later' : onSpot() ? 'Sail to ' + s.name : 'Park in the yellow box'; }
function depart() {
  const q = aboard(); if (!q || harbour.sail || wreck || tow.busy || mode !== 'drive') return; const s = SHIPS[q.i]; if (!s.open) { toast(`${s.name} is still being built. Its ship leaves when the game is ready`, 3200); return; }
  if (!onSpot()) { toast('Stop inside the yellow box on the deck', 2200); return; } if (jobs.on && jobs.st !== 'nav') { toast('Finish your trip first', 2200); return; }
  input.on = false; pads.clear(); car.stop(); persist(); $('sN').textContent = s.name; harbour.start(q.i); document.body.classList.add('sail');
  const id = car.spec.id, trip = ticket = { done: false }; $('sS').textContent = 'Leaving DriverLand'; // the car stays in the garage in any case: the ticket only says that it travels, and the server decides
  cloud.sail(s.game, id).then(r => { if (trip !== ticket) return; trip.done = true; if (harbour.sail) $('sS').textContent = r.ok && r.car ? `Your ${carName(id)} travels along` : NOCAR[r.why] || 'You travel without your car'; });
}
const NOCAR = { no_place: 'This car stays here. There is no place for it over there', guest: 'Your car stays here. It travels when you are signed in', signed_out: 'Your car stays here. It travels when you are signed in', offline: 'Your car stays here. It needs the internet to travel' }; let ticket = null, docked = false;
async function dockIn() { // somebody comes home from another game by ship: he stands on the quay, in the car he brought
  if (docked || testing || harbour.sail) return; docked = true; let l = null; try { l = await cloud.landing(); } catch (e) { __log('landing: ' + e.message); } docked = false; if (!l) return; const from = SHIPS.findIndex(s => s.game === l.from); if (from < 0) return;
  if (wreck || tow.busy || testing || tuning || imp.on || mode === 'drive' && jobs.on && jobs.st !== 'nav') { toast(`Your ship from ${SHIPS[from].name} is in`, 2600); return; } // never out of a trip or a repair
  const id = l.car && mine(l.car) && !fixLeft(l.car) && !fitLeft(l.car) ? l.car : mode === 'drive' ? car.spec.id : save.car, p = harbour.spot(harbK(harbNear(car.x)), from); if (fixLeft(id) > 0 || fitLeft(id) > 0) { toast(`Your ship from ${SHIPS[from].name} is in`, 2600); return; }
  freeze(); closeSheets(); hallOpen(false); if (mode !== 'drive' || car.spec.id !== id) { if (mode === 'drive') setMode('menu'); save.car = id; idx = CARS.findIndex(c => c.id === id); garage(); setMode('drive'); } put(p.x, p.z, Math.PI / 2); persist(); thaw(500); toast(`Welcome back from ${SHIPS[from].name}`, 2800);
}
function ashore() { const i = harbour.sail ? harbour.sail.i : 0, p = harbour.spot(harbour.k, i); harbour.stop(); put(p.x, p.z, Math.PI / 2); document.body.classList.remove('sail'); persist(); }
function landed() { // five seconds are over: the other game opens. Android allows it, because the player has just asked for it and this game is in front
  const s = SHIPS[harbour.sail.i]; persist(); let ok = false; try { ok = !!(app && app[s.app] && app[s.app]()); } catch (e) { __log('ship: ' + e.message); } freeze(); ashore(); thaw(500); if (ok) { toast('Welcome back to the harbour', 2600); return; }
  $('lT').textContent = `${s.name} is not installed on this device. You can get it in the store.`; $('left').hidden = false;
}
$('lS').onclick = () => { $('left').hidden = true; location.href = 'https://www.mrbali83.eu/store/'; }; $('lB').onclick = () => { $('left').hidden = true; };
function hallLook(n) { hallSure = 0; inn.look(n); hallCard(); }
function hallTick(dt) { inn.tick(dt); if ((hallT += dt) > .25) { hallT = 0; hallCard(); } }
function hallCard() { // what stands on the card below: the touched place, or the whole garage
  const s = inn.sel, id = s && s.id, n = placesOf(save), sale = inn === yard, b = (a, t, c = 'sec', off = false) => `<button class="${c}" data-a="${a}"${off ? ' disabled' : ''}>${t}</button>`, w = id && ordered(save, id); $('hT').textContent = sale ? 'Showroom' : 'My garage'; $('hM').textContent = sale ? 'free places' : 'places'; $('hN').textContent = sale ? places(save) : `${save.gar.cars.length}/${n}`; $('hS').textContent = f0(save.scrap); let t, sub, k;
  if (sale) {
    const o = id && offer(save, id, time.now()), p = id && priceFor(id); if (!id) { const l = inn.todo.length; t = 'Showroom'; sub = l ? `The cars are rolling in, ${l} to go` : yard.ids.length ? `${yard.ids.length} cars you do not own. Touch one` : 'You own every car there is'; k = b('show', 'List') + b('mine', 'My garage'); }
    else if (w) { t = carName(id); sub = `Ordered. It arrives in your garage in ${span(w.to - time.now())}`; k = b('undo', hallSure ? 'Yes, cancel' : 'Cancel order') + b(hallSure ? 'no' : 'all', hallSure ? 'Keep it' : 'Look around'); }
    else if (hallSure) { t = `Order the ${carName(id)}?`; sub = `${p ? `You pay ${f0(p)} Scrap Metal.` : 'It is free.'} It arrives in ${waitFor(o.wait)}`; k = b('no', 'Not now') + b('order', 'Yes, order it', 'big'); }
    else { t = carName(id); sub = deals.brief(id) + (o.ok ? `. Delivery ${waitFor(o.wait)}` : o.why === 'locked' ? '. Locked, more km unlock it' : `. ${WHY[o.why]}`); k = b('show', 'Details') + (o.why === 'full' ? b('trade', 'Exchange', 'big') : b('order', p ? `Order, ${f0(p)}` : 'Order, free', 'big', !o.ok)); }
  }
  else if (!s) { t = 'My garage'; const l = hall.todo.length; sub = l ? `Your cars are rolling in, ${l} to go` : save.gar.cars.length ? 'Touch a car. Drag to look around' : 'No car yet. You drive a Yugo on loan'; k = b('list', 'List') + b('show', 'Showroom'); }
  else if (w) { t = carName(id); sub = `Place ${s.n}. Arrives in ${span(w.to - time.now())}`; k = b('list', 'List') + b('show', 'Showroom'); }
  else if (id) { t = carName(id); sub = `Place ${s.n}. ${deals.about(id)}`; k = b('swap', 'Exchange') + b('take', 'Choose', 'big'); }
  else if (s.n <= n) { t = `Place ${s.n} is free`; sub = 'Room for one more car'; k = b('all', 'Look around') + b('show', 'Showroom', 'big'); }
  else { const miss = SLOT - save.scrap; t = `Add place ${n + 1}`; sub = miss > 0 ? `${f0(SLOT)} scrap. You need ${f0(miss)} more` : hallSure ? 'Yours for good. Sure?' : `${f0(SLOT)} scrap, yours for good`; k = b('all', hallSure ? 'Not now' : 'Look around') + b('buy', hallSure ? `Pay ${f0(SLOT)}` : 'Buy it', 'big', miss > 0); }
  const h = `<b>${t}</b><small>${sub}</small><div class="two">${k}</div>`; if (hallCard.was !== h) { hallCard.was = h; $('hC').innerHTML = h; }
}
$('hC').onclick = e => { const q = e.target.closest('button'), s = inn.sel; if (!q) return; A.initAudio(); A.click(); const a = q.dataset.a, calm = hallSure && performance.now() - hallSure > 450;
  if (inn === yard) { const id = s && s.id; if (a === 'show') deals.open(1, null, id || ''); else if (a === 'mine') hallOpen(true, hall); else if (a === 'all') hallLook(0); else if (a === 'trade') deals.want(id); else if (a === 'no') { hallSure = 0; hallCard(); } else if (a === 'order' || a === 'undo') { if (!hallSure) hallSure = performance.now(); else if (calm) { hallSure = 0; if (a === 'undo') deals.act('cancel', id); else if (deals.order(id)) A.chime(); } hallCard(); } return; }
  if (a === 'list') deals.open(0); else if (a === 'show') hallOpen(true, yard); else if (a === 'all') hallLook(0); else if (a === 'swap') deals.open(1, { old: s.id, id: '' }); else if (a === 'take') deals.h.look(s.id);
  else if (a === 'buy') { if (!hallSure) hallSure = performance.now(); else if (performance.now() - hallSure > 450) { hallSure = 0; const to = placesOf(save) + 1; if (buySlot(save)) { A.chime(); toast(`Place ${to} is yours`, 2400); persist(); garage(); hall.refresh(); hallLook(to); } } hallCard(); } };
for (const [b, d] of [['hP', -1], ['hR', 1]]) $(b).onclick = () => { A.initAudio(); A.click(); const l = inn === yard ? yard.ids.map((_, i) => i + 1) : Array.from({ length: Math.max(hall.ids.length, Math.min(MOST, placesOf(save) + 1)) }, (_, i) => i + 1).filter(n => n <= MOST || hall.ids[n - 1]), i = inn.sel ? l.indexOf(inn.sel.n) : d > 0 ? -1 : 0; if (l.length) hallLook(l[(i + d + l.length) % l.length]); };
$('hX').onclick = () => { A.initAudio(); A.click(); hallOpen(false); };
$('garB').onclick = () => { A.initAudio(); A.click(); hallOpen(true); }; $('showB').onclick = () => { A.initAudio(); A.click(); hallOpen(true, yard); }; addEventListener('resize', () => { if (deals.on && deals.tab === 2) licence.draw(); }); $('gClose').onclick = () => closeSheets();
function delivery() { // once a second: whatever is due rolls in, also in the middle of a drive
  if (window.DB_ALL) return; const l = arrive(save, time.now()); if (l.length) { persist(); haveChanged(); $('uTop').textContent = 'Delivered'; $('uName').textContent = l.map(id => CARS.find(c => c.id === id).name).join(' + '); $('uSub').textContent = l.length > 1 ? 'They are in your garage.' : 'It is in your garage.'; $('unlock').classList.add('on'); A.chime(); clearTimeout(showUnlock.t); showUnlock.t = setTimeout(() => $('unlock').classList.remove('on'), 6500); }
  if (mode === 'menu' && !testing && !imp.on && !tuning && !inspecting && (l.length || ordered(save, CARS[idx].id))) garage(true); if (deals.on && !deals.sure) deals.show();
}
setInterval(delivery, 1000); time.sync().then(delivery); setInterval(() => { if (!document.hidden && (save.gar.orders.length || deals.on)) time.sync(); }, 60000);
/* ---------- damage inspection ---------- */
let inspecting = false, clean = false, tuning = false; const shop = new Workshop(env, m => slim(m));
/* ---------- import a real car ---------- */
function putOwn(id, d) { setOwn(id, d); delete hoods[id]; if (pits[id]) { pits[id].show(false); delete pits[id]; } sitCar = null; const i = CARS.findIndex(c => c.id === id); if (i >= 0 && CARS[idx].id !== id) idx = i; }
imp = importer({ click: () => { A.initAudio(); A.click(); },
  show(id, d) { putOwn(id, d); want = { id, l: lookOf(id, null) }; setCar(id, true); look2(1.02 - .25, .5, .9); },
  undo(id) { want = null; putOwn(id, save.own[id] || null); garage(); },
  take(id, d) { want = null; for (const k of ['look', 'fit', 'fix', 'top', 'best']) delete save[k][id]; d.key = newKey(); save.own[id] = d; if (!inGarage(save, id)) { save.gar.orders = save.gar.orders.filter(o => o.id !== id); save.gar.cars.push(id); slots(save); } save.hp[id] = 100; save.fuel[id] = 1; putOwn(id, d); mend(id); save.car = id; persist(); garage(); A.chime(); toast(d.n + ' is in your garage', 2400); },
});
$('swap').onclick = () => { A.initAudio(); A.click(); const id = SLOTS.includes(CARS[idx].id) ? CARS[idx].id : 'own1'; if (CARS[idx].id !== id) { idx = CARS.findIndex(c => c.id === id); garage(); } imp.open(id); };
/* ---------- customise: paint, overland gear, rims ---------- */
function custom(on) {
  const id = CARS[idx].id; if (on && (!mine(id) || mode !== 'menu' || imp.on)) return; if (on === tuning) return; tuning = on; document.body.classList.toggle('cust', on); if (!on) { orbit.ty = null; orbit.idle = 0; if (want) { want = null; remount(); } return; }
  shop.build({ id, long: (model.geo.x1 - model.geo.x0) }); tuner(); look2(1.02 + (inspecting ? 0 : -.25), .36, .82); R.shadowMap.needsUpdate = true;
}
// To the workshop and back without a cut: the last picture lies on top and melts away while the car, in the same place of the picture, already rolls on
const melt = $('melt'); let doorT = 0; function freeze() { if (!melt.hidden && melt.style.opacity === '1') return; draw(); melt.width = canvas.width; melt.height = canvas.height; melt.getContext('2d').drawImage(canvas, 0, 0); melt.hidden = false; melt.style.transition = 'none'; melt.style.opacity = '1'; }
function thaw(ms) { clearTimeout(doorT); doorT = setTimeout(() => { melt.style.transition = `opacity ${ms}ms`; melt.style.opacity = '0'; doorT = setTimeout(() => { melt.hidden = true; doorT = 0; }, ms + 40); }, 60); } // a moment later, when the new picture is there
const shopEye = (yaw, pitch, zoom) => Object.assign(orbit, { yaw, pitch, zoom, ty: null, idle: 0 }), ahead = () => { const a = Math.atan2(cam.position.z + world.oz - car.z, cam.position.x + world.ox - car.x) - car.a; return [Math.cos(a), Math.hypot(cam.position.x + world.ox - car.x, cam.position.z + world.oz - car.z)]; };
let eye0 = null, shopWait = false; function goShop(on) {
  const id = CARS[idx].id; if (doorT || shop.ride.on || on === tuning || on && (!mine(id) || mode !== 'menu' || imp.on)) return; A.initAudio(); if (on && (vista.go || vista.t > .02)) { if (vista.go !== 1) toMap(false); shopWait = true; return; } // from the map we first come down to the car
  shopWait = false; if (save.fit[id]) { freeze(); custom(on); if (on) shopEye(-.25, .36, .82); thaw(400); return; } // somebody is working on it, so it stays where it is
  document.body.classList.add('drivein'); if (on && atPort()) { place(false); if (!shop.canGo(car) || room) { freeze(); atGate(); eye0 = null; shopEye(.6, .4, 1); custom(true); shop.half = (model.geo.x1 - model.geo.x0) / 2; draw(); thaw(300); } }
  if (on) { eye0 = { yaw: orbit.yaw, pitch: orbit.pitch, zoom: orbit.zoom }; custom(true); if (!shop.canGo(car) || eyeIn()) place(false); if (shop.fresh) drawShop(); shopEye(eye0.yaw, eye0.pitch, eye0.zoom); } else { if (want) { want = null; remount(); } /* what was not fitted stays in there */ if (Math.cos(1.02 + orbit.yaw) < .25) shopEye(-.25, .36, .82); if (!shop.canGo(car)) place(false); }
  shop.enter(!on, car); shop.ride.tick(0);
}
shop.ride.swap = out => { if (!out) shopEye(-.25, .36, .82); else if (eye0) shopEye(eye0.yaw, eye0.pitch, eye0.zoom); else shopEye(0, .5, 1); };
shop.ride.done = out => { if (!tuning) { document.body.classList.remove('drivein'); return; } if (out) custom(false); document.body.classList.remove('drivein'); if (!out) look2(1.02 + (inspecting ? 0 : -.25), .36, .82); }; // in there closer to the car, and the cards come in
// The house has its place near the parked car. It is put up and taken away only where the camera does not look, and it stays there while you drive around it.
const siteF = new THREE.Frustum(), siteM = new THREE.Matrix4(), siteB = new THREE.Sphere(); let siteN = 0;
const seesSite = (x, z) => siteF.setFromProjectionMatrix(siteM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)).intersectsSphere(siteB.set(X.set(x - world.ox, height(x, z) + 3, z - world.oz), 15));
function setSite(S) { shop.site = world.site = S; setPad(S); setOrigin(world.ox, world.oz); if (world.cc) world.refill(...world.cc); }
const eyeAt = () => ({ x: cam.position.x + world.ox, z: cam.position.z + world.oz }), eyeIn = () => { const e = eyeAt(); return !!shop.site && inHouse(shop.site, e.x, e.z, 1.5); };
const atPort = () => inPort(car.x, car.z);
function place(unseen) { if (atPort()) { const k = portK(car.x); if (shop.site !== shopAt(k)) setSite(shopAt(k)); return; } const S = findSite(car, shop.half, seesSite, eyeAt()); if (!S || unseen && seesSite(S.x, S.z)) return; setSite(S); }
function siteTick() {
  if (++siteN % 12 || shop.ride.on || tuning || !shop.scene && !(mode === 'drive' && Math.abs(portNear(car.x) - car.x) < 700) || testing || rep.on) return; const S = shop.site; if (Math.abs(portNear(car.x) - car.x) < 700 && (atPort() || mode === 'drive')) { const P = shopAt(portK(car.x)); if (S !== P && (atPort() || !S || Math.hypot(S.x - car.x, S.z - car.z) > 260)) { if (!shop.scene) shop.build({ id: car.spec.id, long: model.geo.x1 - model.geo.x0 }); setSite(P); } if (mode === 'drive' || atPort()) return; } if (mode !== 'menu') { if (S && Math.hypot(S.x - car.x, S.z - car.z) > 260) setSite(null); return; }
  if (vista.t > .02 || view < .99 || orbit.idle < .3 || shop.canGo(car)) return; if (S && seesSite(S.x, S.z)) return; place(true);
}
const skipRide = () => { if (!shop.ride.on || doorT) return; freeze(); shop.ride.skip(); thaw(260); };
$('shopB').onclick = () => goShop(true); $('dskip').onclick = skipRide;
// built and drawn once while the garage is idle, so that the phone does not stop for it at the press
let shopIdle = 0, dig = 0; function shopReady(dt) { const id = CARS[idx].id; if (mode === 'menu' && !tuning && !doorT && orbit.idle > .4 && (dig += dt) > .4) { dig = 0; A.prepare(); } if (tuning || mode !== 'menu' || shop.ready === id || doorT || vista.t > .02 || orbit.idle < .4) { shopIdle = 0; return; } if ((shopIdle += dt) < .5) return; shop.ready = id; shop.build({ id, long: model.geo.x1 - model.geo.x0 }); if (shop.fresh) { drawShop(); draw(); } }
const rimArt = i => { // a small picture of the rim, drawn from the same numbers
  const [, c, sp, x = {}] = RIMS[i], T = Math.PI * 2, P = (a, r) => `${(20 + Math.cos(a) * r).toFixed(1)} ${(20 + Math.sin(a) * r).toFixed(1)}`, L = [], ln = (a, r0, b, r1, w) => L.push(`<path d="M${P(a, r0)}L${P(b, r1)}" stroke-width="${w}"/>`), col = c || '#b9bec3', light = col === '#1d1e22' || col === '#1b1c20' ? '#83888e' : col;
  if (x.fill === 'mesh') for (let k = 0; k < 14; k++) for (const q of [-.5, .5]) ln(k / 14 * T, 5, k / 14 * T + q, 16, 1.2); else if (x.fill === 'turbine') for (let k = 0; k < 14; k++) ln(k / 14 * T, 5, k / 14 * T + .6, 16, 1.7); else if (x.steel) for (let k = 0; k < 8; k++) L.push(`<circle cx="${20 + Math.cos(k / 8 * T) * 11}" cy="${20 + Math.sin(k / 8 * T) * 11}" r="1.700"/>`); else if (!i) L.push('<path d="M12 20h16M20 12v16" stroke-width="2"/>'); else { const n = x.fill === 'dish' ? 5 : x.fill === 'lock' ? 8 : sp[0], w = Math.max(1, 26 / n * (1.15 - (sp ? sp[1] : .7))); for (let k = 0; k < n; k++) if (x.cut || x.fill === 'vee') for (const q of [-.16, .16]) ln(k / n * T + q * 1.8, 4, k / n * T + q, 16, 1.4); else ln(k / n * T, 4, k / n * T, x.fill === 'dish' ? 11 : 16, w); if (x.fill === 'dish') L.push('<circle cx="20" cy="20" r="11.500" stroke-width="1.200"/>'); if (x.fill === 'lock') L.push('<circle cx="20" cy="20" r="15.500" stroke-width="2.600" stroke-dasharray="1.500 4.600" stroke="#d9dcdf"/>'); }
  return `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18.500" fill="#141416"/><g fill="none" stroke="${light}" stroke-linecap="round"><circle cx="20" cy="20" r="16" stroke-width="1.700"/>${L.join('')}</g><circle cx="20" cy="20" r="4" fill="${light}"/></svg>`;
};
function tuner() {
  const id = CARS[idx].id, l = shown(id), stock = STOCK[id][0], f = save.fit[id], todo = fitSteps(worn(id), l), busy = !f && fixLeft(id) > 0; $('cuJob').dataset.on = f ? 1 : ''; $('cuJob').hidden = !f; $('cuOpt').hidden = !!f; $('cuFit').hidden = !!f || !todo.length; $('cuFit').disabled = busy;
  $('cuName').textContent = CARS[idx].name;
  $('cuFit').textContent = busy ? 'First the repair, then this' : `Fit ${todo.length === 1 ? 'it' : todo.length + ' changes'}, ${mmss(todo.length * STEP_MS)}`; if (f) { const s = progress(f, Date.now()); $('cuJob').querySelector('b').textContent = stepName(f.q[0], id); $('cuJob').querySelector('span').textContent = mmss(s.left - (f.q.length - 1) * STEP_MS); $('cuJob').querySelector('i').style.transform = `scaleX(${s.p})`; $('cuNext').textContent = f.q.length > 1 ? 'Then: ' + f.q.slice(1).map(s => stepName(s, id)).join('. ') : ''; return; }
  $('cuGear').hidden = !!CARS[idx].own && ['van', 'bus', 'digger'].includes(CARS[idx].own.b); $('cuGear').setAttribute('aria-checked', l.g); $('cuGear').firstChild.textContent = HOMES.includes(id) ? 'Mobile home for 12' : 'Overland gear'; $('cuAux').hidden = !isTruck(id); $('cuAux').setAttribute('aria-checked', !!l.a); { const own = !!SNORK[id] && l.g, E = isEV(id), q = $('cuSno').firstChild; $('cuSno').setAttribute('aria-checked', own || !!l.n); $('cuSno').disabled = own; q.firstChild.textContent = E ? 'Sealed for deep water' : 'Snorkel'; q.lastChild.textContent = own ? 'Part of the overland gear. Floods only when water reaches its top' : (E ? 'Floods only when water covers the roof. The sea cools the ' : 'Floods only when water reaches its top. The sea cools the ') + (E ? 'motor' : 'engine'); }
  const pal = (to, say, stock, now) => { $(to).innerHTML = [['Original', '', stock], ...PAINTS.map(([n, c]) => [n, c, c])].map(([n, c, s]) => `<button data-c="${c}" aria-label="${n}" aria-pressed="${now === c}" style="background:${s}"></button>`).join(''); $(say).textContent = now ? PAINTS.find(p => p[1] === now)[0] : 'Original'; }; pal('cuCol', 'cuNow', stock, l.c); $('cuBox').hidden = !(HOMES.includes(id) && l.g); pal('cuColB', 'cuNowB', '#d8d3bd', l.b || '');
  $('cuRim').innerHTML = RIMS.map(([n], i) => `<button data-i="${i}" class="${l.r === i ? 'on' : ''}">${rimArt(i)}<span>${n}</span></button>`).join(''); $('cuColR').innerHTML = [['Original', '', RIMS[l.r][1] || '#8d9196'], ...RIMC.map(([n, c]) => [n, c, c])].map(([n, c, s]) => `<button data-c="${c}" aria-label="${n}" aria-pressed="${(l.q || '') === c}" style="background:${s}"></button>`).join(''); $('cuNowR').textContent = l.q ? RIMC.find(p => p[1] === l.q)[0] : 'Original'; $('cuTyre').innerHTML = TYRES.map(([n], i) => `<button data-i="${i}" class="${(l.y || 0) === i ? 'on' : ''}">${n}</button>`).join(''); $('cuGrip').textContent = TYRES[l.y || 0][1] + '.';
  $('cuLogo').hidden = $('cuLogoH').hidden = id === 'scorpion' || !!CARS[idx].own && CARS[idx].own.b === 'digger'; /* nothing flat enough on the side */ $('cuLogo').innerHTML = ['None', 'Small', 'Big'].map((n, i) => `<button data-i="${i}" class="${(l.d || 0) === i ? 'on' : ''}">${n}</button>`).join(''); logoPick.show(!$('cuLogo').hidden && l.d ? l.f || 'logo' : null);
  $('cuSize').innerHTML = ['Standard', 'Bigger', 'Biggest'].map((n, i) => `<button data-i="${i}" class="${l.s === i ? 'on' : ''}">${n}</button>`).join('');
  { const s = (el, on, show, a, t) => { $(el).hidden = !show; $(el).setAttribute('aria-checked', !!on); $(el).firstChild.firstChild.textContent = a; $(el).firstChild.lastChild.textContent = t; }; s('cuNos', l.x, petrol(id), 'Nitro', `Two seconds of extra power. ${two() ? 'Press the gas twice quickly' : 'Tap, then press and hold'}. Gas stations refill it. Too much of it blows the engine`); s('cuPla', l.p, PLATES[id], PLATES[id] || '', 'Number plate, front and back'); }
  const q = tuned(CARS[idx], l.t); $('cuHp').textContent = l.t ? `${CARS[idx].hp} to ${q.hp} hp` : `${q.hp} hp`; $('cuStage').innerHTML = STAGES.map(([n, t], i) => `<button data-t="${t}" class="${l.t === t ? 'on' : ''}">${n}</button>`).join(''); $('cuSay').textContent = (STAGES.find(q => q[1] === l.t) || ['', 0, 'Your own mix of parts'])[2] + '.' + (l.t ? ` ${isEV(id) ? 'Power use' : 'Fuel use'} +${Math.round((q.thirst - 1) * 100)}%, same ${isEV(id) ? 'battery' : 'tank'}.` : ''); $('cuTune').innerHTML = TUNE.map(([n, b, p, t]) => `<button class="sw" data-b="${b}" role="switch" aria-checked="${!!(l.t & b)}"><span>${n === 'Turbo' && (CARS[idx].motor.turbo || CARS[idx].motor.clat) ? 'Bigger turbo' : n}<small>+${Math.round(p * 100)}% power. ${t}</small></span><i></i></button>`).join('');
}
function restyle(o) { const id = CARS[idx].id; if (save.fit[id]) return; want = { id, l: lookOf(id, { ...shown(id), ...o }) }; remount(); A.click(); tuner(); }
$('cuFit').onclick = () => { const id = CARS[idx].id, q = fitSteps(worn(id), shown(id)); if (!q.length || save.fit[id] || fixLeft(id)) return; want = null; save.fit[id] = { at: Date.now() + q.length * STEP_MS, q }; persist(); A.click(); remount(); tuner(); garage(true); };
$('cuStop').onclick = () => { delete save.fit[CARS[idx].id]; persist(); remount(); tuner(); garage(true); };
$('cuCol').onclick = e => { const b = e.target.closest('button'); if (b) restyle({ c: b.dataset.c }); }; $('cuColB').onclick = e => { const b = e.target.closest('button'); if (b) restyle({ b: b.dataset.c }); }; const atRim = o => { restyle(o); look2(.95, .16, .62); }; $('cuRim').onclick = e => { const b = e.target.closest('button'); if (b) atRim({ r: +b.dataset.i }); }; $('cuColR').onclick = e => { const b = e.target.closest('button'); if (b) atRim({ q: b.dataset.c }); }; $('cuTyre').onclick = e => { const b = e.target.closest('button'); if (b) atRim({ y: +b.dataset.i }); }; $('cuSize').onclick = e => { const b = e.target.closest('button'); if (b) atRim({ s: +b.dataset.i }); }; $('cuLogo').onclick = e => { const b = e.target.closest('button'); if (b) { restyle({ d: +b.dataset.i }); if (+b.dataset.i) look2(1.25, .22, .8); } }; const logoPick = new LogoPick($, f => { restyle({ f }); look2(1.25, .22, .8); });
$('cuStage').onclick = e => { const b = e.target.closest('button'); if (b) restyle({ t: +b.dataset.t }); }; $('cuTune').onclick = e => { const b = e.target.closest('button'); if (b) restyle({ t: shown(CARS[idx].id).t ^ +b.dataset.b }); };
$('cuGear').onclick = () => restyle({ g: !shown(CARS[idx].id).g }); $('cuAux').onclick = () => restyle({ a: !shown(CARS[idx].id).a }); $('cuSno').onclick = () => restyle({ n: !shown(CARS[idx].id).n }); $('cuNos').onclick = () => restyle({ x: !shown(CARS[idx].id).x }); $('cuPla').onclick = () => restyle({ p: !shown(CARS[idx].id).p }); $('cuClose').onclick = () => goShop(false); $('cuOrig').onclick = () => restyle({ c: '', g: !!STOCK[CARS[idx].id][1], r: 0, q: '', s: 0, y: 0, t: 0, a: false, n: false, x: false, p: true, d: 0, f: 'logo', ...(HOMES.includes(CARS[idx].id) ? { b: '' } : {}) });
function inspect(on) {
  inspecting = on; document.body.classList.toggle('insp', on); if (!on) { if (clean) before(false); orbit.ty = null; orbit.idle = 0; return; }
  panel(true); look2(1.02, .5, .82);
}
let panT = 0, panDown = false; $('iList').addEventListener('pointerdown', () => { panDown = true; }); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { setTimeout(() => { panDown = false; }, 60); });
function panel(open) {
  const id = car.spec.id, left = fixLeft(id); if (left) { job = worked(id); $('iPct').textContent = `${Math.floor(job.p * 100)}% repaired`; $('iNow').textContent = `${job.now}, ${mmss(left)} left`; } else { job = null; $('iNow').textContent = ''; }
  if (!open && left && (panDown || performance.now() - panT < 2000)) return; panT = performance.now(); // a list that changes under the finger would lose the tap
  const D = left ? job : dmgOf(id), hp = Math.round(save.hp[id]), L = []; for (const n in PARTS) { const v = D.z[n] || 0, off = D.off.includes(n); if (v > .04 || off) L.push([n === 'doorBR' && model.cab ? 'Cabin door' : n === 'doorBL' && model.aft ? 'Back door' : PARTS[n], off ? 1 : Math.min(1, v), off ? n.startsWith('win') || n.startsWith('lamp') || n.startsWith('tail') ? 'Broken' : 'Lost' : v > .9 ? 'Severe' : v > .5 ? 'Heavy' : v > .25 ? 'Dented' : 'Scratched', n]); }
  L.sort((a, b) => b[1] - a[1]); const m = mechList(D.mech), M = Object.keys(MECH).map(k => [MECH[k], m[k], m[k] < .04 ? 'Good' : m[k] < .3 ? 'Worn' : m[k] < .65 ? 'Damaged' : 'Failing', k]);
  const li = ([n, v, t, k]) => `<button data-k="${k}"><span>${n}</span><b>${t}</b><u><i style="transform:scaleX(${Math.max(.02, v)});background:${v > .65 ? '#ff5a3c' : v > .3 ? '#ffb648' : '#8fd17a'}"></i></u></button>`;
  if (!left) $('iPct').textContent = `${100 - hp}% damaged`; const top = $('iList').scrollTop; $('iList').innerHTML = `<h3>Bodywork</h3>${L.length ? L.map(li).join('') : '<p>No marks on it.</p>'}<h3>Mechanical</h3>${M.map(li).join('')}`; $('iBA').hidden = !D.hits.length && !clean; $('iList').scrollTop = open ? 0 : top;
}
const look2 = (world0, p, z) => { orbit.ty = world0 - 1.02; orbit.tp = p; orbit.tz = z; };
function before(v) { clean = v; const D = seen(); model.rebuild(v ? [] : D.hits); dress(model, D, v); $('iBA').textContent = v ? 'Show damage' : 'Show it undamaged'; $('iBA').setAttribute('aria-pressed', v); }
const VIEWS = { bumperF: [0, .25], hood: [.25, .75], winF: [.2, .5], lampL: [-.45, .25], lampR: [.45, .25], fendFL: [-.8, .3], fendFR: [.8, .3], bumperR: [Math.PI, .25], boot: [Math.PI, .6], winB: [Math.PI, .5], tailL: [-2.7, .25], tailR: [2.7, .25], fendRL: [-2.3, .3], fendRR: [2.3, .3], doorL: [-1.57, .25], mirrorL: [-1.2, .3], winL: [-1.57, .35], doorR: [1.57, .25], mirrorR: [1.2, .3], winR: [1.57, .35], doorBL: [-1.8, .25], doorBR: [1.8, .25], roof: [.8, 1.1], wheelFL: [-.9, .15], wheelFR: [.9, .15], wheelRL: [-2.2, .15], wheelRR: [2.2, .15], engine: [.2, .8], rad: [0, .3], steer: [.5, .2], align: [.3, .15], susp: [1.2, .12], tyre: [1.2, .12], brake: [1.2, .12], trans: [2.4, .2] };
$('insp').onclick = () => inspect(true); $('iClose').onclick = () => inspect(false); $('iBA').onclick = () => before(!clean); $('iList').onclick = e => { const b = e.target.closest('button'); if (!b) return; const v = VIEWS[b.dataset.k]; if (v) look2(v[0], v[1], .58); };
/* ---------- drive with friends ---------- */
const flat = g => { const m = new THREE.Mesh(blob.geometry, blob.material); m.renderOrder = blob.renderOrder; return m; };
function nextTo(x, z, f) { // put my car on open ground close to a friend
  car.stop(); car.x = x; car.z = z; car.y = height(x, z); origin(true); const R = Math.max(car.x1, -car.x0), near = world.cols.concat(pals.cols, planes.cols, f.col).filter(c => Math.hypot(c.x - x, c.z - z) < 70); let at = null;
  for (const even of [true, false]) for (let d = 7; d < 34 && !at; d += 2) for (let i = 0; i < 14 && !at; i++) { const a = i * Math.PI / 7 + d, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (inland(X, Z) > 8 && near.every(c => Math.hypot(c.x - X, c.z - Z) > c.r + R + .5) && (!even || car.flat(X, Z, R))) at = [X, Z]; }
  car.upright(at || [x, Math.max(z, shore(x) + 13)]); origin(true); rep.clear(); world.lastCam && world.lastCam.set(1e9, 0, 0); persist();
}
pals = new Friends({ slim, scene, world, dust, env, car, toast, spot: nextTo, idle: () => mode === 'menu' && !testing && !rep.on, night: () => U.uNight.value, eye: () => cam.position, shine: () => shineEnv, flat: () => !R.shadowMap.enabled, shade: flat, much: () => (Q.dust / 1100 * .6 + .4) * (1 - .88 * Math.max(weather.wet, weather.white)),
  honk: (on, f, loud) => A.honk(on && loud > .02 ? HORN[f.id] || HORN.astra : null, f, loud),
  me: () => { const id = mine(car.spec.id) && !imp.on ? car.spec.id : save.car, paused = $('settings').classList.contains('on') || $('nvs').classList.contains('on') || document.hidden; return { name: save.nick || 'Driver', car: id, own: save.own[id], look: save.look[id], D: dmgOf(id), flags: (car.brake > .15 && Math.hypot(car.vx, car.vz) > 1 ? FLAG.brake : 0) | ((show.lights ?? U.uNight.value > .15) ? FLAG.lights : 0) | (show.hazard ? FLAG.hazard : 0) | (show.aux && model.auxMat ? FLAG.aux : 0) | (legs.want ? FLAG.legs : 0) | (car.rev ? FLAG.back : 0) | (turnL.on < 0 ? FLAG.left : turnL.on > 0 ? FLAG.right : 0) | (show.high ? FLAG.high : 0) | (A.honking() ? FLAG.horn : 0) | FLAG.open.reduce((a, [k, b]) => a | (model.open[k] ? b : 0), 0) | (wreck && !flood.on ? FLAG.wreck : 0) | (mode === 'menu' ? FLAG.garage : 0) | (paused || testing || rep.on ? FLAG.away : 0) }; },
  share: () => { const w = weather.target(save.weather), a = v => Math.round(Math.min(1, Math.max(0, v || 0)) * 100) / 100; return [Math.round(clock * 1e4) / 1e4, a(w.cloud), a(w.rain), a(w.snow), a(w.fog), a(w.wind), a(w.storm), a(w.sand)]; },
  follow: s => { if (!s) { heaven = null; weather.room = null; return; } const was = heaven; heaven = { clock: s.clock, run: was ? Math.abs(s.clock - was.told) > .004 : false, told: s.clock }; const [cloud, rain, snow, fog, wind, storm, sand] = s.w; weather.room = { cloud, rain, snow, fog, wind, storm, sand }; },
  lost: (f, l) => { const o = f.out, v = o.v || [0, 0, 0]; fly(l, 6, f.model, { q: f.model.root.quaternion, ref: t => t.set(...o.p), vx: v[0], vz: v[2], a: Math.atan2(v[2], v[0]) }); const [x, y, z] = o.p; if (Math.hypot(x - car.x, z - car.z) < 120) debris.sparks(24, x, y + .6, z, v[0] * .5, v[2] * .5, 13); },
  boom: (x, y, z, f) => { const j = () => Math.random() - .5, d = Math.hypot(x - car.x, z - car.z); for (let i = 0; i < 30; i++) dust.emit(x + j() * 2, y + .9, z + j() * 2, j() * 14, 2 + Math.random() * 7, j() * 14, 1.2, 4 + Math.random() * 3, 1 + Math.random() * .7, 1, 3); if (d < 90 && mode === 'drive') { A.boom(); shake = Math.max(shake, 1 - d / 90); } toast(f.name + ' is totaled', 1800); },
  changed: () => ride(),
}, { url: STORE, key: KEY, prefix: 'driverbro' });
let fresh4all = false, joinT = 0, toMain = false; const lobby = new Lobby({ url: STORE, key: KEY, topic: 'driverbro-open-1', want: () => !document.hidden && $('ride').classList.contains('on') && !pals.on, mine: () => pals.ad, more: d => { const c = !SLOTS.includes(d.car) && CARS.find(c => c.id === d.car); return c || SLOTS.includes(d.car) ? { car: c ? c.name : 'Imported car' } : null; }, changed: () => ride() });
const common = commonLobby({ url: STORE, key: KEY, game: 'driver', want: () => !document.hidden && $('ride').classList.contains('on') && !pals.on, mine: () => { const a = pals.ad; return a && { v: 1, code: a.code, n: a.n, max: 4, name: nice(a.name), at: (CARS.find(c => c.id === a.car && !SLOTS.includes(a.car)) || { name: 'Imported car' }).name }; }, changed: () => ride() }); // open rooms of ZombieLand and ScrapLand
function enterRoom(code) { // a room from the list, or one that another of our games sent us to
  nick(); pals.came = toMain = true; pals.enter(code); clearTimeout(joinT); joinT = setTimeout(() => { if (pals.on && pals.room.code === code && !pals.all.size) { pals.leave(); pals.why = 'That room has just closed.'; ride(); } }, 9000); ride();
}
let went = ''; function openOther(g) { // that game opens and goes into the room by itself
  persist(); let ok = false; try { ok = !!(app && app.openLink && app.openLink(joinLink(g.game, g.code))); } catch (e) { __log('link: ' + e.message); } if (ok) return; if (went === g.game) { location.href = 'https://www.mrbali83.eu/store/'; return; }
  went = g.game; pals.why = `${GAMES[g.game].name} is not on this phone, or it needs an update. Tap the room again for the store.`; ride();
}
function toShow(id, n = 0) { // straight to a car that is for sale, once the game has started. Whoever is on a trip finishes it first
  if (testing || !document.body.classList.contains('ready')) { if (n < 80) setTimeout(() => toShow(id, n + 1), 500); return; } if (harbour.sail || mode === 'drive' && jobs.on && jobs.st !== 'nav') { toast('Finish your trip first, then visit the showroom', 2800); return; }
  const c = CARS.find(q => q.id === id && !SLOTS.includes(id)), own = c && mine(id); closeSheets(); if (imp.on) imp.close(); if (inn.on) hallOpen(false); if (mode !== 'menu' || tuning) setMode('menu'); if (own) { idx = CARS.indexOf(c); garage(); toast(`The ${c.name} is already yours`, 2600); return; } hallOpen(true, yard, c ? id : '');
}
function linked(url) { // another of our games sent us here
  const sale = /^driverland:\/\/showroom\/([a-z0-9]{2,12})$/.exec(url); if (sale) { toShow(sale[1]); return; } const code = linkCode('driver', url); if (!code || pals.on && pals.room.code === code) return; if (pals.on) pals.leave(); closeSheets(); if (mode !== 'menu') setMode('menu'); $('fName').value = save.nick; $('ride').classList.add('on'); enterRoom(code);
}
window.__link = linked; setTimeout(() => { try { const l = app && app.link && app.link(); if (l) linked(l); } catch (e) { __log('link: ' + e.message); } }, 0);
function openRooms() { // rooms anybody may join, and the choice for a new one
  for (const b of $('fKind').children) { const on = (b.dataset.v === '1') === fresh4all; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } $('fHow').textContent = fresh4all ? 'Everybody with the game sees it in the list and can join. Strangers can then see your internet address, and you theirs.' : 'You get a code to send to up to three friends. Nobody else sees it.';
  const l = lobby.list, o = common.list; $('fNone').textContent = l.length || o.length ? 'These are strangers. Who you drive with can see your internet address.' : !navigator.onLine ? 'No internet.' : !lobby.joined ? 'Looking for rooms...' : 'No open rooms right now. Start one, or wait here: new ones show up by themselves.';
  const card = (g, max, text, go) => { const b = document.createElement('button'), a = document.createElement('span'), n = document.createElement('b'), s = document.createElement('small'), i = document.createElement('i'); n.textContent = nice(g.name); s.textContent = text; i.textContent = g.n >= max ? 'Full' : `${g.n} of ${max}`; a.append(n, s); b.append(a, i); b.disabled = g.n >= max; b.onclick = go; return b; }; $('fGames').replaceChildren(...l.map(g => card(g, 4, `DriverLand, ${g.car}`, () => enterRoom(g.code)))); $('fOther').hidden = !o.length; $('fOthers').replaceChildren(...o.map(g => card(g, g.max, GAMES[g.game].name + (g.place ? ', ' + g.place : ''), () => openOther(g))));
}
function ride() { // the friends sheet and the button that opens it
  const r = pals && pals.room; if (!r) return; const on = r.on, n = pals.all.size; if (n) clearTimeout(joinT); /* somebody was there: a friend who leaves soon after does not close the room */ $('fr').classList.toggle('live', r.state === 'on');
  if (toMain && r.state === 'on' && (!pals.came || n)) { toMain = false; if ($('ride').classList.contains('on')) { closeSheets(); if (!pals.came) toast(pals.public ? 'Your open room is ready. Drive whenever you like' : `Your room is ready. Code ${r.code}`, 2800); } } /* back to the garage, the room stays open */ $('fr').textContent = on ? `Room ${r.code}, ${n ? n + (n > 1 ? ' friends' : ' friend') : 'waiting for friends'}` : 'Drive with friends'; $('fOut').hidden = on; $('fIn').hidden = !on; $('fCode').textContent = r.code; $('fHead').textContent = pals.public ? 'Open room, code' : 'Room code'; if (!on) openRooms();
  $('fMsg').textContent = !on ? r.state === 'off' && pals.why === 'full' ? 'That room is full. Four cars is the limit.' : pals.why && pals.why !== 'full' ? pals.why : '' : r.state === 'joining' ? 'Connecting...' : r.state === 'again' ? navigator.onLine ? 'Connection lost. Trying again...' : 'No internet. It tries again by itself.' : pals.why || (n ? '' : pals.came ? 'Nobody else is in this room yet. Is the code right, and is your friend in the room?' : pals.public ? 'Your room is in the list now. Everybody can join. You can drive already.' : 'Send the code to your friends. They tap Drive with friends and type it in.');
  const L = $('fList'); L.textContent = ''; for (const f of pals.list) { const d = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span'), g = document.createElement('button'); b.textContent = f.name; s.textContent = f.spec.name; g.textContent = 'Go there'; g.className = 'sec'; g.onclick = () => { if (!f.now || wreck || tow.busy) return; const { p } = f.out; nextTo(p[0], p[2], f); closeSheets(); toast('Next to ' + f.name, 1600); }; d.append(b, s, g); L.append(d); }
}
const nick = () => { save.nick = $('fName').value.replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 14); persist(); };
$('zom').onclick = () => { // our other game reads this garage from the saved file, so everything has to be on the disk first
  persist(); let ok = false; try { ok = !!(app && app.zombie && app.zombie()); } catch (e) { __log('zombie game: ' + e.message); }
  if (!ok) { toast('ZombieLand is not installed yet. Opening the store.', 2600); setTimeout(() => { location.href = 'https://www.mrbali83.eu/store/'; }, 900); }
};
$('fr').onclick = () => { A.initAudio(); $('fName').value = save.nick; if (!pals.on) { pals.why = ''; fresh4all = false; } $('ride').classList.add('on'); lobby.tick(); common.tick(); ride(); }; for (const b of $('fKind').children) b.onclick = () => { fresh4all = b.dataset.v === '1'; ride(); }; $('fClose').onclick = () => closeSheets(); $('fName').onchange = nick;
$('fNew').onclick = () => { nick(); pals.came = false; toMain = true; clearTimeout(joinT); pals.open(fresh4all); ride(); };
$('fGo').onclick = () => { nick(); const c = cleanCode($('fType').value); if (!goodCode(c)) { pals.why = c.length < CODE ? `The code has ${CODE} letters and numbers.` : 'That code is not right. It never has I, L, O, 0 or 1.'; ride(); return; } $('fType').blur(); pals.came = toMain = true; clearTimeout(joinT); pals.enter(c); ride(); };
$('fType').oninput = () => { const c = cleanCode($('fType').value); if (c !== $('fType').value) $('fType').value = c; }; $('fType').onkeydown = e => { if (e.key === 'Enter') $('fGo').click(); };
$('fOff').onclick = () => { toMain = false; pals.leave(); ride(); };
$('fCopy').onclick = async () => { const t = pals.room.code; let ok = false; const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;top:0;height:1px;opacity:0'; document.body.append(a); a.select(); try { ok = document.execCommand('copy'); } catch (e) {} a.remove(); if (!ok) try { await navigator.clipboard.writeText(t); ok = true; } catch (e) {} $('fCopy').textContent = ok ? 'Copied' : 'Hold the code to copy'; setTimeout(() => { $('fCopy').textContent = 'Copy code'; }, 1800); };
addEventListener('pagehide', () => { lobby.close(); common.close(); pals.leave(); }); addEventListener('online', () => { const r = pals.room; if (r.state === 'again') { r.tries = 0; clearTimeout(r.retry); r.dial(); } });
/* ---------- a tap on the car: the part under the finger ---------- */
const ACT = n => /^(doorL|winDL|mirrorL)$/.test(n) ? 'doorL' : /^(doorR|winDR|mirrorR)$/.test(n) ? 'doorR' : /^(door|win)B[LR]$/.test(n) ? 'door' + n.slice(-2) : n === 'stairsB' ? 'doorBL' : n === 'room' || n === 'stairs' ? 'doorBR' : n === 'hood' || n === 'bay' ? 'hood' : n === 'boot' || n === 'well' || n === 'winB' && model.hatch ? 'boot' : /^(lamp|tail)/.test(n) ? 'lights' : /^blink/.test(n) ? 'hazard' : '';
function partAt(x, y) { // the touched part, or the nearest one that does something
  v2.set(x / W * 2 - 1, -(y / H) * 2 + 1); model.root.updateMatrixWorld(true); ray.setFromCamera(v2, cam); const P = model.parts, D = seen(), own = new Map(), L = []; for (const n in P) if (P[n].mesh.visible) { own.set(P[n].mesh, n); L.push(P[n].mesh); } for (const w of model.wheels) L.push(w.spin);
  const near = 14, dist = n => { X.copy(P[n].c); const g = P[n].group; if (g) X.sub(Y.fromArray(P[n].pv)).applyMatrix4(g.matrixWorld); else model.body.localToWorld(X); X.project(cam); return Math.hypot((X.x + 1) / 2 * W - x, (1 - X.y) / 2 * H - y); };
  const edge = q => { const m = P[q].mesh, a = m.geometry.attributes.position, st = Math.max(1, Math.floor(a.count / 90)); let b = 1e9; for (let i = 0; i < a.count; i += st) { X.fromBufferAttribute(a, i); m.localToWorld(X); if (h && X.distanceTo(h.point) > .8) continue; X.project(cam); b = Math.min(b, Math.hypot((X.x + 1) / 2 * W - x, (1 - X.y) / 2 * H - y)); } return b; }; // to the light itself: the turn signals of one side are one part, front and rear
  const h = ray.intersectObjects(L, false)[0]; const can = n => ACT(n) && !D.off.includes(n) && P[n].mesh.visible; if (!h) return ''; const n = (q => q === 'room' && model.aft && model.body.worldToLocal(Y.copy(cam.position)).x < model.parts.doorBL.pv[0] ? 'doorBL' : q)(own.get(h.object) || ''), facing = q => { X.copy(P[q].c); X.applyQuaternion(car.q); return X.dot(Y.copy(cam.position).sub(model.root.position)) > 0; };
  const small = Object.keys(P).filter(q => /^(lamp|tail|blink)/.test(q) && can(q)).map(q => [edge(q), q]).sort((a, b) => a[0] - b[0])[0]; if (small && small[0] < near) return ACT(small[1]); // lights are small, so a near miss counts
  if (can(n)) return ACT(n); const l = Object.keys(P).filter(q => can(q) && !/^(lamp|tail|blink)/.test(q) && facing(q)).map(q => [dist(q), q]).sort((a, b) => a[0] - b[0])[0]; return l ? ACT(l[1]) : '';
}
const extra = (x, y) => work(partAt(x, y));
function work(k) {
  const o = model.open; if (!k) return ''; A.initAudio(); orbit.idle = 0; if (k === 'lights') { const on = show.lights ?? U.uNight.value > .15; if (on && !show.high) show.high = true; else { show.high = false; show.lights = !on; } toast(show.high ? 'High beam' : show.lights ? 'Low beam' : 'Lights off', 900); A.click(); return k; } // off, on, high beams
  if (k === 'aux') { show.aux = !show.aux; $('kAux').dataset.v = show.aux ? 1 : 0; toast(show.aux ? 'LED lights on' : 'LED lights off', 900); A.click(); return k; }
  if (k === 'hazard') { show.hazard = !show.hazard; toast(show.hazard ? 'Hazard lights on' : 'Hazard lights off', 900); return k; }
  o[k] = o[k] > .5 ? 0 : 1; if (o[k]) A.click(); toast({ hood: 'Hood', boot: 'Trunk', doorL: 'Left door', doorR: 'Right door', doorBL: model.aft ? 'Back door' : 'Rear left door', doorBR: model.cab ? 'Cabin door' : 'Rear right door' }[k] + (o[k] ? ' open' : ' closed'), 900); return k;
}
$('home').onclick = () => { setMode('menu'); };
{ let sure = 0; $('job').onclick = () => { if (clockT - sure < 4) { sure = 0; jobs.wait = 120; jobs.stop(jobs.st === 'nav' ? 'Route ended' : 'Transfer ended'); } else { sure = clockT; toast(jobs.st === 'nav' ? 'Tap again to end this route' : 'Tap again to end this transfer', 2400); } }; } $('oJob').onclick = () => { save.job.off = !save.job.off; if (save.job.off) jobs.no(); persist(); settings(); };
const groups = [...document.querySelectorAll('#settings .grp')]; for (const g of groups) g.firstElementChild.onclick = () => { if (!g.open) { for (const o of groups) if (o !== g) o.open = false; requestAnimationFrame(() => { const y = g.getBoundingClientRect().top; if (y < 60 || y > innerHeight * .4) $('settings').scrollTop += y - 70; }); } }; // one open group at a time
$('gear').onclick = $('gear2').onclick = () => { for (const g of window.DB_FLAT ? [] : groups) g.open = false; $('settings').scrollTop = 0; $('settings').classList.add('on'); A.initAudio(); settings(); }; // opens first, so a fault in one line can never lock the player out of the update button
$('close').onclick = () => closeSheets(); $('unlock').onclick = () => $('unlock').classList.remove('on');
function closeSheets() { $('gar').classList.remove('on'); $('settings').classList.remove('on'); $('ride').classList.remove('on'); $('nvs').classList.remove('on'); document.activeElement && document.activeElement.blur(); }
function settings() {
  document.querySelectorAll('[data-q]').forEach(b => b.classList.toggle('on', b.dataset.q === save.q)); document.querySelectorAll('[data-l]').forEach(b => b.classList.toggle('on', +b.dataset.l === save.job.lvl)); document.querySelectorAll('[data-s]').forEach(b => b.classList.toggle('on', +b.dataset.s === (save.sight || 0))); document.querySelectorAll('[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === save.time));
  document.querySelectorAll('[data-h]').forEach(b => b.classList.toggle('on', +b.dataset.h === save.hands)); $('hMsg').textContent = two() ? `${save.side ? 'Right' : 'Left'} thumb: brake and gas. ${save.side ? 'Left' : 'Right'} thumb: slide to steer.` : 'Hold a finger where you want to drive.';
  $('oSound').setAttribute('aria-checked', save.sound); $('oVol').hidden = !save.sound; $('oJob').setAttribute('aria-checked', !save.job.off); $('oLoud').value = save.loud; $('oLoudN').textContent = save.loud * 10 + '%'; $('grips').hidden = save.hands !== 2; for (const [b, k] of [['oSide', 'side'], ['oSwap', 'swap'], ['oWheel', 'wheel'], ['oHap', 'hap']]) $(b).setAttribute('aria-checked', !!save[k]); document.querySelectorAll('[data-w]').forEach(b => b.classList.toggle('on', b.dataset.w === save.weather)); document.querySelectorAll('[data-r]').forEach(b => b.classList.toggle('on', save.weather === 'real' && b.dataset.r === save.src)); $('wMsg').textContent = realText(); $('oFps').setAttribute('aria-checked', save.fps); $('oAids').setAttribute('aria-checked', save.aids); $('oKey').setAttribute('aria-checked', save.key); for (const [b, k] of [['oFx', 'fx'], ['oMb', 'mb'], ['oDof', 'dof']]) $(b).setAttribute('aria-checked', save[k]); gfxRows(); $('oMb').hidden = $('oDof').hidden = !save.fx; $('fxMsg').textContent = !save.fx ? '' : post.dead ? 'This phone cannot show the effects.' : Q.fx < 1 ? 'Effects need High or Ultra graphics.' : post.on < Q.fx ? 'Some effects are resting to keep the game smooth.' : ''; { const hz = maxHz(); document.querySelectorAll('[data-m]').forEach(b => { b.hidden = +b.dataset.m > 60 && hz < b.dataset.m - 5; b.classList.toggle('on', +b.dataset.m === Math.min(save.max, hz < 85 ? 60 : hz < 115 ? 90 : 120)); }); $('mMsg').textContent = hz < 70 ? 'This screen shows up to 60 pictures a second.' : hzOff ? 'Settled at an even 60, because more was not steady.' : save.max === 30 ? '30 saves battery.' : ''; } document.querySelectorAll('[data-d]').forEach(b => b.classList.toggle('on', +b.dataset.d === save.dist)); document.querySelectorAll('[data-f]').forEach(b => b.classList.toggle('on', +b.dataset.f === save.fov));
  $('qNow').textContent = save.q === 'auto' ? `Auto is using ${LEVELS[level].label}.` : 'Set by you.'; $('tLast').textContent = save.test ? `Last test: ${LEVELS[save.test.q].label}, ${save.test.fps} FPS, ${save.test.gpu}` : 'Not tested yet.'; $('ver').textContent = VERSION; $('bld').textContent = `${BUILD}, ${BUILD_ID}`; $('tot').textContent = f0(total()) + ' km';
  $('diagTx').hidden = true; $('diagMsg').textContent = '';
  $('reset').textContent = 'Reset progress'; delete $('reset').dataset.sure;
}
let navOn = false; const goal = {}; $('nav').onclick = () => { for (const b of document.querySelectorAll('.nvl [data-go]')) { const q = goal[b.dataset.go] = placeNear(car.x, b.dataset.go), m = wayLen(route(car.x, car.z, q)); b.lastChild.textContent = (m * TO_KM).toFixed(1) + ' km'; b.classList.toggle('on', jobs.st === 'nav' && jobs.o.go === b.dataset.go); } $('nvE').hidden = jobs.st !== 'nav'; $('nvs').scrollTop = 0; $('nvs').classList.add('on'); }; $('nvX').onclick = closeSheets; $('nvE').onclick = () => { closeSheets(); jobs.stop('Route ended'); }; // the list of places over the game
document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { if (!jobs.go(b.closest('#nvs') && goal[b.dataset.go] || placeNear(car.x, b.dataset.go))) return toast('Finish your trip first, or tap its sign twice to end it', 2800); jobs.o.go = b.dataset.go; closeSheets(); toast(`${jobs.o.to.name.replace('the ', '').replace(/^./, c => c.toUpperCase())}: follow the arrows on the road${mode === 'drive' ? '' : '. Press Drive'}`, 3200); });
document.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { save.job.lvl = +b.dataset.l; persist(); settings(); });
document.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { save.sight = +b.dataset.s; applyLevel(level); persist(); settings(); });
document.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { save.q = b.dataset.q; save.rung = 0; gov.reset();  hzOff = 0; rate(); applyLevel(save.q === 'auto' ? save.autoQ || 'medium' : save.q); persist(); settings(); });
/* ---------- weather, also the real one where the player is ---------- */
const COAST = [-22.7, 14.5]; // Swakopmund, Namibia: a real town between the desert and the sea
let realRun = 0, realBusy = false, realNote = '', locCb = null, realTry = 0;
const realText = () => { if (save.weather !== 'real') return 'Real weather comes from Open-Meteo. African coast is the desert town of Swakopmund in Namibia. My location asks for your approximate location: only a position rounded to about 10 km is sent, and it is not saved.'; if (realNote) return realNote; const r = save.real; return r ? `${wmo(r.c.weather_code)}, ${Math.round(r.c.temperature_2m)} °C ${save.src === 'coast' ? 'in Swakopmund, Namibia' : 'where you are'}. Updated ${new Date(r.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.` : 'Finding the weather...'; };
window.__loc = (st, lat, lon) => { const f = locCb; locCb = null; if (f) f(st, lat, lon); };
const locate = ask => new Promise((ok, no) => { // -> [lat, lon]; ask = may show Android's permission question
  const to = setTimeout(() => no(Error('slow')), ask ? 60000 : 25000), end = (st, a, b) => { clearTimeout(to); st === 'ok' ? ok([a, b]) : no(Error(st)); };
  if (app && app.locate) { locCb = end; app.locate(ask); } else if (app) end('update'); else if (navigator.geolocation) navigator.geolocation.getCurrentPosition(p => end('ok', p.coords.latitude, p.coords.longitude), e => end(e.code === 1 ? 'denied' : 'off'), { maximumAge: 3600000, timeout: 20000 }); else end('off');
});
async function realWeather(ask) {
  if (realBusy && !ask) return; const run = ++realRun; realBusy = true; realTry = Date.now(); if (ask) { realNote = 'Finding the weather...'; settings(); } // a newer choice makes an older answer worthless
  try { const [a, b] = save.src === 'coast' ? COAST : await locate(ask); if (run !== realRun) return; const c = await fetchReal(a, b); if (run !== realRun) return; save.real = { c: { weather_code: c.weather_code, cloud_cover: c.cloud_cover, wind_speed_10m: c.wind_speed_10m, temperature_2m: c.temperature_2m }, at: Date.now() }; weather.real = fromReal(c); realNote = ''; persist(); }
  catch (e) { if (run !== realRun) return; const m = e.message; if (!/abort/i.test(m)) __log('real weather: ' + m); if (m === 'denied') { realNote = 'Location is not allowed, so the weather is automatic again. Allow it for ' + __GAME__ + ' in the phone settings to use real weather.'; if (save.weather === 'real') { save.weather = 'auto'; persist(); } } else realNote = m === 'off' ? 'Location is switched off on this phone. Turn it on and try again.' : m === 'slow' ? 'The phone did not find its location. It tries again later.' : m === 'update' ? 'Real weather needs the newest app. Tap Check for update below.' : 'No connection to the weather service. It tries again later.'; }
  realBusy = false; if ($('settings').classList.contains('on')) { const n = realNote; settings(); if (n) $('wMsg').textContent = n; }
}
const freshReal = () => save.real && Date.now() - save.real.at < 3 * 3600000; if (save.weather === 'real' && freshReal()) weather.real = fromReal(save.real.c);
setInterval(() => { if (save.weather === 'real' && !document.hidden && navigator.onLine && Date.now() - Math.max(realTry, save.real ? save.real.at : 0) > (realNote ? 5 : 20) * 60000) realWeather(false); if (weather.real && !freshReal()) weather.real = null; }, 5000);
document.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { save.weather = b.dataset.w; realRun++; realBusy = false; save.real = null; weather.real = null; realNote = ''; weather.next = 40; persist(); settings(); });
document.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { if (save.weather !== 'real' || save.src !== b.dataset.r) { save.real = null; weather.real = null; } save.weather = 'real'; save.src = b.dataset.r; realNote = ''; persist(); settings(); realWeather(true); });
document.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { save.time = b.dataset.t; persist(); settings(); });
$('oKey').onclick = () => { save.key = !save.key; persist(); settings(); }; $('oHap').hidden = !hap.can; $('oHap').onclick = () => { hap.on = save.hap = !save.hap; hap.buzz(40); persist(); settings(); }; $('oSound').onclick = () => { save.sound = !save.sound; A.setSound(save.sound); persist(); settings(); }; $('oLoud').oninput = () => { save.loud = +$('oLoud').value; $('oLoudN').textContent = save.loud * 10 + '%'; A.setVolume(save.loud / 10); }; $('oLoud').onchange = () => { A.initAudio(); A.chime(); persist(); }; for (const [b, k] of [['oFx', 'fx'], ['oMb', 'mb'], ['oDof', 'dof']]) $(b).onclick = () => { save[k] = !save[k]; if (k === 'fx') save.rung = 0; resize(); persist(); settings(); }; document.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { save.max = +b.dataset.m; hzOff = 0; rate(); gov.reset(); resize(); persist(); settings(); }); document.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { save.dist = +b.dataset.d; origin(true); persist(); settings(); }); document.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { save.fov = +b.dataset.f; persist(); settings(); }); $('oFps').onclick = () => { save.fps = !save.fps; persist(); settings(); hud(); };
function hands(n) { // two hands steer the car itself, which only feels right from behind it, so that view comes along the first time
  if (n === save.hands) return; save.hands = n; if (n === 2 && !save.view && !save.inside) { save.view = 1; save.up = true; } else if (n === 1 && save.up) { if (save.view === 1) save.view = 0; save.up = false; }
  grips(); pads.clear(); input.on = false; yawC = car.a; persist(); settings(); if (mode === 'drive') origin(true);
}
document.querySelectorAll('[data-h]').forEach(b => b.onclick = () => hands(+b.dataset.h));
for (const [b, k] of [['oSide', 'side'], ['oSwap', 'swap'], ['oWheel', 'wheel']]) $(b).onclick = () => { save[k] = !save[k]; pads.clear(); grips(); persist(); settings(); };
$('oAids').onclick = () => { save.aids = !save.aids; car.aids = save.aids; persist(); settings(); };
$('tGo').onclick = phoneTest;
$('verB').onclick = () => { // build details and the history of changes
  const d = $('verD'), open = d.hidden; d.hidden = !open; $('verB').setAttribute('aria-expanded', open); $('verT').textContent = open ? 'Hide' : 'Details'; if (!open || d.firstChild) return;
  const el = (t, x, to) => { const e = document.createElement(t); e.textContent = x; to.appendChild(e); return e; };
  for (const [v, day, list] of CHANGES) { const h = el('h4', v === VERSION ? `New in ${v}` : v, d); el('span', v === VERSION ? `build ${BUILD}, ${day}` : day, h); const u = el('ul', '', d); for (const c of list) el('li', c, u); }
};

/* ---------- update from the app store ---------- */
const newer = (a, b) => { const p = v => String(v).replace(/^v/i, '').split('.').map(n => parseInt(n) || 0), x = p(a), y = p(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
let found = null, getting = false, ready = null, inst = null, manual = false, checked = 0; // the app can update itself; a plain browser only gets the download link
const say = (b, m) => { $('upd').disabled = false; $('upd').textContent = b; $('updMsg').textContent = m; };
async function check() { // -> { version, file } when the store has something newer
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), 12000);
  try { const r = await fetch(STORE + '/rest/v1/apps?select=version,file_path&id=eq.11&limit=1', { headers: { apikey: KEY }, cache: 'no-store', signal: ac.signal }); if (!r.ok) throw 0; const a = (await r.json())[0]; checked = Date.now(); return a && a.file_path && newer(a.version, VERSION) ? { version: a.version, file: a.file_path } : null; } finally { clearTimeout(to); }
}
$('upd').onclick = async () => {
  persist(); if (ready) { swap(); return; } if (inst) { install(); return; } if (found && !app) { location.href = STORE + '/storage/v1/object/public/apks/' + encodeURIComponent(found.file); return; }
  $('upd').disabled = true; $('upd').textContent = 'Checking...'; $('updMsg').textContent = ''; manual = true;
  try { found = found || await check(); } catch (e) { say('Check for update', 'Could not reach the app store. Check your internet and try again.'); return; }
  if (!found) { say('Check for update', 'You have the newest version.'); return; }
  if (app) { $('upd').disabled = true; $('upd').textContent = 'Downloading ' + found.version; $('updMsg').textContent = 'You can close this and keep driving.'; get(); } else say('Download ' + found.version, 'New version found. Open the downloaded file to install it. Your km stay saved.');
};
const get = () => { if (!getting) { getting = true; app.update(found.file, false); } }; // the quiet check and a tap can both get here: download once
function swap() { persist(); document.body.classList.remove('ready'); $('upd').textContent = 'Switching...'; setTimeout(() => app.restart(), 250); }
const install = () => { persist(); manual = true; $('upd').disabled = true; $('upd').textContent = 'Installing...'; $('newB').textContent = 'Installing...'; inst = null; app.update(found.file, true); };
function later() { // a tapped update never interrupts a drive: it goes on as soon as the player is in the garage
  if (!manual || !(ready || inst) || pals.on) return; if (mode === 'drive') { if (!later.told) { later.told = 1; toast('Update ready. It opens in the garage', 2600); } return; } if (ready) { manual = false; swap(); } else install();
}
window.__upd = (st, x) => { // news from the app while it updates
  const v = found ? found.version : x; if (st === 'progress') { if (found && !ready) chip(`Version ${v}`, `Downloading, ${x}%`); if (manual) $('upd').textContent = `Downloading ${v}, ${x}%`; }
  else if (st === 'ready') { getting = false; ready = x; chip('Version ' + x + ' is ready', 'Tap to switch now'); say('Switch to ' + x, 'Downloaded. ' + (mode === 'drive' ? 'It switches when you are back in the garage, or tap to switch now.' : 'It opens now or at the next start.') + ' Your km stay saved.'); later(); }
  else if (st === 'install') { getting = false; inst = x; chip('Version ' + x + ' is ready', 'Tap to install'); say('Install ' + x, 'Downloaded. ' + (mode === 'drive' ? 'It installs when you are back in the garage, or tap to install now.' : 'Tap to install.') + ' Your km stay saved.'); later(); }
  else if (st === 'allow') say('Install ' + v, 'Allow ' + __GAME__ + ' to install updates, then come back. Android asks this only once.'); else if (st === 'installing') { $('upd').textContent = 'Installing...'; $('updMsg').textContent = 'The game closes when it is done. Open it again and drive on.'; }
  else if (st === 'error') { getting = false; __log('update: ' + x); if (manual) say('Try again', /VERIFICATION|not allowed|BLOCKED/i.test(x) ? 'Your phone\'s safety check (usually Google Play Protect) stopped this install. The game and your km are fine. Tap Try again, or get it from mrbali83.eu/store.' : /ABORTED|rejected|cancel/i.test(x) ? 'The install was cancelled. Tap Try again when you want it. Your km are fine.' : 'The update did not work: ' + x + '.'); manual = false; if (found) chip(`Version ${v} is available`, 'Tap to try again'); found = null; }
};
const chip = (a, b) => { $('newA').textContent = a; $('newB').textContent = b; $('new').hidden = false; };
$('new').onclick = () => { if (ready) swap(); else if (inst) install(); else if (!manual) $('upd').onclick(); }; // waiting, still loading, or failed: the same as the button in Settings
async function quietCheck() { if (!app || ready || found || testing || !navigator.onLine || Date.now() - checked < 3 * 60000) return; checked = Date.now(); try { found = await check(); if (found) { chip(`Version ${found.version} is available`, 'Downloading...'); get(); } } catch (e) {} } // in the background, never while driving
setInterval(() => { if (mode === 'menu' && !document.hidden) quietCheck(); }, 4000); setInterval(() => { if (mode === 'menu' && !testing) later(); }, 700);
/* ---------- diagnostic report ---------- */
canvas.addEventListener('webglcontextlost', () => __log('WebGL context lost')); canvas.addEventListener('webglcontextrestored', () => __log('WebGL context restored'));
const VIEW = () => { // draws one frame and measures how much of it is pure black, by thirds of the screen
  const g = R.getContext(), w = g.drawingBufferWidth, h = g.drawingBufferHeight, a = new Uint8Array(w * h * 4); draw(); R.setRenderTarget(null); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, a); const k = [0, 0, 0]; for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) { const i = (y * w + x) * 4; if (a[i] + a[i + 1] + a[i + 2] < 6) k[2 - Math.min(2, Math.floor(y / h * 3))]++; } return 'black top/mid/bottom ' + k.map(v => (v / (w * h / 27) * 100).toFixed(1) + '%').join(' ') + ', glError ' + g.getError(); };
function report() {
  const g = R.getContext(), t = f => { try { return f(); } catch (e) { return 'failed: ' + e.message; } }, i = R.info;
  return [__GAME__ + ' ' + VERSION + ' build ' + BUILD + ' ' + BUILD_ID, 'Time: ' + new Date().toISOString(), 'Phone: ' + navigator.userAgent, 'GPU: ' + gpu(), 'WebGL: ' + t(() => g.getParameter(g.VERSION)) + ', max texture ' + t(() => g.getParameter(g.MAX_TEXTURE_SIZE)) + ', lost ' + g.isContextLost(),
    `Screen: ${innerWidth}x${innerHeight} @${devicePixelRatio}, drawing ${canvas.width}x${canvas.height}`, `Memory: ${navigator.deviceMemory || '?'} GB, cores ${navigator.hardwareConcurrency || '?'}`, `Graphics: ${save.q}, using ${level}, extras ${GFX.filter(q => save.gfx[q[0]]).map(q => q[0] + (gx(q[0]) ? '' : ' resting')).join(' ') || 'none'}, shadows ${save.gfx.sh ? shadowMap() : 'auto'}, sharpness ${res() ? Math.round(res() * 100) + '%' : 'auto'}${save.gfx.noao ? ', no contact shadows' : ''}, ${Math.round(fps)} FPS, picture ${Math.round(gov.scale * 100)}%, screen up to ${maxHz()} Hz${hzOff ? ', settled at 60' : ''}, effects ${post.dead ? 'failed (' + post.why + ')' : FXN[post.on] + (!save.fx ? ' (in Settings)' : post.on ? ` (3D at ${Math.round(post.w / canvas.width * 100)}%)` : ' (dropped to stay smooth, tries again)')}, on ${Math.round(100 * fxLog.on / Math.max(1, fxLog.all))}% of ${Math.round(fxLog.all / 2)} s${fxLog.drop ? ', last dropped ' + fxLog.drop : ''}`, 'Time for one picture: ' + clockF.text(), 'Slowest picture of the last drive: ' + slowText(), 'Phone test: ' + (save.test ? `${save.test.q}, ${save.test.fps} FPS, ${save.test.res}, ${save.test.date}` : 'none'),
    'Picture: ' + t(VIEW), `Scene: ${i.memory.geometries} geometries, ${i.memory.textures} textures, ${i.render.triangles} triangles, ${i.render.calls} calls`, `Car: ${car.spec.name} at ${car.x.toFixed(1)}, ${car.y.toFixed(1)}, ${car.z.toFixed(1)}, facing ${car.a.toFixed(2)}, ground ${car.ground}`, `Sky: ${save.time}, clock ${clock.toFixed(3)}, night ${U.uNight.value.toFixed(2)}, weather ${save.weather} (${weather.label()})`,
    `Screen now: ${mode === 'menu' ? vista.t > .5 ? 'garage, far view' : 'garage' : rep.on ? 'replay' : 'driving'}${mode === 'drive' && Math.abs(car.x - townX(townK(car.x))) < 110 && roadD(car.x, car.z) < 60 ? ' in a town' : ''}, last drive ${Math.round(driveFps)} FPS`, `Driving: ${two() ? 'two hands' : 'one hand'}, view ${save.inside ? 'inside' : save.view}`, ...Object.entries(save.own).map(([k, d]) => `Imported (${k}): ` + JSON.stringify(d)), 'Km: ' + JSON.stringify(save.km, (k, v) => typeof v === 'number' ? Math.round(v * 10) / 10 : v), 'Condition: ' + JSON.stringify(save.hp, (k, v) => typeof v === 'number' ? Math.round(v) : v), 'Repair left: ' + (CARS.filter(c => fixLeft(c.id)).map(c => c.name + ' ' + mmss(fixLeft(c.id))).join(', ') || 'none'), 'Damage: ' + JSON.stringify(mechList(dmgOf(car.spec.id).mech), (k, v) => typeof v === 'number' ? Math.round(v * 100) : v), 'Fuel: ' + JSON.stringify(save.fuel, (k, v) => typeof v === 'number' ? Math.round(v * 100) : v) + `, engine ${Math.round(car.temp * 100)}%, up to ${save.max} FPS` + (store.from ? ', progress from the ' + store.from : ''), 'Sound: ' + save.sound + ', volume ' + save.loud * 10 + '%', 'Saved to: ' + (phone ? 'phone file, ' + (parse(phone.load()) ? 'ok' : 'FAILED') : 'browser'), 'Friends: ' + pals.report(), 'Errors: ' + (__errs().length ? '\n' + __errs().join('\n') : 'none')].join('\n');
}
$('diag').onclick = async () => {
  const tx = $('diagTx'), r = report(); tx.value = r; tx.hidden = false; let ok = false; tx.focus(); tx.select(); tx.setSelectionRange(0, r.length); try { ok = document.execCommand('copy'); } catch (e) {} if (!ok) try { await navigator.clipboard.writeText(r); ok = true; } catch (e) {}
  if (ok) { getSelection().removeAllRanges(); tx.blur(); } $('diagMsg').textContent = ok ? 'Copied. Now paste it in your message.' : 'Could not copy by itself. Hold the text below, select all and copy.';
};
/* ---------- backup ---------- */
let incoming = null, undo = null; const GAME = ['km', 'hp', 'fix', 'fit', 'wet', 'dmg', 'car', 'sound', 'loud', 'fps', 'aids', 'inside', 'hands', 'key', 'time', 'view', 'weather', 'fov', 'max', 'dist', 'fuel', 'nos', 'chests', 'top', 'best', 'bestV', 'look', 'own', 'gar', 'scrap', 'pro', 'pic', 'job', 'fx', 'mb', 'dof'], bSay = (m, yes) => { $('bMsg').textContent = m; $('bYes').hidden = !yes; if (yes) $('bYes').textContent = yes; };
const kmOf = s => f0(sum(s)) + ' km', dayOf = t => t ? new Date(t).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' }) : 'unknown date';
$('bSave').onclick = () => {
  persist(); const day = new Date().toISOString().slice(0, 10), name = `${__GAME__.replace(/ /g, '')}_backup_${day}_${Math.floor(total())}km.json`, text = JSON.stringify({ driverbro: VERSION, save: cloud.account.bare() }); incoming = null; bSay('');
  if (app && app.saveBackup) { app.saveBackup(name, text); return; } if (app) { bSay('Backup needs the newest app. Tap Check for update.'); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); bSay('Backup saved to your downloads.');
};
$('bOpen').onclick = () => { incoming = null; bSay(''); if (app && app.openBackup) app.openBackup(); else if (app) bSay('Import needs the newest app. Tap Check for update.'); else $('bFile').click(); };
$('bFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) __bak('data', f.size < 1 << 20 ? await f.text() : ''); };
window.__bak = (st, x) => { // answers from the phone's file picker
  if (st === 'saved') bSay('Backup saved.'); else if (st === 'error') bSay('That did not work: ' + x + '.'); else if (st === 'data') { incoming = readBackup(x, CARS.map(c => c.id), [...Object.keys(PARTS), ...WINS], fresh, REPAIR_MS); if (!incoming) bSay('This is not a backup of this game. Nothing was changed.'); else bSay(`This backup has ${kmOf(incoming)}, from ${dayOf(incoming.at)}. It replaces your ${kmOf(save)}.`, 'Replace my progress'); }
};
function adopt(s) { // take over the progress in s
  for (const k of GAME) if (s[k] !== undefined) save[k] = JSON.parse(JSON.stringify(s[k])); for (const id of SLOTS) putOwn(id, save.own[id] || null); save.scrap = readScrap(s.scrap); save.was = s.was || null; save.pro = readPro(s.pro || { id: save.pro.id }, time.now()); save.job = s.job; takeJobs(save); save.pic = readPic(s.pic); save.gar = readGar(s.gar, save, time.now()) || newGar(save, true); if (!mine(save.car)) save.car = home(); job = null; for (const id in models) models[id].shown = null; car.spec = CARS[0]; idx = CARS.findIndex(c => c.id === save.car); setCar(save.car); if (!(save.loud >= 1 && save.loud <= 10)) save.loud = 6; A.setSound(save.sound); A.setVolume(save.loud / 10); document.body.dataset.hands = save.hands; setMode('menu'); persist(); settings();
}
$('bYes').onclick = () => { if (incoming) { undo = JSON.parse(JSON.stringify(cloud.account.bare())); cloud.account.replace(() => adopt(incoming), incoming); incoming = null; bSay(`Imported. You now have ${kmOf(save)}.`, 'Undo import'); } else if (undo) { cloud.account.replace(() => adopt(undo), undo); undo = null; bSay(`Undone. You have ${kmOf(save)} again.`); } };
const wipe = () => { for (const k in save.km) { save.km[k] = 0; save.hp[k] = 100; mend(k); } save.fix = {}; save.fit = {}; save.top = {}; save.best = {}; save.gar = newGar(save, false); save.scrap = 0; save.pro = readPro({ id: save.pro.id, face: save.pro.face }, time.now()); save.job = readJobs({ off: save.job.off }); save.car = 'nomad'; };
$('reset').onclick = e => { const b = e.currentTarget; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = cloud.account.my ? 'Tap again to empty your garage. Km and scrap stay in your account' : 'Tap again to erase all km'; return; } cloud.account.replace(wipe); persist(); closeSheets(); setMode('menu'); };

/* ---------- pull down closes a panel ---------- */
function pullDown(sh, list, close) { // list: the part that scrolls, which must be at its top before a pull counts
  let y0 = null, x0 = 0, dy = 0, t0 = 0;
  const move = e => { if (y0 === null) return; const d = e.touches[0].clientY - y0; if (dy === 0 && (d < 6 || Math.abs(e.touches[0].clientX - x0) > d)) { if (d < -6) y0 = null; return; } dy = Math.max(1, d); if (e.cancelable) e.preventDefault(); sh.style.transition = 'none'; sh.style.transform = `translateY(${dy}px)`; };
  const end = e => { const el = e.currentTarget; el.removeEventListener('touchmove', move); el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', end); if (y0 === null) return; const fast = dy > 40 && dy / (performance.now() - t0) > .5; sh.style.transition = sh.style.transform = ''; if (dy > 110 || fast) close(); y0 = null; dy = 0; };
  sh.addEventListener('touchstart', e => {
    const el = e.target; if (e.touches.length > 1) { if (dy === 0) y0 = null; return; }
    y0 = (!list.contains(el) || list.scrollTop <= 0) && el.id !== 'diagTx' && el.type !== 'range' ? e.touches[0].clientY : null; x0 = e.touches[0].clientX; dy = 0; t0 = performance.now();
    el.addEventListener('touchmove', move, { passive: false }); el.addEventListener('touchend', end); el.addEventListener('touchcancel', end); // on the touched element itself: the repair list is redrawn while it is held
  }, { passive: true });
}
pullDown($('settings'), $('settings'), closeSheets); pullDown($('nvs'), $('nvs'), closeSheets); pullDown($('ride'), $('ride'), closeSheets); pullDown($('gar'), $('gar'), closeSheets); pullDown($('iPan'), $('iList'), () => inspect(false)); pullDown($('cPan'), $('cuL'), () => goShop(false)); pullDown($('oPan'), $('oL'), () => imp.close()); pullDown($('imp'), $('imp'), () => imp.close());

/* ---------- one finger ---------- */
// In the garage one finger spins, two fingers zoom a tap works the part it touches, and a double tap opens the customising panel. While driving a tap on the car does the same, and a double tap anywhere changes the view.
if (window.__errs) __errs(__VERSION__); manyFingers(); const touch = new Touch(canvas, () => testing ? 'off' : mode === 'drive' ? 'steer' : 'look', {
  block: () => rep.on && (endReplay(), true),
  press() { A.initAudio(); if ($('hint').classList.contains('on')) { $('hint').classList.remove('on'); save.seen.hint = 1; persist(); } },
  zoom(r) { clearTimeout(tapWait); if (mode !== 'drive' || low() || rep.on || testing) return; save.zoom = Math.max(.42 / DIST[save.dist + 1], Math.min(1.5 / DIST[save.dist + 1], save.zoom * r)); },
  turn(a, dx, dy) { clearTimeout(tapWait); if (inNow || onHood() || rep.on) return; turnV.a = wrap(turnV.a + a + dx * .007); turnV.up = Math.max(-.46, Math.min(.38, turnV.up + dy * .004)); },
  double: doubleTap, tap: tapPart,
  lookTap(x, y, t) { if (inn.on) { const n = inn.tap(x / W * 2 - 1, 1 - y / H * 2, cam); if (n) { A.click(); hallLook(n); } return true; } // one tap works a part, two taps open the customising panel; the first one waits to see which it is
    clearTimeout(tapWait); if (orbit.zoom > 3) { toMap(false); return true; } if (t - lookT < 340) { lookT = 0; if (onCar(x, y)) goShop(true); return true; } lookT = t; tapWait = setTimeout(() => { if (mode === 'menu') extra(x, y); }, 350); return true;
  },
  drag(dx, dy, far) { if (inn.on) { if (far > 8) inn.drag(dx, dy); return; } orbit.idle = 0; if (far > 8) { orbit.ty = null; orbit.yaw += dx * .0095; orbit.pitch = Math.min(1.25, Math.max(.06, orbit.pitch + dy * .006)); } },
  pinch(k) { if (inn.on) { inn.pinch(k); return; } orbit.idle = 0; orbit.ty = null; vista.go = 0; if (!inspecting && !tuning && orbit.zoom < 3) vista.sx = townAt(townK(car.x)) < car.x ? -1 : 1; orbit.zoom = Math.min(inspecting || tuning ? 1.35 : 26, Math.max(.38, orbit.zoom * Math.pow(k, orbit.zoom > 1.35 ? 1.7 : 1))); },
}, input);
// what was driven and burnt in our zombie game since the last look
function fetchOther() { if (!app || !app.zombieSave || testing) return; let o = null; try { o = parse(app.zombieSave()); } catch (e) { __log('zombie save: ' + e.message); } if (o) takeIn(o); }
function takeIn(o) { const before = CARS.map(c => unlocked(c.id)), r = merge(save, o, Date.now()); if (!r.km && !r.fuel.length) return r; persist(); CARS.forEach((c, i) => { if (!before[i] && unlocked(c.id)) unlockQ.push(c); }); if (r.fuel.includes(car.spec.id)) { tank.fill = 0; tank.low = 0; } if (r.km >= 1) toast(`${f0(r.km)} km from ZombieLand added`, 2600); if (mode === 'menu') garage(true); if (unlockQ.length && !$('unlock').classList.contains('on')) showUnlock(); return r; }
/* ---------- the account of our three games: account.js, sheet.js (the same in every game) and cloud.js (what is DriverLand's own) ---------- */
function raise(run) { const before = CARS.map(c => unlocked(c.id)); run(); CARS.forEach((c, i) => { if (!before[i] && unlocked(c.id)) unlockQ.push(c); }); if (mode === 'menu') { garage(true); if (unlockQ.length && !$('unlock').classList.contains('on')) showUnlock(); } }
function again() { job = null; for (const id in models) models[id].shown = null; if (!mine(save.car)) save.car = home(); idx = CARS.findIndex(c => c.id === save.car); setCar(save.car, false); garage(); if (deals.on) deals.show(); }
function acctText() { const [a, b] = cloud.label(); $('acB').textContent = $('acL').textContent = a; $('acT').textContent = b; if (deals.on) deals.show(); }
cloud = connect({ save, cars: CARS, persist, now: () => time.now(), busy: () => mode === 'drive' || testing || tuning || inspecting || imp.on || shop.ride.on || !!doorT, driving: () => mode === 'drive' && !testing && !rep.on, fetch: fetchOther, other: () => app && app.zombieSave ? parse(app.zombieSave()) : null, raise, own: id => putOwn(id, save.own[id] || null), again, restore: adopt, wipe, toast: t => toast(t, 3000), changed: () => acctText() });
acctText(); $('acB').onclick = $('acL').onclick = () => { A.initAudio(); A.click(); cloud.sheet.open(); }; cloud.account.start();
fetchOther(); // and twice when we come back, because the other game may still be writing
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (document.body.classList.contains('ready')) dockIn(); fetchOther(); setTimeout(fetchOther, 1500); time.sync().then(delivery); } persist(); if (document.hidden) { running = false; touch.clear(); pads.clear(); A.pauseAudio(true); } else if (!running && !window.DB_MANUAL) { running = true; lastT = performance.now(); A.pauseAudio(false); requestAnimationFrame(frame); } });
window.__back = () => { if (testing || cloud.sheet.back()) return true; if (rep.on) { endReplay(); return true; } if (imp.back()) return true; if (document.querySelector('.sheet.on')) { closeSheets(); return true; } if (inn.on) { hallOpen(false); return true; } if (doorT) return true; if (shop.ride.on) { skipRide(); return true; } if (tuning) { goShop(false); return true; } if (inspecting) { inspect(false); return true; } if (mode === 'drive') { setMode('menu'); return true; } persist(); return false; };

/* ---------- start ---------- */
A.setSound(save.sound); A.setVolume(save.loud / 10);
applyLevel(save.q === 'auto' ? save.autoQ || 'medium' : save.q); setCar(save.car); setMode('menu'); view = 1; origin(true); if (!window.DB_MANUAL) { toMap(true, true); vista.rush = true; } step(.016);
persist(); if (save.back) { toast(`Found your lost ${f0(save.back)} km`, 5000); delete save.back; persist(); }
window.DB = { cloud, harbour, depart, dockIn, linked, harbNear, worksX, worksPlan, montPlan, roadAt, cell, garageSpot, yardSpot, yard, park, shopAt, atGate, putCar: (x, z, a) => put(x, z, a), get room() { return room; }, hallTap: (u, v) => hall.tap(u * 2 - 1, 1 - v * 2, cam), hall, hallOpen, hallLook, wrecked: () => wreck > 0, common, licence, look2, jobs, district: districtPlan, lights, crew, stopSpot, fog: () => scene.fog, portSpot, deals, time, delivery, nitro, hasNos, nosFull, blow, die, askTow, towWreck, plainToo, gfx: () => { resize(); }, gx, mist, sun, mirror, brim, crane, legs, site: { find: findSite, set: setSite }, air, airUp, takeIn, shop, skipRide, busy: () => !!doorT || shopWait, lobby, goShop, ign, turnKey, ignKey, cruise, cruiseKey, ears: sound, planes, get rubV() { return rubV; }, complete, setOwn, imp, mine, putOwn, CARS, warmUp, touch, chests, speedUp, custom, fitLeft, hud, tank, pumps, nearest, steps, show, store, gauges, turnL, turnV, hap, grips, U, report, pals, get heaven() { return heaven; }, get clock() { return clock; }, pads, hands, get mode() { return mode; }, toMap, vista, tune, get rs() { return gov.scale; }, set fps(v) { fps = v; }, rep, startReplay, endReplay, hoodAt, A, life, weather, KINDS, gulls, shore, inland, roadD, paved, townX, onRoad, tow, callTow, towTo, tapCar, worked, setView, doubleTap, onCar, h: height, dry: (x, z) => inland(x, z) > 12, pick: id => { idx = CARS.findIndex(c => c.id === id); if (unlocked(id)) save.car = id; garage(); }, car, save, input, step, R, scene, cam, world, dust, setMode, applyLevel, sky: v => { save.time = 'x'; FIX.x = v; clock = v; }, draw, post, garage, info: R.info, stop: () => { running = false; }, phoneTest, setCar, orbit, extra, partAt, inspect, impact, dmgOf, debris, hits, get model() { return model; }, get level() { return level; } };
document.fonts.ready.then(() => { document.body.classList.add('ready'); if (save.ver && save.ver !== VERSION) toast('Updated to ' + VERSION, 2600); if (save.ver !== VERSION) { save.ver = VERSION; save.rung = 0; resize(); /* a new version gets a fresh chance to show everything */ persist(); } rate(); if (app) setTimeout(() => app.started(), 1500); if (save.test) wait(300).then(dockIn); if (window.DB_MANUAL) return; requestAnimationFrame(t => { lastT = t; requestAnimationFrame(frame); }); if (!save.test) wait(700).then(phoneTest); });
