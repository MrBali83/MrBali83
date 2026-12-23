// The dead town: houses, shops, wrecks, lamps, trees. Everything that never moves becomes a few big shapes, so the whole town is a handful of draw calls.
import * as THREE from 'three';
import { geo, weathered } from 'engine';
import { height, street, inland } from './land.js';
const { box, cyl, prism, rod, at, merge } = geo;
let seed = 77; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, pick = l => l[rnd() * l.length | 0], span = (a, b) => a + (b - a) * rnd();
export const cols = [], lamps = [], fires = []; // what stops you, where light comes from
const solid = [], glow = [], signs = [];
const put = (list, x, z, ry, y = 0) => { const Y = height(x, z) + y; for (const g of list) solid.push(at(g, x, Y, z, 0, ry, 0)); };
const shine = (list, x, z, ry) => { const Y = height(x, z); for (const g of list) glow.push(at(g, x, Y, z, 0, ry, 0)); };
const block = (x, z, hx, hz, ry, h, more = {}) => cols.push({ x, z, hx, hz, ca: Math.cos(ry), sa: -Math.sin(ry), pr: .12, r: Math.hypot(hx, hz), h, ...more });
const post = (x, z, r, h, more = {}) => cols.push({ x, z, r, h, ...more });
const lit = c => { const k = new THREE.Color(c); return '#' + k.getHexString(); };

