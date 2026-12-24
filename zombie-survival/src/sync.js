// What the two games share about each car: the kilometres and the fuel. Each game writes only its own save.json and reads the other's, so nothing can be lost.
//   sync.km[car]    kilometres driven in THIS game, a running total that never goes down. DriverBro adds what is new to its odometer and notes in sync.seen how much it has counted.
//   sync.fuel[car]  [share of the tank, when it was so in ms]. The newer one of the two games is right.
// An imported car goes by its slot and the key it got at import, because the slot can get another car later.
export const PER_UNIT = 1.4 / 1000 * 8; // one unit of the world on DriverBro's odometer, which runs 8 times as fast as the road (KM_SCALE in its main.js)
const NAME = /^[\w:-]{1,60}$/, obj = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {}, take = (o, f) => { const r = {}; for (const [k, v] of Object.entries(obj(o)).slice(0, 200)) { const q = NAME.test(k) ? f(v) : null; if (q !== null) r[k] = q; } return r; };
const number = v => Number.isFinite(v) && v >= 0 ? Math.min(v, 1e7) : null, level = v => Array.isArray(v) && Number.isFinite(v[0]) && Number.isFinite(v[1]) ? [Math.min(1, Math.max(0, v[0])), v[1]] : null;
export const clean = s => { const o = obj(s); return { km: take(o.km, number), fuel: take(o.fuel, level), seen: take(o.seen, number) }; };
export const nameOf = (id, own, keys) => !own ? id : keys && keys[id] ? `${id}:${keys[id]}` : null; // no key: an older DriverBro, which does not count its imported cars yet
// kilometres driven here that DriverBro has not counted so far
export const fresh = (mine, theirs, name) => name ? Math.max(0, (mine.km[name] || 0) - (theirs.seen[name] || 0)) : 0;
export function fuelOf(mine, theirs, name, now = Date.now()) { const a = mine.fuel[name], b = theirs.fuel[name], when = q => q ? Math.min(q[1], now) : -1; return !name || !a && !b ? 1 : (when(b) > when(a) ? b : a)[0]; }
export function burned(mine, name, share, now = Date.now()) { const q = mine.fuel[name]; if (!name || !Number.isFinite(share) || q && Math.abs(q[0] - share) < 5e-4) return; mine.fuel[name] = [+share.toFixed(4), now]; } // only a change gets a new time, or a parked car would always win
