// The player's own garage from DriverBro: which cars are unlocked there, how they look and how they are tuned, and the imported ones.
// It is only ever read, from the DriverBro app on the same phone or from a DriverBro backup file. What is kept here is a copy.
import { numbers } from 'engine';
import { CARS, lookOf, loaded, tuned } from 'driverbro/cars.js';
import { SLOTS, valid, setOwn } from 'driverbro/own.js';
import { fitted, progress, readFit } from 'driverbro/fitting.js';
const FREE = ['nomad', 'astra', 'zafira'], AT = { mazda: 100, bmw: 200, scorpion: 500, atlas: 1000 }, EACH = 500; // DriverBro's own rules, to be shared once it offers them
const SEATS = { nomad: 4, astra: 4, zafira: 6, bmw: 4, mazda: 4, atlas: 4, hauler: 5 }, SEATS_OWN = { hatch: 4, saloon: 4, estate: 4, coupe: 3, super: 1, suv: 4, mpv: 6, pickup: 4 }; // free seats beside the driver. No open cars, buses or diggers: nothing would keep the dead out
export const garage = { at: 0, km: {}, look: {}, own: {} }, total = () => Object.values(garage.km).reduce((a, b) => a + b, 0);
// a DriverBro save, or the backup file made from one -> what this game needs of it, or null
export function readGarage(text, now = Date.now()) {
  let s; try { s = JSON.parse(text); } catch (e) { return null; } if (s && s.driverbro && s.save) s = s.save; if (!s || typeof s !== 'object' || !s.km || typeof s.km !== 'object' || Array.isArray(s.km)) return null;
  const g = { at: Number.isFinite(s.at) ? s.at : now, km: numbers(s.km, 0, 1e7), look: {}, own: {} }, ids = Object.keys(SEATS).concat(SLOTS); for (const id of SLOTS) { const d = valid(s.own && s.own[id]); if (d) { g.own[id] = d; setOwn(id, d); } } // its colour has to be known before its look can be read
  const fit = readFit(s.fit, ids, now); for (const id of ids) { if (SLOTS.includes(id) && !g.own[id]) continue; let l = lookOf(id, s.look && s.look[id]); if (fit[id]) for (const e of fit[id].q.slice(0, progress(fit[id], now).done)) l = fitted(l, e); g.look[id] = l; } return g;
}
export function useGarage(g) { // also with what an older run of this game stored
  const ok = g && typeof g === 'object' ? g : {}; garage.at = Number.isFinite(ok.at) ? ok.at : 0; garage.km = numbers(ok.km, 0, 1e7); garage.look = ok.look && typeof ok.look === 'object' ? ok.look : {}; garage.own = {};
  for (const id of SLOTS) { const d = valid(ok.own && ok.own[id]); if (d) { garage.own[id] = d; setOwn(id, d); } }
}
export const unlocked = id => { const k = n => garage.km[n] || 0; return FREE.includes(id) || id === 'own1' ? true : id === 'own2' ? k('hauler') >= EACH : id === 'hauler' ? unlocked('atlas') && k('scorpion') >= EACH && k('atlas') >= EACH : total() >= AT[id]; };
export const need = id => id === 'hauler' ? `${EACH} km in the Scorpion and in the ML 550` : `${AT[id]} km`;
export const rides = () => [...Object.keys(SEATS), ...SLOTS.filter(id => garage.own[id] && SEATS_OWN[garage.own[id].b])];
export const lookFor = id => lookOf(id, garage.look[id]);
export function rideOf(id) { const c = CARS.find(q => q.id === id), l = lookFor(id); return { ...loaded(tuned(c, l.t), l.g), seats: SEATS[id] || SEATS_OWN[garage.own[id].b] }; }
