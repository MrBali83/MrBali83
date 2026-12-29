// The cars of the battle: yours out of DriverLand's garage, and the computer's, which have no make at all.
import * as THREE from 'three';
import { geo } from 'engine';
import { CARS, buildCar, lookOf, lookKey, loaded, tuned } from 'driverbro/cars.js';
import { complete, guest, setOwn, valid, SLOTS } from 'driverbro/own.js';
import * as rules from 'driverbro/garage.js';
import { fitted, progress, readFit } from 'driverbro/fitting.js';
import { dressGear } from 'zombie/gear.js';
import { TEAM } from './land.js';
const { box, cyl, merge } = geo, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), H = Math.PI / 2;

/* ---------- what the paint mirrors: evening sky over brown earth ---------- */
let sky = null; export function mirrored(R) {
  if (sky) return sky; const s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 24, 16), c = new Float32Array(g.attributes.position.count * 3), k = new THREE.Color(); for (let i = 0; i < g.attributes.position.count; i++) { const y = g.attributes.position.getY(i) / 10; y > 0 ? k.set('#d2ab82').lerp(new THREE.Color('#6b8fb0'), Math.min(1, y * 1.7)) : k.set('#5d4a38').lerp(new THREE.Color('#2a221b'), -y); k.toArray(c, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const b = new THREE.Mesh(new THREE.SphereGeometry(1.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 7.6, 5.4) })); b.position.set(-6, 4.4, 4); s.add(b); const p = new THREE.PMREMGenerator(R); sky = p.fromScene(s, .03).texture; p.dispose(); return sky;
}

/* ---------- the computer's drivers ---------- */
const car = (n, b, o) => complete({ n, b, f: 'petrol', ...o });
export const RIVALS = [ // name, flag, plates and spikes, how they like to fight: brave 0..1, thief 0..1 (goes for flags)
  { n: 'Rusty', flag: 'flames', gear: { armour: 2 }, brave: .8, thief: .3, car: () => car('Rusty pickup', 'pickup', { y: 1996, hp: 180, kg: 1900, top: 175, acc: 9.6, d: '4', c: '#8f4526' }) },
  { n: 'Magda', flag: 'crown', gear: { armour: 1 }, brave: .5, thief: .8, car: () => car('Sharp coupe', 'coupe', { y: 2004, hp: 240, kg: 1350, top: 225, acc: 6.4, d: 'r', c: '#7a2f6b' }) },
  { n: 'Bolt', flag: 'thunder', gear: { armour: 1 }, brave: .4, thief: .9, car: () => car('Little racer', 'hatch', { y: 2009, hp: 210, kg: 1180, top: 215, acc: 6.6, d: 'f', c: '#c7a016' }) },
  { n: 'Diesel', flag: 'pirate', gear: { armour: 3 }, brave: .9, thief: .2, car: () => car('Old workhorse', 'suv', { y: 1998, f: 'diesel', hp: 190, kg: 2150, top: 165, acc: 10.4, d: '4', c: '#4d5a3c' }) },
  { n: 'Nails', flag: 'dragon', gear: { armour: 3 }, brave: 1, thief: .4, car: () => car('Family saloon', 'saloon', { y: 1992, hp: 200, kg: 1560, top: 200, acc: 8.0, d: 'r', c: '#3a4148' }) },
  { n: 'Lola', flag: 'heart', gear: { armour: 1 }, brave: .6, thief: .7, car: () => car('Long estate', 'estate', { y: 2001, hp: 205, kg: 1520, top: 210, acc: 7.8, d: '4', c: '#2f6f7a' }) },
];
export const rivalCar = r => (r.e ||= guest(r.car()));

