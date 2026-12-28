import * as THREE from 'three';
import { box, cyl, rod, merge } from './engine/geo.js';
import { shore, townX, RD, LINK, DIST } from './terrain.js';
import { lit, white, red, glowMat, onRoad } from './town.js';
import { CARSET } from './life.js';
// The new quarter of every town: hotel, car dealer, clinic, office tower, flats and a small park on both sides of the side road that leads to the straight desert road.
// Every building faces +z here; the plan turns it towards the side road.
const W = '#ffffff', DARK = '#121c22', FRAME = '#4a4f52';
const rnd = s => () => { s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5 | 0; let t = Math.imul(s ^ (s >>> 13), 3266489917); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
// one window: a dark frame and glass. Some rooms have the light on at night
const pane = (x, y, z, w, h, s, on) => { const g = box(w, h, .06, on ? W : DARK, x, y, z + s * .05); return [box(w + .16, h + .16, .06, FRAME, x, y, z + s * .02), on ? lit(g) : g]; };
const side = (x, y, z, w, h, s, on) => { const g = box(.06, h, w, on ? W : DARK, x + s * .05, y, z); return [box(.06, h + .16, w + .16, FRAME, x + s * .02, y, z), on ? lit(g) : g]; };
const body = (w, h, d, z = 0, c = W) => [box(w, h + .5, d, c, 0, h / 2 - .25, z), box(w + .16, .7, d + .16, '#8a7a68', 0, .2, z), box(w + .3, .35, d + .3, '#e8dcc2', 0, h + .1, z), box(w - .5, .06, d - .5, '#a89a84', 0, h + .3, z)];
const slab = (w, z0, z1, c = '#a39782') => box(w, .30, z1 - z0, c, 0, -.10, (z0 + z1) / 2); // paved ground in front, 5 cm above the sand
const planter = (x, z, w = 1.6) => [box(w, .45, .6, '#b7a486', x, .22, z), ...[-.3, 0, .3].map(k => cyl(.02, .26, .5, k ? '#4c6a2f' : '#6b8a3f', x + k * w, .65, z, Math.PI, 0, 0, 7))];
const cooler = (x, y, z) => [box(1.2, .9, .9, '#d8d4c8', x, y, z), cyl(.34, .34, .06, '#3a4144', x, y + .47, z, 0, 0, 0, 12)];

function hotel() { // five floors, a balcony for every room, a roof over the drive
  const w = 18, d = 10, l = [...body(w, 16.4, d), slab(18, 5, 12.2)], r = rnd(5);
  for (let f = 1; f < 5; f++) { const y = f * 3.2 + 1.9; l.push(box(w - 1, .16, 1.3, '#e8dcc2', 0, y - 1.35, 5.6), box(w - 1, .05, .05, FRAME, 0, y - .35, 6.2), box(w - 1, .72, .03, '#86a3a6', 0, y - .85, 6.2)); for (let i = 0; i < 6; i++) { const x = -7.2 + i * 2.88; l.push(...pane(x, y - .15, 5, 1.7, 2.2, 1, r() < .5), box(.12, 2.9, 1.2, '#e8dcc2', x + 1.44, y, 5.6)); if (i % 2) l.push(...pane(x - 1, y, -5, 1.3, 1.3, -1, r() < .4)); } for (const s of [-1, 1]) l.push(...side(s * 9, y, 0, 1.4, 1.4, s, r() < .4)); }
  l.push(box(9.4, 2.7, .08, FRAME, 0, 1.45, 5.03), lit(box(4.3, 2.4, .06, W, -2.3, 1.4, 5.08)), lit(box(4.3, 2.4, .06, W, 2.3, 1.4, 5.08)), box(.1, 2.4, .1, FRAME, 0, 1.4, 5.1), box(10, .4, 5, W, 0, 3.55, 7.6), box(10.1, .12, 5.1, '#c79a40', 0, 3.4, 7.6), white(box(6, .04, .5, W, 0, 3.33, 7.6))); for (const x of [-4.5, 4.5]) l.push(cyl(.2, .24, 3.4, '#d9d5c9', x, 1.7, 9.6), ...planter(x * 1.5, 7.2), ...planter(x * 1.5, 10.8));
  l.push(box(7, 1.9, .3, '#1d2a33', 0, 17.7, 4.7), rod([-3, 16.4, 4.4], [-3, 17, 4.6], .06, FRAME), rod([3, 16.4, 4.4], [3, 17, 4.6], .06, FRAME), box(3.4, 2.2, 3, '#d8cbb0', -4.5, 17.5, -2), ...cooler(3, 17.1, -2), ...cooler(5.2, 17.1, -2.6)); return merge(l);
}
function motors() { // glass hall with cars in front of it
  const w = 20, l = [slab(21, -4.6, 15), box(w, .4, 9, W, 0, 5.1, 0), box(w + .1, 1.3, .3, '#1d2a33', 0, 5.4, 4.6), box(w, 5, .3, W, 0, 2.4, -4.4), box(w - .4, .1, 8.6, '#cfc9bc', 0, .1, 0)];
  for (const s of [-1, 1]) l.push(box(.3, 5, 9, W, s * (w / 2 - .15), 2.4, 0)); l.push(box(w - .6, 4.6, .08, DARK, 0, 2.4, 4.1)); for (let i = 0; i < 7; i++) { const x = -9.5 + i * 3.166; l.push(box(.12, 4.8, .2, FRAME, x, 2.4, 4.2)); if (i < 6 && i !== 2) l.push(lit(box(2.7, 3.3, .04, W, x + 1.58, 1.9, 4.16))); } l.push(box(w - .6, .1, .2, FRAME, 0, 3.7, 4.2), white(box(w - 1, .05, .3, W, 0, 4.88, 4.6)));
  for (const x of [-10, 10]) l.push(rod([x, 0, 14.6], [x, 6.4, 14.6], .07, '#d9d5c9'), box(.05, 2.6, 1.0, x < 0 ? '#b8322a' : '#2f6f78', x, 5, 14.05)); l.push(...cooler(-5, 5.8, -2), ...cooler(6, 5.8, -2.5)); return merge(l);
}
function clinic() { // two white floors, a red cross and a lane for the ambulance
  const w = 16, d = 9, l = [...body(w, 7, d, 0, '#e9e7df'), slab(16, 4.5, 10.5)], r = rnd(11); for (const f of [0, 1]) for (let i = 0; i < 6; i++) { const x = -6.5 + i * 2.6; if (f || i < 1 || i > 4) l.push(...pane(x, f * 3.3 + 1.9, 4.5, 1.7, 1.3, 1, r() < .7)); if (i % 2) l.push(...pane(x, f * 3.3 + 1.9, -4.5, 1.5, 1.2, -1, r() < .5)); } for (const s of [-1, 1]) for (const f of [0, 1]) l.push(...side(s * 8, f * 3.3 + 1.9, 0, 2.2, 1.3, s, r() < .5));
  l.push(box(w + .1, .5, d + .1, W, 0, 3.55, 0), box(6.6, 2.6, .08, FRAME, 0, 1.35, 4.52), lit(box(6.2, 2.3, .06, W, 0, 1.3, 4.58)), box(.1, 2.3, .1, FRAME, 0, 1.3, 4.62), box(7.6, .3, 3.6, '#e9e7df', 0, 3.0, 6.3), box(7.65, .1, 3.65, '#b8322a', 0, 2.95, 6.3)); for (const x of [-3.5, 3.5]) l.push(cyl(.13, .13, 2.9, '#d9d5c9', x, 1.45, 7.8)); l.push(box(2.8, 2.8, .2, '#f4f2ec', 5.6, 8.6, 4.2), red(box(.6, 2, .1, W, 5.6, 8.6, 4.34)), red(box(2, .6, .1, W, 5.6, 8.6, 4.345)), ...cooler(-4, 7.8, -1), ...planter(-6.6, 9.6), ...planter(6.6, 9.6)); return merge(l);
}
function office() { // seven floors, bands of glass
  const w = 12, d = 11, h = 24, l = [box(w - .3, h, d - .3, DARK, 0, h / 2 - .1, 0), slab(13, 5.4, 9)], r = rnd(23); for (let f = 0; f <= 7; f++) l.push(box(w, f ? .95 : .7, d, W, 0, f * 3.4 + .1, 0)); for (const x of [-6, -3, 0, 3, 6]) for (const s of [-1, 1]) l.push(box(.35, h, .35, W, x * .985, h / 2, s * (d / 2 - .05))); for (const z of [-2.7, 2.7]) for (const s of [-1, 1]) l.push(box(.35, h, .35, W, s * (w / 2 - .05), h / 2, z));
  for (let f = 1; f < 7; f++) for (let i = 0; i < 4; i++) for (const s of [-1, 1]) if (r() < .34) l.push(lit(box(2.4, 2.1, .04, W, -4.45 + i * 2.97, f * 3.4 + 1.85, s * (d / 2 - .12)))); l.push(lit(box(5.2, 2.3, .06, W, 0, 1.6, d / 2 + .02)), box(.1, 2.3, .1, FRAME, 0, 1.6, d / 2 + .06), box(6.4, .25, 2.4, '#1d2a33', 0, 3.1, d / 2 + 1.1), box(w + .2, 1, d + .2, W, 0, h + .3, 0), box(4, 2, 4, '#c9c2b4', -2, h + 1.6, -1), ...cooler(3.5, h + 1.2, -2), rod([3.4, h, 3], [3.4, h + 6, 3], .06, '#b9bdbe'), red(box(.22, .22, .22, W, 3.4, h + 6, 3)), ...planter(-5, 7.6), ...planter(5, 7.6)); return merge(l);
}
function flats() { // four floors with balconies, two shops below
  const w = 15, d = 9, l = [...body(w, 13.4, d), slab(15, 4.5, 6.6)], r = rnd(37), C = ['#c9584a', '#e9e2d0', '#4f7fa8', '#d9b04a']; for (let f = 1; f < 4; f++) { const y = f * 3.3 + 1.9; for (let i = 0; i < 5; i++) { const x = -5.8 + i * 2.9, b = (i + f) % 2; l.push(...pane(x, b ? y - .2 : y, 4.5, b ? 1.5 : 1.2, b ? 2.1 : 1.3, 1, r() < .5)); if (b) { l.push(box(2.5, .15, 1.2, '#cdbb9a', x, y - 1.3, 5.1), box(2.5, .85, .06, '#7b6a55', x, y - .85, 5.68), box(.06, .85, 1.1, '#7b6a55', x - 1.22, y - .85, 5.1), box(.06, .85, 1.1, '#7b6a55', x + 1.22, y - .85, 5.1)); if (r() < .6) l.push(box(.8, .7, .03, C[(r() * 4) | 0], x + .3, y - .8, 5.73)); } l.push(...pane(x, y, -4.5, 1.2, 1.2, -1, r() < .4)); } for (const s of [-1, 1]) for (const z of [-2, 2]) l.push(...side(s * 7.5, y, z, 1.2, 1.3, s, r() < .4)); }
  l.push(box(1.5, 2.4, .1, '#2f6f78', 0, 1.2, 4.52)); for (const s of [-1, 1]) { l.push(box(5.2, 2.3, .08, FRAME, s * 4, 1.4, 4.52), lit(box(4.9, 2, .06, W, s * 4, 1.4, 4.57))); for (let i = 0; i < 6; i++) l.push(box(.88, .05, 1.5, i % 2 ? '#f1e8d2' : s < 0 ? '#a8482c' : '#3c7f86', s * 4 - 2.2 + i * .88, 2.95, 5.2, .28)); } l.push(...cooler(-3, 14.1, -1), ...cooler(4, 14.1, 1), rod([2, 13.4, -2], [2, 16.4, -2], .04, FRAME), box(1.4, .04, .04, FRAME, 2, 16, -2)); return merge(l);
}
function garden() { // paths round a fountain, benches
  const l = [box(17, .30, 14, '#6f7f45', 0, -.10, 0), box(17, .31, 2.4, '#b7a486', 0, -.095, 0), box(2.4, .312, 14, '#b7a486', 0, -.094, 0), cyl(3.1, 3.1, .3, '#b7a486', 0, -.08, 0, 0, 0, 0, 24), cyl(2.3, 2.4, .55, '#d9cdb2', 0, .3, 0, 0, 0, 0, 24), cyl(2.05, 2.05, .04, '#3f8f9c', 0, .58, 0, 0, 0, 0, 24), cyl(.22, .34, 1.3, '#d9cdb2', 0, 1, 0), cyl(.95, .3, .3, '#d9cdb2', 0, 1.7, 0, 0, 0, 0, 16), cyl(.8, .8, .04, '#3f8f9c', 0, 1.86, 0, 0, 0, 0, 16)];
  for (const s of [-1, 1]) for (const x of [-5, 5]) { l.push(box(1.8, .08, .5, '#8c683f', x, .5, s * 1.8), box(1.8, .45, .06, '#8c683f', x, .8, s * 2.05), box(.08, .5, .45, FRAME, x - .7, .25, s * 1.8), box(.08, .5, .45, FRAME, x + .7, .25, s * 1.8), ...planter(x, s * 5.8, 3)); } return merge(l);
}
// the names on the buildings, drawn on one sheet. They light up at night
const NAMES = [['BALI BAY HOTEL', '#1d2a33', '#f4d58a'], ['MRBALI MOTORS', '#1d2a33', '#ffffff'], ['BALI BAY CLINIC', '#f4f2ec', '#b8322a'], ['DRIVERLAND OFFICE', '#1d2a33', '#7fe0d2']];
function sheet() { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; NAMES.forEach(([t, b, f], i) => { g.fillStyle = b; g.fillRect(0, i * 64, 512, 64); g.fillStyle = f; g.font = '700 50px Saira, sans-serif'; g.fillText(t, 256, i * 64 + 34, 490); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const plate = (i, w, h, y, z) => { const g = new THREE.PlaneGeometry(w, h), a = g.attributes.uv; for (let q = 0; q < a.count; q++) a.setXY(q, a.getX(q), 1 - (i + 1 - a.getY(q)) / 4); g.translate(0, y, z); return g.toNonIndexed(); };
function nameMat(U) { const m = new THREE.MeshLambertMaterial({ map: sheet() }); m.onBeforeCompile = sh => { sh.uniforms.uNight = U.uNight; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*smoothstep(.12,.6,uNight)*.8;'); }; return m; }
export function districtTypes(T, U) {
  const m = glowMat(), b = glowMat({}, true), n = nameMat(U); T('hotel', hotel(), b, 3); T('motors', motors(), m, 3); T('clinic', clinic(), m, 3); T('office', office(), m, 3); T('flats', flats(), b, 14); T('garden', garden(), m, 3); CARSET.forEach((c, i) => T('sale' + i, c.g(), m, 8));
  T('nHotel', plate(0, 6.6, 1.1, 17.7, 4.87), n, 3, false); T('nMotors', plate(1, 7.6, 1, 5.4, 4.77), n, 3, false); T('nClinic', plate(2, 7, .9, 6.35, 4.62), n, 3, false); T('nOffice', plate(3, 6, .8, 3.75, 5.72), n, 3, false);
}

/* ---------- the plan ---------- */
const BOX = { hotel: [[0, 0, 9, 5, 17], [-4.5, 9.6, .25, .25, 4], [4.5, 9.6, .25, .25, 4]], motors: [[0, 0, 10, 4.5, 6]], clinic: [[0, 0, 8, 4.5, 8], [-3.5, 7.8, .2, .2, 4], [3.5, 7.8, .2, .2, 4]], office: [[0, 0, 6, 5.5, 25]], flats: [[0, 0, 7.5, 4.5, 14]], garden: [[0, 0, 2.2, 2.2, 1.5]] };
const BACK = { house: [[0, 0, 5, 3.8, 3.9]], tall: [[0, 0, 4.8, 3.8, 7]] }, DEEP = { hotel: 18, motors: 21.6, clinic: 17, office: 15.4, flats: 13, garden: 14 }; // DEEP: from the middle of the road to the middle of the building
const WALL = [[.95, .88, .74], [.90, .74, .58], [.86, .83, .78], [.93, .80, .60], [.80, .66, .52]], TINT = [[.85, .83, .78], [.62, .12, .10], [.10, .24, .42], [.22, .30, .24], [.40, .42, .45], [.85, .45, .12]];
export const NAMED = { hotel: 'the hotel', motors: 'the car dealer', clinic: 'the clinic', office: 'the office tower', garden: 'the park', flats: 'the new quarter' }, LOT = 24;
const plans = new Map();
export function districtPlan(k) { // { L: things as in townPlan, B: boxes that stop a car, X: middle of the side road, lots: [{ t, side, z }] }
  if (plans.has(k)) return plans.get(k); const r = rnd(k * 6151 + 29), X = townX(k) + LINK, L = [], B = [], lots = [], z0 = shore(X) + RD + DIST.A + 6, n = Math.floor((DIST.Z - z0) / LOT), gap = (DIST.Z - z0) / n;
  const put = (t, x, z, ry, o = {}) => { const e = { t, x, z, ry, s: 1, ...o }; L.push(e); const c = Math.cos(ry), s = Math.sin(ry); for (const [lx, lz, hx, hz, h] of BOX[t] || BACK[t] || []) B.push({ x: x + lx * c + lz * s, z: z - lx * s + lz * c, hx, hz, ca: c, sa: -s, r: Math.hypot(hx, hz), pr: Math.min(1, hz * .9), h: h + 1, y: 1.62, kind: 'rock' }); return e; };
  const mix = l => { for (let i = l.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; }, fill = l => mix([...l, ...Array(Math.max(0, n - l.length)).fill('flats')]), A = [fill(['hotel', 'office', 'garden']), fill(['motors', 'clinic'])]; if (r() < .5) A.reverse();
  for (const [i, s] of [-1, 1].entries()) for (let j = 0; j < n; j++) { const t = A[i][j], z = z0 + gap * (j + .5), ry = -s * Math.PI / 2, x = X + s * DEEP[t], tint = WALL[(r() * 5) | 0], e = put(t, x, z, ry, { c: t === 'hotel' ? WALL[(r() * 2) | 0] : t === 'flats' ? tint : [.93, .92, .88] }); lots.push({ t, side: s, z });
    if (t !== 'flats' && t !== 'garden') L.push({ t: 'n' + t[0].toUpperCase() + t.slice(1), x, z, ry, s: 1, of: e });
    if (t === 'motors') for (let q = 0; q < 6; q++) { const c = (q * 2 + k & 3) % 3, T = CARSET[c], cx = X + s * (q < 3 ? 13.4 : 10), cz = z + (q % 3 - 1) * 6.4 + (q < 3 ? 0 : 1.2), a = Math.PI / 2 + (s > 0 ? .5 : -.5) * (q < 3 ? 1 : .8); L.push({ t: 'sale' + c, x: cx, z: cz, ry: a, dy: .05, s: 1, c: TINT[(r() * 6) | 0] }); B.push({ x: cx, z: cz, hx: T.L / 2, hz: T.W / 2, ca: Math.cos(a), sa: -Math.sin(a), r: Math.hypot(T.L, T.W) / 2, pr: .8, h: T.H, y: 1.62, kind: 'rock' }); }
    if (t === 'garden') for (const [u, v] of [[-7, -5.4], [7, -5.4], [-7, 5.4], [7, 5.4], [-3.4, 5]]) L.push({ t: 'palm', x: x + s * v, z: z + u, ry: r() * 6, s: .85 + r() * .35 }); else if (t === 'flats' && r() < .75) put(r() < .6 ? 'house' : 'tall', X + s * 32, z + (r() - .5) * 5, ry, { c: WALL[(r() * 5) | 0] }); else if (r() < .7) L.push({ t: 'palm', x: X + s * 33, z: z + (r() - .5) * 8, ry: r() * 6, s: .8 + r() * .4 });
  }
  for (let j = 0; j <= n; j++) for (const s of [-1, 1]) if ((j & 1) === (s > 0 ? 0 : 1)) { const z = z0 + gap * j, e = { t: 'lamp', x: X + s * 5.3, z, ry: -s * Math.PI / 2, s: 1 }; L.push(e, { t: 'pool', x: X + s * 3.4, z, ry: 0, dy: .05, s: 1, of: e }); }
  const p = { L, B, X, lots, z0 }; plans.set(k, p); if (plans.size > 12) plans.delete(plans.keys().next().value); return p;
}
// where people wait in front of a building there
export function districtSpot(k, rnd = Math.random, t = '') { const p = districtPlan(k), l = t ? p.lots.filter(q => q.t === t) : p.lots, q = l[(rnd() * l.length) | 0]; return { x: p.X + q.side * 5, z: q.z, road: 'L', side: q.side, name: NAMED[q.t], k }; }
