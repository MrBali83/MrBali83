import * as THREE from 'three';
import { box, cyl, taper, rod, merge, paint, at } from './engine/geo.js';
import { height, HW, RH, PORT, portX, portK, portNear, YARD, yardX, townK } from './terrain.js';
import { HX } from './site.js';
import { glowMat, lit, white, red, face, signMat } from './town.js';
// The airfield on the straight road, in every second gap between the towns: the road itself is the runway. Planes come in now and then, stand on the
// apron for a while and leave again. A car on the runway always goes first: the plane then only makes a low pass.
const W = '#ffffff', G = '#1d2a33', PI = Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/* ---------- buildings ---------- */
export function hangar() { // 20 x 16 m, open towards the runway (-z); a car fits in
  const l = [], n = 12, R = 10, P = i => { const a = PI * i / n; return [Math.cos(a) * R, 3 + Math.sin(a) * 4.4]; };
  for (let i = 0; i < n; i++) { const [x, y] = P(i), [u, v] = P(i + 1), L = Math.hypot(u - x, v - y), a = Math.atan2(v - y, u - x); for (let k = 0; k < 8; k++) l.push(box(L + .05, .14, 1.94, (i + k) % 5 ? '#aab0b1' : '#9aa1a3', (x + u) / 2, (y + v) / 2, -7 + k * 2, 0, 0, a)); l.push(box(L + .06, .22, .3, W, (x + u) / 2, (y + v) / 2, -8, 0, 0, a), box(L, .14, .14, '#5d6467', (x + u) / 2 * .985, (y + v) / 2 - .14, 0, 0, 0, a)); }
  for (const s of [-1, 1]) { l.push(box(.2, 3.1, 16, '#c9c3b4', s * 9.95, 1.5, 0), box(.26, .9, 16.05, W, s * 9.95, .45, 0), box(2.1, 5.2, .2, '#8d9598', s * 8.9, 2.6, -8.15), box(2.0, .3, .24, W, s * 8.9, 3.4, -8.17)); for (let z = -6; z < 8; z += 4) l.push(lit(box(.05, .8, 1.8, W, s * 10.08, 2.3, z))); }
  l.push(box(20, 3.1, .2, '#c9c3b4', 0, 1.5, 7.95)); for (let i = 0; i < 9; i++) { const x = -8.9 + i * 2.225, h = Math.sqrt(Math.max(0, 1 - (x / 10) ** 2)) * 4.4; l.push(box(2.24, h, .18, '#b9b3a4', x, 3 + h / 2, 7.95)); }
  l.push(box(19.6, .05, 15.8, '#7f7c75', 0, .03, 0), box(12, 1.0, .3, G, 0, 6.35, -8.2), white(box(6, .08, .3, W, 0, 6.6, 0)), box(3.4, .95, .9, '#8c683f', -7.6, .5, 6.8), box(1.0, 1.7, .7, '#b5442b', -5.0, .85, 7.2), cyl(.32, .32, .95, '#2f6f78', 8.6, .5, 6.9), cyl(.32, .32, .95, '#c9773a', 7.8, .5, 7.1)); return merge(l);
}
// The player's own garage: the hall of hangar.js seen from outside, 34 x 60 m, its doors towards the runway. What is inside, and the doors themselves, are drawn by hangar.js as soon as somebody comes near
export const GR = { w: 17, front: 29, back: 31 }; // from the middle of its floor: half its width, how far the doors and the far wall are
export const garageSpot = k => ({ x: portX(k) + PORT.G[0], z: HW + PORT.Y + GR.front + .6, k }), inHall = (x, z, m = 0) => { const s = garageSpot(portK(x)); return Math.abs(x - s.x) < GR.w - 1 + m && z - s.z > -GR.front + 1 - m && z - s.z < GR.back - 1 + m; };
export const yardSpot = k => ({ x: yardX(k), z: HW + YARD.Y + GR.front + .6, k }), inYard = (x, z, m = 0) => { const s = yardSpot(townK(x)); return Math.abs(x - s.x) < GR.w - 1 + m && z - s.z > -GR.front + 1 - m && z - s.z < GR.back - 1 + m; }; // the car showroom: the same hall at the end of the town's street
export const shopSpot = k => ({ x: portX(k) + PORT.S[0], z: HW + PORT.Y + HX + .4, a: PI / 2, y: RH - .02, port: k }); // the workshop beside it, as a place for site.js
export const inPort = (x, z) => Math.abs(x - portNear(x)) < 175 && z > HW - 45 && z < HW + 125; // here the workshop is this one, not a house in the desert
function ownHall(TEAL = '#1f5f6b', WALL = '#cfc9ba') {
  const l = [], n = 14, R = GR.w + .36, F = GR.front + .36, B = GR.back + .36, D = 13, top = x => 6.7 + 6.05 * Math.sqrt(Math.max(0, 1 - (x / R) ** 2)), P = i => { const x = Math.cos(PI * i / n) * R; return [x, top(x)]; }, L = F + B, m = (B - F) / 2;
  for (let i = 0; i < n; i++) { const [x, y] = P(i), [u, v] = P(i + 1), w = Math.hypot(u - x, v - y), a = Math.atan2(v - y, u - x), sky = i === 3 || i === n - 4; for (let k = 0; k < 8; k++) l.push(box(w + .06, .16, L / 8 - .03, (i + k) % 4 ? '#9fa7aa' : '#8f989c', (x + u) / 2, (y + v) / 2 + .1, -F + (k + .5) * L / 8, 0, 0, a), ...(sky ? [lit(box(w * .7, .06, 4.2, W, (x + u) / 2, (y + v) / 2 + .2, -F + (k + .5) * L / 8, 0, 0, a))] : [])); for (const z of [-F, B]) l.push(box(w + .08, .42, .5, TEAL, (x + u) / 2, (y + v) / 2 + .1, z, 0, 0, a)); }
  for (const s of [-1, 1]) { l.push(box(.24, 6.8, L, WALL, s * R, 3.4, m), box(.32, 1.1, L + .1, TEAL, s * R, .55, m)); for (let i = 0; i < 8; i++) l.push(lit(box(.06, 1.4, 4.5, W, s * (R + .13), 5.3, -F + (i + .5) * L / 8)), box(.4, 6.8, .4, '#8b959b', s * R, 3.4, -F + i * L / 8)); }
  for (let i = 0; i < 17; i++) { const w = 2 * R / 17, x = -R + (i + .5) * w, h = top(Math.min(Math.abs(x) + w * .3, R)); l.push(box(w + .02, h, .24, i % 2 ? WALL : '#c6bfae', x, h / 2, B)); if (Math.abs(x) > D) l.push(box(w + .02, h, .24, i % 2 ? WALL : '#c6bfae', x, h / 2, -F)); else l.push(box(w + .02, h - 8.3, .24, i % 2 ? WALL : '#c6bfae', x, 8.3 + (h - 8.3) / 2, -F)); }
  l.push(box(2 * R + .1, 1.1, .3, TEAL, 0, .55, B), box(2 * R + 2, .4, .9, '#4d565d', 0, 8.45, -F - .55), box(12.6, 1.95, .3, G, 0, 9.85, -F - .16)); for (const s of [-1, 1]) { l.push(box(4.3, 1.1, .3, TEAL, s * (R - 2.1), .55, -F)); for (const x of [6, 11]) l.push(box(.12, .12, .9, '#3a4046', s * x, 8.75, -F - .9), white(box(.7, .10, .36, W, s * x, 8.66, -F - 1.4))); } return merge(l);
}
function hallSign(name = ' GARAGE') { const c = document.createElement('canvas'); c.width = 512; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#1d2a33'; g.fillRect(0, 0, 512, 64); g.fillStyle = '#ffb648'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 50px "Saira Condensed",sans-serif'; g.fillText(__GAME__.toUpperCase() + name, 256, 35, 490); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshLambertMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .45 }); }
export function tower() { // control tower with a low office at its foot
  const l = [box(9, 3.2, 5.4, '#e8d9bb', 0, 1.6, 0), box(9.2, .3, 5.6, W, 0, 3.3, 0), box(3.2, 11, 3.2, '#d8cdb6', 1.6, 5.5, .4), box(3.3, .5, 3.3, W, 1.6, 7.4, .4), box(3.3, .5, 3.3, W, 1.6, 9.2, .4), taper([-.2, 3.4, 1.8, 10.8], [-1.0, 4.2, 2.6, 11.5], '#8a8f92').translate(0, 0, .4), cyl(2.75, 2.45, 1.7, '#22343d', 1.6, 12.35, .4, 0, PI / 8, 0, 8), cyl(3.05, 3.05, .28, W, 1.6, 13.3, .4, 0, PI / 8, 0, 8), rod([1.6, 13.3, .4], [1.6, 15.8, .4], .05, '#55585e'), red(box(.3, .3, .3, W, 1.6, 15.85, .4)), box(1.6, .5, .5, '#cfd3d4', 2.4, 13.8, .9)];
  for (let i = 0; i < 8; i++) { const a = i * PI / 4 + PI / 8, c = Math.cos(a), s = Math.sin(a); l.push(rod([1.6 + c * 2.45, 11.5, .4 + s * 2.45], [1.6 + c * 2.75, 13.2, .4 + s * 2.75], .07, W), lit(at(box(1.5, .5, .06, W), 1.6 + Math.cos(i * PI / 4) * 2.33, 12.0, .4 + Math.sin(i * PI / 4) * 2.33, 0, PI / 2 - i * PI / 4))); }
  l.push(box(1.1, 2.1, .08, '#2f6f78', -1.2, 1.05, -2.72), lit(box(2.0, 1.1, .06, W, -3.1, 1.8, -2.72)), box(.12, 2.6, 2.6, '#22343d', -4.5, 1.7, 0)); for (const y of [4.6, 6.2, 8.2]) l.push(lit(box(.7, .7, .05, W, 1.6, y, -1.22))); return merge(l);
}
const edge = () => merge([cyl(.14, .2, .3, '#e0a52a', 0, .15, 0, 0, 0, 0, 8), white(paint(at(new THREE.SphereGeometry(.26, 8, 6), 0, .46, 0), W))]);
function sock() { const l = [rod([0, -.2, 0], [0, 5.4, 0], .06, '#d9d5c9', 6)]; for (let i = 0; i < 5; i++) l.push(cyl(.34 - i * .045, .38 - i * .045, .55, i % 2 ? '#f4efe2' : '#e2571f', .35 + i * .53, 5.15 - i * i * .035, 0, 0, 0, -PI / 2 - .05 * i, 10)); return merge(l); }

/* ---------- planes: nose to +x, wheels on y = 0, high wings ---------- */
const gear = (x, z, r, y) => [cyl(r, r, .22, '#1c1c1f', x, r, z, PI / 2, 0, 0, 14), cyl(r * .5, r * .5, .24, '#c9cccf', x, r, z, PI / 2, 0, 0, 10), rod([x, r, z], [x * .9, y, z * .55], .07, '#b9bdbe', 6)];
function tube(p, c, n = 18) { // round body along x: [x, radius, y of the middle]
  const g = new THREE.LatheGeometry(p.map(([x, r]) => new THREE.Vector2(r, x)), n), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getY(i), y = -a.getX(i), z = a.getZ(i); let k = 0; while (k < p.length - 2 && p[k + 1][0] < x) k++; const f = clamp((x - p[k][0]) / (p[k + 1][0] - p[k][0] || 1), 0, 1); a.setXYZ(i, x, y + p[k][2] + (p[k + 1][2] - p[k][2]) * f, z); } const q = g.toNonIndexed(); q.deleteAttribute('normal'); q.computeVertexNormals(); return paint(q, c); }