/* ---------- buildings: local front is +z ---------- */
const WALL = ['#8f8372', '#7d8a86', '#97745c', '#a39a84', '#6f7a6a', '#8a6f6a'], ROOF = ['#54352b', '#3d4246', '#5b4a3a', '#39463f'];
function opening(l, g, w, h, x, y, z, side, on) { // a window: frame, dark glass, sometimes a light, sometimes boards
  const T = side ? [.10, h + .16, w + .16] : [w + .16, h + .16, .10], I = side ? [.14, h, w] : [w, h, .14]; l.push(box(T[0], T[1], T[2], '#3a332b', x, y, z)); if (on) g.push(box(I[0], I[1], I[2], lit('#ffb45a'), x, y, z)); else l.push(box(I[0], I[1], I[2], '#0c1013', x, y, z));
  if (!on && rnd() < .55) for (let i = 0; i < 2; i++) l.push(side ? box(.05, .16, w + .3, '#6a5136', x + Math.sign(x) * .09, y + (i - .5) * h * .5, z, span(-.2, .2)) : box(w + .3, .16, .05, '#6a5136', x, y + (i - .5) * h * .5, z + Math.sign(z) * .09, 0, 0, span(-.2, .2)));
}
function house(x, z, ry, w = 9, d = 7) {
  const l = [], g = [], c = pick(WALL), r = pick(ROOF), H = 3, k = 1.9; l.push(box(w, .35, d, '#4d4841', 0, .1, 0), box(w - .3, H, d - .3, c, 0, H / 2 + .2, 0));
  for (let i = 0; i < 5; i++) l.push(box(w - .24, .05, d - .24, '#5e574c', 0, .75 + i * .5, 0)); // clapboards
  l.push(at(prism([[-d / 2 - .1, 0], [d / 2 + .1, 0], [0, k]], w - .34, c, 0), 0, H + .2, 0, 0, Math.PI / 2, 0));
  const a = Math.atan2(k, d / 2), L = Math.hypot(d / 2 + .55, k + .22); for (const s of [-1, 1]) { l.push(box(w + .7, .14, L, r, 0, H + .22 + k / 2, s * (d / 4 + .12), s * a)); for (let i = 0; i < 6; i++) { const u = (i + .5) / 6 - .5; l.push(box(w + .72, .05, .09, '#231f1c', 0, H + .32 + k / 2 - u * L * Math.sin(a), s * (d / 4 + .12 + u * L * Math.cos(a)), s * a)); } if (rnd() < .7) l.push(box(span(.8, 1.6), .06, span(.6, 1.2), '#151210', span(-w / 3, w / 3), H + .34 + k / 2, s * (d / 4 + .12), s * a)); }
  l.push(box(w + .7, .16, .3, '#1f1b18', 0, H + k + .3, 0), box(.7, 1.7, .7, '#6b3d2f', w * .28, H + k * .9, -d * .18), box(.84, .15, .84, '#3b2a24', w * .28, H + k * .9 + .85, -d * .18));
  const f = d / 2 - .14; l.push(box(1.15, 2.2, .12, '#2e2620', 0, 1.3, f), box(.95, 2.05, .16, pick(['#5a2f22', '#2f4a4c', '#4c4630']), 0, 1.25, f)); for (const s of [-1, 1]) { opening(l, g, 1.3, 1.1, s * w * .3, 1.75, f, 0, rnd() < .28); opening(l, g, 1.3, 1.1, s * (w / 2 - .14), 1.75, span(-1, 1), 1, rnd() < .2); }
  l.push(box(3.4, .2, 1.5, '#5c5145', 0, .15, d / 2 + .6), box(3.6, .12, 1.7, r, 0, 2.75, d / 2 + .6, .12)); for (const s of [-1, 1]) l.push(box(.13, 2.6, .13, '#837763', s * 1.55, 1.4, d / 2 + 1.2));
  put(l, x, z, ry); shine(g, x, z, ry); block(x, z, w / 2, d / 2, ry, 5);
}
const SIGN = ['MARKET', 'DINER', 'MOTEL', 'PHARMACY', 'SHELTER', 'BAR']; // drawn once into one picture
function shop(x, z, ry, name, w = 11, d = 8, H = 4.1) {
  const l = [], g = [], c = pick(WALL), a = pick(['#8a2f28', '#2f5f5b', '#9a7a2e']), f = d / 2; l.push(box(w, H, d, c, 0, H / 2, 0), box(w + .12, .5, d + .12, '#3d3a36', 0, .25, 0)); const R = '#4a4742'; l.push(box(w - .5, .1, d - .5, '#37352f', 0, H + .05, 0)); for (const s of [-1, 1]) l.push(box(w + .16, .65, .28, R, 0, H + .25, s * (f - .06)), box(.28, .65, d, R, s * (w / 2 - .06), H + .25, 0));
  l.push(box(1.7, .9, 1.3, '#8b8d8a', -w * .24, H + .5, -d * .12), cyl(.45, .45, .12, '#23262a', -w * .24, H + 1, -d * .12, 0, 0, 0, 12), box(1.1, .5, .9, '#777a76', w * .30, H + .3, -d * .22), rod([w * .1, H + .2, -d * .3], [w * .42, H + .2, -d * .3], .07, '#6d6f6c'));
  l.push(box(1.3, 2.5, .14, '#22262a', 0, 1.25, f)); for (const s of [-1, 1]) { l.push(box(w * .34, 1.9, .12, '#2b2a28', s * w * .28, 1.55, f)); (rnd() < .4 ? g : l).push(box(w * .34 - .2, 1.7, .16, g.length ? '#0c1013' : '#0f1418', s * w * .28, 1.55, f)); for (let i = 0; i < 2; i++) l.push(box(w * .36, .2, .06, '#6a5136', s * w * .28, 1.1 + i * .9, f + .1, 0, 0, span(-.16, .16))); opening(l, g, 1.4, 1, s * w / 2, 2, span(-2, 2), 1, rnd() < .25); }
  for (let i = 0; i < 9; i++) l.push(box(w * .92 / 9, .07, 1.5, i % 2 ? '#a59d8c' : a, (i - 4) * w * .92 / 9, 2.95, f + .68, .30)); // striped awning
  put(l, x, z, ry); shine(g, x, z, ry); block(x, z, w / 2, d / 2, ry, 5); const Y = height(x, z), s = new THREE.PlaneGeometry(w * .62, w * .155), k = SIGN.indexOf(name), u = s.attributes.uv; for (let i = 0; i < 4; i++) u.setY(i, 1 - (k + 1 - u.getY(i)) / SIGN.length); // tilted back a little so the camera above can read it
  const sg = at(s, 0, H + 1.05, f + .06, -.42); solid.push(at(at(box(w * .66, w * .18, .12, '#1b1c1e', 0, 0, 0), 0, H + 1.05, f - .03, -.42), x, Y, z, 0, ry, 0)); signs.push(at(sg, x, Y, z, 0, ry, 0));
}
function wreck(x, z, ry, c) {
  const l = [], van = rnd() < .25, T = '#101112'; l.push(prism([[-2.15, .42], [2.15, .42], [2.2, .8], [1.2, .98], [-1.9, 1], [-2.2, .85]], 1.72, c, .07));
  l.push(prism(van ? [[-2.0, .95], [1.1, .95], [.6, 1.85], [-1.95, 1.85]] : [[-1.6, .95], [1.0, .95], [.35, 1.46], [-1.1, 1.46]], 1.5, '#0d1114', .05), prism(van ? [[-1.95, 1.8], [.65, 1.8], [.5, 1.92], [-1.9, 1.92]] : [[-1.15, 1.42], [.4, 1.42], [.3, 1.5], [-1.05, 1.5]], 1.46, c, .03));
  for (const wx of [-1.35, 1.35]) for (const s of [-1, 1]) if (rnd() < .8) l.push(cyl(.33, .33, .22, T, wx, .33, s * .78, Math.PI / 2, 0, 0, 12), cyl(.17, .17, .24, '#5e5b55', wx, .33, s * .78, Math.PI / 2, 0, 0, 8));
  l.push(box(.08, .14, 1.3, '#a9a79c', 2.17, .68, 0), box(.09, .22, 1.7, '#2a2b2c', 2.2, .5, 0), box(.09, .22, 1.7, '#2a2b2c', -2.2, .5, 0), box(span(.6, 1), .02, span(.5, 1), '#6b3417', span(.9, 1.6), .985, span(-.4, .4)), box(span(.5, .9), .02, .7, '#6b3417', span(-.8, 0), van ? 1.935 : 1.512, span(-.2, .2)));
  put(l, x, z, ry, -.03); block(x, z, 2.2, .9, ry, van ? 1.9 : 1.5, { low: !van, kind: 'metal' });
}
function tree(x, z) {
  const l = [], c = '#3b2f26', H = span(3.4, 5.2); l.push(rod([0, -.3, 0], [.12, H * .55, .05], .17, c, 7), rod([.12, H * .5, .05], [.02, H, -.1], .11, c, 6)); for (let i = 0; i < 8; i++) { const a = i * 2.4 + rnd(), y = H * span(.42, .95), r = span(.8, 1.7), p = [Math.cos(a) * r, y + span(.4, 1), Math.sin(a) * r]; l.push(rod([.08, y, 0], p, .05, c, 4)); for (const q of [-.6, .6]) l.push(rod(p, [p[0] + Math.cos(a + q) * .6, p[1] + .35, p[2] + Math.sin(a + q) * .6], .025, c, 3)); }
  put(l, x, z, rnd() * 6); post(x, z, .22, 5);
}
function pine(x, z) { const l = [cyl(.13, .2, 1.4, '#3a2c22', 0, .7, 0, 0, 0, 0, 6)], s = span(.8, 1.3); for (let i = 0; i < 4; i++) l.push(cyl(.05, (1.55 - i * .33) * s, 1.5 * s, i % 2 ? '#1f3326' : '#263d2b', span(-.07, .07), (1.7 + i * .95) * s, span(-.07, .07), 0, i, 0, 8)); put(l, x, z, rnd() * 6); post(x, z, .3, 5); }
function lamp(x, z, ry, on) {
  put([cyl(.07, .1, 5.4, '#33383a', 0, 2.7, 0, 0, 0, 0, 7), cyl(.17, .2, .4, '#2a2e30', 0, .2, 0, 0, 0, 0, 8), rod([0, 5.3, 0], [1.5, 5.55, 0], .05, '#33383a'), box(.75, .14, .3, '#2a2e30', 1.6, 5.55, 0)], x, z, ry); post(x, z, .14, 5, { thin: 1 });
  if (on) { shine([box(.6, .06, .22, '#ffd08a', 1.6, 5.46, 0)], x, z, ry); lamps.push([x + Math.cos(ry) * 1.6, z - Math.sin(ry) * 1.6]); }
}
function barrel(x, z, fire) { put([cyl(.31, .31, .92, fire ? '#5a3320' : pick(['#31515a', '#6a2f25', '#5d5a32']), 0, .46, 0, 0, 0, 0, 12), cyl(.33, .33, .05, '#2a2422', 0, .3, 0, 0, 0, 0, 12), cyl(.33, .33, .05, '#2a2422', 0, .64, 0, 0, 0, 0, 12), cyl(.27, .27, .03, fire ? '#1a0f0a' : '#3c3a36', 0, .925, 0, 0, 0, 0, 12)], x, z, rnd() * 6); post(x, z, .33, .95, { low: 1, kind: 'metal' }); if (fire) { shine([cyl(.23, .23, .03, '#ff7a22', 0, .95, 0, 0, 0, 0, 10)], x, z, 0); fires.push([x, z]); } }
function fence(x0, z0, x1, z1) { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 2), ry = -Math.atan2(z1 - z0, x1 - x0); for (let i = 0; i < n; i++) { if (rnd() < .28) continue; const u = (i + .5) / n, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u, l = [box(.1, 1.15, .1, '#584a38', -.95, .55, 0), box(1.95, .09, .05, '#665741', 0, .4, .04), box(1.95, .09, .05, '#665741', 0, .9, .04)]; for (let k = 0; k < 7; k++) if (rnd() < .86) l.push(box(.17, 1.05 + span(0, .12), .035, '#75664f', -.8 + k * .27, .55, .08, 0, 0, span(-.05, .05))); put(l, x, z, ry); block(x, z, 1, .1, ry, 1.1, { low: 1 }); } }
function sandbags(x, z, ry, n) { const l = []; for (let j = 0; j < 3; j++) for (let i = 0; i < n - (j > 1 ? 1 : 0); i++) l.push(at(geo.paint(new THREE.SphereGeometry(.33, 7, 5).scale(1.05, .48, .66), pick(['#8b7c5c', '#7c6f53', '#96876a'])), (i - (n - 1) / 2) * .58 + (j % 2) * .29, .15 + j * .25, span(-.04, .04))); put(l, x, z, ry); block(x, z, n * .3, .3, ry, .85, { low: 1 }); }
function station(x, z) { // the gas station: a canopy on four posts, open below
  const l = [], g = []; l.push(box(11, .5, 7, '#b9b2a2', 0, 4.4, 0), box(11.1, .22, 7.1, '#a4372b', 0, 4.42, 0), box(10.4, .06, 6.4, '#57544d', 0, 4.67, 0), box(11.6, .16, 7.6, '#6d6a63', 0, .02, 0)); for (const a of [-4, 4]) for (const b of [-2.8, 2.8]) { l.push(box(.28, 4.2, .28, '#c9c2b2', a, 2.1, b)); post(x + a, z + b, .22, 4.5, { thin: 1 }); }
  for (const a of [-4, 4]) { l.push(box(1.7, .24, .95, '#8d8a80', a, .15, -2.6), box(.75, 1.6, .5, '#a4372b', a, 1, -2.6), box(.6, .45, .54, '#14181a', a, 1.45, -2.6), box(.79, .16, .54, '#d8d2c2', a, 1.86, -2.6)); block(x + a, z - 2.6, .85, .48, 0, 1.8, { kind: 'metal' }); } for (const a of [-3, 0, 3]) g.push(box(1.4, .05, .3, '#cfe6ff', a, 4.12, 0)); put(l, x, z, 0); shine(g, x, z, 0); lamps.push([x, z]); { const s = new THREE.PlaneGeometry(6.6, 1.65), u = s.attributes.uv; for (let i = 0; i < 4; i++) u.setY(i, 1 - (SIGN.indexOf('SHELTER') + 1 - u.getY(i)) / SIGN.length); const Y = height(x, z); solid.push(at(at(box(7, 1.9, .14, '#15171a', 0, 0, 0), 0, 5.2, 3.3, -.42), x, Y, z)); signs.push(at(at(s, 0, 5.2, 3.39, -.42), x, Y, z)); }
}
function tower(x, z) { const l = [cyl(2.5, 2.5, 3.2, '#7f5e4a', 0, 10.4, 0, 0, 0, 0, 16), cyl(.15, 2.8, 1.3, '#4a3a33', 0, 12.6, 0, 0, 0, 0, 16), cyl(2.75, 2.75, .14, '#3b3632', 0, 8.75, 0, 0, 0, 0, 16)]; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .78, p = [Math.cos(a) * 2.6, 0, Math.sin(a) * 2.6], q = [Math.cos(a) * 1.8, 8.8, Math.sin(a) * 1.8], n = [Math.cos(a + Math.PI / 2) * 2.2, 5, Math.sin(a + Math.PI / 2) * 2.2]; l.push(rod(p, q, .16, '#3f3a36', 6), rod([p[0], .8, p[2]], n, .05, '#3f3a36', 4)); post(x + p[0], z + p[2], .24, 9, { thin: 1 }); } put(l, x, z, 0); }

