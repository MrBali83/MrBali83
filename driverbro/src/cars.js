import * as THREE from 'three';
import { box, cyl, prism, taper, rod, merge, paint, at, loft, shell, plate, skin, GLASS } from './engine/geo.js';
import { assemble } from './body.js';
import { SETUP, ENG } from './setup.js';
const BLK = '#15151a', CHR = '#c9ccd0', RUB = '#242327';
export const CARS = [
  { id: 'nomad', name: 'Red Yugo', tag: 'Small, stubborn, unbeatable', vmax: 29.2, acc: 17.2, first: .17, grip: 2.7, turn: 2.9, len: 2.1, armor: 1, stats: [.57, .42, .55] },
  { id: 'astra', name: 'Opel Astra', tag: 'Blue 2002 hatchback, quick and neat', vmax: 37.3, acc: 13.4, first: .16, grip: 3.1, turn: 2.8, len: 2.3, armor: .95, stats: [.72, .52, .63] },
  { id: 'zafira', name: 'Opel Zafira', tag: 'Seven seats, one desert', vmax: 36.9, acc: 13, first: .16, grip: 3.3, turn: 2.6, len: 2.4, armor: .85, stats: [.71, .5, .67] },
  { id: 'bmw', name: 'BMW 320', tag: 'White 3 Series that likes to slide', vmax: 44.8, acc: 14.5, first: .15, grip: 2.3, turn: 3.0, len: 2.5, armor: .95, stats: [.87, .64, .48] },
  { id: 'mazda', name: 'Mazda 626', tag: 'Tuned petrol coupe, spits flames', vmax: 43.2, acc: 18.4, first: .13, grip: 2.7, turn: 3.0, len: 2.5, armor: 1, stats: [.89, .74, .55] },
  { id: 'scorpion', name: 'Scorpion', tag: 'Light dune buggy, loves jumps', vmax: 37.7, acc: 22.1, first: .18, grip: 2.2, turn: 3.3, len: 2.0, armor: 1.1, stats: [.73, .93, .5] },
  { id: 'atlas', name: 'ML 550', tag: 'Overlander with a V8 and a roof tent', vmax: 49.6, acc: 17, first: .17, grip: 4.6, turn: 2.8, len: 2.6, armor: .75, stats: [.97, .92, .95] },
  { id: 'hauler', name: 'Mercedes Explorer', tag: '6x6 expedition camper. The big one', vmax: 23.8, acc: 19.6, first: .18, grip: 3.4, turn: 2.1, len: 4, armor: .5, stats: [.46, .26, .72] },
].map(c => ({ ...c, phys: SETUP[c.id], motor: ENG[c.id] }));
// tyre with grooves in the tread, rounded shoulders and a raised ring on the sidewall
const tyre = (r, w, off) => { const k = off ? .055 : .032, h = w / 2, G = off ? 0 : .009, half = [[r * .63, h * .82], [r * .68, h * .97], [r * .80, h * 1.03], [r * .82, h * 1.05], [r * .84, h * 1.03], [r - k, h * .97], [r - k * .3, h * .84], [r, h * .70], [r, h * .56], [r - G, h * .54], [r - G, h * .46], [r, h * .44], [r + .004, h * .08], [r - G, h * .06]], p = [...half.map(([a, z]) => [a, -z]), ...half.slice().reverse()].map(q => new THREE.Vector2(...q)); const g = new THREE.LatheGeometry(p, 30); g.rotateX(Math.PI / 2); return paint(g, RUB); };
// one cast wheel face: a disc with `n` rounded windows cut out of it, so the brake disc shows behind the spokes
function face(R, n, wide, split, c) {
  const S = new THREE.Shape(); S.absarc(0, 0, R, 0, Math.PI * 2, false); const hole = (a, w0, w1, r0, r1) => { const h = new THREE.Path(), P = (q, o) => [Math.cos(a) * q - Math.sin(a) * o, Math.sin(a) * q + Math.cos(a) * o]; h.moveTo(...P(r0, -w0)); h.lineTo(...P(r1 * .93, -w1)); h.quadraticCurveTo(...P(r1 * 1.03, 0), ...P(r1 * .93, w1)); h.lineTo(...P(r0, w0)); h.closePath(); S.holes.push(h); };
  for (let i = 0; i < n; i++) { const a = (i + .5) / n * Math.PI * 2, s = Math.PI / n * wide; hole(a, R * .30 * s, R * .84 * s, R * .32, R * .88); if (split) hole(i / n * Math.PI * 2, R * .012, R * .05, R * .42, R * .86); }
  const g = new THREE.ExtrudeGeometry(S, { depth: .022, bevelEnabled: true, bevelThickness: .008, bevelSize: .007, bevelOffset: -.007, bevelSegments: 1, curveSegments: 7 }); return paint(g, c);
}
function wheel(r, w, rim, style, spokes) {
  const off = style !== 'steel' && style !== 'road', l = [tyre(r, w, off)], P2 = Math.PI / 2, [n, wide, split] = spokes || (off ? [6, .74] : [5, .72, 1]);
  l.push(paint(new THREE.CylinderGeometry(r * .62, r * .62, w * .86, 24, 1, true).rotateX(P2), '#1c1d20'), cyl(r * .60, r * .60, .02, '#111215', 0, 0, 0, P2, 0, 0, 20));
  for (const s of [-1, 1]) {
    const z = s * w * .5; l.push(cyl(r * .46, r * .46, .018, '#7d8186', 0, 0, z - s * .075, P2, 0, 0, 22), cyl(r * .22, r * .22, .03, '#3a3c40', 0, 0, z - s * .065, P2, 0, 0, 14), paint(at(new THREE.TorusGeometry(r * .625, r * .032, 6, 28), 0, 0, z - s * .004), rim));
    if (style === 'steel') { l.push(cyl(r * .60, r * .60, .02, '#a3a6aa', 0, 0, z - s * .045, P2, 0, 0, 24), cyl(r * .40, r * .52, .035, rim, 0, 0, z - s * .028, s * P2, 0, 0, 24), cyl(r * .20, r * .27, .045, '#8d8f93', 0, 0, z + s * .004, s * P2, 0, 0, 16)); for (let i = 0; i < 8; i++) { const a = i * .785; l.push(cyl(r * .055, r * .055, .012, '#0c0c0e', Math.cos(a) * r * .50, Math.sin(a) * r * .50, z - s * .026, P2, 0, 0, 8)); } }
    else { const f = face(r * .61, n, wide, split, rim); if (s < 0) f.rotateY(Math.PI); f.translate(0, 0, z - s * .042); l.push(f, cyl(r * .13, r * .15, .03, rim, 0, 0, z, s * P2, 0, 0, 14), cyl(r * .10, r * .10, .034, '#25272b', 0, 0, z, P2, 0, 0, 12)); }
    if (!off) for (let i = 0; i < 5; i++) { const a = i * 1.2566; l.push(cyl(r * .028, r * .028, .02, '#5b5e63', Math.cos(a) * r * .21, Math.sin(a) * r * .21, z - s * .008, P2, 0, 0, 6)); }
  }
  if (off) for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283; for (const s of [-1, 1]) l.push(box(.045, r * .16, w * .40, '#2c2b2f', Math.cos(a + s * .07) * r, Math.sin(a + s * .07) * r, s * w * .28, 0, 0, a + s * .07), box(r * .10, .05, .03, '#2c2b2f', Math.cos(a) * r * .90, Math.sin(a) * r * .90, s * w * .505, 0, 0, a)); }
  return merge(l);
}
// roof skin with soft edges; tables run back to front
const roof = (x0, x1, w0, w1, y, th, c) => { const N = 12; return loft([...Array(N + 1)].map((_, i) => { const t = i / N, x = x0 + (x1 - x0) * t, e = Math.min(1, Math.min(t, 1 - t) * 9 + .35), w = w0 + (w1 - w0) * t, yy = y + .03 * Math.sin(t * Math.PI); return { x, p: [[w * .9, yy - .02], [w + .01, yy], [w, yy + th * .6 * e], [w * .86, yy + th * e], [0, yy + th * e + .025]] }; }), c); };
const shade = (c, k) => '#' + new THREE.Color(c).convertLinearToSRGB().multiplyScalar(k).convertSRGBToLinear().getHexString();
// overland gear for any roof: rack, tent bag, two cans and a light bar between x0 (rear) and x1 (front), at height y, half as wide as 2w
function gear(b, lamp, x0, x1, y, w, small) {
  const D = '#1b1c1f', n = x1 - x0, Y = y + .10; for (const s of [-1, 1]) { for (const x of [x0 + .08, (x0 + x1) / 2, x1 - .08]) b.push(rod([x, y - .04, s * w * .96], [x, Y + .09, s * w * 1.02], .017, D)); b.push(rod([x0, Y, s * w], [x1, Y, s * w], .02, D), rod([x0, Y + .09, s * w * 1.02], [x1, Y + .09, s * w * 1.02], .014, D)); }
  for (const x of [x0, x1]) b.push(rod([x, Y + .09, -w * 1.02], [x, Y + .09, w * 1.02], .014, D)); const k = Math.max(4, Math.round(n / .2)); for (let i = 0; i <= k; i++) b.push(box(.05, .016, w * 2, D, x0 + n * i / k, Y, 0));
  const t = n * (small ? .44 : .56), tx = x0 + .06 + t / 2; b.push(box(t, .19, w * 1.5, '#b89a6a', tx, Y + .11, -w * .2), box(t + .03, .03, w * 1.54, '#3a3a36', tx, Y + .215, -w * .2)); for (const q of [-.28, .28]) b.push(box(.045, .2, w * 1.55, D, tx + t * q, Y + .113, -w * .2));
  b.push(box(t * .8, .07, w * .3, '#e2661c', tx, Y + .05, w * .78)); const cx = x0 + .06 + t + (n - t - .1) * .42; for (const [z, c] of [[-w * .5, '#a3201a'], [0, '#5b6440']]) b.push(box(.2, .26, w * .36, c, cx, Y + .14, z), box(.07, .04, .04, D, cx, Y + .285, z));
  b.push(box(.07, .09, w * 1.8, D, x1 + .02, Y + .07, 0)); lamp.push(box(.02, .055, w * 1.7, '#fff', x1 + .06, Y + .07, 0));
}
function yugo(L) {
  const C = L.c, dark = shade(C, .47), D = '#1b1b1f', b = [], lamp = [], tail = [];
  const body = shell({ deck: [[-1.76, .74], [-1.72, .86], [-1.6, .9], [.72, .9], [.8, .885], [1.62, .80], [1.73, .75], [1.76, .64]], width: [[-1.76, .70], [-1.66, .765], [-1.2, .78], [1.1, .78], [1.62, .755], [1.76, .70]], sill: [[-1.76, .34], [-1.6, .27], [1.6, .25], [1.76, .32]], arches: [[1.13, .3, .345], [-1.05, .3, .345]], bulge: .02 }, C); b.push(body);
  // cabin
  b.push(taper([-1.66, .80, .715, .88], [-1.27, .24, .59, 1.365], GLASS)); b.push(roof(-1.34, .27, .60, .59, 1.35, .05, C));
  const S = (xb, xt, k, s) => [xb + (xt - xb) * k, .885 + .475 * k, s * (.722 - .125 * k)];
  for (const s of [-1, 1]) {
    const post = (a, bb, c, d, col = C, th = .018) => b.push(plate(S(a, c, 0, s), S(bb, d, 0, s), S(bb, d, 1, s), S(a, c, 1, s), th, col));
    post(.72, .81, .19, .26); post(-.30, -.21, -.30, -.23); post(-1.67, -1.30, -1.28, -1.06); post(-.92, -.89, -.90, -.87, D);
    b.push(plate(S(-1.6, -1.2, .0, s), S(.8, .2, .0, s), S(.8, .2, .05, s), S(-1.6, -1.2, .05, s), .02, D));
    b.push(rod([.81, .885, s * .70], [.25, 1.36, s * .585], .028, C), rod([-1.67, .885, s * .70], [-1.28, 1.36, s * .585], .035, C));
    b.push(skin(body, D, .014, [[0, 0, s, .70], [0, 1, 0, .502], [0, -1, 0, -.578], [1, 0, 0, -1.62], [-1, 0, 0, -1.62]]), box(.012, .56, .012, dark, .70, .62, s * .795), box(.012, .56, .012, dark, -.30, .62, s * .797), box(.15, .028, .025, D, -.17, .80, s * .795));
    b.push(box(.09, .10, .17, D, .56, .97, s * .83), box(.012, .075, .13, '#93a4ad', .51, .97, s * .83));
    lamp.push(box(.03, .15, .24, '#fff', 1.765, .66, s * .53)); b.push(box(.03, .15, .09, '#e08a1e', 1.755, .66, s * .70), box(.03, .17, .07, '#e08a1e', -1.765, .70, s * .67));
    tail.push(box(.03, .17, .22, '#fff', -1.768, .70, s * .51));
    b.push(rod([.80, .93, s * .32 - .1], [.60, 1.06, s * .32 + .22], .008, D, 4), box(.5, .012, .3, shade(C, .82), 1.25, .872, s * .36, 0, 0, -.1));
  }
  b.push(box(.035, .17, .84, D, 1.76, .66, 0)); for (let i = 0; i < 4; i++) b.push(box(.02, .012, .82, '#55565c', 1.782, .60 + i * .04, 0)); b.push(box(.02, .07, .07, CHR, 1.79, .66, 0));
  b.push(box(.13, .13, 1.58, D, 1.80, .42, 0), box(.13, .13, 1.58, D, -1.80, .44, 0), box(.02, .10, .42, '#eef0f0', -1.785, .62, 0), box(.02, .09, .40, '#eef0f0', 1.872, .42, 0), box(.022, .05, .30, '#20242c', 1.873, .42, 0), box(.022, .055, .32, '#20242c', -1.787, .62, 0));
  for (let i = 0; i < 5; i++) b.push(box(.035, .012, .42, dark, .92 + i * .055, .915 - i * .004, 0, 0, 0, -.1)); // bonnet vents
  b.push(rod([.12, 1.4, -.4], [-.25, 1.95, -.4], .007, D, 4), cyl(.035, .035, .3, '#77777c', -1.78, .27, .42, 0, 0, Math.PI / 2));
  // holiday roof rack, as every Yugo on the coast had
  if (L.g) {
    for (const x of [-.95, -.15]) b.push(rod([x, 1.47, -.55], [x, 1.47, .55], .016, CHR), rod([x, 1.36, -.55], [x, 1.47, -.55], .014, CHR), rod([x, 1.36, .55], [x, 1.47, .55], .014, CHR));
    for (const z of [-.5, -.17, .17, .5]) b.push(rod([-1.05, 1.485, z], [-.02, 1.485, z], .012, CHR));
    b.push(box(.62, .2, .42, '#7a4a26', -.62, 1.6, -.22), box(.64, .205, .05, '#c99a55', -.62, 1.6, -.32), box(.64, .205, .05, '#c99a55', -.62, 1.6, -.12), box(.5, .15, .34, '#2f6f8f', -.52, 1.57, .27), box(.06, .03, .14, D, -.29, 1.62, -.22));
  }
  return { b, lamp, tail, scale: 1.18, wheels: [[1.13, .3, .68, .3, .19], [-1.05, .3, .68, .3, .19]], rim: '#c9cbce', style: 'steel' };
}
function scorpion(L) {
  const C = L.c, D = '#26272c', b = [], lamp = [], tail = [];
  b.push(prism([[-1.3, .42], [1.15, .36], [1.95, .56], [1.9, .68], [.95, .86], [.5, .8], [-1.2, .8]], 1.05, C, .06));
  b.push(prism([[-.75, .8], [.55, .8], [.45, .9], [-.7, .95]], .96, D, .03));
  b.push(box(1.1, .02, .26, '#fff', 1.2, .815, 0, 0, 0, -.2));
  const t = (a, c) => { b.push(rod(a, c, .04, D), rod([a[0], a[1], -a[2]], [c[0], c[1], -c[2]], .04, D)); };
  t([.75, .8, .5], [.2, 1.62, .46]); t([.2, 1.62, .46], [-.75, 1.62, .46]); t([-.75, 1.62, .46], [-1.75, .85, .5]); t([-.75, 1.62, .46], [-.8, .7, .52]); t([1.0, .5, .55], [-1.0, .5, .72]); t([-1.0, .5, .72], [-1.75, .85, .5]); t([.2, 1.62, .46], [-.8, 1.1, .5]);
  for (const x of [.2, -.75, -1.75]) b.push(rod([x, x < -1 ? .85 : 1.62, -.5], [x, x < -1 ? .85 : 1.62, .5], .04, D));
  b.push(prism([[-.72, 1.63], [.16, 1.63], [.14, 1.68], [-.7, 1.68]], .9, C, .01));
  for (const s of [-1, 1]) {
    b.push(box(.5, .5, .4, BLK, -.42, 1.05, s * .25, 0, 0, .15), box(.5, .12, .4, BLK, -.12, .9, s * .25));
    b.push(rod([1.35, .5, s * .4], [1.4, .4, s * .95], .045, CHR), rod([-1.35, .55, s * .4], [-1.35, .46, s * .95], .06, CHR), rod([1.35, .5, s * .82], [1.1, .95, s * .45], .05, '#ffd23c'), rod([-1.35, .5, s * .85], [-1.0, 1.15, s * .5], .06, '#ffd23c'));
    lamp.push(cyl(.11, .11, .1, '#fff', .32, 1.76, s * .3, 0, 0, Math.PI / 2), cyl(.1, .1, .08, '#fff', 1.95, .68, s * .28, 0, 0, Math.PI / 2));
    tail.push(box(.05, .1, .16, '#fff', -1.78, .86, s * .42));
    b.push(rod([-1.5, .9, s * .2], [-2.0, 1.15, s * .22], .06, CHR));
  }
  b.push(box(.6, .42, .6, '#8d9096', -1.35, .92, 0), box(.36, .16, .4, C, -1.35, 1.2, 0));
  b.push(paint(at(new THREE.SphereGeometry(.18, 12, 8), -.32, 1.33, -.25), '#f3f1e8'), box(.3, .36, .36, '#2c63b8', -.36, 1.05, -.25));
  b.push(rod([-1.7, .85, 0], [-1.95, 2.3, 0], .012, D), box(.34, .2, .01, '#ffd23c', -1.8, 2.22, 0));
  if (L.g) gear(b, lamp, -.70, .12, 1.68, .42, 1);
  return { b, lamp, tail, wheels: [[1.4, .4, .98, .4, .26], [-1.35, .5, 1.0, .5, .42]], rim: '#ffd23c' };
}
// Early-2000s Opel family: rounded nose, swept lamps, chrome bar in the grille
function opel(o) {
  const { C, seam, nose: N, tail: R, cab: K, wx, wr, hw } = o, D = '#1a1b1f', b = [], lamp = [], tail = [];
  const body = shell({ deck: o.deck, width: [[R, hw * .84], [R + .14, hw * .97], [R + .6, hw], [N - .9, hw], [N - .3, hw * .94], [N - .08, hw * .80], [N, hw * .64]], sill: [[R, .36], [R + .2, .25], [N - .2, .23], [N, .30]], arches: wx.map(x => [x, wr + .01, wr + .055]), bulge: .035, crown: .045 }, C); b.push(body);
  // |z| from a to b on side s, height y0..y1, plus any further planes
  const on = (list, c, off, s, a, q, y0, y1, ...more) => list.push(skin(body, c, off, [[0, 0, s, a], [0, 0, -s, -q], [0, 1, 0, y0], [0, -1, 0, -y1], ...more])), front = x => [1, 0, 0, x], back = x => [-1, 0, 0, -x];
  b.push(taper([K.b0, K.b1, K.wb, K.y - .015], [K.t0, K.t1, K.wt, K.h], GLASS)); b.push(roof(K.t0 - .07, K.t1 + .05, K.wt + .008, K.wt, K.h - .015, .06, C));
  const S = (xb, xt, k, s) => [xb + (xt - xb) * k, K.y + (K.h - K.y) * k, s * (K.wb + .008 + (K.wt - K.wb) * k)];
  for (const s of [-1, 1]) {
    for (const [a, q, c, d, dark] of o.posts) b.push(plate(S(a, c, 0, s), S(q, d, 0, s), S(q, d, 1, s), S(a, c, 1, s), .018, dark ? D : C));
    b.push(rod([K.b1 + .01, K.y, s * (K.wb - .01)], [K.t1 + .02, K.h, s * (K.wt - .005)], .032, C), rod([K.b0, K.y, s * (K.wb - .015)], [K.t0, K.h, s * (K.wt - .005)], .042, C));
    b.push(plate(S(K.b0 + .1, K.t0 + .05, 0, s), S(K.b1, K.t1, 0, s), S(K.b1, K.t1, .045, s), S(K.b0 + .1, K.t0 + .05, .045, s), .021, D));
    b.push(box(wx[0] - wx[1] - wr * 2 - .2, .06, .025, seam, (wx[0] + wx[1]) / 2, .56, s * (hw + .032)), box(wx[0] - wx[1] - wr * 2 - .1, .05, .06, D, (wx[0] + wx[1]) / 2, .25, s * (hw - .01)));
    for (const x of o.doors) on(b, seam, .004, s, hw * .7, 2, .31, K.y - .012, front(x - .006), back(x + .006)); on(b, seam, .004, s, hw * .7, 2, .305, .317, front(Math.min(...o.doors)), back(o.doors[0])); for (const x of o.handles) b.push(box(.17, .035, .035, C, x, K.y - .13, s * (hw + .022)), box(.17, .012, .02, seam, x, K.y - .155, s * (hw + .03)));
    b.push(paint(at(new THREE.SphereGeometry(.1, 10, 8).scale(.8, .75, 1.15), K.b1 - .2, K.y + .09, s * (hw + .1)), C), box(.012, .10, .15, '#93a4ad', K.b1 - .285, K.y + .09, s * (hw + .1)));
    if (o.mz) { const y = o.lampY, e = hw * .93; // late-80s square lamps, side skirts, arch lips, twin pipes
      on(b, D, .006, s, hw * .36, 2, y - .02, y + .135, front(N - .47)); on(lamp, '#fff', .012, s, hw * .39, hw * .94, y, y + .12, front(N - .24)); on(b, '#e79a2c', .012, s, hw * .60, 2, y, y + .12, front(N - .45), back(N - .25));
      b.push(box(wx[0] - wx[1] - wr * 2 - .1, .12, .10, D, (wx[0] + wx[1]) / 2, .22, s * (hw + .02))); for (const x of wx) b.push(paint(at(new THREE.TorusGeometry(wr + .06, .035, 6, 18, Math.PI), x, wr + .01, s * (hw + .015)), C));
      b.push(cyl(.06, .06, .22, CHR, R - .02, .27, s * .36, 0, 0, Math.PI / 2, 14), cyl(.045, .045, .225, D, R - .023, .27, s * .36, 0, 0, Math.PI / 2, 14), plate([K.t0 - .62, 1.0, s * .60], [K.t0 - .40, 1.0, s * .60], [K.t0 - .50, 1.24, s * .60], [K.t0 - .72, 1.24, s * .60], .03, D), box(.36, .16, .03, D, K.t0 - .60, 1.27, s * .78));
      b.push(box(.42, .02, .26, D, 1.35, .905, s * .34, 0, 0, -.13)); for (let i = 0; i < 3; i++) b.push(box(.03, .03, .24, seam, 1.24 + i * .11, .925 - i * .014, s * .34, 0, 0, .3)); }
    // headlamps cut from the body skin: black housing, clear lens, amber corner
    const y = o.lampY; if (!o.mz) { const y0 = y + .012, y1 = y + (o.bmw ? .135 : .15), z0 = hw * (o.bmw ? .37 : .47), lean = o.bmw ? .12 : .30, L = Math.hypot(1, lean); // the inner edge leans outwards towards the bonnet
      const edge = d => [0, -lean / L, s / L, (z0 + d - lean * y0) / L]; on(b, '#15171a', .005, s, 0, 2, y0 - .014, y1 + .014, front(N - .50), edge(-.014)); on(lamp, '#fff', .011, s, 0, 2, y0, y1, front(N - .335), edge(0)); on(b, '#e79a2c', .011, s, 0, 2, y0, y1, front(N - .48), back(N - .345)); }
    // bonnet edge, bumper line and boot edge
    on(b, seam, .004, s, hw * .795, hw * .81, y + .10, 2, front(K.b1 + .06), back(N - .16)); on(b, seam, .004, s, 0, 2, .515, .527, front(N - .62)); on(b, seam, .004, s, 0, 2, .515, .527, back(R + .55)); on(b, seam, .004, s, hw * .795, hw * .81, .60, 2, back(K.b0 + .02));
    on(b, '#15171a', .005, s, hw * .60, hw * .86, .345, .455, front(N - .4)); on(lamp, '#fff', .011, s, hw * .63, hw * .75, .36, .44, front(N - .4)); on(b, '#121316', .005, s, 0, hw * .52, .335, o.mz ? .44 : .425, front(N - .4)); for (const h of [.36, .39]) on(b, '#3a3c41', .010, s, 0, hw * .50, h, h + .008, front(N - .4));
    const [ty0, ty1, tz] = o.tailLamp, tx = R + (o.bmw ? .30 : .24), top = Math.min(ty1, K.y - .02); if (!o.mz) { on(b, '#15171a', .004, s, tz - .012, 2, ty0 - .012, top + .012, back(tx + .012)); on(tail, '#fff', .010, s, tz, 2, ty0, top, back(tx)); }
    if (o.rails) { const q = (k, i, o2) => [K.b0 + (K.t0 - K.b0) * k + i, K.y + (K.h - K.y) * k, s * (K.wb + (K.wt - K.wb) * k + o2)]; tail.push(plate(q(.03, -.03, -.13), q(.03, -.03, .012), q(.62, -.03, .012), q(.62, -.03, -.10), .02, '#fff'), plate(q(.03, -.03, .014), q(.03, .10, .014), q(.62, .07, .014), q(.62, -.03, .014), .014, '#fff')); }
    b.push(rod([K.b1 + .015, K.y + .012, 0], [K.b1 + .01, K.y + .012, s * (K.wb - .03)], .014, D, 6), rod([K.t1 + .03, K.h + .004, 0], [K.t1 + .025, K.h + .002, s * (K.wt - .02)], .012, D, 6)); // windscreen seals
    b.push(rod([K.b1 + .07, K.y + .03, s * .38 - .16], [K.b1 - .16, K.y + .16, s * .38 + .16], .009, D, 4));
    if (o.rails) { b.push(rod([K.t0 + .1, K.h + .1, s * (K.wt - .06)], [K.t1 - .1, K.h + .1, s * (K.wt - .06)], .022, '#2a2c30')); for (const x of [K.t0 + .1, (K.t0 + K.t1) / 2, K.t1 - .1]) b.push(rod([x, K.h + .02, s * (K.wt - .06)], [x, K.h + .1, s * (K.wt - .06)], .02, '#2a2c30')); }
  }
  if (o.bmw) { // kidneys, boot lines, Hofmeister kink
    const y = o.lampY + .07; for (const s of [-1, 1]) { b.push(plate([N - .02, y - .075, s * .035], [N - .035, y - .07, s * .25], [N - .10, y + .075, s * .26], [N - .085, y + .085, s * .03], .035, CHR), plate([N - .005, y - .055, s * .055], [N - .02, y - .05, s * .228], [N - .082, y + .06, s * .236], [N - .07, y + .066, s * .05], .032, D)); for (let i = 0; i < 5; i++) b.push(rod([N + .024, y - .05, s * (.075 + i * .034)], [N - .04, y + .06, s * (.075 + i * .036)], .006, CHR, 4));
      b.push(box(.5, .008, .012, seam, R + .32, 1.0, s * .66));  }
    b.push(cyl(.04, .04, .014, '#2f6fc4', N - .15, y + .125, 0, 0, 0, -.25, 14), cyl(.04, .04, .014, '#2f6fc4', R - .005, .90, 0, 0, 0, Math.PI / 2, 14), box(.012, .05, .2, '#55585e', R - .02, .90, .5), box(.012, .008, 1.24, seam, R + .01, .985, 0), box(.012, .01, 1.36, seam, K.b1 + .13, K.y + .035, 0));
  } else if (o.mz) {
    const y = o.lampY; b.push(plate([N + .012, y + .01, -hw * .40], [N + .012, y + .01, hw * .40], [N - .035, y + .12, hw * .40], [N - .035, y + .12, -hw * .40], .03, D), box(.03, .05, .15, CHR, N + .025, y + .07, 0));
    b.push(box(.30, .025, 1.46, '#0d0d0f', N - .15, .215, 0), box(.03, .07, .60, '#a9adb0', N + .004, .385, 0)); // splitter + intercooler
    for (const s of [-1, 1]) { on(b, '#15171a', .004, s, 0, 2, .725, .885, back(R + .26)); on(tail, '#fff', .010, s, .012, 2, .74, .80, back(R + .24)); on(tail, '#fff', .010, s, .012, 2, .812, .87, back(R + .24)); } b.push( box(.32, .03, 1.60, C, K.t0 - .60, 1.265, 0, 0, 0, .12), box(.30, .12, 1.3, D, R + .08, .24, 0)); // full-width lamps, wing, diffuser
    b.push(box(.30, .09, .42, C, 1.0, .985, 0, 0, 0, -.08), box(.02, .06, .36, D, 1.155, .985, 0), box(.012, .008, 1.26, seam, R + .02, .985, 0));
  } else b.push(plate([N - .02, o.lampY + .0, -.33], [N - .02, o.lampY + .0, .33], [N - .11, o.lampY + .13, .36], [N - .11, o.lampY + .13, -.36], .03, D), box(.035, .035, .70, CHR, N - .03, o.lampY + .075, 0), paint(at(new THREE.TorusGeometry(.055, .012, 6, 18), N + .0, o.lampY + .075, 0, 0, Math.PI / 2, 0), CHR));
  b.push(box(.09, .06, hw * 1.72, seam, R + .02, .52, 0), box(.02, .10, .46, '#eef0f0', N + .012, .46, 0), box(.022, .055, .34, '#20242c', N + .013, .46, 0), box(.02, .10, .46, '#eef0f0', R - .02, o.plateY, 0), box(.022, .055, .34, '#20242c', R - .021, o.plateY, 0));
  b.push(rod([K.t0 + .25, K.h + .05, 0], [K.t0 - .05, K.h + .32, 0], .01, D, 4), cyl(.032, .032, .16, '#8b8d92', R + .05, .325, .42, 0, 0, Math.PI / 2, 12), cyl(.025, .025, .162, '#0c0c0e', R + .049, .325, .42, 0, 0, Math.PI / 2, 10), box(.16, .09, hw * 1.2, D, R + .12, .335, 0));
  if (o.spoiler) b.push(box(.2, .03, K.wt * 1.75, C, K.t0 - .12, K.h + .015, 0, 0, 0, .1));
  if (o.g) gear(b, lamp, K.t0, K.t1 + .06, K.h + .045, K.wt - .04);
  return { b, lamp, tail, scale: o.scale, wheels: wx.map(x => [x, wr + .005, hw - .09, wr, .21]), rim: o.mz ? '#e8e9ea' : '#c3c7cb', style: 'road', spokes: o.spokes };
}
const astra = L => opel({ C: L.c, g: L.g, spokes: [5, .74, 1], seam: shade(L.c, .5), scale: 1.1, nose: 2.05, tail: -2.03, hw: .84, wx: [1.31, -1.28], wr: .315, lampY: .60,
  deck: [[-2.03, .60], [-2.0, .84], [-1.92, .93], [-1.6, .955], [.95, .95], [1.1, .925], [1.6, .84], [1.9, .75], [2.05, .60]],
  cab: { b0: -1.86, b1: 1.08, t0: -1.32, t1: .26, wb: .775, wt: .60, y: .945, h: 1.415 }, posts: [[.98, 1.09, .19, .28], [-.16, -.07, -.18, -.10, 1], [-1.12, -1.03, -1.02, -.95, 1], [-1.86, -1.36, -1.33, -1.12]], doors: [.86, -.12, -.98], handles: [.06, -.86], tailLamp: [.68, .92, .52], tailLean: .06, plateY: .72, spoiler: 1 });
