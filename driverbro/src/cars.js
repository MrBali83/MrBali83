import { magnet } from './magnet.js';
import { isFlag } from './logos.js';
import * as THREE from 'three';
import { box, cyl, prism, rod, merge, paint, at, shell, skin, curve, mouth, mouths, GLASS } from './engine/geo.js';
import { house, pod, tag, planes } from './house.js';
import { hx, HX } from './hx.js';
import { sprinter } from './sprinter.js';
import { assemble, SILL, far } from './body.js';
import { snorkel, hasSnorkel, SNORK, reach } from './snorkel.js';
import { rig } from './crane.js';
import { legs } from './legs.js';
import { isTruck, DIESEL, SETUP, ENG, HORN, CRUISE, startOf, lockOf, TUNE, STAGES, tuned } from './setup.js';
const BLK = '#15151a', CHR = '#c9ccd0', RUB = '#242327';
export const CARS = [
  { id: 'nomad', name: 'Red Yugo', tag: '55 hp Yugo 55A. Small, stubborn, unbeatable', vmax: 29.2, acc: 13.76, first: 0.0815, grip: 2.7, turn: 2.9, len: 2.1, armor: 1, stats: [.57, .28, .55] },
  { id: 'astra', name: 'Opel Astra', tag: '101 hp 2.0 turbo diesel from 2002', vmax: 38.8, acc: 9.9, first: 0.079, grip: 3.1, turn: 2.8, len: 2.3, armor: .95, stats: [.72, .44, .63] },
  { id: 'zafira', name: 'Opel Zafira', tag: '101 hp 2.0 turbo diesel. Seven seats', vmax: 36.1, acc: 8.8, first: 0.083, grip: 3.3, turn: 2.6, len: 2.4, armor: .85, stats: [.67, .37, .67] },
  { id: 'leon', hp: 300, name: 'SEAT Leon Cupra', tag: '300 hp three-door from 2017, front-wheel drive', vmax: 46.9, acc: 17.3, first: 0.07, grip: 3.0, turn: 3.0, len: 2.4, armor: .95, stats: [.97, .86, .60] },
  { id: 'bmw', name: 'BMW 320', tag: '170 hp straight six that likes to slide', vmax: 44.8, acc: 11.6, first: 0.088, grip: 2.3, turn: 3.0, len: 2.5, armor: .95, stats: [.87, .66, .48] },
  { id: 'mazda', hp: 200, name: 'Mazda 626', tag: 'Tuned petrol coupe, spits flames', vmax: 43.2, acc: 17.66, first: 0.06, grip: 2.7, turn: 3.0, len: 2.5, armor: 1, stats: [.89, .73, .55] },
  { id: 'scorpion', hp: 95, name: 'Scorpion', tag: 'Light dune buggy, loves jumps', vmax: 37.7, acc: 17.68, first: 0.106, grip: 2.2, turn: 3.3, len: 2.0, armor: 1.1, stats: [.73, .82, .5] },
  { id: 'sprinter', hp: 190, name: 'Mercedes Sprinter', tag: '190 hp 2.0 turbo diesel. High-roof 4x4 camper', vmax: 32.3, acc: 9.2, first: 0.092, grip: 4.0, turn: 2.4, len: 3, armor: .7, stats: [.64, .38, .84] },
  { id: 'atlas', name: 'Mercedes ML550', tag: '388 hp V8 overlander with a roof tent', vmax: 49.6, acc: 13.6, first: 0.092, grip: 4.6, turn: 2.8, len: 2.6, armor: .75, stats: [.97, .92, .95] },
  { id: 'hauler', hp: 330, name: 'Mercedes Explorer', tag: '6x6 expedition camper. Two seats in the cab', vmax: 23.8, acc: 17.64, first: 0.106, grip: 3.4, turn: 2.1, len: 4, armor: .5, stats: [.46, .30, .72] },
  { id: 'hxcrane', hp: 440, name: 'HX2 Crane 8x8', tag: 'Recovery truck with a crane. Four seats in the cab', vmax: 20.8, acc: 14.6, first: 0.105, grip: 3.6, turn: 1.9, len: 4.8, armor: .40, stats: [.40, .24, .86] },
  { id: 'hxcargo', hp: 440, name: 'HX2 Cargo 8x8', tag: 'Army truck with a tarp. Four seats in the cab', vmax: 21.8, acc: 16.2, first: 0.105, grip: 3.6, turn: 2.0, len: 4.8, armor: .42, stats: [.42, .28, .88] },
].map(c => ({ hp: parseInt(c.tag), ...c, phys: SETUP[c.id], motor: ENG[c.id] }));
// tyre with grooves in the tread, rounded shoulders and a raised ring on the sidewall
export const tyre = (r, w, off, f = 1) => { const k = off ? .055 : .032, h = w / 2, G = off ? 0 : .009, half = [[r * .63, h * .82], [r * .68, h * .97], [r * .80, h * 1.03], [r * .82, h * 1.05], [r * .84, h * 1.03], [r - k, h * .97], [r - k * .3, h * .84], [r, h * .70], [r, h * .56], [r - G, h * .54], [r - G, h * .46], [r, h * .44], [r + .004, h * .08], [r - G, h * .06]], p = [...half.map(([a, z]) => [a, -z]), ...half.slice().reverse()].map(([a, z]) => [a < r ? r - (r - a) * (1 - .63 * f) / .37 : a, z]).map(q => new THREE.Vector2(...q)); const g = new THREE.LatheGeometry(p, 30); g.rotateX(Math.PI / 2); return paint(g, RUB); };
// one cast wheel face: a disc with `n` rounded windows cut out of it, so the brake disc shows behind the spokes
function face(R, n, wide, split, c) {
  const S = new THREE.Shape(); S.absarc(0, 0, R, 0, Math.PI * 2, false); const hole = (a, w0, w1, r0, r1) => { const h = new THREE.Path(), P = (q, o) => [Math.cos(a) * q - Math.sin(a) * o, Math.sin(a) * q + Math.cos(a) * o]; h.moveTo(...P(r0, -w0)); h.lineTo(...P(r1 * .93, -w1)); h.quadraticCurveTo(...P(r1 * 1.03, 0), ...P(r1 * .93, w1)); h.lineTo(...P(r0, w0)); h.closePath(); S.holes.push(h); };
  for (let i = 0; i < n; i++) { const a = (i + .5) / n * Math.PI * 2, s = Math.PI / n * wide; hole(a, R * .30 * s, R * .84 * s, R * .32, R * .88); if (split) hole(i / n * Math.PI * 2, R * .012, R * .05, R * .42, R * .86); }
  const g = new THREE.ExtrudeGeometry(S, { depth: .022, bevelEnabled: true, bevelThickness: .008, bevelSize: .007, bevelOffset: -.007, bevelSegments: 1, curveSegments: 7 }); return paint(g, c);
}
function wheel(R, w, rim, style, spokes, big = 0, cut) { // big: larger rims in a flatter tyre, the whole wheel stays as tall. cut: dark rims with turned faces of this colour
  const off = style !== 'steel' && style !== 'road', f = [1, 1.13, 1.25, 1.33, 1.40][big] || 1, r = R * f, l = [tyre(R, w, off, f)], P2 = Math.PI / 2, [n, wide, split] = spokes || (off ? [6, .74] : [5, .72, 1]);
  l.push(paint(new THREE.CylinderGeometry(r * .62, r * .62, w * .86, 24, 1, true).rotateX(P2), '#1c1d20'), cyl(r * .60, r * .60, .02, '#111215', 0, 0, 0, P2, 0, 0, 20));
  for (const s of [-1, 1]) {
    const z = s * w * .5; l.push(cyl(r * .46, r * .46, .018, '#7d8186', 0, 0, z - s * .075, P2, 0, 0, 22), cyl(r * .22, r * .22, .03, '#3a3c40', 0, 0, z - s * .065, P2, 0, 0, 14), paint(at(new THREE.TorusGeometry(r * .625, r * .032, 6, 28), 0, 0, z - s * .004), rim));
    if (style === 'steel') { l.push(cyl(r * .60, r * .60, .02, '#a3a6aa', 0, 0, z - s * .045, P2, 0, 0, 24), cyl(r * .40, r * .52, .035, rim, 0, 0, z - s * .028, s * P2, 0, 0, 24), cyl(r * .20, r * .27, .045, '#8d8f93', 0, 0, z + s * .004, s * P2, 0, 0, 16)); for (let i = 0; i < 8; i++) { const a = i * .785; l.push(cyl(r * .055, r * .055, .012, '#0c0c0e', Math.cos(a) * r * .50, Math.sin(a) * r * .50, z - s * .026, P2, 0, 0, 8)); } }
    else if (cut) { // pairs of slim spokes that open towards the rim: dark, with a turned bright face
      for (let i = 0; i < n; i++) for (const q of [-1, 1]) { const a = (i + .5) / n * Math.PI * 2, A = [Math.cos(a + q * .30) * r * .13, Math.sin(a + q * .30) * r * .13], B = [Math.cos(a + q * .155) * r * .62, Math.sin(a + q * .155) * r * .62], len = Math.hypot(B[0] - A[0], B[1] - A[1]), t = Math.atan2(B[1] - A[1], B[0] - A[0]), M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]; l.push(box(len, r * .100, .030, rim, ...M, z - s * .022, 0, 0, t), box(len, r * .056, .008, cut, ...M, z - s * .004, 0, 0, t)); }
      l.push(cyl(r * .17, r * .20, .034, rim, 0, 0, z - s * .012, s * P2, 0, 0, 20), cyl(r * .066, r * .066, .036, '#c9ccd0', 0, 0, z - s * .010, P2, 0, 0, 14), paint(at(new THREE.TorusGeometry(r * .628, r * .013, 5, 30), 0, 0, z + s * .012), cut)); }
    else { const f = face(r * .61, n, wide, split, rim); if (s < 0) f.rotateY(Math.PI); f.translate(0, 0, z - s * .042); l.push(f, cyl(r * .13, r * .15, .03, rim, 0, 0, z, s * P2, 0, 0, 14), cyl(r * .10, r * .10, .034, '#25272b', 0, 0, z, P2, 0, 0, 12)); }
    if (!off) for (let i = 0; i < 5; i++) { const a = i * 1.2566; l.push(cyl(r * .028, r * .028, .02, '#5b5e63', Math.cos(a) * r * .21, Math.sin(a) * r * .21, z - s * .008, P2, 0, 0, 6)); }
  }
  if (off) for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283; for (const s of [-1, 1]) l.push(box(.045, R * .16, w * .40, '#2c2b2f', Math.cos(a + s * .07) * R, Math.sin(a + s * .07) * R, s * w * .28, 0, 0, a + s * .07), box(R * .10, .05, .03, '#2c2b2f', Math.cos(a) * R * .90, Math.sin(a) * R * .90, s * w * .505, 0, 0, a)); }
  return merge(l);
}
const shade = (c, k) => '#' + new THREE.Color(c).convertLinearToSRGB().multiplyScalar(k).convertSRGBToLinear().getHexString();
// overland gear for any roof: rack, tent bag, two cans and a light bar between x0 (rear) and x1 (front), at height y, half as wide as 2w
function gear(b, lamp, x0, x1, y, w, small) {
  const D = '#1b1c1f', n = x1 - x0, Y = y + .10; for (const s of [-1, 1]) { for (const x of [x0 + .08, (x0 + x1) / 2, x1 - .08]) b.push(rod([x, y - .04, s * w * .96], [x, Y + .09, s * w * 1.02], .017, D)); b.push(rod([x0, Y, s * w], [x1, Y, s * w], .02, D), rod([x0, Y + .09, s * w * 1.02], [x1, Y + .09, s * w * 1.02], .014, D)); }
  for (const x of [x0, x1]) b.push(rod([x, Y + .09, -w * 1.02], [x, Y + .09, w * 1.02], .014, D)); const k = Math.max(4, Math.round(n / .2)); for (let i = 0; i <= k; i++) b.push(box(.05, .016, w * 2, D, x0 + n * i / k, Y, 0));
  const t = n * (small ? .44 : .56), tx = x0 + .06 + t / 2; b.push(box(t, .19, w * 1.5, '#b89a6a', tx, Y + .11, -w * .2), box(t + .03, .03, w * 1.54, '#3a3a36', tx, Y + .215, -w * .2)); for (const q of [-.28, .28]) b.push(box(.045, .2, w * 1.55, D, tx + t * q, Y + .113, -w * .2));
  b.push(box(t * .8, .07, w * .3, '#e2661c', tx, Y + .05, w * .78)); const cx = x0 + .06 + t + (n - t - .1) * .42; for (const [z, c] of [[-w * .5, '#a3201a'], [0, '#5b6440']]) b.push(box(.2, .26, w * .36, c, cx, Y + .14, z), box(.07, .04, .04, D, cx, Y + .285, z));
  b.push(box(.07, .09, w * 1.8, D, x1 + .02, Y + .07, 0)); lamp.push(far(box(.02, .055, w * 1.7, '#fff', x1 + .06, Y + .07, 0)));
}
function yugo(L) {
  const C = L.c, dark = shade(C, .47), D = '#1b1b1f', b = [], lamp = [], tail = [], K = '#101114';
  // folded sheet metal: flat sides, a sharp shoulder, an upright nose and tail
  const body = shell({ deck: [[-1.76, .70], [-1.745, .87], [-1.70, .905], [.72, .905], [.80, .895], [1.66, .805], [1.725, .785], [1.76, .60]], width: [[-1.76, .725], [-1.72, .755], [-1.4, .775], [1.2, .775], [1.66, .755], [1.735, .735], [1.76, .715]], sill: [[-1.76, .36], [-1.6, .27], [1.6, .25], [1.76, .34]], arches: [[1.13, .3, .345], [-1.05, .3, .345]], bulge: .014, soft: .42, flare: .012, crown: .022, belt: .62 }, C); b.push(body);
  b.push(...house({ top: [[-1.73, .89], [-1.70, .95], [-1.40, 1.315], [-1.31, 1.365], [-.7, 1.395], [-.05, 1.39], [.17, 1.355], [.84, .885]], foot: [[-1.73, .895], [.84, .89]], wide: [[-1.73, .68], [-1.5, .715], [.5, .720], [.84, .69]], lid: [[-1.73, .60], [0, .605], [.84, .60]], H: 1.39, r: .036, bow: .022, seal: .024, front: [[.63, .92], [.545, 1.325]], back: [[.635, .945], [.545, 1.315]], gate: [-1.36, .65, .885],
    side: [[[[.62, .925], [.15, 1.322], [-.25, 1.338], [-.25, .925]], 1], [[[-.335, .925], [-.335, 1.338], [-1.08, 1.322], [-1.20, .925]]]] }, C));
  const side = (s, c, q, poly) => b.push(onSide(body, c, q, poly, s)), end = (s, c, q, poly, x) => b.push(onEnd(body, c, q, poly, s, x)), F = [1, 0, 0, 1.70], B = [-1, 0, 0, 1.68];
  for (const s of [-1, 1]) {
    side(s, D, .010, [[1.62, .515], [1.62, .572], [-1.62, .572], [-1.62, .515]]); side(s, '#9a9da1', .012, [[1.62, .541], [1.62, .546], [-1.62, .546], [-1.62, .541]]); // rubber strip with a bright line
    b.push(onSide(body, dark, .003, [[1.70, .845], [1.70, .851], [-1.70, .866], [-1.70, .860]], s, [0, 0, s, .70])); /* on the flank only, not across the bonnet */ for (const l of [[.70, .90, .70, .32], [-.30, .90, -.30, .32]]) side(s, dark, .003, [[l[0] - .005, l[3]], [l[0] - .005, l[1]], [l[2] + .005, l[1]], [l[2] + .005, l[3]]]); side(s, dark, .003, [[-.30, .316], [-.30, .324], [.70, .324], [.70, .316]]);
    b.push(pod(-.17, .80, s * .800, .075, .024, .008, D, .3), pod(-.175, .806, s * .809, .055, .010, .008, '#55585d', .4)); b.push(paint(at(new THREE.TorusGeometry(.018, .004, 5, 14), -.06, .795, s * .797), CHR));
    for (let i = 0; i < 4; i++) b.push(box(.012, .15, .012, K, -1.30 - i * .024 + .02, 1.13, s * .688, s * -.22, 0, .20)); // air vents behind the rear side windows
    b.push(...tag(s < 0 ? 'mirrorL' : 'mirrorR', pod(.57, .985, s * .835, .035, .055, .088, D, .35), pod(.532, .985, s * .835, .008, .044, .074, '#567080', .35), rod([.60, .94, s * .72], [.57, .96, s * .79], .014, D)));
    // nose: lamps and grille share one black panel, the indicators sit in the bumper
    end(s, K, .003, [[0, .572], [0, .752], [.700, .752], [.700, .572]], F); lamp.push(onEnd(body, '#fff', .016, [[.440, .590], [.440, .736], [.680, .736], [.680, .590]], s, F)); for (const [z0, z1, y0, y1] of [[.430, .690, .736, .744], [.430, .690, .582, .590], [.432, .440, .582, .744], [.680, .688, .582, .744]]) end(s, CHR, .018, [[z0, y0], [z0, y1], [z1, y1], [z1, y0]], F);
    b.push(box(.02, .055, .16, '#e08a1e', 1.868, .425, s * .56), box(.022, .012, .30, K, 1.775, .535, s * .40));
    // tail: red lamps with an amber outer third, on a black panel
    end(s, K, .003, [[.385, .585], [.385, .795], [.705, .795], [.705, .585]], B); tail.push(onEnd(body, '#fff', .014, [[.40, .600], [.40, .780], [.592, .780], [.592, .600]], s, B)); b.push(onEnd(body, '#e08a1e', .014, [[.600, .600], [.600, .780], [.692, .780], [.692, .600]], s, B)); end(s, K, .012, [[.285, .625], [.285, .760], [.325, .760], [.325, .625]], B);
    end(s, dark, .003, [[.712, .53], [.712, .88], [.719, .88], [.719, .53]], B); b.push(rod([.80, .925, s * .32 - .1], [.60, 1.06, s * .32 + .22], .008, D, 4), skin(body, shade(C, .80), .003, [[0, 0, s, .424], [0, 0, -s, -.436], [1, 0, 0, .84], [-1, 0, 0, -1.66], [0, 1, 0, .70]]));
    b.push(pod(1.80, .425, s * .775, .10, .062, .035, D, .3), pod(-1.80, .445, s * .785, .10, .062, .035, D, .3)); // the bumper ends run round the corner
  }
  for (let i = 0; i < 6; i++) end(1, i % 2 ? '#4a4c52' : '#65686e', .012, [[-.415, .588 + i * .0255], [-.415, .596 + i * .0255], [.415, .596 + i * .0255], [.415, .588 + i * .0255]], F); b.push(box(.02, .058, .058, CHR, 1.768, .775, 0, Math.PI / 4), box(.022, .034, .034, '#a5130f', 1.770, .775, 0, Math.PI / 4));
  for (const [x, y, k] of [[1.80, .425, 1], [-1.80, .445, -1]]) b.push(pod(x, y, 0, .062, .066, .80, D, .22), box(.012, .014, 1.46, '#8d9094', x + k * .062, y + .030, 0));
  b.push(...plateNo(1.876, .400, 0), ...tag('boot', ...plateNo(-1.768, .690, 0, -1))); b.push(...tag('boot', cyl(.016, .016, .012, CHR, -1.768, .815, 0, 0, 0, Math.PI / 2, 12), ...[0, .034, .068, .10].map(q => box(.010, .030, .024, '#d5d9dc', -1.752, .845, -.60 + q)), ...[0, .040].map(q => box(.010, .030, .030, '#d5d9dc', -1.752, .845, .55 + q)), rod([-1.735, .93, .02], [-1.635, 1.055, -.36], .009, D, 5)));
  b.push(box(.16, .010, .30, K, .96, .918, .30, 0, 0, -.10)); for (let i = 0; i < 4; i++) b.push(box(.012, .014, .29, '#3b3d42', .905 + i * .037, .924 - i * .004, .30, 0, 0, -.1)); // one air vent, on the right half of the bonnet
  b.push(rod([.12, 1.4, -.4], [-.25, 1.95, -.4], .007, D, 4), mouth(cyl(.030, .030, .24, '#77777c', -1.74, .28, .42, 0, 0, Math.PI / 2)));
  // holiday roof rack, as every Yugo on the coast had
  if (L.g) {
    for (const x of [-.95, -.15]) b.push(rod([x, 1.47, -.55], [x, 1.47, .55], .016, CHR), rod([x, 1.36, -.55], [x, 1.47, -.55], .014, CHR), rod([x, 1.36, .55], [x, 1.47, .55], .014, CHR));
    for (const z of [-.5, -.17, .17, .5]) b.push(rod([-1.05, 1.485, z], [-.02, 1.485, z], .012, CHR));
    b.push(box(.62, .2, .42, '#7a4a26', -.62, 1.6, -.22), box(.64, .205, .05, '#c99a55', -.62, 1.6, -.32), box(.64, .205, .05, '#c99a55', -.62, 1.6, -.12), box(.5, .15, .34, '#2f6f8f', -.52, 1.57, .27), box(.06, .03, .14, D, -.29, 1.62, -.22));
  }
  return { b, lamp, tail, wide: 1, scale: 1.18, wheels: [[1.13, .3, .68, .3, .19], [-1.05, .3, .68, .3, .19]], rim: '#c9cbce', style: 'steel' };
}
function scorpion(L) {
  const C = L.c, D = '#26272c', b = [], lamp = [], tail = [];
  const tub = shell({ deck: [[-1.32, .74], [-1.2, .81], [.45, .82], [.75, .87], [1.2, .845], [1.65, .77], [1.9, .69], [1.98, .60]], width: [[-1.32, .46], [-1.1, .53], [.6, .55], [1.2, .47], [1.7, .36], [1.98, .24]], sill: [[-1.32, .46], [-1.0, .40], [1.1, .36], [1.98, .53]], arches: [], bulge: .035, crown: .05, flare: 0 }, C); b.push(tub);
  for (const s of [-1, 1]) b.push(skin(tub, '#f4f1e8', .004, [[0, 0, s, 0], [0, 1, 0, .60], [0, -1, 0, -.66]]), skin(tub, D, .005, [[0, 0, s, 0], [0, 1, 0, .575], [0, -1, 0, -.588]]));
  for (const s of [-1, 1]) b.push(skin(tub, '#f4f1e8', .005, [[0, 0, s, .07], [0, 0, -s, -.17], [0, 1, 0, .67], [1, 0, 0, .62]]));
  b.push(prism([[-.75, .8], [.55, .8], [.45, .9], [-.7, .95]], .96, D, .03));
  const t = (a, c) => { b.push(rod(a, c, .04, D), rod([a[0], a[1], -a[2]], [c[0], c[1], -c[2]], .04, D)); };
  t([.75, .8, .5], [.2, 1.62, .46]); t([.2, 1.62, .46], [-.75, 1.62, .46]); t([-.75, 1.62, .46], [-1.75, .85, .5]); t([-.75, 1.62, .46], [-.8, .7, .52]); t([1.0, .5, .55], [-1.0, .5, .72]); t([-1.0, .5, .72], [-1.75, .85, .5]); t([.2, 1.62, .46], [-.8, 1.1, .5]);
  for (const x of [.2, -.75, -1.75]) b.push(rod([x, x < -1 ? .85 : 1.62, -.5], [x, x < -1 ? .85 : 1.62, .5], .04, D));
  b.push(pod(-.28, 1.665, 0, .47, .028, .47, C, .35)); for (const s of [-1, 1]) for (const [x, r] of [[1.4, .4], [-1.35, .5]]) b.push(paint(at(new THREE.TorusGeometry(r + .07, .05, 5, 16, 2.1), x, r, s * (x > 0 ? .98 : 1.0), 0, 0, x > 0 ? .9 : .5).scale(1, 1, 1), C));
  for (const s of [-1, 1]) {
    b.push(box(.5, .5, .4, BLK, -.42, 1.05, s * .25, 0, 0, .15), box(.5, .12, .4, BLK, -.12, .9, s * .25));
    b.push(rod([1.35, .5, s * .4], [1.4, .4, s * .95], .045, CHR), rod([-1.35, .55, s * .4], [-1.35, .46, s * .95], .06, CHR), rod([1.35, .5, s * .82], [1.1, .95, s * .45], .05, '#ffd23c'), rod([-1.35, .5, s * .85], [-1.0, 1.15, s * .5], .06, '#ffd23c'));
    lamp.push(far(cyl(.11, .11, .1, '#fff', .32, 1.76, s * .3, 0, 0, Math.PI / 2)), cyl(.1, .1, .08, '#fff', 1.95, .68, s * .28, 0, 0, Math.PI / 2));
    tail.push(box(.05, .1, .16, '#fff', -1.78, .86, s * .42)); b.push(box(.05, .1, .10, '#e79a2c', -1.78, .86, s * .56), box(.05, .07, .12, '#e79a2c', 2.165, .72, s * .36));
    b.push(rod([-1.5, .9, s * .2], [-2.0, 1.15, s * .22], .06, CHR));
  }
  b.push(box(.6, .42, .6, '#8d9096', -1.35, .92, 0), box(.36, .16, .4, C, -1.35, 1.2, 0));
  b.push(paint(at(new THREE.SphereGeometry(.18, 12, 8), -.32, 1.33, -.25), '#f3f1e8'), box(.3, .36, .36, '#2c63b8', -.36, 1.05, -.25));
  const coil = (a, c, R, n) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...c), d = B.clone().sub(A), u = new THREE.Vector3(0, 0, 1).cross(d).normalize(), w = d.clone().normalize().cross(u), P = []; for (let i = 0; i <= n * 8; i++) { const t = i / (n * 8), q = i / 8 * Math.PI * 2; P.push(A.clone().addScaledVector(d, t).addScaledVector(u, Math.cos(q) * R).addScaledVector(w, Math.sin(q) * R)); } return paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), n * 8, .013, 5), '#e8ecef'); };
  for (const s of [-1, 1]) {
    b.push(coil([1.32, .55, s * .77], [1.14, .88, s * .50], .078, 6), coil([-1.30, .58, s * .80], [-1.05, 1.06, s * .55], .092, 7));
    b.push(rod([1.05, .52, s * .42], [1.42, .42, s * .90], .028, D), rod([1.70, .55, s * .30], [1.42, .42, s * .90], .028, D), rod([-.95, .52, s * .60], [-1.35, .46, s * .92], .034, D)); // wishbones and trailing arm
    b.push(pod(-.60, 1.34, s * .25, .06, .10, .13, BLK, .45), box(.02, .46, .045, '#c0241c', -.29, 1.08, s * .25 - .09, 0, 0, .15), box(.02, .46, .045, '#c0241c', -.29, 1.08, s * .25 + .09, 0, 0, .15)); // head rests and belts
    b.push(rod([1.96, .50, s * .20], [2.16, .62, s * .34], .026, D), rod([2.16, .62, s * .34], [2.10, .82, s * .30], .026, D), rod([-1.75, .85, s * .50], [-2.06, .70, s * .34], .030, D), rod([-1.0, .5, s * .72], [-1.75, .52, s * .40], .030, D), rod([-1.75, .52, s * .40], [-2.06, .70, s * .34], .030, D));
    for (let i = 0; i < 5; i++) b.push(box(.40, .012, .16, '#6c7076', -1.38, .80 + i * .05, s * .36)); b.push(mouth(cyl(.055, .070, .10, '#6c7076', -2.02, 1.155, s * .222, 0, 0, Math.PI / 2 + .45, 12), [-.9, .43, 0], [-2.08, 1.18, s * .222]), cyl(.042, .042, .105, '#0b0b0c', -2.025, 1.157, s * .222, 0, 0, Math.PI / 2 + .45, 12));
    b.push(rod([.2, 1.62, s * .46], [.55, 1.22, s * .485], .028, D), rod([-1.18, 1.27, s * .475], [-.78, 1.10, s * .51], .028, D));
  }
  b.push(rod([2.16, .62, -.34], [2.16, .62, .34], .030, D), rod([2.10, .82, -.30], [2.10, .82, .30], .026, D), rod([-2.06, .70, -.34], [-2.06, .70, .34], .034, D), prism([[1.90, .49], [2.13, .60], [2.12, .62], [1.88, .52]], .46, '#a9adb0', .01), rod([-.75, 1.62, -.44], [-1.72, .90, .46], .026, D), rod([-.75, 1.62, .44], [-1.72, .90, -.46], .026, D));
  b.push(paint(at(new THREE.TorusGeometry(.15, .018, 7, 22), .26, 1.10, -.25, 0, Math.PI / 2 - .35, 0), BLK), rod([.27, 1.10, -.25], [.52, .94, -.25], .018, D), cyl(.11, .11, .13, '#24262a', -1.35, 1.35, 0, 0, 0, 0, 18), cyl(.12, .12, .025, CHR, -1.35, 1.42, 0, 0, 0, 0, 18), cyl(.13, .13, .04, D, -1.68, .98, .10, 0, 0, Math.PI / 2, 16), cyl(.07, .07, .05, CHR, -1.69, .80, -.10, 0, 0, Math.PI / 2, 14));
  b.push(box(.012, .15, .34, '#f4f1e8', 1.80, .80, 0, 0, 0, -1.05)); b.push(rod([-1.7, .85, 0], [-1.95, 2.3, 0], .012, D), box(.34, .2, .01, '#ffd23c', -1.8, 2.22, 0));
  if (L.g) gear(b, lamp, -.70, .12, 1.68, .42, 1);
  return { b, lamp, tail, wheels: [[1.4, .4, .98, .4, .26], [-1.35, .5, 1.0, .5, .42]], rim: '#ffd23c' };
}
// lamps, trim and shut lines that follow a skin: an outline seen from the front or back (z, y), or from the side (x, y), on side s
export const onEnd = (g, c, off, poly, s, ...more) => skin(g, c, off, [...planes(poly.map(([z, y]) => [z * s, y]), 2, 1), ...more]);
export const onSide = (g, c, off, poly, s, ...more) => skin(g, c, off, [...planes(poly, 0, 1), [0, 0, s, .3], ...more]);
export const star = (x, y, r, c, lean = 0) => { const l = [paint(at(new THREE.TorusGeometry(r, r * .10, 6, 26), x, y, 0, 0, Math.PI / 2, 0), c)]; for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + i * 2.0944; l.push(rod([x, y, 0], [x - Math.sin(a) * r * lean, y + Math.sin(a) * r, Math.cos(a) * r], r * .09, c, 5)); } return l; };
// the letters of a plate as thin strokes, each on a field one wide and one high
const LET = { R: [[.08, 0, .08, 1, .70, 1, .92, .84, .92, .62, .70, .46, .08, .46], [.52, .46, .94, 0]], O: [[.28, .01, .72, .01, .94, .18, .94, .82, .72, .99, .28, .99, .06, .82, .06, .18, .28, .01]], E: [[.92, 1, .08, 1, .08, 0, .92, 0], [.08, .52, .78, .52]], S: [[.95, .84, .75, .98, .25, .98, .05, .82, .08, .60, .30, .52, .70, .48, .93, .38, .95, .16, .75, .02, .25, .02, .05, .16]], U: [[.06, 1, .06, .20, .25, .02, .75, .02, .94, .20, .94, 1]], B: [[.08, 0, .08, 1, .70, 1, .90, .86, .90, .64, .70, .52, .08, .52], [.70, .52, .94, .38, .94, .14, .74, 0, .08, 0]], A: [[.02, 0, .5, 1, .98, 0], [.18, .30, .82, .30]], L: [[.10, 1, .10, 0, .92, 0]], I: [[.5, 0, .5, 1]], 8: [[.28, .53, .08, .68, .10, .86, .30, .99, .70, .99, .90, .86, .92, .68, .72, .53, .28, .53, .05, .38, .05, .14, .28, .01, .72, .01, .95, .14, .95, .38, .72, .53]], 3: [[.06, .86, .28, .99, .72, .99, .92, .85, .90, .64, .66, .53, .38, .53], [.66, .53, .95, .38, .95, .15, .74, .01, .26, .01, .05, .15]], '-': [[.15, .46, .85, .46]] };
// a Serbian plate with a text of one's own: blue band on the left, black letters, a small red shield after the town
export function plateOf(text, x, y, z, s = 1, pad = 0) { /* pad: moves a short text towards the middle */
  const W = .52, X = q => x + s * (.011 + q), out = [box(.018, .128, W + .02, '#15161a', x, y, z), box(.022, .108, W, '#f1f3f3', x + s * .002, y, z), box(.024, .108, .040, '#1b46a8', x + s * .002, y, z + s * (W / 2 - .020))], w = .036, h = .068, t = .0052; let at0 = W / 2 - .054 - pad;
  for (const q of text) { if (q === ' ') { at0 -= .012; continue; } const L = LET[q], ww = q === '-' ? .018 : q === 'I' ? .014 : w; for (const p of L || []) for (let i = 0; i < p.length - 2; i += 2) { const P = (a, b) => [a * ww, (b - .5) * h], [a, b] = P(p[i], p[i + 1]), [c, d] = P(p[i + 2], p[i + 3]), l = Math.hypot(c - a, d - b) || 1; out.push(box(.004, t * 2, l + t * 1.5, '#15171b', X(.002), y + (b + d) / 2, z + s * (at0 - (a + c) / 2), Math.atan2(d - b, -(c - a) * s) * -1, 0, 0)); }
    at0 -= ww + .0125; if (q === 'U') { out.push(box(.004, .030, .020, '#c02a2a', X(.002), y + .012, z + s * (at0 - .010)), box(.005, .024, .004, '#f4f4f4', X(.002), y + .012, z + s * (at0 - .010)), box(.005, .004, .015, '#f4f4f4', X(.002), y + .014, z + s * (at0 - .010))); at0 -= .031; } }
  return out;
}
export const plateNo = (x, y, z, s = 1) => [box(.02, .11, .48, '#15161a', x, y, z), box(.022, .09, .455, '#eef0f0', x + s * .003, y, z), box(.023, .09, .035, '#1b46a8', x + s * .004, y, z + s * .21), ...[-.165, -.11, -.055, .0, .085, .14].map(q => box(.024, .052, .03, '#20242c', x + s * .004, y, z + s * q))]; // the blue band is on the left for whoever looks at it
// A road car from its measurements: lower body, cabin skin with cut-out windows, and lamps drawn on the body's own surface.
export function saloon(o) {
  const { C, g: G, nose: N, tail: R, wx, wr, hw, lift: up = 0 } = o, D = '#17181b', SEAM = shade(C, .42), b = [], lamp = [], tail = [], back = [];
  const body = shell({ deck: o.deck, width: o.width || [[R, hw * .80], [R + .06, hw * .89], [R + .18, hw * .965], [R + .6, hw], [N - .9, hw], [N - .45, hw * .975], [N - .2, hw * .89], [N - .07, hw * .76], [N, hw * .56]], sill: [[R, .37 + up], [R + .12, .28 + up], [R + .3, .25 + up], [N - .25, .23 + up], [N - .08, .25 + up], [N, .31 + up]], soft: o.soft ?? 1, arches: wx.map(x => [x, wr + .01, wr + .042]), bulge: .03, crown: .045, flare: o.flare ?? .022 }, C); b.push(body);
  { const q = house({ ...o.house, foot: o.deck }, C); b.push(...(o.cab ? o.cab(q) : q)); } const K = o.house, foot = K.top[K.top.length - 1], belt = x => curve(o.deck, x), H0 = wx[0] - wr - .06, H1 = wx[1] + wr + .06, mid = (H0 + H1) / 2, len = H0 - H1;
  for (const s of [-1, 1]) {
    const y = (poly, c, q = .004, ...m) => b.push(onSide(body, c, q, poly, s, ...m)), line = (x0, y0, x1, y1, c = SEAM, w = .0052) => { const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l * w, ny = (x1 - x0) / l * w; y([[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]], c); }, end = (poly, c, q, ...m) => b.push(onEnd(body, c, q, poly, s, ...m)), F = x => [1, 0, 0, x], B = x => [-1, 0, 0, -x];
    for (const l of o.doors) for (let i = 1; i < l.length; i++) line(...l[i - 1], ...l[i]);
    const wins = K.side.map(q => q[0]).flat().map(q => q[0]), w0 = Math.min(...wins) - .02, w1 = Math.max(...wins) + .02; y([[w0, belt(w0) - .018], [w0, belt(w0) + .002], [w1, belt(w1) + .002], [w1, belt(w1) - .018]], o.trim || '#1b1c1f', .007);
    for (const x of o.handles) { const q = belt(x) - .115; if (o.flush) b.push(pod(x, q, s * (hw + .012), .098, .013, .006, SEAM, .5), pod(x, q, s * (hw + .015), .092, .010, .006, CHR, .5)); else if (o.flap) b.push(pod(x, q, s * (hw + .016), .070, .032, .010, '#1c1d20', .4), pod(x + .008, q + .006, s * (hw + .024), .050, .014, .008, o.flap === 1 ? '#2b2d31' : CHR, .5)); else b.push(pod(x, q, s * (hw + .036), .080, .015, .015, C, .5), pod(x, q - .005, s * (hw + .022), .088, .027, .007, SEAM, .7)); }
    if (!o.clean) { const q = o.rubY || .545, c = o.black || o.rub ? '#25272b' : shade(C, .80); y([[H1, q - .022], [H1, q + .022], [H0, q + .022], [H0, q - .022]], c, .015); y([[H1, q + .019], [H1, q + .025], [H0, q + .025], [H0, q + .019]], shade(C, .5), .016); }
    b.push(pod(mid, .262 + up, s * (hw - .022), len / 2 + .02, .034, .045, o.black || o.clad ? '#26282b' : shade(C, .86), .4)); if (o.skirt) b.push(pod(mid, .225, s * (hw + .005), len / 2 - .01, .055, .045, D, .4));
    { const x = o.mirror, q = belt(x) + .085; b.push(...tag(s < 0 ? 'mirrorL' : 'mirrorR', pod(x, q, s * (hw + .115), .060, .062, .100, o.mirrorC || (o.black || o.flap === 2 ? '#1b1c1f' : C), .62, 0, 0, 0), pod(x - .054, q, s * (hw + .115), .010, .047, .082, '#567080', .62), rod([x + .01, q - .045, s * (hw - .06)], [x, q - .03, s * (hw + .05)], .020, D))); }
    // headlamps: dark bowl, clear lens, corner lamp
    const grow = (poly, m) => { const c = poly.reduce((a, p) => [a[0] + p[0] / poly.length, a[1] + p[1] / poly.length], [0, 0]); return poly.map(p => [p[0] + Math.sign(p[0] - c[0]) * m, p[1] + Math.sign(p[1] - c[1]) * m]); };
    if (!o.face) end(grow(o.head, .010), '#0e1013', .003, F(o.headX - .012)); if (!o.face) lamp.push(onEnd(body, '#fff', .009, o.head, s, F(o.cornerX))); if (!o.face) b.push(onEnd(body, '#e79a2c', .009, o.head, s, F(o.headX), B(o.cornerX - .006)));
    line(...[wx[0] - wr - .10, .72 + up, wx[0] - wr - .04, .72 + up], '#e79a2c', .014); // side repeater
    if (s > 0 && o.cap) { const disk = r => Array.from({ length: 14 }, (_, i) => [o.cap[0] + Math.cos(i / 14 * 6.2832) * r, o.cap[1] + Math.sin(i / 14 * 6.2832) * r]); y(disk(.082), SEAM, .003); y(disk(.074), C, .005); } // fuel flap
    if (o.roll) for (const x of wx) { const W = o.width || [[R, hw * .80], [R + .06, hw * .89], [R + .18, hw * .965], [R + .6, hw], [N - .9, hw], [N - .45, hw * .975], [N - .2, hw * .89], [N - .07, hw * .76], [N, hw * .56]], fl = o.flare ?? .022, AR = wr + .042, AY = wr + .01, c = o.black ? '#25272b' : C, P = i => { const a = .10 + i / 20 * (Math.PI - .20), k = Math.cos(a), u = 1 - Math.abs(k) / 1.5; return [x + k * AR, AY + Math.sin(a) * AR, s * (curve(W, x + k * AR) + fl * u * u * (3 - 2 * u) - .004)]; };
      for (let i = 0; i < 20; i++) b.push(rod(P(i), P(i + 1), o.roll, c, 6)); // rolled edge of the wheel arch
      b.push(...tag('shell', paint(at(new THREE.CylinderGeometry(AR - .004, AR - .004, .30, 16, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).scale(1, 1, -1), x, AY, s * (hw - .19)), '#101113'))); }
    if (o.arch) for (const x of wx) for (let i = 0; i < 12; i++) { const P = (k, r) => { const a = -.12 + (Math.PI + .24) * k / 12; return [x + Math.cos(a) * r, wr + .01 + Math.sin(a) * r]; }; y([P(i, wr + .04), P(i + 1.05, wr + .04), P(i + 1.05, wr + o.arch), P(i, wr + o.arch)], o.black || o.clad ? '#25272b' : shade(C, .93), .012); } // moulding round the wheels
    // bonnet gap, bumper gap
    b.push(skin(body, SEAM, .003, [[0, 0, s, hw * .795], [0, 0, -s, -hw * .807], [0, 1, 0, o.headTop], [1, 0, 0, foot[0] + .05], [-1, 0, 0, -(N - .20)]]));
    const by = o.bumperY || .56; for (const q of [F(wx[0] + wr + .03), B(wx[1] - wr - .03)]) b.push(skin(body, SEAM, .004, [[0, 0, s, 0], [0, 1, 0, by], [0, -1, 0, -by - .008], q])); if (o.black) for (const q of [F(wx[0] + wr + .05), B(wx[1] - wr - .05)]) b.push(skin(body, '#26282b', .012, [[0, 0, s, 0], [0, 1, 0, by - .055], [0, -1, 0, -by + .005], q]));
    // lower air intake and fog lamps
    if (o.fog) { end([[hw * .50, .325], [hw * .50, .425], [hw * .92, .435], [hw * .92, .345]], '#101114', .004, F(N - .4)); lamp.push(pod(N - .165, .385, s * hw * .70, .03, .036, .040, '#fff', .9)); }
    // tail lamps: red, with a clear band and an amber one
    const T = o.tailSide; if (T) { const L = (list, c, q, z, m, ...x) => list.push(skin(body, c, q, [...planes(T, 0, 1, m), [0, o.tailLean || 0, s, o.tailIn + z], ...x])), [r0, r1] = o.revY, [a0, a1] = o.ambY; L(b, '#22080a', .003, -.010, -.009); L(tail, '#fff', .008, 0, 0); L(back, '#fff', .011, .012, .010, [0, 1, 0, r0], [0, -1, 0, -r1]); L(b, '#e79a2c', .011, .012, .010, [0, 1, 0, a0], [0, -1, 0, -a1]); }
    const [gz, gy, gt] = o.gap; end([[gz - .004, gy], [gz + .005, gy], [gz + .005, gt], [gz - .004, gt]], SEAM, .004, B(R + .5)); end([[0, gy], [0, gy + .008], [gz, gy + .008], [gz, gy]], SEAM, .004, B(R + .5));
    if (!o.face) end([[0, .33], [0, .40], [hw * .75, .40], [hw * .75, .33]], '#1a1b1e', .005, B(R + .3)); // dark lower rear bumper
    b.push(rod([foot[0] - .02, foot[1] + .045, s * .36 - .20], [foot[0] - .22, foot[1] + .165, s * .36 + .18], .008, D, 5));
    if (o.rails) { const q = [[-1.72, 1.59], [-1.58, 1.665], [-.7, 1.715], [.02, 1.690], [.20, 1.60]]; for (let i = 0; i < 4; i++) b.push(rod([q[i][0], q[i][1], s * .60], [q[i + 1][0], q[i + 1][1], s * .60], .020, '#2a2c30', 8)); b.push(pod(-.72, 1.67, s * .60, .05, .05, .018, '#2a2c30')); }
    if (o.gt) { for (const x of wx) b.push(paint(at(new THREE.TorusGeometry(wr + .052, .028, 7, 24, Math.PI), x, wr + .01, s * (hw + .012)), C)); b.push(mouth(cyl(.055, .055, .22, CHR, R - .02, .27, s * .36, 0, 0, Math.PI / 2, 18)), cyl(.042, .042, .225, '#0b0b0c', R - .023, .27, s * .36, 0, 0, Math.PI / 2, 18), prism([[-1.86, .97], [-1.78, .97], [-1.83, 1.20], [-1.93, 1.20]], .022, D, 0).translate(0, 0, s * .58)); b.push(pod(-1.88, 1.205, s * .765, .14, .045, .010, C, .4)); }
  }
  if (o.face) o.face({ b, lamp, tail, back, body, C, N, R, hw, deck: o.deck }); const e = o.lampY, F = x => [1, 0, 0, x], B = x => [-1, 0, 0, -x], cen = (z0, y0, z1, y1, c, q, x) => b.push(onEnd(body, c, q, [[-z0, y0], [-z1, y1], [z1, y1], [z0, y0]], 1, x));
  if (o.grille === 'opel') { cen(.29, e + .035, .325, e + .135, CHR, .006, F(N - .5)); cen(.275, e + .045, .310, e + .125, '#0d0e10', .009, F(N - .5)); const gx = N - .035; b.push(pod(gx - .015, e + .085, 0, .016, .011, .30, CHR, .45), paint(at(new THREE.TorusGeometry(.046, .009, 7, 24), gx + .012, e + .085, 0, 0, Math.PI / 2, 0), '#e6eaed'), box(.012, .012, .075, '#e6eaed', gx + .014, e + .085, 0, .35, 0, 0)); }
  if (o.grille === 'bmw') { for (const s of [-1, 1]) { b.push(onEnd(body, CHR, .010, [[.022, e + .012], [.030, e + .180], [.205, e + .180], [.232, e + .10], [.198, e + .006]], s, F(N - .4)), onEnd(body, '#0b0c0e', .014, [[.040, e + .028], [.047, e + .165], [.190, e + .165], [.213, e + .096], [.184, e + .022]], s, F(N - .4))); for (let i = 0; i < 6; i++) b.push(onEnd(body, '#8f9499', .018, [[.060 + i * .023, e + .032], [.066 + i * .023, e + .032], [.066 + i * .023, e + .145], [.060 + i * .023, e + .145]], s, F(N - .4))); }
    for (const [x, q, t] of [[N - .17, curve(o.deck, N - .17) + .052, -.45], [R - .004, .885, Math.PI / 2]]) b.push(cyl(.042, .042, .012, '#e6eaed', x, q, 0, 0, 0, t, 18), cyl(.036, .036, .015, '#17181b', x, q, 0, 0, 0, t, 18), cyl(.026, .026, .018, '#2f6fc4', x, q, 0, 0, 0, t, 18)); }
  if (o.grille === 'mazda') { for (const [q, x] of [[.505, F(N - .5)], [.555, B(R + .5)]]) for (const s of [-1, 1]) b.push(onEnd(body, '#25272b', .010, [[.30, q - .020], [.30, q + .020], [1, q + .020], [1, q - .020]], s, x)); b.push(...tag('boot', ...[0, .045, .09, .135, .18].map(q => box(.010, .032, .030, '#dfe4e8', R - .004, .915, -.66 + q)), ...[0, .04].map(q => box(.010, .032, .028, '#d2232a', R - .004, .915, .58 + q))));
    cen(.355, e + .012, .355, e + .125, '#111215', .005, F(N - .5)); for (const q of [.035, .068, .101]) cen(.35, e + q - .008, .35, e + q + .006, '#a7adb2', .010, F(N - .5)); b.push(box(.012, .026, .13, '#e6eaed', N + .006, e + .068, -.24));
    b.push(pod(N - .15, .240, 0, .15, .018, .66, '#0d0d0f', .4), pod(1.02, .985, 0, .19, .050, .23, C, .5, 0, 0, -.10), pod(1.19, .985, 0, .025, .030, .19, '#0c0d0f', .4), pod(-1.88, 1.215, 0, .13, .014, .77, C, .4, 0, 0, .10), box(.03, .07, .62, '#8f9599', N - .012, .37, 0));
  }
  if (o.grille === 'plain') { cen(.300, e + .005, .318, e + .150, CHR, .004, F(N - .5)); cen(.288, e + .015, .306, e + .140, '#0e0f12', .008, F(N - .5)); for (const q of [.038, .066, .094, .122]) cen(.286, e + q - .005, .300, e + q + .004, '#878d93', .012, F(N - .5)); b.push(cyl(.036, .036, .014, '#e2e6e9', N + .004, e + .080, 0, 0, 0, Math.PI / 2, 18), cyl(.027, .027, .018, '#2b2e33', N + .004, e + .080, 0, 0, 0, Math.PI / 2, 18), ...tag('boot', cyl(.034, .034, .014, '#e2e6e9', R - .006, o.badgeY, 0, 0, 0, Math.PI / 2, 18))); }
  if (o.grille === 'mazda' || o.tailBar) { for (const s of [-1, 1]) { b.push(skin(body, '#1a0709', .003, [[0, 0, s, 0], [0, 1, 0, .722], [0, -1, 0, -.888], B(R + .26)])); for (const [a, c] of [[.735, .800], [.812, .875]]) tail.push(skin(body, '#fff', .008, [[0, 0, s, .012], [0, 1, 0, a], [0, -1, 0, -c], ...(a > .8 ? [[0, 0, -s, -.585]] : []), B(R + .24)])); b.push(skin(body, '#e79a2c', .009, [[0, 0, s, .600], [0, 1, 0, .812], [0, -1, 0, -.875], B(R + .24)])); /* indicators: the outer end of the upper row */ back.push(skin(body, '#fff', .011, [[0, 0, s, .33], [0, 0, -s, -.47], [0, 1, 0, .745], [0, -1, 0, -.792], B(R + .2)])); } }
  if (!o.face) { cen(hw * .47, .325, hw * .50, o.black ? .45 : .425, '#101114', .005, F(N - .4)); for (const q of [.352, .378, .404]) cen(hw * .45, q, hw * .45, q + .007, '#3a3c41', .009, F(N - .4));
  b.push(...plateNo(N + .012, .492, 0), ...tag(o.plateY > .6 ? 'boot' : 'shell', ...plateNo(R - .014, o.plateY, 0, -1))); if (o.plateY > .6) b.push(...tag('boot', pod(R - .012, o.plateY + .085, 0, .018, .016, .27, o.black ? '#26282b' : C, .5)));
  } if (o.grille === 'opel') b.push(...tag('boot', paint(at(new THREE.TorusGeometry(.038, .008, 6, 22), R - .008, o.badgeY, 0, 0, Math.PI / 2, 0), '#e6eaed'), box(.010, .010, .062, '#e6eaed', R - .010, o.badgeY, 0, -.35, 0, 0)));
  if (o.lip) b.push(...tag('boot', pod(o.lip[0], o.lip[1], 0, .050, .018, o.lip[2], C, .35, 0, 0, .12)));
  if (o.wiper) b.push(...tag('boot', rod(o.wiper[0], o.wiper[1], .009, D, 5))); if (o.aerial != null) b.push(rod([o.aerial, K.H - .01, 0], [o.aerial - .15, K.H + .13, 0], .007, D, 5));
  if (o.fin != null) b.push(prism([[-.075, 0], [.085, 0], [-.045, .052], [-.075, .046]], .022, '#1a1b1e', 0).translate(o.fin[0], o.fin[1] + .002, 0));
  if (!o.ev && !o.cut && !o.gt && !o.open && !(o.face && up < 0)) b.push(mouth(cyl(.030, .030, .16, '#8b8d92', R + .05, .30 + up, .42, 0, 0, Math.PI / 2, 14)), cyl(.024, .024, .162, '#0c0c0e', R + .049, .30 + up, .42, 0, 0, Math.PI / 2, 14)); b.push(box(.18, .06, hw * 1.2, D, R + .16, .30 + up, 0));
  if (G && !o.open) gear(b, lamp, o.rack[0], o.rack[1], K.H + .030, o.rack[2]);
  return { open: o.open, lens: o.lens, b, lamp, tail, back, wide: o.wide, scale: o.scale, wheels: wx.map(x => [x, wr + .005, hw - .09, wr, .21]), rim: o.rim || (o.gt ? '#e8e9ea' : '#c3c7cb'), style: 'road', spokes: o.spokes, cut: o.cut, brake: o.brake, rims: o.rims };
}
// the faces of the five cars after photos: lamps, grille, intakes, tail lamps and plates, all cut from the body's own skin
const mirrored = q => [...q, ...q.slice().reverse().map(([z, y]) => [-z, y])], soften = (poly, r = .25) => poly.flatMap((p, i) => { const n = poly.length, a = poly[(i + n - 1) % n], c = poly[(i + 1) % n], q = (o, t) => [p[0] + (o[0] - p[0]) * t, p[1] + (o[1] - p[1]) * t], A = q(a, r), B = q(c, r); return [A, [(A[0] + B[0]) / 4 + p[0] / 2, (A[1] + B[1]) / 4 + p[1] / 2], B]; });
const blitz = (x, y, r, c = '#e6eaed') => [paint(at(new THREE.TorusGeometry(r, r * .17, 7, 26), x, y, 0, 0, Math.PI / 2, 0), c), prism([[-r * 1.32, -r * .06], [r * .10, r * .30], [r * .02, r * .02], [r * 1.32, r * .06], [-r * .10, -r * .30], [-r * .02, -r * .02]], .012, c, 0).rotateY(Math.PI / 2).translate(x, y, 0)];
const kit = ({ b, lamp, tail, back, body, C, N, R }) => {
  const F = x => [1, 0, 0, x], B = x => [-1, 0, 0, -x], SEAM = shade(C, .42), big = (p, m) => { const c = p.reduce((a, q) => [a[0] + q[0] / p.length, a[1] + q[1] / p.length], [0, 0]); return p.map(q => { const d = [q[0] - c[0], q[1] - c[1]], l = Math.hypot(...d) || 1; return [q[0] + d[0] / l * m, q[1] + d[1] / l * m]; }); };
  const end = (s, poly, c, q, ...x) => b.push(onEnd(body, c, q, poly, s, ...x)), mid = (poly, c, q, x) => b.push(onEnd(body, c, q, mirrored(poly), 1, x));
  return { F, B, SEAM, end, mid,
    lampAt(s, poly, x, amber, lean = 0, y0 = 0) { const E = q => [1, -lean, 0, q - lean * y0]; end(s, big(poly, .011), '#0e1013', .003, E(x - .014)); lamp.push(onEnd(body, '#fff', .010, poly, s, E(x))); if (amber) end(s, amber, '#e79a2c', .013, F(x + .01)); },
    // tail lamp: side = outline seen from the side, lean and at = its slanted inner edge, bands = [y0, y1, 'w' white or 'a' amber]
    tailAt(s, side, lean, at0, bands) { const T = (list, c, q, z, m, ...x) => list.push(skin(body, c, q, [...planes(side, 0, 1, m), [0, -lean, s, at0 + z], ...x])); T(b, '#22080a', .003, -.010, -.010); T(tail, '#fff', .009, 0, 0); for (const [y0, y1, k] of bands) T(k === 'w' ? back : b, k === 'w' ? '#fff' : '#e79a2c', .013, .012, .010, [0, 1, 0, y0], [0, -1, 0, -y1]); },
    text(x, y, z0, n, w = .030) { b.push(...tag('boot', ...Array.from({ length: n }, (_, i) => box(.008, .026, w * .72, '#dfe4e8', x, y, z0 + i * w)))); },
    crease(s, z, k, y, x) { b.push(skin(body, shade(C, .80), .0025, [[k, 0, s, z + k * N], [-k, 0, -s, -z - .009 - k * N], [0, 1, 0, y], [1, 0, 0, x], [-1, 0, 0, -N + .16]])); } }; };
