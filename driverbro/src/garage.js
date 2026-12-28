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

/* ---------- the garage: five places and up to ten, orders, exchanging, scrapping ----------
   save.gar = { cars: [ids], orders: [{ id, from, to, show }], paid: { id: 1 }, day: the day of the last showroom order, places: 5 to 10, slot: { id: the place it stands in, from 1 } }
   Who has more cars than places keeps every one of them. He only cannot get new ones until there is room
   Pure functions on the progress file. `now` is always the time of clock.js, never the phone's clock. Everything that sets the pace stands in the next lines. */
// Scrap Metal is one whole number, save.scrap. It changes only in these two functions, so that the account shared by the three games can follow every change. The caller writes the file once, after the whole step
export const readScrap = v => typeof v === 'number' && v > 0 && v <= 1e9 ? Math.floor(v) : 0;
let desk = null; export const useDesk = d => { desk = d; }; // cloud.js: with it every change is also noted for the account
export function earn(save, kind, amount, carId = '') { const n = readScrap(amount); if (desk) desk.earn(kind, n, carId); else save.scrap = Math.min(1e9, readScrap(save.scrap) + n); return n; }
export function spend(save, item, price, carId = '') { if (readScrap(save.scrap) < price) return false; if (desk) return desk.spend(item, Math.round(price), carId); save.scrap = readScrap(save.scrap) - Math.round(price); return true; }
const MIN = 60000;
export const PLACES = 5, MOST = 10, SLOT = 10000; // places at the start, places at the most, Scrap Metal for each one more
export const WAIT = [5 * MIN, 20 * MIN, 30 * MIN, 40 * MIN, 300 * MIN]; // delivery of the first, second ... fifth car and every one after it
export const SHOW_WAIT = 10 * MIN;                                      // delivery from the showroom, one order a day
export const KIND = { nomad: ['Small car', 100], astra: ['Compact car', 150], zafira: ['Family car', 200], leon: ['Sports car', 350], mazda: ['Coupe', 250], bmw: ['Saloon', 250], scorpion: ['Dune buggy', 300], sprinter: ['Camper van', 1000], atlas: ['SUV', 500], hauler: ['6x6 truck', 800], hxcrane: ['8x8 truck', 1000], hxcargo: ['8x8 truck', 900], own1: ['Imported car', 200], own2: ['Imported car', 300] }; // what it is, and its Scrap Metal
export const TOW = 100; // Scrap Metal for one trip of the tow truck
export const fuelCost = (id, own) => ['hauler', 'hxcrane', 'hxcargo'].includes(id) || own && own.kg > 6000 ? 35 : id === 'atlas' || id === 'sprinter' || own && ['suv', 'pickup', 'van'].includes(own.b) ? 14 : 7; // Scrap Metal for one fill-up: trucks, SUVs and vans, all other cars. own: the data of an imported car
export const pay = (save, item, price, carId) => { const n = Math.min(readScrap(save.scrap), price); return n && spend(save, item, n, carId) ? n : 0; }; // who has less pays what is there, so nobody is ever stuck. What was paid
export const USED = { nomad: 0, astra: 300, zafira: 400, leon: 700, mazda: 500, bmw: 500, atlas: 1000, hauler: 1600, hxcrane: 2000, hxcargo: 1800 }; // what the used cars of the showroom cost: twice their Scrap Metal. The Yugo stays free, so nobody is ever without a car
export const priceFor = id => Object.hasOwn(SHOW, id) ? SHOW[id] : USED[id] || 0;
export const AGAIN = .1; // a car that was ordered again pays this part, so nobody gets rich by ordering and scrapping
const own = id => id === 'own1' || id === 'own2', real = (save, id) => Object.hasOwn(KIND, id) && (!own(id) || !!(save.own && save.own[id]));
export const inGarage = (save, id) => save.gar.cars.includes(id);
export const loan = (save, id) => id === 'nomad' && !save.gar.cars.length; // an empty garage lends you the Yugo, so nobody ever stands there without a car
export const ordered = (save, id) => save.gar.orders.find(o => o.id === id);
export const placesOf = save => Math.min(MOST, Math.max(PLACES, Math.floor(+save.gar.places) || PLACES));
export const taken = save => save.gar.cars.length + save.gar.orders.length;
export const free = save => Math.max(0, placesOf(save) - taken(save));
export function slots(save) { // every car and every order has its own place and stays in it. Returns [id by place], place 1 first
  const g = save.gar, ids = [...g.cars, ...g.orders.map(o => o.id)], at = {}, used = new Set(); for (const id of ids) { const n = g.slot && g.slot[id]; if (Number.isInteger(n) && n > 0 && n <= Math.max(MOST, ids.length) && !used.has(n)) { at[id] = n; used.add(n); } }
  let n = 1; for (const id of ids) if (!at[id]) { while (used.has(n)) n++; at[id] = n; used.add(n); } g.slot = at; const l = Array(Math.max(placesOf(save), ...used)).fill(''); for (const id in at) l[at[id] - 1] = id; return l;
}
export function parkAt(save, id, n) { // the player left this car on place n: it keeps that place. An order that was waiting for it moves to the car's old one
  if (!inGarage(save, id) || !Number.isInteger(n) || n < 1 || n > Math.max(placesOf(save), taken(save))) return false; slots(save); const at = save.gar.slot, was = at[id]; if (was === n) return false; const other = Object.keys(at).find(c => at[c] === n); if (other && inGarage(save, other)) return false; if (other) at[other] = was; at[id] = n; return true;
}
export function buySlot(save) { const n = placesOf(save); if (n >= MOST || !spend(save, 'garageslot', SLOT)) return false; save.gar.places = n + 1; return true; }
export const dayOf = now => { const d = new Date(now); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
export function offer(save, id, now, room = free(save) > 0) { // can this car be ordered now? room: false when no place is free -> { ok, why, wait, price }
  const show = Object.hasOwn(SHOW, id), wait = show ? SHOW_WAIT : WAIT[Math.min(PLACES - 1, taken(save))], price = priceFor(id), no = why => ({ ok: false, why, wait, price });
  if (!real(save, id) || !unlocked(save, id)) return no('locked'); if (inGarage(save, id)) return no('here'); if (ordered(save, id)) return no('ordered'); if (!room) return no('full'); if (show && save.gar.day === dayOf(now)) return no('day'); if (price > save.scrap) return no('price');
  return { ok: true, why: '', wait, price };
}
export function order(save, id, now, room) { const o = offer(save, id, now, room); if (!o.ok) return false; const show = Object.hasOwn(SHOW, id); if (!spend(save, 'carorder', o.price, id)) return false; save.gar.orders.push({ id, from: now, to: now + o.wait, show: show ? 1 : 0, ...(o.price ? { paid: o.price } : {}) }); if (show) save.gar.day = dayOf(now); slots(save); return true; }
export function cancel(save, id) { const i = save.gar.orders.findIndex(o => o.id === id); if (i < 0) return false; const o = save.gar.orders[i], back = o.paid ?? (o.show ? SHOW[id] || 0 : 0); if (back) earn(save, 'ordercancel', back, id); // exactly what was paid. Orders of older versions do not say it: the showroom's were paid, the others were free
  save.gar.orders.splice(i, 1); slots(save); return true; }
export function arrive(save, now) { const l = save.gar.orders.filter(o => o.to <= now); if (l.length) { save.gar.orders = save.gar.orders.filter(o => o.to > now); for (const o of l) if (!inGarage(save, o.id)) save.gar.cars.push(o.id); slots(save); } return l.map(o => o.id); }
export const worth = (save, id) => Math.round(KIND[id][1] * (save.gar.paid[id] ? AGAIN : 1));
export function scrap(save, id) { // takes the car out and pays once. Kilometres, unlocks, paint and parts stay in the file for the day it is ordered again
  const i = save.gar.cars.indexOf(id); if (i < 0) return 0; const n = worth(save, id); save.gar.cars.splice(i, 1); earn(save, 'scrapcar', n, id); save.gar.paid[id] = 1; slots(save); return n;
}
export function trade(save, old, id, now) { // what an exchange would be: old is worth its Scrap Metal, the new car takes its place. -> { ok, why, wait, price, value }. Changes nothing
  const value = inGarage(save, old) ? worth(save, old) : 0, o = offer({ ...save, scrap: readScrap(save.scrap) + value, gar: { ...save.gar, cars: save.gar.cars.filter(c => c !== old) } }, id, now, true); /* one for one also works with more cars than places */ return { ...o, value, ok: o.ok && inGarage(save, old) && old !== id };
}
export function exchange(save, old, id, now) { // all or nothing: everything is checked before the old car goes
  const t = trade(save, old, id, now); if (!t.ok) return null; slots(save); const place = save.gar.slot[old]; scrap(save, old); if (!order(save, id, now, true)) return null; const at = save.gar.slot, other = Object.keys(at).find(c => at[c] === place && c !== id); if (other) at[other] = at[id]; at[id] = place; return t;
}
export function newGar(save, old) { // old: a player from before 5.23, who keeps every car he had
  const g = { cars: [], orders: [], paid: {}, day: '', places: PLACES, slot: {} }; if (old) { g.cars = Object.keys(KIND).filter(id => real(save, id) && (id === 'scorpion' ? total(save) >= 500 : !Object.hasOwn(SHOW, id) && unlocked(save, id))); } return g;
}
export function readGar(s, save, now) { // from a file, so nothing in it is trusted
  if (!s || typeof s !== 'object' || !Array.isArray(s.cars) || !Array.isArray(s.orders)) return null; const g = newGar(save, false), n = (v, hi) => typeof v === 'number' && v >= 0 && v <= hi; g.cars = [...new Set(s.cars)].filter(id => typeof id === 'string' && real(save, id)); if (Number.isInteger(s.places)) g.places = Math.min(MOST, Math.max(PLACES, s.places));
  for (const o of s.orders) if (o && typeof o.id === 'string' && real(save, o.id) && !g.cars.includes(o.id) && !g.orders.some(q => q.id === o.id) && n(o.from, 1e14) && n(o.to, 1e14)) { const len = Math.min(WAIT[PLACES - 1], Math.max(0, o.to - o.from)), to = Math.min(o.to, now + len); g.orders.push({ id: o.id, from: to - len, to, show: o.show ? 1 : 0, ...(o.paid === priceFor(o.id) && o.paid ? { paid: o.paid } : {}) }); }
  for (const id in KIND) if (s.paid && s.paid[id]) g.paid[id] = 1; if (typeof s.day === 'string' && /^\d{4}-\d\d?-\d\d?$/.test(s.day)) g.day = s.day; g.slot = s.slot && typeof s.slot === 'object' ? { ...s.slot } : {}; slots({ gar: g }); return g;
}
