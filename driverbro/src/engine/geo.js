import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
// Small modelling kit: every piece carries vertex colours so a whole object merges into one draw call.
export const GLASS = '#10181d';
export const paint = (g, c) => {
  g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, col = new THREE.Color(c), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); g.userData.glass = c === GLASS; return g;
};
export const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1))); return g; };
export const box = (l, h, w, c, x, y, z, rx, ry, rz) => paint(at(new THREE.BoxGeometry(l, h, w), x, y, z, rx, ry, rz), c);
export const cyl = (r1, r2, h, c, x, y, z, rx, ry, rz, s = 10) => paint(at(new THREE.CylinderGeometry(r1, r2, h, s), x, y, z, rx, ry, rz), c);
export function prism(pts, width, c, bevel = .05, arches = []) {
  const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts.slice(1)) p.length === 2 ? s.lineTo(p[0], p[1]) : s.absarc(p[0], p[1], p[2], Math.PI, 0, true);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: width - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 9 });
  g.translate(0, 0, -(width - 2 * bevel) / 2); return paint(g, c);
}
// box whose top can be smaller/shifted: b=[x0,x1,halfW,y] t=[x0,x1,halfW,y]
export function taper(b, t, c) {
  const g = new THREE.BoxGeometry(1, 1, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const q = p.getY(i) > 0 ? t : b; p.setXYZ(i, p.getX(i) > 0 ? q[1] : q[0], q[3], Math.sign(p.getZ(i)) * q[2]); }
  g.computeVertexNormals(); return paint(g, c);
}
export function rod(a, b, r, c, s = 6) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), s);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return paint(g, c);
}
export const merge = l => mergeGeometries(l.map(g => g.index ? g.toNonIndexed() : g));
// ---- car body tools ----
const fromTris = (P, c, crease) => { let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); if (crease) g = toCreasedNormals(g, crease); return paint(g, c); };
// Skin over mirrored cross-sections. st = [{x, p:[[z,y],...]}], points run from the underside up to the centre line.
export function loft(st, c, crease = .62) {
  const P = [], V = (s, i, m) => [s.x, s.p[i][1], s.p[i][0] * m], v = new THREE.Vector3(), w = new THREE.Vector3(), n = new THREE.Vector3();
  const tri = (a, b, d, ref) => { v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); w.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]); n.crossVectors(v, w); if (n.lengthSq() < 1e-12) return; const o = n.x * (a[0] - ref[0]) + n.y * (a[1] - ref[1]) + n.z * (a[2] - ref[2]); o < 0 ? P.push(...a, ...d, ...b) : P.push(...a, ...b, ...d); };
  const mid = s => (s.p[0][1] + s.p[s.p.length - 1][1]) / 2;
  for (let i = 0; i < st.length - 1; i++) for (let j = 0; j < st[i].p.length - 1; j++) for (const m of [-1, 1]) { const A = st[i], B = st[i + 1], ref = [(A.x + B.x) / 2, (mid(A) + mid(B)) / 2, 0]; tri(V(A, j, m), V(A, j + 1, m), V(B, j, m), ref); tri(V(B, j, m), V(A, j + 1, m), V(B, j + 1, m), ref); }
  for (const [s, o] of [[st[0], 1], [st[st.length - 1], -1]]) { const k = [s.x, mid(s), 0], ref = [s.x + o, k[1], 0]; for (let j = 0; j < s.p.length - 1; j++) for (const m of [-1, 1]) tri(k, V(s, j, m), V(s, j + 1, m), ref); for (const j of [0]) tri(k, V(s, j, 1), V(s, j, -1), ref); }
  return fromTris(P, c, crease);
}
// smooth curve through [x,value] points that never overshoots them (monotone cubic)
export const curve = (t, x) => {
  let i = 0; while (i < t.length - 2 && x > t[i + 1][0]) i++; const d = j => (t[j + 1][1] - t[j][1]) / (t[j + 1][0] - t[j][0]), m = j => { if (j <= 0) return d(0); if (j >= t.length - 1) return d(t.length - 2); const p = d(j - 1), q = d(j); return p * q <= 0 ? 0 : 2 * p * q / (p + q); };
  const [a, b] = [t[i], t[i + 1]], h = b[0] - a[0], u = Math.min(1, Math.max(0, (x - a[0]) / h)), u2 = u * u, u3 = u2 * u; return a[1] * (2 * u3 - 3 * u2 + 1) + h * m(i) * (u3 - 2 * u2 + u) + b[1] * (3 * u2 - 2 * u3) + h * m(i + 1) * (u3 - u2);
};
// A patch of an existing skin, lifted by `off`: lamps, trim and shut lines that follow the body exactly. Planes [nx, ny, nz, d] keep n.p >= d.
export function skin(g, c, off, planes) {
  const p = g.attributes.position.array, n = g.attributes.normal.array, P = [], N = []; const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  for (let i = 0; i < p.length; i += 9) { let poly = [0, 3, 6].map(k => [p[i + k], p[i + k + 1], p[i + k + 2], n[i + k], n[i + k + 1], n[i + k + 2]]);
    for (const q of planes) { const o = [], d = poly.map(v => v[0] * q[0] + v[1] * q[1] + v[2] * q[2] - q[3]); for (let j = 0; j < poly.length; j++) { const l = (j + 1) % poly.length; if (d[j] >= 0) o.push(poly[j]); if (d[j] * d[l] < 0) o.push(mix(poly[j], poly[l], d[j] / (d[j] - d[l]))); } poly = o; if (poly.length < 3) break; }
    for (let j = 1; j + 1 < poly.length; j++) for (const v of [poly[0], poly[j], poly[j + 1]]) { P.push(v[0] + v[3] * off, v[1] + v[4] * off, v[2] + v[5] * off); N.push(v[3], v[4], v[5]); } }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return paint(o, c);
}
// Lower body with real wheel openings. deck/width/sill are [x,value] tables from back to front.
export function shell({ deck, width, sill, arches, crown = .03, belt = .55, bulge = .03, flare = 0, soft = 1 }, c) { // soft: how round the shoulder is, 1 modern, .3 folded sheet metal
  const x0 = deck[0][0], x1 = deck[deck.length - 1][0], xs = new Set([...deck, ...width, ...sill].map(a => a[0])); for (let i = 0; i <= 34; i++) xs.add(x0 + (x1 - x0) * i / 34);
  for (const [x, , r] of arches) for (let i = 0; i <= 14; i++) xs.add(x - r * Math.cos(i / 14 * Math.PI)); 
  const X = [...xs].filter(x => x >= x0 && x <= x1).sort((a, b) => a - b).filter((x, i, l) => !i || x - l[i - 1] > .004);
  return loft(X.map(x => { let yb = curve(sill, x); for (const [ax, ay, r] of arches) if (Math.abs(x - ax) < r) yb = Math.max(yb, ay + Math.sqrt(r * r - (x - ax) ** 2)); const y = curve(deck, x), w = curve(width, x), s = curve(sill, x), fl = arches.reduce((m, [ax, , r]) => { const u = Math.max(0, 1 - Math.abs(x - ax) / (r * 1.5)); return Math.max(m, flare * u * u * (3 - 2 * u)); }, 0), b = Math.max(s + (y - s) * belt, yb + .03); return { x, p: [[w * .5, yb], [w - .015 + fl, yb], [w + fl, Math.min(yb + .05, b - .01)], [w + bulge * .72 + fl * .9, yb + (b - yb) * .6], [w + bulge + fl * .6, b], [w + bulge * .78 + fl * .25, b + (y - .07 * soft - b) * .55], [w, Math.max(b + .01, y - .07 * soft)], [w - .016 * soft, y - .032 * soft], [w - .05 * soft, y - .005 * soft], [w * .8, y + crown * .42], [w * .55, y + crown * .8], [0, y + crown]] }; }), c);
}
// thin plate through 4 corner points, pushed outwards from the car's centre line
export function plate(a, b, d, e, th, c) {
  const V = [a, b, d, e].map(p => new THREE.Vector3(...p)), n = new THREE.Vector3().crossVectors(V[1].clone().sub(V[0]), V[3].clone().sub(V[0])).normalize(), m = V.reduce((s, q) => s.add(q), new THREE.Vector3()).multiplyScalar(.25); if (n.dot(new THREE.Vector3(m.x * .2, m.y - .8, m.z)) < 0) n.negate();
  const O = V.map(q => q.clone().addScaledVector(n, th)), P = [], ctr = m.clone().addScaledVector(n, th / 2), q = (A, B, C, D) => { const nn = new THREE.Vector3().crossVectors(B.clone().sub(A), C.clone().sub(A)), o = nn.dot(A.clone().add(C).multiplyScalar(.5).sub(ctr)); const f = o < 0 ? [A, C, B, A, D, C] : [A, B, C, A, C, D]; f.forEach(k => P.push(k.x, k.y, k.z)); };
  q(...O); q(...V); for (let i = 0; i < 4; i++) q(V[i], V[(i + 1) % 4], O[(i + 1) % 4], O[i]); return fromTris(P, c, 0);
}
// the open end of an exhaust pipe: smoke leaves here. d: which way it blows, at: the point, or the rear end of the piece
export const mouth = (g, d = [-1, 0, 0], at = null) => { g.userData.vent = { d, at }; return g; };
// every open pipe end among these pieces: [x, y, z, and which way it blows]
export const mouths = (list, k = 1) => list.filter(g => g.userData.vent).map(g => { const { d, at } = g.userData.vent; if (!at) g.computeBoundingBox(); const b = g.boundingBox; return [...(at || [b.min.x, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2]).map(v => v * k), ...d]; });
