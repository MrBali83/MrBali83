import * as THREE from 'three';
import { box, cyl, prism, taper, rod, merge, paint, at, loft, shell, plate, GLASS } from './geo.js';
const BLK = '#15151a', CHR = '#c9ccd0', RUB = '#17161a';
export const CARS = [
  { id: 'nomad', name: 'Red Yugo', tag: 'Small, stubborn, unbeatable', vmax: 30, acc: 15, grip: 2.7, turn: 2.9, len: 2.1, armor: 1, stats: [.66, .6, .55] },
  { id: 'astra', name: 'Opel Astra', tag: 'Blue 2002 hatchback, quick and neat', vmax: 32, acc: 16, grip: 3.1, turn: 2.8, len: 2.3, armor: .95, stats: [.74, .62, .63] },
  { id: 'zafira', name: 'Opel Zafira', tag: 'Seven seats, one desert', vmax: 30, acc: 14, grip: 3.3, turn: 2.6, len: 2.4, armor: .85, stats: [.66, .54, .67] },
  { id: 'bmw', name: 'BMW 320', tag: 'White 3 Series that likes to slide', vmax: 34, acc: 18, grip: 2.3, turn: 3.0, len: 2.5, armor: .95, stats: [.84, .7, .48] },
  { id: 'mazda', name: 'Mazda 626', tag: 'Tuned petrol coupe, spits flames', vmax: 35, acc: 21, grip: 2.7, turn: 3.0, len: 2.5, armor: 1, stats: [.9, .84, .55] },
  { id: 'scorpion', name: 'Scorpion', tag: 'Light dune buggy, loves jumps', vmax: 36, acc: 24, grip: 2.2, turn: 3.3, len: 2.0, armor: 1.1, stats: [.95, .95, .5] },
  { id: 'atlas', name: 'ML 550', tag: 'Overlander with a V8 and a roof tent', vmax: 33, acc: 19, grip: 4.6, turn: 2.8, len: 2.6, armor: .75, stats: [.8, .75, .95] },
  { id: 'hauler', name: 'Mercedes Explorer', tag: '6x6 expedition camper. The big one', vmax: 28, acc: 12, grip: 3.4, turn: 2.1, len: 4, armor: .5, stats: [.55, .45, .72] },
];
const tyre = (r, w, off) => { const k = off ? .06 : .035, p = [[r * .62, -w / 2], [r - k, -w / 2], [r, -w / 2 + k * 1.3], [r + .006, 0], [r, w / 2 - k * 1.3], [r - k, w / 2], [r * .62, w / 2]].map(q => new THREE.Vector2(...q)); const g = new THREE.LatheGeometry(p, 26); g.rotateX(Math.PI / 2); return paint(g, RUB); };
function wheel(r, w, rim, style) {
  const off = style !== 'steel' && style !== 'road', l = [tyre(r, w, off)], P2 = Math.PI / 2;
  for (const s of [-1, 1]) {
    const z = s * w * .5; l.push(cyl(r * .63, r * .63, .03, BLK, 0, 0, z - s * .05, P2, 0, 0, 20));
    if (style === 'steel') { l.push(cyl(r * .58, r * .62, .05, rim, 0, 0, z - s * .02, P2, 0, 0, 20), cyl(r * .24, r * .28, .05, '#8d8f93', 0, 0, z + s * .015, P2, 0, 0, 14)); for (let i = 0; i < 8; i++) { const a = i * .785; l.push(cyl(r * .06, r * .06, .02, BLK, Math.cos(a) * r * .42, Math.sin(a) * r * .42, z + s * .01, P2, 0, 0, 6)); } }
    else { l.push(paint(at(new THREE.TorusGeometry(r * .6, r * .05, 6, 22), 0, 0, z - s * .005), rim), cyl(r * .15, r * .15, .06, rim, 0, 0, z, P2, 0, 0, 10)); for (let i = 0; i < 5; i++) { const a = i * 1.2566; for (const q of [-.13, .13]) l.push(box(r * .5, r * .09, .035, rim, Math.cos(a + q) * r * .36, Math.sin(a + q) * r * .36, z - s * .005, 0, 0, a + q * .4)); } }
  }
  if (off) for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; for (const s of [-1, 1]) l.push(box(.045, r * .17, w * .42, '#222126', Math.cos(a + s * .07) * r, Math.sin(a + s * .07) * r, s * w * .26, 0, 0, a + s * .07)); }
  return merge(l);
}
// roof skin with soft edges; tables run back to front
const roof = (x0, x1, w0, w1, y, th, c) => { const N = 12; return loft([...Array(N + 1)].map((_, i) => { const t = i / N, x = x0 + (x1 - x0) * t, e = Math.min(1, Math.min(t, 1 - t) * 9 + .35), w = w0 + (w1 - w0) * t, yy = y + .03 * Math.sin(t * Math.PI); return { x, p: [[w * .9, yy - .02], [w + .01, yy], [w, yy + th * .6 * e], [w * .86, yy + th * e], [0, yy + th * e + .025]] }; }), c); };
function yugo() {
  const C = '#c4120f', D = '#1b1b1f', b = [], lamp = [], tail = [];
  b.push(shell({ deck: [[-1.76, .74], [-1.72, .86], [-1.6, .9], [.72, .9], [.8, .885], [1.62, .80], [1.73, .75], [1.76, .64]], width: [[-1.76, .70], [-1.66, .765], [-1.2, .78], [1.1, .78], [1.62, .755], [1.76, .70]], sill: [[-1.76, .34], [-1.6, .27], [1.6, .25], [1.76, .32]], arches: [[1.13, .3, .345], [-1.05, .3, .345]], bulge: .02 }, C));
  // cabin
  b.push(taper([-1.66, .80, .715, .88], [-1.27, .24, .59, 1.365], GLASS)); b.push(roof(-1.34, .27, .60, .59, 1.35, .05, C));
  const S = (xb, xt, k, s) => [xb + (xt - xb) * k, .885 + .475 * k, s * (.722 - .125 * k)];
  for (const s of [-1, 1]) {
    const post = (a, bb, c, d, col = C, th = .018) => b.push(plate(S(a, c, 0, s), S(bb, d, 0, s), S(bb, d, 1, s), S(a, c, 1, s), th, col));
    post(.72, .81, .19, .26); post(-.30, -.21, -.30, -.23); post(-1.67, -1.30, -1.28, -1.06); post(-.92, -.89, -.90, -.87, D);
    b.push(plate(S(-1.6, -1.2, .0, s), S(.8, .2, .0, s), S(.8, .2, .05, s), S(-1.6, -1.2, .05, s), .02, D));
    b.push(rod([.81, .885, s * .70], [.25, 1.36, s * .585], .028, C), rod([-1.67, .885, s * .70], [-1.28, 1.36, s * .585], .035, C));
    b.push(box(3.0, .075, .025, D, -.02, .54, s * .80), box(.012, .56, .012, '#5c0806', .70, .62, s * .795), box(.012, .56, .012, '#5c0806', -.30, .62, s * .797), box(.15, .028, .025, D, -.17, .80, s * .795));
    b.push(box(.09, .10, .17, D, .56, .97, s * .83), box(.012, .075, .13, '#93a4ad', .51, .97, s * .83));
    lamp.push(box(.03, .15, .24, '#fff', 1.765, .66, s * .53)); b.push(box(.03, .15, .09, '#e08a1e', 1.755, .66, s * .70), box(.03, .17, .07, '#e08a1e', -1.765, .70, s * .67));
    tail.push(box(.03, .17, .22, '#fff', -1.768, .70, s * .51));
    b.push(rod([.80, .93, s * .32 - .1], [.60, 1.06, s * .32 + .22], .008, D, 4), box(.5, .012, .3, '#a00d0b', 1.25, .872, s * .36, 0, 0, -.1));
  }
  b.push(box(.035, .17, .84, D, 1.76, .66, 0)); for (let i = 0; i < 4; i++) b.push(box(.02, .012, .82, '#55565c', 1.782, .60 + i * .04, 0)); b.push(box(.02, .07, .07, CHR, 1.79, .66, 0));
  b.push(box(.13, .13, 1.58, D, 1.80, .42, 0), box(.13, .13, 1.58, D, -1.80, .44, 0), box(.02, .10, .42, '#eef0f0', -1.785, .62, 0), box(.02, .09, .40, '#eef0f0', 1.872, .42, 0), box(.022, .05, .30, '#20242c', 1.873, .42, 0), box(.022, .055, .32, '#20242c', -1.787, .62, 0));
  for (let i = 0; i < 5; i++) b.push(box(.035, .012, .42, '#5c0806', .92 + i * .055, .915 - i * .004, 0, 0, 0, -.1)); // bonnet vents
  b.push(rod([.12, 1.4, -.4], [-.25, 1.95, -.4], .007, D, 4), cyl(.035, .035, .3, '#77777c', -1.78, .27, .42, 0, 0, Math.PI / 2));
  // holiday roof rack, as every Yugo on the coast had
  for (const x of [-.95, -.15]) b.push(rod([x, 1.47, -.55], [x, 1.47, .55], .016, CHR), rod([x, 1.36, -.55], [x, 1.47, -.55], .014, CHR), rod([x, 1.36, .55], [x, 1.47, .55], .014, CHR));
  for (const z of [-.5, -.17, .17, .5]) b.push(rod([-1.05, 1.485, z], [-.02, 1.485, z], .012, CHR));
  b.push(box(.62, .2, .42, '#7a4a26', -.62, 1.6, -.22), box(.64, .205, .05, '#c99a55', -.62, 1.6, -.32), box(.64, .205, .05, '#c99a55', -.62, 1.6, -.12), box(.5, .15, .34, '#2f6f8f', -.52, 1.57, .27), box(.06, .03, .14, D, -.29, 1.62, -.22));
  return { b, lamp, tail, scale: 1.18, wheels: [[1.13, .3, .68, .3, .19], [-1.05, .3, .68, .3, .19]], rim: '#c9cbce', style: 'steel' };
}
function scorpion() {
  const C = '#f0641e', D = '#26272c', b = [], lamp = [], tail = [];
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
  return { b, lamp, tail, wheels: [[1.4, .4, .98, .4, .26], [-1.35, .5, 1.0, .5, .42]], rim: '#ffd23c' };
}
// Early-2000s Opel family: rounded nose, swept lamps, chrome bar in the grille
function opel(o) {
  const { C, seam, nose: N, tail: R, cab: K, wx, wr, hw } = o, D = '#1a1b1f', b = [], lamp = [], tail = [];
  b.push(shell({ deck: o.deck, width: [[R, hw * .84], [R + .14, hw * .97], [R + .6, hw], [N - .9, hw], [N - .3, hw * .94], [N - .08, hw * .80], [N, hw * .64]], sill: [[R, .36], [R + .2, .25], [N - .2, .23], [N, .30]], arches: wx.map(x => [x, wr + .01, wr + .055]), bulge: .035, crown: .045 }, C));
  b.push(taper([K.b0, K.b1, K.wb, K.y - .015], [K.t0, K.t1, K.wt, K.h], GLASS)); b.push(roof(K.t0 - .07, K.t1 + .05, K.wt + .008, K.wt, K.h - .015, .06, C));
  const S = (xb, xt, k, s) => [xb + (xt - xb) * k, K.y + (K.h - K.y) * k, s * (K.wb + .008 + (K.wt - K.wb) * k)];
  for (const s of [-1, 1]) {
    for (const [a, q, c, d, dark] of o.posts) b.push(plate(S(a, c, 0, s), S(q, d, 0, s), S(q, d, 1, s), S(a, c, 1, s), .018, dark ? D : C));
    b.push(rod([K.b1 + .01, K.y, s * (K.wb - .01)], [K.t1 + .02, K.h, s * (K.wt - .005)], .032, C), rod([K.b0, K.y, s * (K.wb - .015)], [K.t0, K.h, s * (K.wt - .005)], .042, C));
    b.push(plate(S(K.b0 + .1, K.t0 + .05, 0, s), S(K.b1, K.t1, 0, s), S(K.b1, K.t1, .045, s), S(K.b0 + .1, K.t0 + .05, .045, s), .021, D));
    b.push(box(wx[0] - wx[1] - wr * 2 - .2, .06, .025, seam, (wx[0] + wx[1]) / 2, .56, s * (hw + .032)), box(wx[0] - wx[1] - wr * 2 - .1, .05, .06, D, (wx[0] + wx[1]) / 2, .25, s * (hw - .01)));
    for (const x of o.doors) b.push(box(.012, K.y - .38, .012, seam, x, (K.y + .30) / 2, s * (hw + .025))); for (const x of o.handles) b.push(box(.17, .035, .035, C, x, K.y - .13, s * (hw + .022)), box(.17, .012, .02, seam, x, K.y - .155, s * (hw + .03)));
    b.push(paint(at(new THREE.SphereGeometry(.1, 10, 8).scale(.8, .75, 1.15), K.b1 - .2, K.y + .09, s * (hw + .1)), C), box(.012, .10, .15, '#93a4ad', K.b1 - .285, K.y + .09, s * (hw + .1)));
    if (o.mz) { const y = o.lampY, e = hw * .93; // late-80s square lamps, side skirts, arch lips, twin pipes
      for (const [xa, za, xb, zb] of [[.012, .42, -.012, .70], [-.012, .70, -.20, .925]]) lamp.push(plate([N + xa, y, s * hw * za], [N + xb, y, s * hw * zb], [N + xb - .045, y + .12, s * hw * zb], [N + xa - .045, y + .125, s * hw * za], .035, '#fff')); b.push(plate([N - .22, y, s * e], [N - .40, y + .01, s * hw * .965], [N - .42, y + .115, s * hw * .965], [N - .27, y + .12, s * e], .028, '#e79a2c'));
      b.push(box(wx[0] - wx[1] - wr * 2 - .1, .12, .10, D, (wx[0] + wx[1]) / 2, .22, s * (hw + .02))); for (const x of wx) b.push(paint(at(new THREE.TorusGeometry(wr + .06, .035, 6, 18, Math.PI), x, wr + .01, s * (hw + .015)), C));
      b.push(cyl(.06, .06, .22, CHR, R - .02, .27, s * .36, 0, 0, Math.PI / 2, 14), cyl(.045, .045, .225, D, R - .023, .27, s * .36, 0, 0, Math.PI / 2, 14), plate([K.t0 - .62, 1.0, s * .60], [K.t0 - .40, 1.0, s * .60], [K.t0 - .50, 1.24, s * .60], [K.t0 - .72, 1.24, s * .60], .03, D), box(.36, .16, .03, D, K.t0 - .60, 1.27, s * .78));
      b.push(box(.42, .02, .26, D, 1.35, .905, s * .34, 0, 0, -.13)); for (let i = 0; i < 3; i++) b.push(box(.03, .03, .24, seam, 1.24 + i * .11, .925 - i * .014, s * .34, 0, 0, .3)); }
    if (o.bmw) { const y = o.lampY + .07, h = hw * .36, e = hw * .92; b.push(plate([N - .035, y - .08, s * h], [N - .26, y - .07, s * e], [N - .30, y + .07, s * e], [N - .085, y + .075, s * h], .02, '#2a2d33'), plate([N - .24, y - .07, s * e], [N - .40, y - .05, s * hw * .965], [N - .42, y + .06, s * hw * .965], [N - .28, y + .07, s * e], .022, '#e79a2c')); for (const [q, r] of [[.27, .062], [.72, .068]]) { const x = N - .035 - q * .20, z = h + (e - h) * q; lamp.push(cyl(r, r, .06, '#fff', x, y, s * z, 0, s * .42, Math.PI / 2, 14)); b.push(cyl(r + .014, r + .014, .045, CHR, x - .004, y, s * z, 0, s * .42, Math.PI / 2, 14)); } }
    // swept headlamps with amber corner, round fog lamps
    const y = o.lampY, z1 = hw * .50, z2 = hw * .93; if (!o.bmw && !o.mz) for (const [xa, za, ya, xb, zb, yb, xt] of [[.012, .50, 0, -.012, .70, .004, -.10], [-.012, .70, .004, -.175, .945, .02, -.13]]) lamp.push(plate([N + xa, y + ya, s * hw * za], [N + xb, y + yb, s * hw * zb], [N + xb + xt, y + .15, s * hw * zb], [N + xa - .10, y + .145, s * hw * za], .035, '#fff')); if (!o.bmw && !o.mz) b.push(plate([N - .24, y + .02, s * z2], [N - .33, y + .03, s * hw * .955], [N - .47, y + .14, s * hw * .965], [N - .40, y + .14, s * z2], .03, '#e79a2c'));
    lamp.push(cyl(.06, .06, .04, '#fff', N - .05, .36, s * hw * .62, 0, 0, Math.PI / 2, 12)); b.push(cyl(.085, .085, .03, D, N - .055, .36, s * hw * .62, 0, 0, Math.PI / 2, 14));
    const [ty0, ty1, tz] = o.tailLamp; tail.push(plate([R + .0, ty0, s * tz], [R + .10, ty0, s * hw * .955], [R + .10 + o.tailLean, ty1, s * hw * .93], [R + .02 + o.tailLean, ty1, s * (tz + .05)], .03, '#fff'));
    b.push(rod([K.b1 + .07, K.y + .03, s * .38 - .16], [K.b1 - .16, K.y + .16, s * .38 + .16], .009, D, 4));
    if (o.rails) { b.push(rod([K.t0 + .1, K.h + .1, s * (K.wt - .06)], [K.t1 - .1, K.h + .1, s * (K.wt - .06)], .022, '#2a2c30')); for (const x of [K.t0 + .1, (K.t0 + K.t1) / 2, K.t1 - .1]) b.push(rod([x, K.h + .02, s * (K.wt - .06)], [x, K.h + .1, s * (K.wt - .06)], .02, '#2a2c30')); }
  }
  if (o.bmw) { // kidneys, boot lines, Hofmeister kink
    const y = o.lampY + .07; for (const s of [-1, 1]) { b.push(plate([N - .02, y - .075, s * .035], [N - .035, y - .07, s * .25], [N - .10, y + .075, s * .26], [N - .085, y + .085, s * .03], .035, CHR), plate([N - .005, y - .055, s * .055], [N - .02, y - .05, s * .228], [N - .082, y + .06, s * .236], [N - .07, y + .066, s * .05], .032, D)); for (let i = 0; i < 5; i++) b.push(rod([N + .024, y - .05, s * (.075 + i * .034)], [N - .04, y + .06, s * (.075 + i * .036)], .006, CHR, 4));
      b.push(box(.5, .008, .012, seam, R + .32, 1.0, s * .66)); tail.push(plate([R - .0, o.tailLamp[0] + .08, s * .36], [R + .0, o.tailLamp[0] + .08, s * .56], [R + .03, o.tailLamp[1], s * .57], [R + .03, o.tailLamp[1], s * .36], .028, '#fff')); }
    b.push(cyl(.04, .04, .014, '#2f6fc4', N - .15, y + .125, 0, 0, 0, -.25, 14), cyl(.04, .04, .014, '#2f6fc4', R - .005, .90, 0, 0, 0, Math.PI / 2, 14), box(.012, .05, .2, '#55585e', R - .02, .90, .5), box(.012, .008, 1.24, seam, R + .01, .985, 0), box(.012, .01, 1.36, seam, K.b1 + .13, K.y + .035, 0));
  } else if (o.mz) {
    const y = o.lampY; b.push(plate([N + .012, y + .01, -hw * .40], [N + .012, y + .01, hw * .40], [N - .035, y + .12, hw * .40], [N - .035, y + .12, -hw * .40], .03, D), box(.03, .05, .15, CHR, N + .025, y + .07, 0));
    b.push(box(.34, .035, 1.62, D, N - .10, .19, 0), box(.06, .16, 1.1, D, N - .03, .33, 0), box(.05, .10, .62, '#a9adb0', N - .005, .33, 0)); // splitter + intercooler
    tail.push(box(.03, .13, 1.36, '#fff', R - .005, .80, 0)); b.push(box(.035, .02, 1.40, D, R - .006, .80, 0), box(.32, .03, 1.60, C, K.t0 - .60, 1.265, 0, 0, 0, .12), box(.30, .12, 1.3, D, R + .08, .24, 0)); // full-width lamps, wing, diffuser
    b.push(box(.30, .09, .42, C, 1.0, .985, 0, 0, 0, -.08), box(.02, .06, .36, D, 1.155, .985, 0), box(.012, .008, 1.26, seam, R + .02, .985, 0));
  } else b.push(plate([N - .02, o.lampY + .0, -.33], [N - .02, o.lampY + .0, .33], [N - .11, o.lampY + .13, .36], [N - .11, o.lampY + .13, -.36], .03, D), box(.035, .035, .70, CHR, N - .03, o.lampY + .075, 0), paint(at(new THREE.TorusGeometry(.055, .012, 6, 18), N + .0, o.lampY + .075, 0, 0, Math.PI / 2, 0), CHR));
  b.push(box(.10, .13, .74, D, N - .05, .36, 0), box(.09, .05, hw * 1.7, seam, N - .07, .50, 0), box(.09, .06, hw * 1.72, seam, R + .02, .52, 0), box(.02, .10, .46, '#eef0f0', N + .012, .46, 0), box(.022, .055, .34, '#20242c', N + .013, .46, 0), box(.02, .10, .46, '#eef0f0', R - .02, o.plateY, 0), box(.022, .055, .34, '#20242c', R - .021, o.plateY, 0));
  b.push(rod([K.t0 + .25, K.h + .05, 0], [K.t0 - .05, K.h + .32, 0], .01, D, 4), cyl(.035, .035, .16, '#8b8d92', R + .02, .24, .42, 0, 0, Math.PI / 2));
  if (o.spoiler) b.push(box(.2, .03, K.wt * 1.75, C, K.t0 - .12, K.h + .015, 0, 0, 0, .1));
  return { b, lamp, tail, scale: o.scale, wheels: wx.map(x => [x, wr + .005, hw - .09, wr, .21]), rim: o.mz ? '#e8e9ea' : '#c3c7cb', style: 'road' };
}
const astra = () => opel({ C: '#1748a8', seam: '#0b2350', scale: 1.1, nose: 2.05, tail: -2.03, hw: .84, wx: [1.31, -1.28], wr: .315, lampY: .60,
  deck: [[-2.03, .60], [-2.0, .84], [-1.92, .93], [-1.6, .955], [.95, .95], [1.1, .925], [1.6, .84], [1.9, .75], [2.05, .60]],
  cab: { b0: -1.86, b1: 1.08, t0: -1.32, t1: .26, wb: .775, wt: .60, y: .945, h: 1.415 }, posts: [[.98, 1.09, .19, .28], [-.16, -.07, -.18, -.10, 1], [-1.12, -1.03, -1.02, -.95, 1], [-1.86, -1.36, -1.33, -1.12]], doors: [.86, -.12, -.98], handles: [.06, -.86], tailLamp: [.68, .92, .52], tailLean: .06, plateY: .72, spoiler: 1 });
