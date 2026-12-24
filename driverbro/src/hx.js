import * as THREE from 'three';
import { box, cyl, prism, rod, paint, at, taper, loft, skin, GLASS } from './engine/geo.js';
import { pod, tag } from './house.js';
// The two HX2 8x8 trucks: an armoured cab made of flat plates on four axles, with a crane or a tarp on the back.
// With gear (look.g) either of them carries a living box instead, a mobile home for twelve.
export const HX = { hxcrane: '#5d5f4c', hxcargo: '#4a5a3a' }; // paint as they come
export const LIVE = [-.80, .12]; // where the living box's door and room are, measured from those of the Mercedes
const D = '#1c1d1f', K = '#2b2d2c', CHR = '#c9ccd0', RUB = '#242327', AL = '#9ea3a4';
export const DECK = 1.64; // height of the crane truck's flat bed
const AX = [3.25, 1.45, -1.95, -3.40], R = .66;
const side = y => 1.20 - Math.max(0, y - 2.12) * .15, nose = y => y > 2.12 ? 4.43 - (y - 2.12) * .24 : 4.45; // how the cab leans in
const shape = (P, holes = []) => { const f = (o, L) => { L.forEach(([x, y], i) => i ? o.lineTo(x, y) : o.moveTo(x, y)); o.closePath(); return o; }, s = f(new THREE.Shape(), P); for (const h of holes) s.holes.push(f(new THREE.Path(), h)); return s; };
const bend = (g, f) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(p.getX(i), p.getY(i), p.getZ(i))); g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); return g; };
// a plate on the side of the cab (outline in x, y), and one across its front (outline in z, y), both with openings
const wallZ = (P, holes, s, th, c, off = 0) => paint(bend(new THREE.ExtrudeGeometry(shape(P, holes), { depth: th, bevelEnabled: false }), (x, y, z) => [x, y, s > 0 ? side(y) + off - th + z : z - side(y) - off]), c);
const wallX = (P, holes, th, c, off = 0) => paint(bend(new THREE.ExtrudeGeometry(shape(P, holes), { depth: th, bevelEnabled: false }).rotateY(Math.PI / 2), (x, y, z) => [nose(y) + off - th + x, y, z]), c);
const paneZ = (P, s) => paint(bend(s > 0 ? new THREE.ShapeGeometry(shape(P)) : new THREE.ShapeGeometry(shape(P.map(([x, y]) => [-x, y]))).rotateY(Math.PI), (x, y) => [x, y, s * (side(y) - .018)]), GLASS);
const paneX = P => paint(bend(new THREE.ShapeGeometry(shape(P)).rotateY(Math.PI / 2), (x, y, z) => [nose(y) - .02, y, z]), GLASS);
const FONT = { H: '101101111101101', X: '101101010101101', 2: '110001010100111' };
// round patches of a second colour that wrap over whatever they touch
function camo(b, spots, x0 = -9) {
  const o = []; for (const [c, x, y, r, s, k = .7] of spots) { const P = []; for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283, q = r * (1 + .16 * Math.sin(a * 3 + x * 5)); P.push([-Math.cos(a), -Math.sin(a), 0, -(q + x * Math.cos(a) + y * Math.sin(a))]); } P.push([0, 0, s, .28]); // stays on its own side
    for (const g of b) { if (!g.userData.camo) continue; g.computeBoundingBox(); const q = g.boundingBox; if (q.max.x < x - r * 1.3 || q.min.x > x + r * 1.3 || q.max.y < y - r * 1.3 || q.min.y > y + r * 1.3 || q.max.x < x0) continue; const w = skin(g, c, .004 + k * .002, P); if (w.attributes.position.count) { if (g.userData.part) w.userData.part = g.userData.part; o.push(w); } } }
  return o;
}
const co = (...l) => { for (const g of l) g.userData.camo = 1; return l; };
export function hx(id, L) {
  const C = L.c, plain = C !== HX[id], crane = id === 'hxcrane', dk = new THREE.Color(C).multiplyScalar(.62).getStyle(), b = [], lamp = [], tail = [];
  // frame, axles, engine under the cab
  for (const s of [-1, 1]) b.push(box(9.0, .26, .11, D, -.35, 1.14, s * .42)); for (const x of AX) b.push(cyl(.10, .10, 1.8, '#33353a', x, R, 0, Math.PI / 2, 0, 0), cyl(.25, .25, .42, '#33353a', x, R, 0, Math.PI / 2, 0, 0, 14)); b.push(box(1.9, .50, 1.1, D, 3.15, 1.20, 0), box(6.0, .05, .9, D, -1.6, 1.28, 0));
  // ---- cab ----
  const WIN = [[4.17, 2.22], [4.04, 2.76], [3.02, 2.76], [3.02, 2.50], [3.32, 2.22]], big = (a, b2) => [[a, 2.22], [b2, 2.22], [b2 - Math.sign(b2 - a) * 0, 2.80], [a, 2.80]];
  for (const s of [-1, 1]) {
    b.push(...co(wallZ([[2.20, 1.50], [2.62, 1.50], [2.72, 1.46], [4.02, 1.46], [4.10, 1.12], [4.45, 1.12], [4.45, 2.12], [4.23, 2.93], [2.20, 2.93]], [WIN], s, .045, C)), paneZ(WIN, s));
    b.push(wallZ([[4.21, 2.18], [4.07, 2.80], [2.98, 2.80], [2.98, 2.48], [3.30, 2.18]], [WIN], s, .012, D, .012)); // rubber
    for (const [x, y] of [[2.30, 1.62], [2.30, 1.95], [2.30, 2.30], [2.30, 2.65], [2.30, 2.86], [2.72, 1.62], [2.72, 1.95], [2.72, 2.30], [2.72, 2.70], [2.72, 2.86], [3.30, 2.86], [3.85, 2.86], [4.12, 1.60], [4.12, 1.90], [3.10, 1.55], [3.60, 1.55]]) b.push(cyl(.026, .030, .022, dk, x, y, s * (side(y) + .010), s * Math.PI / 2, 0, 0, 7));
    b.push(...co(pod(3.42, 1.80, s * 1.215, .46, .20, .014, C, .5)), box(.16, .035, .03, D, 3.02, 2.02, s * 1.222), box(.014, .60, .012, D, 2.86, 1.79, s * 1.206), box(.014, .60, .012, D, 4.02, 1.79, s * 1.206), rod([2.80, 1.62, s * 1.26], [2.80, 2.36, s * 1.24], .016, D, 7), box(.10, .10, .03, D, 2.52, 2.08, s * 1.215)); // hatch, handle, door gaps, rail
    // skirt under the door, steps, wheel arch
    b.push(box(1.42, .05, .40, D, 3.34, 1.45, s * 1.00), box(.05, .42, .40, D, 2.52, 1.24, s * 1.00, 0, 0, -.30), box(.34, .035, .26, D, 4.20, .96, s * 1.08), box(.34, .035, .26, D, 4.18, .70, s * 1.08), rod([4.05, 1.14, s * 1.18], [4.03, .70, s * 1.18], .014, D), rod([4.34, 1.14, s * 1.18], [4.34, .70, s * 1.18], .014, D));
    // mirrors: a tall one and a wide-angle one on a tube frame
    b.push(pod(4.46, 2.50, s * 1.56, .055, .25, .115, D, .35), pod(4.40, 2.50, s * 1.56, .008, .22, .095, '#9fb0b8', .4), pod(4.45, 2.13, s * 1.56, .055, .095, .115, D, .35), rod([4.24, 2.78, s * 1.10], [4.46, 2.74, s * 1.54], .018, D), rod([4.42, 2.06, s * 1.18], [4.46, 2.06, s * 1.54], .018, D), rod([4.47, 2.04, s * 1.55], [4.47, 2.76, s * 1.55], .016, D));
    // corner lamps
    b.push(box(.10, .22, .20, D, 4.47, 1.72, s * 1.08), box(.06, .17, .17, '#e79a2c', 4.505, 1.72, s * 1.09), box(.10, .16, .05, '#e79a2c', 4.44, 1.72, s * 1.195));
  }
  // windscreen in two halves with a post, wipers
  b.push(...co(wallX([[-1.19, 2.10], [1.19, 2.10], [1.09, 2.93], [-1.09, 2.93]], [[[-1.08, 2.20], [-1.02, 2.80], [-.055, 2.80], [-.055, 2.20]], [[.055, 2.20], [.055, 2.80], [1.02, 2.80], [1.08, 2.20]]], .05, C)), paneX([[-1.08, 2.20], [-.055, 2.20], [-.055, 2.80], [-1.02, 2.80]]), paneX([[.055, 2.20], [1.08, 2.20], [1.02, 2.80], [.055, 2.80]]), box(.03, .66, .13, D, 4.375, 2.50, 0, 0, 0, .236));
  for (const z of [-.92, -.30, .34, .96]) b.push(rod([4.46, 2.15, z], [4.35, 2.66, z - .26], .012, D, 5), rod([4.41, 2.36, z - .22], [4.31, 2.78, z - .30], .016, D, 4));
  b.push(...co(box(.05, 1.44, 2.30, C, 2.22, 2.20, 0), box(2.03, .05, 2.18, C, 3.215, 2.945, 0))); // back wall and roof
  // the sloped roof box with its louvred intake
  b.push(...co(taper([2.24, 4.20, 1.06, 2.95], [2.50, 3.76, .86, 3.44], C), taper([2.30, 2.95, .95, 3.42], [2.42, 2.85, .84, 3.54], C)));
  { const A = .73, X = q => 3.985 - q * .667, Y = q => 3.195 + q * .745; b.push(box(.03, .40, 1.44, D, X(0), Y(0), 0, 0, 0, A)); for (let i = 0; i < 6; i++) { const q = -.16 + i * .064; b.push(box(.05, .020, 1.40, '#3d403e', X(q) + .010, Y(q) + .010, 0, 0, 0, A - .5)); } for (const s of [-1, 1]) b.push(cyl(.03, .03, .03, dk, X(.12) + .012, Y(.12) + .01, s * .84, 0, 0, A - Math.PI / 2, 7), cyl(.03, .03, .03, dk, X(-.17) + .012, Y(-.17) + .01, s * .92, 0, 0, A - Math.PI / 2, 7)); }
  // front panel: a deep pressing with a raised middle, then the chamfered bumper
  b.push(...co(prism([[4.30, 1.40], [4.50, 1.42], [4.53, 1.62], [4.47, 2.09], [4.34, 2.12]], 2.36, C, .03)), ...co(prism([[4.46, 1.52], [4.57, 1.54], [4.58, 1.70], [4.52, 2.02], [4.42, 2.04]], 1.62, C, .025), prism([[4.50, 1.52], [4.615, 1.55], [4.60, 1.72], [4.52, 1.76]], 1.18, C, .02)), box(.10, .055, 2.30, D, 4.47, 1.385, 0));
  'HX2'.split('').forEach((q, n) => [...FONT[q]].forEach((v, i) => { if (v === '1') b.push(box(.012, .026, .026, '#17181a', 4.557 - .0045 * (3 - (i / 3 | 0)) + .004, 1.955 - (i / 3 | 0) * .028,   .17 - n * .13 - (i % 3) * .028, 0, 0, .18)); }));
  const BP = [[4.02, 1.06], [4.26, .74], [4.58, .74], [4.86, 1.06], [4.83, 1.33], [4.40, 1.36], [4.02, 1.36]]; b.push(...co(prism(BP, 1.56, C, .03)));
  for (const s of [-1, 1]) { const g = paint(bend(new THREE.ExtrudeGeometry(shape(BP), { depth: .47, bevelEnabled: false }), (x, y, z) => { const q = s > 0 ? z : .47 - z; return [x - Math.max(0, x - 4.10) * q * .95, y + (y < .9 ? q * .38 : 0), s > 0 ? .765 + z : -.765 - .47 + z]; }), C); b.push(...co(g));
    b.push(pod(4.69, 1.13, s * .93, .07, .10, .17, D, .35)); lamp.push(cyl(.085, .085, .05, '#fff', 4.755, 1.13, s * .85, 0, 0, Math.PI / 2, 16), cyl(.062, .062, .05, '#fff', 4.70, 1.13, s * 1.02, 0, 0, Math.PI / 2, 14));
    b.push(cyl(.075, .075, .10, D, 4.85, 1.20, s * .56, Math.PI / 2, 0, 0, 12), box(.12, .16, .05, D, 4.86, 1.20, s * .50), box(.12, .16, .05, D, 4.86, 1.20, s * .62)); }
  b.push(box(.04, .13, .62, D, 4.86, 1.16, 0), box(.05, .20, .42, D, 4.75, .92, 0, 0, 0, -.72), box(.012, .11, .50, '#e9ebe8', 4.885, 1.17, 0), rod([4.40, .76, .62], [4.40, .48, .62], .014, D), rod([4.40, .76, .88], [4.40, .48, .88], .014, D), box(.14, .03, .30, D, 4.40, .47, .75));
  // ---- behind the cab: stack, air filter, spare wheel, beacons ----
  b.push(cyl(.085, .085, 1.75, D, 2.02, 2.36, -1.02, 0, 0, 0, 14), cyl(.12, .12, .80, K, 2.02, 2.02, -1.02, 0, 0, 0, 14), rod([2.02, 3.22, -1.02], [1.92, 3.36, -1.02], .085, D, 12), cyl(.21, .21, .72, K, 1.86, 2.30, .92, 0, 0, 0, 18), cyl(.23, .23, .06, D, 1.86, 2.68, .92, 0, 0, 0, 18), rod([1.86, 2.68, .92], [2.05, 2.98, .92], .09, K, 10));
  { const T = new THREE.TorusGeometry(.47, .165, 10, 26).rotateY(Math.PI / 2); b.push(paint(at(T, 1.62, 2.02, -.02), RUB), cyl(.36, .36, .24, dk, 1.62, 2.02, -.02, 0, 0, Math.PI / 2, 18), cyl(.12, .12, .28, D, 1.62, 2.02, -.02, 0, 0, Math.PI / 2, 12)); for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; b.push(box(.30, .05, .07, '#2c2b2f', 1.62, 2.02 + Math.sin(a) * .635, -.02 + Math.cos(a) * .635, -a, 0, 0)); } }
  b.push(box(.10, 1.5, .10, D, 1.86, 1.95, -.42), box(.10, 1.5, .10, D, 1.86, 1.95, .42)); for (const s of [-1, 1]) b.push(cyl(.05, .06, .13, '#ff8a1c', 2.36, 3.05 + .02, s * 1.02, 0, 0, 0, 12), cyl(.06, .06, .05, D, 2.36, 2.98, s * 1.02, 0, 0, 0, 12), rod([2.30, 2.95, s * .98], [2.28, 4.0, s * .98], .007, D, 4));
  // angular mudguards, lockers and tanks between the axles
  for (const s of [-1, 1]) {
    const z = s * 1.03; for (const [x0, x1] of [[.95, 1.95], [-3.90, -1.45]]) b.push(...co(box(x1 - x0, .045, .46, C, (x0 + x1) / 2, 1.46, z))), b.push(...co(box(.46, .045, .46, C, x1 + .13, 1.30, z, 0, 0, -.80), box(.46, .045, .46, C, x0 - .13, 1.30, z, 0, 0, .80)));
    b.push(...co(box(.86, .56, .46, C, .30, .98, s * .98), box(.72, .56, .46, C, -.62, .98, s * .98))); for (const [x, w] of [[.30, .78], [-.62, .64]]) b.push(box(w, .46, .012, dk, x, .98, s * 1.216), ...co(box(w - .03, .43, .018, C, x, .98, s * 1.218)), box(.10, .035, .02, D, x - w * .3, 1.12, s * 1.232), box(.10, .035, .02, D, x + w * .3, 1.12, s * 1.232));
    for (const x of [.74, -.15, -1.02, -4.60]) b.push(box(.09, .05, .03, '#e08a1e', x, 1.32, s * 1.235)); b.push(box(.03, .42, .44, '#222327', -4.42, .74, z), box(.03, .34, .44, '#222327', .80, .72, z));
    b.push(box(.10, .20, .52, D, -4.86, 1.12, s * .92), box(.03, .14, .13, '#e79a2c', -4.915, 1.12, s * 1.09)); tail.push(box(.03, .14, .30, '#fff', -4.915, 1.12, s * .85)); b.push(rod([-4.88, .98, s * .42], [-5.0, .98, s * .42], .04, '#7d2a20'));
  }
  b.push(box(.18, .22, 2.3, D, -4.78, 1.10, 0), box(.02, .11, .48, '#e9ebe8', -4.89, 1.16, 0));
  if (L.g) home(b, C, lamp, L.b); else if (crane) recovery(b, C, dk, lamp); else cargo(b, C, dk);
  if (!plain) { const [p, q] = crane ? ['#8c6a5b', '#27282a'] : ['#6d4c39', '#23261f'];
    b.push(...camo(b, [[p, 4.50, 1.80, .42, 1], [p, 4.55, 1.25, .34, -1], [p, 3.85, 3.25, .48, -1], [p, 2.75, 3.10, .42, 1], [p, 2.45, 1.75, .30, -1], [p, 3.75, 1.68, .30, -1], [p, .30, 1.05, .40, 1], [p, -.85, 1.75, .55, -1], [p, -2.60, 2.35, .62, 1], [p, -3.90, 1.60, .50, -1], [p, -.30, 2.75, .48, 1], [q, 3.30, 2.30, .42, 1], [q, 4.45, 1.95, .34, -1], [q, 2.55, 2.55, .36, -1], [q, 4.65, 1.10, .22, 1], [q, 3.10, 1.65, .24, 1], [q, -.70, 1.10, .34, -1], [q, .55, 1.95, .50, 1], [q, -1.70, 2.70, .50, -1], [q, -1.75, 1.80, .40, 1], [q, -3.70, 2.80, .48, 1], [q, .50, 2.60, .44, -1], [q, -3.20, 1.95, .42, -1]])); }
  const kr = {}, fix = b.filter(g => { const p = g.userData.part || ''; if (!p.startsWith('kr')) return true; (kr[p] ||= []).push(g); return false; });
  return { b: fix, crane: kr.krT ? kr : null, lamp, tail, wheels: AX.map(x => [x, R, .98, R, .44]), rim: new THREE.Color(C).multiplyScalar(.75).getStyle(), style: 'offroad', spokes: [8, .80], hw: 1.20, truck: 1, matte: 1, live: L.g ? LIVE : null,
    led: L.g ? [[4.25, 3.00, 0, 0], [-1.85, 3.24, 1.28, 1], [-1.85, 3.24, -1.28, -1], [-4.91, 3.24, 0, 2]] : [[4.25, 3.00, 0, 0], ...(crane ? [] : [[2.50, 2.86, 1.10, 1], [2.50, 2.86, -1.10, -1]]), crane ? [-4.95, 1.44, 0, 2, 1] : [-4.87, 1.98, 0, 2]] };
}
function cargo(b, C, dk) { // low bed, side boards, tarp on hoops
  b.push(box(6.0, .10, 2.46, dk, -1.85, 1.54, 0), ...co(box(.07, 1.20, 2.46, C, 1.14, 2.10, 0)), ...co(box(.78, .92, 1.06, C, -4.30 + 5.02, 1.98, 0)));
  for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) { const x = .38 - i * 1.44; b.push(...co(box(1.38, .46, .05, C, x, 1.82, s * 1.235))); for (const q of [-.45, 0, .45]) b.push(box(.05, .42, .02, dk, x + q, 1.82, s * 1.265)); b.push(box(.06, .60, .07, D, x + .72, 1.80, s * 1.235), box(.10, .05, .03, D, x + .55, 2.02, s * 1.27), box(.10, .05, .03, D, x - .55, 2.02, s * 1.27)); } b.push(box(.06, .60, .07, D, -4.66, 1.80, s * 1.235)); }
  b.push(...co(box(.05, .46, 2.44, C, -4.83, 1.82, 0))); for (const z of [-.8, 0, .8]) b.push(box(.02, .42, .05, dk, -4.862, 1.82, z));
  const T = new THREE.Color('#5c664e').getStyle(), X = []; for (let i = 0; i <= 24; i++) X.push(1.08 - i * 5.88 / 24); // the cloth hangs a little between the hoops
  b.push(...co(loft(X.map((x, i) => { const u = i / 24 * 6 % 1, d = i % 24 ? .055 * Math.sin(u * Math.PI) : 0; return { x, p: [[1.13, 2.03], [1.225 - d * .5, 2.06], [1.225 - d, 2.45], [1.20 - d, 2.78], [1.02 - d * .6, 3.02 - d], [.62, 3.13 - d * 1.3], [0, 3.17 - d * 1.4]] }; }), T, .4)));
  const e = '#7d8468'; for (const s of [-1, 1]) { for (let i = 0; i < 25; i++) { const x = 1.0 - i * .24; b.push(rod([x, 2.12, s * 1.235], [x - .07, 1.96, s * 1.285], .007, e, 4)); } b.push(rod([1.0, 2.13, s * 1.24], [-4.75, 2.13, s * 1.24], .009, e, 4)); } for (let i = 1; i < 6; i++) { const x = 1.08 - i * .98; for (const s of [-1, 1]) b.push(rod([x, 2.45, s * 1.23], [x, 2.79, s * 1.205], .018, T, 5), rod([x, 2.79, s * 1.205], [x, 3.03, s * 1.025], .018, T, 5), rod([x, 3.03, s * 1.025], [x, 3.14, s * .62], .018, T, 5), rod([x, 3.14, s * .62], [x, 3.18, 0], .018, T, 5)); }
}
function recovery(b, C, dk, lamp) { // crane behind the cab, and a flat bed that takes a car: DECK is its floor
  b.push(...co(box(5.98, .10, 2.46, C, -1.86, 1.55, 0), box(1.42, .62, 2.40, C, .34, 1.95, 0)), box(4.44, .035, 2.30, dk, -2.66, DECK - .0175, 0), box(.10, .34, 2.44, D, -4.90, 1.44, 0));
  for (let i = 0; i < 15; i++) b.push(box(.03, .012, 2.26, K, -.64 - i * .29, DECK + .004, 0)); // grip bars across the bed
  for (const s of [-1, 1]) { for (const [x, w] of [[.70, .60], [-.01, .60]]) { const y = 1.95, h = .46, z = s * 1.202; b.push(box(w, h, .012, dk, x, y, z), ...co(box(w - .03, h - .03, .018, C, x, y, z + s * .003)), box(.12, .04, .03, D, x, y - h * .25, z + s * .016), box(.05, h * .7, .03, D, x + w * .42, y, z + s * .012)); }
    b.push(...co(box(4.42, .13, .07, C, -2.66, DECK + .045, s * 1.205))); for (let i = 0; i < 6; i++) { const x = -.80 - i * .74; b.push(box(.10, .15, .03, D, x, DECK + .03, s * 1.248), paint(at(new THREE.TorusGeometry(.045, .012, 6, 12), x + .3, DECK + .035, s * 1.10, 1.57, 0, 0), AL)); } // low rail, stake pockets, lashing rings
    b.push(box(1.9, .05, .30, AL, -3.86, 1.42, s * .72)); for (let i = 0; i < 6; i++) b.push(box(.03, .06, .30, D, -3.05 - i * .32, 1.42, s * .72)); // ramps stowed under the bed
    b.push(rod([1.05, 2.72, s * 1.14], [-.42, 2.72, s * 1.14], .020, D, 7)); for (const x of [1.05, .32, -.42]) b.push(rod([x, 2.26, s * 1.14], [x, 2.72, s * 1.14], .018, D, 6)); // rail
    b.push(...co(box(.26, .95, .24, C, -.52, 1.30, s * 1.12)), cyl(.055, .055, .5, CHR, -.52, .84, s * 1.12, 0, 0, 0, 12), box(.32, .05, .26, D, -.52, .60, s * 1.12)); lamp.push(cyl(.06, .06, .05, '#fff', 1.10, 2.84, s * .95, 0, 0, Math.PI / 2, 12)); b.push(cyl(.075, .075, .07, D, 1.06, 2.84, s * .95, 0, 0, Math.PI / 2, 12)); } // outriggers, work lamps
  // turret and the boom that lies along the truck
  b.push(...tag('krT', cyl(.46, .50, .20, D, .30, 2.34, 0, 0, 0, 0, 24), ...co(box(.74, .56, .62, C, .30, 2.66, 0)), cyl(.10, .10, .72, CHR, .42, 2.86, 0, Math.PI / 2, 0, 0, 14))); // parts named kr… move: crane.js
  const B = (x0, x1, y0, y1, h, w, c) => { const a = Math.atan2(y1 - y0, x1 - x0), l = Math.hypot(x1 - x0, y1 - y0); return box(l, h, w, c, (x0 + x1) / 2, (y0 + y1) / 2, 0, 0, 0, a); };
  b.push(...tag('krB', ...co(B(.55, -3.10, 2.98, 2.72, .44, .42, C))), ...tag('krC', B(.30, -3.75, 2.962, 2.674, .35, .33, dk)), ...tag('krD', B(.20, -4.30, 2.955, 2.635, .27, .25, K), box(.24, .42, .34, D, -4.36, 2.60, 0), cyl(.15, .15, .10, AL, -4.40, 2.44, 0, Math.PI / 2, 0, 0, 18), cyl(.15, .15, .10, AL, -4.40, 2.72, 0, Math.PI / 2, 0, 0, 18)));
  for (const s of [-1, 1]) b.push(...tag('krL', rod([.05, 2.40, s * .30], [-.75, 2.553, s * .30], .075, K, 12)), ...tag('krS', rod([-.10, 2.429, s * .30], [-1.10, 2.62, s * .30], .045, CHR, 10)), ...tag('krB', rod([.40, 3.24, s * .10], [-3.05, 2.976, s * .10], .010, '#6d7072', 4), rod([-.2, 2.95, s * .235], [-3.0, 2.75, s * .235], .016, D, 5), box(.10, .10, .12, D, -1.10, 2.62, s * .27)));
  b.push(...tag('krH', box(.10, .16, .10, '#c9a21d', -4.46, 1.98, 0), paint(at(new THREE.TorusGeometry(.075, .024, 7, 16, 4.6), -4.46, 1.83, 0, 0, 0, 1.6), '#33353a'))); // hook
  b.push(...tag('krT', cyl(.24, .24, .70, '#6d7072', .30, 3.14, 0, Math.PI / 2, 0, 0, 20), ...[-1, 1].map(s => cyl(.31, .31, .04, dk, .30, 3.14, s * .35, Math.PI / 2, 0, 0, 20)))); // winch
}
function home(b, C, lamp, own) { // the living box: twelve can sleep and sit in it
  const W = own || '#d8d3bd', shade = (k, f) => own ? '#' + new THREE.Color(own).multiplyScalar(f).getHexString() : k, G = '#4b4f45', x0 = -4.88, x1 = 1.18, [ox, oy] = LIVE, m = (x0 + x1) / 2, l = x1 - x0;
  b.push(prism([[x0, 1.40], [x1, 1.40], [x1, 3.30], [x1 - .20, 3.54], [x0 + .15, 3.54], [x0, 3.38]], 2.5, W, .05), box(l, .10, 2.3, D, m, 1.40, 0), box(.30, 1.5, 1.0, D, 1.30, 2.35, 0));
  b.push(...tag('doorBR', box(.92, 1.72, .03, shade('#c6c0a8', 0.82), -1.45 + ox, 2.2 + oy, 1.262), box(.90, 1.70, .012, '#e8dfc8', -1.45 + ox, 2.2 + oy, 1.242), box(.5, .42, .035, '#1d3a52', -1.45 + ox, 2.68 + oy, 1.272), box(.05, .16, .05, CHR, -1.1 + ox, 2.12 + oy, 1.285)), ...tag('stairs', box(.8, .05, .5, D, -1.45 + ox, 1.2 + oy, 1.49), box(.8, .05, .4, D, -1.45 + ox, .82 + oy, 1.66), rod([-1.8 + ox, 1.2 + oy, 1.3], [-1.8 + ox, .8 + oy, 1.79], .02, D), rod([-1.1 + ox, 1.2 + oy, 1.3], [-1.1 + ox, .8 + oy, 1.79], .02, D)));
  for (const s of [-1, 1]) {
    for (const [x, w, y] of s > 0 ? [[.45, .95, 2.62], [-.95, .80, 2.62], [-3.50, .80, 2.62], [-4.38, .55, 2.62]] : [[.45, .95, 2.62], [-.75, .95, 2.62], [-1.95, .80, 2.62], [-3.15, .95, 2.62], [-4.30, .65, 2.62]]) b.push(box(w + .12, .62, .03, D, x, y, s * 1.262), box(w, .5, .035, GLASS, x, y, s * 1.272), box(w + .16, .05, .16, D, x, y + .34, s * 1.31), box(w + .17, .035, .05, '#e9e9e4', x, y - .32, s * 1.272), box(.022, .50, .05, '#e9e9e4', x, y, s * 1.274));
    for (const x of [x0 + .035, x1 - .035]) b.push(box(.07, 1.94, .05, AL, x, 2.36, s * 1.262)); b.push(box(l, .05, .05, AL, m, 1.43, s * 1.262), rod([x0 + .11, 3.54, s * 1.16], [x1 - .2, 3.54, s * 1.16], .028, AL, 6), box(l - .1, .05, .04, G, m, 3.37, s * 1.262), box(l - .1, .10, .03, C, m, 1.98, s * 1.262));
    for (const x of s > 0 ? [.45, -.75, -4.15] : [.45, -.75, -2.0, -3.4, -4.4]) b.push(box(.66, .34, .016, shade('#c9c4ae', 0.85), x, 1.70, s * 1.258), box(.62, .30, .020, W, x, 1.70, s * 1.258), cyl(.022, .022, .02, CHR, x + .22, 1.70, s * 1.27, Math.PI / 2, 0, 0, 10));
    for (let i = 0; i < 11; i++) b.push(box(.30, .045, .012, i % 2 ? '#d9dcdd' : '#c4241d', x0 + .25 + i * .56, 1.50, s * 1.268)); b.push(box(.07, .05, .12, '#c4241d', x0 - .02, 3.30, s * 1.05)); lamp.push(cyl(.09, .09, .07, '#fff', 3.62, 3.50, s * .62, 0, 0, Math.PI / 2, 12), cyl(.09, .09, .07, '#fff', 3.62, 3.50, s * .22, 0, 0, Math.PI / 2, 12));
  }
  for (const [x, z] of [[-4.1, -.58], [-4.1, .58], [-2.8, -.58], [-2.8, .58], [-1.5, -.58], [-1.5, .58]]) { b.push(box(1.22, .05, 1.06, '#b9bec2', x, 3.60, z), box(1.16, .055, 1.0, '#12264a', x, 3.605, z)); for (const q of [-.29, 0, .29]) b.push(box(.012, .058, 1.0, '#5a6f96', x + q, 3.606, z)); b.push(box(1.16, .058, .012, '#5a6f96', x, 3.606, z)); }
  b.push(box(.75, .14, .75, '#dfe3e4', -.35, 3.62, -.5), box(.6, .15, .6, '#8fa3ad', -.35, 3.63, -.5), box(.8, .22, .6, '#f1efe6', .45, 3.66, .45), box(.5, .02, .4, D, .45, 3.78, .45), cyl(.1, .1, 4.4, G, -1.8, 3.46, 1.33, 0, 0, Math.PI / 2, 10));
  b.push(box(.05, 1.30, .80, shade('#c9c4ae', 0.85), x0 - .015, 2.45, .70), box(.055, .34, .50, '#1d3a52', x0 - .02, 2.82, .70), box(.06, .06, .16, CHR, x0 - .04, 2.20, .42)); for (const z of [-.75, -.45]) b.push(rod([x0 - .10, 1.32, z], [x0 - .06, 3.62, z], .025, D)); for (let i = 0; i < 7; i++) b.push(rod([x0 - .10, 1.47 + i * .3, -.75], [x0 - .10, 1.47 + i * .3, -.45], .018, D)); for (const z of [-1, -.5, 0, .5, 1]) b.push(box(.05, .045, .10, '#c4241d', x0 - .01, 3.45, z));
}