const astraFace = q => { const { b, C, N, R } = q, k = kit(q), { F, B, SEAM } = k;
  for (const s of [-1, 1]) {
    k.lampAt(s, soften([[.385, .622], [.425, .722], [.62, .772], [1, .815], [1, .690], [.74, .618]], .2), 1.665, soften([[.80, .722], [.80, .782], [1, .804], [1, .742]], .25)); k.crease(s, .30, .155, .74, 1.12);
    k.end(s, [[.33, .588], [.33, .594], [1, .612], [1, .606]], SEAM, .004, F(1.60)); k.end(s, [[0, .455], [0, .460], [1, .472], [1, .466]], shade(C, .62), .003, F(1.62)); // two lines round the bumper
    k.tailAt(s, soften([[-2.4, .595], [-2.4, .965], [-1.965, .965], [-1.885, .90], [-1.80, .66], [-1.825, .595]], .12), .23, .455, [[.700, .762, 'w'], [.768, .832, 'a']]);
    k.end(s, [[.578, .605], [.586, .605], [.668, .95], [.660, .95]], SEAM, .004, B(R + .5)); k.end(s, [[0, .598], [0, .606], [.58, .606], [.58, .598]], SEAM, .004, B(R + .5));
  }
  k.mid(soften([[.232, .640], [.292, .742]], .16), '#0b0c0e', .006, F(N - .5)); k.mid([[.232, .632], [.236, .640]], CHR, .007, F(N - .5)); for (const y of [.665, .690, .715]) k.mid([[.222 + (y - .64) * .59, y - .005], [.222 + (y - .64) * .59, y + .004]], '#3c3f44', .013, F(N - .5)); b.push(...blitz(N + .002, .692, .046));
  k.mid(soften([[.52, .335], [.57, .418]], .2), '#0e0f11', .004, F(N - .5)); k.mid([[.54, .362], [.55, .380]], C, .012, F(N - .5)); for (const y of [.342, .396]) k.mid([[.52, y - .003], [.52, y + .003]], '#3a3c41', .009, F(N - .5)); k.mid([[.9, .20], [.9, .268]], '#1a1b1e', .005, F(1.62)); // black lip under the bumper
  k.mid([[.62, .20], [.62, .318]], '#1a1b1e', .005, B(R + .3)); b.push(...plateNo(N + .012, .500, 0), ...tag('boot', ...plateNo(R - .010, .725, 0, -1), pod(R - .006, .815, 0, .020, .022, .29, C, .5), ...blitz(R - .002, .884, .034))); k.text(R - .002, .862, -.52, 5); };