const zafira = () => opel({ C: '#8f999f', seam: '#4d5459', scale: 1.1, nose: 2.15, tail: -2.17, hw: .865, wx: [1.40, -1.30], wr: .32, lampY: .64,
  deck: [[-2.17, .60], [-2.15, .90], [-2.08, 1.0], [-1.7, 1.02], [1.08, 1.0], [1.25, .97], [1.7, .88], [2.0, .78], [2.15, .62]],
  cab: { b0: -2.08, b1: 1.26, t0: -1.86, t1: .36, wb: .80, wt: .655, y: 1.0, h: 1.62 }, posts: [[1.16, 1.27, .29, .38], [.80, .86, .22, .27, 1], [-.12, -.03, -.13, -.05, 1], [-1.06, -.97, -1.02, -.94, 1], [-2.08, -1.84, -1.86, -1.68]], doors: [.94, -.08, -.99], handles: [.10, -.86], tailLamp: [.86, 1.32, .60], tailLean: .05, plateY: .82, rails: 1 });
const bmw = () => opel({ C: '#eef0ee', seam: '#8b9093', scale: 1.08, bmw: 1, nose: 2.24, tail: -2.22, hw: .855, wx: [1.45, -1.27], wr: .325, lampY: .62,
  deck: [[-2.22, .66], [-2.19, .95], [-2.1, 1.0], [-1.6, 1.005], [-1.3, .985], [.85, .965], [1.0, .945], [1.7, .87], [2.08, .79], [2.24, .64]],
  cab: { b0: -1.66, b1: .98, t0: -1.0, t1: .10, wb: .765, wt: .575, y: .975, h: 1.41 }, posts: [[.88, .99, .03, .12], [-.27, -.18, -.28, -.20, 1], [-1.66, -1.08, -1.0, -.90]], doors: [.80, -.22, -1.0], handles: [-.02, -.84], tailLamp: [.72, .92, .58], tailLean: .03, plateY: .76 });
