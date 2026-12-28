import { box, cyl, rod, merge, at } from './engine/geo.js';
import { HW, RH, MONT, montX, montAt, raw } from './terrain.js';
import { glowMat, lit, white, red } from './town.js';
import { wall } from './airport.js';
// What stands on the mountain: painted stones along the drop, a bench, a telescope and a railing at each viewpoint, and at the top a small hut with a lookout and a mast.
const W = '#ffffff', PI = Math.PI, WOOD = '#8a5f3a', STONE = '#b9a88c', IRON = '#2f3a40', TAU = PI * 2;
const stone = () => merge([box(1.5, .62, .46, '#efeae0', 0, .26, 0), box(.5, .64, .48, '#b8322a', 0, .26, 0)]);
function view() { // 16 m of railing towards the drop (+z), a bench that looks at it and a telescope
  const l = []; for (let i = 0; i <= 8; i++) l.push(cyl(.07, .08, 1.25, WOOD, -8 + i * 2, .5, 0, 0, 0, 0, 7)); for (const y of [.55, 1.02]) l.push(box(16.2, .1, .08, WOOD, 0, y, 0));
  for (const x of [-4, 4]) { for (let i = 0; i < 3; i++) l.push(box(2, .06, .13, WOOD, x, .46, -1.9 - i * .15)); for (const y of [.68, .85]) l.push(box(2, .13, .05, WOOD, x, y, -2.32)); for (const s of [-.8, .8]) l.push(box(.08, .9, .5, IRON, x + s, .4, -2.1)); }
  l.push(cyl(.07, .12, 1.15, IRON, 0, .55, -.9, 0, 0, 0, 10), cyl(.11, .14, .62, '#2f6f78', 0, 1.28, -.85, PI / 2 - .12, 0, 0, 12), box(.3, .22, .3, IRON, 0, 1.14, -.95)); return merge(l);
}
function hut() { // a stone hut with a veranda, a stair and a lookout on its roof
  const l = [box(7, 3.1, 5, STONE, 0, 1.5, 0), box(7.5, .28, 5.5, '#6b4a30', 0, 3.18, 0), box(1.15, 2.2, .1, '#5a3a24', 1.6, 1.15, -2.53), box(7.5, .14, 2.4, WOOD, 0, .06, -3.6), box(7.6, .12, 2.6, '#a8432f', 0, 2.85, -3.7, -.12, 0, 0), white(box(.6, .1, .3, W, 1.6, 2.6, -2.9))]; for (let i = 0; i < 4; i++) l.push(box(7.1, .05, 5.1, '#8f8068', 0, .5 + i * .72, 0)); for (const x of [-3.5, 0, 3.5]) l.push(cyl(.08, .08, 2.7, WOOD, x, 1.4, -4.7, 0, 0, 0, 7));
  for (const x of [-2.2, -.3]) l.push(lit(box(1.1, 1.1, .1, W, x, 1.7, -2.53)), box(1.3, .1, .16, WOOD, x, 1.1, -2.56)); for (const s of [-1, 1]) l.push(lit(box(.1, 1.1, 1.6, W, s * 3.52, 1.7, .3))); for (const [x, z, w, d] of [[0, -2.6, 7.4, .08], [0, 2.6, 7.4, .08], [-3.65, 0, .08, 5.2], [3.65, 0, .08, 5.2]]) for (const y of [3.8, 4.25]) l.push(box(w, .08, d, WOOD, x, y, z)); for (const x of [-3.65, 3.65]) for (const z of [-2.6, 0, 2.6]) l.push(box(.12, 1.1, .12, WOOD, x, 3.8, z)); for (let i = 0; i < 12; i++) l.push(box(1, .1, .3, WOOD, 4.25, .27 + i * .27, 2.4 - i * .3)); return merge(l);
}
const mast = () => { const l = [box(2.2, .5, 2.2, '#8b8f8d', 0, .2, 0)]; for (const [x, z] of [[-.6, -.5], [.6, -.5], [0, .7]]) l.push(rod([x, .3, z], [x * .2, 17, z * .2], .06, '#c9ced0')); for (let i = 0; i < 12; i++) { const y = 1 + i * 1.3, s = 1 - y / 17 * .8; l.push(rod([-.6 * s, y, -.5 * s], [.6 * s, y, -.5 * s], .035, i & 1 ? '#c9ced0' : '#b8322a'), rod([.6 * s, y, -.5 * s], [0, y + .6, .7 * s], .035, '#c9ced0'), rod([0, y + .6, .7 * s], [-.6 * s, y + 1.2, -.5 * s], .035, '#c9ced0')); } l.push(at(cyl(.75, .3, .25, W, 0, 0, 0, 0, 0, 0, 16), .2, 12, -.7, -PI / 2.2, 0, 0), red(box(.28, .28, .28, W, 0, 17.2, 0))); return merge(l); };
const board = () => merge([cyl(.09, .09, 3.8, IRON, -2.8, 1.8, 0, 0, 0, 0, 8), cyl(.09, .09, 3.8, IRON, 2.8, 1.8, 0, 0, 0, 0, 8), box(6.7, 1.5, .16, '#1f4a35', 0, 3.1, 0)]);
export function montTypes(T) { const m = glowMat(); T('mStone', stone(), m, 110); T('mView', view(), m, 4); T('mHut', hut(), m, 1); T('mMast', mast(), m, 1); T('mBoard', board(), m, 2); }

