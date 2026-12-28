// What opens with all kills of all runs together: the vehicles (the person's list of 26 December 2026) and what the workshop sells (25 December 2026).
// Not in the second list, so open from the start: the gas station's guns, new pumps and doors, standard bullets and the spare pack.
export const CAR = { nomad: 0, astra: 200, leon: 500, bmw: 500, mazda: 500, zafira: 1000, atlas: 2200, van: 5000, hauler: 10000, hxcrane: 20000, hxcargo: 20000 };
const BODY = { hatch: 200, saloon: 500, estate: 500, coupe: 500, super: 500, mpv: 1000, suv: 2200, pickup: 2200, van: 5000, bus: 10000 }; // imported ones, by their size
export const carNeed = (id, body) => CAR[id] ?? BODY[body] ?? Infinity;
const CARS = { 200: 'Opel Astra', 500: 'Leon, BMW and Mazda', 1000: 'Opel Zafira', 2200: 'ML 550', 5000: 'Mercedes Sprinter', 10000: 'Mercedes Explorer', 20000: 'HX2 8x8 trucks' };
export const nextCar = kills => { const at = Object.keys(CARS).map(Number).find(n => n > kills); return at ? { at, name: CARS[at] } : null; };
export const NEED = {
  armour: [0, 0, 50, 350], guns: [0, 200, 3000, 7000], tank: [0, 500], ram: [0, 750], shock: [0, 1000, 3000, 7000], gatling: [0, 1500, 3000, 7000], turrets: [0, 2000, 3000, 7000],
  blamp: [0, 2500], bbags: [0, 2500], hull: [0, 4000, 6000, 8500], front: [0, 5000, 5000, 7000], diamond: [0, 10000], rap: [0, 2000], rfire: [0, 5000], rhe: [0, 20000],
};
export const need = (k, n = 1) => NEED[k] ? NEED[k][n] || 0 : 0; // kills for level n
const OPENS = { 50: 'Window grilles', 200: 'Machine guns', 350: 'Spikes and wheel plates', 500: 'Extra fuel tank', 750: 'Front metal plates', 1000: 'Anhilator', 1500: 'Gatling gun', 2000: 'Four roof guns, piercing bullets', 2500: 'Station search lights and sandbags', 3000: 'Weapons level 2', 4000: 'Outer plates for trucks', 5000: 'Front gatling, incendiary bullets', 6000: 'Window cages for trucks', 7000: 'Weapons level 3', 8500: 'Plough and full shell', 10000: 'Diamond tip bullets', 20000: 'Explosive bullets' };
// said shortly before: the last tenth, but not more than 200 kills, and the last 25
export function closeTo(kills) {
  const at = [...new Set([...Object.keys(CARS), ...Object.keys(OPENS)].map(Number))].sort((a, b) => a - b).find(n => n > kills), left = at - kills; if (!at || left !== Math.min(200, at / 10) && !(left === 25 && at > 250)) return null;
  return [`Next: ${[CARS[at], OPENS[at]].filter(Boolean).join(', ')}`, `${left} more ${left === 1 ? 'kill' : 'kills'}`, kills / at];
}
export function opened(kills) { // said when it happens: [title, text], or null
  const car = CARS[kills], item = OPENS[kills], n = kills.toLocaleString('en'); if (!car && !item) return null;
  return [`Unlocked: ${[car, item].filter(Boolean).join(', ')}`, `${n} kills. ${car ? 'New in your garage' + (item ? ' and in the workshop.' : '.') : 'You can buy it in the workshop now.'}`];
}