const mazda = () => opel({ C: '#1583d8', seam: '#0c3f6b', scale: 1.09, mz: 1, nose: 2.24, tail: -2.2, hw: .86, wx: [1.36, -1.22], wr: .335, lampY: .62,
  deck: [[-2.2, .62], [-2.18, .93], [-2.1, .975], [-1.5, .985], [-1.2, .965], [.85, .945], [1.0, .925], [1.7, .85], [2.1, .78], [2.2, .74], [2.24, .60]],
  cab: { b0: -1.72, b1: 1.0, t0: -.86, t1: .06, wb: .765, wt: .565, y: .955, h: 1.335 }, posts: [[.90, 1.01, -.01, .08], [-.52, -.42, -.50, -.42], [-1.72, -1.24, -.86, -.80]], doors: [.80, -.52], handles: [-.36], tailLamp: [.74, .87, .60], tailLean: .02, plateY: .60 });
function ml550() {
  const C = '#59646b', D = '#17181b', T = '#b89a6a', O = '#e2661c', b = [], lamp = [], tail = [];
  b.push(shell({ deck: [[-2.36, 1.02], [-2.32, 1.24], [-2.2, 1.29], [.9, 1.29], [1.02, 1.265], [1.9, 1.2], [2.22, 1.12], [2.34, 1.0], [2.38, .86]], width: [[-2.36, .82], [-2.2, .92], [-1.4, .96], [1.4, .96], [2.0, .92], [2.25, .84], [2.38, .72]], sill: [[-2.36, .66], [-2.1, .56], [2.1, .56], [2.38, .66]], arches: [[1.47, .47, .56], [-1.44, .47, .56]], bulge: .035, belt: .5 }, C));
  b.push(taper([-2.28, 1.02, .885, 1.27], [-1.98, .22, .745, 1.84], GLASS)); b.push(roof(-2.08, .27, .76, .755, 1.82, .055, C));
  const S = (xb, xt, k, s) => [xb + (xt - xb) * k, 1.275 + .565 * k, s * (.893 - .14 * k)];
  for (const s of [-1, 1]) {
    const post = (a, bb, c, d, col = C, th = .02) => b.push(plate(S(a, c, 0, s), S(bb, d, 0, s), S(bb, d, 1, s), S(a, c, 1, s), th, col));
    post(.90, 1.03, .13, .24); post(-.14, -.05, -.16, -.09, D); post(-1.62, -1.12, -1.18, -.92); post(-2.3, -2.2, -2.0, -1.93, D); // the ML's leaning rear pillar
    b.push(rod([1.03, 1.275, s * .875], [.24, 1.83, s * .75], .034, C), plate(S(-2.2, -1.9, 0, s), S(.95, .2, 0, s), S(.95, .2, .05, s), S(-2.2, -1.9, .05, s), .024, CHR));
    for (const x of [1.47, -1.44]) b.push(paint(at(new THREE.TorusGeometry(.585, .06, 6, 18, Math.PI), x, .47, s * .965), D));
    b.push(box(1.62, .07, .2, D, .02, .5, s * 1.02), box(1.7, .06, .03, D, .02, .74, s * .985), box(.014, .62, .012, '#30373b', .86, .96, s * .99), box(.014, .62, .012, '#30373b', -.12, .96, s * 1.0), box(.014, .62, .012, '#30373b', -1.02, .96, s * .995), box(.2, .035, .03, CHR, .02, 1.12, s * .995), box(.2, .035, .03, CHR, -.88, 1.12, s * .995));
    b.push(box(.14, .17, .24, C, .78, 1.42, s * 1.06), box(.014, .13, .19, '#93a4ad', .70, 1.42, s * 1.06));
    lamp.push(plate([2.25, .92, s * .52], [2.12, .92, s * .88], [2.02, 1.09, s * .885], [2.17, 1.10, s * .55], .05, '#fff')); tail.push(plate([-2.35, .92, s * .55], [-2.22, .92, s * .93], [-2.22, 1.2, s * .93], [-2.34, 1.2, s * .6], .03, '#fff'));
    for (const x of [-1.85, -.85, .05]) b.push(rod([x, 1.86, s * .7], [x, 1.98, s * .72], .02, D)); b.push(rod([-2.05, 1.99, s * .74], [.42, 1.99, s * .74], .028, D), rod([-2.05, 2.07, s * .76], [.42, 2.07, s * .76], .016, D));
    b.push(cyl(.05, .05, .02, O, 2.43, .66, s * .4, 0, 0, Math.PI / 2, 8));
  }
  // nose: twin-slat grille, bull bar with winch
  b.push(plate([2.36, .84, -.42], [2.36, .84, .42], [2.27, 1.09, .46], [2.27, 1.09, -.46], .02, D)); for (const y of [.91, 1.01]) b.push(box(.05, .045, .84, CHR, 2.40 - (y - .84) * .36, y, 0)); b.push(cyl(.075, .075, .03, CHR, 2.385, .96, 0, 0, 0, 1.25, 16));
  b.push(box(.2, .2, 1.72, D, 2.42, .62, 0), cyl(.08, .08, .5, '#8b8d90', 2.52, .7, 0, Math.PI / 2, 0, 0, 12), rod([2.5, .72, -.48], [2.46, 1.16, -.42], .035, D), rod([2.5, .72, .48], [2.46, 1.16, .42], .035, D), rod([2.46, 1.16, -.42], [2.46, 1.16, .42], .035, D));
  for (const z of [-.24, .24]) lamp.push(cyl(.1, .1, .07, '#fff', 2.52, 1.0, z, 0, 0, Math.PI / 2, 14));
  b.push(box(.95, .02, .5, '#4b555b', 1.45, 1.265, 0, 0, 0, -.06), box(.2, .16, 1.7, D, -2.42, .64, 0));
  // roof: slats, tent, boards, cans, light bar, awning
  for (let i = 0; i < 9; i++) b.push(box(.07, .02, 1.46, D, -1.98 + i * .29, 1.995, 0));
  b.push(box(1.32, .24, 1.2, T, -1.28, 2.14, .06), box(1.36, .035, 1.24, '#3a3a36', -1.28, 2.27, .06), box(1.38, .05, .05, D, -1.28, 2.14, -.32), box(1.38, .05, .05, D, -1.28, 2.14, .44));
  b.push(box(1.0, .1, .26, O, -.05, 2.06, -.55), box(.96, .03, .2, '#b84c10', -.05, 2.12, -.55)); for (const z of [.12, .40]) b.push(box(.34, .3, .2, z < .3 ? '#a3201a' : '#5b6440', -.32, 2.16, z), box(.1, .05, .05, D, -.32, 2.33, z));
  b.push(cyl(.27, .27, .16, RUB, .1, 2.09, .2, 0, 0, 0, 18), cyl(.15, .15, .18, '#a9adb0', .1, 2.09, .2, 0, 0, 0, 14));
  b.push(cyl(.085, .085, 2.1, '#3d423a', -.95, 1.98, .9, 0, 0, Math.PI / 2, 10), box(.09, .11, 1.3, D, .43, 2.06, 0)); lamp.push(box(.02, .07, 1.2, '#fff', .48, 2.06, 0));
  b.push(rod([1.05, 1.25, -.97], [.98, 1.42, -.97], .045, D, 8), rod([.98, 1.42, -.97], [.32, 1.95, -.83], .045, D, 8), box(.16, .16, .11, D, .3, 2.0, -.83));
  b.push(cyl(.43, .43, .25, RUB, -2.55, 1.18, .28, 0, 0, Math.PI / 2, 20), cyl(.25, .25, .27, '#a9adb0', -2.555, 1.18, .28, 0, 0, Math.PI / 2, 14), box(.03, .11, .44, '#eef0f0', -2.53, .78, -.45), box(.034, .06, .34, '#20242c', -2.532, .78, -.45));
  for (const z of [-.72, -.42]) b.push(rod([-2.42, .75, z], [-2.2, 1.95, z], .022, D)); for (let i = 0; i < 5; i++) b.push(rod([-2.4 + i * .045, .9 + i * .24, -.72], [-2.4 + i * .045, .9 + i * .24, -.42], .018, D));
  b.push(rod([1.9, 1.2, .8], [1.8, 2.5, .8], .012, D, 4));
  return { b, lamp, tail, scale: 1.05, wheels: [[1.47, .47, .86, .47, .3], [-1.44, .47, .86, .47, .3]], rim: '#a9adb0' };
}
function explorer() {
  const C = '#c9b98f', D = '#1b1c1f', G = '#4b4f45', W = '#e6dcc0', b = [], lamp = [], tail = [];
  b.push(box(7.5, .24, .95, D, -.15, 1.02, 0)); for (const x of [2.55, -1.35, -2.8]) b.push(cyl(.1, .1, 1.9, '#33353a', x, .66, 0, Math.PI / 2, 0, 0), cyl(.24, .24, .4, '#33353a', x, .66, 0, Math.PI / 2, 0, 0, 12));
  // cab-over cab
  b.push(shell({ deck: [[1.55, 2.02], [3.48, 2.02], [3.62, 1.96], [3.70, 1.5]], width: [[1.55, 1.14], [3.4, 1.14], [3.62, 1.08], [3.70, 1.02]], sill: [[1.55, 1.0], [3.7, .82]], arches: [[2.55, .66, .80]], bulge: .02, crown: .01 }, C));
  b.push(taper([1.62, 3.56, 1.10, 2.0], [1.66, 3.28, 1.02, 2.78], GLASS)); b.push(roof(1.52, 3.36, 1.05, 1.04, 2.76, .14, C), box(.12, .86, 2.1, C, 1.60, 2.38, 0));
  const S = (x0, x1, k, s) => [x0 + (x1 - x0) * k, 2.0 + .78 * k, s * (1.108 - .08 * k)];
  for (const s of [-1, 1]) {
    const post = (a, q, c, d) => b.push(plate(S(a, c, 0, s), S(q, d, 0, s), S(q, d, 1, s), S(a, c, 1, s), .02, C)); post(1.56, 2.12, 1.6, 2.12); post(3.42, 3.57, 3.15, 3.29); b.push(rod([3.58, 2.0, s * 1.08], [3.30, 2.78, s * 1.0], .05, C));
    b.push(box(.016, 1.0, .014, '#7d7253', 2.14, 1.52, s * 1.155), box(.2, .05, .04, D, 2.3, 1.86, s * 1.165), box(.10, .46, .24, D, 3.42, 2.38, s * 1.36), rod([3.4, 2.6, s * 1.05], [3.42, 2.55, s * 1.3], .025, D));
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
  b.push(box(.03, .05, 1.7, '#7d7253', 3.5, 2.03, 0)); for (const z of [-.45, .35]) b.push(rod([3.62, 2.04, z], [3.45, 2.42, z + .3], .014, D, 4));
  // cab roof rack with spare and cans
  for (let i = 0; i < 6; i++) b.push(box(.06, .03, 1.9, D, 1.85 + i * .28, 3.0, 0)); for (const s of [-1, 1]) b.push(rod([1.75, 3.08, s * .96], [3.4, 3.08, s * .96], .03, D)); b.push(cyl(.5, .5, .3, RUB, 2.3, 3.18, -.3, 0, 0, 0, 20), cyl(.27, .27, .32, '#a9adb0', 2.3, 3.18, -.3, 0, 0, 0, 14)); for (const z of [.42, .68]) b.push(box(.4, .36, .2, z < .5 ? '#a3201a' : '#5b6440', 2.3, 3.2, z));
  // living box with bevelled roof edge
  b.push(prism([[-3.95, 1.24], [1.36, 1.24], [1.36, 3.18], [1.16, 3.42], [-3.8, 3.42], [-3.95, 3.26]], 2.5, W, .05), box(.1, 1.7, 1.2, D, 1.44, 2.2, 0));
  b.push(box(.92, 1.72, .03, '#d4c8a6', -1.45, 2.2, 1.262), box(.5, .42, .035, GLASS, -1.45, 2.68, 1.272), box(.05, .16, .05, CHR, -1.1, 2.12, 1.285), box(.8, .05, .5, D, -1.45, 1.2, 1.45), box(.8, .05, .4, D, -1.45, .82, 1.62), rod([-1.8, 1.2, 1.3], [-1.8, .8, 1.75], .02, D), rod([-1.1, 1.2, 1.3], [-1.1, .8, 1.75], .02, D));
  // roof: solar panels, hatches, boards, awning
  for (const [x, z] of [[-3.05, -.58], [-3.05, .58], [-1.75, -.58], [-1.75, .58]]) { b.push(box(1.22, .05, 1.06, '#b9bec2', x, 3.48, z), box(1.16, .055, 1.0, '#12264a', x, 3.485, z)); for (const q of [-.29, 0, .29]) b.push(box(.012, .058, 1.0, '#5a6f96', x + q, 3.486, z)); b.push(box(1.16, .058, .012, '#5a6f96', x, 3.486, z)); }
  b.push(box(.75, .14, .75, '#dfe3e4', -.55, 3.5, -.5), box(.6, .15, .6, '#8fa3ad', -.55, 3.51, -.5), box(.8, .22, .6, '#f1efe6', .5, 3.54, .45), box(.5, .02, .4, D, .5, 3.66, .45)); for (const z of [.35, .68]) b.push(box(1.1, .06, .26, '#e2661c', -.5, 3.47, z));
  b.push(cyl(.1, .1, 3.6, G, -1.0, 3.34, 1.33, 0, 0, Math.PI / 2, 10));
  // tail: spares, ladder
  for (const z of [-.62, .55]) b.push(cyl(.58, .58, .34, RUB, -4.16, 1.86, z, 0, 0, Math.PI / 2, 22), cyl(.32, .32, .36, '#a9adb0', -4.17, 1.86, z, 0, 0, Math.PI / 2, 14)); for (const z of [-.15, .1]) b.push(rod([-4.05, 1.2, z], [-4.0, 3.5, z], .025, D)); for (let i = 0; i < 7; i++) b.push(rod([-4.05, 1.35 + i * .3, -.15], [-4.05, 1.35 + i * .3, .1], .018, D));
  b.push(box(.16, .2, 2.3, D, -3.94, .86, 0), box(.03, .12, .46, '#eef0f0', -4.03, .88, 0), cyl(.07, .07, 1.9, D, 1.48, 2.3, -1.12, 0, 0, 0, 10), box(.2, .22, .18, D, 1.5, 3.3, -1.12));
  return { b, lamp, tail, wheels: [[2.55, .66, .98, .66, .42], [-1.35, .66, .98, .66, .42], [-2.8, .66, .98, .66, .42]], rim: '#8d8f86', style: 'offroad', decal: [2.3, .5, -1.9, 1.95, 1.285] };
}
const BUILD = { nomad: yugo, astra, zafira, bmw, mazda, scorpion, atlas: ml550, hauler: explorer };
function decal() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 224; const g = c.getContext('2d'); g.fillStyle = '#3c4038'; g.font = '700 200px "Saira Condensed",sans-serif'; g.textAlign = 'center'; g.fillText('#MrBali83', 512, 178);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function buildCar(id, env) {
  const m = BUILD[id](), k = m.scale || 1, root = new THREE.Group(), body = new THREE.Group(), inner = new THREE.Group(); inner.scale.setScalar(k); root.add(inner); inner.add(body);
  const std = o => new THREE.MeshStandardMaterial({ vertexColors: true, envMap: env, ...o });
  const paintMat = std({ roughness: .27, metalness: .18, envMapIntensity: 1.15 }), glassMat = std({ roughness: .06, metalness: .55, envMapIntensity: 1.5 }), mats = [paintMat, glassMat];
  for (const [l, mt] of [[m.b.filter(g => !g.userData.glass), paintMat], [m.b.filter(g => g.userData.glass), glassMat]]) if (l.length) { const o = new THREE.Mesh(merge(l), mt); o.castShadow = o.receiveShadow = true; body.add(o); }
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff2d0 }), tailMat = new THREE.MeshBasicMaterial({ color: 0x7a0d08 });
  body.add(new THREE.Mesh(merge(m.lamp), lampMat), new THREE.Mesh(merge(m.tail), tailMat));
  if (m.decal) {
    const [w, h, x, y, z] = m.decal, dm = new THREE.MeshStandardMaterial({ map: decal(), transparent: true, roughness: .6 }); mats.push(dm);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), dm); p.position.set(s < 0 ? x : -2.9, y, s * z); if (s > 0) p.scale.setScalar(.8); if (s < 0) p.rotation.y = Math.PI; body.add(p); }
  }
  const wheels = [];
  m.wheels.forEach(([x, y, z, r, w], i) => {
    const g = wheel(r, w, m.rim, m.style), wm = std({ roughness: .72, envMapIntensity: .6 }); mats.push(wm);
    for (const s of [-1, 1]) { const steer = new THREE.Group(), spin = new THREE.Mesh(g, wm); spin.castShadow = spin.receiveShadow = true; steer.position.set(x, y, s * z); steer.add(spin); inner.add(steer); wheels.push({ steer, spin, r: r * k, front: i === 0, y0: y }); }
  });
  return { root, body, wheels, lampMat, tailMat, mats, rear: m.wheels[m.wheels.length - 1].map(v => v * k) };
}
