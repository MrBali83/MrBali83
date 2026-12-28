// What a weapon and a bullet really do, read from the same numbers the game fights with. Nothing here is written down a second time.
import { TYPE, LV, REACH, SUN, DARK, ZAPS, DIAMOND, roundsFor } from './arms.js';
import { AP, HE, BURN } from './rounds.js';
const r1 = v => String(Math.round(v * 10) / 10), COUNT = { guns: 2, turrets: 4 }; export const FILL = 4; // seconds in the gas station
export const bulletOf = (k, n, hard) => TYPE[k].hurt * LV[n].hurt * (hard ? DIAMOND.more : 1);
export const burnTicks = Math.ceil(BURN.time / BURN.every) - 1; // the flame is out before the last one
export function weaponFacts(k, n, model, hard) { // [[name, value]]
  if (k === 'shock') return [['Zombies', 'killed at once'], ['Giants', `${1100 * n} damage`], ['Reach', `${r1(REACH[n])} m around the car`], ['Uses', `${ZAPS}, then reload`], ['Reload', `${DARK} s, ${SUN} s in the sun`]];
  if (!TYPE[k]) return []; const T = TYPE[k], V = LV[n], c = COUNT[k] || 1, rate = T.rate * V.rate * c, d = bulletOf(k, n, hard);
  return [['Damage', `${r1(d)} a bullet${hard ? ', with diamond tips' : ''}`], ['Fire rate', `${Math.round(rate * 60)} a minute${c > 1 ? c === 2 ? ', both guns' : `, all ${c}` : ''}`], ['Full fire', `${Math.round(d * rate)} damage a second`], ['Range', `${r1(T.reach + V.reach)} m`], ['On board', `${roundsFor(model)[k].toLocaleString('en')} bullets`], ...(T.heat < 1e6 ? [['Too hot after', `${r1(T.heat * V.heat)} s, cold in ${T.cool} s`]] : []), ['Refill', `${FILL} s in the gas station`]];
}
export function bulletFacts(q, d) { // d: damage of the plain bullet
  if (q === 'ap') return [['Direct hit', r1(d)], ['Big ones, giants', r1(d * AP.big)], ['Next one behind', r1(d * AP.next)]];
  if (q === 'he') return [['Direct hit', r1(d)], ['Explosion', `${r1(d * HE.share)} more to each`], ['Radius', `${HE.reach} m, same everywhere`]];
  if (q === 'fire') return [['Direct hit', r1(d)], ['Fire', `${r1(d * BURN.share)} every ${BURN.every} s`], ['Burns', `${BURN.time} s, ${r1(d * BURN.share * burnTicks)} in all`]];
  return [['Direct hit', r1(d)]];
}
