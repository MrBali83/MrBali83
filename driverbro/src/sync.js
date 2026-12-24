import { SLOTS } from './own.js';
// One garage for two games. Each game writes what it did itself into the field `sync` of its own save.json and reads the other's:
//   km:   kilometres driven in this game only, per car, a total that only grows
//   fuel: per car [level 0 to 1, when it last changed in ms]; the newer one counts in both games
//   seen: how many of the other game's kilometres are already in save.km, so that none counts twice
// An own car is listed as "own1:<key>". A new import gets a new key and so starts from nothing.
const num = (v, hi) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= hi, obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, NAME = /^[a-z0-9]{2,20}(:[a-z0-9]{4,12})?$/;
export const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => (b % 36).toString(36)).join('');
export const goodKey = k => typeof k === 'string' && /^[a-z0-9]{4,12}$/.test(k);
export const nameOf = (save, id) => !SLOTS.includes(id) ? id : save.own[id] && goodKey(save.own[id].key) ? id + ':' + save.own[id].key : null;
function fuelOf(v, now) { return Array.isArray(v) && num(v[0], 1) && num(v[1], 1e14) ? [v[0], Math.min(v[1], now)] : null; }
export function readSync(s, now) { // from a file, so nothing in it is trusted
  s = obj(s); const o = { km: {}, fuel: {}, seen: {} }; for (const k of ['km', 'seen']) for (const [c, v] of Object.entries(obj(s[k])).slice(0, 80)) if (NAME.test(c) && num(v, 1e7)) o[k][c] = v; for (const [c, v] of Object.entries(obj(s.fuel)).slice(0, 80)) { const f = NAME.test(c) && fuelOf(v, now); if (f) o.fuel[c] = f; } return o;
}
// before every save: a level that differs from the last one gets the time of now
export function stamp(save, now) {
  const y = save.sync, live = new Set(); for (const id in save.fuel) { const n = nameOf(save, id); if (!n) continue; live.add(n); const f = save.fuel[id], w = y.fuel[n]; if (!Number.isFinite(f)) continue; if (w ? Math.abs(w[0] - f) > 1e-6 : f < 1) y.fuel[n] = [Math.round(f * 1e6) / 1e6, now]; }
  for (const k in y) for (const n in y[k]) if (n.includes(':') && !live.has(n)) delete y[k][n]; // cars that were swapped for another import
}
export const drove = (save, id, km) => { const n = nameOf(save, id); if (n && Number.isFinite(km)) save.sync.km[n] = (save.sync.km[n] || 0) + km; };
// takes over what is new in the other game. Returns { km: how many kilometres came, fuel: the cars whose level changed }
export function merge(save, other, now) {
  const out = { km: 0, fuel: [] }; if (!other || !other.sync) return out; const y = save.sync, t = readSync(other.sync, now); stamp(save, now);
  for (const id in save.km) { const n = nameOf(save, id); if (!n) continue;
    if (n in t.km) { const d = t.km[n] - (y.seen[n] || 0); if (d > 0) { save.km[id] = Math.min(1e7, save.km[id] + d); out.km += d; } y.seen[n] = t.km[n]; }
    const f = t.fuel[n], w = y.fuel[n]; if (f && (!w || f[1] > w[1])) { if (Math.abs(save.fuel[id] - f[0]) > 1e-6) out.fuel.push(id); save.fuel[id] = f[0]; y.fuel[n] = f; } }
  return out;
}
