import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
// Small modelling kit: every piece carries vertex colours so a whole object merges into one draw call.
export const paint = (g, c) => {
  g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, col = new THREE.Color(c), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g;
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