const zafiraFace = q => { const { b, C, N, R } = q, k = kit(q), { F, B, SEAM } = k;
  for (const s of [-1, 1]) {
    const H = soften([[.375, .672], [.43, .775], [.60, .842], [1, .905], [1, .755], [.70, .660]], .2); k.lampAt(s, H, 1.745, soften([[.795, .765], [.795, .845], [1, .885], [1, .790]], .2)); k.crease(s, .34, .15, .80, 1.30);
    k.end(s, [[0, .535], [0, .600], [1, .612], [1, .545]], '#25272b', .014, F(1.76)); k.end(s, [[0, .5975], [0, .603], [1, .615], [1, .6095]], '#0f1012', .015, F(1.76)); // black strip right round the bumper
    k.tailAt(s, soften([[-2.5, .640], [-2.5, .972], [-2.10, .972], [-2.02, .93], [-1.965, .82], [-1.955, .640]], .14), -.10, .725, [[.815, .885, 'w'], [.752, .808, 'a']]);
    k.end(s, [[.700, .60], [.708, .60], [.63, 1.0], [.622, 1.0]].map(([z, y]) => [z + .02, y]), SEAM, .004, B(R + .5)); k.end(s, [[0, .56], [0, .612], [1, .612], [1, .56]], '#25272b', .014, B(R + .24)); k.end(s, [[0, .470], [0, .515], [.62, .515], [.66, .470]], '#25272b', .022, B(R + .24)); }
  k.mid(soften([[.265, .640], [.325, .778]], .18), CHR, .008, F(N - .5)); k.mid(soften([[.250, .654], [.306, .764]], .18), '#0b0c0e', .012, F(N - .5)); k.mid([[.292, .700], [.300, .724]], CHR, .019, F(N - .5)); for (const y of [.676, .746]) k.mid([[.266, y - .005], [.274, y + .005]], '#3a3c41', .017, F(N - .5)); b.push(...blitz(N + .012, .712, .058));
  k.mid(soften([[.60, .325], [.64, .440]], .2), '#0e0f11', .005, F(N - .5)); for (const y of [.350, .378, .406]) k.mid([[.60, y - .004], [.61, y + .004]], '#43464b', .010, F(N - .5)); k.mid([[.66, .20], [.66, .318]], '#1a1b1e', .005, B(R + .3));
  b.push(...plateNo(N + .016, .487, 0), ...tag('boot', ...plateNo(R - .012, .775, 0, -1), pod(R - .010, .872, 0, .024, .030, .37, '#26282b', .4), ...blitz(R + .006, .965, .042))); k.text(R - .004, .668, .36, 6, .026); };