const zafira = L => opel({ C: L.c, g: L.g, spokes: [7, .70], seam: shade(L.c, .5), scale: 1.1, nose: 2.15, tail: -2.17, hw: .865, wx: [1.40, -1.30], wr: .32, lampY: .64,
  deck: [[-2.17, .60], [-2.15, .90], [-2.08, 1.0], [-1.7, 1.02], [1.08, 1.0], [1.25, .97], [1.7, .88], [2.0, .78], [2.15, .62]],
  cab: { b0: -2.08, b1: 1.26, t0: -1.86, t1: .36, wb: .80, wt: .655, y: 1.0, h: 1.62 }, posts: [[1.16, 1.27, .29, .38], [.80, .86, .22, .27, 1], [-.12, -.03, -.13, -.05, 1], [-1.06, -.97, -1.02, -.94, 1], [-2.08, -1.84, -1.86, -1.68]], doors: [.94, -.08, -.99], handles: [.10, -.86], tailLamp: [.86, 1.32, .60], tailLean: .05, plateY: .82, rails: 1 });
const bmw = L => opel({ C: L.c, g: L.g, spokes: [10, .62], seam: shade(L.c, .5), scale: 1.08, bmw: 1, nose: 2.24, tail: -2.22, hw: .855, wx: [1.45, -1.27], wr: .325, lampY: .62,
  deck: [[-2.22, .66], [-2.19, .95], [-2.1, 1.0], [-1.6, 1.005], [-1.3, .985], [.85, .965], [1.0, .945], [1.7, .87], [2.08, .79], [2.24, .64]],
  cab: { b0: -1.66, b1: .98, t0: -1.0, t1: .10, wb: .765, wt: .575, y: .975, h: 1.41 }, posts: [[.88, .99, .03, .12], [-.27, -.18, -.28, -.20, 1], [-1.66, -1.08, -1.0, -.90]], doors: [.80, -.22, -1.0], handles: [-.02, -.84], tailLamp: [.72, .92, .58], tailLean: .03, plateY: .76 });
