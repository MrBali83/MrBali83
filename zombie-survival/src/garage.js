// The player's own garage from DriverBro: which cars are unlocked there, how they look and how they are tuned, and the imported ones.
// It is only ever read, from the DriverBro app on the same phone or from a DriverBro backup file. What is kept here is a copy.
import { numbers } from 'engine';
import { CARS, lookOf, loaded, tuned } from 'driverbro/cars.js';
import { SLOTS, valid, setOwn } from 'driverbro/own.js';
import * as sync from './sync.js';
import * as rules from 'driverbro/garage.js';
import { fitted, progress, readFit, HOMES } from 'driverbro/fitting.js';
import { real, ours } from './van.js';
const SEATS = { nomad: 4, astra: 4, leon: 4, bmw: 4, mazda: 4, zafira: 6, atlas: 4, van: 8, hauler: 11, hxcrane: 4, hxcargo: 13 } /* from the smallest to the biggest, as they open */, HOME = 15, SEATS_OWN = { hatch: 4, saloon: 4, estate: 4, coupe: 3, super: 1, suv: 4, mpv: 6, pickup: 4, van: 8, bus: 16 }; // free seats beside the driver. No open cars and no diggers: nothing would keep the dead out
export const garage = { at: 0, km: {}, look: {}, own: {}, keys: {}, order: [], due: [], sync: sync.clean() }; // order: the cars in the garage of DriverLand, place by place. due: ordered there and still on the way
let here = sync.clean(); export const useSync = s => { here = s; }; // this game's own part, see sync.js
export const nameOf = id => sync.nameOf(real(id), SLOTS.includes(id), garage.keys), fuelOf = id => sync.fuelOf(here, garage.sync, nameOf(id)), burned = (id, share) => sync.burned(here, nameOf(id), share), driven = (id, km) => { const n = nameOf(id); if (n && Number.isFinite(km)) here.km[n] = (here.km[n] || 0) + km; };
const all = () => { const km = { ...garage.km }; for (const id of new Set([...Object.keys(km), ...Object.keys(SEATS).map(real), ...SLOTS])) { const d = sync.fresh(here, garage.sync, nameOf(id)); if (d) km[id] = (km[id] || 0) + d; } return { km }; }; // both games together
export const total = () => rules.total(all()), kmOf = id => all().km[real(id)] || 0;
// a DriverBro save, or the backup file made from one -> what this game needs of it, or null
// `at` stands in for a save without a time of its own; `now` is the clock its fittings run on
export function readGarage(text, at = Date.now(), now = Date.now()) {
  let s; try { s = JSON.parse(text); } catch (e) { return null; } if (s && s.driverbro && s.save) s = s.save; if (!s || typeof s !== 'object' || !s.km || typeof s.km !== 'object' || Array.isArray(s.km)) return null;
  const g = { at: Number.isFinite(s.at) ? s.at : at, km: numbers(s.km, 0, 1e7), look: {}, own: {}, keys: {}, sync: sync.clean(s.sync) }, ids = Object.keys(SEATS).map(real).concat(SLOTS); for (const [k, v] of Object.entries(garage.km)) if (s.km[k] === null) g.km[k] = v; /* DriverBro 5.1.0 could lose a number: what was known stays */ for (const id of SLOTS) { const d = valid(s.own && s.own[id]); if (d) { g.own[id] = d; setOwn(id, d); const k = s.own[id].key; if (typeof k === 'string' && /^[\w-]{1,40}$/.test(k)) g.keys[id] = k; } } // its colour has to be known before its look can be read
  const fit = readFit(s.fit, ids, now); for (const id of ids) { if (SLOTS.includes(id) && !g.own[id]) continue; let l = lookOf(id, s.look && s.look[id]); if (fit[id]) for (const e of fit[id].q.slice(0, progress(fit[id], now).done)) l = fitted(l, e); g.look[ours(id)] = l; }
  [g.order, g.due] = parked(s, g, now); return g;
}
const parked = (s, g, now) => { try { const save = { km: g.km, own: g.own, gar: null }; save.gar = s.gar && rules.readGar(s.gar, save, now) || rules.newGar(save, true); /* a DriverLand from before its garage: what it would give that player */ rules.arrive(save, now); /* what was delivered since DriverLand ran last */ return [rules.slots(save).filter(id => id && rules.inGarage(save, id)).map(ours), save.gar.orders.map(o => ours(o.id))]; } catch (e) { console.error(e); return [[], []]; } };
export function useGarage(g) { // also with what an older run of this game stored
  const ok = g && typeof g === 'object' ? g : {}; garage.at = Number.isFinite(ok.at) ? ok.at : 0; garage.km = numbers(ok.km, 0, 1e7); garage.look = ok.look && typeof ok.look === 'object' ? ok.look : {}; garage.own = {}; garage.sync = sync.clean(ok.sync); garage.keys = {}; const ids = l => (Array.isArray(l) ? l : []).filter(id => typeof id === 'string').slice(0, 30); garage.order = ids(ok.order); garage.due = ids(ok.due); for (const id of SLOTS) if (ok.keys && typeof ok.keys[id] === 'string') garage.keys[id] = ok.keys[id];
  for (const id of SLOTS) { const d = valid(ok.own && ok.own[id]); if (d) { garage.own[id] = d; setOwn(id, d); } }
  if (garage.at && !Array.isArray(ok.order)) garage.order = parked({}, garage, Date.now())[0]; // stored before 0.67.0, until DriverLand is read again
}
const can = () => [...Object.keys(SEATS), ...SLOTS.filter(id => garage.own[id] && SEATS_OWN[garage.own[id].b])];
export const owned = id => garage.order.includes(id);
// All cars come from DriverLand (the person, 28 December 2026): what stands in the garage there can be driven here, the rest has to be ordered there first. An empty garage lends you the Yugo, there and here
export const mayDrive = id => { const l = can(); return l.includes(id) && (owned(id) || garage.all /* only for the tests */ || id === 'nomad' && !garage.order.some(q => l.includes(q))); };
export const howTo = id => { const p = rules.priceFor(real(id)), s = { ...all(), own: garage.own }; return garage.due.includes(id) ? 'On its way to your garage in DriverLand' : !rules.unlocked(s, real(id)) ? 'Not open in DriverLand yet' : `Order it in DriverLand${p ? `, ${p.toLocaleString('en')} scrap` : ', free'}`; };
export function landed(id) { if (!owned(id)) garage.order.push(id); } // the ticket of the ship is the proof that it stands there
export const rides = () => { const l = can(); return [...new Set(garage.order.filter(id => l.includes(id))), ...l.filter(id => !owned(id))]; }; // first the cars of the player's garage in DriverLand in the order of their places, then the others.
export const lookFor = id => lookOf(id, garage.look[id]);
export const seatsOf = (id, l) => HOMES.includes(id) && l && l.g ? HOME : SEATS[id] || 4; // an 8x8 with the living box takes twelve in there and three beside the driver
export function rideOf(id) { const c = CARS.find(q => q.id === id), l = lookFor(id); return { ...loaded(tuned(c, l.t), l.g), seats: garage.own[id] ? SEATS_OWN[garage.own[id].b] : seatsOf(id, l) }; }
