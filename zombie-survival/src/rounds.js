// Special bullets for the gatlings: opened by kills, bought once, and from then on the gas station loads them (the person's wish of 26 December 2026).
// The standard ones and the spare pack are for every gun mounted on a car. The diamond tips and the guns themselves stay as they are.
export const ROUNDS = {
  ap: { name: 'Armor-piercing rounds', short: 'Piercing', cost: 2000, text: 'For big ones, giants and rows of zombies: it goes through the first and hits the next one behind. Little use against a single small one.' },
  he: { name: 'Explosive rounds', short: 'Explosive', cost: 10000, text: 'For groups: every hit explodes and hurts everything within three metres.' },
  fire: { name: 'Incendiary rounds', short: 'Fire', cost: 2500, text: 'For steady damage: what it hits burns on by itself.' },
  big: { name: 'High-capacity pack', n: 5000, cost: 150, text: 'Rides along in the car. As soon as a gun is half empty it fills up from the pack while you drive, gatlings with their special bullets too. More bullets, not more damage.' },
};
export const BELT = { cost: 100, name: 'Standard ammunition' }; // fills everything on the car at once. A part of it costs a part
export const MOST = 50000, AP = { next: .6, big: 1.25 }, HE = { reach: 3, share: .5 }, BURN = { time: 3, every: .5, share: .4 }; // shares of the damage of the bullet
export const kinds = Object.keys(ROUNDS), special = k => k === 'ap' || k === 'he' || k === 'fire';
export const cleanTips = (o, rounds, load) => Object.fromEntries(kinds.filter(k => special(k) && (o && o[k] || rounds[k] > 0 || load === k)).map(k => [k, 1])); // in 0.48.0 they were bought by the thousand: those count as bought, and what is left is still fired
export const cleanRounds = o => Object.fromEntries(kinds.map(k => [k, Math.min(MOST, Math.max(0, Math.floor(o && +o[k]) || 0))]));