const bmwFace = q => { const { b, C, N, R, lamp } = q, k = kit(q), { F, B, SEAM } = k;
  for (const s of [-1, 1]) {
    const H = [[.310, .640], [.325, .742], [.60, .782], [1, .815], [1, .690], [.80, .628], [.66, .640], [.575, .622], [.45, .626]]; k.lampAt(s, H, 1.865); k.end(s, soften([[.80, .705], [.80, .768], [1, .790], [1, .725]], .25), '#e79a2c', .014, F(1.90)); k.end(s, [[.728, .634], [.716, .790], [.723, .790], [.735, .634]], '#0e1013', .013, F(1.86)); // corner glass with the indicator
    k.crease(s, .27, .13, .78, 1.05); k.end(s, [[0, .588], [0, .594], [1, .612], [1, .606]], SEAM, .004, F(1.84)); k.end(s, [[0, .455], [0, .495], [1, .515], [1, .475]], shade(C, .84), .010, F(1.80));
    // kidneys: chrome rings with fine upright bars
    const K = soften([[.020, .618], [.028, .762], [.085, .776], [.196, .768], [.226, .700], [.196, .612]], .24); k.end(s, K, CHR, .013, F(N - .4)); k.end(s, K.map(([z, y]) => [.122 + (z - .122) * .84, .692 + (y - .692) * .84]), '#08090a', .017, F(N - .4)); for (let i = 0; i < 7; i++) { const z = .052 + i * .0225; k.end(s, [[z, .632], [z, .752], [z + .006, .752], [z + .006, .632]], '#9aa0a5', .021, F(N - .4)); }
    k.end(s, soften([[.44, .330], [.45, .428], [.60, .432], [.66, .350]], .25), '#0e0f11', .005, F(N - .4)); lamp.push(pod(N - .080, .380, s * .52, .03, .038, .042, '#fff', 1));
    k.tailAt(s, soften([[-2.6, .705], [-2.6, .925], [-2.02, .925], [-1.945, .895], [-1.925, .80], [-1.985, .705]], .14), 0, .475, [[.852, .905, 'a']]); q.back.push(onEnd(q.body, '#fff', .013, soften([[.49, .79], [.49, .838], [.645, .838], [.645, .79]], .2), s, B(R + .3)));
    k.end(s, [[.655, .60], [.655, .98], [.662, .98], [.662, .60]], SEAM, .014, B(R + .5)); k.end(s, [[0, .640], [0, .648], [.66, .648], [.66, .640]], SEAM, .004, B(R + .5)); k.end(s, [[.0, .470], [0, .510], [1, .510], [1, .470]], shade(C, .84), .010, B(R + .26)); }
  k.mid([[.44, .330], [.45, .428]], '#0e0f11', .005, F(N - .4)); for (const y of [.354, .380, .406]) k.mid([[.43, y - .003], [.43, y + .004]], '#3a3c41', .010, F(N - .4));
  for (const [x, y, t] of [[N - .17, curve(q.deck, N - .17) + .052, -.45], [R - .004, .885, Math.PI / 2]]) b.push(...tag(x < 0 ? 'boot' : 'hood', cyl(.042, .042, .012, '#e6eaed', x, y, 0, 0, 0, t, 18), cyl(.036, .036, .015, '#17181b', x, y, 0, 0, 0, t, 18), cyl(.026, .026, .018, '#2f6fc4', x, y, 0, 0, 0, t, 18)));
  k.mid([[.62, .20], [.62, .312]], '#1a1b1e', .005, B(R + .3)); b.push(...plateNo(N + .012, .492, 0), ...tag('boot', ...plateNo(R - .014, .748, 0, -1), pod(R - .010, .836, 0, .020, .015, .26, C, .5))); k.text(R + .002, .930, .42, 4, .034); };
const astra = L => saloon({ C: L.c, g: L.g, face: astraFace, lens: 'clear', roll: .017, flare: .034, rub: 1, cap: [-1.60, .79], lip: [-1.985, .925, .60], spokes: [6, .66], scale: 1.1, nose: 2.05, tail: -2.03, hw: .84, wx: [1.31, -1.28], wr: .315, lampY: .60, flap: 1, fog: 1,
  deck: [[-2.03, .60], [-2.015, .82], [-1.96, .915], [-1.88, .945], [-1.6, .955], [.95, .95], [1.1, .925], [1.5, .865], [1.8, .79], [1.97, .705], [2.05, .60]],
  house: { top: [[-1.955, .935], [-1.89, 1.02], [-1.52, 1.31], [-1.28, 1.392], [-.60, 1.43], [-.05, 1.425], [.22, 1.385], [1.12, .925]], wide: [[-1.955, .64], [-1.6, .745], [-1, .785], [.6, .785], [1.12, .71]], lid: [[-1.955, .55], [-1.2, .58], [.2, .60], [1.12, .58]], H: 1.42, r: .07, bow: .05, front: [[.655, .955], [.50, 1.365]], back: [[.60, 1.015], [.475, 1.345]], gate: [-1.34, .62, .945],
    side: [[[[.85, .985], [.19, 1.345], [-.09, 1.365], [-.065, .985]], 1], [[[-.165, .985], [-.185, 1.365], [-.72, 1.36], [-.85, .985]], 2], [[[-.875, .985], [-.745, 1.36], [-.90, 1.352], [-1.13, 1.12], [-1.15, .985]], 2]] },
  head: [[.40, .622], [.425, .715], [.60, .775], [1, .875], [1, .725], [.70, .620]], headX: 1.60, cornerX: 1.665, headTop: .775, tailSide: null, bumperY: .60,
  doors: [[[.92, .90], [.86, .75], [.86, .30], [-.92, .30]], [[-.12, .94], [-.12, .30]], [[-1.14, .95], [-1.12, .80], [-.93, .50], [-.90, .30]]], handles: [.02, -.98], mirror: .80, gap: [2, .60, .601], plateY: .5, wiper: [[-1.87, 1.03, 0], [-1.83, 1.06, -.32]], aerial: -.85, rack: [-1.22, .20, .56], ...L.o });
