import * as THREE from 'three';
import { far } from './body.js';
import { box, cyl, rod, prism, paint, at, shell, skin, curve, mouth } from './engine/geo.js';
import { house, pod, tag } from './house.js';
import { onEnd, onSide, star, plateNo, tyre } from './cars.js';
// Mercedes Sprinter 4x4 with a high roof, measured in metres after photos: sand paint over a dark lower half, raised, on all-terrain tyres.
// L.g is its camping gear: roof rack with solar panels and light bar, awning, snorkel, ladder and spare wheel.
export function sprinter(L) {
  const C = L.c, G = L.g, D = '#17181b', LOW = '#3a3c40', PL = '#1f2023', SIL = '#a9adb0', SEAM = new THREE.Color(C).multiplyScalar(.45).getStyle(), b = [], lamp = [], tail = [], back = [];
  const FX = 1.87, RX = -1.79, WR = .42, AY = .44, AR = .515, N = 2.88, R = -3.02, BAND = .90;
  const WD = [[R, .90], [R + .06, .955], [R + .25, .985], [1.5, .985], [1.95, .968], [2.25, .935], [2.5, .885], [2.68, .80], [2.80, .68], [N, .50]];
  const body = shell({ deck: [[R, 1.36], [1.2, 1.38], [2.0, 1.40], [2.2, 1.375], [2.45, 1.300], [2.65, 1.205], [2.76, 1.12], [2.81, 1.02], [2.84, .88], [2.87, .74], [N, .66]], width: WD, sill: [[R, .56], [R + .15, .50], [2.4, .50], [2.7, .50], [N, .55]], arches: [[FX, AY, AR], [RX, AY, AR]], bulge: .022, belt: .5, flare: .03, crown: .035 }, C); b.push(body);
  const F = x => [1, 0, 0, x], B = x => [-1, 0, 0, -x], both = q => [...q, ...q.slice().reverse().map(([z, y]) => [-z, y])], mid = (poly, c, q, x) => b.push(onEnd(body, c, q, both(poly), 1, x));
  b.push(...house({ top: [[R + .02, 1.33], [R + .05, 2.52], [R + .11, 2.68], [R + .24, 2.76], [-2.0, 2.80], [0, 2.815], [.62, 2.78], [.98, 2.67], [1.24, 2.50], [2.20, 1.36]], foot: [[R, 1.33], [1.9, 1.38], [2.20, 1.355]], wide: [[R, .955], [R + .25, .982], [1.4, .982], [1.9, .95], [2.20, .88]], lid: [[R, .84], [R + .4, .87], [.8, .87], [1.3, .82], [2.20, .80]], H: 2.80, r: .13, bow: .075, seal: .020,
    front: [[.835, 1.455], [.70, 2.40]], back: [[.70, 1.60], [.64, 2.26]],
    side: [[[[1.98, 1.500], [1.80, 1.76], [1.36, 2.24], [1.12, 2.28], [.86, 2.28], [.86, 1.470]], 1], [[[.60, 1.54], [.60, 2.22], [-.80, 2.22], [-.80, 1.54]]], [[[-.93, 1.54], [-.93, 2.22], [-2.42, 2.22], [-2.42, 1.54]]]] }, C));
  b.push(box(.05, .74, .075, C, R + .055, 1.93, 0)); // the post between the two rear doors
  for (const s of [-1, 1]) {
    const y = (poly, c, q = .004, ...m) => b.push(onSide(body, c, q, poly, s, ...m)), end = (poly, c, q, ...m) => b.push(onEnd(body, c, q, poly, s, ...m)), line = (x0, y0, x1, y1, c = SEAM, w = .0055) => { const l = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / l * w, ny = (x1 - x0) / l * w; y([[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]], c, .009); };
    y([[R - .1, .30], [R - .1, BAND], [N + .1, BAND], [N + .1, .30]], LOW, .006); y([[R + .1, BAND - .008], [R + .1, BAND + .012], [2.2, BAND + .012], [2.2, BAND - .008]], PL, .010); // the dark lower half
    end([[0, .40], [0, .80], [1.2, .80], [1.2, .40]], LOW, .006, F(2.42)); end([[0, .40], [0, BAND], [1.2, BAND], [1.2, .40]], LOW, .007, B(R + .3));
    line(1.98, 1.38, 1.36, .56); line(.76, 1.37, .76, .56); line(.76, .56, 1.36, .56); line(-.86, 1.37, -.86, .56); line(-.86, .56, .70, .56); line(.70, 1.37, .70, .56); line(-2.90, 1.36, -2.90, .60); // front door, sliding door, corner
    if (s > 0) b.push(box(1.62, .030, .022, '#8d9195', -1.72, 1.43, s * .995), box(1.60, .010, .026, D, -1.72, 1.43, s * .996)); // rail of the sliding door
    for (const x of s > 0 ? [.90, .58] : [.90]) b.push(pod(x, 1.18, s * 1.022, .085, .028, .020, D, .45), pod(x + .06, 1.18, s * 1.030, .030, .020, .016, '#3a3c40', .5));
    // wheel arches in black plastic
    for (const x of [FX, RX]) { const P = i => { const a = -.02 + i / 22 * (Math.PI + .04), c = Math.cos(a), px = x + c * (AR + .03); return [px, AY + Math.sin(a) * (AR + .03), s * (curve(WD, Math.min(2.62, px)) + .040)]; }; for (let i = 0; i < 22; i++) b.push(rod(P(i), P(i + 1), .050, PL, 7)); b.push(...tag('shell', paint(at(new THREE.CylinderGeometry(AR - .004, AR - .004, .34, 18, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).scale(1, 1, -1), x, AY, s * .76), '#101113'))); }
    b.push(pod(.04, .53, s * .955, .92, .060, .050, PL, .4)); b.push(box(1.60, .045, .20, '#26272b', .06, .455, s * 1.06), box(1.52, .012, .12, '#4b4d52', .06, .482, s * 1.07), rod([.62, .47, s * .80], [.62, .45, s * 1.0], .025, D), rod([-.5, .47, s * .80], [-.5, .45, s * 1.0], .025, D)); // side step
    for (const x of [1.22, -.30, -2.62]) b.push(pod(x, .835, s * 1.012, .035, .018, .008, '#e79a2c', .5)); b.push(pod(2.12, 1.12, s * .985, .050, .020, .012, '#e79a2c', .5));
    // big mirrors on two arms
    b.push(...tag(s < 0 ? 'mirrorL' : 'mirrorR', pod(1.80, 1.66, s * 1.215, .075, .185, .115, D, .55), pod(1.735, 1.70, s * 1.215, .012, .125, .092, '#567080', .6), pod(1.735, 1.54, s * 1.215, .012, .040, .088, '#567080', .6), rod([1.84, 1.53, s * .97], [1.82, 1.56, s * 1.13], .030, D), rod([1.80, 1.72, s * .95], [1.81, 1.74, s * 1.13], .020, D)));
    // headlamp: slanted, its upper edge climbs to the outside and round the corner
    const H = [[.505, .985], [.520, 1.085], [.70, 1.165], [1.1, 1.255], [1.1, 1.085], [.80, .975], [.62, .945]], c0 = [.74, 1.08], big = H.map(([z, v]) => [c0[0] + (z - c0[0]) * 1.04, c0[1] + (v - c0[1]) * 1.13]);
    end(big, '#101114', .008, F(2.44)); lamp.push(onEnd(body, '#fff', .015, H, s, F(2.47))); end([[.86, 1.135], [.86, 1.160], [1.1, 1.212], [1.1, 1.180]], '#e9eef2', .019, F(2.47)); end([[.80, .982], [.80, 1.004], [1.1, 1.116], [1.1, 1.092]], '#e79a2c', .019, F(2.47));
    end([[0, 1.345], [0, 1.352], [.74, 1.352], [.74, 1.345]], SEAM, .004, F(2.2)); b.push(skin(body, SEAM, .004, [[0, 0, s, .755], [0, 0, -s, -.766], [0, 1, 0, 1.17], F(2.16)])); // bonnet gap
    // bumper: fog lamps in dark pockets
    end([[.48, .66], [.52, .785], [.90, .800], [.90, .690], [.80, .640]], '#0f1012', .011, F(2.45)); lamp.push(pod(2.765, .725, s * .655, .030, .040, .044, '#fff', 1)); b.push(pod(2.755, .725, s * .655, .026, .054, .058, '#33353a', 1));
    // rear: upright lamps on the corners, reflectors, bumper ends with a step
    b.push(pod(R + .045, 1.27, s * .885, .055, .270, .085, '#22080a', .35)); tail.push(pod(R + .005, 1.40, s * .885, .028, .110, .066, '#fff', .35)); tail.push(pod(R + .005, 1.075, s * .885, .028, .050, .066, '#fff', .35)); b.push(pod(R + .005, 1.235, s * .885, .028, .042, .066, '#e79a2c', .35)); back.push(pod(R + .005, 1.160, s * .885, .028, .030, .066, '#fff', .35));
    b.push(pod(R + .02, .60, s * .62, .10, .085, .30, PL, .35), box(.012, .030, .15, '#a3121a', R - .082, .63, s * .74));
    for (const v of [.86, 1.30, 2.30]) b.push(cyl(.022, .022, .09, D, R + .01, v, s * (v > 2 ? .83 : .79), 0, 0, 0, 8)); // hinges of the rear doors
    b.push(box(.014, .014, .62, D, R - .02, .90, s * .35));
    b.push(rod([2.17, 1.415, s * .42 - .30], [1.98, 1.655, s * .42 + .26], .010, D, 5)); for (let i = 0; i < 4; i++) b.push(box(.014, .010, .24, '#101114', 2.24 + i * .036, 1.396 - i * .010, s * .46, 0, s * .06, -.25)); // wipers and vents
    b.push(pod(1.22, 2.655, s * .60, .05, .018, .05, '#e79a2c', .5)); // marker lamps on the edge of the roof
  }
  // grille: a wide black trapezium in a bright frame, three bars and the big star
  mid([[.415, .835], [.500, .960], [.470, 1.135]], SIL, .012, F(2.5)); mid([[.400, .850], [.482, .960], [.455, 1.120]], '#08090a', .016, F(2.5)); for (const v of [.895, .965, 1.035, 1.100]) mid([[.44, v - .010], [.44, v + .010]], '#4d5156', .024, F(2.5));
  b.push(...star(2.868, .985, .112, '#eef1f3', .10), cyl(.030, .030, .07, SIL, 2.835, .985, 0, 0, 0, Math.PI / 2, 10)); for (const s of [-1, 1]) { b.push(box(.045, .062, .235, D, 2.842, .965, s * .275)); for (let i = 0; i < 5; i++) lamp.push(far(box(.012, .040, .036, '#fff', 2.868, .965, s * (.185 + i * .045)))); } // LED lamps in the grille
  mid([[.40, .665], [.44, .765]], '#0c0d0f', .011, F(2.5)); for (const v of [.690, .715, .740]) mid([[.41, v - .003], [.41, v + .003]], '#3a3c41', .015, F(2.5)); b.push(prism([[2.40, .44], [2.84, .56], [2.83, .60], [2.40, .50]], 1.0, SIL, .01)); for (const z of [-.3, -.1, .1, .3]) b.push(box(.16, .012, .07, '#2a2c30', 2.70, .545, z, 0, 0, .27)); // guard under the engine
  b.push(...plateNo(N + .010, .625, 0), ...plateNo(R - .085, .60, 0, -1), box(.05, .10, .62, PL, R - .045, .60, 0));
  { const X = R - .012; b.push(box(.010, 1.55, .012, SEAM, X + .004, 1.35, 0), box(.03, .17, .035, D, X - .012, 1.16, -.07), box(.012, .012, .01, D, X, 1.0, 0)); const l = star(X - .008, 1.46, .062, '#e6eaed'); b.push(...l); for (let i = 0; i < 8; i++) b.push(box(.010, .032, i === 5 ? .012 : .026, '#dfe4e8', X - .004, 1.46, .22 + i * .042)); } // star and name on the rear doors
  b.push(mouth(cyl(.038, .038, .22, '#8b8d92', -2.88, .42, .62, 0, 0, Math.PI / 2, 14), [-1, 0, 0], [-3.0, .42, .62]), cyl(.030, .030, .222, '#0c0c0e', -2.882, .42, .62, 0, 0, Math.PI / 2, 14)); for (const x of [FX, RX]) b.push(cyl(.055, .055, 1.5, '#2c2e32', x, .42, 0, Math.PI / 2, 0, 0), pod(x, .42, x > 0 ? .18 : 0, .15, .13, .15, '#2c2e32', .8)); // both axles are driven
  // the camper behind the rows of seats: a bed across the car on a wooden frame, cupboards under the roof
  b.push(box(1.60, .04, 1.62, '#b98f5c', -2.12, 1.425, 0), pod(-2.12, 1.50, 0, .78, .060, .79, '#5b6a72', .25), box(.03, .12, 1.62, '#a67c4b', -1.325, 1.42, 0)); for (const z of [-.42, .42]) b.push(pod(-2.72, 1.585, z, .15, .055, .30, '#efe9da', .5)); for (const s of [-1, 1]) b.push(box(2.3, .30, .26, '#c39a66', -1.75, 2.46, s * .68), box(2.28, .010, .012, '#7a5a35', -1.75, 2.36, s * .545));
  let inlet; if (G) {
    const Y = 2.93; for (const s of [-1, 1]) { b.push(rod([-2.85, Y, s * .80], [.60, Y, s * .80], .028, D, 8), rod([.60, Y, s * .80], [.86, Y - .10, s * .74], .028, D, 8)); for (const x of [-2.7, -1.6, -.5, .45]) b.push(rod([x, 2.70, s * .82], [x, Y, s * .80], .018, D)); }
    for (let i = 0; i < 9; i++) b.push(box(.06, .022, 1.58, D, -2.80 + i * .42, Y, 0)); b.push(rod([-2.85, Y, -.80], [-2.85, Y, .80], .028, D, 8));
    for (const x of [-2.12, -1.02]) { b.push(box(1.02, .035, 1.18, '#b9bec2', x, Y + .035, 0), box(.97, .040, 1.13, '#12264a', x, Y + .037, 0)); for (const q of [-.24, 0, .24]) b.push(box(.010, .043, 1.13, '#5a6f96', x + q, Y + .037, 0)); b.push(box(.97, .043, .010, '#5a6f96', x, Y + .037, 0)); } // solar panels
    b.push(pod(-.02, Y + .115, .34, .36, .11, .24, '#4b5a3c', .25), pod(-.02, Y + .115, -.30, .34, .10, .22, '#2b2d31', .25), box(.74, .012, .05, SIL, -.02, Y + .225, .34)); // boxes
    b.push(pod(.88, Y - .035, 0, .045, .055, .66, D, .35)); lamp.push(far(box(.02, .064, 1.18, '#fff', .925, Y - .035, 0))); // light bar
    b.push(pod(-1.05, 2.72, .985, 1.55, .070, .075, '#25272b', .22), box(3.0, .012, .012, SIL, -1.05, 2.70, 1.058)); // awning
    b.push(rod([2.36, 1.24, .90], [2.18, 1.42, .985], .044, D, 9), rod([2.18, 1.42, .985], [1.36, 2.42, .925], .044, D, 9), rod([1.36, 2.42, .925], [1.30, 2.66, .92], .044, D, 9), pod(1.33, 2.74, .92, .085, .095, .060, D, .45), pod(1.42, 2.745, .92, .018, .070, .046, '#0b0b0c', .3)); inlet = [1.33, 2.835, .92]; // snorkel
    b.push(at(tyre(.40, .25, true), R - .20, 1.24, .49, 0, Math.PI / 2, 0), cyl(.235, .235, .27, '#2a2c30', R - .205, 1.24, .49, 0, 0, Math.PI / 2, 18), cyl(.06, .06, .285, SIL, R - .205, 1.24, .49, 0, 0, Math.PI / 2, 12), box(.10, .08, .5, D, R - .04, 1.24, .49));
    for (const z of [-.74, -.42]) b.push(rod([R - .10, .84, z], [R - .06, 2.70, z], .020, D, 7), rod([R - .06, 2.70, z], [-2.84, Y + .02, z], .020, D, 7)); for (let i = 0; i < 7; i++) b.push(rod([R - .095 + i * .005, .98 + i * .27, -.74], [R - .095 + i * .005, .98 + i * .27, -.42], .016, D, 6));
    b.push(rod([1.05, 2.68, -.35], [.70, 3.25, -.35], .008, D, 4));
  }
  return { b, inlet, lamp, tail, back, scale: 1.05, lens: 'clear', hw: .985, wheels: [[FX, WR, .865, WR, .27], [RX, WR, .865, WR, .27]], rim: '#2b2d31', style: 'offroad', spokes: [8, .66] };
}
