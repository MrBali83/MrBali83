// Which cars the kilometres have unlocked. Pure rules on the progress file, so another game that reads the same file agrees with this one.
export const FREE = ['nomad', 'astra', 'zafira', 'leon']; // cars you own from the start
export const AT = { mazda: 100, bmw: 200, scorpion: 500, atlas: 1000 }; // total km that unlocks each car
export const BY = { hxcrane: ['nomad', 50], hxcargo: ['leon', 50] };     // the 8x8 trucks: km in one certain car
export const NEED_EACH = 500;                                          // km in EACH of Scorpion and ML 550 for the truck
export const DREAM = 220;                                               // km in the truck for the second import, the dream car
const km = (save, id) => +(save.km && save.km[id]) || 0;
export const total = save => Object.values(save.km || {}).reduce((a, b) => a + (+b || 0), 0);
export function unlocked(save, id) {
  if (FREE.includes(id) || id === 'own1') return true;
  if (Object.hasOwn(BY, id)) return km(save, BY[id][0]) >= BY[id][1];
  if (id === 'own2') return km(save, 'hauler') >= DREAM;
  if (id === 'hauler') return unlocked(save, 'atlas') && km(save, 'scorpion') >= NEED_EACH && km(save, 'atlas') >= NEED_EACH;
  return total(save) >= AT[id]; // an unknown car stays locked
}
