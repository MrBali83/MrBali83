// Bullets that are bought for scrap and used up: they go through every gun mounted on a car, whichever car it is. The diamond tips and the guns themselves stay as they are.
export const ROUNDS = {
  ap: { name: 'Armor-piercing rounds', short: 'Piercing', n: 2000, cost: 200, text: 'Goes through a zombie and hits the next one behind it. 25% stronger against big ones and giants.' },
  he: { name: 'Explosive rounds', short: 'Explosive', n: 1500, cost: 300, text: 'Every hit also hurts the zombies within 2 metres.' },
  fire: { name: 'Incendiary rounds', short: 'Fire', n: 2000, cost: 250, text: 'What it hits burns for 3 seconds.' },
  big: { name: 'High-capacity pack', n: 5000, cost: 150, text: 'Spare standard bullets. An empty gun fills itself from it once, anywhere on the map.' },
};
export const BELT = { cost: 100, name: 'Standard ammunition' }; // fills everything on the car at once. A part of it costs a part
export const MOST = 50000, AP = { next: .6, big: 1.25 }, HE = { reach: 2, share: .35 }, BURN = { time: 3, every: .5, share: .4 }; // shares of the damage of the bullet
export const kinds = Object.keys(ROUNDS), special = k => k === 'ap' || k === 'he' || k === 'fire';
export const cleanRounds = o => Object.fromEntries(kinds.map(k => [k, Math.min(MOST, Math.max(0, Math.floor(o && +o[k]) || 0))]));
