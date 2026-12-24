import * as THREE from 'three';
import { box, cyl, prism, taper, rod, merge, paint, at } from './engine/geo.js';
import { weathered } from './engine/surface.js';
import { thin, cloth } from './engine/light.js';
import { U, height, raw, padAt, inland, shore, RD, roadD, inTown, paved, townK, straight, portK, portNear, HW } from './terrain.js';
import { inHouse, wallOf } from './site.js';
import { portTypes, portPlan, PORTBRK } from './airport.js';
import { townTypes, townPlan, lonePlan, onRoad, signs, TOWNBRK } from './town.js';
export const CH = 32;
const hash = (a, b, s) => { let h = (a * 374761393 + b * 668265263 + s * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const rng = (a, b) => { let s = 1; return () => hash(a, b, s++); };
const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z); let u = x - i, v = z - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (hash(i, j, 7) * (1 - u) + hash(i + 1, j, 7) * u) * (1 - v) + (hash(i, j + 1, 7) * (1 - u) + hash(i + 1, j + 1, 7) * u) * v; };
export const RAMP = { L: 15, W: 7, H: 3.6 };

function grassGeo(n = 38, fat = 1) { // the far version has fewer, wider, simpler blades
  const P = [], N = [], C = [], r = rng(5, 9), a0 = new THREE.Color('#6b4a27'), a1 = new THREE.Color('#ecd3a2');
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, lean = .2 + r() * .85, h = .45 + r() * .75, R = r() * .42, w = (.016 + r() * .018) * fat;
    const cx = Math.cos(a), cz = Math.sin(a), bx = Math.cos(a + r() * 2) * R, bz = Math.sin(a + r() * 2) * R, px = -cz * w, pz = cx * w;
    const p = t => [bx + cx * lean * t * t * h, h * (t - .22 * t * t * lean), bz + cz * lean * t * t * h];
    const q0 = p(0), q1 = p(.55), q2 = p(1), v = [];
    const L = (q, s) => [q[0] + px * s, q[1], q[2] + pz * s];
    fat > 1 ? v.push(L(q0, 1), L(q0, -1), q2) : v.push(L(q0, 1), L(q0, -1), L(q1, .8), L(q1, .8), L(q0, -1), L(q1, -.8), L(q1, .8), L(q1, -.8), q2);
    for (const k of v) { P.push(...k); N.push(cx * .35, .9, cz * .35); const c = a0.clone().lerp(a1, Math.min(1, k[1] / 1.1)); C.push(c.r, c.g, c.b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
}
function rockGeo(seed) { // a boulder: big flat breaks, softened by weather, with lumps in between
  const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position, v = new THREE.Vector3(), n = new THREE.Vector3();
  const pl = [], r = rng(seed, 3); for (let i = 0; i < 15; i++) pl.push([new THREE.Vector3(r() - .5, (r() - .5) * .8, r() - .5).normalize(), .60 + r() * .27]);
  const put = q => { n.copy(q).normalize(); q.copy(n); for (const [m, d] of pl) { const k = q.dot(m) - d; if (k > 0) q.addScaledVector(m, -k * (1 - .10 * Math.exp(-k * 9))); } const l = .5 * Math.sin(n.x * 5.1 + seed) * Math.sin(n.y * 6.3 + 1) * Math.sin(n.z * 5.7 + 2) + .3 * Math.sin(n.x * 13 + n.y * 9) * Math.sin(n.z * 12 - n.y * 7 + seed); q.multiplyScalar(1 + l * .085); q.y = q.y * .8 - .02 * Math.sin(q.y * 17); return q; };
  const N = new Float32Array(p.count * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), t = new THREE.Vector3(), u = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); t.set(-v.z, .013, v.x).normalize(); u.crossVectors(v, t); const e = .035; put(a.copy(v).addScaledVector(t, e)).sub(put(b.copy(v).addScaledVector(t, -e))); const c = put(b.copy(v).addScaledVector(u, e)).sub(put(new THREE.Vector3().copy(v).addScaledVector(u, -e))); a.cross(c).normalize(); if (a.dot(v) < 0) a.negate(); N.set([a.x, a.y, a.z], i * 3); }
  for (let i = 0; i < p.count; i++) { put(v.fromBufferAttribute(p, i)); p.setXYZ(i, v.x, v.y, v.z); }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); paint(g, '#fff'); const c = g.attributes.color, col = new THREE.Color();
  for (let i = 0; i < p.count; i++) { col.set('#96673f').lerp(new THREE.Color('#cfa277'), THREE.MathUtils.clamp(p.getY(i) + .5, 0, 1)); c.setXYZ(i, col.r, col.g, col.b); }
  return g;
}
const QA = new THREE.Quaternion(), QB = new THREE.Quaternion(), VA = new THREE.Vector3(), VB = new THREE.Vector3(), MA = new THREE.Matrix4(), UPY = new THREE.Vector3(0, 1, 0);
const cactusGeo = () => { const c = '#5f7f45', l = [], cap = (r, h, x, y, z, rz = 0) => { const g = new THREE.CapsuleGeometry(r, h, 5, 20), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + .10 * Math.cos(a * 10); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); return paint(at(g, x, y, z, 0, 0, rz), c); }; l.push(cap(.3, 3, 0, 1.6, 0), cap(.2, .6, .55, 1.6, 0, Math.PI / 2), cap(.2, 1.1, .92, 2.25, 0), cap(.18, .5, -.5, 2.1, 0, Math.PI / 2), cap(.18, .8, -.8, 2.55, 0)); return merge(l); };
function palmGeo() {
  const l = [], pts = [[0, -.4, 0], [.25, 1.4, 0], [.65, 3, 0], [1.2, 4.6, 0], [1.9, 6.0, 0]];
  for (let i = 0; i < 4; i++) l.push(rod(pts[i], pts[i + 1], .2 - i * .025, i % 2 ? '#8a6a45' : '#7a5b39', 8));
  const top = pts[4];
  for (let i = 0; i < 15; i++) { // feathered fronds: a bent rib with leaflets hanging off both sides
    const a = i / 15 * 6.283 + (i % 2) * .2, L = 2.9 + (i % 4) * .28, up = .62 - (i % 3) * .34, cx = Math.cos(a), cz = Math.sin(a), n = 11, P = [], C = [], c0 = new THREE.Color(i % 5 ? '#4f7030' : '#8d8440'), c1 = new THREE.Color(i % 5 ? '#93a84e' : '#c2aa62');
    const q = t => [top[0] + cx * L * t, top[1] + up * Math.sin(t * 2.2) * 1.5 - 1.9 * t * t, top[2] + cz * L * t];
    for (let j = 0; j < n; j++) for (const s of [-1, 1]) { const t = .08 + j / n * .92, A = q(t), B = q(Math.min(1, t + .085)), wd = .72 * Math.sin(Math.min(1, t * .85 + .2) * Math.PI) + .10, e = q(Math.min(1.12, t + .17)), T = [e[0] - cz * wd * s, e[1] - wd * (.42 + .12 * (j % 2)), e[2] + cx * wd * s]; P.push(...A, ...(s > 0 ? T : B), ...(s > 0 ? B : T)); for (const k of s > 0 ? [0, 1, 0] : [0, 0, 1]) { const c = k ? c1 : c0; C.push(c.r, c.g, c.b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); { const N = g.attributes.normal; for (let k = 0; k < N.count; k++) { const v = new THREE.Vector3(N.getX(k), Math.abs(N.getY(k)) + .5, N.getZ(k)).normalize(); N.setXYZ(k, v.x, v.y, v.z); } } g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); l.push(g); for (let k = 0; k < 3; k++) l.push(rod(q(k / 3), q((k + 1) / 3), .028, '#8c7a45', 3));
  }
  l.push(cyl(.16, .16, .25, '#6b4a2a', top[0] + .2, top[1] - .2, .15), cyl(.16, .16, .25, '#6b4a2a', top[0] - .15, top[1] - .25, -.15)); return merge(l);
}
function rampGeo() {
  const { L, W, H } = RAMP, s = [];
  s.push(prism([[0, 0], [L, H], [L, -4], [0, -4]], W, '#cfc4ae', 0));
  const sl = Math.atan2(H, L), ln = Math.hypot(L, H);
  for (const k of [-1, 1]) s.push(box(ln, .03, .28, '#b5442b', L / 2, H / 2 + .02, k * (W / 2 - .2), 0, 0, sl));
  for (let i = 1; i < 8; i++) s.push(box(.12, .03, W - .7, '#a2967d', L * i / 8, H * i / 8 + .015, 0, 0, 0, sl));
  return merge(s);
}
const crateGeo = () => { const l = [box(1, 1, 1, '#a87843', 0, .5, 0)]; for (const y of [.06, .94]) for (const s of [-1, 1]) l.push(box(1.06, .12, .06, '#7a5229', 0, y, s * .5), box(.06, .12, 1.06, '#7a5229', s * .5, y, 0)); for (const a of [-1, 1]) for (const b of [-1, 1]) l.push(box(.1, 1.04, .1, '#7a5229', a * .49, .5, b * .49)); l.push(box(.9, .05, .1, '#7a5229', 0, 1.0, 0, 0, .785)); return merge(l); };
// cloth from the pole at x = 0 out to L, high enough at `a` (pole) and `b` (loose end); `col` paints a point (u along, v across)
const sail = (L, y, a, b, n, m, col) => { const P = [], N = [], K = [], c = new THREE.Color(), pt = (i, j) => { const u = i / n, v = j / m, h = a + (b - a) * u; P.push(.012 + u * L, y + (v - .5) * h, 0); N.push(0, 0, 1); K.push(c.r, c.g, c.b); }; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { c.set(col((i + .5) / n, (j + .5) / m)); pt(i, j); pt(i + 1, j); pt(i + 1, j + 1); pt(i, j); pt(i + 1, j + 1); pt(i, j + 1); } const g = new THREE.BufferGeometry(); for (const [k, v] of [['position', P], ['normal', N], ['color', K]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, 3)); return g; };
const flagGeo = () => merge([rod([0, -.3, 0], [0, 1.55, 0], .03, '#5b4632', 5), sail(.78, 1.22, .55, .05, 7, 1, () => '#c23a22')]);
const bannerGeo = () => merge([rod([0, -.3, 0], [0, 6.6, 0], .055, '#c9c6bd', 6), cyl(.09, .09, .1, '#d9a441', 0, 6.62, 0), sail(2.3, 5.75, 1.45, 1.36, 12, 6, (u, v) => v > .33 && v < .67 ? '#f3ead2' : '#1f8f8a')]);
function millGeo() {
  const l = [], H = 9.5, c = '#77695a'; const P = (i, t) => { const a = i * Math.PI / 2 + Math.PI / 4, r = 1.6 * (1 - t) + .22 * t; return [Math.cos(a) * r, -.5 + (H + .5) * t, Math.sin(a) * r]; };
  for (let i = 0; i < 4; i++) { l.push(rod(P(i, 0), P(i, 1), .07, c, 4)); for (let k = 0; k < 6; k++) { l.push(rod(P(i, k / 6), P(i + 1, (k + 1) / 6), .03, c, 4), rod(P(i, k / 6), P(i + 1, k / 6), .03, c, 4), rod(P(i + 1, k / 6), P(i, (k + 1) / 6), .03, c, 4)); } }
  l.push(box(1.7, .1, .1, c, .3, H + .1, 0), box(1.1, .9, .04, '#b5442b', -1.6, H + .15, 0), rod([-1.2, H + .1, 0], [0, H + .1, 0], .05, c, 4), cyl(1.3, 1.4, 1.1, '#8f8372', 3.6, .4, 1.2, 0, 0, 0, 16), cyl(1.15, 1.15, .05, '#4c8c8c', 3.6, .93, 1.2, 0, 0, 0, 16)); return merge(l);
}
const rotorGeo = () => { const l = [cyl(.2, .2, .25, '#55493c', 0, 0, 0, 0, 0, Math.PI / 2)]; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, g = box(.03, 1.25, .38, i % 4 ? '#ddd5c4' : '#b5442b', 0, 1.25, 0, 0, .5, 0); l.push(at(g, 0, 0, 0, a, 0, 0)); } return merge(l); };
function trailerGeo() {
  const l = [], g = new THREE.CapsuleGeometry(1.35, 5.2, 5, 14); g.scale(1, 1, 1); l.push(paint(at(g, 0, 1.75, 0, 0, 0, Math.PI / 2), '#ccd0d2'));
  l.push(box(6.6, .5, 2.2, '#8b8f92', 0, .6, 0), box(6.2, .08, 2.74, '#d08a3a', 0, 1.6, 0));
  for (const s of [-1, 1]) { for (const x of [-2, .2, 2.2]) l.push(box(1.0, .6, .08, '#1a2328', x, 2.1, s * 1.27)); l.push(cyl(.42, .42, .25, '#17161a', -.6, .42, s * 1.05, Math.PI / 2, 0, 0, 14), cyl(.42, .42, .25, '#17161a', .4, .42, s * 1.05, Math.PI / 2, 0, 0, 14)); }
  l.push(box(.8, 1.7, .06, '#e6e2d6', 1.25, 1.5, 1.32), box(1.0, .15, .5, '#6b4a2a', 1.25, .35, 1.7), box(.9, .25, .7, '#e8e4da', -.8, 3.15, 0), rod([-3.8, .5, 0], [-5.2, .45, 0], .07, '#55585e'));
  l.push(box(3.0, .06, 2.0, '#d9773a', -.9, 2.5, 2.3, .22), rod([-2.3, 0, 3.2], [-2.3, 2.3, 3.2], .035, '#eee'), rod([.5, 0, 3.2], [.5, 2.3, 3.2], .035, '#eee')); return merge(l);
}
function umbrellaGeo() { const l = [rod([0, -.3, 0], [.25, 2.3, 0], .04, '#eee')]; const g = new THREE.ConeGeometry(1.5, .55, 12, 1, true).toNonIndexed(); paint(g, '#fff'); const c = g.attributes.color; for (let i = 0; i < c.count; i++) { const f = Math.floor(i / 6) % 2; f ? c.setXYZ(i, .75, .1, .05) : c.setXYZ(i, .9, .85, .75); } at(g, .27, 2.35, 0, 0, 0, -.12); l.push(g, box(1.8, .04, .75, '#2f8f8a', .3, .05, 1.1), box(1.8, .04, .75, '#d9a441', .3, .05, -1.1)); return merge(l); }
const boatGeo = () => merge([prism([[-2.4, .1], [1.6, 0], [2.8, .75], [-2.5, .7]], 1.5, '#3f6f8c', .12), box(3.6, .06, 1.1, '#5d4128', -.4, .74, 0), box(.35, .08, 1.35, '#c79a70', .4, .84, 0), box(.35, .08, 1.35, '#c79a70', -1.2, .84, 0), box(5.0, .06, 1.56, '#efe8d6', .1, .66, 0, 0, 0, .012)]);
const bushGeo = () => { const l = [], r = rng(8, 8); for (let i = 0; i < 13; i++) { const a = r() * 6.28, e = .4 + r() * .9, L = .6 + r() * .8, p = [Math.cos(a) * Math.cos(e) * L, Math.sin(e) * L, Math.sin(a) * Math.cos(e) * L]; l.push(rod([0, -.05, 0], p, .025, '#4f3a26', 3)); for (let k = 0; k < 3; k++) { const b = a + (r() - .5) * 2, q = .5 + k * .2; l.push(rod([p[0] * q, p[1] * q, p[2] * q], [p[0] * q + Math.cos(b) * .4, p[1] * q + .25, p[2] * q + Math.sin(b) * .4], .015, '#6b5034', 3)); } } return merge(l); };
const pole = () => merge([rod([0, -.5, 0], [0, 7, 0], .11, '#4e3b2a', 6), box(.12, .14, 2.2, '#4e3b2a', 0, 6.4, 0), cyl(.06, .06, .2, '#9fb8b0', 0, 6.56, .9), cyl(.06, .06, .2, '#9fb8b0', 0, 6.56, -.9)]);

