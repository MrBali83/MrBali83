// What a car can knock down: the map is a few big shapes, so a broken thing is cut out of them and flies on as loose pieces.
import * as THREE from 'three';
import { height } from './land.js';
// J: the push it takes (tonnes x m/s, about as in DriverBro). soft: how much of that hurts the car. tips: falls over round its foot. bounce, stay: how it lies about, seconds
export const KINDS = { fence: { J: .45, soft: .25, dust: 1 }, barrel: { J: .4, soft: .25, round: 1, stay: 22 }, bags: { J: 1.3, soft: .4, dust: 5 }, lamp: { J: 1.9, soft: .5, tips: 1, stay: 40 }, parasol: { J: .3, soft: .15 }, boat: { J: 1.6, soft: .4, dust: 2 }, tent: { J: .7, soft: .2, dust: 2 }, tree: { J: 4, soft: .5, tips: 1, stay: 40, dust: 3 }, pine: { J: 5, soft: .5, tips: 1, stay: 40, dust: 3 }, palm: { J: 6.5, soft: .5, tips: 1, stay: 40, dust: 3 } };
const G = 13, MOST = 44, V = new THREE.Vector3(), R = new THREE.Vector3(), W = new THREE.Vector3(), N = new THREE.Vector3(), Q = new THREE.Quaternion(), rand = (a, b) => a + (b - a) * Math.random();
const count = g => g.index ? g.index.count : g.attributes.position.count;
export function ranges(list, o, a, b, key) { for (const it of o) { it[key] = []; let n = 0, i = 0; for (; i < it[a]; i++) n += count(list[i]); for (; i < it[b]; i++) { const c = count(list[i]); it[key].push([n, c]); n += c; } } } // which corners of the big shape belong to which thing
export class Breaks {
  constructor(scene) { this.scene = scene; this.live = []; this.out = []; }
  cut(mesh, r) { const p = mesh.geometry.attributes.position, was = p.array.slice(r[0] * 3, (r[0] + r[1]) * 3); p.array.fill(0, r[0] * 3, (r[0] + r[1]) * 3); for (let i = r[0]; i < r[0] + r[1]; i++) p.array[i * 3 + 1] = -50; p.addUpdateRange(r[0] * 3, r[1] * 3); p.needsUpdate = true; return was; }
  smash(o, map, vx, vz, x, z) { // o: the thing, vx vz: the car's speed, x z: the car
    if (o.gone) return; o.gone = true; const k = KINDS[o.t], cuts = [], back = { o, map, cuts }; this.out.push(back); const src = map.solid.geometry, all = [];
    for (const r of o.sr) { const was = this.cut(map.solid, r); cuts.push([map.solid, r, was]); all.push({ r, was }); } for (const r of o.gr) cuts.push([map.lit, r, this.cut(map.lit, r)]);
    const groups = k.tips || k.round ? [all] : all.map(a => [a]), s = Math.hypot(vx, vz) || 1;
    for (const g of groups) {
      const P = new Float32Array(g.reduce((n, a) => n + a.was.length, 0)), nn = new Float32Array(P.length), cc = new Float32Array(P.length); let at = 0; for (const a of g) { P.set(a.was, at); nn.set(src.attributes.normal.array.subarray(a.r[0] * 3, (a.r[0] + a.r[1]) * 3), at); cc.set(src.attributes.color.array.subarray(a.r[0] * 3, (a.r[0] + a.r[1]) * 3), at); at += a.was.length; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); geo.setAttribute('color', new THREE.BufferAttribute(cc, 3)); geo.computeBoundingBox(); const c = geo.boundingBox.getCenter(new THREE.Vector3()), h = geo.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(.5); if (k.tips) c.set(o.x, height(o.x, o.z), o.z); geo.translate(-c.x, -c.y, -c.z); geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, map.solid.material); m.castShadow = m.receiveShadow = true; m.position.copy(c); this.scene.add(m); const b = { m, t: 0, k, stay: k.stay || rand(9, 14), h };
      if (k.tips) { const l = Math.hypot(o.x - x, o.z - z) || 1, dx = vx / s * .8 + (o.x - x) / l * .2, dz = vz / s * .8 + (o.z - z) / l * .2, q = Math.hypot(dx, dz) || 1; b.ax = new THREE.Vector3(dz / q, 0, -dx / q); b.a = 0; b.w = .5 + s * .11; b.vx = vx * .25; b.vz = vz * .25; }
      else { const f = rand(.55, 1.05), side = rand(-.25, .25) * s + (k.round ? 0 : rand(-1, 1)); b.v = new THREE.Vector3(vx * f - vz / s * side, 1 + s * rand(.12, .32), vz * f + vx / s * side); b.o = new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(1.5 + s * .5); if (k.round) b.o.add(V.set(vz / s, 0, -vx / s).multiplyScalar(s * 1.6)); b.pts = []; if (k.round) for (const y of [-h.y, h.y]) for (let i = 0; i < 10; i++) b.pts.push(new THREE.Vector3(Math.cos(i * .6283) * .33, y, Math.sin(i * .6283) * .33)); else { const p = geo.attributes.position, far = {}; for (let i = 0; i < p.count; i++) { const K = (p.getX(i) > 0) + 2 * (p.getY(i) > 0) + 4 * (p.getZ(i) > 0), d = p.getX(i) ** 2 + p.getY(i) ** 2 + p.getZ(i) ** 2; if (!far[K] || d > far[K][0]) far[K] = [d, i]; } for (const [, i] of Object.values(far)) b.pts.push(new THREE.Vector3().fromBufferAttribute(p, i)); } b.I = Math.max(.02, (h.x * h.x + h.y * h.y + h.z * h.z) / 3); }
      this.live.push(b); if (this.live.length > MOST) this.drop(this.live.shift());
    }
  }
  lift(o, map, x, y, z, a) { // takes something out of the map whole, as a shape of its own around (x, y, z) and turned straight
    const cuts = [], src = map.solid.geometry.attributes, n = o.sr.reduce((s, r) => s + r[1] * 3, 0), A = ['position', 'normal', 'color'].map(() => new Float32Array(n)); let at = 0; for (const r of o.sr) { const s = r[0] * 3, e = s + r[1] * 3; A[1].set(src.normal.array.subarray(s, e), at); A[2].set(src.color.array.subarray(s, e), at); const was = this.cut(map.solid, r); A[0].set(was, at); cuts.push([map.solid, r, was]); at += was.length; }
    this.out.push({ o: { cols: [] }, map, cuts }); const g = new THREE.BufferGeometry(); ['position', 'normal', 'color'].forEach((k, i) => g.setAttribute(k, new THREE.BufferAttribute(A[i], 3))); g.translate(-x, -y, -z); g.rotateY(-a); g.computeBoundingSphere(); g.boundingSphere.radius += .5; const m = new THREE.Mesh(g, map.solid.material); m.castShadow = m.receiveShadow = true; m.position.set(x, y, z); this.scene.add(m); return m;
  }
  drop(b) { this.scene.remove(b.m); b.m.geometry.dispose(); }
  update(dt, thud) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const b = this.live[i], m = b.m; b.t += dt; if (b.t > b.stay) { m.position.y -= dt * .5; if (b.t > b.stay + 2) { this.drop(b); this.live.splice(i, 1); } continue; } // old ones sink away
      if (b.ax) { if (b.down) continue; b.w += Math.sin(Math.max(.12, b.a)) * 3.6 * dt; b.a += b.w * dt; const e = Math.exp(-dt * 3); b.vx *= e; b.vz *= e; m.position.x += b.vx * dt; m.position.z += b.vz * dt; const y0 = height(m.position.x, m.position.z), fx = -b.ax.z, fz = b.ax.x, L = 3, lie = Math.PI / 2 - Math.atan2(height(m.position.x + fx * L, m.position.z + fz * L) - y0, L) - .02; if (b.a >= lie) { b.a = lie; if (b.w > .9) { if (thud) thud(m.position.x + fx * 2.5, m.position.z + fz * 2.5); b.w *= -.16; } else b.down = true; } m.position.y = y0 + .12 * Math.min(1, b.a); m.quaternion.setFromAxisAngle(b.ax, b.a); continue; }
      if (b.still > .5) continue; const n = 2, d = dt / n; let touch = 0;
      for (let q = 0; q < n; q++) {
        b.v.y -= G * d; m.position.addScaledVector(b.v, d); const w = b.o.length(); if (w > 1e-4) m.quaternion.premultiply(Q.setFromAxisAngle(V.copy(b.o).divideScalar(w), w * d)); const g0 = height(m.position.x, m.position.z); if (m.position.y > g0 + 2) continue; let deep = 0;
        N.set(g0 - height(m.position.x + .3, m.position.z), .3, g0 - height(m.position.x, m.position.z + .3)).normalize();
        for (const c of b.pts) { R.copy(c).applyQuaternion(m.quaternion); const y = height(m.position.x + R.x, m.position.z + R.z), pen = y - (m.position.y + R.y); if (pen <= 0) continue; touch = 1; deep = Math.max(deep, pen); W.crossVectors(b.o, R).add(b.v); const vn = W.dot(N); if (vn >= 0) continue; V.crossVectors(R, N); const j = -vn * (vn < -1.5 ? 1.3 : 1) / (1 + V.lengthSq() / b.I); b.v.addScaledVector(N, j); b.o.addScaledVector(V, j / b.I); W.addScaledVector(N, -vn); const u = W.length(); if (u > 1e-3) { W.divideScalar(-u); V.crossVectors(R, W); const f = Math.min(.55 * j, u / (1 + V.lengthSq() / b.I)); b.v.addScaledVector(W, f); b.o.addScaledVector(V, f / b.I); } }
        m.position.y += deep * .5; const l = b.o.length(); if (l > 22) b.o.multiplyScalar(22 / l);
      }
      if (touch) { const e = Math.exp(-dt * (b.k.round ? .5 : 2.2)); b.o.multiplyScalar(e); b.v.x *= e; b.v.z *= e; } b.still = touch && b.v.lengthSq() < .06 && b.o.lengthSq() < .25 ? (b.still || 0) + dt : 0;
    }
  }
  mend() { for (const { o, cuts } of this.out) { o.gone = false; for (const c of o.cols) if (c.pr < 0) c.pr = c.pr0; for (const [mesh, r, was] of cuts) { const p = mesh.geometry.attributes.position; p.array.set(was, r[0] * 3); p.addUpdateRange(r[0] * 3, r[1] * 3); p.needsUpdate = true; } } const n = this.out.length; this.out.length = 0; for (const b of this.live) this.drop(b); this.live.length = 0; return n > 0; } // a new run finds everything standing again
}