/* ---------- the garage from DriverLand ---------- */
export const garage = { at: 0, cars: [], due: [], look: {}, own: {}, km: {}, keys: {} }; // keys: the names of the imported cars, for the account
const KNOWN = () => CARS.filter(c => !SLOTS.includes(c.id)).map(c => c.id);
export function readGarage(text, now = Date.now()) { // DriverLand's save as text, from the phone or from the account. null when it is none
  let s; try { s = typeof text === 'string' ? JSON.parse(text) : text; } catch (e) { return null; } if (s && s.driverbro && s.save) s = s.save; if (!s || typeof s !== 'object' || !s.km || typeof s.km !== 'object') return null;
  const g = { at: Number.isFinite(s.at) ? s.at : 0, km: {}, look: {}, own: {}, cars: [], due: [], keys: {} }; for (const [k, v] of Object.entries(s.km)) if (Number.isFinite(v) && v >= 0) g.km[k] = v; for (const id of SLOTS) { const d = valid(s.own && s.own[id]); if (d) { g.own[id] = d; setOwn(id, d); const k = s.own[id].key; if (typeof k === 'string' && /^[\w-]{1,40}$/.test(k)) g.keys[id] = k; } }
  const ids = [...KNOWN(), ...SLOTS.filter(id => g.own[id])]; let fit = {}; try { fit = readFit(s.fit, ids, now); } catch (e) { } for (const id of ids) { let l = lookOf(id, s.look && s.look[id]); try { if (fit[id]) for (const e of fit[id].q.slice(0, progress(fit[id], now).done)) l = fitted(l, e); } catch (e) { } g.look[id] = l; }
  try { const q = { km: g.km, own: g.own, gar: null }; q.gar = s.gar && rules.readGar(s.gar, q, now) || rules.newGar(q, true); rules.arrive(q, now); g.cars = rules.slots(q).filter(id => id && rules.inGarage(q, id)); g.due = q.gar.orders.map(o => o.id); } catch (e) { console.error(e); } return g;
}
export function useGarage(g) { if (!g || typeof g !== 'object') return; const ids = l => (Array.isArray(l) ? l : []).filter(id => typeof id === 'string').slice(0, 30); garage.at = Number.isFinite(g.at) ? g.at : 0; garage.look = g.look && typeof g.look === 'object' ? g.look : {}; garage.km = g.km && typeof g.km === 'object' ? g.km : {}; garage.own = {}; for (const id of SLOTS) { const d = valid(g.own && g.own[id]); if (d) { garage.own[id] = d; setOwn(id, d); } } garage.cars = ids(g.cars); garage.due = ids(g.due); garage.keys = {}; for (const id of SLOTS) if (g.keys && typeof g.keys[id] === 'string') garage.keys[id] = g.keys[id]; }
export const nameOf = id => SLOTS.includes(id) ? garage.keys[id] ? `${id}:${garage.keys[id]}` : null : id; // what the account calls this car
const can = () => [...KNOWN(), ...SLOTS.filter(id => garage.own[id])];
export const owned = id => garage.cars.includes(id);
// All cars come from DriverLand: what stands in the garage there can fight here, the rest has to be ordered there first. An empty garage lends you the Yugo, there and here
export const mayDrive = id => can().includes(id) && (owned(id) || garage.all /* only for the tests */ || id === 'nomad' && !garage.cars.some(q => can().includes(q)));
export const rides = () => { const l = can(); return [...new Set(garage.cars.filter(id => l.includes(id))), ...l.filter(id => !owned(id))]; };
export const howTo = id => { const p = rules.priceFor(id); return garage.due.includes(id) ? 'On its way to your garage in DriverLand' : !rules.unlocked({ km: garage.km, own: garage.own }, id) ? 'Not open in DriverLand yet' : `Order it in DriverLand${p ? `, ${p.toLocaleString('en')} scrap` : ', free'}`; };
export const lookFor = id => lookOf(id, garage.look[id]);
export const myCar = id => SLOTS.includes(id) ? [id, lookFor(id), garage.own[id]] : [id, lookFor(id)]; // as friends get told
export function friendCar(c) { // the car of a friend: { spec, look }, or null when that makes no sense. An imported one comes with its figures
  if (!Array.isArray(c) || typeof c[0] !== 'string') return null; let e; try { if (SLOTS.includes(c[0])) { const d = valid(c[2]); e = d && guest(d); } else e = CARS.find(q => q.id === c[0]); if (!e) return null; const l = lookOf(e.id, c[1]); return { spec: loaded(tuned(e, l.t), l.g), look: l }; } catch (x) { return null; }
}
export const rideOf = id => { const c = CARS.find(q => q.id === id), l = lookFor(id); return loaded(tuned(c, l.t), l.g); };