const wing = (x, y, z0, z1, c0, c1, t, c) => [-1, 1].map(s => { const g = new THREE.BoxGeometry(1, t, 1, 1, 1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const o = p.getZ(i) > 0 ? 1 : 0, w = o ? c1 : c0; p.setXYZ(i, x + p.getX(i) * w, y + p.getY(i) * (p.getX(i) < 0 ? .35 : 1) + o * .12, s * (o ? z1 : z0)); } const q = g.toNonIndexed(); if (s < 0) { const a = q.attributes.position.array; for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { const v = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = v; } } q.computeVertexNormals(); return paint(q, c); });
const fin = (x0, x1, x2, x3, y0, y1, c) => { const s = new THREE.Shape([[x0, y0], [x1, y0], [x2, y1], [x3, y1]].map(p => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth: .16, bevelEnabled: false }); g.translate(0, 0, -.08); return paint(g, c); };
const TAN = '#e2571f', SEA = '#1f7f8c', IV = '#f1ede2';
export function bush(st = TAN) { // one propeller, 11 m long
  const l = [tube([[-6.2, .10, 1.95], [-4.4, .42, 1.75], [-1.6, .78, 1.52], [2.0, .82, 1.5], [3.2, .74, 1.45], [4.4, .52, 1.42], [4.75, .22, 1.42]], IV), ...wing(.9, 2.42, .3, 7.6, 1.85, 1.25, .22, IV), ...wing(.9, 2.45, 6.2, 7.62, 1.5, 1.27, .235, st), ...wing(-5.7, 2.0, 0, 2.5, 1.1, .75, .11, IV), fin(-6.4, -4.4, -5.6, -6.5, 1.9, 4.0, st), taper([1.6, 3.15, .68, 1.75], [1.7, 2.45, .5, 2.33], G)];
  for (const s of [-1, 1]) { l.push(rod([.9, .95, s * .7], [.9, 2.36, s * 3.3], .06, IV, 6), ...gear(.6, s * 1.25, .36, 1.1), box(7.6, .16, .04, st, -.8, 1.42, s * .80)); for (let i = 0; i < 4; i++) l.push(lit(box(.55, .42, .05, W, .9 - i * .95, 1.86, s * (.74 - i * .02)))); } l.push(...gear(3.5, 0, .28, 1.0), box(.7, 1.15, .04, '#d8d2c4', -1.9, 1.45, -.78), red(box(.14, .12, .12, W, -6.2, 4.05, 0))); return merge(l);
}
export function twin() { // two propellers, 18 m long
  const l = [tube([[-9.4, .12, 3.0], [-7.2, .62, 2.55], [-4.2, 1.15, 2.15], [5.2, 1.18, 2.1], [6.8, 1.02, 2.02], [8.1, .60, 1.85], [8.5, .22, 1.78]], IV, 22), ...wing(.6, 3.42, .4, 10.6, 2.3, 1.35, .3, IV), ...wing(.6, 3.45, 9.4, 10.62, 1.55, 1.37, .31, SEA), ...wing(-9.0, 5.75, 0, 3.2, 1.35, .9, .14, IV), fin(-9.3, -6.2, -8.2, -9.6, 2.9, 5.8, SEA), taper([6.35, 7.55, .82, 2.3], [6.3, 6.9, .62, 2.85], G)];
  for (const s of [-1, 1]) { l.push(tube([[-1.8, .2, 3.1], [-.4, .48, 3.05], [2.0, .5, 3.05], [2.9, .28, 3.05]], SEA, 14).translate(0, 0, s * 3.9), ...gear(-.4, s * 1.9, .46, 1.6), box(11.4, .26, .04, SEA, -.2, 1.95, s * 1.18)); for (let i = 0; i < 9; i++) l.push(lit(box(.42, .5, .05, W, 4.6 - i * 1.05, 2.5, s * 1.10))); } l.push(...gear(6.4, 0, .34, 1.4), red(box(.18, .16, .16, W, -9.0, 5.95, 0))); return merge(l);
}
const prop = r => { const l = [cyl(.16, .1, .36, '#c9cccf', .05, 0, 0, 0, 0, -PI / 2, 10)]; for (let i = 0; i < 3; i++) l.push(at(box(.05, r, .2, '#2a2c30', 0, r / 2, 0, 0, .3, 0), 0, 0, 0, i * 2 * PI / 3)); return merge(l); };
const KIND = [{ g: bush, L: 11, hw: .9, x0: -6.2, x1: 4.7, props: [[4.9, 1.42, 0]], r: 1.25, land: 31, sound: 1 }, { g: twin, L: 18, hw: 1.25, x0: -9.4, x1: 8.4, props: [[3.05, 3.05, -3.9], [3.05, 3.05, 3.9]], r: 1.75, land: 36, sound: .8 }];

