// The workshop fits every change of a car one after the other, a minute each. save.fit[id] = { at: when the last one is done, q: what is still
// to do }. The times are clock times, so work goes on while the game is closed. A step is [key, value]: c paint, g overland gear (the HX2: mobile home), a the LED lamps of a truck, n the snorkel, x nitro, p the car's own plate, d the logo on the doors (0, 1 small, 2 big), b paint of the living box (HX2), w [rims, size] or [rims, size, colour, tyres],
// b1 b2 b4 b8 b16 b32 a tuning part (value 1 = put in, 0 = take out).
import { flagOf, isFlag } from './logos.js';
import { lookOf, PAINTS, PLATES, RIMS, RIMC, TYRES, TUNE, petrol } from './cars.js';
export const HOMES = ['hxcrane', 'hxcargo']; // the trucks that can become a mobile home
export const STEP_MS = 60000;
export function steps(from, to) {
  const q = []; if (from.c !== to.c) q.push(['c', to.c]); if (from.g !== to.g) q.push(['g', to.g]); if ((from.b || '') !== (to.b || '')) q.push(['b', to.b || '']); if (!!from.a !== !!to.a) q.push(['a', !!to.a]); if (!!from.n !== !!to.n) q.push(['n', !!to.n]); if (!!from.x !== !!to.x) q.push(['x', !!to.x]); if (!!from.p !== !!to.p) q.push(['p', !!to.p]); if ((from.d || 0) !== (to.d || 0) || (from.f || '') !== (to.f || '')) q.push(['d', to.f ? [to.d, to.f] : to.d || 0]); /* size and picture are one magnet */ if (from.r !== to.r || from.s !== to.s || (from.q || '') !== (to.q || '') || (from.y || 0) !== (to.y || 0)) q.push(['w', to.q || to.y || from.q || from.y ? [to.r, to.s, to.q || '', to.y || 0] : [to.r, to.s]]);
  for (const [, b] of TUNE) if ((from.t & b) !== (to.t & b)) q.push(['b' + b, to.t & b ? 1 : 0]); return q;
}
export function fitted(l, [k, v]) { // the look after one step
  if (k === 'w') { const { q, y, ...o } = l; return { ...o, r: v[0], s: v[1], ...(v[2] ? { q: v[2] } : {}), ...(v[3] ? { y: v[3] } : {}) }; } if (k === 'd') { const { f, ...o } = l; return Array.isArray(v) ? { ...o, d: v[0], f: v[1] } : { ...o, d: v }; } if (k[0] === 'b' && k[1]) { const b = +k.slice(1); return { ...l, t: v ? l.t | b : l.t & ~b }; } return { ...l, [k]: v };
}
export function progress(f, now) { // how many steps are done, how far the next one is, and the time left for all
  const left = Math.max(0, Math.min(f.at - now, f.q.length * STEP_MS)), open = Math.ceil(left / STEP_MS); return { done: f.q.length - open, p: open ? 1 - (left - (open - 1) * STEP_MS) / STEP_MS : 1, left };
}
export function stepName([k, v], id) {
  if (k === 'c') return 'Paint: ' + (v ? PAINTS.find(p => p[1] === v)[0] : 'Original'); if (k === 'b') return 'Living box: ' + (v ? PAINTS.find(p => p[1] === v)[0] : 'Original'); if (k === 'g') return HOMES.includes(id) ? v ? 'Mobile home for 12' : 'Back to the truck body' : v ? 'Overland gear' : 'Taking the gear off'; if (k === 'a') return v ? 'LED lights all round' : 'LED lights off again';
  if (k === 'n') return v ? 'Snorkel' : 'Snorkel off again'; if (k === 'x') return v ? 'Nitro' : 'Nitro out again'; if (k === 'p') return 'Plate: ' + (v ? PLATES[id] : 'plain');
  if (k === 'd') { const [n, f] = Array.isArray(v) ? v : [v, 'logo']; return n ? `Door logo ${flagOf(f).name}, ${n > 1 ? 'big' : 'small'}` : 'Door logo off again'; } if (k === 'w') return 'Rims: ' + RIMS[v[0]][0] + (v[2] ? ', ' + RIMC.find(c => c[1] === v[2])[0].toLowerCase() : '') + ['', ', bigger', ', biggest'][v[1]] + (v[3] ? `, ${TYRES[v[3]][0].toLowerCase()} tyres` : ''); const n = TUNE.find(q => q[1] === +k.slice(1))[0]; return v ? n : n + ' out';
}
export function readFit(s, ids, now) { // from a save file, which may be damaged or made by hand
  const o = {}; if (!s || typeof s !== 'object') return o; for (const id of ids) { const f = Object.hasOwn(s, id) && s[id]; if (!f || !Number.isFinite(f.at) || !Array.isArray(f.q)) continue;
    const q = f.q.slice(0, 16).filter(e => { if (!Array.isArray(e)) return false; const [k, v] = e, l = lookOf(id, k === 'c' || k === 'b' ? { [k]: v } : k === 'w' && Array.isArray(v) ? { r: v[0], s: v[1], q: v[2], y: v[3] } : {}); return k === 'c' ? l.c === v : k === 'b' ? 'b' in l && l.b === v : k === 'g' || k === 'n' || k === 'x' && (id.startsWith('own') || petrol(id)) || k === 'p' && PLATES[id] ? typeof v === 'boolean' : k === 'd' ? [0, 1, 2].includes(v) || Array.isArray(v) && v.length === 2 && [1, 2].includes(v[0]) && v[1] !== 'logo' && isFlag(v[1]) : k === 'a' ? typeof v === 'boolean' && 'a' in l : k === 'w' ? Array.isArray(v) && l.r === v[0] && l.s === v[1] && (l.q || '') === (v[2] || '') && (l.y || 0) === (v[3] || 0) : /^b(1|2|4|8|16|32)$/.test(k) && (v === 0 || v === 1); });
    if (q.length) o[id] = { at: Math.min(f.at, now + q.length * STEP_MS), q }; } return o;
}
