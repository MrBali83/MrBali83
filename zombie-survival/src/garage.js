// The player's own garage from DriverBro: which cars are unlocked there, how they look and how they are tuned, and the imported ones.
// It is only ever read, from the DriverBro app on the same phone or from a DriverBro backup file. What is kept here is a copy.
import { numbers } from 'engine';
import { CARS, lookOf, loaded, tuned } from 'driverbro/cars.js';
import { SLOTS, valid, setOwn } from 'driverbro/own.js';
import * as sync from './sync.js';
import * as rules from 'driverbro/garage.js';
import { fitted, progress, readFit, HOMES } from 'driverbro/fitting.js';
import { carNeed } from './unlocks.js';
setOwn('van', valid({ n: 'Mercedes Sprinter', y: 2014, b: 'van', f: 'diesel', hp: 190, kg: 2150, top: 165, acc: 12.6, cyl: 6, d: 'r', g: 6, l: 5910, w: 1990, h: 2520, wb: 3665, c: '#d7dad6', e: [] })); // this game's own van, made the way DriverBro makes imported cars
const SEATS = { nomad: 4, astra: 4, leon: 4, bmw: 4, mazda: 4, zafira: 6, atlas: 4, van: 8, hauler: 11, hxcrane: 4, hxcargo: 13 } /* from the smallest to the biggest, as they open */, HOME = 15, SEATS_OWN = { hatch: 4, saloon: 4, estate: 4, coupe: 3, super: 1, suv: 4, mpv: 6, pickup: 4, van: 8, bus: 16 }; // free seats beside the driver. No open cars and no diggers: nothing would keep the dead out
export const garage = { at: 0, km: {}, look: {}, own: {}, keys: {}, sync: sync.clean() };
let here = sync.clean(); export const useSync = s => { here = s; }; // this game's own part, see sync.js
export const nameOf = id => sync.nameOf(id, SLOTS.includes(id), garage.keys), fuelOf = id => sync.fuelOf(here, garage.sync, nameOf(id)), burned = (id, share) => sync.burned(here, nameOf(id), share), driven = (id, km) => { const n = nameOf(id); if (n && Number.isFinite(km)) here.km[n] = (here.km[n] || 0) + km; };
const all = () => { const km = { ...garage.km }; for (const id of new Set([...Object.keys(km), ...Object.keys(SEATS), ...SLOTS])) { const d = sync.fresh(here, garage.sync, nameOf(id)); if (d) km[id] = (km[id] || 0) + d; } return { km }; }; // both games together
export const total = () => rules.total(all()), kmOf = id => all().km[id] || 0;
// a DriverBro save, or the backup file made from one -> what this game needs of it, or null
// `at` stands in for a save without a time of its own; `now` is the clock its fittings run on
export function readGarage(text, at = Date.now(), now = Date.now()) {
  let s; try { s = JSON.parse(text); } catch (e) { return null; } if (s && s.driverbro && s.save) s = s.save; if (!s || typeof s !== 'object' || !s.km || typeof s.km !== 'object' || Array.isArray(s.km)) return null;
  const g = { at: Number.isFinite(s.at) ? s.at : at, km: numbers(s.km, 0, 1e7), look: {}, own: {}, keys: {}, sync: sync.clean(s.sync) }, ids = Object.keys(SEATS).concat(SLOTS); for (const [k, v] of Object.entries(garage.km)) if (s.km[k] === null) g.km[k] = v; /* DriverBro 5.1.0 could lose a number: what was known stays */ for (const id of SLOTS) { const d = valid(s.own && s.own[id]); if (d) { g.own[id] = d; setOwn(id, d); const k = s.own[id].key; if (typeof k === 'string' && /^[\w-]{1,40}$/.test(k)) g.keys[id] = k; } } // its colour has to be known before its look can be read
  const fit = readFit(s.fit, ids, now); for (const id of ids) { if (SLOTS.includes(id) && !g.own[id]) continue; let l = lookOf(id, s.look && (s.look[id] || id === 'van' && s.look.sprinter)); /* our van is DriverLand's Sprinter and wears its paint */ if (fit[id]) for (const e of fit[id].q.slice(0, progress(fit[id], now).done)) l = fitted(l, e); g.look[id] = l; } return g;
}
export function useGarage(g) { // also with what an older run of this game stored
  const ok = g && typeof g === 'object' ? g : {}; garage.at = Number.isFinite(ok.at) ? ok.at : 0; garage.km = numbers(ok.km, 0, 1e7); garage.look = ok.look && typeof ok.look === 'object' ? ok.look : {}; garage.own = {}; garage.sync = sync.clean(ok.sync); garage.keys = {}; for (const id of SLOTS) if (ok.keys && typeof ok.keys[id] === 'string') garage.keys[id] = ok.keys[id];
  for (const id of SLOTS) { const d = valid(ok.own && ok.own[id]); if (d) { garage.own[id] = d; setOwn(id, d); } }
}
export const needOf = id => carNeed(id, garage.own[id] && garage.own[id].b); // zombies to kill for it. Kilometres open cars only in DriverBro
export const rides = () => [...Object.keys(SEATS), ...SLOTS.filter(id => garage.own[id] && SEATS_OWN[garage.own[id].b])];
export const lookFor = id => lookOf(id, garage.look[id]);
export const seatsOf = (id, l) => HOMES.includes(id) && l && l.g ? HOME : SEATS[id] || 4; // an 8x8 with the living box takes twelve in there and three beside the driver
export function rideOf(id) { const c = CARS.find(q => q.id === id), l = lookFor(id); return { ...loaded(tuned(c, l.t), l.g), seats: garage.own[id] ? SEATS_OWN[garage.own[id].b] : seatsOf(id, l) }; }
