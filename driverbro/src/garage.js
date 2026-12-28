// Which cars the kilometres have unlocked. Pure rules on the progress file, so another game that reads the same file agrees with this one.
export const FREE = ['nomad', 'astra', 'zafira', 'leon']; // cars that can be ordered from the start
export const AT = { mazda: 100, bmw: 200, atlas: 1000 }; // total km that unlocks each car
export const SHOW = { scorpion: 0, sprinter: 3000 }; // cars of the showroom and their price in Scrap Metal. They need no kilometres
export const BY = { hxcrane: ['nomad', 50], hxcargo: ['leon', 50] };     // the 8x8 trucks: km in one certain car
export const NEED_EACH = 500;                                          // km in EACH of Scorpion and ML 550 for the truck
export const DREAM = 220;                                               // km in the truck for the second import, the dream car
const km = (save, id) => +(save.km && save.km[id]) || 0;
export const total = save => Object.values(save.km || {}).reduce((a, b) => a + (+b || 0), 0);
export function unlocked(save, id) {
  if (FREE.includes(id) || Object.hasOwn(SHOW, id) || id === 'own1') return true;
  if (Object.hasOwn(BY, id)) return km(save, BY[id][0]) >= BY[id][1];
  if (id === 'own2') return km(save, 'hauler') >= DREAM;
  if (id === 'hauler') return unlocked(save, 'atlas') && km(save, 'scorpion') >= NEED_EACH && km(save, 'atlas') >= NEED_EACH;
  return total(save) >= AT[id]; // an unknown car stays locked
}

/* ---------- the garage: five places, orders, scrapping ----------
   save.gar = { cars: [ids], orders: [{ id, from, to, show }], paid: { id: 1 }, day: the day of the last showroom order, pick: 1 while a player from before 5.23 still has to choose his five }
   Pure functions on the progress file. `now` is always the time of clock.js, never the phone's clock. Everything that sets the pace stands in the next lines. */