export function portTypes(T) { const m = glowMat(); T('hangar', hangar(), m, 3); T('tower', tower(), m, 3); T('rlight', edge(), m, 120, false); T('sock', sock(), m, 3); T('bplane', bush(SEA), m, 3); T('ownHall', ownHall(), m, 3); T('carHall', ownHall('#8e2f22', '#e4e0d6'), m, 2); T('fYard', new THREE.PlaneGeometry(12, 1.5).toNonIndexed(), hallSign(' SHOWROOM'), 2, false); T('fHall', new THREE.PlaneGeometry(12, 1.5).toNonIndexed(), hallSign(), 3, false); T('fPort', face(0, 384, 512, 128, 9.6, .9, 0), signMat(), 3, false); }
export const PORTBRK = { rlight: { J: .2, r: .12, h: .4, soft: .04 } };
export const wall = (x, z, hx, hz, h, a = 0) => ({ x, z, hx, hz, ca: Math.cos(a), sa: Math.sin(a), r: Math.hypot(hx, hz), pr: Math.min(1, Math.min(hx, hz) * .9), h, y: RH, kind: 'rock' });
const hallWalls = o => [...[-1, 1].flatMap(q => [wall(o.x + q * (GR.w + .2), o.z + 1, 30.4, .5, 9, PI / 2), wall(o.x + q * 15.3, o.z - GR.front - .5, 2.3, .6, 8)]), wall(o.x, o.z + GR.back + .2, GR.w, .5, 9)];
const yards = new Map(), plans = new Map();
export function yardPlan(k) { // the car showroom of town k
  if (yards.has(k)) return yards.get(k); const o = yardSpot(k), L = [{ t: 'carHall', x: o.x, z: o.z, ry: 0, s: 1 }, { t: 'fYard', x: o.x, z: o.z - GR.front - .7, ry: PI, dy: 9.85, s: 1 }]; for (const s of [-1, 1]) { const e = { t: 'lamp', x: o.x + s * 7.2, z: HW + 17, ry: s > 0 ? PI : 0, s: 1 }; L.push(e, { t: 'pool', x: e.x, z: e.z + (s > 0 ? -1.9 : 1.9), ry: 0, dy: .05, s: 1, of: e }, { t: 'banner', x: o.x + s * 12, z: HW + 22, ry: s * .3, s: 1 }, { t: 'palm', x: o.x + s * 20.5, z: HW + 30, ry: s, s: 1 }); }
  const p = { L, B: hallWalls(o), X: o.x }; yards.set(k, p); if (yards.size > 12) yards.delete(yards.keys().next().value); return p;
}
export function portPlan(k) { // what stands at the airfield of gap k (always odd)
  if (plans.has(k)) return plans.get(k); const X = portX(k), L = [], z = HW + PORT.Z; const hx = X - 20, hz = z + 9;
  L.push({ t: 'hangar', x: hx, z: hz, ry: 0, s: 1, c: [.12, .46, .52] }, { t: 'fPort', x: hx, z: hz - 8.3, ry: PI, dy: 6.35, s: 1 }, { t: 'tower', x: X + 30, z: z + 6, ry: 0, s: 1, c: [.80, .30, .14] }, { t: 'sock', x: X - 74, z: HW + 20, ry: -.5, s: 1 }, { t: 'bplane', x: X - 19, z: HW + 38, ry: -.9, s: 1 });
  const own = garageSpot(k); L.push({ t: 'ownHall', x: own.x, z: own.z, ry: 0, s: 1 }, { t: 'fHall', x: own.x, z: own.z - GR.front - .7, ry: PI, dy: 9.85, s: 1 });
  for (const [u, v] of [[PORT.G[0] - 7.2, 17], [PORT.G[0] + 7.2, 17], [PORT.S[0] + 6, 17], [PORT.S[0] - 13.6, 36]]) { const e = { t: 'lamp', x: X + u, z: HW + v, ry: u === PORT.G[0] + 7.2 ? PI : 0, s: 1 }; L.push(e, { t: 'pool', x: X + u, z: HW + v + (e.ry ? -1.9 : 1.9), ry: 0, dy: .05, s: 1, of: e }); } // along the roads to the hangar and the workshop
  for (const u of [-9, 7]) { const e = { t: 'lamp', x: X + 2 + u, z: z + .6, ry: PI, s: 1 }; L.push(e, { t: 'pool', x: X + 2 + u, z: z - 1.3, ry: 0, dy: .05, s: 1, of: e }); }
  for (let u = -PORT.L; u <= PORT.L; u += 20) for (const s of [-1, 1]) if (s < 0 || Math.abs(u) > PORT.A + 2) L.push({ t: 'rlight', x: X + u, z: HW + s * (PORT.W + .7), ry: 0, s: 1 });
  const B = [...hallWalls(own), wall(hx - 9.95, hz, 8, .3, 7, PI / 2), wall(hx + 9.95, hz, 8, .3, 7, PI / 2), wall(hx, hz + 7.95, 10, .3, 7), wall(hx - 8.9, hz - 8.15, 1.05, .3, 6), wall(hx + 8.9, hz - 8.15, 1.05, .3, 6), wall(X + 30, z + 6, 4.6, 2.8, 14), wall(X - 74, HW + 20, .2, .2, 5), wall(X - 19 - Math.cos(.9) * .7, HW + 38 - Math.sin(.9) * .7, 5.3, .9, 3, .9)];
  const p = { L, B, X, k }; plans.set(k, p); if (plans.size > 12) plans.delete(plans.keys().next().value); return p;
}

