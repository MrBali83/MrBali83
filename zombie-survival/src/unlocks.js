// What the workshop sells opens with all kills of all runs together (the person's list of 25 December 2026). The cars come from DriverLand, see garage.js.
// Not in the second list, so open from the start: the gas station's guns, new pumps and doors, standard bullets and the spare pack.
export const NEED = {
  armour: [0, 0, 50, 350], guns: [0, 200, 3000, 7000], tank: [0, 500], ram: [0, 750], shock: [0, 1000, 3000, 7000], gatling: [0, 1500, 3000, 7000], turrets: [0, 2000, 3000, 7000],
  blamp: [0, 2500], bbags: [0, 2500], hull: [0, 4000, 6000, 8500], front: [0, 5000, 5000, 7000], diamond: [0, 10000], rap: [0, 2000], rfire: [0, 5000], rhe: [0, 20000],
};
export const need = (k, n = 1) => NEED[k] ? NEED[k][n] || 0 : 0; // kills for level n
const OPENS = { 50: 'Window grilles', 200: 'Machine guns', 350: 'Spikes and wheel plates', 500: 'Extra fuel tank', 750: 'Front metal plates', 1000: 'Anhilator', 1500: 'Gatling gun', 2000: 'Four roof guns, piercing bullets', 2500: 'Station search lights and sandbags', 3000: 'Weapons level 2', 4000: 'Outer plates for trucks', 5000: 'Front gatling, incendiary bullets', 6000: 'Window cages for trucks', 7000: 'Weapons level 3', 8500: 'Plough and full shell', 10000: 'Diamond tip bullets', 20000: 'Explosive bullets' };
export const nextItem = kills => { const at = Object.keys(OPENS).map(Number).find(n => n > kills); return at ? { at, name: OPENS[at] } : null; };
// said shortly before: the last tenth, but not more than 200 kills, and the last 25
export function closeTo(kills) {
  const n = nextItem(kills); if (!n) return null; const left = n.at - kills; if (left !== Math.min(200, n.at / 10) && !(left === 25 && n.at > 250)) return null;
  return [`Next: ${n.name}`, `${left} more ${left === 1 ? 'kill' : 'kills'}`, kills / n.at];
}
export const opened = kills => OPENS[kills] ? [`Unlocked: ${OPENS[kills]}`, `${kills.toLocaleString('en')} kills. You can buy it in the workshop now.`] : null; // said when it happens: [title, text], or null