const zafira = L => saloon({ C: L.c, g: L.g, face: zafiraFace, lens: 'clear', roll: .020, flare: .034, cap: [-1.62, .86], spokes: [9, .52], scale: 1.1, nose: 2.15, tail: -2.17, hw: .865, wx: [1.40, -1.30], wr: .32, lampY: .655, flap: 1, black: 1, rubY: .575, bumperY: .60, rails: 1,
  deck: [[-2.17, .62], [-2.165, .88], [-2.14, .985], [-2.05, 1.015], [-1.7, 1.02], [1.08, 1.0], [1.28, .965], [1.7, .875], [1.96, .785], [2.09, .70], [2.15, .60]],
  house: { top: [[-2.145, .99], [-2.10, 1.15], [-1.97, 1.51], [-1.85, 1.605], [-1.4, 1.65], [-.6, 1.675], [0, 1.66], [.30, 1.60], [1.32, .965]], wide: [[-2.145, .71], [-1.95, .785], [-1.5, .815], [.6, .815], [1.32, .73]], lid: [[-2.145, .625], [-1.8, .655], [0, .665], [1.32, .64]], H: 1.665, r: .075, bow: .05, front: [[.68, 1.0], [.545, 1.575]], back: [[.61, 1.09], [.535, 1.535]], gate: [-1.96, .665, .99],
    side: [[[[1.10, 1.035], [.805, 1.235], [.805, 1.035]]], [[[.765, 1.035], [.765, 1.265], [.34, 1.545], [-.02, 1.595], [-.02, 1.035]], 1], [[[-.11, 1.035], [-.11, 1.60], [-.72, 1.605], [-.76, 1.035]], 2], [[[-.785, 1.035], [-.745, 1.605], [-.95, 1.60], [-1.02, 1.035]], 2], [[[-1.11, 1.05], [-1.065, 1.585], [-1.64, 1.57], [-1.80, 1.47], [-1.84, 1.12], [-1.78, 1.05]]]] },
  head: [[.42, .665], [.45, .79], [.62, .855], [1, .950], [1, .765], [.66, .655]], headX: 1.68, cornerX: 1.755, headTop: .85, tailSide: null,
  doors: [[[1.02, .96], [.94, .80], [.94, .30], [-.94, .30]], [[-.08, 1.0], [-.08, .30]], [[-1.06, 1.02], [-1.06, .72], [-.95, .52], [-.94, .30]]], handles: [.06, -.90], mirror: .84, gap: [2, .62, .621], plateY: .5, wiper: [[-2.17, 1.09, 0], [-2.14, 1.13, -.36]], aerial: -1.2, rack: [-1.70, .18, .56], ...L.o });
const bmw = L => saloon({ C: L.c, g: L.g, face: bmwFace, lens: 'clear', roll: .013, rub: 1, cap: [-1.62, .83], spokes: [10, .62], scale: 1.08, nose: 2.24, tail: -2.22, hw: .855, wx: [1.45, -1.27], wr: .325, lampY: .60, bumperY: .605, trim: CHR,
  deck: [[-2.22, .66], [-2.21, .88], [-2.17, .97], [-2.08, 1.0], [-1.6, 1.0], [-1.3, .985], [.85, .96], [1.02, .94], [1.6, .875], [1.98, .80], [2.16, .725], [2.24, .62]],
  house: { top: [[-1.76, .98], [-1.64, 1.025], [-1.14, 1.28], [-.90, 1.36], [-.42, 1.412], [0, 1.408], [.20, 1.37], [1.04, .935]], wide: [[-1.76, .62], [-1.3, .74], [-.8, .775], [.5, .775], [1.04, .69]], lid: [[-1.76, .52], [-.9, .56], [0, .575], [1.04, .55]], H: 1.41, r: .065, bow: .05, front: [[.635, .97], [.475, 1.35]], back: [[.585, 1.045], [.455, 1.33]],
    side: [[[[.79, 1.0], [.17, 1.332], [-.195, 1.348], [-.17, 1.0]], 1], [[[-.275, 1.0], [-.295, 1.348], [-.78, 1.325], [-.97, 1.20], [-1.02, 1.12], [-.93, 1.0]], 2]], dark: [[[-.165, .985], [-.19, 1.355], [-.30, 1.355], [-.28, .985]]] },
  head: [[.345, .632], [.345, .735], [1, .825], [1, .665], [.66, .618]], headX: 1.80, cornerX: 1.90, headTop: .775, tailSide: null,
  doors: [[[.84, .93], [.80, .75], [.80, .30], [-.90, .30]], [[-.22, .98], [-.22, .30]], [[-1.04, .99], [-1.02, .78], [-.90, .50], [-.90, .30]]], handles: [-.08, -.88], mirror: .74, gap: [2, .64, .641], plateY: .5, aerial: -.95, rack: [-.92, .14, .54], ...L.o });
const mazda = L => saloon({ C: L.c, g: L.g, grille: 'mazda', wide: 1, roll: .013, cap: [-1.60, .80], gt: 1, skirt: 1, spokes: [6, .76, 1], scale: 1.09, nose: 2.24, tail: -2.2, hw: .86, wx: [1.36, -1.22], wr: .335, lampY: .61, flap: 2,
  deck: [[-2.2, .62], [-2.19, .90], [-2.14, .965], [-1.6, .985], [-1.2, .965], [.85, .945], [1.02, .925], [1.7, .85], [2.08, .775], [2.2, .72], [2.24, .60]],
  house: { top: [[-1.84, .97], [-1.70, 1.0], [-1.12, 1.23], [-.86, 1.298], [-.42, 1.335], [-.08, 1.33], [.12, 1.295], [1.06, .92]], wide: [[-1.84, .62], [-1.3, .74], [-.8, .775], [.5, .775], [1.06, .69]], lid: [[-1.84, .53], [-.8, .555], [0, .565], [1.06, .55]], H: 1.335, r: .06, bow: .05, front: [[.64, .95], [.465, 1.28]], back: [[.60, 1.02], [.455, 1.265]],
    side: [[[[.78, .98], [.09, 1.262], [-.46, 1.285], [-.445, .98]], 1], [[[-.545, .98], [-.56, 1.283], [-.80, 1.25], [-1.36, 1.03], [-1.36, .98]]]], dark: [[[-.44, .965], [-.455, 1.292], [-.565, 1.29], [-.55, .965]]] },
  head: [[.37, .622], [.37, .735], [1, .775], [1, .64]], headX: 1.80, cornerX: 1.90, headTop: .75, tailSide: null, doors: [[[.84, .93], [.80, .75], [.80, .30], [-.60, .30]], [[-.52, .96], [-.52, .60], [-.60, .30]]], handles: [-.36], mirror: .70, gap: [.70, .66, .97], plateY: .56, badgeY: .9, aerial: -.9, rack: [-.84, .06, .52], ...L.o });
// SEAT Leon SC Cupra 300 of 2017: three doors, after photos of the real one
// the S of the badge, two hooks with a slanted gap; way: 1 on the nose, -1 on the tail
const HOOK = [[0, .42], [0, .90], [.10, 1], [1, 1], [1, .79], [.27, .79], [.27, .61], [.64, .61], [.42, .42]], seatS = (x, y, r, way, c = '#d5121e') => { const S = (k, col, th) => [HOOK, HOOK.map(([a, b]) => [1 - a, 1 - b])].map(p => prism(p.map(([a, b]) => [(a - .5) * r * 1.9 * k, (b - .5) * r * 2 * k]), th, col, 0).rotateY(way * Math.PI / 2).translate(x, y, 0)); return [...S(1.17, '#e3e7ea', .010), ...S(1, c, .017)]; };
// a honeycomb that lies on the body's own skin: every rib is a flat strip, its corners pushed onto the surface
function comb(body, way, inside, [z0, z1, y0, y1], r, t, c, off = .011) {
  const p = body.attributes.position.array, T = [], P = []; for (let i = 0; i < p.length; i += 9) if (p[i] * way > 1.5) T.push(i);
  const at = (z, y) => { let best = 0; for (const i of T) { const [ay, az, by, bz, cy, cz] = [p[i + 1], p[i + 2], p[i + 4], p[i + 5], p[i + 7], p[i + 8]], d = (by - cy) * (az - cz) + (cz - bz) * (ay - cy); if (Math.abs(d) < 1e-9) continue; const u = ((by - cy) * (z - cz) + (cz - bz) * (y - cy)) / d, v = ((cy - ay) * (z - cz) + (az - cz) * (y - cy)) / d; if (u >= -.001 && v >= -.001 && u + v <= 1.001) best = Math.max(best, (u * p[i] + v * p[i + 3] + (1 - u - v) * p[i + 6]) * way); } return best; };
  const W = r * 3, H = r * Math.sqrt(3) * .72, hex = (cz, cy) => Array.from({ length: 6 }, (_, i) => { const a = i * Math.PI / 3; return [cz + Math.cos(a) * r, cy + Math.sin(a) * r * .72]; });
  for (let i = 0; z0 + i * W / 2 <= z1 + r; i++) for (let j = 0; y0 + j * H <= y1 + H; j++) { const h = hex(z0 + i * W / 2, y0 + j * H + (i % 2) * H / 2); for (let e = 0; e < 3; e++) { const [a, b] = [h[e], h[e + 1]]; if (!inside(...a) || !inside(...b)) continue; const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l * t, (b[0] - a[0]) / l * t], xa = at(...a), xb = at(...b); if (!xa || !xb) continue; const q = [[a, -1, xa], [b, -1, xb], [b, 1, xb], [a, 1, xa]].map(([v, s, x]) => [way * (x + off), v[1] + n[1] * s, v[0] + n[0] * s]); for (const k of way > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) P.push(...q[k]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 ? 0 : way), 3)); return paint(g, c);
}
const leonFace = (q, own) => { const { b, C, N, R, body, lamp, tail, back } = q, k = kit(q), { F, B, SEAM } = k, G = '#0b0c0e', E = '#24262a', LED = '#f4fbff';
  // grille: a wide six-sided opening in a thin bright frame, honeycomb inside
  const grille = [[.265, .618], [.335, .668], [.345, .728], [.330, .742]], lo = (z, y) => Math.abs(z) < .245 + Math.min(1, (y - .622) / .046) * .068 && y > .630 && y < .732;
  k.mid(grille, '#c3c8cc', .006, F(N - .5)); k.mid([[.258, .625], [.326, .671], [.336, .725], [.323, .735]], G, .009, F(N - .5)); b.push(comb(body, 1, lo, [-.34, .34, .626, .74], .0205, .0030, '#565b61', .013)); b.push(...seatS(N + .014, .682, .037, 1));
  for (const [z, c] of [[-.262, '#d5121e'], [-.232, '#e3e7ea']]) b.push(prism([[-.013, -.012], [.004, -.012], [.013, .012], [-.004, .012]], .008, c, 0).rotateY(Math.PI / 2).translate(N - .012, .684, z)); // the small flag at the right of the grille
  for (const s of [-1, 1]) {
    // headlamp: long at the outside, a point that runs in under the bonnet towards the grille; the daytime light draws a triangle in it
    k.lampAt(s, [[.375, .655], [.400, .690], [.62, .768], [1, .845], [1, .775], [.80, .672], [.56, .640]], 1.60, null, .55, .80); const L = (a, c, w, col = LED, o = .015) => { const l = Math.hypot(c[0] - a[0], c[1] - a[1]), n = [-(c[1] - a[1]) / l * w, (c[0] - a[0]) / l * w]; k.end(s, [[a[0] + n[0], a[1] + n[1]], [c[0] + n[0], c[1] + n[1]], [c[0] - n[0], c[1] - n[1]], [a[0] - n[0], a[1] - n[1]]], col, o, F(1.64)); };
    L([.545, .655], [.735, .672], .0045); L([.735, .672], [.800, .748], .0045); L([.545, .655], [.625, .700], .0040); L([.625, .700], [.795, .748], .0040); L([.43, .690], [.62, .758], .0030, '#aeb6bc'); L([.415, .668], [.54, .652], .0030, '#aeb6bc'); L([.815, .770], [.850, .790], .0070, '#e79a2c', .017);
    k.crease(s, .315, .125, .78, 1.12);
    for (const z of [.035, .100, .165]) k.end(s, [[z, .588], [z, .597], [z + .050, .597], [z + .050, .588]], G, .006, F(N - .4)); // slots over the plate
    // side intake: slats, a slim fog lamp on top, and a black point that runs in towards the middle
    const I = [[.545, .300], [.575, .372], [.480, .420], [.500, .432], [.68, .455], [.835, .452], [.860, .430], [.905, .300]]; k.end(s, [[.560, .300], [.640, .430], [.860, .430], [.900, .300]], G, .006, F(N - .5)); k.end(s, [[.450, .428], [.62, .458], [.850, .456], [.865, .428], [.63, .404]], E, .010, F(N - .5));
    for (const y of [.318, .342, .366, .390]) k.end(s, [[.572 + (y - .30) * .55, y - .0045], [.572 + (y - .30) * .55, y + .0045], [.888 - (y - .30) * .25, y + .0045], [.888 - (y - .30) * .25, y - .0045]], '#3b3e43', .013, F(N - .5));
    k.end(s, [[.645, .418], [.655, .446], [.840, .446], [.850, .420]], '#8b9298', .013, F(N - .5)); lamp.push(onEnd(body, '#fff', .016, [[.655, .422], [.663, .442], [.834, .442], [.842, .424]], s, F(N - .5)));
    // creases: one from the front wheel through the handle, one over the rear wheel, one low on the door
    for (const [l, d] of [[[[.86, .795], [.20, .815], [-.95, .860], [-1.75, .885]], .78], [[[.80, .405], [.10, .420], [-.88, .470]], .80]]) for (let i = 1; i < l.length; i++) { const [a, c] = [l[i], l[i - 1]]; b.push(onSide(body, shade(C, d), .0028, [[a[0], a[1] - .0045], [a[0], a[1] + .0045], [c[0], c[1] + .0045], [c[0], c[1] - .0045]], s)); }
    // tail lamps: a wide wedge, half on the wing and half on the tailgate, with a clear band
    const X = [-1, .85, 0, 1.80 + .85 * .88], W = [[.375, .850], [.420, .888], [.64, .930], [1, .965], [1, .800], [.66, .790], [.54, .800]], big = m => W.map(([z, y]) => [z + (z < .5 ? -m : 0), y + (y > .86 ? m : -m)]); b.push(onEnd(body, '#22080a', .003, big(.009), s, X)); tail.push(onEnd(body, '#fff', .009, W, s, X)); back.push(onEnd(body, '#fff', .013, [[.455, .843], [.470, .862], [.605, .868], [.590, .832]], s, B(R + .5))); b.push(onEnd(body, '#e79a2c', .013, [[.655, .822], [.655, .846], [.86, .862], [.86, .836]], s, B(R + .3)));
    k.end(s, [[.615, .60], [.622, .60], [.652, .95], [.645, .95]], SEAM, .015, B(R + .5)); k.end(s, [[0, .612], [0, .619], [.62, .619], [.62, .612]], SEAM, .004, B(R + .5));
    // rear bumper: black field round the plate, red reflectors, two wide oval pipes in a black diffuser
    k.end(s, [[.560, .352], [.560, .372], [.830, .392], [.835, .376]], '#a3121a', .012, B(R + .4));     b.push(mouth(cyl(.050, .050, .16, '#d9dde0', R + .035, .262, s * .545, 0, 0, Math.PI / 2, 22).translate(0, -.262, -s * .545).scale(1, .82, 1.45).translate(0, .262, s * .545)), cyl(.041, .041, .164, '#08090a', R + .034, .262, s * .545, 0, 0, Math.PI / 2, 22).translate(0, -.262, -s * .545).scale(1, .82, 1.45).translate(0, .262, s * .545));
  }
  // lower intake: honeycomb between two slanted ends, the box of the radar, a black lip
  k.mid([[.555, .285], [.400, .418]], G, .006, F(N - .5)); b.push(comb(body, 1, (z, y) => y > .291 && y < .412 && Math.abs(z) < .540 - (y - .285) * 1.166, [-.56, .56, .292, .42], .0225, .0032, '#4a4e54', .012)); b.push(pod(N - .012, .372, 0, .020, .028, .050, '#17181b', .35), pod(N - .175, .262, 0, .165, .020, .60, '#141518', .45)); k.mid([[.95, .19], [.95, .252]], '#141518', .012, F(1.70));
  k.mid([[.560, .400], [.470, .565]], E, .010, B(R + .4)); b.push(pod(R + .135, .288, 0, .130, .058, .660, '#141518', .3), ...[-.30, -.15, 0, .15, .30].map(z => box(.10, .062, .010, '#34373c', R + .045, .262, z)), ...tag('boot', pod(-1.735, 1.300, 0, .135, .020, .555, C, .4, 0, 0, .15), box(.012, .014, .22, '#a3121a', -1.868, 1.280, 0)));
  const plate = (...a) => own ? plateOf(PLATES.leon, ...a, .036) : plateNo(...a); b.push(...plate(N + .022, .505, 0, 1), ...tag('shell', ...plate(R - .018, .488, 0, -1)), ...tag('boot', ...seatS(R - .004, .868, .044, -1)));
  // the name under the badge, letter by letter
  const Q = { C: [[.9, 1, .1, 1, .1, 0, .9, 0]], U: [[.1, 1, .1, 0, .9, 0, .9, 1]], P: [[.1, 0, .1, 1, .9, 1, .9, .45, .1, .45]], R: [[.1, 0, .1, 1, .9, 1, .9, .45, .1, .45], [.5, .45, .9, 0]], A: [[.05, 0, .5, 1, .95, 0], [.25, .35, .75, .35]] }; [...'CUPRA'].forEach((c, i) => { for (const p of Q[c]) for (let j = 0; j < p.length - 2; j += 2) { const P = (u, v) => [R - .006, .765 + v * .026, -.130 + (i * 1.75 + u) * .032]; b.push(...tag('boot', rod(P(p[j], p[j + 1]), P(p[j + 2], p[j + 3]), .0042, '#7f868c', 4))); } });
};
const leon = L => saloon({ C: L.c, g: L.g, face: q => leonFace(q, L.p), lens: 'clear', roll: .012, flare: .030, clean: 1, cap: [-1.62, .845], spokes: [5, .74, 1], rim: '#1b1c20', cut: '#d3d7da', brake: '#c4141c', rims: 1, scale: 1.1, nose: 2.13, tail: -2.12, hw: .872, wx: [1.265, -1.331], wr: .325, lampY: .60, flap: 0, mirrorC: '#101114', bumperY: .60,
  deck: [[-2.12, .60], [-2.11, .86], [-2.07, .965], [-1.97, 1.005], [-1.6, 1.022], [-.6, .998], [.92, .955], [1.10, .935], [1.50, .880], [1.84, .800], [2.05, .715], [2.13, .58]],
  house: { top: [[-2.035, .985], [-1.975, 1.055], [-1.76, 1.245], [-1.62, 1.315], [-1.10, 1.385], [-.48, 1.420], [-.06, 1.415], [.22, 1.372], [1.08, .940]], wide: [[-2.035, .690], [-1.6, .775], [-1, .805], [.55, .805], [1.08, .725]], lid: [[-2.035, .555], [-1.2, .580], [.2, .600], [1.08, .580]], H: 1.418, r: .062, bow: .05, front: [[.665, .965], [.505, 1.352]], back: [[.600, 1.035], [.475, 1.262]], gate: [-1.60, .665, .965],
    side: [[[[.82, .990], [.20, 1.338], [-.36, 1.366], [-.315, 1.000]], 1], [[[-.430, 1.004], [-.475, 1.362], [-.98, 1.326], [-1.30, 1.225], [-1.455, 1.110], [-1.40, 1.055], [-1.05, 1.018]]]], dark: [[[-.312, .990], [-.358, 1.374], [-.480, 1.370], [-.428, .994]]] },
  head: [[.4, .62], [.4, .72], [1, .775], [1, .64]], headX: 1.60, cornerX: 1.7, headTop: .775, tailSide: null, doors: [[[.93, .93], [.86, .78], [.86, .30], [-.50, .30]], [[-.42, .99], [-.50, .72], [-.50, .30]]], handles: [-.32], mirror: .74, gap: [2, .60, .601], plateY: .5, wiper: [[-2.045, 1.035, 0], [-1.985, 1.080, -.34]], aerial: null, fin: [-1.36, 1.368], rack: [-1.25, .16, .56], ...L.o });