const mazda = L => opel({ C: L.c, g: L.g, spokes: [6, .76, 1], seam: shade(L.c, .5), scale: 1.09, mz: 1, nose: 2.24, tail: -2.2, hw: .86, wx: [1.36, -1.22], wr: .335, lampY: .62,
  deck: [[-2.2, .62], [-2.18, .93], [-2.1, .975], [-1.5, .985], [-1.2, .965], [.85, .945], [1.0, .925], [1.7, .85], [2.1, .78], [2.2, .74], [2.24, .60]],
  cab: { b0: -1.72, b1: 1.0, t0: -.86, t1: .06, wb: .765, wt: .565, y: .955, h: 1.335 }, posts: [[.90, 1.01, -.01, .08], [-.52, -.42, -.50, -.42], [-1.72, -1.24, -.86, -.80]], doors: [.80, -.52], handles: [-.36], tailLamp: [.74, .87, .60], tailLean: .02, plateY: .60 });
function ml550(L) {
  const C = L.c, D = '#17181b', T = '#b89a6a', O = '#e2661c', b = [], lamp = [], tail = [];
  const body = shell({ deck: [[-2.36, 1.02], [-2.32, 1.24], [-2.2, 1.29], [.9, 1.29], [1.02, 1.265], [1.9, 1.2], [2.22, 1.12], [2.34, 1.0], [2.38, .86]], width: [[-2.36, .82], [-2.2, .92], [-1.4, .96], [1.4, .96], [2.0, .92], [2.25, .84], [2.38, .72]], sill: [[-2.36, .66], [-2.1, .56], [2.1, .56], [2.38, .66]], arches: [[1.47, .47, .56], [-1.44, .47, .56]], bulge: .035, belt: .5 }, C); b.push(body);
  b.push(taper([-2.28, 1.02, .885, 1.27], [-1.98, .22, .745, 1.84], GLASS)); b.push(roof(-2.08, .27, .76, .755, 1.82, .055, C));
  const S = (xb, xt, k, s) => [xb + (xt - xb) * k, 1.275 + .565 * k, s * (.893 - .14 * k)];
  for (const s of [-1, 1]) {
    const post = (a, bb, c, d, col = C, th = .02) => b.push(plate(S(a, c, 0, s), S(bb, d, 0, s), S(bb, d, 1, s), S(a, c, 1, s), th, col));
    post(.90, 1.03, .13, .24); post(-.14, -.05, -.16, -.09, D); post(-1.62, -1.12, -1.18, -.92); post(-2.3, -2.2, -2.0, -1.93, D); // the ML's leaning rear pillar
    b.push(rod([1.03, 1.275, s * .875], [.24, 1.83, s * .75], .034, C), plate(S(-2.2, -1.9, 0, s), S(.95, .2, 0, s), S(.95, .2, .05, s), S(-2.2, -1.9, .05, s), .024, CHR));
    for (const x of [1.47, -1.44]) b.push(paint(at(new THREE.TorusGeometry(.585, .06, 6, 18, Math.PI), x, .47, s * .965), D));
    b.push(box(1.62, .07, .2, D, .02, .5, s * 1.02), box(1.7, .06, .03, D, .02, .74, s * .985), box(.014, .62, .012, shade(C, .55), .86, .96, s * .99), box(.014, .62, .012, shade(C, .55), -.12, .96, s * 1.0), box(.014, .62, .012, shade(C, .55), -1.02, .96, s * .995), box(.2, .035, .03, CHR, .02, 1.12, s * .995), box(.2, .035, .03, CHR, -.88, 1.12, s * .995));
    b.push(box(.14, .17, .24, C, .78, 1.42, s * 1.06), box(.014, .13, .19, '#93a4ad', .70, 1.42, s * 1.06));
    { const cut = (c, o, x, z, y0, y1) => skin(body, c, o, [[1, 0, 0, x], [0, 0, s, z], [0, 1, 0, y0], [0, -1, 0, -y1]]); b.push(cut('#15171a', .006, 1.92, .485, .895, 1.125)); lamp.push(cut('#fff', .013, 2.04, .50, .91, 1.11)); b.push(skin(body, '#e79a2c', .013, [[1, 0, 0, 1.935], [-1, 0, 0, -2.03], [0, 0, s, .5], [0, 1, 0, .91], [0, -1, 0, -1.11]])); } tail.push(plate([-2.35, .92, s * .55], [-2.22, .92, s * .93], [-2.22, 1.2, s * .93], [-2.34, 1.2, s * .6], .03, '#fff'));
    for (const x of [-1.85, -.85, .05]) b.push(rod([x, 1.86, s * .7], [x, 1.98, s * .72], .02, D)); b.push(rod([-2.05, 1.99, s * .74], [.42, 1.99, s * .74], .028, D), rod([-2.05, 2.07, s * .76], [.42, 2.07, s * .76], .016, D));
    b.push(cyl(.05, .05, .02, O, 2.43, .66, s * .4, 0, 0, Math.PI / 2, 8));
  }
  // nose: twin-slat grille, bull bar with winch
  b.push(plate([2.36, .84, -.42], [2.36, .84, .42], [2.27, 1.09, .46], [2.27, 1.09, -.46], .02, D)); for (const y of [.91, 1.01]) b.push(box(.05, .045, .84, CHR, 2.40 - (y - .84) * .36, y, 0)); b.push(cyl(.075, .075, .03, CHR, 2.385, .96, 0, 0, 0, 1.25, 16));
  b.push(box(.2, .2, 1.72, D, 2.42, .62, 0), cyl(.08, .08, .5, '#8b8d90', 2.52, .7, 0, Math.PI / 2, 0, 0, 12), rod([2.5, .72, -.48], [2.46, 1.16, -.42], .035, D), rod([2.5, .72, .48], [2.46, 1.16, .42], .035, D), rod([2.46, 1.16, -.42], [2.46, 1.16, .42], .035, D));
  for (const z of [-.24, .24]) lamp.push(cyl(.1, .1, .07, '#fff', 2.52, 1.0, z, 0, 0, Math.PI / 2, 14));
  b.push(box(.95, .02, .5, shade(C, .84), 1.45, 1.265, 0, 0, 0, -.06), box(.2, .16, 1.7, D, -2.42, .64, 0));
  b.push(box(.03, .11, .44, '#eef0f0', -2.53, .78, -.45), box(.034, .06, .34, '#20242c', -2.532, .78, -.45));
  if (L.g) { // roof: slats, tent, boards, cans, light bar, awning
    for (let i = 0; i < 9; i++) b.push(box(.07, .02, 1.46, D, -1.98 + i * .29, 1.995, 0));
    b.push(box(1.32, .24, 1.2, T, -1.28, 2.14, .06), box(1.36, .035, 1.24, '#3a3a36', -1.28, 2.27, .06), box(1.38, .05, .05, D, -1.28, 2.14, -.32), box(1.38, .05, .05, D, -1.28, 2.14, .44));
    b.push(box(1.0, .1, .26, O, -.05, 2.06, -.55), box(.96, .03, .2, '#b84c10', -.05, 2.12, -.55)); for (const z of [.12, .40]) b.push(box(.34, .3, .2, z < .3 ? '#a3201a' : '#5b6440', -.32, 2.16, z), box(.1, .05, .05, D, -.32, 2.33, z));
    b.push(cyl(.27, .27, .16, RUB, .1, 2.09, .2, 0, 0, 0, 18), cyl(.15, .15, .18, '#a9adb0', .1, 2.09, .2, 0, 0, 0, 14));
    b.push(cyl(.085, .085, 2.1, '#3d423a', -.95, 1.98, .9, 0, 0, Math.PI / 2, 10), box(.09, .11, 1.3, D, .43, 2.06, 0)); lamp.push(box(.02, .07, 1.2, '#fff', .48, 2.06, 0));
    b.push(rod([1.05, 1.25, -.97], [.98, 1.42, -.97], .045, D, 8), rod([.98, 1.42, -.97], [.32, 1.95, -.83], .045, D, 8), box(.16, .16, .11, D, .3, 2.0, -.83));
    b.push(at(tyre(.43, .25, true), -2.55, 1.18, .28, 0, Math.PI / 2, 0), cyl(.25, .25, .27, '#a9adb0', -2.555, 1.18, .28, 0, 0, Math.PI / 2, 14));
    for (const z of [-.72, -.42]) b.push(rod([-2.42, .75, z], [-2.2, 1.95, z], .022, D)); for (let i = 0; i < 5; i++) b.push(rod([-2.4 + i * .045, .9 + i * .24, -.72], [-2.4 + i * .045, .9 + i * .24, -.42], .018, D));
    b.push(rod([1.9, 1.2, .8], [1.8, 2.5, .8], .012, D, 4));
  }
  return { b, lamp, tail, scale: 1.05, wheels: [[1.47, .47, .86, .47, .3], [-1.44, .47, .86, .47, .3]], rim: '#a9adb0' };
}
function explorer(L) {
  const C = L.c, D = '#1b1c1f', G = '#4b4f45', W = '#e6dcc0', b = [], lamp = [], tail = [];
  b.push(box(7.5, .24, .95, D, -.15, 1.02, 0)); for (const x of [2.55, -1.35, -2.8]) b.push(cyl(.1, .1, 1.9, '#33353a', x, .66, 0, Math.PI / 2, 0, 0), cyl(.24, .24, .4, '#33353a', x, .66, 0, Math.PI / 2, 0, 0, 12));
  // cab-over cab
  b.push(shell({ deck: [[1.55, 2.02], [3.48, 2.02], [3.62, 1.96], [3.70, 1.5]], width: [[1.55, 1.14], [3.4, 1.14], [3.62, 1.08], [3.70, 1.02]], sill: [[1.55, 1.0], [3.7, .82]], arches: [[2.55, .66, .80]], bulge: .02, crown: .01 }, C));
  b.push(taper([1.62, 3.56, 1.10, 2.0], [1.66, 3.28, 1.02, 2.78], GLASS)); b.push(roof(1.52, 3.36, 1.05, 1.04, 2.76, .14, C), box(.12, .86, 2.1, C, 1.60, 2.38, 0));
  const S = (x0, x1, k, s) => [x0 + (x1 - x0) * k, 2.0 + .78 * k, s * (1.108 - .08 * k)];
  for (const s of [-1, 1]) {
    const post = (a, q, c, d) => b.push(plate(S(a, c, 0, s), S(q, d, 0, s), S(q, d, 1, s), S(a, c, 1, s), .02, C)); post(1.56, 2.12, 1.6, 2.12); post(3.42, 3.57, 3.15, 3.29); b.push(rod([3.58, 2.0, s * 1.08], [3.30, 2.78, s * 1.0], .05, C));
    b.push(box(.016, 1.0, .014, shade(C, .6), 2.14, 1.52, s * 1.155), box(.2, .05, .04, D, 2.3, 1.86, s * 1.165), box(.10, .46, .24, D, 3.42, 2.38, s * 1.36), rod([3.4, 2.6, s * 1.05], [3.42, 2.55, s * 1.3], .025, D));
    b.push(paint(at(new THREE.TorusGeometry(.82, .075, 6, 18, Math.PI), 2.55, .66, s * 1.12), D)); for (const x of [-1.35, -2.8]) b.push(paint(at(new THREE.TorusGeometry(.74, .07, 6, 18, Math.PI), x, .66, s * 1.12), D));
    lamp.push(box(.05, .2, .34, '#fff', 3.735, 1.02, s * .80)); b.push(box(.05, .07, .34, '#e79a2c', 3.735, 1.17, s * .80), box(.12, .34, .46, D, 3.68, 1.05, s * .80)); tail.push(box(.05, .14, .36, '#fff', -3.98, 1.06, s * .9));
    // side lockers, fuel tank, tent-style windows
    b.push(box(1.0, .62, .42, G, .35, .86, s * .92), box(1.0, .015, .43, D, .35, 1.0, s * .925), box(.05, .1, .03, CHR, .35, .92, s * 1.14));
    for (const [x, w] of s > 0 ? [[-.1, .85], [-2.9, .95]] : [[-.3, .95], [-1.7, .8], [-3.0, .8]]) b.push(box(w + .12, .62, .03, D, x, 2.52, s * 1.262), box(w, .5, .035, GLASS, x, 2.52, s * 1.272), box(w + .16, .05, .16, D, x, 2.86, s * 1.31));
    b.push(box(5.2, .05, .04, G, -1.28, 1.62, s * 1.262), box(5.2, .05, .04, G, -1.28, 3.26, s * 1.262));
    lamp.push(cyl(.1, .1, .08, '#fff', 3.42, 3.06, s * .72, 0, 0, Math.PI / 2, 12), cyl(.1, .1, .08, '#fff', 3.42, 3.06, s * .26, 0, 0, Math.PI / 2, 12));
  }
  // nose: grille with ring emblem, bull bar, winch
  b.push(box(.05, .62, 1.1, D, 3.69, 1.52, 0)); for (let i = 0; i < 4; i++) b.push(box(.05, .035, 1.06, '#9b9d9f', 3.72, 1.30 + i * .15, 0)); b.push(paint(at(new THREE.TorusGeometry(.15, .02, 6, 24), 3.755, 1.53, 0, 0, Math.PI / 2, 0), CHR)); for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + i * 2.0944; b.push(rod([3.757, 1.53, 0], [3.757, 1.53 + Math.sin(a) * .15, Math.cos(a) * .15], .012, CHR, 4)); }
  b.push(box(.3, .32, 2.3, D, 3.78, .76, 0), cyl(.1, .1, .6, '#8b8d90', 3.95, .82, 0, Math.PI / 2, 0, 0, 12)); for (const z of [-.95, -.4, .4, .95]) b.push(rod([3.92, .85, z], [3.88, 1.42, z * .97], .035, D)); b.push(rod([3.88, 1.42, -.92], [3.88, 1.42, .92], .04, D), rod([3.9, 1.12, -.93], [3.9, 1.12, .93], .03, D));
  b.push(box(.03, .05, 1.7, shade(C, .6), 3.5, 2.03, 0)); for (const z of [-.45, .35]) b.push(rod([3.62, 2.04, z], [3.45, 2.42, z + .3], .014, D, 4));
  // cab roof rack with spare and cans
  if (L.g) { for (let i = 0; i < 6; i++) b.push(box(.06, .03, 1.9, D, 1.85 + i * .28, 3.0, 0)); for (const s of [-1, 1]) b.push(rod([1.75, 3.08, s * .96], [3.4, 3.08, s * .96], .03, D)); b.push(cyl(.5, .5, .3, RUB, 2.3, 3.18, -.3, 0, 0, 0, 20), cyl(.27, .27, .32, '#a9adb0', 2.3, 3.18, -.3, 0, 0, 0, 14)); for (const z of [.42, .68]) b.push(box(.4, .36, .2, z < .5 ? '#a3201a' : '#5b6440', 2.3, 3.2, z)); }
  // living box with bevelled roof edge
  b.push(prism([[-3.95, 1.24], [1.36, 1.24], [1.36, 3.18], [1.16, 3.42], [-3.8, 3.42], [-3.95, 3.26]], 2.5, W, .05), box(.1, 1.7, 1.2, D, 1.44, 2.2, 0));
  b.push(box(.92, 1.72, .03, '#d4c8a6', -1.45, 2.2, 1.262), box(.5, .42, .035, GLASS, -1.45, 2.68, 1.272), box(.05, .16, .05, CHR, -1.1, 2.12, 1.285), box(.8, .05, .5, D, -1.45, 1.2, 1.45), box(.8, .05, .4, D, -1.45, .82, 1.62), rod([-1.8, 1.2, 1.3], [-1.8, .8, 1.75], .02, D), rod([-1.1, 1.2, 1.3], [-1.1, .8, 1.75], .02, D));
  // roof: solar panels, hatches, boards, awning
  for (const [x, z] of [[-3.05, -.58], [-3.05, .58], [-1.75, -.58], [-1.75, .58]]) { b.push(box(1.22, .05, 1.06, '#b9bec2', x, 3.48, z), box(1.16, .055, 1.0, '#12264a', x, 3.485, z)); for (const q of [-.29, 0, .29]) b.push(box(.012, .058, 1.0, '#5a6f96', x + q, 3.486, z)); b.push(box(1.16, .058, .012, '#5a6f96', x, 3.486, z)); }
  b.push(box(.75, .14, .75, '#dfe3e4', -.55, 3.5, -.5), box(.6, .15, .6, '#8fa3ad', -.55, 3.51, -.5), box(.8, .22, .6, '#f1efe6', .5, 3.54, .45), box(.5, .02, .4, D, .5, 3.66, .45)); if (L.g) for (const z of [.35, .68]) b.push(box(1.1, .06, .26, '#e2661c', -.5, 3.47, z));
  if (L.g) b.push(cyl(.1, .1, 3.6, G, -1.0, 3.34, 1.33, 0, 0, Math.PI / 2, 10));
  // tail: spares, ladder
  if (L.g) for (const z of [-.62, .55]) b.push(at(tyre(.58, .34, true), -4.16, 1.86, z, 0, Math.PI / 2, 0), cyl(.32, .32, .36, '#a9adb0', -4.17, 1.86, z, 0, 0, Math.PI / 2, 14)); for (const z of [-.15, .1]) b.push(rod([-4.05, 1.2, z], [-4.0, 3.5, z], .025, D)); for (let i = 0; i < 7; i++) b.push(rod([-4.05, 1.35 + i * .3, -.15], [-4.05, 1.35 + i * .3, .1], .018, D));
  b.push(box(.16, .2, 2.3, D, -3.94, .86, 0), box(.03, .12, .46, '#eef0f0', -4.03, .88, 0), cyl(.07, .07, 1.9, D, 1.48, 2.3, -1.12, 0, 0, 0, 10), box(.2, .22, .18, D, 1.5, 3.3, -1.12));
  return { b, lamp, tail, wheels: [[2.55, .66, .98, .66, .42], [-1.35, .66, .98, .66, .42], [-2.8, .66, .98, .66, .42]], rim: '#8d8f86', style: 'offroad', decal: [2.3, .5, -1.9, 1.95, 1.285] };
}
const BUILD = { nomad: yugo, astra, zafira, bmw, mazda, scorpion, atlas: ml550, hauler: explorer };
function decal() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 224; const g = c.getContext('2d'); g.fillStyle = '#3c4038'; g.font = '700 200px "Saira Condensed",sans-serif'; g.textAlign = 'center'; g.fillText('#MrBali83', 512, 178);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// how a car can be changed: c paint, g overland gear on the roof, r rims (0 = its own)
export const STOCK = { nomad: ['#c4120f', 1], astra: ['#1748a8', 0], zafira: ['#8f999f', 0], bmw: ['#eef0ee', 0], mazda: ['#1583d8', 0], scorpion: ['#f0641e', 0], atlas: ['#59646b', 1], hauler: ['#c9b98f', 1] };
export const PAINTS = [['Red', '#b5120f'], ['Orange', '#e2590f'], ['Yellow', '#e8b90c'], ['Green', '#1f5a35'], ['Blue', '#1748a8'], ['Turquoise', '#0f8a92'], ['Purple', '#5a2a86'], ['Sand', '#c2a878'], ['White', '#eef0ee'], ['Silver', '#9aa3a9'], ['Black', '#17181b']];
export const RIMS = [['Original'], ['Five spoke', '#cfd3d6', [5, .74, 1]], ['Multi spoke', '#cfd3d6', [10, .62]], ['Black', '#1d1e22', [7, .70]], ['Gold', '#c79a3c', [6, .62]]];
export const lookOf = (id, l) => ({ c: l && PAINTS.some(p => p[1] === l.c) ? l.c : '', g: l && typeof l.g === 'boolean' ? l.g : !!STOCK[id][1], r: l && RIMS[l.r] ? +l.r : 0 }); // anything unknown becomes the original
export const lookKey = (id, l) => { const q = lookOf(id, l); return id + q.c + (q.g ? '+' : '-') + q.r; };
export function buildCar(id, env, look) {
  const l = lookOf(id, look), m = BUILD[id]({ c: l.c || STOCK[id][0], g: l.g }), dm = m.decal && new THREE.MeshStandardMaterial({ map: decal(), transparent: true, roughness: .6 });
  if (l.r) { m.rim = RIMS[l.r][1]; m.spokes = RIMS[l.r][2]; if (m.style === 'steel') m.style = 'road'; }
  const M = assemble(id, m, env, (r, w) => wheel(r, w, m.rim, m.style, m.spokes), dm); M.top = SETUP[id].h; M.look = lookKey(id, l); return M;
}
buildCar.dims = () => ({ wheels: [[1.33, .354, .80, .354], [-1.24, .354, .80, .354]], x0: -2.1, x1: 2.1, hw: .92 });
