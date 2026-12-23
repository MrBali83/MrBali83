import * as THREE from 'three';
import { box, cyl, rod, paint, at } from './engine/geo.js';
// What you find behind the doors, under the hood and in the boot. Units are the modeller's, like CUT in body.js.
const LOOK = { // seat, seat insert, plastics, engine cover
  nomad: ['#8a6a48', '#a98558', '#4a3a2c', '#9aa0a5'], astra: ['#33383f', '#3f5f94', '#3b3f46', '#2f3339'], zafira: ['#4b5056', '#6d757c', '#454a50', '#34383d'],
  bmw: ['#a5744a', '#b98a5e', '#33353a', '#23262b'], mazda: ['#24262b', '#b3261e', '#2b2d32', '#b3261e'], atlas: ['#9c8460', '#b59c74', '#3f3b36', '#2c2f33'], hauler: ['#5c5a52', '#8b8675', '#4a4a46', '#30333a'],
};
const K = '#17181b', S = '#a4aab0', ring = (R, r, c, x, y, z, rx, ry, rz) => paint(at(new THREE.TorusGeometry(R, r, 6, 20), x, y, z, rx, ry, rz), c);
function seat(x, y, z, w, C, I, k = 1) {
  const l = [box(.46 * k, .10, w, C, x + .10, y + .05, z), box(.40 * k, .03, w * .56, I, x + .10, y + .112, z), box(.12, .56 * k, w * .96, C, x - .17, y + .36 * k, z, 0, 0, .18), box(.02, .46 * k, w * .54, I, x - .105, y + .37 * k, z, 0, 0, .18), box(.08, .15, w * .52, C, x - .27, y + .76 * k, z, 0, 0, .18)];
  for (const s of [-1, 1]) l.push(box(.40 * k, .07, w * .14, C, x + .10, y + .125, z + s * w * .43), box(.09, .44 * k, w * .13, C, x - .115, y + .35 * k, z + s * w * .42, 0, 0, .18), rod([x - .235, y + .60 * k, z + s * w * .13], [x - .262, y + .72 * k, z + s * w * .13], .009, S, 5)); return l;
}
export function cabin(id, cut, HW) { // returns { rest, dash }: the dash is hidden while the player sits inside, which has its own with live gauges
  const [C, I, P] = LOOK[id], [a, b, c, d] = cut.door, w = HW * 1.62, big = id === 'hauler', rest = [], dash = [], y0 = c + .06, x = big ? (a + b) / 2 - .1 : a + .22, back = big ? a - .1 : a - 1.04, sw = HW * .50;
  rest.push(box(b - back, .04, w, '#1d1c1c', (b + back) / 2, c + .04, 0), box(.05, d - c + (big ? .5 : .02), w, P, back, (c + d) / 2, 0), box(.05, d - c - .06, w, K, b + .06, (c + d) / 2 - .03, 0));
  for (const s of [-1, 1]) rest.push(...seat(x, y0 + .06, s * HW * .42, sw, C, I, d - c > .62 ? 1.08 : 1));
  if (!big) { const r = x - .74, y = y0 + .10; rest.push(box(.40, .13, w * .92, C, r + .06, y, 0), box(.13, .50, w * .92, C, r - .20, y + .27, 0, 0, 0, .2), box(.02, .34, w * .80, I, r - .128, y + .28, 0, 0, 0, .2)); for (const s of [-1, 1]) rest.push(box(.32, .03, w * .34, I, r + .06, y + .075, s * w * .22), box(.07, .12, w * .22, C, r - .28, y + .58, s * w * .22, 0, 0, .2)); }
  rest.push(box(.62, .15, HW * .20, P, x + .12, y0 + .10, 0), box(.20, .02, HW * .16, K, x + .28, y0 + .18, 0), rod([x + .30, y0 + .18, 0], [x + .27, y0 + .33, 0], .012, S), cyl(.028, .024, .05, K, x + .268, y0 + .345, 0), rod([x - .06, y0 + .17, .03], [x + .10, y0 + .25, .03], .014, K));
  const X = b - .02, Y = d - .07, L = -HW * .42; dash.push(box(.24, .10, w * .98, P, X, Y, 0), box(.17, .20, w * .98, K, X + .02, Y - .13, 0), box(.15, .09, .34, P, X - .05, Y + .07, L), box(.01, .06, .27, '#0a0b0d', X - .127, Y + .065, L), box(.08, .34, HW * .26, P, X - .08, Y - .16, 0), box(.012, .075, HW * .21, '#1d4a5c', X - .125, Y - .045, 0), box(.012, .035, HW * .20, S, X - .125, Y - .125, 0), box(.012, .14, HW * .54, P, X - .07, Y - .13, HW * .46), box(.014, .014, .10, S, X - .078, Y - .085, HW * .46));
  for (const z of [-.86, -.10, .10, .86]) dash.push(box(.012, .045, .10, K, X - .125, Y + .005, z * HW * .88)); for (const z of [-.05, 0, .05]) dash.push(cyl(.016, .016, .02, S, X - .13, Y - .19, z, 0, 0, Math.PI / 2, 10)); for (const z of [-.09, 0, .09]) dash.push(box(.03, .07, .05, S, X - .06, y0 + .08, L + z, 0, 0, -.5)); for (const z of [-.07, .07]) dash.push(ring(.032, .004, '#e8e2d2', X - .134, Y + .065, L + z, 0, Math.PI / 2, 0));
  const R = big ? .21 : .165, q = [X - .27, Y + .045, L]; const wheel = [new THREE.TorusGeometry(R, .015, 7, 26), new THREE.CylinderGeometry(.045, .045, .03, 14).rotateX(Math.PI / 2)].map(g => paint(g, K)); for (const [u, v] of [[-R, 0], [R, 0], [0, -R]]) wheel.push(rod([0, 0, 0], [u, v, 0], .012, P)); for (const g of wheel) { g.rotateX(big ? -.75 : -.40); g.rotateY(-Math.PI / 2); g.translate(...q); dash.push(g); } dash.push(rod(q, [X - .04, Y - .03, L], .022, K));
  return { rest, dash };
}
export function doorTrim(id, cut, HW, s) { // inner side of a door
  const [C, I, P] = LOOK[id], [a, b, c, d] = cut.door, z = s * HW * .925, m = (a + b) / 2, h = d - c, w = b - a; return [box(w * .90, h * .84, .025, P, m, c + h * .50, z), box(w * .62, h * .30, .02, I, m + .02, c + h * .60, z - s * .02), box(w * .44, .05, .07, C, m + .02, c + h * .42, z - s * .045), box(.11, .025, .03, S, m + w * .24, c + h * .72, z - s * .035), cyl(.075, .075, .02, K, m + w * .28, c + h * .20, z - s * .02, Math.PI / 2, 0, 0, 14), box(w * .5, .03, .05, K, m - .06, c + h * .13, z - s * .03)];
}
export function bay(id, cut, HW) { // engine compartment
  const [a, b, c] = cut.hood, E = LOOK[id][3], w = HW * 1.56, l = [], m = (a + b) / 2, L = b - a, T = c - .05, F = c - .36, X = u => a + L * u, Z = v => v * HW;
  l.push(box(L, .03, w, '#1c1c1e', m, F, 0), box(.03, .36, w, '#222326', a + .02, c - .19, 0), box(.05, .035, w * .9, '#33353a', a + .06, c - .035, 0));
  for (const s of [-1, 1]) l.push(box(L * .94, .24, .05, '#2a2b2f', m, c - .22, s * w * .475), cyl(.105, .12, .20, '#3a3c41', X(.30), c - .16, Z(s * .74), 0, 0, 0, 14), cyl(.05, .05, .025, S, X(.30), c - .05, Z(s * .74), 0, 0, 0, 12));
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
  return l;
}
export function trunk(id, cut, HW) { // boot well with what a desert driver carries
  const [, b, c] = cut.boot, d = { bmw: .97, mazda: .94 }[id] || cut.boot[3], w = HW * 1.44, D = '#25262a', deep = .46, x = b + deep / 2 - .06, l = [box(deep + .1, .03, w, D, x, c + .02, 0), box(.04, d - c, w, D, b + deep, (c + d) / 2, 0)]; for (const s of [-1, 1]) l.push(box(deep, d - c - .04, .04, D, x, (c + d) / 2 - .02, s * w * .5));
  l.push(box(.18, .13, .34, '#b3261e', x + .02, c + .10, -w * .22), box(.05, .025, .14, K, x + .02, c + .18, -w * .22), box(.16, .20, .12, '#4e5a3a', x + .04, c + .135, w * .16), box(.05, .03, .06, K, x + .04, c + .245, w * .16), box(.16, .09, .20, '#e9e7df', x - .02, c + .08, w * .36), box(.02, .05, .015, '#c8261c', x - .102, c + .08, w * .36), box(.02, .015, .05, '#c8261c', x - .103, c + .08, w * .36)); return l;
}
