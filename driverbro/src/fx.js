import * as THREE from 'three';
import { height, inland, shore } from './terrain.js';
import { merge, box, paint, taper, cyl } from './engine/geo.js';
// A gull in flight: a round body from a row of rings, and wings with a curved front edge, a separate feather for every notch at the back and black tips.
const ring = (P, C, R, col) => { // R = [x, y, half width, half height]; col(x, a) paints it
  const n = 10, c = new THREE.Color(), pt = (r, i) => { const a = i / n * Math.PI * 2; return [r[0], r[1] + Math.sin(a) * r[3], Math.cos(a) * r[2]]; };
  for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < n; i++) { const A = pt(R[k], i), B = pt(R[k], i + 1), D = pt(R[k + 1], i), E = pt(R[k + 1], i + 1); for (const q of [A, D, B, B, D, E]) { P.push(...q); c.set(col(q[0], q[1])); C.push(c.r, c.g, c.b); } }
};
const mesh = (P, C) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; };
function gullBody() {
  const P = [], C = []; ring(P, C, [[-.40, .035, .004, .004], [-.32, .03, .035, .022], [-.20, .02, .062, .050], [-.05, .005, .086, .080], [.10, 0, .090, .088], [.22, .015, .070, .070], [.29, .040, .052, .054], [.345, .055, .056, .058], [.40, .055, .046, .048], [.435, .048, .022, .024], [.445, .045, .006, .008]], (x, y) => x < .02 && x > -.30 && y > .055 ? '#aeb4ba' : '#f7f6f2');
  ring(P, C, [[.43, .046, .015, .017], [.48, .043, .011, .013], [.515, .034, .006, .008], [.525, .026, .001, .001]], x => x > .505 ? '#c8482a' : '#e8a92f');
  const c = new THREE.Color('#f5f4f0'), n = 7; for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * .13, b = a + .13, L = .27; for (const q of [[-.30, .035, a * .22], [-.30 - L * Math.cos(a), .03, L * Math.sin(a - .07)], [-.30 - L * Math.cos(b), .03, L * Math.sin(b - .06)]]) { P.push(...q); C.push(c.r, c.g, c.b); } } // tail fan
  const g = mesh(P, C), l = [g]; for (const s of [-1, 1]) l.push(paint(new THREE.SphereGeometry(.011, 6, 5).translate(.375, .072, s * .046), '#14110f'), box(.10, .012, .016, '#d99a3a', -.24, -.045, s * .022)); return smooth(merge(l));
}
const smooth = g => { const p = g.attributes.position, N = g.attributes.normal, m = new Map(), k = i => [0, 1, 2].map(j => Math.round(p.array[i * 3 + j] * 2000)).join(); for (let i = 0; i < p.count; i++) { const q = k(i), v = m.get(q) || [0, 0, 0]; v[0] += N.getX(i); v[1] += N.getY(i); v[2] += N.getZ(i); m.set(q, v); } for (let i = 0; i < p.count; i++) { const v = m.get(k(i)), l = Math.hypot(...v) || 1; N.setXYZ(i, v[0] / l, v[1] / l, v[2] / l); } return g; };
// span position (0..1), front edge x, back edge x, arch y
const ARM = { L: .46, S: [[0, .13, -.13, 0], [.25, .155, -.135, .012], [.5, .185, -.125, .020], [.75, .205, -.110, .018], [1, .215, -.095, .010]] }, HAND = { L: .62, S: [[0, .215, -.095, 0], [.2, .195, -.105, .006], [.4, .150, -.115, .004], [.6, .085, -.125, -.006], [.8, .000, -.140, -.022], [1, -.110, -.165, -.045]] };
function gullWing(s, w, tip) {
  const P = [], C = [], c = new THREE.Color(), n = tip ? 10 : 8, at = t => { const S = w.S, q = Math.min(S.length - 2, Math.floor(t * (S.length - 1))), f = t * (S.length - 1) - q; return S[q].map((v, i) => v + (S[q + 1][i] - v) * f); };
  const put = (x, y, z, dark, far) => { P.push(x, y, z * s); c.set(dark ? '#24262a' : far > .72 ? '#f3f3f0' : '#b4bac0'); C.push(c.r, c.g, c.b); };
  for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, a = at(t0), b = at(t1), z0 = t0 * w.L, z1 = t1 * w.L, dk = tip && t0 > .52, m = [.35, .72];
    const f = (q, k) => q[1] + (q[2] - q[1]) * k, y = (q, k) => q[3] + .022 * Math.sin(Math.min(1, k * 1.5) * Math.PI) * (1 - (tip ? t0 : 0) * .8), K = [0, ...m]; // skin with an arch from front to back
    for (let j = 0; j < 2; j++) { const u = K[j], v = K[j + 1]; for (const [q, z, k] of [[a, z0, u], [b, z1, u], [a, z0, v], [a, z0, v], [b, z1, u], [b, z1, v]]) put(f(q, k), y(q, k), z, dk, 0); }
    const zm = (z0 + z1) / 2, back = (a[2] + b[2]) / 2 - (tip ? .035 : .018), sl = tip ? .05 * t1 : 0; // one feather, rounded at its end
    for (const [x, yy, z, e] of [[f(a, .72), y(a, .72), z0, 0], [f(b, .72), y(b, .72), z1, 0], [a[2], a[3], z0 + sl * .5, 1], [a[2], a[3], z0 + sl * .5, 1], [f(b, .72), y(b, .72), z1, 0], [b[2], b[3], z1 + sl * .3, 1], [a[2], a[3], z0 + sl * .5, 1], [b[2], b[3], z1 + sl * .3, 1], [back, (a[3] + b[3]) / 2 - .004, zm + sl, 1]]) put(x, yy, z, dk, e); }
  if (tip) { const e = at(1), z = w.L; for (const q of [[e[1], e[3], z], [e[2], e[3], z], [e[2] - .05, e[3] - .008, z + .05]]) put(...q, true, 1); }
  return smooth(mesh(P, C));
}
export class Gulls {
  constructor(scene) {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*.22;\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'gull';
    const body = gullBody(), arm = [-1, 1].map(k => gullWing(k, ARM, 0)), hand = [-1, 1].map(k => gullWing(k, HAND, 1));
    this.b = []; for (let i = 0; i < 7; i++) { const g = new THREE.Group(); g.add(new THREE.Mesh(body, m)); const W = [0, 1].map(k => { const a = new THREE.Mesh(arm[k], m), t = new THREE.Mesh(hand[k], m), s = k ? 1 : -1; a.position.set(0, .045, s * .055); t.position.z = .46 * s; a.add(t); g.add(a); return { a, t, s }; }); g.traverse(o => { o.castShadow = true; o.frustumCulled = false; }); g.scale.setScalar(1.45 + (i * 7 % 5) * .05); scene.add(g); this.b.push({ g, W, ph: i * 1.7, fl: i < 4 ? 0 : 1, k: i, beat: i * 2.1, amp: 1, roll: 0 }); }
    this.f = [{ x: -20, z: -6, dir: .2 }, { x: 60, z: 30, dir: 2.6 }];
  }
  update(dt, t, car, ox, oz, num) {
    for (const f of this.f) { // sea birds: they stay along the beach and turn back to the water when they stray inland
      const far = Math.hypot(f.x - car.x, f.z - car.z) > 95; if (far) { f.off = true; const x = car.x + (Math.random() - .5) * 150, z = shore(x) + (Math.random() - .6) * 24, d = Math.hypot(x - car.x, z - car.z); if (d > 58 && d < 92) { f.x = x; f.z = z; f.off = false; f.dir = Math.atan2(car.z - z, car.x - x) + (Math.random() - .5); } else continue; }
      const sp = 9, back = inland(f.x, f.z) - 16; f.dir += Math.sin(t * .23 + f.z) * .25 * dt; if (back > 0) f.dir += Math.sin(-Math.PI / 2 - f.dir) * Math.min(1.4, back * .08) * dt; f.x += Math.cos(f.dir) * sp * dt; f.z += Math.sin(f.dir) * sp * dt; }
    for (const b of this.b) { const f = this.f[b.fl]; b.g.visible = b.k < num && !f.off; if (!b.g.visible) continue; const q = b.k % 4, bx = -q * 2.7, bz = (q % 2 ? 1 : -1) * q * 2.9 + Math.sin(t * .8 + b.ph) * .6, c = Math.cos(f.dir), s = Math.sin(f.dir), x = f.x + c * bx - s * bz, z = f.z + s * bx + c * bz; b.g.position.set(x - ox, 9 + Math.sin(t * .6 + b.ph) * 1.2 + Math.max(0, height(x, z) * .7), z - oz); b.g.rotation.order = 'YXZ'; b.g.rotation.y = -f.dir + Math.sin(t * .5 + b.ph) * .12;
      const want = Math.sin(t * .42 + b.ph * 1.9) > -.25 ? 1 : 0; b.amp += (want - b.amp) * (1 - Math.exp(-dt * 1.8)); b.beat += dt * (13.5 + (b.k % 3)) * (.35 + .65 * b.amp); // a few beats, then a glide on still wings
      const p = b.beat, dn = Math.sin(p), up = Math.max(0, Math.cos(p)), A = b.amp; b.roll += (Math.sin(t * .8 + b.ph) * .22 - b.roll) * Math.min(1, dt * 2); b.g.rotation.x = b.roll; b.g.rotation.z = .05 + .05 * A; b.g.position.y -= dn * .07 * A;
      for (const w of b.W) { w.a.rotation.x = -w.s * (.13 + (.10 + dn * .58) * A); w.t.rotation.x = -w.s * (-.16 + (Math.sin(p - .9) * .50 - up * .42) * A); w.t.rotation.y = w.s * (.10 + up * .38 * A); w.a.rotation.z = Math.cos(p) * .16 * A; } }
  }
}