// weathered plank panels, 3 m wide, built around the middle of their foot
const PL = ['#a07a50', '#8c683f', '#b08a5e', '#7b5a38', '#96724a'];
function wallGeo(win) { const l = [], r = rng(win ? 21 : 20, 4); for (let i = 0; i < 12; i++) { const x = -1.375 + i * .25, c = PL[(r() * 5) | 0], h = 2.6 - r() * .1; if (win && Math.abs(x) < .55) l.push(box(.235, 1.05, .05, c, x, .5, 0), box(.235, .6, .05, c, x, 2.3, 0)); else l.push(box(.235, h, .05, c, x, h / 2, (r() - .5) * .015)); } for (const y of [.35, 2.2]) l.push(box(3, .14, .08, '#6b4d2e', 0, y, -.06)); for (const s of [-1, 1]) l.push(box(.16, 2.9, .16, '#5e4429', s * 1.45, 1.25, -.02)); if (win) l.push(box(1.24, .08, .14, '#6b4d2e', 0, 1.02, 0), box(1.24, .08, .14, '#6b4d2e', 0, 2.0, 0), box(.05, .95, .05, '#6b4d2e', 0, 1.5, 0)); return merge(l); }
// a broken cactus: the stump with its wet, pale core, the part above it, a chunk of trunk and a torn-off arm
const PULP = '#b9c98a', ribbed = (r, h, y, n = 14) => { const g = new THREE.CylinderGeometry(r, r, h, n * 2, 1, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + .10 * Math.cos(Math.atan2(p.getZ(i), p.getX(i)) * n / 1.4 | 0); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); return paint(at(g, 0, y, 0), '#5f7f45'); };
const stumpGeo = () => merge([ribbed(.31, 1.0, .25), cyl(.30, .33, .07, PULP, 0, .77, 0, 0, 0, 0, 14), cyl(.10, .16, .10, '#d6dcae', .06, .84, .03, .2, 0, .15, 8)]);
const cactopGeo = () => merge([cactusGeo().translate(0, -.8, 0)].map(g => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, 0); return g; }).concat(cyl(.31, .29, .06, PULP, 0, -.02, 0, 0, 0, 0, 14)));
const chunkGeo = () => merge([ribbed(.29, .62, 0), cyl(.28, .29, .05, PULP, 0, .32, 0, 0, 0, 0, 14), cyl(.29, .28, .05, PULP, 0, -.32, 0, 0, 0, 0, 14)]);
const armGeo = () => merge([cyl(.19, .19, .5, '#5f7f45', -.22, -.35, 0, 0, 0, Math.PI / 2, 12), cyl(.2, .2, .9, '#5f7f45', .1, .05, 0, 0, 0, 0, 12), paint(at(new THREE.SphereGeometry(.2, 12, 8), .1, .5, 0), '#5f7f45'), paint(at(new THREE.SphereGeometry(.2, 12, 8), .1, -.38, 0), '#5f7f45'), cyl(.18, .18, .05, PULP, -.48, -.35, 0, 0, 0, Math.PI / 2, 12)]);
function roofGeo() { const l = [], r = rng(22, 4); for (const s of [-1, 1]) for (let i = 0; i < 14; i++) l.push(box(.5, .06, 3.75, r() < .2 ? '#7d5236' : ['#8b8f90', '#9a9c98', '#7f8587'][(r() * 3) | 0], -3.25 + i * .5, .72, s * 1.66, s * .4, 0, 0)); l.push(box(7.1, .12, .3, '#6d7173', 0, 1.47, 0)); for (const x of [-3, 3]) l.push(prism([[-3, 0], [3, 0], [0, 1.35]], .08, '#8c683f', 0).rotateY(Math.PI / 2).translate(x, 0, 0)); return merge(l); }
function gateGeo() { const l = []; for (let i = 0; i < 4; i++) l.push(box(2.35, .13, .05, PL[i], 0, .35 + i * .32, 0)); for (const x of [-1.12, 0, 1.12]) l.push(box(.11, 1.25, .07, '#6b4d2e', x, .82, 0)); l.push(box(2.5, .1, .05, '#6b4d2e', 0, .82, .04, 0, 0, .4), box(.08, .2, .1, '#33353a', 1.1, .85, .05)); return merge(l); }
function fenceGeo() { const l = [box(.16, 1.45, .16, '#5e4429', -1.5, .5, 0), box(.16, 1.45, .16, '#5e4429', 1.5, .5, 0)]; for (const [y, c] of [[.45, 0], [.85, 2]]) l.push(box(3, .13, .05, PL[c], 0, y, .1, 0, 0, (y - .6) * .05)); return merge(l); }
const postGeo = () => merge([box(.26, 3.6, .26, '#5e4429', 0, 1.4, 0), box(.34, .1, .34, '#4c3620', 0, 3.2, 0)]), beamGeo = () => merge([box(5.4, .24, .24, '#5e4429', 0, 3.05, 0), box(1.8, .55, .07, '#8c683f', 0, 2.62, 0), box(1.5, .06, .08, '#e9dcc0', 0, 2.62, .02)]);
// impulse (tonne m/s) a thing can take before it breaks; soft scales the damage it does
const BRK = { cactus: { J: 3.4, r: .5, h: 3.5, soft: 1 }, wall: { J: 5, r: .3, h: 2.6, soft: .7 }, wallw: { J: 4.5, r: .3, h: 2.6, soft: .7 }, gate: { J: 2.5, r: .3, h: 1.6, soft: .7 }, fence: { J: 2, r: .25, h: 1.1, soft: .7 }, post: { J: 6, r: .25, h: 3, soft: 1 }, umbrella: { J: .35, r: .4, h: 2, soft: .5 }, pole: { J: 7, r: .25, h: 7, soft: 1, tree: 1 }, palm: { J: 26, r: .4, h: 6, soft: .8, tree: 1 }, ...TOWNBRK, ...PORTBRK };
// how a thing gives way: sway = how far it bends when it is only touched, keep = how much of that stays, fast = speed (m/s) from which it bursts instead of falling over
const GIVE = { cactus: { sway: .26, keep: .45, fast: 13 }, fence: { sway: .22, keep: .5, fast: 9 }, gate: { sway: .22, keep: .4, fast: 9 }, palm: { sway: .10, keep: 0 }, pole: { sway: .05, keep: .2 }, lamp: { sway: .06, keep: .3 }, umbrella: { sway: .3, keep: .3 }, post: { sway: .05, keep: 0 } };
const LONG = { cactop: 2.5, pole: 6.4, palm: 5.2, lamp: 5, fence: 1.2, gate: 1.4 }, LIE = { cactop: .28, pole: .14, palm: .2, lamp: .12, fence: .10, gate: .10 }; // length of what falls over, and half its thickness
export class World {
  constructor(scene) {
    this.scene = scene; this.cache = new Map(); this.types = {}; this.ox = this.oz = 0; this.cols = []; this.ramps = []; this.crates = []; this.hit = new Set(); this.mills = []; this.density = 1; this.fine = 34; // m: up to here every blade of grass is drawn
    const std = weathered(new THREE.MeshLambertMaterial({ vertexColors: true })), flat = weathered(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), { rock: true, dust: .7 }), stone = weathered(new THREE.MeshLambertMaterial({ vertexColors: true }), { rock: true, dust: .7 }), dbl = weathered(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { dust: .25 }); thin(dbl, { mask: 'max(smoothstep(.62,.72,vColor.g/max(vColor.r,.001))*step(vColor.b,vColor.g*.75),step(1.9,vFoot)*step(vFoot,3.))', amount: .75, tint: [1.05, 1.1, .55] }); const flags = thin(cloth(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { free: 'smoothstep(.06,.75,position.x)' }), { mask: 'vCloth*9.', amount: .85 }), banner = thin(cloth(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { free: 'smoothstep(.09,2.2,position.x)', deep: .15 }), { mask: 'vCloth*30.', amount: .85 });
    const grass = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    grass.onBeforeCompile = sh => {
      sh.uniforms.uTime = U.uTime; sh.uniforms.uWind = U.uWind; sh.uniforms.uCar = U.uCar; sh.uniforms.uSun = U.uSun; sh.uniforms.uSunC = U.uSunC; sh.uniforms.uClear = U.uClear;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime,uWind,uClear; uniform vec3 uCar; varying float vTip;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        vTip=clamp(position.y,0.,1.);
        #ifdef USE_INSTANCING
        { vec3 ip=instanceMatrix[3].xyz; float k=position.y*position.y; vec2 to=ip.xz-uCar.xz; float dd=length(to);
          float g=sin(uTime*2.1+ip.x*.22+ip.z*.17)+.5*sin(uTime*4.7+ip.x*.9+ip.z*.6); g=g*uWind+max(0.,uWind-1.)*.9;
          vec3 off=vec3(.16+.13*g,0.,.05*g)*k;
          float pu=(1.-smoothstep(.8,3.1,dd))*(1.-smoothstep(.5,2.5,abs(ip.y-uCar.y))); vec2 dir=to/max(dd,.1);
          off+=vec3(dir.x,-.75,dir.y)*pu*position.y*1.1;
          mat3 im=mat3(instanceMatrix); transformed+=(off*im)/dot(im[0],im[0]); transformed.y=max(transformed.y,.02);
          transformed*=smoothstep(uClear*.7,uClear+.1,dd)*smoothstep(1.5+uClear*.5,3.+uClear,distance(ip,cameraPosition)); } // nothing grows between the camera and the car
        #endif`)
        // both faces share the up-tilted normal so blades never flip to black
      ;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSun,uSunC; varying float vTip;').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);')
        .replace('#include <opaque_fragment>', `{ // dark where the blades crowd together at the root, glowing when the sun stands behind them
        outgoingLight*=mix(.70,1.08,smoothstep(0.,.55,vTip)); float k=max(dot(normalize(vViewPosition),-normalize((viewMatrix*vec4(uSun,0.)).xyz)),0.); k*=k; outgoingLight+=diffuseColor.rgb*reflectedLight.directDiffuse*k*k*1.5*vTip; }
        #include <opaque_fragment>`);
    };
    const T = (n, geo, mat, cap, cast = true) => { const m = new THREE.InstancedMesh(geo, mat, cap); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = n !== 'grass'; m.count = 0; scene.add(m); this.types[n] = m; geo.computeBoundingSphere(); const b = geo.boundingSphere; Object.assign(m, { full: new Float32Array(cap * 16), tint: new Float32Array(cap * 3), rad: new Float32Array(cap), n: 0, R0: b.center.length() + b.radius, tall: n === 'grass' || n === 'pebble' ? 1 : b.center.y + b.radius }); return m; };
    T('grass', grassGeo(), grass, 4200); { const m = this.grassFar = new THREE.InstancedMesh(grassGeo(32, 1.25), grass, 4200); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(4200 * 3).fill(1), 3); m.frustumCulled = false; m.castShadow = true; m.count = 0; scene.add(m); } T('rock0', rockGeo(1), stone, 200); T('rock1', rockGeo(2), stone, 200); T('pebble', (() => { const g = paint(new THREE.IcosahedronGeometry(1, 0), '#a87c55'); g.computeVertexNormals(); return g; })(), flat, 1100, false); T('cactus', cactusGeo(), std, 60); T('palm', palmGeo(), dbl, 60); T('bush', bushGeo(), std, 160);
    T('ramp', rampGeo(), std, 10); T('crate', crateGeo(), std, 120); T('flag', flagGeo(), flags, 120); T('banner', bannerGeo(), banner, 16); T('mill', millGeo(), std, 6); T('rotor', rotorGeo(), std, 6); T('trailer', trailerGeo(), std, 6); T('umbrella', umbrellaGeo(), dbl, 12); T('boat', boatGeo(), std, 6); T('pole', pole(), std, 30); T('wall', wallGeo(0), std, 90); T('wallw', wallGeo(1), std, 60); T('roof', roofGeo(), std, 12); T('gate', gateGeo(), std, 20); T('fence', fenceGeo(), std, 90); T('post', postGeo(), std, 24); T('beam', beamGeo(), std, 12); townTypes(T); portTypes(T);
    this.dyn = {}; for (const [k, g] of [['crate', this.types.crate.geometry], ['rock0', this.types.rock0.geometry], ['rock1', this.types.rock1.geometry], ['cactop', cactopGeo()], ['stump', stumpGeo()], ['chunk', chunkGeo()], ['arm', armGeo()], ['fence', this.types.fence.geometry], ['pole', this.types.pole.geometry], ['palm', this.types.palm.geometry], ['umbrella', this.types.umbrella.geometry], ['roof', this.types.roof.geometry], ['gate', this.types.gate.geometry], ['lamp', this.types.lamp.geometry], ['rail', this.types.rail.geometry], ['rlight', this.types.rlight.geometry], ['post1', this.types.post1.geometry], ['post2', this.types.post2.geometry], ['part', merge([box(.7, .05, .45, '#2a2624', 0, .5, 0), box(.2, .2, .2, '#4a4540', .3, .55, .1)])]]) { const m = this.dyn[k] = new THREE.InstancedMesh(g, this.types[k] ? this.types[k].material : std, 48); m.frustumCulled = false; m.castShadow = true; m.count = 0; scene.add(m); } this.live = []; this.bent = new Map(); this.slot = new Map(); this.kind = new Map();
  }
  // Map view: everything out to the horizon, without the small stuff. Built a few chunks per frame, then kept until the origin moves.
  vista(on, reach, n = 60) {
    if (!on) { if (this.far) { for (const m of this.far) { this.scene.remove(m); m.dispose(); } this.far = null; } this.todo = null; return true; }
    const key = this.ox + ',' + this.oz + ',' + reach; if (this.far && this.farKey === key) return true; if (this.far || this.todo && this.todo.key !== key) this.vista(false);
    if (!this.todo) { const L = [], [cx, cz, R] = this.cc, N = Math.ceil(reach / CH); for (let j = -N; j <= N; j++) for (let i = -N; i <= N; i++) { const x = (cx + i + .5) * CH, z = (cz + j + .5) * CH, d = inland(x, z); if (Math.hypot(i, j) > N || d < -20 || d > reach * .8 || (Math.abs(i) <= R && j >= -3 && j <= (this.wide ? 3 : 2))) continue; L.push([cx + i, cz + j, Math.hypot(i, j) * CH]); } this.todo = { key, L, k: 0, G: {}, town: townK(this.ox) }; }
    const t = this.todo; for (let e = Math.min(t.L.length, t.k + n); t.k < e; t.k++) { const [a, b, d] = t.L[t.k]; for (const o of this.gen(a, b, true).I) { if (this.hit.has(o.id) || o.t === 'pebble' || o.t === 'flag' || o.id[0] === 'T' && +o.id.slice(1, o.id.indexOf(':')) !== t.town || o.t === 'rlight' || o.id[0] === 'A' && Math.abs(o.x - portNear(this.ox)) > 400) continue; if (d > 260 && (o.t === 'bush' || o.t === 'crate' || o.t === 'fence')) continue; if (d > 230 && o.t === 'grass') continue; const q = o.t + '|' + (Math.floor((o.x - this.ox) / 260 + .5)) + '|' + Math.floor((o.z - this.oz) / 260 + .5); (t.G[q] || (t.G[q] = [])).push(o); } } // in squares of 260 m, so only the squares in view are drawn
    if (t.k < t.L.length) return false; const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(); this.far = []; this.farKey = key; this.todo = null;
    for (const k in t.G) { const n = k.split('|')[0], s = this.types[n], l = t.G[k], m = new THREE.InstancedMesh(n === 'cactus' ? this.stub || (this.stub = merge([cyl(.2, .24, 3, '#4f7a3c', 0, 1.5, 0, 0, 0, 0, 6), rod([0, 1.3, 0], [.75, 1.5, 0], .13, '#4f7a3c', 5), rod([.75, 1.45, 0], [.8, 2.4, 0], .13, '#4f7a3c', 5), rod([0, 1.0, 0], [-.65, 1.2, 0], .12, '#4f7a3c', 5), rod([-.65, 1.15, 0], [-.7, 1.9, 0], .12, '#4f7a3c', 5)])) : s.geometry, s.material, l.length); l.forEach((o, i) => { m.setMatrixAt(i, M.compose(P.set(o.x - this.ox, o.y, o.z - this.oz), Q.setFromEuler(E.set(o.rx, o.ry, 0, 'YXZ')), S.set(o.s, o.s * o.sy, o.s))); m.setColorAt(i, C.setRGB(...(o.c || [1, 1, 1]))); }); m.computeBoundingSphere(); m.castShadow = s.castShadow && n !== 'grass' && n !== 'bush' && n !== 'crate' && n !== 'fence'; m.receiveShadow = s.receiveShadow; this.scene.add(m); this.far.push(m); }
    return true;
  }
  gen(cx, cz, lite) {
    const key = cx + ',' + cz; let c = this.cache.get(key); if (c) return c;
    const r = rng(cx, cz), I = [], cols = [], ramps = []; const X = cx * CH, Z = cz * CH, near = Math.hypot(X + 16, Z + 16 - 10) < 46;
    const add = (t, x, z, o = {}) => I.push({ t, x, y: o.y ?? raw(x, z) + (o.dy || 0), z, ry: o.ry ?? r() * 6.283, s: o.s ?? 1, sy: o.sy ?? 1, rx: o.rx || 0, c: o.c, q: r(), id: key + ':' + I.length });
    const free = (x, z, R) => cols.every(k => Math.hypot(k.x - x, k.z - z) > k.r + R) && ramps.every(k => Math.hypot(k.x + k.cx * 7 - x, k.z + k.cz * 7 - z) > 12 + R);
    const brk = (o, xs) => { const b = BRK[o.t], c = Math.cos(o.ry), s = -Math.sin(o.ry); for (const k of xs || [0]) cols.push({ x: o.x + c * k, z: o.z + s * k, r: b.r * (o.t === 'cactus' ? o.s : 1), h: b.h, J: b.J, soft: b.soft, brk: o }); return o; };
    const last = () => I[I.length - 1], level = (x, z, R) => { const a = [raw(x, z), raw(x + R, z), raw(x - R, z), raw(x, z + R), raw(x, z - R)]; return Math.max(...a) - Math.min(...a); };
    const mx = X + 16, mz = Z + 16, md = inland(mx, mz), roll = r(), wild = Math.abs(md - RD) > 32 && !inTown(mx, mz, 24) && !straight(mx, mz, 30) && !(Math.abs(mx - portNear(mx)) < 100 && mz > HW && mz < HW + 110) && ![-1, 0].some(k => { const p = lonePlan(townK(mx) + k); return p && Math.hypot(p.X - mx, p.z - mz) < 45; });
    if (md > 26 && !near && wild) {
      if (roll < .10) {
        const a = Math.floor(r() * 8) * Math.PI / 4, cxr = Math.cos(a), czr = Math.sin(a), x = mx - cxr * 7, z = mz - czr * 7, y = raw(x, z) - .05; add('ramp', x, z, { ry: -a, y }); ramps.push({ x, z, y, cx: cxr, cz: czr, brk: last() });
        for (let i = 0; i < 6; i++) { const px = x + cxr * (RAMP.L + 9 + (i % 3) * 1.5) - czr * (i % 2 * 1.3 - .6 + (i > 3 ? 2 : 0)), pz = z + czr * (RAMP.L + 9 + (i % 3) * 1.5) + cxr * (i % 2 * 1.3 - .6 + (i > 3 ? 2 : 0)); add('crate', px, pz, { s: 1.05 + r() * .25 }); }
        for (let i = 1; i < 5; i++) for (const s of [-1, 1]) add('flag', x - cxr * i * 5 - czr * s * 4.4, z - czr * i * 5 + cxr * s * 4.4, { ry: r() * .5 });
      } else if (roll < .13) { add('mill', mx, mz, { ry: .5 + r() * .8 }); cols.push({ x: mx, z: mz, r: 1.7, h: 9 }); }
      else if (roll < .165) { const a = r() * 6.283; add('trailer', mx, mz, { ry: a }); for (const k of [-2.6, 0, 2.6]) cols.push({ x: mx + Math.cos(a) * k, z: mz - Math.sin(a) * k, r: 1.6, h: 3.4 }); for (let i = 0; i < 4; i++) add('crate', mx + Math.cos(a) * 6 + r() * 3, mz - Math.sin(a) * 6 + r() * 3, { s: .8 + r() * .5 }); }
      else if (roll < .42) { const n = 3 + (r() * 5 | 0); for (let i = 0; i < n; i++) { const x = X + 6 + r() * 20, z = Z + 6 + r() * 20, s = i ? .5 + r() * r() * 2.6 : 2 + r() * 3.2; add('rock' + (i & 1), x, z, { s, dy: s * .12, rx: r() * .5 }); if (s > .9) cols.push({ x, z, r: s * .82, h: s * .8, kind: 'rock', ...(s < 2.3 ? { J: 5 * s ** 3, soft: .5, brk: last() } : null) }); } }
    }
    let built = false; if (md > 24 && !near && wild && roll >= .42) {
      if (roll < .58 && level(mx, mz, 4) < 1.5) { built = true; // plank shed, 6 x 6 m; one side stands open or has a gate
        const a = r() * 6.283, ca = Math.cos(a), sa = Math.sin(a), house = { walls: [], roof: null }, tone = .82 + r() * .3, yy = Math.max(raw(mx, mz), raw(mx + ca * 3, mz - sa * 3), raw(mx - ca * 3, mz + sa * 3)), open = (r() * 4) | 0; const P = (u, v) => [mx + ca * u + sa * v, mz - sa * u + ca * v];
        for (let i = 0; i < 4; i++) for (const q of [-1.5, 1.5]) { const [u, v, ry] = [[q, 3, 0], [3, q, Math.PI / 2], [q, -3, Math.PI], [-3, q, -Math.PI / 2]][i], [x, z] = P(u, v); if (i === open && q > 0) continue; add(r() < .35 ? 'wallw' : 'wall', x, z, { ry: a + ry, y: yy - .15, c: [tone, tone, tone * .97] }); const o = last(); o.house = house; house.walls.push(o); brk(o, [-1.1, 0, 1.1]); }
        add('roof', mx, mz, { ry: a, y: yy + 2.42 }); house.roof = last(); for (let i = 0; i < 3; i++) { const [x, z] = P(4.4 + r() * 2, (r() - .5) * 6); add('crate', x, z, { s: .8 + r() * .4 }); }
      } else if (roll < .70) { built = true; // ranch gate with a run of fence on both sides
        const a = r() * 3.14, ca = Math.cos(a), sa = Math.sin(a), n = 2 + (r() * 3 | 0), P = u => [mx + ca * u, mz - sa * u]; for (const u of [-1.2, 1.2]) { const [x, z] = P(u); add('gate', x, z, { ry: a }); brk(last(), [-.8, 0, .8]); } const gate = { walls: [], roof: null }; for (const u of [-2.6, 2.6]) { const [x, z] = P(u); add('post', x, z, { ry: a, y: raw(mx, mz) - .2 }); const o = last(); o.house = gate; gate.walls.push(o); brk(o); } add('beam', mx, mz, { ry: a, y: raw(mx, mz) - .1 }); gate.roof = last();
        for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const [x, z] = P(s * (4.3 + i * 3.05)); add('fence', x, z, { ry: a, dy: -.05 }); brk(last(), [-1.1, 0, 1.1]); }
      }
    }
    if (md > 6 && md < 50 && r() < .5) { const n = 1 + (r() * 3 | 0); for (let i = 0; i < n; i++) { const x = X + 3 + r() * 26, z = Z + 3 + r() * 26, d = inland(x, z); if (d > 17 && d < 46 && free(x, z, 2) && !(Math.abs(x) < 14 && d < 30)) { const s = .85 + r() * .5; add('palm', x, z, { s }); brk(last()); } } }
    if (r() < .4) { const x = X + r() * 32, d = 6 + r() * 5, z = shore(x) + d; if (z >= Z && z < Z + CH && Math.abs(x) > 9) { if (r() < .75) { add('umbrella', x, z, { s: 1.05 }); brk(last()); } else { add('boat', x, z, { rx: .12 }); cols.push({ x, z, r: 1.5, h: 1 }); } } }
    for (let i = 0; i < 5; i++) { const x = X + r() * 32, z = Z + r() * 32, d = inland(x, z), k = r(); if (d < 48 || near || !free(x, z, 1.5)) continue; if (k < .2) { const s = .7 + r() * .6; add('cactus', x, z, { s }); brk(last()); } else if (k < .75) add('bush', x, z, { s: .8 + r() * .9 }); }
    if (!lite) for (let i = 0; i < 46; i++) { const x = X + r() * 32, z = Z + r() * 32, d = inland(x, z); if (d < 2.5 || vn(x * .09 + 9, z * .09) < .5) continue; const s = .05 + r() * r() * .26, t = .75 + r() * .4; add('pebble', x, z, { s, sy: .7, dy: s * .15, rx: r() * 3, c: [t, t, t] }); }
    for (let i = 0; i < (lite ? 60 : 420); i++) {
      const x = X + r() * 32, z = Z + r() * 32, d = inland(x, z); if (d < 9) continue; const n = vn(x * .055, z * .11 + 50), n2 = vn(x * .3, z * .3);
      const band = Math.exp(-(((d - 21 - 5 * Math.sin(x * .05)) / 5.5) ** 2)) * (n > .34 ? 1 : 0), inl = n > .68 ? .5 : (n > .6 ? .10 : .006); const p = Math.max(band * .85, d > 24 ? inl : 0) * (.35 + n2);
      if (r() < p && free(x, z, .5)) { const s = (lite ? 1.5 : .7) + r() * .8, t = r(); add('grass', x, z, { s, sy: .8 + r() * .5, dy: -.04, c: [.78 + .3 * t, .70 + .28 * t, .62 + .26 * t] }); }
    }
    // the road and the towns: clear what grew there, then set their own things down
    const plan = townPlan(townK(mx)), close = Math.abs(mx - plan.X) < 140, box = (x, z) => plan.B.some(b => { const u = x - b.x, v = z - b.z; return Math.abs(u * b.ca + v * b.sa) < b.hx + .4 && Math.abs(-u * b.sa + v * b.ca) < b.hz + .4; });
    const alone = [-1, 0].map(k => lonePlan(townK(mx) + k)).filter(p => p && Math.abs(p.X - mx) < 60 && Math.abs(p.z - mz) < 60);
    const port = Math.abs(mx - portNear(mx)) < 300 && mz > HW - 40 && mz < HW + 100 ? portPlan(portK(mx)) : null;
    const keep = (x, z, t, q) => { if (straight(x, z, t === 'grass' || t === 'pebble' ? .6 : 3) || port && z > HW && z < HW + 76 && Math.abs(x - port.X) < 70 || alone.some(p => Math.abs(p.X - x) < 13 && Math.abs(p.z - z) < 11)) return false; const a = Math.abs(roadD(x, z)); if (inTown(x, z, 1)) return t === 'grass' && q < .3 && a > 9.5 && !paved(x, z) && !box(x, z); return a > (t === 'grass' ? 4.9 : t === 'pebble' ? 4.6 : 7.5); };
    const J = I.filter(o => keep(o.x, o.z, o.t, o.q)), D = cols.filter(k => keep(k.x, k.z, '', 1)), here = (x, z) => x >= X && x < X + CH && z >= Z && z < Z + CH;
    const lay = (o, id) => { const e = { y: raw(o.x, o.z) + (o.dy || 0), sy: 1, rx: 0, q: 0, ...o, id }; J.push(e); const b = BRK[o.t]; if (b) for (const k of o.t === 'rail' ? [-1.5, 0, 1.5] : o.t === 'post2' ? [-1.5, 1.5] : [0]) D.push({ x: e.x + Math.cos(e.ry) * k, z: e.z - Math.sin(e.ry) * k, r: b.r, h: b.h, J: b.J, soft: b.soft, brk: e }); return e; };
    const L = []; for (let k = 0; k < 2; k++) { const x = X + k * 16 + 8, q = onRoad(x, 9.2); L.push({ t: 'pole', x: q.x, z: q.z, ry: -q.a, rx: (hash(cx, k, 41) - .5) * .16, s: 1 }); }
    const h1 = hash(cx, 3, 40), h2 = hash(cx, 5, 42), dir = h2 < .5 ? 1 : -1; if (h1 < .26) for (let k = 0; k < 8; k++) { const q = onRoad(X + 2 + k * 4, -5.4); L.push({ t: 'rail', x: q.x, z: q.z, ry: -q.a, s: 1 }); } else if (h1 < .48) signs(L, 'post1', h1 < .38 ? 'fCamel' : 'fCurve', X + 16, dir * 5.9, dir);
    const all = (l, tag, ok) => { const m = new Map(); l.forEach((o, i) => { if (!here(o.x, o.z) && !(o.of && m.has(o.of)) || !ok(o)) return; const e = lay(o, tag + i); m.set(o, e); if (o.of && m.has(o.of)) (m.get(o.of).pal ||= []).push(e); }); };
    all(L, 'R' + key + ':', o => !inTown(o.x, o.z, 22)); if (close) { all(plan.L, 'T' + townK(mx) + ':', () => true); for (const b of plan.B) if (here(b.x, b.z)) D.push(b); }
    for (const p of alone) { all(p.L, 'H' + Math.round(p.X) + ':', () => true); for (const b of p.B) if (here(b.x, b.z)) D.push(b); }
    if (port) { all(port.L, 'A' + Math.round(port.X) + ':', () => true); for (const b of port.B) if (here(b.x, b.z)) D.push(b); }
    c = { I: J, cols: D, ramps }; if (lite) return c; if (this.cache.size > 260) this.cache.delete(this.cache.keys().next().value); this.cache.set(key, c); return c;
  }
  // makes the chunks just outside the filled ones, one per picture, so that crossing a border does not have to make a whole row at once
  ahead() { if (!this.cc || this.wide) return; const [cx, cz, R] = this.cc; if (this.made === this.cc) return; for (let j = -4; j <= 3; j++) for (let i = -R - 1; i <= R + 1; i++) if (!this.cache.has((cx + i) + ',' + (cz + j))) { this.gen(cx + i, cz + j); return; } this.made = this.cc; }
  refill(cx, cz, R) {
    const S = this.site, bare = (o, m) => S && inHouse(S, o.x, o.z, m); this.ox = cx * CH; this.oz = cz * CH; this.cc = [cx, cz, R]; this.cols = []; this.ramps = []; this.crates = []; this.mills = []; this.slot.clear(); this.kind.clear();
    const n = {}, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), Sc = new THREE.Vector3();
    for (const k in this.types) n[k] = 0;
    for (let j = -3; j <= (this.wide ? 3 : 2); j++) for (let i = -R; i <= R; i++) {
      const c = this.gen(cx + i, cz + j); this.cols.push(...c.cols.filter(k => (!k.brk || !this.hit.has(k.brk.id)) && !bare(k.brk || k, 7))); this.ramps.push(...c.ramps.filter(k => !this.hit.has(k.brk.id) && !bare(k.brk, 12)));
      for (const o of c.I) {
        if (o.t === 'grass' && o.q > this.density) continue; if (this.hit.has(o.id) || S && bare(o, o.t === 'ramp' ? 12 : o.t === 'grass' || o.t === 'pebble' ? 2 : 7)) continue;
        const m = this.types[o.t], k = n[o.t]; if (k >= m.instanceMatrix.count) continue;
        P.set(o.x - this.ox, S && padAt(o.x, o.z) ? o.y + height(o.x, o.z) - raw(o.x, o.z) : o.y, o.z - this.oz); Q.setFromEuler(E.set(o.rx, o.ry, 0, 'YXZ')); Sc.set(o.s, o.s * o.sy, o.s); M.compose(P, Q, Sc).toArray(m.full, k * 16); m.rad[k] = m.R0 * o.s * Math.max(1, o.sy);
        const c3 = o.c || [1, 1, 1]; m.tint.set(c3, k * 3); if (BRK[o.t] || o.t === 'ramp' || o.t === 'roof' || o.t === 'beam' || o.t === 'pool' || o.t === 'rlight' || o.t[0] === 'f') { this.slot.set(o.id, k); this.kind.set(o.id, o.t); } if (o.t === 'crate') this.crates.push({ ...o, k }); if (o.t === 'mill') this.mills.push(o); n[o.t]++;
      }
    }
    if (S) this.cols.push(wallOf(S)); for (const k in this.types) this.types[k].n = n[k]; this.dirty = true; for (const b of this.bent.values()) this.lean(b); if (this.onRefill) this.onRefill();
  }
  // only what the camera can see (and what throws a shadow into view) is sent to the graphics chip
  cull(cam, sun, dt) {
    this.cullT = (this.cullT || 0) + dt; const p = cam.position, l = this.lastCam || (this.lastCam = new THREE.Vector3(1e9, 0, 0)), q = this.lastDir || (this.lastDir = new THREE.Quaternion()); const moved = p.distanceToSquared(l) > 6 || Math.abs(q.dot(cam.quaternion)) < .9998; if (!this.dirty && !(moved && this.cullT > .06)) return;
    this.dirty = false; this.cullT = 0; l.copy(p); q.copy(cam.quaternion); cam.updateMatrixWorld(); const F = this.fr || (this.fr = new THREE.Frustum()); F.setFromProjectionMatrix((this.pm || (this.pm = new THREE.Matrix4())).multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const P = F.planes, far = sun.y > 0 ? Math.min(3.2, Math.hypot(sun.x, sun.z) / Math.max(.05, sun.y)) : 0;
    for (const name in this.types) { if (name === 'rotor') continue; const m = this.types[name], A = m.full, B = m.instanceMatrix.array, C = m.instanceColor.array, D = m.tint, G = name === 'grass' ? this.grassFar : null, pad = 3.5 + (m.castShadow ? Math.min(20, m.tall * far) : 0); let c = 0, e = 0;
      for (let k = 0; k < m.n; k++) { const o = k * 16, R = m.rad[k] + pad; if (m.rad[k] <= 0) continue; const x = A[o + 12], y = A[o + 13], z = A[o + 14]; let ok = true; for (let i = 0; i < 6; i++) { const f = P[i], g = f.normal; if (g.x * x + g.y * y + g.z * z + f.constant < -R) { ok = false; break; } } if (!ok) continue;
        if (G && (x - p.x) ** 2 + (y - p.y) ** 2 + (z - p.z) ** 2 > this.fine * this.fine) { const B = G.instanceMatrix.array, C = G.instanceColor.array, w = e * 16; for (let i = 0; i < 16; i++) B[w + i] = A[o + i]; C[e * 3] = D[k * 3]; C[e * 3 + 1] = D[k * 3 + 1]; C[e * 3 + 2] = D[k * 3 + 2]; e++; continue; }
        const w = c * 16; for (let i = 0; i < 16; i++) B[w + i] = A[o + i]; C[c * 3] = D[k * 3]; C[c * 3 + 1] = D[k * 3 + 1]; C[c * 3 + 2] = D[k * 3 + 2]; c++; }
      for (const [m2, n] of G ? [[m, c], [G, e]] : [[m, c]]) { m2.count = n; m2.visible = n > 0; if (n) { m2.instanceMatrix.clearUpdateRanges(); m2.instanceMatrix.addUpdateRange(0, n * 16); m2.instanceMatrix.needsUpdate = true; m2.instanceColor.clearUpdateRanges(); m2.instanceColor.addUpdateRange(0, n * 3); m2.instanceColor.needsUpdate = true; } } }
  }
  rampAt(x, z) { for (const r of this.ramps) { const dx = x - r.x, dz = z - r.z, u = dx * r.cx + dz * r.cz, v = -dx * r.cz + dz * r.cx; if (u > 0 && u < RAMP.L && Math.abs(v) < RAMP.W / 2) return { y: r.y + u / RAMP.L * RAMP.H, r }; } return null; }
  toss(k, x, y, z, s, vx, vy, vz, ry = 0) { if (this.live.length >= 48) this.live.shift(); this.live.push({ k, piv: k === 'chunk' || k === 'arm' ? 0 : k === 'gate' ? .8 : k === 'roof' ? .3 : k === 'part' ? .5 : .1, x, y, z, s, vx, vy, vz, e: new THREE.Euler(0, ry, 0), w: [(Math.random() - .5) * 9, (Math.random() - .5) * 7, (Math.random() - .5) * 9], t: 0 }); }
  // touched too softly to break: it bends away, swings back and may stay a little crooked. n points from the thing to the car, f = 0..1 of what it can take
  nudge(c, n, f) {
    const o = c.brk, g = o && GIVE[o.t]; if (!g || this.hit.has(o.id) || f < .03) return; let b = this.bent.get(o.id); if (!b) { if (this.bent.size > 60) this.bent.delete(this.bent.keys().next().value); this.bent.set(o.id, b = { o, x: 0, z: 0, vx: 0, vz: 0, rx: 0, rz: 0, g, move: true }); }
    const a = g.sway * Math.min(1, f * 1.2), l = Math.hypot(n.x, n.z) || 1; b.move = true; b.vx -= n.x / l * a * 11; b.vz -= n.z / l * a * 11; b.rx -= n.x / l * a * g.keep; b.rz -= n.z / l * a * g.keep; const r = Math.hypot(b.rx, b.rz), m = g.sway * 1.3; if (r > m) { b.rx *= m / r; b.rz *= m / r; }
  }
  lean(b) { const k = this.slot.get(b.o.id); if (k === undefined || this.hit.has(b.o.id)) return; const o = b.o, a = Math.hypot(b.x, b.z); QA.setFromAxisAngle(VA.set(b.z, 0, -b.x).normalize(), a).multiply(QB.setFromAxisAngle(UPY, o.ry)); if (a < 1e-4) QA.copy(QB); MA.compose(VA.set(o.x - this.ox, o.y, o.z - this.oz), QA, VB.set(o.s, o.s * o.sy, o.s)).toArray(this.types[o.t].full, k * 16); this.dirty = true; }
  // tips over towards (dx, dz) around its foot, at first with w rad/s
  fall(k, o, y, dx, dz, w, vx, vz, long = 45) { const l = Math.hypot(dx, dz) || 1, b = this.bent.get(o.id); this.toss(k, o.x, y, o.z, o.s, vx, 0, vz, o.ry); Object.assign(this.live[this.live.length - 1], { fall: 1, piv: 0, ax: [dz / l, 0, -dx / l], tip: b ? Math.min(.5, Math.hypot(b.x, b.z)) : .02, tw: w, long, dx: dx / l, dz: dz / l }); }
  gone(ids) { // broken by a friend: it is simply not there any more
    const S = new Set(ids); for (const id of S) { this.hit.add(id); const k = this.slot.get(id), t = this.kind.get(id); if (k !== undefined) { this.types[t].rad[k] = 0; this.dirty = true; } } this.cols = this.cols.filter(c => !c.brk || !S.has(c.brk.id)); this.ramps = this.ramps.filter(r => !S.has(r.brk.id)); for (const c of this.crates) if (S.has(c.id) && !c.gone) { c.gone = true; this.types.crate.rad[c.k] = 0; this.dirty = true; }
  }
  hide(o) { const k = this.slot.get(o.id); this.hit.add(o.id); if (this.log) this.log.push(o.id); if (k !== undefined) { this.types[o.t].rad[k] = 0; this.dirty = true; } if (o.pal) for (const e of o.pal) this.hide(e); }
  // something gave way: remove it, throw the pieces. Returns what broke so the caller can add sound and dust.
  break(c, car, debris) { // car.vn: how fast it was hit (m/s)
    const o = c.brk, t = o.t; if (this.hit.has(o.id)) return null; this.hide(o); this.cols = this.cols.filter(k => k.brk !== o); const vx = car.vx, vz = car.vz, vn = car.vn ?? 10, sp = Math.hypot(vx, vz) || 1, burst = vn > (GIVE[t]?.fast ?? 99), more = Math.min(1.8, .5 + vn * .07);
    if (t === 'cactus') { const s = o.s, green = [.36, .50, .22]; this.toss('stump', o.x, o.y, o.z, s, 0, 0, 0, o.ry); Object.assign(this.live[this.live.length - 1], { still: 1, piv: 0, long: 45 });
      if (!burst) { this.fall('cactop', o, o.y + .8 * s, vx, vz, .7 + vn * .14, vx * .25, vz * .25); debris.burst('wood', 3 + vn * .4 | 0, o.x, o.y + .9 * s, o.z, vx * .3, vz * .3, 4, .5, green); return t; } // snapped: the rest tips over in one piece
      const L = Math.hypot(vx, vz), up = 2.5 + L * .14; for (let i = 0; i < 4; i++) this.toss('chunk', o.x + vx / sp * .4, o.y + (1.05 + i * .62) * s, o.z + vz / sp * .4, s * (1 - i * .05), vx * (.75 - i * .13) + (Math.random() - .5) * 5, up + Math.random() * 3, vz * (.75 - i * .13) + (Math.random() - .5) * 5, o.ry); // smashed: chunks and arms fly
      for (const q of [1, -1]) this.toss('arm', o.x + Math.cos(o.ry) * q * .8 * s, o.y + 2.1 * s, o.z - Math.sin(o.ry) * q * .8 * s, s, vx * .35 + (Math.random() - .5) * 6, up + 1 + Math.random() * 3, vz * .35 + (Math.random() - .5) * 6, q > 0 ? o.ry : o.ry + Math.PI); debris.burst('wood', 22, o.x, o.y + 1.4 * s, o.z, vx * .55, vz * .55, 8, .55, green); debris.burst('wood', 10, o.x, o.y + 1.2 * s, o.z, vx * .5, vz * .5, 7, .4, [.66, .73, .45]); return t; }
    if (t === 'rock0' || t === 'rock1') { const q = -vx * (o.z - (car.z ?? o.z)) + vz * (o.x - (car.x ?? o.x)) > 0 ? -1 : 1, k = Math.max(3.4, sp * .55) / sp; this.toss(t, o.x, o.y, o.z, o.s, vx * k * .8 + vz / sp * q * 3.6, 1.2 + vn * .16, vz * k * .8 - vx / sp * q * 3.6, o.ry); const l = this.live[this.live.length - 1]; l.long = 45; l.piv = 0; l.w = l.w.map(v => v / o.s); return 'rock'; } // a boulder that is light enough for this car rolls aside
    if (BRK[t]?.tree) { this.fall(t, o, o.y, vx, vz, .5 + vn * .09, vx * .12, vz * .12); if (t !== 'lamp') debris.burst('wood', 2 + vn * .5 | 0, o.x, o.y + .6, o.z, vx * .4, vz * .4, 6, .8, [.42, .29, .17]); return t; }
    if (t === 'ramp') { this.ramps = this.ramps.filter(r => r.brk !== o); const cx = Math.cos(o.ry), cz = -Math.sin(o.ry); for (let i = 1; i < 6; i++) debris.burst('wood', 7, o.x + cx * i * 1.5, o.y + i * .4, o.z + cz * i * 1.5, vx * .5, vz * .5, 7, 1.7, [.45, .33, .2]); return t; }
    if (t === 'umbrella') { this.toss(t, o.x, o.y, o.z, o.s, vx * .5, 2 + vn * .25, vz * .5, o.ry); return t; }
    if ((t === 'fence' || t === 'gate') && !burst) { const nx = Math.sin(o.ry), nz = Math.cos(o.ry), q = vx * nx + vz * nz < 0 ? -1 : 1; this.fall(t, o, o.y, nx * q, nz * q, .8 + vn * .2, vx * .1, vz * .1); debris.burst('wood', 2, o.x, o.y + .7, o.z, vx * .3, vz * .3, 4, .8, [.42, .29, .17]); return t; } // pushed flat, in one piece
    if (t === 'rlight') { this.toss(t, o.x, o.y + .1, o.z, 1, vx * .6, 2 + vn * .15, vz * .6, o.ry); return t; }
    if (t === 'rail' || t === 'post1' || t === 'post2') { this.toss(t, o.x, o.y, o.z, 1, vx * .7, 4.5, vz * .7, o.ry); return 'metal'; }
    debris.burst('wood', Math.ceil((t === 'fence' ? 8 : t === 'gate' ? 7 : t === 'post' ? 3 : 13) * more), o.x, o.y + 1.1, o.z, vx * .55, vz * .55, 5 + 4 * more, t === 'fence' ? 1.3 : 1.6, [.42, .29, .17]); if (t === 'gate') this.toss('gate', o.x, o.y, o.z, 1, vx * .9, 5, vz * .9, o.ry);
    const h = o.house; if (h && !this.hit.has(h.roof.id)) { const left = h.walls.filter(w => !this.hit.has(w.id)).length; if (left <= h.walls.length * (car.m > 2 ? .75 : .5)) { // not enough walls left to carry the roof
      this.hide(h.roof); if (h.roof.t === 'roof') { this.toss('roof', h.roof.x, h.roof.y, h.roof.z, 1, vx * .15, 1, vz * .15, h.roof.ry); this.live[this.live.length - 1].w = [.5, .1, .3]; } debris.burst('wood', 26, h.roof.x, h.roof.y - .6, h.roof.z, vx * .2, vz * .2, 8, 1.7, [.45, .33, .2]); for (const w of h.walls) if (!this.hit.has(w.id)) { this.hide(w); this.cols = this.cols.filter(k => k.brk !== w); } return 'collapse'; } }
    return t;
  }
  smash(car, R, onHit) {
    for (const c of this.crates) { if (c.gone) continue; const dx = c.x - car.x, dz = c.z - car.z; if (dx * dx + dz * dz > (R + .6) ** 2 || Math.abs(c.y - car.y) > 2) continue; c.gone = true; this.hit.add(c.id); this.types.crate.rad[c.k] = 0; this.dirty = true; const sp = Math.hypot(car.vx, car.vz), L = Math.hypot(dx, dz) || 1; if (this.live.length >= 48) this.live.shift(); this.live.push({ k: 'crate', piv: .5, x: c.x, y: c.y + .1, z: c.z, s: c.s, vx: car.vx * .9 + dx / L * 5, vy: 4 + sp * .22 * Math.random() + 2, vz: car.vz * .9 + dz / L * 5, e: new THREE.Euler(0, c.ry, 0), w: [(Math.random() - .5) * 14, (Math.random() - .5) * 9, (Math.random() - .5) * 14], t: 0 }); onHit(c, sp); }
    if (this.hit.size > 4000) this.hit.clear();
  }
  update(dt, t) {
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler();
    this.mills.forEach((o, i) => { Q.setFromEuler(E.set(0, o.ry, 0)); P.set(1.25, 9.6, 0).applyQuaternion(Q); P.x += o.x - this.ox; P.y += o.y; P.z += o.z - this.oz; Q.multiply(new THREE.Quaternion().setFromEuler(E.set(t * 1.7 + i, 0, 0))); this.types.rotor.setMatrixAt(i, M.compose(P, Q, S.set(1, 1, 1))); });
    const ro = this.types.rotor; ro.count = this.mills.length; ro.visible = ro.count > 0; ro.instanceMatrix.needsUpdate = true;
    for (const b of this.bent.values()) if (b.move) { b.vx += ((b.rx - b.x) * 160 - b.vx * 5) * dt; b.vz += ((b.rz - b.z) * 160 - b.vz * 5) * dt; b.x += b.vx * dt; b.z += b.vz * dt; const a = Math.hypot(b.x, b.z), m = b.g.sway * 1.6; if (a > m) { b.x *= m / a; b.z *= m / a; b.vx *= .5; b.vz *= .5; } if (Math.hypot(b.vx, b.vz) < .01 && Math.hypot(b.rx - b.x, b.rz - b.z) < .002) { b.move = false; b.x = b.rx; b.z = b.rz; } this.lean(b); }
    this.live = this.live.filter(c => c.t < (c.long || 9)); const cnt = Object.fromEntries(Object.keys(this.dyn).map(k => [k, 0])); this.live.forEach(c => { const i = cnt[c.k]++;
      c.t += dt; const end = c.long || 9, s = c.s * (c.t > end - 1 ? Math.max(.001, end - c.t) : 1); if (c.still) { this.dyn[c.k].setMatrixAt(i, M.compose(P.set(c.x - this.ox, c.y, c.z - this.oz), QB.setFromAxisAngle(UPY, c.e.y), S.set(s, s, s))); return; }
      c.vy -= 20 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; const g = height(c.x, c.z) + .02;
      if (c.y < g) { c.y = g; if (c.vy < -2) c.vy *= -.38; else c.vy = 0; const f = Math.exp(-dt * 14); c.vx *= f; c.vz *= f; if (!c.fall) c.w = c.w.map(v => v * f); }
      if (c.fall) { // gravity pulls it over, the ground under its far end stops it, and it bounces once
        const L = (LONG[c.k] || 4) * c.s, end2 = Math.PI / 2 - Math.atan2(height(c.x + c.dx * L, c.z + c.dz * L) - height(c.x, c.z), L); if (!c.down) { c.tw += Math.sin(c.tip) * 14 / (L * .67) * dt; c.tip += c.tw * dt; if (c.tip >= end2) { c.tip = end2; c.tw *= -.22; if (Math.abs(c.tw) < .25) c.down = true; } }
        const lie = Math.sin(Math.min(1.57, c.tip)) * (LIE[c.k] || .15) * c.s; Q.setFromAxisAngle(VA.fromArray(c.ax), c.tip).multiply(QB.setFromAxisAngle(UPY, c.e.y)); this.dyn[c.k].setMatrixAt(i, M.compose(P.set(c.x - this.ox, c.y + lie, c.z - this.oz), Q, S.set(s, s, s))); return; }
      c.e.x += c.w[0] * dt; c.e.y += c.w[1] * dt; c.e.z += c.w[2] * dt;
      Q.setFromEuler(c.e); S.set(0, c.piv * s, 0).applyQuaternion(Q); P.set(c.x - this.ox - S.x, c.y + (c.k[0] === 'r' && c.k[4] < 2 ? .16 : c.k === 'chunk' ? .27 : c.k === 'arm' ? .2 : .5) * s - S.y, c.z - this.oz - S.z); this.dyn[c.k].setMatrixAt(i, M.compose(P, Q, S.set(s, s, s)));
    }); for (const k in cnt) { const m = this.dyn[k]; m.count = cnt[k]; m.visible = cnt[k] > 0; m.instanceMatrix.needsUpdate = true; }
  }
}