/* ---------- on the road, with guns ---------- */
const models = new Map(), MOST = 12; // by car and look. A car that was built is kept for the next battle, the ones not used for longest go first
export function carModel(id, look, env, who) { // who: the seat it is for. Two players in the same car get two of them
  const k = lookKey(id, look); let m = null, key = k; for (let n = 1; (m = models.get(key)) && m.who && m.who !== who; n++) key = k + '#' + n; for (const o of models.values()) if (o.who === who && o !== m) { o.who = ''; o.root.visible = false; }
  if (!m) { m = buildCar(id, env, look); m.key = key; m.root.visible = false; } m.who = who; models.delete(key); models.set(key, m); if (models.size > MOST) for (const [q, o] of models) if (!o.who && o !== m) { models.delete(q); o.root.removeFromParent(); o.root.traverse(x => { if (x.geometry) x.geometry.dispose(); }); break; } return m;
}
export const release = () => { for (const o of models.values()) { o.who = ''; o.root.visible = false; } }; // everybody gets out
export const lifeOf = kg => Math.round(clamp(70 + 36 * kg, 95, 230)); // tonnes: a heavy car stands more
export const heavy = m => !!m.cab || !!m.tall;
let podGeo = null; const pods = {};
function pod(i) { // a box with four tubes, in the colour of the team
  const l = [box(.86, .30, .62, '#3a3f38', 0, .15, 0), box(.20, .32, .64, TEAM[i], -.10, .15, 0), box(.5, .05, .3, '#1d1f20', 0, -.02, 0)]; for (const y of [.075, .225]) for (const z of [-.155, .155]) l.push(cyl(.062, .062, .02, '#0b0c0d', .435, y, z, 0, 0, H, 10), cyl(.070, .070, .05, '#6d7477', .42, y, z, 0, 0, H, 10)); return merge(l);
}
const down = new THREE.Raycaster(), P = new THREE.Vector3(), D = new THREE.Vector3(0, -1, 0);
export function arm(model, i, gear, env) { // machine guns on the hood, or a gatling on the roof where there is no hood, and the launcher behind it
  const hood = !!model.parts.hood && !model.tall, want = { armour: 0, shock: 0, turrets: 0, front: 0, hull: 0, ram: 0, tank: 0, ...gear, guns: hood ? 1 : 0, gatling: hood ? 0 : 1 }; const g = dressGear(model, want, env);
  if (!model.pod) { const m = model.pod = new THREE.Mesh(pod(i), new THREE.MeshLambertMaterial({ vertexColors: true })); m.castShadow = true; model.body.add(m); model.podI = i; model.root.updateMatrixWorld(true); const x = hood ? Math.min(-.35, model.geo.x0 * .32) : model.cab ? .1 : -.1; let y = 0; for (const dx of [-.4, 0, .4]) { model.root.localToWorld(P.set(x + dx, model.top + 3, 0)); down.set(P, D); down.far = 9; const h = down.intersectObjects(Object.values(model.parts).map(p => p.mesh).filter(q => q.visible), false)[0]; if (h) y = Math.max(y, model.top + 3 - h.distance); } if (y < model.top * .55) y = model.top * .98; m.position.set(x, y + .05, 0); m.scale.setScalar(model.cab ? 1.4 : model.top < 1.42 ? .82 : .95); }
  else if (model.podI !== i) { model.podI = i; model.pod.geometry.dispose(); model.pod.geometry = pod(i); }
  return g;
}