// Scrap Metal is one whole number, save.scrap. It changes only in these two functions, so that the account shared by the three games can follow every change. The caller writes the file once, after the whole step
export const readScrap = v => typeof v === 'number' && v > 0 && v <= 1e9 ? Math.floor(v) : 0;
let desk = null; export const useDesk = d => { desk = d; }; // cloud.js: with it every change is also noted for the account
export function earn(save, kind, amount, carId = '') { const n = readScrap(amount); if (desk) desk.earn(kind, n, carId); else save.scrap = Math.min(1e9, readScrap(save.scrap) + n); return n; }
export function spend(save, item, price, carId = '') { if (readScrap(save.scrap) < price) return false; if (desk) return desk.spend(item, Math.round(price), carId); save.scrap = readScrap(save.scrap) - Math.round(price); return true; }
const MIN = 60000;
export const PLACES = 5;
export const WAIT = [5 * MIN, 20 * MIN, 30 * MIN, 40 * MIN, 300 * MIN]; // delivery of the first, second ... fifth car
export const SHOW_WAIT = 10 * MIN;                                      // delivery from the showroom, one order a day
export const KIND = { nomad: ['Small car', 100], astra: ['Compact car', 150], zafira: ['Family car', 200], leon: ['Sports car', 350], mazda: ['Coupe', 250], bmw: ['Saloon', 250], scorpion: ['Dune buggy', 300], sprinter: ['Camper van', 1000], atlas: ['SUV', 500], hauler: ['6x6 truck', 800], hxcrane: ['8x8 truck', 1000], hxcargo: ['8x8 truck', 900], own1: ['Imported car', 200], own2: ['Imported car', 300] }; // what it is, and its Scrap Metal
export const TOW = 100; // Scrap Metal for one trip of the tow truck
export const fuelCost = (id, own) => ['hauler', 'hxcrane', 'hxcargo'].includes(id) || own && own.kg > 6000 ? 35 : id === 'atlas' || id === 'sprinter' || own && ['suv', 'pickup', 'van'].includes(own.b) ? 14 : 7; // Scrap Metal for one fill-up: trucks, SUVs and vans, all other cars. own: the data of an imported car
export const pay = (save, item, price, carId) => { const n = Math.min(readScrap(save.scrap), price); return n && spend(save, item, n, carId) ? n : 0; }; // who has less pays what is there, so nobody is ever stuck. What was paid
export const AGAIN = .1; // a car that was ordered again pays this part, so nobody gets rich by ordering and scrapping
const own = id => id === 'own1' || id === 'own2', real = (save, id) => Object.hasOwn(KIND, id) && (!own(id) || !!(save.own && save.own[id]));
export const inGarage = (save, id) => save.gar.cars.includes(id);
export const loan = (save, id) => id === 'nomad' && !save.gar.cars.length; // an empty garage lends you the Yugo, so nobody ever stands there without a car
export const ordered = (save, id) => save.gar.orders.find(o => o.id === id);
export const free = save => PLACES - save.gar.cars.length - save.gar.orders.length;
export const dayOf = now => { const d = new Date(now); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
export function offer(save, id, now) { // can this car be ordered now? -> { ok, why, wait, price }
  const show = Object.hasOwn(SHOW, id), wait = show ? SHOW_WAIT : WAIT[Math.min(PLACES - 1, save.gar.cars.length + save.gar.orders.length)], price = show ? SHOW[id] : 0, no = why => ({ ok: false, why, wait, price });
  if (!real(save, id) || !unlocked(save, id)) return no('locked'); if (inGarage(save, id)) return no('here'); if (ordered(save, id)) return no('ordered'); if (save.gar.pick || free(save) < 1) return no('full'); if (show && save.gar.day === dayOf(now)) return no('day'); if (price > save.scrap) return no('price');
  return { ok: true, why: '', wait, price };
}
export function order(save, id, now) { const o = offer(save, id, now); if (!o.ok) return false; const show = Object.hasOwn(SHOW, id); if (!spend(save, 'carorder', o.price, id)) return false; save.gar.orders.push({ id, from: now, to: now + o.wait, show: show ? 1 : 0 }); if (show) save.gar.day = dayOf(now); return true; }
export function cancel(save, id) { const i = save.gar.orders.findIndex(o => o.id === id); if (i < 0) return false; if (save.gar.orders[i].show) earn(save, 'ordercancel', SHOW[id] || 0, id); save.gar.orders.splice(i, 1); return true; }
export function arrive(save, now) { const l = save.gar.orders.filter(o => o.to <= now); if (l.length) { save.gar.orders = save.gar.orders.filter(o => o.to > now); for (const o of l) if (!inGarage(save, o.id)) save.gar.cars.push(o.id); } return l.map(o => o.id); }
export const worth = (save, id) => Math.round(KIND[id][1] * (save.gar.paid[id] ? AGAIN : 1));
export function scrap(save, id) { // takes the car out and pays once. Kilometres, unlocks, paint and parts stay in the file for the day it is ordered again
  const i = save.gar.cars.indexOf(id); if (i < 0) return 0; const n = worth(save, id); save.gar.cars.splice(i, 1); earn(save, 'scrapcar', n, id); save.gar.paid[id] = 1; return n;
}
export function newGar(save, old) { // old: a player from before 5.23, who keeps every car he had
  const g = { cars: [], orders: [], paid: {}, day: '' }; if (old) { g.cars = Object.keys(KIND).filter(id => real(save, id) && (id === 'scorpion' ? total(save) >= 500 : !Object.hasOwn(SHOW, id) && unlocked(save, id))); if (g.cars.length > PLACES) g.pick = 1; } return g;
}
export function readGar(s, save, now) { // from a file, so nothing in it is trusted
  if (!s || typeof s !== 'object' || !Array.isArray(s.cars) || !Array.isArray(s.orders)) return null; const g = newGar(save, false), n = (v, hi) => typeof v === 'number' && v >= 0 && v <= hi; g.cars = [...new Set(s.cars)].filter(id => typeof id === 'string' && real(save, id)); if (s.pick && g.cars.length > PLACES) g.pick = 1; else g.cars.length = Math.min(g.cars.length, PLACES);
  for (const o of s.orders) if (o && typeof o.id === 'string' && real(save, o.id) && !g.cars.includes(o.id) && !g.orders.some(q => q.id === o.id) && n(o.from, 1e14) && n(o.to, 1e14) && (g.pick || g.cars.length + g.orders.length < PLACES)) { const len = Math.min(WAIT[PLACES - 1], Math.max(0, o.to - o.from)), to = Math.min(o.to, now + len); g.orders.push({ id: o.id, from: to - len, to, show: o.show ? 1 : 0 }); }
  for (const id in KIND) if (s.paid && s.paid[id]) g.paid[id] = 1; if (typeof s.day === 'string' && /^\d{4}-\d\d?-\d\d?$/.test(s.day)) g.day = s.day; return g;
}