export function buildTown(scene) {
  // four inner blocks, then the outskirts. Fronts look at a street, most of them towards the camera
  const S = Math.PI; shop(-15, -14, 0, 'DINER'); house(-34, -13, 0); house(-15, -31, S, 10, 7); house(-36, -31, Math.PI / 2);
  shop(16, -14, 0, 'MARKET', 13, 9, 4.4); house(36, -14, 0, 8, 7); shop(33, -31, S, 'BAR', 9, 7); house(15, -32, -Math.PI / 2, 9, 7);
  station(-16, 15); house(-36, 14, Math.PI / 2, 9, 7); shop(-30, 32, 0, 'MOTEL', 15, 8, 4.6); house(-12, 34, -Math.PI / 2, 8, 6.5);
  house(15, 14, 0, 9, 7); house(35, 16, -Math.PI / 2); shop(15, 33, 0, 'PHARMACY', 11, 8); house(36, 34, 0);
  for (const [x, z, r] of [[-18, 58, 0], [18, 58, 0], [-40, 60, 0], [40, 59, 0], [64, 14, -S / 2], [64, -20, -S / 2], [-64, -14, S / 2], [-64, 20, S / 2], [-22, -60, 0], [22, -59, 0], [64, 40, -S / 2], [-65, -42, S / 2]]) house(x + span(-1.5, 1.5), z + span(-1.5, 1.5), r, span(8, 10), span(6.5, 7.5));
  tower(-58, 46);
  for (const [x, z, r] of [[-3, -20, 1.35], [3, 24, 1.7], [20, 3, .2], [-26, -3, 2.9], [3, -52, 1.2], [45, -24, 1.5], [-45, 22, 1.8], [28, -47, .3], [-22, 47, 3.3], [51, 31, 1.3], [60, -3, .5], [-68, 3, 3], [-3, 62, 1.4], [-68, 30, .7]]) wreck(x, z, r, pick(['#7b2d22', '#3e5a63', '#8b8574', '#59603f', '#96712d', '#43464a']));
  let i = 0; for (const z of [-66, -28, -10, 11, 29, 66]) { lamp(4.7 * (i % 2 ? 1 : -1), z, i % 2 ? S : 0, i % 3 !== 2); i++; } for (const x of [-68, -31, 31, 68]) { lamp(x, 4.7 * (i % 2 ? 1 : -1), i % 2 ? S / 2 : -S / 2, i % 3 !== 1); i++; } for (const x of [-26, 25]) for (const z of [-44, 44]) { lamp(x, z + 4.7, S / 2, rnd() < .6); }
  // the camp at the crossing: where every game starts
  sandbags(-5.4, -6.4, 0, 5); sandbags(5.2, -6.4, 0, 4); sandbags(-6.6, 2.6, Math.PI / 2, 4); sandbags(6.6, -2.8, Math.PI / 2, 4); barrel(-5.4, -4.9, true); barrel(5.6, 5.4, true); barrel(-5.7, 5.6); barrel(-5.0, 6.1);
  for (const [x, z, f] of [[-9, -39.6, 1], [40, 4.4, 1], [-43.6, -5, 1], [8, 48.2, 1], [22, 22], [23, 22.4], [-24, -22], [12, -23], [-52, 40], [30, -22], [51, -40, 1], [-20, 50]]) barrel(x, z, !!f);
  fence(-44, -20, -28, -20); fence(27, -20.5, 43, -20.5); fence(26, 24, 43, 24); fence(-44, 22, -40, 22); fence(-28, 68, -8, 68); fence(8, 68, 28, 68); fence(-22, -24, -8, -24);
  const free = (x, z, r) => street(x, z) > 6.8 + r && inland(x, z) > 24 && !cols.some(c => Math.hypot(c.x - x, c.z - z) < (c.r || 1) + r + 1.2);
  for (let n = 0, t = 0; n < 46 && t < 900; t++) { const x = span(-100, 100), z = span(-86, 100); if (!free(x, z, .6)) continue; rnd() < .5 || Math.hypot(x, z) > 80 ? pine(x, z) : tree(x, z); n++; }
  for (let n = 0; n < 60; n++) { const a = n / 60 * S * 2, r = span(106, 122), x = Math.cos(a) * r, z = Math.sin(a) * r; if (inland(x, z) > 20) pine(x, z); }
  for (let n = 0, t = 0; n < 150 && t < 900; t++) { const x = span(-60, 60), z = span(-56, 64); if (cols.some(c => Math.hypot(c.x - x, c.z - z) < (c.r || 1) + .3)) continue; n++; put([rnd() < .5 ? box(span(.1, .4), .02, span(.1, .3), pick(['#a39c8b', '#6f6a5f', '#7d4a34', '#8e8a5a']), 0, .02, 0) : box(span(.12, .3), span(.08, .2), span(.1, .25), pick(['#57534c', '#6b5a48', '#4d4a46']), 0, .06, 0, rnd(), 0, rnd())], x, z, rnd() * 6); } // litter and rubble

  const mat = seeThrough(weathered(new THREE.MeshLambertMaterial({ vertexColors: true }), { dust: .28, sand: [.36, .30, .22] })), o = new THREE.Mesh(merge(solid), mat); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; scene.add(o);
  const gm = seeThrough(new THREE.MeshBasicMaterial({ vertexColors: true })), g = new THREE.Mesh(merge(glow), gm); scene.add(g);
  const c = document.createElement('canvas'), W = 512, H = 128; c.width = W; c.height = H * SIGN.length; const k = c.getContext('2d'); k.fillStyle = '#0b0c0e'; k.fillRect(0, 0, W, c.height); k.textAlign = 'center'; k.textBaseline = 'middle'; k.font = '86px "Saira Stencil One", sans-serif'; SIGN.forEach((s, j) => { k.fillStyle = ['#7fe0c0', '#ff6a4a', '#ffc04a', '#6fd06a', '#8dff9a', '#ff5a8a'][j]; k.save(); k.translate(W / 2, j * H + H / 2 + 5); const w = k.measureText(s).width; k.scale(Math.min(1.25, 460 / w), 1); k.fillText(s, 0, 0); k.restore(); });
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; const sm = seeThrough(new THREE.MeshBasicMaterial({ map: tx })); for (const s of signs) { s.deleteAttribute('color'); } const sg = new THREE.Mesh(merge(signs), sm); scene.add(sg); solid.length = glow.length = signs.length = 0;
  // dry grass
  const blade = new THREE.BufferGeometry(), P = []; for (let b = 0; b < 6; b++) { const a = b * 1.05, r = .12 + b * .02, h = .28 + (b * 7 % 5) * .06, cx = Math.cos(a), sz = Math.sin(a); P.push(cx * r - sz * .035, 0, sz * r + cx * .035, cx * r + sz * .035, 0, sz * r - cx * .035, cx * (r + .16), h, sz * (r + .16)); } blade.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); blade.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, j) => j % 3 === 1 ? 1 : 0), 3));
  const N = 1500, gr = new THREE.InstancedMesh(blade, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), N), M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), C = new THREE.Color(); let n = 0; for (let t = 0; n < N && t < 9000; t++) { const x = span(-90, 90), z = span(-84, 90), s = street(x, z); if (s < 6.4 && !(s > 4 && rnd() < .15) || inland(x, z) < 22) continue; const q = span(.7, 1.7); gr.setMatrixAt(n, M.compose(new THREE.Vector3(x, height(x, z) - .02, z), Q.setFromEuler(E.set(0, rnd() * 6, 0)), new THREE.Vector3(q, q * span(.7, 1.3), q))); gr.setColorAt(n++, C.set(pick(['#77703a', '#5d6432', '#8a7a45', '#4c5a30']))); } gr.count = n; gr.receiveShadow = true; gr.frustumCulled = false; scene.add(gr);
  return { glow: gm, signs: sm };
}
/* ---------- whatever stands between the camera and you opens up ---------- */
export const PEEK = { value: new THREE.Vector4(0, 0, 1, 1e4) }; // picture x, y and radius in pixels, distance from the camera
function seeThrough(m) {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey; m.onBeforeCompile = (sh, r) => {
    before.call(m, sh, r); sh.uniforms.uPeek = PEEK; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vDeep;').replace(/}\s*$/, 'vDeep=-mvPosition.z; }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uPeek; varying float vDeep;').replace(/void main\(\)\s*{/, `void main(){ if(vDeep<uPeek.w-1.3){ float q=length((gl_FragCoord.xy-uPeek.xy)/uPeek.z), h=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))); if(h>smoothstep(.62,1.,q)*1.02+.10) discard; }`);
  }; m.customProgramCacheKey = () => 'peek' + key.call(m); return m;
}
