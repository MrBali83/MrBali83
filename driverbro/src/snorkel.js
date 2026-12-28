// The snorkel: a raised air intake. It leaves the wing in front of the windscreen, follows the front pillar and breathes above the roof.
// Its line is measured on the car itself, so it fits the imported cars too.
import * as THREE from 'three';

export const SNORK = { atlas: 1, sprinter: 1 }; // the gear of the ML 550 and the Sprinter has one of its own
export const hasSnorkel = (id, l) => !!l && (l.n === true || !!SNORK[id] && !!l.g);
// Without one: how far out into the sea a car may go, in metres from the waterline. With one DriverBro looks at the top of the pipe (model.inlet) instead. h: the car's height
export const reach = (h, snorkel) => snorkel ? h > 2.3 ? -999 : -Math.min(19, h * .62 / .07) : -9;

const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), HIT = new THREE.Vector3(), ray = new THREE.Ray();
function cast(list, ox, oy, oz, dx, dz) { // the first metal or glass that a line meets
  ray.origin.set(ox, oy, oz); ray.direction.set(dx, 0, dz); let best = null, far = 1e9;
  for (const g of list) { if (!g.boundingBox) g.computeBoundingBox(); if (!ray.intersectsBox(g.boundingBox)) continue; const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count;
    for (let i = 0; i < n; i += 3) { const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, c = ix ? ix.getX(i + 2) : i + 2; if (!ray.intersectTriangle(A.fromBufferAttribute(p, a), B.fromBufferAttribute(p, b), C.fromBufferAttribute(p, c), false, HIT)) continue; const d = HIT.distanceTo(ray.origin); if (d < far) { far = d; best = dx ? HIT.x : HIT.z; } } }
  return best;
}
// m: what a car builder returns; at: [[x, y, z], ...] when the line is given by hand; sill, roof: heights of the window sill and the roof
export function snorkel(m, { at, sill, roof, r = .036 }, { rod, pod }, paint) {
  let P = at; if (!P) {
    const big = m.b.filter(g => { if (!g.boundingBox) g.computeBoundingBox(); const s = g.boundingBox; return s.max.z - s.min.z > .5 && s.max.x - s.min.x > .3; }), side = (x, y) => cast(big, x, y, 4, 0, -1), nose = (y, z) => cast(big, 9, y, z, -1, 0);
    P = []; const n = 4; for (let i = 0; i <= n; i++) { const y = sill + .05 + (roof - .10 - sill - .05) * i / n; let z = .5, x = null; for (let k = 0; k < 4; k++) { x = nose(y, z); if (x === null) break; const s = side(x - .10, y); if (s === null) break; z = s - .07; } if (x === null) continue; const s = side(x - .07, y); if (s !== null) P.push([x - .07, y, s + r * .8]); }
    if (P.length < 3) return false; const f = P[0], bx = f[0] + .16, bs = side(bx, sill - .09); P.unshift([bx, sill - .09, (bs === null ? f[2] : bs) + r * .4]); const e = P[P.length - 1], q = P[P.length - 2]; P.push([e[0] - Math.min(.16, (q[0] - e[0]) * .8), roof + .10, e[2] - .01]);
  }
  for (let i = 1; i < P.length; i++) m.b.push(rod(P[i - 1], P[i], r, paint, 10)); const [x, y, z] = P[P.length - 1]; m.b.push(pod(x + .02, y + .05, z, r * 2.3, r * 2.5, r * 1.6, paint, .4), pod(x + .02 + r * 2.1, y + .055, z, r * .5, r * 1.9, r * 1.2, '#0b0b0c', .3)); m.inlet = [x + .02, y + .05 + r * 2.5, z]; return true; // inlet: its top. Once the water is there, the engine drowns
}
