import * as THREE from 'three';
import { loft, curve, paint, at, GLASS } from './engine/geo.js';
// The upper part of a car: one smooth skin over the cabin, with the windows cut out of it, so glass, pillars and roof share the same curve.
// Convex outline on two axes (a, b) as clipping planes, pulled in by m.
export function planes(poly, a, b, m = 0) {
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  return poly.map((p, i) => { const q = poly[(i + 1) % poly.length]; let nx = p[1] - q[1], ny = q[0] - p[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; let d = nx * p[0] + ny * p[1]; if (nx * cx + ny * cy < d) { nx = -nx; ny = -ny; d = -d; } const o = [0, 0, 0, d + m]; o[a] = nx; o[b] = ny; return o; });
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// split triangles by the planes: [inside all, the rest]
function split(T, pl) {
  const out = []; let keep = T; for (const q of pl) { const next = []; for (const poly of keep) { const d = poly.map(v => v[0] * q[0] + v[1] * q[1] + v[2] * q[2] - q[3]), A = [], B = []; for (let i = 0; i < poly.length; i++) { const j = (i + 1) % poly.length; (d[i] >= 0 ? A : B).push(poly[i]); if (d[i] * d[j] < 0) { const p = mix(poly[i], poly[j], d[i] / (d[i] - d[j])); A.push(p); B.push(p); } } if (A.length > 2) next.push(A); if (B.length > 2) out.push(B); } keep = next; } return [keep, out];
}
function build(T, c, off = 0) { const P = [], N = []; for (const t of T) for (let i = 1; i + 1 < t.length; i++) for (const v of [t[0], t[i], t[i + 1]]) { P.push(v[0] + v[3] * off, v[1] + v[4] * off, v[2] + v[5] * off); N.push(v[3], v[4], v[5]); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return paint(g, c); }
/* o: top    [[x, y]] outline from the rear edge over the roof to the foot of the windscreen
      foot   [[x, y]] height of the shoulder it stands on     wide [[x, z]] half width at the shoulder     lid [[x, z]] half width at the roof
      H      roof height the lean is measured to              r    radius of the roof edge                 bow  how far the windscreen bulges
      side   [[outline, door]] (1 front door, 2 rear door) side windows in x, y          dark [outline] black panels between them     front, back: outlines in z (positive side), y
      seal   width of the black rubber */
export function house(o, C) {
  const N = 64, L = [0], pts = [], x0 = o.top[0][0], x1 = o.top[o.top.length - 1][0]; for (let i = 0; i <= 600; i++) { const x = x0 + (x1 - x0) * i / 600; pts.push([x, curve(o.top, x)]); if (i) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
  const X = []; for (let i = 0, j = 0; i <= N; i++) { const s = L[600] * i / N; while (j < 599 && L[j + 1] < s) j++; X.push(pts[Math.min(600, j + (i ? 1 : 0))][0]); }
  const sec = X.filter((x, i) => !i || x - X[i - 1] > .003).map(x => {
    const T = curve(o.top, x), B = curve(o.foot, x) - .03, w = curve(o.wide, x), l = curve(o.lid, x), h = Math.max(T - B, .03), c = Math.min(o.r, h * .55), a = c * 1.55, z = y => w - (w - l) * Math.pow(Math.max(0, (y - B) / (o.H - B)), 1.22), sl = Math.min(1.4, Math.abs(curve(o.top, x + .02) - curve(o.top, x - .02)) / .04), cr = .022 + (o.bow || .05) * sl, p = [];
    for (let k = 0; k <= 5; k++) { const y = B + (h - c) * k / 5; p.push([z(y), y]); } const zA = z(T - c); for (let k = 1; k <= 4; k++) { const f = k / 4 * Math.PI / 2; p.push([zA - a * (1 - Math.cos(f)), T - c + c * Math.sin(f)]); } const e = zA - a; for (const u of [.8, .55, .28, 0]) p.push([e * u, T + cr * (1 - u * u)]); return { x, p };
  });
  const g = loft(sec, C, .9), P = g.attributes.position.array, M = g.attributes.normal.array, out = []; let T = []; for (let i = 0; i < P.length; i += 9) T.push([0, 3, 6].map(k => [P[i + k], P[i + k + 1], P[i + k + 2], M[i + k], M[i + k + 1], M[i + k + 2]]));
  const face = t => { const a = t[0], b = t[1], c = t[2], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; return n.map(q => q / l); };
  const S = o.seal || .016, cut = (pred, pl, big, part) => { const on = [], off = []; for (const t of T) (pred(face(t)) ? on : off).push(t); const [inn, rest] = split(on, big), [gl, rim] = split(inn, pl); T = off.concat(rest); const q = build(gl, GLASS, -.004), k = build(rim, '#101114', .001); out.push(q); if (part) k.userData.part = part; out.push(k); };
  for (const s of [-1, 1]) {
    const dk = d => { const pred = n => n[2] * s > .5, on = [], off = []; for (const t of T) (pred(face(t)) ? on : off).push(t); const [inn, rest] = split(on, planes(d, 0, 1)); T = off.concat(rest); out.push(build(inn, '#101114', .001)); };
    for (const d of o.dark || []) dk(d);
    for (const [poly, door] of o.side) cut(n => n[2] * s > .5, planes(poly, 0, 1, S), planes(poly, 0, 1), door ? (door === 2 ? 'doorB' : 'door') + (s < 0 ? 'L' : 'R') : null); for (const d of o.late || []) dk(d); /* late: black around the glass that is already cut */
  }
  const both = q => [...q, ...q.slice().reverse().map(([z, y]) => [-z, y])]; // from the right edge to the left one
  if (o.front) cut(n => n[0] > .22, planes(both(o.front), 2, 1, S), planes(both(o.front), 2, 1)); if (o.back) cut(n => n[0] < -.22, planes(both(o.back), 2, 1, S), planes(both(o.back), 2, 1));
  if (o.wrap) { const [y0, y1, x] = o.wrap, on = [], off = []; for (const t of T) (face(t)[1] < .8 ? on : off).push(t); const [inn, rest] = split(on, [[0, 1, 0, y0], [0, -1, 0, -y1], [-1, 0, 0, -x]]); T = off.concat(rest); for (const [k, pl] of [['boot', o.gate], [null, null]]) { const [a, z] = o.gate, [i, r2] = split(inn, [[-1, 0, 0, -a], [0, 0, 1, -z], [0, 0, -1, -z]]), q = build(k ? i : r2, '#101114', .001); if (k) q.userData.part = k; out.push(q); } } /* black glass runs right round the rear corners */
  if (o.trim) for (const s of [-1, 1]) { const on = T.filter(t => face(t)[2] * s > .5); out.push(build(split(on, planes(o.trim[1], 0, 1))[0], o.trim[0], .006)); }
  if (o.gate) { const [a, z, y] = o.gate, [r, rest] = split(T, [[-1, 0, 0, -a], [0, 0, 1, -z], [0, 0, -1, -z], [0, 1, 0, y]]), q = build(r, C); q.userData.part = 'boot'; out.push(q); T = rest; } // the frame of the tailgate
  out.push(build(T, C)); return out;
}
// a box with soft, rounded sides: mirrors, handles, lamps
export const pod = (...a) => padded(14, 10, a), podLow = (...a) => padded(8, 8, a); // podLow: for what sits further away
function padded(nu, nv, [x, y, z, a, b, c, col, k = .55, rx = 0, ry = 0, rz = 0]) {
  const g = new THREE.SphereGeometry(1, nu, nv), p = g.attributes.position, f = v => Math.sign(v) * Math.pow(Math.abs(v), k); for (let i = 0; i < p.count; i++) p.setXYZ(i, f(p.getX(i)) * a, f(p.getY(i)) * b, f(p.getZ(i)) * c); g.computeVertexNormals(); return paint(at(g, x, y, z, rx, ry, rz), col);
}
export const tag = (part, ...l) => { for (const g of l) g.userData.part = part; return l; };
