// What the workshop sells opens with all kills of all runs together. The person's own list, 25 December 2026.
// Not in it, so open from the start: the gas station's guns, new pumps and doors, bullets for the rifle.
export const NEED = {
  armour: [0, 0, 50, 350], guns: [0, 200, 3000, 7000], tank: [0, 500], ram: [0, 750], shock: [0, 1000, 3000, 7000], gatling: [0, 1500, 3000, 7000], turrets: [0, 2000, 3000, 7000],
  blamp: [0, 2500], bbags: [0, 2500], hull: [0, 4000, 6000, 8500], front: [0, 5000, 5000, 7000], diamond: [0, 10000],
};
export const need = (k, n = 1) => NEED[k] ? NEED[k][n] || 0 : 0; // kills for level n
export const OPENS = { 50: 'Window grilles', 200: 'Machine guns', 350: 'Spikes and wheel plates', 500: 'Extra fuel tank', 750: 'Front metal plates', 1000: 'Anhilator', 1500: 'Gatling gun', 2000: 'Four roof guns', 2500: 'Station search lights and sandbags', 3000: 'Weapons level 2', 4000: 'Outer plates for trucks', 5000: 'Front gatling', 6000: 'Window cages for trucks', 7000: 'Weapons level 3', 8500: 'Plough and full shell', 10000: 'Diamond tip bullets' }; // said when it happens
