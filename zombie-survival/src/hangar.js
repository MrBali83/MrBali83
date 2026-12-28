// The workshop: an empty hangar the car rolls into, with guns, plates, wheels and tools along the walls. A scene of its own, drawn instead of the island.
import * as THREE from 'three';
import { geo } from 'engine';
import { mg, gatBase, gatHead, gatBarrels } from './gear.js';
import { gunGeometry } from './people.js';
import { ShopNoise } from 'driverbro/engine/sound.js';
import { DriveIn, TIMES, BACK as SPEED, GAP } from 'driverbro/engine/drivein.js';
import { way, APRON, RAMP } from './site.js';
const { box, cyl, merge } = geo, PI = Math.PI, W = 10.5, BACK = -9.5, FRONT = 14, WALL = 3.2, FOV = 42;
const STEEL = '#6f7a7c', DARK = '#23292c', RIB = '#39464a', OLIVE = '#4d5a34', RUST = '#8a4a2c', HOT = '#c9602c', WOOD = '#7b5c3b', SAND = '#a79a78';
const put = (g, x, y, z, ry = 0, s = 1, rz = 0, rx = 0) => { g.scale(s, s, s); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); return g.translate(x, y, z); };
const arch = i => { const a = i / 14 * PI; return [Math.cos(a) * W, WALL + Math.sin(a) * 6.2]; };

