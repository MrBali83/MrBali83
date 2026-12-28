// The small pieces of what breaks: single bricks, splinters, lumps of concrete and strips of sheet metal. One pool and one draw call for all of them.
import * as THREE from 'three';
import { height } from './land.js';
const MOST = 260, G = 14, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color(), rand = (a, b) => a + (b - a) * Math.random();
export const BITS = { // size: long, high, wide. up: how well it jumps. air: how fast the air stops it
  brick: { size: () => [.24, .085, .12], up: .28, air: .1, c: ['#9c4a34', '#8a3b29', '#a85a40', '#7c3526'] },
  splinter: { size: () => [rand(.35, 1.3), rand(.025, .05), rand(.03, .09)], up: .22, air: .9, c: ['#b98f5c', '#8f6b41', '#a37b4c', '#6d5032'] },
  lump: { size: () => { const s = rand(.14, .42); return [s, s * rand(.6, .9), s * rand(.7, 1.1)]; }, up: .10, air: .05, c: ['#8f8b83', '#a29d94', '#77736c'] },
  strip: { size: () => [rand(.4, 1.1), .02, rand(.12, .34)], up: .34, air: 1.3, c: ['#8d979b', '#6f797d', '#a3abad'] } };
export class Rubble {
  constructor(scene) { const m = this.o = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), MOST); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3).fill(1), 3); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.count = 0; scene.add(m); this.l = []; this.i = 0; this.share = 1; }
  throw(kind, n, x, y, z, vx, vz, wide, tall, force, tint) { // out of a box around (x, y, z), with a part of the car's speed and some of their own
    const K = BITS[kind]; n = Math.round(n * this.share); for (let k = 0; k < n; k++) { const f = rand(.25, 1), px = x + rand(-1, 1) * wide, pz = z + rand(-1, 1) * wide, s = K.size(); C.set(tint && (kind === 'lump' || Math.random() < .7) ? tint : K.c[Math.random() * K.c.length | 0]).multiplyScalar(rand(.8, 1.1)); const o = { x: px, y: y + Math.random() * tall, z: pz, vx: vx * f + rand(-1, 1) * force, vy: rand(.2, 1) * force, vz: vz * f + rand(-1, 1) * force, s, K, t: 0, stay: rand(9, 15), e: [rand(0, 6), rand(0, 6), rand(0, 6)], w: [rand(-9, 9), rand(-9, 9), rand(-9, 9)], lies: false }; this.l[this.i] = o; this.o.setColorAt(this.i, C); this.i = (this.i + 1) % MOST; } if (n) { this.o.instanceColor.needsUpdate = true; this.wake = 1; }
  }
  update(dt) {
    if (!this.wake) return; let any = 0; for (let i = 0; i < this.l.length; i++) { const o = this.l[i]; if (!o) continue; o.t += dt; if (o.t > o.stay + 1.2) { if (!o.gone) { o.gone = true; this.o.setMatrixAt(i, M.makeScale(0, 0, 0)); any = 1; } continue; } any = 1; if (o.lies && o.t < o.stay) continue;
      if (!o.lies) { const a = Math.exp(-o.K.air * dt); o.vx *= a; o.vz *= a; o.vy -= G * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; for (let k = 0; k < 3; k++) o.e[k] += o.w[k] * dt; const g = height(o.x, o.z) + o.s[1] / 2 + .02; if (o.y < g) { o.y = g; if (o.vy < -1.6) { o.vy *= -o.K.up; o.vx *= .55; o.vz *= .55; for (let k = 0; k < 3; k++) o.w[k] *= .5; } else { o.lies = true; if (this.clean(o.x, o.z, .2)) o.stay = Math.min(o.stay, o.t + 1); o.e[0] = Math.round(o.e[0] / Math.PI) * Math.PI + rand(-.08, .08); o.e[2] = Math.round(o.e[2] / Math.PI) * Math.PI + rand(-.08, .08); } } }
      const sink = Math.max(0, o.t - o.stay) * .4; Q.setFromEuler(E.set(o.e[0], o.e[1], o.e[2])); this.o.setMatrixAt(i, M.compose(P.set(o.x, o.y - sink, o.z), Q, S.set(...o.s))); }
    this.o.count = this.l.length; this.o.instanceMatrix.needsUpdate = true; if (!any) { this.wake = 0; this.o.count = 0; this.l.length = this.i = 0; }
  }
  clear() { this.l.length = this.i = this.o.count = this.wake = 0; }
}
