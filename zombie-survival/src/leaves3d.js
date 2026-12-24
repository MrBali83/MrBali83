// Crowns, palm leaves and fir branches that look grown: lumpy, with real leaves standing out of them. No picture files and no chance:
// everything follows from the shape's own numbers, so that the maps stay the same for everybody in a game with friends.
import * as THREE from 'three';
import { skin, LEAF } from './skin.js';
const chance = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
function build(P, Q, C) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return skin(LEAF, g); }
// one leaf, seen from both sides: from p along d, w wide, lit as if it lay on the crown (n)
function leaf(P, Q, C, p, d, side, w, n, c, k) { const a = [p[0] - side.x * w, p[1] - side.y * w, p[2] - side.z * w], b = [p[0] + side.x * w, p[1] + side.y * w, p[2] + side.z * w], t = [p[0] + d.x, p[1] + d.y, p[2] + d.z]; for (const v of [a, b, t, b, a, t]) { P.push(...v); Q.push(n.x, n.y, n.z); const f = v === t ? k * 1.18 : k * .82; C.push(c.r * f, c.g * f, c.b * f); } }
export function crown(r, sx, sy, colour, leaves = 54) {
  const s = new THREE.SphereGeometry(r, 11, 7).toNonIndexed(), p = s.attributes.position, c = new THREE.Color(colour), P = [], Q = [], C = [], seed = r * 91.3 + sy * 7;
  const lump = v => { const x = v.x / r, y = v.y / r, z = v.z / r; return 1 + .13 * Math.sin(x * 4.1 + seed) * Math.cos(z * 4.7 + seed * 1.3) + .07 * Math.sin(y * 7 + x * 6 + seed); };
  for (let i = 0; i < p.count; i++) { A.fromBufferAttribute(p, i); N.set(A.x / sx, A.y / sy, A.z / sx).normalize(); const l = lump(A), low = .62 + .38 * (A.y / r * .5 + .5); P.push(A.x * l * sx, A.y * l * sy, A.z * l * sx); Q.push(N.x, N.y, N.z); C.push(c.r * low, c.g * low, c.b * low); }
  for (let i = 0; i < leaves; i++) { const y = 1 - 1.55 * (i + .5) / leaves, a = i * 2.39996 + seed, q = Math.sqrt(Math.max(0, 1 - y * y)); A.set(Math.cos(a) * q * r, y * r, Math.sin(a) * q * r); const l = lump(A) * .97; N.set(A.x / sx, A.y / sy, A.z / sx).normalize(); const at = [A.x * l * sx, A.y * l * sy, A.z * l * sx], e = chance(i + seed); B.set(-Math.sin(a), (e - .5) * .8, Math.cos(a)).addScaledVector(N, .85).normalize().multiplyScalar(.26 + e * .2); const side = new THREE.Vector3().crossVectors(B, N).normalize(); leaf(P, Q, C, at, B, side, .09 + e * .04, N, c, .8 + .4 * chance(i * 3 + seed)); }
  return build(P, Q, C);
}
// a palm leaf: p(t) is its spine from 0 to 1
export function frond(p, colour, long = .62) {
  const c = new THREE.Color(colour), P = [], Q = [], C = [], n = 13; for (let i = 0; i < n; i++) { const t = (i + .6) / n, a = p(t), b = p(Math.min(1.02, t + .06)), d = A.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize().clone(), across = new THREE.Vector3().crossVectors(d, UP).normalize(), l = long * Math.sin(Math.PI * Math.min(.94, .16 + t * .8)) + .10; for (const s of [-1, 1]) { B.copy(across).multiplyScalar(s * l).addScaledVector(d, l * .62); B.y -= l * .34; N.set(across.x * s * .3, 1, across.z * s * .3).normalize(); leaf(P, Q, C, a, B, d, .10, N, c, .85 + .3 * chance(i + s * 5 + a[0])); } }
  const spine = new THREE.Vector3(); for (let i = 0; i < 5; i++) { const a = p(i / 5), b = p((i + 1) / 5); spine.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const side = new THREE.Vector3().crossVectors(spine, UP).normalize(); leaf(P, Q, C, a, spine, side, .05, UP, c, 1.1); }
  return build(P, Q, C);
}
// the hanging tips round one storey of a fir: r wide at y
export function tips(r, y, colour, turn = 0) {
  const c = new THREE.Color(colour), P = [], Q = [], C = [], n = Math.round(9 + r * 6); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + turn, e = chance(i + r * 31), o = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), side = new THREE.Vector3(-o.z, 0, o.x); N.set(o.x * .8, .6, o.z * .8); B.copy(o).multiplyScalar(.30 + e * .22); B.y = -.22 - e * .14; leaf(P, Q, C, [o.x * r * .84, y + r * .16, o.z * r * .84], B, side, r * .21, N, c, .85 + e * .35); }
  return build(P, Q, C);
}
