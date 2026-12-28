import { valid, SLOTS } from './own.js';
// Reads a backup file. Everything in it is checked, because a damaged file must never break the game.
const num = (v, lo, hi) => typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null;
const v3 = v => Array.isArray(v) && v.length === 3 && v.every(q => num(q, -20, 20) !== null) ? v.map(q => num(q, -20, 20)) : null;
export function damage(d, parts, blank) {
  if (!d || !Array.isArray(d.hits) || !Array.isArray(d.off) || !d.z || !d.mech) return null; const o = blank();
  for (const h of d.hits.slice(0, 40)) { const p = v3(h && h.p), q = v3(h && h.d), s = num(h && h.s, 0, 1); if (!p || !q || s === null) return null; o.hits.push({ p, d: q, s }); }
  o.off = [...new Set(d.off.filter(n => parts.includes(n)))]; for (const n of parts) { const v = num(d.z[n], 0, 50); if (v) o.z[n] = v; }
  for (const k in o.mech) { const v = d.mech[k]; if (Array.isArray(o.mech[k])) o.mech[k] = o.mech[k].map((_, i) => num(v && v[i], 0, 1) || 0); else o.mech[k] = num(v, -1, 1) || 0; } return o;
}
export function readBackup(text, ids, parts, blank, repairMs) { // -> the progress in it, or null when it is not a backup of this game
  let s; try { s = JSON.parse(text); } catch (e) { return null; } if (s && s.driverbro && s.save) s = s.save; if (!s || typeof s !== 'object' || !s.km || typeof s.km !== 'object') return null;
  const o = { km: {}, hp: {}, fix: {}, wet: {}, dmg: {}, at: num(s.at, 0, 1e14) || 0 }; let any = false;
  for (const id of ids) {
    const km = num(s.km[id], 0, 1e7); if (km !== null) any = true; o.km[id] = km || 0; const hp = num(s.hp && s.hp[id], 0, 100); o.hp[id] = hp === null ? 100 : hp;
    const d = damage(s.dmg && s.dmg[id], parts, blank); if (d) o.dmg[id] = d; const f = num(s.fix && s.fix[id], 0, 1e14); if (f) o.fix[id] = Math.min(f, Date.now() + repairMs); if (s.wet && s.wet[id]) o.wet[id] = s.wet[id] === 2 ? 2 : 1; if (o.hp[id] <= 0 && !o.fix[id]) o.fix[id] = Date.now() + repairMs;
  }
  if (!any) return null; if (s.own && typeof s.own === 'object') { o.own = {}; for (const id of SLOTS) { const d = valid(s.own[id]); if (d) o.own[id] = d; } } o.car = ids.includes(s.car) ? s.car : ids[0]; for (const [k, t] of [['sound', 'boolean'], ['fps', 'boolean'], ['aids', 'boolean'], ['inside', 'boolean']]) if (typeof s[k] === t) o[k] = s[k]; if (['cycle', 'day', 'sunset', 'night'].includes(s.time)) o.time = s.time; if (['auto', 'clear', 'rain', 'fog', 'storm', 'sand'].includes(s.weather)) o.weather = s.weather; if ([1, 2].includes(s.hands)) o.hands = s.hands; if ([0, 1, 2, 3].includes(s.view)) o.view = s.view; if ([-1, 0, 1].includes(s.fov)) o.fov = s.fov; if (s.hz === false && s.max === undefined) o.max = 60; if ([30, 60, 90, 120].includes(s.max)) o.max = s.max; if ([-1, 0, 1].includes(s.dist)) o.dist = s.dist; o.nos = Object.fromEntries(ids.filter(id => s.nos && s.nos[id] === 0).map(id => [id, 0])); o.fuel = Object.fromEntries(ids.map(id => [id, num(s.fuel && s.fuel[id], 0, 1) ?? 1])); for (const k of ['fx', 'mb', 'dof']) if (typeof s[k] === 'boolean') o[k] = s[k]; o.chests = Number.isInteger(s.chests) ? Math.min(3, Math.max(0, s.chests)) : 0; o.top = {}; o.best = {}; o.look = {}; for (const id of ids) { const t = num(s.top && s.top[id], 0, 400), b = num(s.best && s.best[id], .5, 600), l = s.look && s.look[id]; if (t) o.top[id] = t; if (b) o.best[id] = b; if (l && typeof l === 'object') o.look[id] = { c: String(l.c || '').slice(0, 7), g: l.g === true, r: num(l.r, 0, 9) || 0 }; } return o; // graphics quality stays with the phone
}
