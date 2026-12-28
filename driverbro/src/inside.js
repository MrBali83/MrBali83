import * as THREE from 'three';
import { isTruck } from './setup.js';
import { box, cyl, rod, paint, at } from './engine/geo.js';
import { pod } from './house.js';
import { dashParts, lookFor } from './dash.js';
import { wheelParts } from './wheels.js';
// What you find behind the doors, under the hood and in the boot. Units are the modeller's, like CUT in body.js.
export const INNER = { // seat, seat insert, plastics, engine cover
  nomad: ['#8a6a48', '#a98558', '#4a3a2c', '#9aa0a5'], astra: ['#33383f', '#3f5f94', '#3b3f46', '#2f3339'], zafira: ['#4b5056', '#6d757c', '#454a50', '#34383d'],
  leon: ['#26282d', '#3a3d43', '#2c2e33', '#1b1c1f'],
  bmw: ['#a5744a', '#b98a5e', '#33353a', '#23262b'], mazda: ['#24262b', '#b3261e', '#2b2d32', '#b3261e'], sprinter: ['#33363b', '#8b7a5c', '#3a3c41', '#2c2f33'], atlas: ['#9c8460', '#b59c74', '#3f3b36', '#2c2f33'], hauler: ['#5c5a52', '#8b8675', '#4a4a46', '#30333a'],
  hxcrane: ['#6e6d56', '#8f8c70', '#45473c', '#30333a'], hxcargo: ['#6e6d56', '#8f8c70', '#45473c', '#30333a'],
};
const K = '#17181b', S = '#a4aab0', ring = (R, r, c, x, y, z, rx, ry, rz) => paint(at(new THREE.TorusGeometry(R, r, 6, 20), x, y, z, rx, ry, rz), c);
export function seat(x, y, z, w, C, I, k = 1, soft = pod) {
  // padded: cushion, backrest leaning back, bolsters on both sides, head rest on two rods
  const L = .20, P = (u, v) => [x - .165 - Math.sin(L) * v * k, y + .08 + Math.cos(L) * v * k], [bx, by] = P(0, .29), [ix, iy] = P(0, .30), [hx, hy] = P(0, .70), l = [soft(x + .09, y + .045, z, .245 * k, .062, w * .49, C, .45), soft(x + .11, y + .088, z, .200 * k, .030, w * .30, I, .5), soft(bx, by, z, .068, .300 * k, w * .47, C, .45, 0, 0, L), soft(ix + .042, iy, z, .040, .245 * k, w * .28, I, .5, 0, 0, L), soft(hx, hy, z, .046, .085, w * .28, C, .55, 0, 0, L)];
  for (const s of [-1, 1]) { const [sx, sy] = P(0, .26); l.push(soft(x + .10, y + .100, z + s * w * .42, .210 * k, .050, w * .085, C, .6), soft(sx + .055, sy, z + s * w * .40, .060, .225 * k, w * .075, C, .6, 0, 0, L), rod([bx - .055, by + .26 * k, z + s * w * .11], [hx, hy - .04, z + s * w * .11], .008, S, 5)); } return l;
}
export function cabin(id, cut, HW) { // returns { rest, dash }: the dash is hidden while the player sits inside, which has its own with live gauges
  const [C, I, P] = INNER[id], [a, b, c, d] = cut.door, w = HW * 1.62, big = isTruck(id), rest = [], dash = [], y0 = c + .06, Q = cut.seat || { k: d - c > .62 ? 1.08 : 1, rk: 1 }, x = big ? (a + b) / 2 - .1 : a + .22 + (Q.fx || 0), crew = id.startsWith('hx'), /* two rows: no wall behind the front seats */ back = crew ? 2.26 : big ? a - .1 : cut.rear ?? a - 1.04 /* rear: how far back a long cabin goes */, sw = HW * .50;
  rest.push(box(b - back, .04, w, cut.seat ? '#34332f' : '#1d1c1c', (b + back) / 2, c + .04, 0), box(.05, d - c + (big && !crew ? .5 : .02), w, P, back, (c + d) / 2, 0), box(.05, d - c - .06, cut.seat ? HW * 1.86 : w, K, b + .06 - (cut.seat ? .05 : 0), (c + d) / 2 - .03, 0));
  for (const s of [-1, 1]) rest.push(...seat(x, y0 + .06, s * HW * .42, sw, C, I, Q.k));
  if (id === 'leon') for (const s of [-1, 1]) for (const q of [-1, 1]) { const z = s * HW * .42 + q * sw * .33, X = v => x - .165 - .20 * v + .075, y = y0 + .14; rest.push(rod([X(.06), y + .08, z], [X(.50), y + .50, z], .0045, '#c4222c', 4), rod([x - .04, y + .068, z], [x + .30, y + .066, z], .0045, '#c4222c', 4)); } // red seams on the sports seats
  if (!big && Q.rk) for (const r of cut.rear ? [x - .74, x - 1.52] : [x - .74]) { const h = Q.rk, y = y0 + .10; rest.push(pod(r + .06, y, 0, .21, .07, w * .46, C, .35), pod(r - .19, y + .27 * h, 0, .07, .265 * h, w * .46, C, .35, 0, 0, .2)); for (const s of [-1, 1]) rest.push(pod(r + .07, y + .052, s * w * .22, .17, .028, w * .17, I, .45), pod(r - .145, y + .28 * h, s * w * .22, .038, .19 * h, w * .17, I, .45, 0, 0, .2), pod(r - .27, y + .59 * h, s * w * .22, .042, .062, w * .11, C, .5, 0, 0, .2)); }
  rest.push(box(.62, .15, HW * .20, P, x + .12, y0 + .10, 0), box(.20, .02, HW * .16, K, x + .28, y0 + .18, 0), rod([x + .30, y0 + .18, 0], [x + .27, y0 + .33, 0], .012, S), cyl(.028, .024, .05, K, x + .268, y0 + .345, 0), rod([x - .06, y0 + .17, .03], [x + .10, y0 + .25, .03], .014, K));
  if (!big && cut.boot) { const H = Q.k, wz = HW * .80, z0 = d + .02; for (const s of [-1, 1]) { rest.push(rod([a - .05, z0 + .22, s * wz], [x - .02, y0 + .14, s * (HW * .42 + sw * .52)], .012, '#101113', 4), box(.03, .10, .035, '#1b1c1f', a - .05, z0 + .20, s * wz)); // seat belts
      if (!cut.back) { const m = (a + back) / 2, W = a - back; rest.push(box(W * .96, d - c, .03, P, m, (c + d) / 2 + .02, s * HW * .81), box(W * .66, (d - c) * .36, .02, I, m, c + (d - c) * .66, s * HW * .785), box(W * .50, .05, .07, C, m, c + (d - c) * .44, s * HW * .765)); } } } // the sides beside the rear bench of a two-door car
  const X = b - .02, Y = d - .07, L = -HW * .42, dk = lookFor(id); dash.push(...dashParts(id, { dx: X, dy: Y, half: HW * .80, z: L, R: big ? .21 : .165, big, flat: big })); // the same dash as from inside, with simple dials
  for (const z of [-.085, .085]) dash.push(cyl(.052, .052, .004, dk.face, X - .146, Y + .066, L + z, 0, 0, Math.PI / 2, 20), rod([X - .150, Y + .066, L + z], [X - .150, Y + .038, L + z - .030], .003, dk.needle, 4)); for (const z of [-.09, 0, .09]) dash.push(box(.03, .07, .05, S, X - .06, y0 + .08, L + z, 0, 0, -.5));
  const R = big ? .21 : .165, q = [X - .27, Y + .045, L]; const wheel = wheelParts(id, R).map(g => g.clone()); for (const g of wheel) { g.rotateX(big ? -.75 : -.40); g.rotateY(-Math.PI / 2); g.translate(...q); dash.push(g); } dash.push(rod(q, [X - .04, Y - .03, L], .022, K));
  return { rest, dash };
}
export function doorTrim(id, cut, HW, s) { // inner side of a door
  const [C, I, P] = INNER[id], [a, b, c, d] = cut.door, z = s * HW * .925, m = (a + b) / 2, h = d - c, w = b - a; return [box(w * .90, h * .84, .025, P, m, c + h * .50, z), box(w * .62, h * .30, .02, I, m + .02, c + h * .60, z - s * .02), box(w * .44, .05, .07, C, m + .02, c + h * .42, z - s * .045), box(.11, .025, .03, S, m + w * .24, c + h * .72, z - s * .035), cyl(.075, .075, .02, K, m + w * .28, c + h * .20, z - s * .02, Math.PI / 2, 0, 0, 14), box(w * .5, .03, .05, K, m - .06, c + h * .13, z - s * .03)];
}
export function room() { // the living cabin of the truck, seen through its side door
  const W = '#c9a877', L = '#ece4d2', l = [box(2.5, .04, 2.0, '#7a5a3a', -1.5, 1.34, .22), box(2.5, 1.76, .04, L, -1.5, 2.2, -.80), box(.04, 1.76, 2.0, L, -2.75, 2.2, .22), box(.04, 1.76, 2.0, L, -.25, 2.2, .22), box(2.5, .04, 2.0, '#f3eee0', -1.5, 3.08, .22)];
  l.push(box(1.0, .86, .56, W, -1.62, 1.79, -.50), box(1.04, .04, .60, '#3a3b3e', -1.62, 2.24, -.50), cyl(.12, .12, .02, K, -1.42, 2.27, -.50), cyl(.12, .12, .02, K, -1.80, 2.27, -.50), box(.42, .06, .30, S, -1.98, 2.245, -.50), rod([-1.98, 2.27, -.66], [-1.98, 2.44, -.66], .012, S), box(1.5, .42, .30, W, -1.62, 2.82, -.63)); for (const x of [-1.95, -1.62, -1.29]) l.push(box(.30, .70, .012, '#d9bd8f', x, 1.80, -.214), box(.10, .015, .02, S, x, 2.08, -.20), box(.34, .36, .012, '#d9bd8f', x - .02, 2.82, -.474));
  l.push(box(.62, .42, 1.1, W, -.60, 1.57, .05), box(.60, .12, 1.06, '#a3402a', -.60, 1.84, .05), box(.10, .50, 1.06, '#a3402a', -.33, 2.1, .05), box(.5, .04, .5, W, -.98, 2.04, -.28), box(.62, .5, 1.6, W, -2.42, 1.62, .0), box(.62, .16, 1.6, '#3f5f7a', -2.42, 1.94, 0), box(.5, .12, .5, '#f4efe2', -2.42, 2.08, -.52)); l.push(paint(at(new THREE.SphereGeometry(.07, 10, 8), -1.5, 2.98, .2), '#fff3c8')); return l;
}
export function bay(id, cut, HW, tune = 0) { // engine compartment. tune: what has been added, see TUNE in setup.js
  const [a, b, c] = cut.hood, E = INNER[id][3], w = HW * 1.56, l = [], m = (a + b) / 2, L = b - a, T = c - .05, F = c - .36, X = u => a + L * u, Z = v => v * HW;
  l.push(box(L - .24, .03, w, '#1c1c1e', m - .12, F, 0), box(.25, .03, w * .70, '#1c1c1e', b - .125, F, 0), /* narrower in the front, or its corners stick out of a round nose */ box(.03, .36, w, '#222326', a + .02, c - .19, 0), box(.05, .035, w * .9, '#33353a', a + .06, c - .035, 0));
  for (const s of [-1, 1]) l.push(box(L - .30, .24, .05, '#2a2b2f', m - .13, c - .22, s * w * .475), cyl(.105, .12, .20, '#3a3c41', X(.30), c - .16, Z(s * .74), 0, 0, 0, 14), cyl(.05, .05, .025, S, X(.30), c - .05, Z(s * .74), 0, 0, 0, 12));
  // radiator with fan and hoses
  l.push(box(.05, .26, w * .74, '#24262a', b - .07, c - .22, 0), box(.055, .02, w * .74, S, b - .07, c - .085, 0), ring(.10, .012, K, b - .115, c - .21, -HW * .12, 0, Math.PI / 2, 0)); for (let i = 0; i < 5; i++) { const t = i * 1.2566; l.push(box(.012, .10, .035, K, b - .118, c - .21 + Math.cos(t) * .05, -HW * .12 + Math.sin(t) * .05, t, 0, 0)); }
  // block, cover with ribs, plugs and leads
  const ex = X(.48), ew = HW * .74, el = L * .34; l.push(box(el * 1.08, .20, ew * .94, '#5d6268', ex, T - .17, 0), box(el * .80, .075, ew, E, ex, T - .045, 0)); for (let i = 0; i < 5; i++) l.push(box(el * .70, .012, .016, id === 'mazda' || id === 'nomad' ? '#d9dcdf' : '#4a4f56', ex, T - .004, ew * (-.36 + i * .18)));
  l.push(cyl(.034, .034, .03, K, ex + el * .24, T + .005, ew * .42, 0, 0, 0, 12), rod([ex - el * .5, T - .10, -ew * .52], [ex - el * .5, T + .02, -ew * .52], .006, '#e8b321', 5), ring(.018, .005, '#e8b321', ex - el * .5, T + .03, -ew * .52, 0, 0, 0));
  for (let i = 0; i < 4; i++) { const z = ew * (-.33 + i * .22); l.push(rod([ex + el * .30, T - .004, z], [ex + el * .62, T - .07, z * .7], .009, id === 'mazda' ? '#e8b321' : '#7d1f1a', 5), rod([ex - el * .36, T - .07, z], [ex - el * .74, T - .06, z], .024, S, 8), rod([ex + el * .44, T - .10, z], [ex + el * .66, T - .19, z * .8], .020, '#7a4f38', 7)); }
  l.push(cyl(.045, .045, ew * .92, S, ex - el * .78, T - .055, 0, Math.PI / 2, 0, 0, 12)); // intake plenum
  for (const [dy, dz, r] of [[-.10, .02, .065], [-.20, .02, .05], [-.12, .02, .035]]) l.push(cyl(r, r, .03, '#33363b', ex + (r - .05) * 2.4, T + dy, ew * .53 + dz, Math.PI / 2, 0, 0, 16)); // pulleys
  // battery, air filter, tanks
  l.push(box(.20, .15, .17, '#1b1d21', X(.20) + .04, T - .085, Z(.46)), box(.19, .018, .16, '#2f5fa8', X(.20) + .04, T - .004, Z(.46)), cyl(.016, .016, .03, '#c8261c', X(.20) - .02, T + .015, Z(.40), 0, 0, 0, 8), cyl(.016, .016, .03, '#0c0c0d', X(.20) + .10, T + .015, Z(.40), 0, 0, 0, 8), rod([X(.20) - .02, T + .02, Z(.40)], [ex - el * .3, T - .05, ew * .40], .010, '#c8261c', 6));
  l.push(box(.22, .13, .20, K, X(.80), T - .10, Z(-.56)), box(.20, .02, .18, '#2d3035', X(.80), T - .028, Z(-.56)), rod([X(.80) - .06, T - .08, Z(-.50)], [ex - el * .70, T - .055, -ew * .50], .038, '#26282c', 9));
  l.push(box(.15, .13, .12, '#dcdcc8', X(.18), T - .08, Z(-.58)), cyl(.028, .028, .03, '#e2b01c', X(.18), T, Z(-.58), 0, 0, 0, 10), box(.12, .11, .10, '#c9d6dd', X(.78), T - .10, Z(.62)), cyl(.024, .024, .03, '#2a62b8', X(.78), T - .03, Z(.62), 0, 0, 0, 10), rod([b - .09, c - .11, Z(.26)], [ex + el * .5, T - .10, ew * .34], .024, K, 8), rod([b - .09, c - .28, Z(-.30)], [ex + el * .5, T - .20, -ew * .30], .022, K, 8));
  if (id === 'mazda') l.push(ring(.055, .032, S, ex + el * .72, T - .10, -ew * .34, 0, Math.PI / 2, 0), cyl(.05, .05, .07, '#7a4f38', ex + el * .60, T - .10, -ew * .34, 0, 0, Math.PI / 2, 12), rod([ex + el * .75, T - .07, -ew * .28], [b - .12, c - .12, -HW * .52], .03, '#b3261e', 9), rod([X(.30), c - .035, Z(-.74)], [X(.30), c - .035, Z(.74)], .018, '#c9cdd2', 8)); // turbo, boost pipe, strut brace
  // tuning parts: 1 open air filter, 4 control unit, 8 turbo with a shiny pressure pipe
  if (tune & 1) l.push(cyl(.05, .095, .19, '#c4231b', X(.80) - .02, T + .035, Z(-.56), 0, 0, Math.PI / 2, 16), cyl(.10, .10, .025, S, X(.80) + .085, T + .035, Z(-.56), 0, 0, Math.PI / 2, 16), cyl(.05, .05, .03, S, X(.80) - .12, T + .035, Z(-.56), 0, 0, Math.PI / 2, 14), rod([X(.80) - .12, T + .035, Z(-.56)], [ex - el * .5, T + .01, -ew * .42], .036, S, 10));
  if (tune & 4) l.push(box(.17, .045, .13, '#2454b8', X(.13), T + .02, Z(-.24)), box(.10, .006, .05, '#e9edf2', X(.13), T + .046, Z(-.24)), rod([X(.13) + .08, T + .02, Z(-.24)], [ex - el * .4, T, -ew * .1], .009, K, 5));
  if (tune & 8) l.push(ring(.062, .036, S, ex + el * .70, T - .02, ew * .30, 0, Math.PI / 2, 0), cyl(.058, .058, .08, '#8a5a3c', ex + el * .58, T - .02, ew * .30, 0, 0, Math.PI / 2, 14), cyl(.040, .030, .06, '#d9dde0', ex + el * .86, T - .02, ew * .30, 0, 0, Math.PI / 2, 14), rod([ex + el * .72, T + .04, ew * .30], [ex + el * .66, T + .055, -ew * .1], .032, '#dfe3e6', 10), rod([ex + el * .66, T + .055, -ew * .1], [ex - el * .3, T + .05, -ew * .24], .032, '#dfe3e6', 10));
  return l;
}
export function trunk(id, cut, HW) { // boot well with what a desert driver carries
  const [, b, c] = cut.boot, d = cut.lid || { bmw: .97, mazda: .94 }[id] || cut.boot[3], w = HW * 1.44, D = '#25262a', deep = .46, x = b + deep / 2 - .06, l = [box(deep + .1, .03, w, D, x, c + .02, 0), box(.04, d - c, w, D, b + deep, (c + d) / 2, 0)]; for (const s of [-1, 1]) l.push(box(deep, d - c - .04, .04, D, x, (c + d) / 2 - .02, s * w * .5));
  l.push(box(.18, .13, .34, '#b3261e', x + .02, c + .10, -w * .22), box(.05, .025, .14, K, x + .02, c + .18, -w * .22), box(.16, .20, .12, '#4e5a3a', x + .04, c + .135, w * .16), box(.05, .03, .06, K, x + .04, c + .245, w * .16), box(.16, .09, .20, '#e9e7df', x - .02, c + .08, w * .36), box(.02, .05, .015, '#c8261c', x - .102, c + .08, w * .36), box(.02, .015, .05, '#c8261c', x - .103, c + .08, w * .36)); return l;
}