/* ---------- flying ---------- */
const TOUCH = -185, NEAR = 420, SLOPE = .085, STAND = [9, 27]; // along the runway as seen from the pilot: where the wheels touch down; how near the player must be; the angle; the place on the apron
export class Planes {
  constructor(scene) {
    const base = glowMat(), old = base.onBeforeCompile; base.onBeforeCompile = (sh, r) => { old(sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', '#ifdef USE_FOG\ngl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,smoothstep(150.,400.,vFogDepth));\n#endif'); }; base.customProgramCacheKey = () => 'plane'; // seen from further away than things on the ground
    const I = (g, n) => { const m = new THREE.InstancedMesh(g, base, n); m.frustumCulled = false; m.castShadow = true; m.visible = false; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); scene.add(m); return m; };
    this.m = KIND.map(k => ({ body: I(k.g(), 1), prop: I(prop(k.r), k.props.length) })); { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,250,230,1)'); q.addColorStop(.18, 'rgba(255,240,200,.75)'); q.addColorStop(1, 'rgba(255,220,160,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); this.lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); this.lamp.visible = false; scene.add(this.lamp); }
    this.wait = 6; this.p = null; this.cols = []; this.near = null; this.n = 0; this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler(0, 0, 0, 'YZX'); this.V = new THREE.Vector3(); this.S = new THREE.Vector3(1, 1, 1); this.B = new THREE.Matrix4();
  }
  clear() { this.p = null; this.cols = []; this.near = null; this.wait = 6; this.show(); }
  // free: nobody is on the runway, and nobody gets there within the next half minute
  free(X, who, s = 30) { return who.every(c => { if (Math.abs(c.z - HW) > PORT.W + 6) return true; const u = c.x - X, d = Math.abs(u) - PORT.L; if (d < 150) return false; const v = -Math.sign(u) * (c.vx || 0); return v < 1 || d / v > s; }); }
  start(X, kind = Math.random() < .55 ? 0 : 1, dir = Math.random() < .5 ? 1 : -1) { this.n++; const K = KIND[kind]; this.p = { K, kind, dir, X, st: 'in', u: TOUCH - 560, w: 0, y: 560 * SLOPE, a: 0, pitch: -.04, roll: 0, v: K.land + 6, vy: 0, t: 0, spin: 0, land: null }; return this.p; }
  // who: [{ x, z, vx, vz }], the player first. calm: false while a storm or thick fog keeps planes away
  update(dt, who, calm) {
    const me = who[0], X = portNear(me.x), d = Math.max(Math.abs(me.x - X) - PORT.L * .4, Math.abs(me.z - HW)); let p = this.p;
    if (p && Math.abs(me.x - p.X) > 1100) { this.clear(); p = null; } if (!p) { this.near = null; if (d < NEAR && calm && (this.wait -= dt) <= 0) p = this.start(X); else { this.show(); return; } }
    this.fly(p, dt, who.filter(c => c), calm); if (!this.p) { this.cols = []; this.near = null; this.show(); return; }
    p.x = p.X + p.u * p.dir; p.z = HW + p.w; p.spin += dt * (p.st === 'park' ? p.idle * 38 : 38); const c = Math.cos(p.a), s = Math.sin(p.a), fx = c * p.dir, fz = s, mid = (p.K.x0 + p.K.x1) / 2, hx = (p.K.x1 - p.K.x0) / 2 - .4; // the body stops a car only while it stands or rolls slowly
    this.cols = p.y < .5 && p.v < 12 ? [{ x: p.x + fx * mid, z: p.z + fz * mid, hx, hz: p.K.hw, ca: fx, sa: fz, r: hx + p.K.hw, pr: p.K.hw * .9, h: 3, y: RH, kind: 'rock' }] : [];
    const D = Math.hypot(p.x - me.x, p.z - me.z, p.y), side = ((p.x - me.x) * -(me.fz || 0) + (p.z - me.z) * (me.fx || 1)) / (D || 1), away = ((p.x - me.x) * (fx * p.v - (me.vx || 0)) + (p.z - me.z) * (fz * p.v - (me.vz || 0))) / (D || 1); this.near = D < 420 ? { d: D, side, rate: p.K.sound * clamp(1 - away / 340, .8, 1.25), v: p.st === 'park' ? p.idle * .35 : p.v < 14 && p.y < 1 && p.st !== 'roll' ? .45 : 1 } : null;
  }
  // turns towards a point of the apron like a car, and stops for everybody who stands in the way
  taxi(p, dt, u, w, want, who) {
    const du = u - p.u, dw = w - p.w, D = Math.hypot(du, dw), turn = clamp(wrap(Math.atan2(dw, du) - p.a) * 2, -.75, .75), c = Math.cos(p.a), s = Math.sin(p.a); const stop = who.some(q => { const a = (q.x - p.X) * p.dir - p.u, b = q.z - HW - p.w, f = a * c + b * s, g = Math.abs(-a * s + b * c); return f > 0 && f < p.K.x1 + 9 && g < 5; });
    p.v += clamp((stop ? 0 : want) - p.v, -7 * dt, 2.5 * dt); if (p.v > .3) p.a = wrap(p.a + turn * dt * Math.min(1, p.v / 3)); p.u += Math.cos(p.a) * p.v * dt; p.w += Math.sin(p.a) * p.v * dt; return D;
  }
  fly(p, dt, who, calm) {
    const K = p.K; p.t += dt; const go = st => { p.st = st; p.t = 0; }, ahead = r => who.some(q => { const a = (q.x - p.X) * p.dir - p.u; return Math.abs(q.z - HW) < PORT.W + 2 && a > -6 && a < r; });
    if (p.st === 'in') { // down the slope; the decision falls well before the runway, and again until the wheels are down
      p.u += p.v * dt; const left = TOUCH - p.u; p.v += clamp(K.land - p.v, -1.5 * dt, 1.5 * dt); const y = left > 0 ? Math.max(0, left * SLOPE - 1.4 * (1 - ease(0, 90, left))) : 0; p.vy = (y - p.y) / dt; p.y = y; p.pitch += ((left < 90 ? .075 : -.03) - p.pitch) * Math.min(1, dt * 1.6); p.roll = Math.sin(p.t * .9) * .02 * Math.min(1, p.y / 8);
      if (left < 260 && !p.land || p.y > 0 && ahead(260 + left)) { if (p.land = p.land !== false && this.free(p.X, who) && calm) return; p.land = false; go('over'); return; } if (p.y <= 0) { p.touch = 1; go('stop'); }
    } else if (p.st === 'over') { // low pass, then away
      const low = p.u < PORT.L - 60, want = low ? 13 : 90; p.v = Math.min(K.land + 14, p.v + 3 * dt); p.vy += clamp((p.y < 11 || !low ? clamp((want - p.y) * .9, -6, 11) : clamp((want - p.y) * .5, -5, 5)) - p.vy, -9 * dt, 9 * dt); p.y = Math.max(0, p.y + p.vy * dt); p.u += p.v * dt; p.w += (0 - p.w) * Math.min(1, dt); p.a += (0 - p.a) * Math.min(1, dt); p.pitch += (clamp(p.vy / p.v, -.1, .3) - p.pitch) * Math.min(1, dt * 2); this.clearOf(p, who); if (p.u > 900) this.done();
    } else if (p.st === 'stop') { // rolls out, but takes off again when a car turns up in front of it
      p.pitch += (0 - p.pitch) * Math.min(1, dt * 2.5); p.roll = 0; p.u += p.v * dt; if (p.v > 17 && ahead(p.v * p.v / 9 + 25)) { p.vy = 2; go('over'); return; } p.v += clamp(8 - p.v, -(ahead(p.v * p.v / 9 + 15) ? 11 : 6) * dt, 2 * dt); if (p.v < 10 && p.u > -14) go('off');
    } else if (p.st === 'off') { p.i = p.i || 0; const W = [[-1, 9], [STAND[0], STAND[1]]]; if (this.taxi(p, dt, ...W[p.i], p.i ? Math.max(1.2, Math.min(5, Math.hypot(W[1][0] - p.u, W[1][1] - p.w) * .6)) : 6, who) < (p.i ? 1.6 : 4)) { if (++p.i > 1) { p.i = 0; p.v = 0; p.idle = 1; p.stay = 22 + Math.random() * 20; go('park'); } } if (p.t > 40) { p.v = 0; p.idle = 1; p.stay = 15; p.i = 0; go('park'); }
    } else if (p.st === 'park') { p.v = 0; const on = p.t < 4 || p.t > p.stay; p.idle = clamp(p.idle + (on ? .5 : -.4) * dt, 0, 1); if (p.t > p.stay + 4 && this.free(p.X, who) && calm) { p.i = 0; go('out'); }
    } else if (p.st === 'out') { // a wide turn on the apron, then onto the middle of the runway
      const W = [[STAND[0] + 9, STAND[1] + 8], [STAND[0] + 17, STAND[1]], [STAND[0] + 19, 12], [STAND[0] + 28, 2], [STAND[0] + 46, 0]]; if (p.i === 2 && p.w < 22 && !this.free(p.X, who, 14)) { p.v = Math.max(0, p.v - 6 * dt); return; } if (this.taxi(p, dt, ...W[p.i], 5.5, who) < 4) p.i++; if (p.i > 4) go('roll'); if (p.t > 90) this.done();
    } else if (p.st === 'roll') { p.a += clamp(-p.w * .05 - p.a, -.5 * dt, .5 * dt); p.w += Math.sin(p.a) * p.v * dt; p.u += p.v * dt; p.v += 7.5 * dt; if (p.v < 12 && ahead(30)) p.v = Math.max(0, p.v - 16 * dt); if (p.v > K.land - 5 || p.v > 17 && ahead(p.v * 2.2)) { p.pitch += (.2 - p.pitch) * Math.min(1, dt * 2); p.vy = Math.min(8, p.vy + 6 * dt); p.y += p.vy * dt; } p.v = Math.min(p.v, K.land + 14); this.clearOf(p, who); if (p.y > 6 && p.u > 200) p.roll += (.12 * p.dir - p.roll) * dt * .4; if (p.u > 900) this.done(); }
  }
  // the last word: whatever happens, a fast plane is above a car, not in it
  clearOf(p, who) { if (p.v < 12) return; for (const q of who) { const a = (q.x - p.X) * p.dir - p.u, b = Math.abs(q.z - HW - p.w); if (b > 13 || a < -14 || a > 60) continue; const y = 7.5 * ease(60, 16, a); if (p.y < y) { p.vy = Math.max(p.vy, 3); p.y = y; } } }
  done() { this.p = null; this.wait = 25 + Math.random() * 30; }
  show() { for (const m of this.m) { m.body.visible = m.prop.visible = false; m.body.count = m.prop.count = 0; } this.lamp.visible = false; }
  draw(ox, oz, cam) {
    const p = this.p; this.show(); if (!p || p.x === undefined) return; const { M, Q, E, V, S, B } = this, m = this.m[p.kind], g = p.y < .5 ? height(p.x, p.z) : RH; V.set(p.x - ox, g + p.y, p.z - oz); if (V.distanceTo(cam.position) > 415) return;
    const yaw = p.dir > 0 ? -p.a : PI + p.a; Q.setFromEuler(E.set(p.roll * p.dir, yaw, p.pitch)); M.compose(V, Q, S.set(1, 1, 1)); m.body.visible = m.prop.visible = true; m.body.count = 1; m.body.setMatrixAt(0, M); m.body.instanceMatrix.needsUpdate = true; m.prop.count = p.K.props.length;
    p.K.props.forEach((q, i) => { B.makeRotationX(p.spin * (i ? -1 : 1)); B.setPosition(...q); m.prop.setMatrixAt(i, B.premultiply(M)); }); m.prop.instanceMatrix.needsUpdate = true;
    if (p.st !== 'park') { V.set(p.K.x1 - .6, 1.2, 0).applyMatrix4(M); const D = V.distanceTo(cam.position), toward = clamp(((cam.position.x - V.x) * Math.cos(yaw) - (cam.position.z - V.z) * Math.sin(yaw)) / D * 1.6 - .35, 0, 1); if (toward > 0) { this.lamp.visible = true; this.lamp.position.copy(V); this.lamp.scale.setScalar(1.2 + D * .035); this.lamp.material.opacity = toward; } }
  }
}
export { portK };