// The room is built side by side: back, front, left (with the gate the car comes in through) and right, each with half of the roof where it touches it. A side is left out while the camera looks in from behind it.
const SIDES = ['back', 'front', 'left', 'right'], GATE = { hw: 2.5, h: 5.1 }, len = FRONT - BACK, mid = (FRONT + BACK) / 2, archY = x => Math.sqrt(Math.max(0, 1 - (x / W) ** 2)) * 6.2 + WALL;
function sideWall(s) { // corrugated wall, ribs and half the roof. s: -1 left, 1 right
  const l = [], gate = s < 0, spans = gate ? [[BACK, -GATE.hw], [GATE.hw, FRONT]] : [[BACK, FRONT]];
  for (const [a, b] of spans) { l.push(box(.12, WALL, b - a, '#4b585b', s * W, WALL / 2, (a + b) / 2)); for (let z = a + .5; z < b; z += .8) l.push(box(.07, WALL, .12, '#59686b', s * (W - .07), WALL / 2, z)); }
  for (let i = 0; i < 7; i++) { const n = s > 0 ? i : 13 - i, [x0, y0] = arch(n), [x1, y1] = arch(n + 1), a = Math.atan2(y1 - y0, x1 - x0), d = Math.hypot(x1 - x0, y1 - y0), x = (x0 + x1) / 2, y = (y0 + y1) / 2, open = gate && i < 2; for (const [p, q] of open ? spans : [[BACK, FRONT]]) l.push(box(d + .05, .1, q - p, i % 2 ? '#445154' : '#4a585b', x, y, (p + q) / 2, 0, 0, a)); for (let z = BACK + .3; z < FRONT; z += 3.4) if (!open || Math.abs(z) > GATE.hw) l.push(box(d + .1, .22, .16, RIB, x - x * .012, y - .16, z, 0, 0, a)); }
  for (let z = BACK + .3; z < FRONT; z += 3.4) if (!gate || Math.abs(z) > GATE.hw) l.push(box(.22, WALL, .16, RIB, s * (W - .15), WALL / 2, z));
  if (gate) { const { hw, h } = GATE; for (const q of [-1, 1]) { l.push(box(.34, h, .34, '#c9a63a', -W + .55, h / 2, q * (hw + .05))); for (let i = 0; i < 6; i++) l.push(box(.36, .40, .36, '#1d2123', -W + .55, .45 + i * .82, q * (hw + .05))); } l.push(box(.34, 1.5, hw * 2 + .3, '#4b585b', -W + .75, h + .75, 0), box(.40, .30, hw * 2 + .4, '#c9a63a', -W + .75, h + .15, 0)); }
  return l;
}
function endWall(z, s) { // s: which way the inside is
  const l = [box(W * 2, WALL, .12, '#435053', 0, WALL / 2, z)]; for (let i = 0; i < 13; i++) { const [xa, ya] = arch(i), [xb, yb] = arch(i + 1), y1 = Math.min(ya, yb); l.push(box(Math.abs(xa - xb), y1 - WALL + .6, .12, '#435053', (xa + xb) / 2, (y1 + WALL + .3) / 2, z)); } for (let x = -W + .4; x < W; x += .55) l.push(box(.10, archY(x) - .2, .07, '#55646a', x, (archY(x) - .2) / 2, z + .08 * s)); return l;
}
function floorOf() {
  const l = [box(W * 2, .2, len, '#5a5f5c', 0, -.1, mid)];
  for (const s of [-1, 1]) l.push(box(13, .015, .12, '#c9a63a', -4.1, .008, s * 2.3)); for (let i = 0; i < 9; i++) l.push(box(.16, .015, .5, i % 2 ? '#1d2123' : '#c9a63a', 5.6, .008, -2 + i * .5)); // the lane from the gate, and where to stop
  for (const [x, z, r] of [[-3.8, 3.4, .6], [2.6, 5.2, .8], [5.6, -4, .5], [-.4, .3, .7], [3, 9, .6]]) l.push(cyl(r, r, .006, '#3c4040', x, .006, z, 0, 0, 0, 18)); // old oil
  return l;
}
function wheel(x, y, z, r, rx = 0, ry = 0, rim = '#8b9193') { return [cyl(r, r, r * .55, '#17191a', x, y, z, rx, ry, 0, 20), cyl(r * .62, r * .62, r * .57, rim, x, y, z, rx, ry, 0, 14), cyl(r * .2, r * .2, r * .6, DARK, x, y, z, rx, ry, 0, 8)]; }
function bench(x, z, ry, w = 3.2) { const l = [box(w, .10, .85, WOOD, 0, .92, 0), box(w, .05, .7, '#5b452d', 0, .35, 0), ...[-1, 1].flatMap(s => [-1, 1].map(q => box(.09, .9, .09, DARK, s * (w / 2 - .1), .45, q * .34)))]; return put(merge(l), x, 0, z, ry); }
function parts() {
  const l = [], Z = BACK + .55, rifle = (x, y) => l.push(put(gunGeometry.rifle(), x, y, BACK + .30, 0, 1.55)), mount = (x, y, n, s = 1.5) => l.push(put(mg(n), x, y, BACK + .42, 0, s));
  // the gun wall, left of the middle
  l.push(box(6.2, 2.7, .10, '#2b3336', -4.2, 2.25, BACK + .16), box(6.3, .08, .14, HOT, -4.2, 3.64, BACK + .18)); for (let i = 0; i < 4; i++) rifle(-6.9 + (i % 2) * 2.6, 3.2 - (i / 2 | 0) * .55); mount(-6.6, 1.75, 2); mount(-4.4, 1.75, 3); mount(-6.6, 1.15, 1); mount(-4.4, 1.15, 2); for (let i = 0; i < 5; i++) l.push(box(.06, .9 + (i % 3) * .12, .05, i % 2 ? STEEL : HOT, -2.4 + i * .24, 2.7, BACK + .26), box(.16, .10, .06, DARK, -2.4 + i * .24, 3.16, BACK + .26));
  // two gatlings on stands
  for (const [x, z, a] of [[-6.6, -5.9, -.35], [5.9, -6.2, -2.6]]) l.push(put(merge([gatBase(), gatHead(3).translate(0, .46, 0), gatBarrels().translate(.18, .46, 0)]), x, .62, z, a, 1.35), put(merge([box(1.1, .5, 1.0, '#363f25', 0, .37, 0), box(1.2, .12, 1.1, DARK, 0, .06, 0), box(.7, .1, 1.02, SAND, 0, .42, 0)]), x, 0, z, a));
  // crates, shells and drums
  const crate = (x, y, z, a, c = OLIVE) => l.push(put(merge([box(1.1, .5, .6, c, 0, .25, 0), box(1.14, .07, .64, '#363f25', 0, .5, 0), box(.36, .16, .62, SAND, 0, .27, 0)]), x, y, z, a)); crate(-8.6, 0, -4.4, .5); crate(-8.7, .54, -4.5, .3); crate(-8.2, 0, -3.4, 1.3, '#5b5136'); crate(-4.6, 0, -8.2, .1); crate(-3.4, 0, -8.3, -.1); crate(-4.0, .54, -8.25, .05); for (let i = 0; i < 7; i++) l.push(cyl(.07, .07, .42, '#b08a3c', -2.4 + i * .17, .21, -8.3 + (i % 2) * .14, 0, 0, 0, 8), cyl(.012, .07, .16, '#8b3b28', -2.4 + i * .17, .50, -8.3 + (i % 2) * .14, 0, 0, 0, 8));
  for (const [x, z, c] of [[8.9, -7.6, RUST], [8.2, -8.4, '#355a5e'], [9.2, -6.6, '#355a5e']]) l.push(cyl(.34, .34, .95, c, x, .48, z, 0, 0, 0, 16), ...[.2, .5, .8].map(y => cyl(.355, .355, .04, DARK, x, y, z, 0, 0, 0, 16)));
  // plates with spikes, leaning on the wall
  for (let i = 0; i < 4; i++) { const x = .4 + i * 1.05, g = [box(.95, 1.5, .06, ['#6d7a7d', '#5c686b', '#7a6a58', '#66757a'][i], 0, .75, 0), ...[.2, 1.3].flatMap(y => [-.38, .38].map(q => cyl(.03, .03, .04, DARK, q, y, .04, PI / 2, 0, 0, 6)))]; if (i % 2) for (const y of [.45, 1.05]) for (const q of [-.25, .05, .33]) g.push(cyl(.005, .05, .42, '#b9c2c4', q, y, .22, PI / 2, 0, 0, 6)); l.push(put(merge(g), x, 0, BACK + .62, 0, 1, 0, -.18)); }
  // solar panels and coils for the shock
  l.push(put(merge([box(1.5, .05, .95, '#142a4a', 0, 0, 0), box(1.56, .03, 1.0, '#9aa4a6', 0, -.02, 0), ...[-.5, 0, .5].map(x => box(.02, .055, .95, '#5f7fa8', x, 0, 0)), box(1.5, .055, .02, '#5f7fa8', 0, 0, 0)]), 3.4, 2.75, BACK + .3, 0, 1.2, 0, PI / 2)); for (const x of [.8, 1.3]) l.push(cyl(.10, .14, .7, '#8a4f2a', x, 2.7, BACK + .32, 0, 0, 0, 12), cyl(.16, .16, .10, '#b9c2c4', x, 3.1, BACK + .32, 0, 0, 0, 12));
  // workbench with a vice, a gun in parts and a tool chest
  l.push(bench(7.2, -4.0, -PI / 2 + .1), bench(-9.4, 6.2, PI / 2)); l.push(put(mg(3), 7.1, 1.08, -3.4, 1.3, 1.3), put(gunGeometry.pistol ? gunGeometry.pistol() : gunGeometry.rifle(), 7.2, 1.02, -4.6, .6, 1.4, 0, PI / 2), box(.22, .22, .3, '#2f5a66', 7.0, 1.08, -5.2), put(merge([box(.9, 1.1, .6, '#9c3a26', 0, .62, 0), ...[.3, .55, .8, 1.02].map(y => box(.8, .03, .02, '#d8d2c2', 0, y, .31))]), 8.9, 0, -1.6, -PI / 2));
  // wheels, and an engine on a hoist
  for (let i = 0; i < 4; i++) l.push(...wheel(-9.0 + (i > 2 ? .9 : 0), .17 + (i > 2 ? .15 : i * .34), 9.4, .46)); for (let i = 0; i < 3; i++) l.push(...wheel(5.1 + i * .95, .5, BACK + .55, .5, PI / 2 - .16, 0, i % 2 ? '#c9a63a' : '#8b9193'));
  l.push(put(merge([box(1.5, .10, .12, HOT, 0, .1, -.5), box(1.5, .10, .12, HOT, 0, .1, .5), box(.14, 2.5, .14, HOT, -.65, 1.3, 0), box(1.7, .14, .14, HOT, .1, 2.5, 0), cyl(.015, .015, .9, '#b9c2c4', .8, 2.0, 0), box(.75, .55, .5, '#555d60', .8, 1.25, 0), box(.8, .12, .56, '#8b3b28', .8, 1.58, 0), ...[-.24, 0, .24].flatMap(x => [-1, 1].map(s => cyl(.05, .05, .26, '#8a7a5c', .8 + x, 1.2, s * .34, s * .9, 0, 0, 8))), cyl(.2, .2, .08, DARK, 1.24, 1.2, 0, 0, 0, PI / 2, 14)]), -7.4, 0, -7.6, -.5));
  // the front: a big shut sliding door, shelves with ammunition, two zombies of cardboard to shoot at
  for (const s of [-1, 1]) { l.push(box(4.1, 5.2, .10, s < 0 ? '#55666a' : '#4e5f63', s * 2.08, 2.6, FRONT - .22), box(.16, .8, .10, '#c9a63a', s * .35, 2.0, FRONT - .32)); for (let i = 0; i < 7; i++) l.push(box(.08, 5.1, .06, '#65777b', s * (.45 + i * .56), 2.6, FRONT - .30)); for (let i = 0; i < 8; i++) l.push(box(.5, .34, .03, i % 2 ? '#1d2123' : '#c9a63a', s * (.28 + i * .5), .22, FRONT - .34)); } l.push(box(8.8, .18, .2, DARK, 0, 5.32, FRONT - .3));
  { const X = 7.4, g = []; for (const y of [.12, 1.0, 1.9, 2.8]) g.push(box(3.2, .07, .8, STEEL, X, y, FRONT - .7)); for (const a of [-1.55, 1.55]) for (const q of [-.35, .35]) g.push(box(.07, 3.2, .07, DARK, X + a, 1.6, FRONT - .7 + q)); for (let i = 0; i < 11; i++) { const y = [.16, 1.04, 1.94][i % 3], x = X - 1.15 + (i / 3 | 0) * .75; g.push(box(.58, .42 - (i % 2) * .1, .5, [OLIVE, '#5b5136', '#7a4a2c', '#3f4f55'][i % 4], x, y + .24, FRONT - .7), box(.60, .05, .1, SAND, x, y + .26, FRONT - .96)); } for (let i = 0; i < 8; i++) g.push(cyl(.06, .06, .34, '#b08a3c', X - 1.2 + i * .34, 3.0, FRONT - .7, 0, 0, 0, 8)); l.push(...g); }
  for (const [x, c] of [[-6.2, '#6f8a4a'], [-7.9, '#7d9455']]) l.push(put(merge([box(.06, 1.5, .06, WOOD, 0, .6, .06), cyl(.24, .24, .05, c, 0, 1.92, 0, PI / 2, 0, 0, 14), box(.62, .85, .05, c, 0, 1.28, 0), box(.7, .16, .05, c, -.5, 1.55, 0, 0, 0, .35), box(.7, .16, .05, c, .5, 1.55, 0, 0, 0, .1), box(.22, .8, .05, c, -.17, .48, 0), box(.22, .8, .05, c, .17, .48, 0), cyl(.20, .20, .02, '#e9e2cf', 0, 1.3, -.03, PI / 2, 0, 0, 16), cyl(.12, .12, .02, '#b3231c', 0, 1.3, -.04, PI / 2, 0, 0, 16), ...[[.1, 1.5], [-.2, 1.1], [.04, 1.95], [.22, 1.25]].map(([a, b]) => cyl(.025, .025, .02, '#14181a', a, b, -.045, PI / 2, 0, 0, 7))]), x, 0, FRONT - 1.1, x < -7 ? .3 : .1));
  // the right wall: lockers, a map of the islands, gas bottles for welding, armour on a trolley
  for (let i = 0; i < 4; i++) l.push(box(.55, 2.1, .78, ['#4a6470', '#526d79'][i % 2], W - .5, 1.05, 4.4 + i * .82), box(.03, .34, .5, '#2b3a41', W - .79, 1.7, 4.4 + i * .82), box(.05, .16, .05, '#c9b48a', W - .80, 1.1, 4.65 + i * .82));
  l.push(box(.06, 1.7, 2.6, WOOD, W - .22, 2.1, 1.6), box(.05, 1.5, 2.4, '#3f6f80', W - .26, 2.1, 1.6), ...[[1.0, 2.5, .3, '#8a9a5a'], [1.9, 2.4, .26, '#c9a56a'], [2.4, 1.8, .24, '#4d7a3f'], [1.4, 1.8, .22, '#dfe6ea'], [.8, 1.7, .2, '#8a8d8c'], [2.4, 2.6, .14, '#c98a3a']].map(([z, y, r, c]) => cyl(r, r, .02, c, W - .30, y, z, 0, 0, PI / 2, 10)));
  for (const [z, c] of [[8.6, '#2f5f8a'], [9.05, '#8a2f24']]) l.push(cyl(.17, .17, 1.35, c, W - .8, .75, z, 0, 0, 0, 12), cyl(.05, .15, .2, c, W - .8, 1.5, z, 0, 0, 0, 10), cyl(.03, .03, .14, '#c9b48a', W - .8, 1.66, z, 0, 0, 0, 6)); l.push(box(.7, .08, 1.1, HOT, W - .8, .10, 8.82));
  // the left wall beyond the gate: spikes in a rack, cans, tubes of the shock
  for (let i = 0; i < 6; i++) l.push(cyl(.01, .06, 1.5, '#b9c2c4', -W + .5, .85, 3.2 + i * .22, 0, 0, .12, 7)); l.push(box(.4, .10, 1.5, WOOD, -W + .5, .12, 3.75), box(.10, .08, 1.5, WOOD, -W + .3, 1.1, 3.75)); for (let i = 0; i < 5; i++) l.push(box(.24, .44, .34, i % 2 ? '#6a2f25' : OLIVE, -W + .55 + (i > 2 ? .4 : 0), .22, 11.2 + (i % 3) * .44)); l.push(put(mg(2), -9.35, 1.08, 6.8, -1.2, 1.3), box(.3, .2, .2, '#2f5a66', -9.4, 1.07, 5.4), box(.08, 1.3, 2.4, '#2b3336', -W + .25, 2.2, 6.2)); for (let i = 0; i < 6; i++) l.push(box(.05, .5 + (i % 3) * .14, .07, i % 2 ? STEEL : HOT, -W + .33, 2.3, 5.3 + i * .36));
  return l;
}
// What stands in front of the gate, on the concrete
function front() {
  const l = [], X = -W, sack = (x, z, a, n = 4) => { for (let h = 0; h < 3; h++) for (let i = 0; i < n - (h > 1 ? 1 : 0); i++) { const d = (i - (n - 1) / 2 + (h & 1 ? .25 : 0)) * .74; l.push(box(.70, .24, .40, h & 1 ? '#8d8063' : SAND, x + Math.cos(a) * d, .13 + h * .23, z - Math.sin(a) * d, 0, a)); } }; sack(X - 2.6, -4.6, PI / 2, 5); sack(X - 3.8, -6.3, 0, 4); sack(X - 2.4, 6.6, PI / 2, 4);
  for (const [x, z, c] of [[X - 1.1, -3.6, RUST], [X - 1.7, -4.0, OLIVE], [X - 1.0, 4.4, RUST]]) l.push(cyl(.30, .30, .9, c, x, .45, z, 0, 0, 0, 14), cyl(.315, .315, .04, DARK, x, .62, z, 0, 0, 0, 14));
  for (const q of [-1, 1]) l.push(box(.24, GATE.h + .2, .3, '#c9a63a', X - .24, GATE.h / 2, q * (GATE.hw + .14)), box(.5, .08, .08, DARK, X - .4, GATE.h + 1.25, q * 3.35), cyl(.10, .26, .24, DARK, X - .6, GATE.h + 1.16, q * 3.35)); l.push(box(.16, .22, GATE.hw * 4 + .6, DARK, X - .36, GATE.h + .30, 0)); // frame, lamps, the rail the doors hang on
  return l;
}
// The hangar from outside: corrugated walls and roof, a row of windows, and the concrete it stands on. The room's own walls are only seen from inside
function shell() {
  const l = [], E = .16, A = '#566468', B = '#667478', roof = i => { const a = i / 14 * PI; return [Math.cos(a) * (W + E), WALL + Math.sin(a) * (6.2 + E)]; };
  for (let i = 0; i < 14; i++) { const [x0, y0] = roof(i), [x1, y1] = roof(i + 1), a = Math.atan2(y1 - y0, x1 - x0), d = Math.hypot(x1 - x0, y1 - y0), x = (x0 + x1) / 2, y = (y0 + y1) / 2, side = i > 11; // the lowest part over the gate leaves the opening free
    const low = side && Math.min(y0, y1) < GATE.h; for (const [p, q] of low ? [[BACK - E, -GATE.hw], [GATE.hw, FRONT + E]] : [[BACK - E, FRONT + E]]) l.push(box(d + .06, .08, q - p, i % 5 === 2 ? RUST : i % 2 ? A : B, x, y, (p + q) / 2, 0, 0, a)); for (let z = BACK; z < FRONT + E; z += 1.42) if (!low || Math.abs(z) > GATE.hw + .1) l.push(box(d + .06, .16, .16, '#78868a', x, y, z, 0, 0, a)); }
  for (const s of [-1, 1]) for (const [p, q] of s < 0 ? [[BACK - E, -GATE.hw], [GATE.hw, FRONT + E]] : [[BACK - E, FRONT + E]]) { l.push(box(.08, WALL, q - p, B, s * (W + E), WALL / 2, (p + q) / 2), box(.14, .7, q - p, '#3c4549', s * (W + E), .35, (p + q) / 2)); for (let z = p + .35; z < q; z += .71) l.push(box(.14, WALL, .14, '#78868a', s * (W + E), WALL / 2, z)); }
  for (const [z, s] of [[BACK - E, -1], [FRONT + E, 1]]) { for (let i = 0; i < 14; i++) { const [xa, ya] = roof(i), [xb, yb] = roof(i + 1); l.push(box(xa - xb + .01, (ya + yb) / 2, .08, i % 2 ? A : B, (xa + xb) / 2, (ya + yb) / 4, z)); } for (let x = -W + .3; x < W; x += .7) l.push(box(.14, archY(x), .12, '#78868a', x, archY(x) / 2, z + s * .05)); l.push(box(W * 2, .7, .16, '#3c4549', 0, .35, z)); for (const x of [-6, -2, 2, 6]) l.push(box(2.2, 1.0, .2, DARK, x, 3.3, z + s * .05), box(2.0, .8, .22, '#9fb4b8', x, 3.3, z + s * .06), box(.08, .8, .26, DARK, x, 3.3, z + s * .06)); }
  { const h = GATE.h, w = GATE.hw * 2 + .1; l.push(box(1.7, 2.4, w + 4.6, A, -W + .55, h + 1.2, 0), box(1.9, .2, w + 5, RUST, -W + .5, h + 2.45, 0)); } // the box over the gate carries the sign
  return l;
}
const slab = () => [box(W * 2 + .9, 3, len + .9, '#6d6c66', 0, -1.53, mid), box(APRON, 3, 15.4, '#77766e', -W - APRON / 2, -1.51, 0)];
// What lies further out when the hangar has no place on the island. The camera comes past on the +z side, so everything tall stands on the other one or far out.
function yard() {
  const l = [box(46, .02, 5.4, '#4a4a46', -W - 23, -.02, 0), box(4, .03, 7, '#77766e', -W - 2, -.005, 0)], X = -W; for (let i = 0; i < 8; i++) l.push(box(1.6, .01, .14, '#b99a3c', X - 7 - i * 4, -.004, 0));
  for (const [x, z, c, y, a] of [[X - 9, -12, '#7a4031', 0, .1], [X - 9.6, -12.4, '#3f5a5e', 2.5, -.12], [X - 19, -14.5, '#6b6a3a', 0, -.5]]) { const g = [box(6, 2.45, 2.4, c, 0, y + 1.23, 0)]; for (let i = -11; i < 12; i++) for (const q of [-1, 1]) g.push(box(.10, 2.2, .06, '#2a3234', i * .25, y + 1.23, q * 1.2)); l.push(put(merge(g), x, 0, z, a)); }
  for (const s of [-1, 1]) for (let x = X - 46; x < X + 26; x += 4) { const z = s * 21; l.push(box(.12, 3, .12, RIB, x, 1.5, z), ...[.5, 1.3, 2.1, 2.9].map(y => box(4, .035, .035, '#59666a', x + 2, y, z))); } // the fence
  for (const [x, z, h] of [[X - 16, -24, 8], [X - 27, 25, 9], [X - 3, 25, 7], [X - 38, -27, 10], [X + 6, -25, 9]]) { l.push(cyl(.10, .26, h, '#2b2620', x, h / 2, z, 0, 0, 0, 7)); for (let i = 0; i < 6; i++) { const a = i * 2.2, L = 1.2 + (i % 3) * .6, y = h * (.45 + i * .09); l.push(box(L, .09, .09, '#2b2620', x + Math.cos(a) * L * .42, y + L * .25, z - Math.sin(a) * L * .42, 0, a, .55)); } } // dead trees
  return l;
}
function name() { const c = document.createElement('canvas'); c.width = 1024; c.height = 176; const g = c.getContext('2d'); g.fillStyle = '#1b2224'; g.fillRect(0, 0, 1024, 176); g.strokeStyle = '#c9a63a'; g.lineWidth = 9; g.strokeRect(12, 12, 1000, 152); g.fillStyle = '#ece6d2'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 118px ' + getComputedStyle(document.querySelector('#shop h2') || document.body).fontFamily; g.fillText('SURVIVOR WORKSHOP', 512, 94, 940); g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#6b3f2799'; for (let i = 0; i < 40; i++) g.fillRect((i * 263) % 1024, (i * 97) % 176, 3 + i % 5 * 5, 2 + i % 3 * 7); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const NIGHT = '#0b1114', step = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
export class Hangar {
  constructor() {
    this.noise = new ShopNoise(); this.busy = false; this.film = this.wide = 0; this.base = null;
    const s = this.scene = new THREE.Scene(); s.fog = new THREE.Fog('#0b1114', 60, 140); s.background = new THREE.Color('#080c0e'); this.cam = new THREE.PerspectiveCamera(FOV, 1, .5, 120); this.P = new THREE.Vector3(); this.Q = new THREE.Quaternion(); this.side = new THREE.Vector3(0, 0, 1); this.built = false; this.view = { yaw: .55, pitch: .2, zoom: 1 }; this.ride = new DriveIn(); this.at = 0; this.iq = new THREE.Quaternion(); this.hq = new THREE.Quaternion(); this.site = null; this.way = null; this.eq = new THREE.Quaternion(); this.ep = new THREE.Vector3(); this.ev = new THREE.Vector3(); this.warm = false;
    // as many lights of each kind as the island has, so the car needs no other shaders in here
    const key = this.key = new THREE.DirectionalLight('#ffe6c4', 2.6); key.position.set(5, 13, 9); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 34 }); key.shadow.bias = -.0008; key.shadow.normalBias = .05;
    const spot = this.spot = new THREE.SpotLight('#fff0d2', 260, 30, .62, .7, 1.6); spot.position.set(0, 8.4, 1.5); spot.castShadow = true; spot.shadow.mapSize.set(512, 512); spot.shadow.camera.near = 1; spot.shadow.bias = -.002; spot.shadow.normalBias = .04;
    for (const c of [this.cam, key.shadow.camera, spot.shadow.camera]) c.layers.enable(2); // the layer the car is on
    const lamp = (x, y, z, c, v, d) => { const l = new THREE.PointLight(c, v, d, 1.5); l.position.set(x, y, z); return l; }; s.add(key, key.target, this.hemi = new THREE.HemisphereLight('#9fb6c4', '#4a4034', 1.5), spot, spot.target, lamp(-5.2, 4.3, -6.4, '#ffc27a', 46, 13), lamp(5.0, 4.3, -6.4, '#ffc27a', 46, 13), lamp(-6.5, 4.6, 8, '#d6dfe0', 44, 15), lamp(6.5, 4.6, 7, '#d6dfe0', 44, 15));
  }
  build() { // takes a moment, so it is done before anybody opens it
    this.built = true; const hall = this.hall = new THREE.Group(); this.scene.add(hall); const solid = new THREE.MeshLambertMaterial({ vertexColors: true }), lit = this.lit = solid.clone(), add = (l, cast, m = lit, to = hall) => { const o = new THREE.Mesh(merge(l), m); o.castShadow = cast; o.receiveShadow = true; to.add(o); return o; }; const things = { back: [], front: [], left: [], right: [], free: [] }, B = new THREE.Box3(), V = new THREE.Vector3(); this.floor = add(floorOf(), false);
    for (const g of parts()) { B.setFromBufferAttribute(g.attributes.position).getCenter(V); things[V.z < -5 ? 'back' : V.z > 11.9 ? 'front' : V.x < -6.5 ? 'left' : V.x > 6.5 ? 'right' : 'free'].push(g); } this.free = add(things.free.length ? things.free : [box(.01, .01, .01, DARK, 0, -.1, 0)], true);
    this.walls = { back: add(endWall(BACK, 1), false), front: add(endWall(FRONT, -1), false), left: add(sideWall(-1), false), right: add(sideWall(1), false) }; this.items = {}; for (const k of SIDES) this.items[k] = add(things[k], true);
    this.leaves = [-1, 1].map(q => { const hw = GATE.hw, l = [box(.12, GATE.h, hw, '#6d7a7d', 0, GATE.h / 2, 0), box(.17, .24, hw, '#c9a63a', 0, .14, 0), box(.17, .16, hw, RIB, 0, GATE.h - .1, 0), box(.2, .7, .1, DARK, 0, 1.2, -q * (hw / 2 - .28))]; for (let z = -hw / 2 + .15; z < hw / 2; z += .32) l.push(box(.17, GATE.h - .3, .06, '#56646a', 0, GATE.h / 2, z)); return add(l, false, solid); }); // two doors that slide apart, outside on the wall
    const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.3, 1.75, 1.1) }), LAMPS = [[-5.2, -6.2], [5, -6.2], [0, 1.5], [0, 9]]; this.bulbs = new THREE.Mesh(merge(LAMPS.map(([x, z]) => cyl(.34, .34, .06, '#fff', x, z > 0 ? 8.3 : 4.6, z, 0, 0, 0, 16))), glow); hall.add(this.bulbs); this.shades = add(LAMPS.flatMap(([x, z]) => { const y = z > 0 ? 8.36 : 4.66; return [cyl(.12, .5, .28, DARK, x, y + .14, z, 0, 0, 0, 16), cyl(.015, .015, z > 0 ? .9 : 3.4, DARK, x, y + (z > 0 ? .6 : 1.9), z)]; }), false);
    const face = this.face = new THREE.Group(), n = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 1).rotateY(-PI / 2), new THREE.MeshLambertMaterial({ map: name(), emissive: '#5b5648' })); n.position.set(-W - .40, GATE.h + 1.35, 0); hall.add(face); add(front(), true, solid, face); add(shell(), true, solid, face); face.add(n, new THREE.Mesh(merge([-1, 1].map(q => cyl(.2, .2, .03, '#fff', -W - .6, GATE.h + 1.03, q * 3.35, 0, 0, 0, 12))), glow)); // what is seen from outside
    this.slab = add(slab(), false, solid); this.slab.castShadow = true; this.ramp = add([box(1, 1, 1, '#77766e', 0, 0, 0)], false, solid); this.ramp.frustumCulled = false;
    this.under = add([box(150, .1, 150, '#11181b', 0, -.4, 0)], false, solid, this.scene); this.plain = new THREE.Mesh(new THREE.PlaneGeometry(260, 260).rotateX(-PI / 2), new THREE.MeshLambertMaterial()); this.plain.position.set(-W - APRON - 130, -.3, 0); this.air = new THREE.Mesh(new THREE.SphereGeometry(100, 16, 10).scale(-1, 1, 1), new THREE.MeshBasicMaterial({ fog: false })); this.scene.add(this.plain, this.air); // the island, seen through the gate from inside
    const out = this.out = new THREE.Group(), g = new THREE.Mesh(merge(yard()), solid); g.castShadow = g.receiveShadow = true; out.add(g); this.scene.add(out);
    if (this.hoist) this.hoist.build();
  }
  // where it stands on the island, or null. S: from findSite()
  settle(S) { this.site = S || null; if (!S || !this.built) return; this.ramped = null; }
  // the ramp follows the ground at its foot
  lay() { const S = this.site; if (this.ramped === S) return; this.ramped = S; const f = way.foot(S), p = this.ramp.geometry.attributes.position, x0 = -W - APRON; if (!this.unit) this.unit = Float32Array.from(p.array); for (let i = 0; i < p.count; i++) { const u = this.unit[i * 3] < 0 ? 1 : 0, top = this.unit[i * 3 + 1] > 0; p.setXYZ(i, x0 - u * (RAMP + .3), (u ? f - .06 : -.012) - (top ? 0 : u ? .4 : 3), this.unit[i * 3 + 2] * 7.2); } p.needsUpdate = true; this.ramp.geometry.computeVertexNormals(); }
  put(home) { const S = this.site, h = this.hall; if (h.parent !== home) home.add(h); h.position.set(S.x, S.y, S.z); h.rotation.set(0, -S.a, 0); h.updateMatrixWorld(true); this.lay(); }
  take() { const h = this.hall; if (h.parent !== this.scene) this.scene.add(h); h.position.set(0, 0, 0); h.rotation.set(0, 0, 0); h.updateMatrixWorld(true); }
  rooms(on) { for (const o of [this.floor, this.free, this.bulbs, this.shades]) o.visible = on; for (const k of SIDES) this.walls[k].visible = this.items[k].visible = on; }
  // the hangar as it stands on the island while the car is parked: doors shut
  stand(home) { if (!this.built) this.build(); if (!this.site) { if (this.hall.parent === home) this.take(); return; } this.put(home); this.rooms(false); this.face.visible = this.slab.visible = this.ramp.visible = true; this.leaves.forEach((o, i) => { o.visible = true; o.position.set(-W - .22, 0, (i ? 1 : -1) * GATE.hw * .5); }); }
  leaveIsland() { if (this.built && this.hall.parent !== this.scene) this.take(); }
  shut() { this.film = this.wide = 0; this.noise.stop(); this.busy = false; this.ride.skip(); }
  open(model, eye) { this.busy = true; this.fresh = true; Object.assign(this.view, { yaw: .55, pitch: .2, zoom: 1 }); this.go(model, eye, false); } // the car rolls off from where the garage's camera (eye) sees it, the doors open, it drives in
  leave(model, eye) { this.go(model, eye, true); } // the same film backwards
  // the middle of the car on the island, for site.js
  static middle(model) { const g = model.geo, r = model.root, f = new THREE.Vector3(1, 0, 0).applyQuaternion(r.quaternion), a = Math.atan2(f.z, f.x), m = (g.x0 + g.x1) / 2; return { x: r.position.x + Math.cos(a) * m, z: r.position.z + Math.sin(a) * m, a, half: (g.x1 - g.x0) / 2 }; }
  go(model, eye, out) { const g = model.geo, half = (g.x1 - g.x0) / 2, r = model.root; this.at = performance.now(); const c = Hangar.middle(model); this.way = this.site ? way(this.site, c, c.half) : null; if (this.way) this.ride.start(W, half, out, 9, this.way); else this.ride.start(W, half, out, this.from(g, r.position, r.quaternion, eye, 0).x + 1 - half - 3.2); }
  // the garage's camera, as if the car stood in here
  from(g, P, Q, eye, low) { const q = this.iq.copy(Q).invert(); this.eq.copy(eye.quaternion).premultiply(q); return this.ep.copy(eye.position).sub(P).applyQuaternion(q).add(this.ev.set(-(g.x0 + g.x1) / 2, .01 - low, 0)); }
  look(on) { this.film = on; } // 1: a little further away, so the crane is in the picture
  turn(dx, dy) { const v = this.view; v.yaw -= dx * .0095; v.pitch = Math.min(1.2, Math.max(.04, v.pitch + dy * .006)); }
  zoom(k) { const v = this.view; v.zoom = Math.min(1.5, Math.max(.4, v.zoom * k)); }
  prepare(...a) { if (!this.warm) { this.fresh = true; this.draw(...a); } } // while nobody waits for it
  // the car on its way over the island, in the hangar's own space: over the ground, with the wheels turned into the bend. rest: how high it stands on a floor at 0
  pose(model, P, Q, rest) {
    const g = model.geo, W1 = this.way, r = model.root, S = this.site, m = (g.x0 + g.x1) / 2, u1 = Math.max(...g.wheels.map(o => o[0])) - m, u2 = Math.min(...g.wheels.map(o => o[0])) - m, p = W1.at(this.ride.x), at = (o, u) => W1.floor(o.x + Math.cos(o.a) * u, o.z + Math.sin(o.a) * u), px = p.x, pz = p.z, a = p.a, k = p.k, s = p.s, y1 = at({ x: px, z: pz, a }, u1), y2 = at({ x: px, z: pz, a }, u2);
    const o = W1.at(-W1.run - W - this.ride.half - GAP), s1 = at(o, u1), s2 = at(o, u2), tilt = Math.atan2(y1 - y2, u1 - u2), tilt0 = Math.atan2(s1 - s2, u1 - u2), e = step(0, 6, s); FW.set(1, 0, 0).applyQuaternion(Q); const yaw = Math.atan2(-FW.z, FW.x);
    H0.setFromEuler(EU.set(0, yaw, tilt0, 'YZX')).invert().multiply(Q).slerp(ONE, e); // how it stood there before
    const y = (y1 + y2) / 2 + (P.y - S.y - (s1 + s2) / 2) * (1 - e) + rest * e; r.quaternion.setFromEuler(EU.set(0, -a, tilt, 'YZX')).multiply(H0); r.position.set(px, y, pz).addScaledVector(FW.set(1, 0, 0).applyQuaternion(r.quaternion), -m);
    const total = W1.run + W + this.ride.half + GAP; return { k, base: u1 - u2, roll: R => { const n = Math.max(1, Math.round(total / (R * 2 * PI))); return -(s / total) * n * 2 * PI; } }; // whole turns, so the wheels end as they began
  }
  // draws the car in here, then hands it back to the island as it was
  // true: the last picture of the way out. eye: the garage's camera. sh: which island lights cast shadows. rows: true when the cards are at the bottom, false when they are on the right
  // isle: the island { scene, sun, hemi, torch, riders, show(cam) }: while the camera is outside, the hangar is simply part of it
  draw(render, model, sh, rows, eye, isle) {
    if (!this.built) this.build(); const now = performance.now(), ride = this.ride, dt = this.fresh ? 0 : Math.max(0, Math.min(.05, (now - this.at) / 1000)); ride.tick(ride.on && ride.out && ride.t - dt * SPEED <= 0 ? (ride.t - .0005) / SPEED : dt); const gone = ride.on && ride.out && ride.t < .001; /* the first picture takes a moment to build */
    let arc = false; if (this.busy) arc = ride.outside < .5 && this.noise.tick(dt) === 'weld' && Math.random() < .5; /* somebody welds in the next bay */ this.at = now;
    const r = model.root, home = r.parent, { P, Q, cam, view, key, spot, hemi, site: S } = this, g = model.geo, w = innerWidth, h = innerHeight; P.copy(r.position); Q.copy(r.quaternion); key.castShadow = sh[0]; spot.castShadow = sh[1];
    const t = ride.on ? ride.t : 99, x = ride.x, away = ride.outside, real = ride.on && !!this.way && !!S, early = ride.on && ride.swapped === ride.out, dive = t < TIMES.go[1] || ride.out ? 0 : -.010 * Math.exp(-(t - TIMES.go[1]) * 5) * Math.cos((t - TIMES.go[1]) * 13); this.leaves.forEach((o, i) => o.position.set(-W - .22, 0, (i ? 1 : -1) * GATE.hw * (.5 + ride.door * .97)));
    // the car
    let low = 0; model.wheels.forEach((m, i) => { low = Math.min(low, m.steer.position.y - g.wheels[i % g.wheels.length][3]); }); const spun = model.wheels.map(m => m.spin ? m.spin.rotation.z : 0), turned = model.wheels.map(m => m.steer.rotation.y); let go = null;
    if (real) go = this.pose(model, P, Q, .01 - low); else { r.position.set(x - (g.x0 + g.x1) / 2, .01 - low, 0); r.quaternion.identity(); } if (!ride.on) (this.base ??= new THREE.Vector3()).copy(r.position); if (dive) r.quaternion.multiply(this.iq.setFromAxisAngle(this.side, -dive));
    model.wheels.forEach((m, i) => { const R = g.wheels[i % g.wheels.length][3]; if (m.spin) m.spin.rotation.z += go ? go.roll(R) : -x / R; if (go) m.steer.rotation.y = -Math.atan(go.k * go.base) * (m.turn ?? 0); });
    // the camera
    const long = g.x1 - g.x0 + 1.3, tan = Math.tan(FOV * PI / 360), a = w / h, d0 = (Math.max(long / (2 * tan * a * (rows ? .94 : .50)), (g.hw * 2 + 3.4) / (2 * tan * (rows ? .42 : .8))) + 1) * view.zoom, d = Math.min(d0 * (1 + .2 * (this.wide += (this.film - this.wide) * Math.min(1, dt * 2.6))), Math.max(d0, (W - .8) / Math.max(.01, Math.abs(Math.sin(view.yaw)) * Math.cos(view.pitch)))) /* not through the wall */, c = Math.cos(view.pitch) * d; cam.aspect = a; cam.position.set(Math.sin(view.yaw) * c, .9 + Math.sin(view.pitch) * d, Math.cos(view.yaw) * c); cam.lookAt(0, (long > 8 ? 1.5 : .9) + this.wide * .8, this.wide * .8); const own = ride.on ? step(4.5, TIMES.end, t) : 1, old = ride.on ? 1 - step(.2, 1.9, t) : 0;
    if (early && real) { this.hq.setFromAxisAngle(UP, -S.a); this.iq.copy(this.hq).invert(); cam.position.copy(eye.position).sub(FW.set(S.x, S.y, S.z)).applyQuaternion(this.iq); cam.quaternion.copy(eye.quaternion).premultiply(this.iq); } else if (early) { cam.position.copy(this.from(g, P, Q, eye, low)); cam.quaternion.copy(this.eq); } ride.view(cam.position, cam.quaternion, rows);
    const e = eye.view && eye.view.enabled ? eye.view : null, sx = (rows ? 0 : w * .235 * own) + (e ? e.offsetX / e.fullWidth * w * old : 0), sy = (rows ? h * .17 * own : 0) + (e ? e.offsetY / e.fullHeight * h * old : 0); cam.fov = FOV + (eye.fov - FOV) * old; const p = cam.position, outdoors = real && p.x < -W + .05; cam.near = outdoors ? 1 : .5; cam.far = outdoors ? eye.far : 400; cam.setViewOffset(w, h, sx, sy, w, h); // the car stands in the part of the picture that is free
    // what can be seen
    const roof = p.y > archY(Math.min(W, Math.abs(p.x))) - .3, out = { back: p.z < BACK + .3, front: p.z > FRONT - .3, left: p.x < -W + .3 || roof, right: p.x > W - .3 || roof }, near = { back: p.z < -4.6, front: p.z > 10.5, left: p.x < -6.6, right: p.x > 6.2 }; for (const s of SIDES) { this.walls[s].visible = !out[s]; this.items[s].visible = !near[s]; }
    const room = !out.back && !out.front && !out.right && !(roof && p.x > -W), gate = ride.on && (p.x < -W + .3 || room); if (ride.on) { if (Math.abs(p.z) < 3) this.items.left.visible = true; if (p.x < -W + .3) for (const s of SIDES) this.walls[s].visible = this.items[s].visible = true; } this.leaves.forEach(o => { o.visible = this.walls.left.visible; }); for (const o of [this.floor, this.free, this.bulbs, this.shades]) o.visible = true;
    this.face.visible = p.x < -W + .05; this.slab.visible = this.ramp.visible = outdoors; this.under.visible = !gate; this.out.visible = gate && !real; this.plain.visible = this.air.visible = gate; this.plain.position.set(real ? -W - APRON - 130 : -W - 60, real ? -.3 : -.04, 0); this.floor.position.y = 0; this.lit.color.setScalar(1);
    this.scene.fog.color.set(NIGHT); if (gate) { const f = isle.scene.fog.color; this.air.material.color.copy(f); this.plain.material.color.copy(isle.ground); this.scene.fog.color.copy(f); }
    // the lights go over from the island's to those in here while the camera comes in
    const L = (a, b) => a + (b - a) * away; key.color.set(arc ? '#cfe2ff' : '#ffe6c4'); key.intensity = 2.6; hemi.color.set('#9fb6c4'); hemi.groundColor.set('#4a4034'); hemi.intensity = 1.5; key.target.position.set(L(0, x), 0, 0);
    if (ride.on) { const { sun } = isle; FW.copy(sun.position).sub(sun.target.position).normalize().applyAxisAngle(UP, real ? S.a : Hangar.middle({ geo: g, root: { position: P, quaternion: Q } }).a).multiplyScalar(18); key.position.set(L(5, x + FW.x), L(13, FW.y), L(9, FW.z)); key.color.lerp(sun.color, away); key.intensity = L(2.6, sun.intensity); hemi.color.lerp(isle.hemi.color, away); hemi.groundColor.lerp(isle.hemi.groundColor, away); hemi.intensity = L(1.5, isle.hemi.intensity); }
    if (real || !ride.on) { key.position.y = Math.max(5, key.position.y); spot.position.set(0, 8.4, 1.5); spot.target.position.set(0, 0, 0); if (!ride.on) key.position.set(5, 13, 9); }
    else { spot.position.set(L(0, -W - 1), L(8.4, 6.6), L(1.5, 0)); spot.target.position.set(L(0, Math.min(x + 2, -W - 5)), 0, 0); }
    const env = model.mats.filter(m => m.userData.env), shine = env.map(m => m.envMapIntensity); for (const [i, m] of env.entries()) m.envMapIntensity = ride.on ? L(m.userData.env * .7, shine[i]) : m.userData.env * .7;
    const cut = []; if (!this.warm) { this.warm = true; this.scene.traverse(o => { if (o.isMesh) o.visible = true; if (o.isMesh && o.frustumCulled) { o.frustumCulled = false; cut.push(o); } }); this.out.visible = this.face.visible = true; } // the first picture draws all of it once, so nothing is built on the way in
    // the picture
    const crowds = isle && isle.riders || [], was = isle ? [isle.sun.position.clone(), isle.sun.target.position.clone(), isle.torch.position.clone(), isle.torch.target.position.clone()] : null; M0.compose(P, Q, SC.set(1, 1, 1)).invert();
    try {
      if (outdoors) {
        this.put(isle.scene); if (!ride.door) this.rooms(false); const i = isle.hemi; this.lit.color.setRGB(...['r', 'g', 'b'].map((k, n) => Math.min(12, Math.max(1, [3.3, 2.9, 2.35][n] / Math.max(.05, i.intensity * i.color[k]))))); // seen from outside its lamps are on, also at night
        this.hall.localToWorld(r.position); r.quaternion.premultiply(this.hq.setFromAxisAngle(UP, -S.a)); cam.position.applyMatrix4(this.hall.matrixWorld); cam.quaternion.premultiply(this.hq); cam.updateMatrixWorld(); r.updateMatrixWorld(true); M1.compose(r.position, r.quaternion, SC).multiply(M0);
        const { sun, torch } = isle, dx = r.position.x - P.x, dz = r.position.z - P.z; for (const o of [sun.position, sun.target.position]) { o.x += dx; o.z += dz; } torch.position.applyMatrix4(M1); torch.target.position.applyMatrix4(M1); for (const o of crowds) { o.matrixAutoUpdate = false; o.matrix.copy(M1); o.matrixWorldNeedsUpdate = true; }
        isle.show(cam);
      } else {
        this.take(); this.scene.add(r); if (ride.on) { M1.compose(r.position, r.quaternion, SC).multiply(M0); for (const o of crowds) { o.matrixAutoUpdate = false; o.matrix.copy(M1); o.matrixWorldNeedsUpdate = true; this.scene.add(o); } } render(this.scene, cam);
      }
    } finally {
      this.fresh = false; for (const o of cut) o.frustumCulled = true; if (r.parent !== home) home.add(r); r.position.copy(P); r.quaternion.copy(Q); model.wheels.forEach((m, i) => { if (m.spin) m.spin.rotation.z = spun[i]; m.steer.rotation.y = turned[i]; }); env.forEach((m, i) => { m.envMapIntensity = shine[i]; }); r.updateMatrixWorld(true);
      if (was) { isle.sun.position.copy(was[0]); isle.sun.target.position.copy(was[1]); isle.torch.position.copy(was[2]); isle.torch.target.position.copy(was[3]); for (const o of crowds) { if (o.parent !== isle.scene) isle.scene.add(o); o.matrix.identity(); o.matrixWorldNeedsUpdate = true; } }
    }
    return gone;
  }
}
const UP = new THREE.Vector3(0, 1, 0), FW = new THREE.Vector3(), SC = new THREE.Vector3(), H0 = new THREE.Quaternion(), ONE = new THREE.Quaternion(), EU = new THREE.Euler(), M0 = new THREE.Matrix4(), M1 = new THREE.Matrix4();
