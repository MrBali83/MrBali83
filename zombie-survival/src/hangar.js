// The workshop: an empty hangar with the car on a turntable, and guns, plates, wheels and tools along the back wall. A scene of its own, drawn instead of the island.
import * as THREE from 'three';
import { geo } from 'engine';
import { mg, gatBase, gatHead, gatBarrels } from './gear.js';
import { gunGeometry } from './people.js';
const { box, cyl, merge } = geo, PI = Math.PI, W = 10.5, BACK = -9.5, FRONT = 34, WALL = 3.2, FOV = 42;
const STEEL = '#6f7a7c', DARK = '#23292c', RIB = '#39464a', OLIVE = '#4d5a34', RUST = '#8a4a2c', HOT = '#c9602c', WOOD = '#7b5c3b', SAND = '#a79a78';
const put = (g, x, y, z, ry = 0, s = 1, rz = 0, rx = 0) => { g.scale(s, s, s); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); return g.translate(x, y, z); };
const arch = i => { const a = i / 14 * PI; return [Math.cos(a) * W, WALL + Math.sin(a) * 6.2]; };

function shellOf() { // corrugated roof, ribs, end wall and floor
  const l = [box(W * 2, .2, FRONT - BACK, '#5a5f5c', 0, -.1, (FRONT + BACK) / 2)], len = FRONT - BACK, mid = (FRONT + BACK) / 2;
  for (const s of [-1, 1]) { l.push(box(.12, WALL, len, '#4b585b', s * W, WALL / 2, mid)); for (let z = BACK + .5; z < 12; z += .8) l.push(box(.07, WALL, .12, '#59686b', s * (W - .07), WALL / 2, z)); }
  for (let i = 0; i < 14; i++) { const [x0, y0] = arch(i), [x1, y1] = arch(i + 1), a = Math.atan2(y1 - y0, x1 - x0), d = Math.hypot(x1 - x0, y1 - y0), x = (x0 + x1) / 2, y = (y0 + y1) / 2; l.push(box(d + .05, .1, len, i % 2 ? '#445154' : '#4a585b', x, y, mid, 0, 0, a)); for (let z = BACK + .3; z < 20; z += 3.4) l.push(box(d + .1, .22, .16, RIB, x - x * .012, y - .16, z, 0, 0, a)); }
  for (let z = BACK + .3; z < 20; z += 3.4) for (const s of [-1, 1]) l.push(box(.22, WALL, .16, RIB, s * (W - .15), WALL / 2, z));
  l.push(box(W * 2, WALL, .12, '#435053', 0, WALL / 2, BACK)); for (let i = 0; i < 13; i++) { const [xa, ya] = arch(i), [xb, yb] = arch(i + 1), y1 = Math.min(ya, yb); l.push(box(Math.abs(xa - xb), y1 - WALL + .6, .12, '#435053', (xa + xb) / 2, (y1 + WALL + .3) / 2, BACK)); } for (let x = -W + .4; x < W; x += .55) l.push(box(.10, Math.sqrt(1 - (x / W) ** 2) * 6.1 + WALL - .1, .07, '#55646a', x, (Math.sqrt(1 - (x / W) ** 2) * 6.1 + WALL - .1) / 2, BACK + .08));
  for (const s of [-1, 1]) l.push(box(.12, .015, 15, '#c9a63a', s * 4.9, .008, .5)); for (let i = 0; i < 9; i++) l.push(box(.5, .015, .16, i % 2 ? '#1d2123' : '#c9a63a', -2 + i * .5, .008, 7.6)); // painted lines
  l.push(cyl(3.1, 3.1, .05, '#4c5254', 0, .02, 0, 0, 0, 0, 48), cyl(3.22, 3.22, .03, '#c9a63a', 0, .012, 0, 0, 0, 0, 48)); for (const [x, z, r] of [[-3.8, 3.4, .6], [2.6, 5.2, .8], [5.6, -2, .5]]) l.push(cyl(r, r, .006, '#3c4040', x, .006, z, 0, 0, 0, 18)); // the turntable, and old oil
  return merge(l);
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
  const crate = (x, y, z, a, c = OLIVE) => l.push(put(merge([box(1.1, .5, .6, c, 0, .25, 0), box(1.14, .07, .64, '#363f25', 0, .5, 0), box(.36, .16, .62, SAND, 0, .27, 0)]), x, y, z, a)); crate(-8.6, 0, -4.4, .5); crate(-8.7, .54, -4.5, .3); crate(-8.4, 0, -2.6, 1.3, '#5b5136'); crate(-4.6, 0, -8.2, .1); crate(-3.4, 0, -8.3, -.1); crate(-4.0, .54, -8.25, .05); for (let i = 0; i < 7; i++) l.push(cyl(.07, .07, .42, '#b08a3c', -2.4 + i * .17, .21, -8.3 + (i % 2) * .14, 0, 0, 0, 8), cyl(.012, .07, .16, '#8b3b28', -2.4 + i * .17, .50, -8.3 + (i % 2) * .14, 0, 0, 0, 8));
  for (const [x, z, c] of [[8.9, -7.6, RUST], [8.2, -8.4, '#355a5e'], [9.2, -6.6, '#355a5e']]) l.push(cyl(.34, .34, .95, c, x, .48, z, 0, 0, 0, 16), ...[.2, .5, .8].map(y => cyl(.355, .355, .04, DARK, x, y, z, 0, 0, 0, 16)));
  // plates with spikes, leaning on the wall
  for (let i = 0; i < 4; i++) { const x = .4 + i * 1.05, g = [box(.95, 1.5, .06, ['#6d7a7d', '#5c686b', '#7a6a58', '#66757a'][i], 0, .75, 0), ...[.2, 1.3].flatMap(y => [-.38, .38].map(q => cyl(.03, .03, .04, DARK, q, y, .04, PI / 2, 0, 0, 6)))]; if (i % 2) for (const y of [.45, 1.05]) for (const q of [-.25, .05, .33]) g.push(cyl(.005, .05, .42, '#b9c2c4', q, y, .22, PI / 2, 0, 0, 6)); l.push(put(merge(g), x, 0, BACK + .62, 0, 1, 0, -.18)); }
  // solar panels and coils for the shock
  l.push(put(merge([box(1.5, .05, .95, '#142a4a', 0, 0, 0), box(1.56, .03, 1.0, '#9aa4a6', 0, -.02, 0), ...[-.5, 0, .5].map(x => box(.02, .055, .95, '#5f7fa8', x, 0, 0)), box(1.5, .055, .02, '#5f7fa8', 0, 0, 0)]), 3.4, 2.75, BACK + .3, 0, 1.2, 0, PI / 2)); for (const x of [.8, 1.3]) l.push(cyl(.10, .14, .7, '#8a4f2a', x, 2.7, BACK + .32, 0, 0, 0, 12), cyl(.16, .16, .10, '#b9c2c4', x, 3.1, BACK + .32, 0, 0, 0, 12));
  // workbench with a vice, a gun in parts and a tool chest
  l.push(bench(7.2, -4.0, -PI / 2 + .1), bench(-9.4, .4, PI / 2)); l.push(put(mg(3), 7.1, 1.08, -3.4, 1.3, 1.3), put(gunGeometry.pistol ? gunGeometry.pistol() : gunGeometry.rifle(), 7.2, 1.02, -4.6, .6, 1.4, 0, PI / 2), box(.22, .22, .3, '#2f5a66', 7.0, 1.08, -5.2), put(merge([box(.9, 1.1, .6, '#9c3a26', 0, .62, 0), ...[.3, .55, .8, 1.02].map(y => box(.8, .03, .02, '#d8d2c2', 0, y, .31))]), 8.9, 0, -1.6, -PI / 2));
  // wheels, and an engine on a hoist
  for (let i = 0; i < 4; i++) l.push(...wheel(-9.0 + (i > 2 ? .9 : 0), .17 + (i > 2 ? .15 : i * .34), 2.9, .46)); for (let i = 0; i < 3; i++) l.push(...wheel(5.1 + i * .95, .5, BACK + .55, .5, PI / 2 - .16, 0, i % 2 ? '#c9a63a' : '#8b9193'));
  l.push(put(merge([box(1.5, .10, .12, HOT, 0, .1, -.5), box(1.5, .10, .12, HOT, 0, .1, .5), box(.14, 2.5, .14, HOT, -.65, 1.3, 0), box(1.7, .14, .14, HOT, .1, 2.5, 0), cyl(.015, .015, .9, '#b9c2c4', .8, 2.0, 0), box(.75, .55, .5, '#555d60', .8, 1.25, 0), box(.8, .12, .56, '#8b3b28', .8, 1.58, 0), ...[-.24, 0, .24].flatMap(x => [-1, 1].map(s => cyl(.05, .05, .26, '#8a7a5c', .8 + x, 1.2, s * .34, s * .9, 0, 0, 8))), cyl(.2, .2, .08, DARK, 1.24, 1.2, 0, 0, 0, PI / 2, 14)]), -7.4, 0, -7.6, -.5));
  return merge(l);
}
export class Hangar {
  constructor() {
    const s = this.scene = new THREE.Scene(); s.fog = new THREE.Fog('#0b1114', 60, 140); s.background = new THREE.Color('#080c0e'); this.cam = new THREE.PerspectiveCamera(FOV, 1, .5, 120); this.P = new THREE.Vector3(); this.Q = new THREE.Quaternion(); this.up = new THREE.Vector3(0, 1, 0); this.built = false;
    // as many lights of each kind as the island has, so the car needs no other shaders in here
    const key = this.key = new THREE.DirectionalLight('#ffe6c4', 2.6); key.position.set(5, 13, 9); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 34 }); key.shadow.bias = -.0008; key.shadow.normalBias = .05;
    const spot = this.spot = new THREE.SpotLight('#fff0d2', 260, 30, .62, .7, 1.6); spot.position.set(0, 8.4, 1.5); spot.castShadow = true; spot.shadow.mapSize.set(512, 512); spot.shadow.camera.near = 1; spot.shadow.bias = -.002; spot.shadow.normalBias = .04;
    for (const c of [this.cam, key.shadow.camera, spot.shadow.camera]) c.layers.enable(2); // the layer the car is on
    const lamp = (x, y, z, c, v, d) => { const l = new THREE.PointLight(c, v, d, 1.5); l.position.set(x, y, z); return l; }; s.add(key, key.target, new THREE.HemisphereLight('#9fb6c4', '#4a4034', 1.5), spot, spot.target, lamp(-5.2, 4.3, -6.4, '#ffc27a', 46, 13), lamp(5.0, 4.3, -6.4, '#ffc27a', 46, 13), lamp(-8, 3.4, 2, '#8fc0d8', 16, 11), lamp(8, 3.4, 2, '#8fc0d8', 16, 11));
  }
  build() { // only once somebody opens it
    this.built = true; const m = new THREE.MeshLambertMaterial({ vertexColors: true }), add = (g, cast) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; this.scene.add(o); }; add(shellOf(), false); add(parts(), true);
    const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.3, 1.75, 1.1) }), L = []; for (const [x, z] of [[-5.2, -6.2], [5, -6.2], [0, 1.5]]) L.push(cyl(.34, .34, .06, '#fff', x, z > 0 ? 8.3 : 4.6, z, 0, 0, 0, 16)); this.scene.add(new THREE.Mesh(merge(L), glow)); add(merge([[-5.2, -6.2], [5, -6.2], [0, 1.5]].flatMap(([x, z]) => { const y = z > 0 ? 8.36 : 4.66; return [cyl(.12, .5, .28, DARK, x, y + .14, z, 0, 0, 0, 16), cyl(.015, .015, 3.4, DARK, x, y + 1.9, z)]; })), false);
  }
  // draws the car in here, then hands it back to the island as it was
  draw(render, model, sh, turn, rows) { // sh: which island lights cast shadows. rows: true when the cards are at the bottom, false when they are on the right
    if (!this.built) this.build(); const r = model.root, home = r.parent, { P, Q, cam } = this, g = model.geo, w = innerWidth, h = innerHeight; P.copy(r.position); Q.copy(r.quaternion); this.key.castShadow = sh[0]; this.spot.castShadow = sh[1];
    let low = 0; model.wheels.forEach((m, i) => { low = Math.min(low, m.steer.position.y - g.wheels[i % g.wheels.length][3]); }); r.position.set(0, .05 - low, 0); r.quaternion.setFromAxisAngle(this.up, turn); r.translateX(-(g.x0 + g.x1) / 2); const env = model.mats.filter(m => m.userData.env); for (const m of env) m.envMapIntensity = m.userData.env * .7;
    const len = g.x1 - g.x0 + 1.3, tan = Math.tan(FOV * PI / 360), a = w / h, d = Math.max(len / (2 * tan * a * (rows ? .94 : .50)), (g.hw * 2 + 3.4) / (2 * tan * (rows ? .42 : .8))) + 1; cam.aspect = a; cam.position.set(0, 1.7 + d * .16, d); cam.lookAt(0, len > 7 ? 1.5 : .9, 0); if (rows) cam.setViewOffset(w, h, 0, h * .17, w, h); else cam.setViewOffset(w, h, w * .235, 0, w, h); // the car stands in the part of the picture that is free
    this.scene.add(r); try { render(this.scene, cam); } finally { home.add(r); r.position.copy(P); r.quaternion.copy(Q); r.updateMatrixWorld(true); }
  }
}