const MINE = 'SU-BALI83'; // the plate of the ML 550
function ml550(L) {
  let inlet; // W164: measured against photos from all sides. The bumpers are part of the skin, so they follow the body's own curve
  const C = L.c, D = '#17181b', T = '#b89a6a', O = '#e2661c', G = L.g, SEAM = shade(C, .42), SIL = '#a9adb0', BL = '#101114', b = [], lamp = [], tail = [], back = [], WR = G ? .47 : .435, AY = G ? .47 : .455, AR = G ? .535 : .495;
  const WD = [[-2.405, .50], [-2.385, .66], [-2.345, .775], [-2.318, .826], [-2.28, .868], [-2.22, .902], [-2.14, .927], [-1.8, .950], [-1.44, .950], [-.9, .934], [0, .932], [.8, .934], [1.47, .950], [1.8, .940], [2.0, .905], [2.14, .845], [2.25, .755], [2.32, .645], [2.365, .52], [2.392, .36]];
  const body = shell({ deck: [[-2.405, .69], [-2.40, .745], [-2.385, .785], [-2.355, .812], [-2.335, .826], [-2.332, 1.02], [-2.328, 1.18], [-2.312, 1.255], [-2.27, 1.298], [-2.19, 1.312], [-1.6, 1.315], [.9, 1.285], [1.06, 1.265], [1.6, 1.225], [1.95, 1.165], [2.13, 1.108], [2.20, 1.07], [2.25, .99], [2.285, .90], [2.305, .862], [2.345, .835], [2.375, .79], [2.388, .74], [2.392, .69]],
    width: WD,
    sill: [[-2.405, .60], [-2.385, .54], [-2.33, .50], [-2.2, .485], [-1.9, .485], [1.95, .485], [2.16, .465], [2.29, .462], [2.36, .480], [2.392, .54]], arches: [[1.47, AY, AR], [-1.44, AY, AR]], bulge: .030, belt: .52, flare: .052, crown: .05 }, C); b.push(body);
  const round = (poly, r = .3) => poly.flatMap((p, i) => { const n = poly.length, a = poly[(i + n - 1) % n], c = poly[(i + 1) % n], q = (o, t) => [p[0] + (o[0] - p[0]) * t, p[1] + (o[1] - p[1]) * t], A = q(a, r), B = q(c, r), M = [(A[0] + B[0]) / 4 + p[0] / 2, (A[1] + B[1]) / 4 + p[1] / 2]; return [A, M, B]; }); // soft corners for lamps and openings
  const F = x => [1, 0, 0, x], R = x => [-1, 0, 0, x], both = q => [...q, ...q.slice().reverse().map(([z, y]) => [-z, y])];
  b.push(...house({ top: [[-2.325, 1.28], [-2.27, 1.40], [-2.05, 1.775], [-1.96, 1.835], [-1.5, 1.865], [-.7, 1.885], [-.1, 1.875], [.18, 1.835], [.36, 1.755], [1.06, 1.275]], foot: [[-2.33, 1.25], [-2.27, 1.29], [-2.19, 1.31], [-1.6, 1.32], [.9, 1.29], [1.06, 1.27]], wide: [[-2.33, .715], [-2.2, .800], [-1.95, .852], [-1.4, .880], [.6, .885], [1.06, .82]], lid: [[-2.33, .66], [-1.9, .70], [0, .715], [1.06, .70]], H: 1.86, r: .085, bow: .045, seal: .018,
    front: [[.74, 1.30], [.60, 1.815]], back: [[.690, 1.36], [.610, 1.775]], gate: [-2.0, .80, 1.30], wrap: [1.325, 1.792, -1.98],
    side: [[[[.80, 1.345], [.10, 1.795], [-.055, 1.80], [-.025, 1.345]], 1], [[[-.11, 1.345], [-.135, 1.80], [-.70, 1.80], [-.745, 1.345]], 2], [[[-.775, 1.345], [-.73, 1.80], [-.90, 1.80], [-1.09, 1.345]], 2], [[[-1.62, 1.375], [-1.22, 1.80], [-1.90, 1.79], [-2.06, 1.60], [-2.17, 1.375]]]],
    trim: [CHR, [[.96, 1.316], [.96, 1.330], [-1.12, 1.330], [-1.12, 1.316]]],
    dark: [[[-.02, 1.33], [-.05, 1.81], [-.14, 1.81], [-.115, 1.33]]], late: [[[-1.69, 1.325], [-1.27, 1.792], [-2.5, 1.792], [-2.5, 1.325]]] }, C));
  b.push(...tag('boot', pod(-2.09, 1.845, 0, .13, .018, .645, C, .4, 0, 0, .10), box(.02, .022, .34, '#7a100c', -2.215, 1.825, 0))); // roof spoiler with the third brake light
  for (const s of [-1, 1]) {
    const y = (poly, c, o = .004, ...m) => b.push(onSide(body, c, o, poly, s, ...m)), end = (poly, c, o, ...m) => b.push(onEnd(body, c, o, poly, s, ...m)), line = (x0, y0, x1, y1, c = SEAM, w = .0055) => { const l = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / l * w, ny = (x1 - x0) / l * w; y([[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]], c); };
    // doors: the rear one is cut around the wheel arch
    line(.86, 1.28, .84, .56); line(-.12, 1.30, -.12, .56); line(.84, .56, -.62, .56); line(-1.12, 1.31, -1.10, 1.10); line(-1.10, 1.10, -.80, .82); line(-.80, .82, -.62, .56);
    for (const [x, q] of [[-.02, 1.150], [-1.0, 1.170]]) b.push(pod(x, q, s * .962, .105, .021, .020, C, .5), pod(x + .01, q - .004, s * .951, .118, .038, .008, SEAM, .7), pod(x + .085, q, s * .970, .018, .016, .014, SIL, .7));
    y([[.78, .735], [-.74, .735], [-.70, .775], [.78, .775]], shade(C, .86), .014); y([[.78, .772], [-.74, .772], [-.735, .780], [.78, .780]], CHR, .016); // rub strip
    b.push(pod(.02, .500, s * .935, .90, .045, .050, D, .4)); if (G) b.push(box(1.62, .05, .19, '#26272b', .02, .47, s * 1.02), box(1.5, .012, .10, '#4b4d52', .02, .50, s * 1.03));
    for (const x of [1.47, -1.44]) if (G) b.push(paint(at(new THREE.TorusGeometry(.565, .045, 7, 26, Math.PI), x, .47, s * .985), D)); else { const P = i => { const a = .16 + i / 22 * (Math.PI - .32), c = Math.cos(a), u = 1 - Math.abs(c) / 1.5; return [x + c * (AR + .002), AY + Math.sin(a) * (AR + .002), s * (curve(WD, x + c * AR) + .052 * u * u * (3 - 2 * u) - .004)]; }; for (let i = 0; i < 22; i++) b.push(rod(P(i), P(i + 1), .014, C, 6)); } // rolled edge of the wheel arch
    b.push(...tag(s < 0 ? 'mirrorL' : 'mirrorR', pod(.72, 1.425, s * 1.055, .080, .080, .125, C, .72), pod(.650, 1.425, s * 1.055, .012, .062, .100, '#567080', .7), pod(.755, 1.415, s * 1.080, .058, .011, .106, '#e9edf0', .7), rod([.76, 1.365, s * .87], [.74, 1.385, s * .97], .028, D)));
    // headlamp: straight along the bonnet, lower edge rising to the outside, the outer end sweeps back into the wing
    const H = round([[.385, .905], [.445, 1.058], [.70, 1.100], [1.1, 1.150], [1.1, 1.035], [.80, .925], [.62, .892]], .22), big = H.map(([z, v]) => [.72 + (z - .72) * 1.035, 1.0 + (v - 1.0) * 1.12]);
    end(big, BL, .003, F(1.955)); lamp.push(onEnd(body, '#fff', .010, H, s, F(1.985))); end(round([[.86, 1.035], [.86, 1.065], [1.1, 1.080], [1.1, 1.050]], .1), '#e79a2c', .014, F(2.01));
    // bumper: fog lamp recess, shut line, headlamp washer
    end(round([[.475, .665], [.50, .765], [.76, .775], [.80, .70], [.74, .655]], .24), BL, .004, F(2.0)); lamp.push(pod(2.322, .712, s * .62, .03, .036, .040, '#fff', 1)); end([[.40, .872], [.40, .879], [1.2, .899], [1.2, .891]], SEAM, .004, F(1.96));
    // lower half of both bumpers in dark plastic
    end([[0, .40], [0, .565], [1.2, .575], [1.2, .40]], '#1b1c1f', .005, F(2.03)); end([[0, .40], [0, .615], [1.2, .600], [1.2, .40]], '#1b1c1f', .005, R(2.03));
    // tail lamps: upright towards the tailgate, pointed towards the front, red over a clear band over red
    const Q = [[-2.6, .925], [-2.6, 1.185], [-2.20, 1.185], [-2.02, 1.125], [-1.945, 1.075], [-1.99, 1.01], [-2.16, .935]];
    const TL = (list, c, o, z, m, ...x) => list.push(skin(body, c, o, [...planes(Q, 0, 1, m), [0, -.17, s * .985, z], ...x]));
    TL(b, '#26080a', .003, .445, -.008); TL(tail, '#fff', .009, .455, 0); TL(back, '#fff', .013, .470, .004, [0, 1, 0, 1.022], [0, -1, 0, -1.056]); TL(b, '#e79a2c', .013, .470, .004, [0, 1, 0, 1.062], [0, -1, 0, -1.086]);
    end([[.585, .835], [.597, .835], [.70, 1.30], [.688, 1.30]], SEAM, .004, R(2.2)); end([[0, .838], [0, .829], [.60, .829], [.60, .838]], SEAM, .004, R(2.2)); // tailgate gap
    end(round([[.50, .672], [.50, .712], [.98, .735], [.98, .690]], .2), '#8a120e', .008, R(2.10)); // reflector in the bumper
    b.push(pod(-2.335, .560, s * .50, .07, .042, .095, '#1a1b1d', .45), mouth(pod(-2.385, .560, s * .50, .03, .030, .078, '#0b0b0c', .45)));
    // roof rails: one slim arc with a foot at each end
    b.push(pod(-.80, 1.905, s * .655, .035, .030, .016, SIL, .6)); { const n = 14, at2 = i => { const t = i / n, x = -1.88 + 2.12 * t; return [x, 1.862 - .012 * Math.abs(t - .4) + .078 * Math.pow(Math.sin(Math.PI * t), .5), s * .655]; }; for (let i = 0; i < n; i++) b.push(rod(at2(i), at2(i + 1), .017, SIL, 7)); }
    b.push(rod([1.05, 1.31, s * .36 - .24], [.86, 1.435, s * .36 + .22], .009, D, 5)); // wipers
    for (let i = 0; i < 4; i++) b.push(box(.014, .010, .20, BL, 1.155 + i * .032, 1.302 - i * .0025, s * .47, 0, s * .10, -.06)); // air vents at the foot of the windscreen
    if (G) b.push(cyl(.05, .05, .02, O, 2.40, .60, s * .40, 0, 0, Math.PI / 2, 10));
  }
  for (const s of [-1, 1]) {
    for (const x of [1.47, -1.44]) b.push(...tag('shell', paint(at(new THREE.CylinderGeometry(AR - .004, AR - .004, .36, 18, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).scale(1, 1, -1), x, AY, s * .74), '#101113'))); // dark liner inside the wheel arch
    b.push(...tag('shell', ...[0, .034, .062].map((q, i) => box(i ? .020 : .026, .034, .006, CHR, .955 - q, 1.17, s * .966)))); // V8 on the front wings
    for (const z of [.25, .66]) b.push(onEnd(body, SEAM, .006, Array.from({ length: 10 }, (_, i) => [z + Math.cos(i * .628) * .014, .640 + Math.sin(i * .628) * .014]), s, F(2.0)), onEnd(body, SEAM, .006, Array.from({ length: 10 }, (_, i) => [z + Math.cos(i * .628) * .014, .765 + Math.sin(i * .628) * .014]), s, R(2.0))); // parking sensors
  }
  // grille: all black, three thick bars with slots between them, and the big silver star
  { const g = m => round(both([[.345 - m, .885 + m * .8], [.425 - m, 1.060 - m * .8]]).map(([z, v]) => [z, v]), .10), wd = v => .335 + (v - .885) / .175 * .08; b.push(onEnd(body, '#17181a', .008, g(0), 1, F(2.1)), onEnd(body, '#050506', .012, g(.016), 1, F(2.1)));
    for (const v of [.925, .972, 1.019]) { const w = wd(v) - .012; b.push(onEnd(body, '#36383c', .030, [[-w, v - .013], [-w - .004, v + .012], [w + .004, v + .012], [w, v - .013]], 1, F(2.1)), onEnd(body, '#141517', .022, [[-w, v - .018], [-w, v - .011], [w, v - .011], [w, v - .018]], 1, F(2.1))); }
    for (let i = -7; i <= 7; i++) if (Math.abs(i) > 1) b.push(onEnd(body, '#1b1c1f', .018, [[i * .0485 - .005, .905], [i * .0505 - .005, 1.040], [i * .0505 + .005, 1.040], [i * .0485 + .005, .905]], 1, F(2.1)));
    b.push(...star(2.345, .982, .095, '#eef1f3', .30), cyl(.022, .022, .07, SIL, 2.310, .982, 0, 0, 0, Math.PI / 2, 10)); }
  // slim intake under the grille and the silver guard under both bumpers
  b.push(onEnd(body, BL, .005, round(both([[.40, .718], [.44, .790]]), .12), 1, F(2.1))); for (const v of [.737, .754, .771]) b.push(onEnd(body, '#33363a', .010, [[-.41, v - .003], [-.41, v + .003], [.41, v + .003], [.41, v - .003]], 1, F(2.1)));
  b.push(onEnd(body, '#8e9295', .014, round(both([[.40, .40], [.50, .500], [.54, .560]]), .1), 1, F(2.1)), onEnd(body, '#8e9295', .012, round(both([[.34, .40], [.36, .540], [.40, .585]]), .1), 1, R(2.1))); for (const x of [F(2.1), R(2.1)]) b.push(onEnd(body, '#2a2c30', .018, round(both([[.24, .46], [.26, .515]]), .2), 1, x));
  // LED light bar in the front, under the star: in the lower intake, or on the bull bar of the overland kit. It shines with the headlamps
  if (!G) { b.push(onEnd(body, '#0a0a0b', .012, both([[.385, .736], [.385, .776]]), 1, F(2.1))); for (let i = 0; i < 16; i++) { const z = (i - 7.5) * .0475; lamp.push(far(onEnd(body, '#fff', .018, [[z - .017, .741], [z - .017, .771], [z + .017, .771], [z + .017, .741]], 1, F(2.1)))); } }
  else { b.push(box(.06, .062, .92, D, 2.515, .862, 0)); for (let i = 0; i < 16; i++) lamp.push(far(box(.012, .040, .042, '#fff', 2.548, .862, (i - 7.5) * .055))); }
  // tailgate: star, chrome handle, wiper, name
  const X = -2.338; b.push(...tag('boot', pod(X, 1.105, 0, .020, .017, .31, CHR, .5), rod([-2.29, 1.41, 0], [-2.265, 1.45, -.34], .010, D, 5))); { const l = star(X + .014, 1.205, .060, '#e6eaed'); b.push(...tag('boot', ...l)); }
  b.push(...tag('boot', ...[0, .05, .10, .15].map((q, i) => box(.012, .035, i ? .03 : .04, '#dfe4e8', X + .030, 1.215, -.56 + q))));
  if (!G) { b.push(...plateOf(MINE, 2.408, .648, 0), ...tag('boot', ...plateOf(MINE, X - .004, 1.010, 0, -1))); }
  else { // overland kit: steel bumper with winch, lamps, rack, tent, boards, cans, snorkel, spare and ladder
    b.push(...plateOf(MINE, 2.545, .60, .50), ...plateOf(MINE, -2.44, .665, -.50, -1)); b.push(prism([[2.30, .53], [2.52, .53], [2.54, .60], [2.50, .72], [2.34, .72]], 1.62, D, .03), cyl(.07, .07, .46, '#8b8d90', 2.50, .755, 0, Math.PI / 2, 0, 0, 14));
    const q = [[2.50, .70, .50], [2.49, 1.10, .46], [2.44, 1.20, .38]]; for (const s of [-1, 1]) { b.push(rod([q[0][0], q[0][1], s * q[0][2]], [q[1][0], q[1][1], s * q[1][2]], .030, D, 9), rod([q[1][0], q[1][1], s * q[1][2]], [q[2][0], q[2][1], s * q[2][2]], .030, D, 9), cyl(.105, .085, .07, D, 2.50, 1.21, s * .25, 0, 0, -Math.PI / 2, 16)); lamp.push(far(cyl(.095, .095, .02, '#fff', 2.545, 1.21, s * .25, 0, 0, Math.PI / 2, 16))); } b.push(rod([q[2][0], q[2][1], -q[2][2]], [q[2][0], q[2][1], q[2][2]], .030, D, 9), rod([q[0][0], .815, -.485], [q[0][0], .815, .485], .024, D, 9));
    const Y = 2.02; for (const s of [-1, 1]) { b.push(rod([-1.98, Y, s * .73], [.34, Y, s * .73], .026, D, 8), rod([-1.98, Y + .09, s * .75], [.34, Y + .09, s * .75], .016, D, 6)); for (const x of [-1.9, -.8, .26]) b.push(rod([x, 1.90, s * .66], [x, Y + .09, s * .75], .018, D)); }
    for (let i = 0; i < 9; i++) b.push(box(.07, .02, 1.44, D, -1.94 + i * .28, Y, 0)); for (const x of [-1.98, .34]) b.push(rod([x, Y + .09, -.75], [x, Y + .09, .75], .016, D));
    b.push(pod(-1.24, Y + .135, .06, .66, .125, .60, T, .22), pod(-1.24, Y + .262, .06, .675, .018, .615, '#3a3a36', .22)); for (const z of [-.32, .44]) b.push(box(1.36, .05, .045, D, -1.24, Y + .14, z)); for (const x of [-1.66, -.82]) b.push(box(.045, .275, 1.225, D, x, Y + .135, .06));
    b.push(pod(-.02, Y + .055, -.55, .52, .040, .125, O, .35), pod(-.02, Y + .115, -.55, .50, .022, .115, '#b84c10', .35)); for (const z of [.12, .40]) b.push(pod(-.30, Y + .17, z, .165, .145, .095, z < .3 ? '#a3201a' : '#5b6440', .35), box(.10, .05, .05, D, -.30, Y + .335, z));
    b.push(cyl(.27, .27, .16, RUB, .08, Y + .11, .2, 0, 0, 0, 22), cyl(.15, .15, .18, SIL, .08, Y + .11, .2, 0, 0, 0, 16));
    b.push(pod(-.92, Y - .01, .86, 1.05, .075, .075, '#3d423a', .30), pod(.40, Y + .07, 0, .045, .055, .64, D, .4)); lamp.push(far(box(.02, .066, 1.18, '#fff', .45, Y + .07, 0)));
    b.push(rod([1.12, 1.22, -.955], [1.02, 1.34, -.955], .042, D, 9), rod([1.02, 1.34, -.955], [.34, 1.84, -.80], .042, D, 9), pod(.30, 1.94, -.80, .075, .105, .055, D, .5));
    inlet = [.30, 2.045, -.80]; // the top of its snorkel
    const w = at(tyre(.43, .25, true), -2.52, 1.15, .24, 0, Math.PI / 2, 0); b.push(...tag('boot', w, cyl(.25, .25, .27, SIL, -2.525, 1.15, .24, 0, 0, Math.PI / 2, 18), cyl(.06, .06, .285, D, -2.525, 1.15, .24, 0, 0, Math.PI / 2, 12)));
    for (const z of [-.74, -.46]) b.push(...tag('boot', rod([-2.42, .86, z], [-2.385, 1.32, z], .020, D, 7), rod([-2.385, 1.32, z], [-2.13, 1.84, z * .94], .020, D, 7))); for (let i = 0; i < 4; i++) { const y = .95 + i * .22, x = y < 1.32 ? -2.42 + (y - .86) * .076 : -2.385 + (y - 1.32) * .49; b.push(...tag('boot', rod([x, y, -.74], [x, y, -.46], .016, D, 6))); }
    b.push(rod([1.72, 1.2, .80], [1.64, 2.35, .80], .010, D, 4));
  }
  return { b, inlet, lamp, tail, back, scale: 1.05, lens: 'clear', hw: .975, wheels: [1.47, -1.44].map(x => G ? [x, .47, .86, .47, .3] : [x, WR, .848, WR, .27]), rim: '#c3c7cb', style: L.g ? 'offroad' : 'road', spokes: [5, .70, 1] };
}
function explorer(L) {
  const C = L.c, D = '#1b1c1f', G = '#4b4f45', W = '#e6dcc0', b = [], lamp = [], tail = [];
  b.push(box(7.5, .24, .95, D, -.15, 1.02, 0), rod([1.42, .95, -.40], [1.42, .86, -.90], .06, '#55585c', 12), mouth(rod([1.42, .86, -.88], [1.38, .76, -1.16], .06, '#55585c', 12), [-.2, -.2, -1], [1.38, .75, -1.18]), rod([1.383, .768, -1.14], [1.379, .757, -1.168], .046, '#0b0b0c', 12)); // the exhaust ends behind the left front wheel
  for (const x of [2.55, -1.35, -2.8]) b.push(cyl(.1, .1, 1.9, '#33353a', x, .66, 0, Math.PI / 2, 0, 0), cyl(.24, .24, .4, '#33353a', x, .66, 0, Math.PI / 2, 0, 0, 12));
  // cab-over cab
  b.push(shell({ deck: [[1.55, 2.02], [3.48, 2.02], [3.62, 1.96], [3.70, 1.5]], width: [[1.55, 1.14], [3.4, 1.14], [3.62, 1.08], [3.70, 1.02]], sill: [[1.55, 1.0], [3.7, .82]], arches: [[2.55, .66, .80]], bulge: .02, crown: .01 }, C));
  b.push(...house({ top: [[1.50, 2.0], [1.55, 2.78], [1.66, 2.90], [2.3, 2.95], [2.95, 2.93], [3.22, 2.83], [3.36, 2.66], [3.63, 1.985]], foot: [[1.50, 2.0], [3.4, 2.02], [3.63, 1.97]], wide: [[1.50, 1.12], [3.3, 1.12], [3.63, 1.06]], lid: [[1.50, 1.03], [3.63, 1.0]], H: 2.94, r: .10, bow: .05, seal: .028, front: [[.98, 2.05], [.91, 2.70]],
    side: [[[[3.36, 2.08], [3.10, 2.70], [2.24, 2.73], [2.24, 2.08]], 1], [[[2.06, 2.12], [2.06, 2.70], [1.72, 2.70], [1.72, 2.12]]]] }, C));
  for (const s of [-1, 1]) {
    b.push(box(.016, 1.0, .014, shade(C, .6), 2.14, 1.52, s * 1.155), box(.2, .05, .04, D, 2.3, 1.86, s * 1.165), pod(3.44, 2.42, s * 1.36, .055, .25, .125, D, .4), pod(3.385, 2.42, s * 1.36, .008, .22, .105, '#567080', .4), pod(3.42, 2.06, s * 1.36, .05, .09, .11, D, .4), rod([3.32, 2.72, s * 1.02], [3.44, 2.66, s * 1.34], .02, D), rod([3.5, 2.02, s * 1.06], [3.44, 2.02, s * 1.32], .02, D));
    b.push(paint(at(new THREE.TorusGeometry(.82, .075, 6, 18, Math.PI), 2.55, .66, s * 1.12), D)); for (const x of [-1.35, -2.8]) for (const r of [0, Math.PI - .92]) b.push(paint(at(new THREE.TorusGeometry(.74, .07, 6, 7, .92), x, .66, s * 1.12, 0, 0, r), D)); // the top of the arch is left out: it would stand in the cabin
    lamp.push(pod(3.735, 1.02, s * .80, .035, .10, .18, '#fff', .35)); b.push(box(.05, .06, .34, '#e79a2c', 3.735, 1.17, s * .80), pod(3.69, 1.05, s * .80, .07, .19, .25, D, .35)); tail.push(box(.05, .14, .36, '#fff', -3.98, 1.06, s * .9)); b.push(box(.05, .14, .16, '#e79a2c', -3.98, 1.06, s * .62), box(.04, .19, .62, '#15161a', -3.955, 1.06, s * .81));
    // side lockers, fuel tank, tent-style windows
    b.push(box(1.0, .62, .42, G, .35, .86, s * .92), box(1.0, .015, .43, D, .35, 1.0, s * .925), box(.05, .1, .03, CHR, .35, .92, s * 1.14));
    for (const [x, w] of s > 0 ? [[-.1, .85], [-2.9, .95]] : [[-.3, .95], [-1.7, .8], [-3.0, .8]]) b.push(box(w + .12, .62, .03, D, x, 2.52, s * 1.262), box(w, .5, .035, GLASS, x, 2.52, s * 1.272), box(w + .16, .05, .16, D, x, 2.86, s * 1.31));
    b.push(box(5.2, .05, .04, G, -1.28, 1.62, s * 1.262), box(5.2, .05, .04, G, -1.28, 3.26, s * 1.262));
    lamp.push(far(cyl(.1, .1, .08, '#fff', 3.42, 3.06, s * .72, 0, 0, Math.PI / 2, 12)), far(cyl(.1, .1, .08, '#fff', 3.42, 3.06, s * .26, 0, 0, Math.PI / 2, 12)));
  }
  // nose: grille with ring emblem, bull bar, winch
  b.push(box(.05, .62, 1.1, D, 3.69, 1.52, 0)); for (let i = 0; i < 4; i++) b.push(box(.05, .035, 1.06, '#9b9d9f', 3.72, 1.30 + i * .15, 0)); b.push(paint(at(new THREE.TorusGeometry(.15, .02, 6, 24), 3.755, 1.53, 0, 0, Math.PI / 2, 0), CHR)); for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + i * 2.0944; b.push(rod([3.757, 1.53, 0], [3.757, 1.53 + Math.sin(a) * .15, Math.cos(a) * .15], .012, CHR, 4)); }
  b.push(box(.3, .32, 2.3, D, 3.78, .76, 0), cyl(.1, .1, .6, '#8b8d90', 3.95, .82, 0, Math.PI / 2, 0, 0, 12)); for (const z of [-.95, -.4, .4, .95]) b.push(rod([3.92, .85, z], [3.88, 1.42, z * .97], .035, D)); b.push(rod([3.88, 1.42, -.92], [3.88, 1.42, .92], .04, D), rod([3.9, 1.12, -.93], [3.9, 1.12, .93], .03, D));
  b.push(box(.03, .05, 1.7, shade(C, .6), 3.5, 2.03, 0)); for (const z of [-.45, .35]) b.push(rod([3.62, 2.04, z], [3.45, 2.42, z + .3], .014, D, 4));
  // cab roof rack with spare and cans
  if (L.g) { for (let i = 0; i < 6; i++) b.push(box(.06, .03, 1.9, D, 1.85 + i * .28, 3.0, 0)); for (const s of [-1, 1]) b.push(rod([1.75, 3.08, s * .96], [3.4, 3.08, s * .96], .03, D)); b.push(cyl(.5, .5, .3, RUB, 2.3, 3.18, -.3, 0, 0, 0, 20), cyl(.27, .27, .32, '#a9adb0', 2.3, 3.18, -.3, 0, 0, 0, 14)); for (const z of [.42, .68]) b.push(box(.4, .36, .2, z < .5 ? '#a3201a' : '#5b6440', 2.3, 3.2, z)); }
  // living box with bevelled roof edge
  b.push(prism([[-3.95, 1.24], [1.36, 1.24], [1.36, 3.18], [1.16, 3.42], [-3.8, 3.42], [-3.95, 3.26]], 2.5, W, .05), box(.1, 1.7, 1.2, D, 1.44, 2.2, 0));
  b.push(...tag('doorBR', box(.92, 1.72, .03, '#d4c8a6', -1.45, 2.2, 1.262), box(.90, 1.70, .012, '#e8dfc8', -1.45, 2.2, 1.242), box(.5, .42, .035, '#1d3a52', -1.45, 2.68, 1.272), box(.05, .16, .05, CHR, -1.1, 2.12, 1.285)), ...tag('stairs', box(.8, .05, .5, D, -1.45, 1.2, 1.49), box(.8, .05, .4, D, -1.45, .82, 1.66), rod([-1.8, 1.2, 1.3], [-1.8, .8, 1.79], .02, D), rod([-1.1, 1.2, 1.3], [-1.1, .8, 1.79], .02, D)));
  // roof: solar panels, hatches, boards, awning
  for (const [x, z] of [[-3.05, -.58], [-3.05, .58], [-1.75, -.58], [-1.75, .58]]) { b.push(box(1.22, .05, 1.06, '#b9bec2', x, 3.48, z), box(1.16, .055, 1.0, '#12264a', x, 3.485, z)); for (const q of [-.29, 0, .29]) b.push(box(.012, .058, 1.0, '#5a6f96', x + q, 3.486, z)); b.push(box(1.16, .058, .012, '#5a6f96', x, 3.486, z)); }
  b.push(box(.75, .14, .75, '#dfe3e4', -.55, 3.5, -.5), box(.6, .15, .6, '#8fa3ad', -.55, 3.51, -.5), box(.8, .22, .6, '#f1efe6', .5, 3.54, .45), box(.5, .02, .4, D, .5, 3.66, .45)); if (L.g) for (const z of [.35, .68]) b.push(box(1.1, .06, .26, '#e2661c', -.5, 3.47, z));
  if (L.g) b.push(cyl(.1, .1, 3.6, G, -1.0, 3.34, 1.33, 0, 0, Math.PI / 2, 10));
  // what a real expedition truck carries: aluminium corners, lockers, steps, lamps, reflective strips
  const AL = '#aeb3b6', FR = '#e9e9e4';
  for (const s of [-1, 1]) {
    for (const x of [-3.95, 1.36]) b.push(box(.07, 1.98, .05, AL, x + (x < 0 ? .035 : -.035), 2.22, s * 1.262)); b.push(box(5.3, .05, .05, AL, -1.30, 1.27, s * 1.262), rod([-3.84, 3.42, s * 1.16], [1.16, 3.42, s * 1.16], .028, AL, 6));
    for (const [x, w] of s > 0 ? [[-.1, .85], [-2.9, .95]] : [[-.3, .95], [-1.7, .8], [-3.0, .8]]) b.push(box(w + .17, .035, .05, FR, x, 2.20, s * 1.272), box(.035, .67, .05, FR, x - w / 2 - .07, 2.52, s * 1.272), box(.035, .67, .05, FR, x + w / 2 + .07, 2.52, s * 1.272), box(.022, .50, .05, FR, x, 2.52, s * 1.274));
    for (const x of s > 0 ? [.55, -3.3] : [.55, -.55, -2.4]) b.push(box(.62, .42, .016, shade(W, .90), x, 1.96 - .26, s * 1.258), box(.58, .38, .020, W, x, 1.70, s * 1.258), cyl(.022, .022, .02, CHR, x + .22, 1.70, s * 1.27, Math.PI / 2, 0, 0, 10)); // locker flaps
    for (let i = 0; i < 9; i++) b.push(box(.30, .045, .012, i % 2 ? '#d9dcdd' : '#c4241d', -3.75 + i * .60, 1.335, s * 1.268)); // reflective strip
    for (const x of [-3.7, -1.2, 1.1]) b.push(box(.09, .04, .03, '#e08a1e', x, 1.20, s * 1.262)); b.push(box(.07, .05, .12, '#c4241d', -3.97, 3.18, s * 1.05), box(.03, .05, .16, '#e08a1e', 3.28, 2.90, s * .86));
    b.push(box(.52, .045, .26, D, 2.95, .72 + .02, s * 1.05), box(.48, .045, .22, D, 1.72, 1.02, s * 1.10), rod([3.38, .80, s * 1.10], [3.10, .74, s * 1.10], .02, D)); // steps
    b.push(box(.03, .46, .44, '#222327', -3.62, .62, s * .98), box(.03, .40, .44, '#222327', 1.72, .60, s * .98)); // tank and mud flaps
    b.push(rod([2.02, 1.55, s * 1.19], [2.02, 2.10, s * 1.19], .016, CHR, 7), box(.10, .10, .02, D, 3.18, 1.30, s * 1.158), box(.42, .10, .014, D, 2.72, 1.72, s * 1.160)); // grab rail, vent
    lamp.push(cyl(.07, .07, .03, '#fff', 3.945, .74, s * .62, 0, 0, Math.PI / 2, 14)); b.push(cyl(.09, .09, .05, D, 3.92, .74, s * .62, 0, 0, Math.PI / 2, 14), rod([3.94, .60, s * .30], [4.02, .60, s * .30], .035, '#c4241d'));
  }
  b.push(prism([[3.26, 2.86], [3.60, 2.72], [3.60, 2.76], [3.24, 2.93]], 1.96, '#22252a', .01), box(.02, .10, .9, '#d9dcdd', 3.70, 1.90, 0)); // sun visor and name plate
  b.push(box(.05, 1.30, .70, shade(W, .92), -3.965, 2.35, .86 - .02), box(.055, .34, .46, '#1d3a52', -3.97, 2.72, .84), box(.06, .06, .16, CHR, -3.99, 2.10, .58), box(.05, .60, .62, D, -3.96, 1.72, -.80)); for (let i = 0; i < 6; i++) b.push(box(.06, .02, .56, '#4b4d52', -3.97, 1.50 + i * .09, -.80)); // rear hatch, cooler grille
  for (const z of [-1.0, -.5, 0, .5, 1.0]) b.push(box(.05, .045, .10, Math.abs(z) > .6 ? '#c4241d' : '#a02018', -3.96, 3.34, z)); // marker lamps
  // tail: spares, ladder
  if (L.g) for (const z of [-.62, .55]) b.push(at(tyre(.58, .34, true), -4.16, 1.86, z, 0, Math.PI / 2, 0), cyl(.32, .32, .36, '#a9adb0', -4.17, 1.86, z, 0, 0, Math.PI / 2, 14)); for (const z of [-.15, .1]) b.push(rod([-4.05, 1.2, z], [-4.0, 3.5, z], .025, D)); for (let i = 0; i < 7; i++) b.push(rod([-4.05, 1.35 + i * .3, -.15], [-4.05, 1.35 + i * .3, .1], .018, D));
  b.push(box(.16, .2, 2.3, D, -3.94, .86, 0), box(.03, .12, .46, '#eef0f0', -4.03, .88, 0), cyl(.07, .07, 1.9, D, 1.48, 2.3, -1.12, 0, 0, 0, 10), box(.2, .22, .18, D, 1.5, 3.3, -1.12));
  return { b, lamp, tail, wheels: [[2.55, .66, .98, .66, .42], [-1.35, .66, .98, .66, .42], [-2.8, .66, .98, .66, .42]], rim: '#8d8f86', style: 'offroad', decal: [2.3, .5, -1.9, 1.95, 1.285] };
}
const HXC = { hxcrane: L => hx('hxcrane', L), hxcargo: L => hx('hxcargo', L) };
export const KEYS = {}; // what an imported car is made of, so a new import is a new model
export const BUILD = { nomad: yugo, astra, zafira, leon, bmw, mazda, scorpion, sprinter, atlas: ml550, hauler: explorer, ...HXC };
function decal() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 224; const g = c.getContext('2d'); g.fillStyle = '#3c4038'; g.font = '700 200px "Saira Condensed",sans-serif'; g.textAlign = 'center'; g.fillText('#MrBali83', 512, 178);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export const PLATES = { leon: 'SU ROLEE' }; // cars that come with a plate of their own; the workshop can take it off. A new text only needs its letters in LET
export const petrol = id => { if (isTruck(id) || DIESEL.includes(id)) return false; const c = CARS.find(q => q.id === id); return !(c && c.own) || c.own.f === 'petrol' && !['bus', 'digger'].includes(c.own.b); }; // nitro is for these only
// how a car can be changed: x nitro (petrol cars), p its own plate (see PLATES), d the logo on the doors (1 small, 2 big), c paint, g overland gear on the roof, r rims (0 = its own), s their size 0..2, t tuning parts (the sum of the bits in TUNE), n a snorkel, a (trucks only) four LED lamps around it. On the HX2 g is the mobile home instead
export const STOCK = { nomad: ['#c4120f', 1], astra: ['#1748a8', 0], zafira: ['#8f999f', 0], leon: ['#eef0ee', 0], bmw: ['#eef0ee', 0], mazda: ['#1583d8', 0], scorpion: ['#f0641e', 0], sprinter: ['#b5ad92', 1], atlas: ['#59646b', 1], hauler: ['#c9b98f', 1], hxcrane: [HX.hxcrane, 0], hxcargo: [HX.hxcargo, 0] };
// the black paint is saved as #17181b and built a touch warmer: near-black with a hint of blue is drawn as plastic, see damageMat
export const PAINTS = [['Red', '#b5120f'], ['Orange', '#e2590f'], ['Yellow', '#e8b90c'], ['Green', '#1f5a35'], ['Blue', '#1748a8'], ['Turquoise', '#0f8a92'], ['Purple', '#5a2a86'], ['Sand', '#c2a878'], ['White', '#eef0ee'], ['Silver', '#9aa3a9'], ['Black', '#17181b']];
export const RIMS = [['Original'], ['Five spoke', '#cfd3d6', [5, .74, 1]], ['Multi spoke', '#cfd3d6', [10, .62]], ['Black', '#1d1e22', [7, .70]], ['Gold', '#c79a3c', [6, .62]]];
// Travel gear weighs something: without it a car is lighter and sits lower, with it the other way round. The figures in setup.js are for the car as it comes.
export const loaded = (spec, gear) => { const d = (gear ? 1 : 0) - STOCK[spec.id][1]; return d ? { ...spec, phys: { ...spec.phys, m: spec.phys.m * (1 + .05 * d), hc: spec.phys.hc * (1 + .06 * d) }, acc: spec.acc * (1 - .045 * d) } : spec; };
export const lookOf = (id, l) => ({ c: l && PAINTS.some(p => p[1] === l.c) ? l.c : '', g: l && typeof l.g === 'boolean' ? l.g : !!STOCK[id][1], r: l && RIMS[l.r] ? +l.r : 0, s: l && [1, 2].includes(l.s) ? l.s : 0, t: l && Number.isInteger(l.t) && l.t > 0 && l.t < 64 ? l.t : 0, ...(l && l.n === true ? { n: true } : {}), ...(l && l.x === true && petrol(id) ? { x: true } : {}), ...(l && [1, 2].includes(l.d) ? { d: l.d, ...(l.f !== 'logo' && isFlag(l.f) ? { f: l.f } : {}) } : {}), ...(PLATES[id] ? { p: !(l && l.p === false) } : {}), ...(isTruck(id) ? { a: !!l && l.a === true } : {}), ...(id.startsWith('hx') ? { b: l && PAINTS.some(p => p[1] === l.b) ? l.b : '' } : {}) }); // anything unknown becomes the original
export const lookKey = (id, l) => { const q = lookOf(id, l); return id + (KEYS[id] || '') + q.c + (q.g ? '+' : '-') + q.r + (q.s || q.t ? `.${q.s}.${q.t}` : '') + (q.a ? 'a' : '') + (q.n ? 'n' : '') + (q.x ? 'x' : '') + (q.d ? 'd' + q.d + (q.f ? `(${q.f})` : '') : '') + (q.p === false ? 'p' : '') + (q.b && q.g ? 'b' + q.b : ''); };
// open exhaust: fat polished tips (black on the ML 550), and two chimneys behind the cab of the truck
export const TIPS = { nomad: [-1.84, .27, [.42]], astra: [-2.12, .30, [.42]], zafira: [-2.26, .31, [.42]], leon: [-2.18, .262, [-.60, -.49, .49, .60]], bmw: [-2.30, .30, [.34, .48]], mazda: [-2.28, .29, [-.46, .46]], atlas: [-2.42, .555, [-.60, -.46, .46, .60]], sprinter: [-3.0, .42, [.55, .69]] };
function pipes(id, m) {
  for (const g of m.b) delete g.userData.vent; // the smoke now leaves the new pipes
  if (HX[id]) { for (const z of [-1.02, -.80]) m.b.push(cyl(.092, .092, 1.9, CHR, 2.02, 2.50, z, 0, 0, 0, 16), mouth(rod([2.02, 3.43, z], [1.92, 3.60, z], .092, CHR, 14), [-.5, .87, 0], [1.91, 3.62, z])); return; } // a pair on the left, where the stack stands
  if (id === 'hauler') { for (const s of [-1, 1]) m.b.push(cyl(.085, .085, 2.1, CHR, 1.47, 2.55, s * 1.20, 0, 0, 0, 16), cyl(.105, .105, .9, '#8b8f94', 1.47, 2.2, s * 1.20, 0, 0, 0, 16), mouth(rod([1.47, 3.58, s * 1.20], [1.36, 3.76, s * 1.20], .085, CHR, 14), [-.5, .87, 0], [1.35, 3.78, s * 1.20])); return; }
  if (id === 'scorpion') { for (const s of [-1, 1]) m.b.push(mouth(cyl(.075, .085, .22, '#dfe3e6', -2.06, 1.175, s * .222, 0, 0, Math.PI / 2 + .45, 18), [-.9, .43, 0], [-2.17, 1.23, s * .222]), cyl(.062, .062, .224, '#0b0b0c', -2.063, 1.176, s * .222, 0, 0, Math.PI / 2 + .45, 18)); return; } // fat ends on its two raised pipes
  if (!TIPS[id]) return; const [x, y, Z] = TIPS[id]; for (const z of Z) m.b.push(mouth(cyl(.055, .055, .17, id === 'atlas' ? '#121315' : '#dfe3e6', x + .04, y, z, 0, 0, Math.PI / 2, 18)), cyl(.045, .045, .174, '#0b0b0c', x + .039, y, z, 0, 0, Math.PI / 2, 18));
}
// four LED lamps, one on each side: [x, y, z, which way: 0 front, 1 right, -1 left, 2 back]. A bar with a bracket, the lit part goes into m.aux
function leds(m, L) {
  if (m.crane) { const k = m.crane, y = 3.24; k.krX = []; k.krB.push(box(.07, .07, 1.02, BLK, -.55, y, 0), ...[-.15, .15].map(z => box(.10, .16, .05, BLK, -.55, y - .06, z))); // two spot lamps on each side of a bar on top of the boom: they turn and rise with it
    for (const s of [-1, 1]) { k.krB.push(box(.40, .05, .05, BLK, -.55, y, s * .50)); for (const x of [-.70, -.40]) { k.krB.push(cyl(.095, .075, .11, BLK, x, y + .06, s * .57, s * 1.35, 0, 0, 14)); k.krX.push(cyl(.078, .078, .02, '#fff', x, y + .046, s * .632, s * 1.35, 0, 0, 14)); } } }
  m.aux = []; for (const [x, y, z, w, flat] of L) { const side = Math.abs(w) === 1, s = w === 2 ? -1 : 1; if (side) { m.b.push(box(.74, .13, .09, BLK, x, y, z + w * .05), box(.05, .05, .10, BLK, x - .28, y - .08, z), box(.05, .05, .10, BLK, x + .28, y - .08, z)); for (let i = 0; i < 6; i++) m.aux.push(box(.095, .075, .02, '#fff', x - .275 + i * .11, y, z + w * .10)); } else { m.b.push(box(.09, .13, .74, BLK, x + s * .05, y, z)); if (!flat) m.b.push(box(.10, .05, .05, BLK, x, y - .08, -.28), box(.10, .05, .05, BLK, x, y - .08, .28)); for (let i = 0; i < 6; i++) m.aux.push(box(.02, .075, .095, '#fff', x + s * .10, y, z - .275 + i * .11)); } }
}
const HXP = [[2.62, 1.75, 1.20], [2.62, 2.00, 1.275], [2.62, 2.95, 1.275], [2.60, 3.30, 1.16], [2.60, 3.72, 1.14]], PIPE = { scorpion: [[-.62, .80, .50], [-.62, 1.02, .60], [-.50, 1.45, .52], [-.50, 1.74, .50]], hauler: [[1.72, 1.55, 1.10], [1.72, 1.75, 1.20], [1.72, 2.75, 1.20], [1.72, 3.42, 1.10]], hxcrane: HXP, hxcargo: HXP }; // cars whose shape is no guide for the pipe: its line by hand
const electric = id => { const c = CARS.find(q => q.id === id); return !!(c && c.own && c.own.f === 'electric'); }; // no engine that breathes: it gets sealed instead
export function buildCar(id, env, look) {
  const l = lookOf(id, look), m = BUILD[id]({ p: l.p, c: (l.c || STOCK[id][0]).replace('#17181b', '#1a1817'), g: l.g, b: l.b && l.b.replace('#17181b', '#1a1817') }), dm = m.decal && new THREE.MeshStandardMaterial({ map: decal(), transparent: true, roughness: .6 });
  if (l.r) { m.rim = RIMS[l.r][1]; m.spokes = RIMS[l.r][2]; m.cut = null; if (m.style === 'steel') m.style = 'road'; } m.tune = l.t; if (l.t & 2) pipes(id, m); if (l.n && !(SNORK[id] && l.g) && !electric(id)) snorkel(m, { at: PIPE[id], sill: SILL[id] || SETUP[id].h * .58, roof: SETUP[id].h / (m.scale || 1), r: isTruck(id) ? .062 : .036 }, { rod, pod }, BLK); if (l.a) leds(m, m.led || [[3.42, 3.02, 0, 0], [-.4, 3.16, 1.28, 1], [-.4, 3.33, -1.28, -1], [-4.0, 3.30, 0, 2]]);
  const M = assemble(id, m, env, (r, w) => wheel(r, w, m.rim, m.style, m.spokes, l.s + (m.rims || 0), m.cut), dm); M.top = SETUP[id].h; M.vents = mouths(m.b, M.k); M.inlet = m.inlet ? m.inlet.map(v => v * M.k) : [0, M.top + .05, 0]; /* a sealed electric car: its roof */ M.box = !!KEYS[id] && !M.door; M.look = lookKey(id, l); if (m.crane) { M.crane = rig(M, m.crane); M.legs = legs(M, m.crane.paint); } magnet(M, l.d, l.f); return M;
}
buildCar.dims = () => ({ wheels: [[1.33, .354, .80, .354], [-1.24, .354, .80, .354]], x0: -2.1, x1: 2.1, hw: .92 });
export { HORN, CRUISE, startOf, lockOf, TUNE, STAGES, tuned, hasSnorkel, SNORK, reach };