export const roadAt = (k, q, off = 0) => { const t = q * TAU, r = MONT.R - MONT.P * q - off; return { x: montX(k) + Math.sin(t) * r, z: HW + MONT.Z - Math.cos(t) * r, a: t }; }; // a point on the winding road after q turns, off metres nearer to the middle. a: its x axis turned along the road
const plans = new Map();
export function montPlan(k) { if (plans.has(k)) return plans.get(k); const X = montX(k), L = [], B = [], put = (t, x, z, o = {}) => { const e = { t, x, z, ry: 0, s: 1, ...o }; L.push(e); return e; }, block = (x, z, hx, hz, h, a) => { const c = Math.cos(a), s = Math.sin(a), b = wall(x, z, hx, hz, h); B.push({ ...b, ca: c, sa: -s, r: Math.hypot(hx, hz), y: raw(x, z) }); };
  for (let q = .1; q < 3.12;) { const v = Math.min(...MONT.VIEW.map(o => Math.abs(q - o))), r = MONT.R - MONT.P * q; if (v > .062) { const p = roadAt(k, q, -5.7); put('mStone', p.x, p.z, { ry: -p.a }); block(p.x, p.z, .78, .26, .6, -p.a); } q += (r < 60 ? 3.4 : 5.2) / (TAU * r); } // the outer side, where it goes down
  for (const q of MONT.VIEW) { const p = roadAt(k, q, -11.6); put('mView', p.x, p.z, { ry: PI - p.a }); block(p.x, p.z, 8.1, .2, 1.1, -p.a); }
  const Z = HW + MONT.Z; put('mHut', X, Z + 14.5, {}); block(X, Z + 14.5, 3.6, 2.6, 4.5, 0); put('mMast', X + 10, Z + 13.5); block(X + 10, Z + 13.5, 1.2, 1.2, 17, 0); const b = put('mBoard', X - 9.5, HW + 12); put('nMont', X - 9.5, HW + 12, { of: b }); for (const s of [-1, 1]) block(X - 9.5 + s * 2.8, HW + 12, .15, .15, 3.5, 0);
  for (const [x, z, a] of [[7.5, HW + 66, PI], [-13, Z - 9, 0], [14, Z - 3, PI]]) { const e = put('lamp', X + x, z, { ry: a }); put('pool', X + x, z + (a ? -1.9 : 1.9), { dy: .05, of: e }); }
  const p = { L, B, X, k }; plans.set(k, p); if (plans.size > 12) plans.delete(plans.keys().next().value); return p;
}
