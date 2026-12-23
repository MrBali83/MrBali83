import * as THREE from 'three';
import { height, inland, shore } from './terrain.js';
import { merge, box, paint, taper, cyl } from './engine/geo.js';
export class Gulls {
  constructor(scene) {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), body = merge([taper([-.35, .3, .06, -.05], [-.3, .35, .1, .1], '#f4f1ea'), box(.22, .12, .13, '#f4f1ea', .42, .05, 0), box(.14, .04, .04, '#e09a2b', .58, .04, 0), box(.3, .02, .2, '#d8d5cd', -.5, .03, 0)]);
    const wing = s => merge([taper([-.16, .2, 0, 0], [-.16, .2, 0, 0], '#fff')].slice(1).concat([paint((() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([.2, 0, 0, -.18, 0, 0, .24, 0, .62 * s, .24, 0, .62 * s, -.18, 0, 0, -.08, 0, .66 * s], 3)); g.computeVertexNormals(); return g; })(), '#e9e6de')]));
    const tip = s => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([.24, 0, 0, -.08, 0, .04 * s, -.02, 0, .62 * s, .24, 0, 0, -.02, 0, .62 * s, .06, 0, .7 * s], 3)); g.computeVertexNormals(); return paint(g, '#3c3a3a'); };
    this.b = []; for (let i = 0; i < 7; i++) { const g = new THREE.Group(); g.add(new THREE.Mesh(body, m)); const W = [-1, 1].map(s => { const a = new THREE.Mesh(wing(s), m), t = new THREE.Mesh(tip(s), m); t.position.z = .64 * s; a.add(t); g.add(a); return { a, t, s }; }); g.traverse(o => { o.castShadow = true; o.frustumCulled = false; }); g.scale.setScalar(1.5); scene.add(g); this.b.push({ g, W, ph: i * 1.7, fl: i < 4 ? 0 : 1, k: i }); }
    this.f = [{ x: -20, z: -6, dir: .2 }, { x: 60, z: 30, dir: 2.6 }];
  }
  update(dt, t, car, ox, oz, num) {
    for (const f of this.f) { // sea birds: they stay along the beach and turn back to the water when they stray inland
      const far = Math.hypot(f.x - car.x, f.z - car.z) > 95; if (far) { f.off = true; const x = car.x + (Math.random() - .5) * 150, z = shore(x) + (Math.random() - .6) * 24, d = Math.hypot(x - car.x, z - car.z); if (d > 58 && d < 92) { f.x = x; f.z = z; f.off = false; f.dir = Math.atan2(car.z - z, car.x - x) + (Math.random() - .5); } else continue; }
      const sp = 9, back = inland(f.x, f.z) - 16; f.dir += Math.sin(t * .23 + f.z) * .25 * dt; if (back > 0) f.dir += Math.sin(-Math.PI / 2 - f.dir) * Math.min(1.4, back * .08) * dt; f.x += Math.cos(f.dir) * sp * dt; f.z += Math.sin(f.dir) * sp * dt; }
    for (const b of this.b) { const f = this.f[b.fl]; b.g.visible = b.k < num && !f.off; if (!b.g.visible) continue; const q = b.k % 4, bx = -q * 2.6, bz = (q % 2 ? 1 : -1) * q * 1.6 + Math.sin(t * .8 + b.ph) * .8, c = Math.cos(f.dir), s = Math.sin(f.dir), x = f.x + c * bx - s * bz, z = f.z + s * bx + c * bz; b.g.position.set(x - ox, 9 + Math.sin(t * .6 + b.ph) * 1.2 + Math.max(0, height(x, z) * .7), z - oz); b.g.rotation.y = -f.dir; const gl = .5 + .5 * Math.sin(t * .5 + b.ph), fl = Math.sin(t * 9 + b.ph) * (.15 + .55 * gl); for (const w of b.W) { w.a.rotation.x = -w.s * (fl + .12); w.t.rotation.x = -w.s * (fl * .6 - .25); } }
  }
}

