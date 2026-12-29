// What gives way in the yard: tyres, drums, crates, and the red drums that blow up. After a while everything stands where it stood.
import * as THREE from 'three';
import { round, add, remove, over, free } from './solid.js';
import { bodies } from './bodies.js';
import { finish, metal, stone } from './yard.js';
import { tyreGeo, drumGeo, crateGeo } from './props.js';
import * as noise from 'zombie/noise.js';
import { sound } from 'engine';
const R01 = Math.random, span = (a, b) => a + (b - a) * R01(), M = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), W = new THREE.Vector3(), FLAT = new THREE.Quaternion(), C = new THREE.Color();
const KIND = { tyre: { h: .245, r: .36, J: .5, soft: .3 }, drum: { h: .90, r: .31, J: .7, soft: .35 }, boom: { h: .90, r: .31, J: .7, soft: .3 }, crate: { h: .74, r: .52, J: 1.1, soft: .4 } };
export const AGAIN = 40; // seconds until it stands there again
export class Toys {
  constructor(G, list) {
    this.G = G; this.l = []; this.air = new Set(); this.soon = []; const n = { tyre: 0, drum: 0, boom: 0, crate: 0 }; for (const o of list) n[o.kind] += o.n || 1;
    const I = (g, m, k) => { const o = new THREE.InstancedMesh(finish(Array.isArray(g) ? g : [g]), m, Math.max(1, n[k])); o.count = n[k]; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; G.scene.add(o); return o; }; this.m = { tyre: I(tyreGeo(.36, .25), stone, 'tyre'), drum: I(drumGeo('#4f6b78', '#c9c2ae'), metal, 'drum'), boom: I(drumGeo('#b3231a', '#e8b62a'), stone, 'boom'), crate: I(crateGeo(), stone, 'crate') };
    const at = { tyre: 0, drum: 0, boom: 0, crate: 0 }; for (const o of list) { const K = KIND[o.kind], num = o.n || 1, y = over(o.x, o.z), q = { i: this.l.length, kind: o.kind, x: o.x, z: o.z, y, K, back: 0, up: true, life: 5, parts: [], G }; for (let i = 0; i < num; i++) q.parts.push({ i: at[o.kind]++, x: o.x + (i ? span(-.03, .03) : 0), y: y + i * K.h + (o.kind === 'tyre' ? K.h / 2 : 0), z: o.z + (i ? span(-.03, .03) : 0), a: R01() * 6.28 }); const tell = (vx, vz, v, by) => { if (G.net && q.up) G.net.toy(q, vx, vz, v, by); }; q.col = round(o.x, o.z, K.r, K.h * num, o.kind === 'crate' ? 'wood' : 'metal', { y, brk: 1, J: K.J * (.6 + .4 * num), soft: K.soft, toy: q, give: (car, vn) => { tell(car.v.x, car.v.z, vn, car.who); this.fly(q, car.v.x, car.v.z, vn, car.who); } }); q.shot = (d, by, p) => { if (q.kind === 'boom') { q.life -= d; if (q.life <= 0) { tell(0, 0, 0, by); this.bang(q, by); } } else if (q.kind === 'crate' && (q.life -= d) <= 0) { const u = span(-2, 2), v = span(-2, 2); tell(u, v, 3, by); this.fly(q, u, v, 3, by); } }; q.shake = (x, z, k, by) => { if (!q.up) return; if (q.kind === 'boom') { this.soon.push([.10 + R01() * .18, q, by]); return; } const dx = q.x - x, dz = q.z - z, l = Math.sqrt(dx * dx + dz * dz) || 1; this.fly(q, dx / l * 10 * k, dz / l * 10 * k, 8 * k, by); }; add(q.col); this.l.push(q); this.stand(q); }
    for (const k in this.m) this.m[k].instanceMatrix.needsUpdate = true;
  }
  stand(q, s = 1) { for (const p of q.parts) this.m[q.kind].setMatrixAt(p.i, M.compose(P.set(p.x, p.y, p.z), Q.setFromAxisAngle(W.set(0, 1, 0), p.a), S.setScalar(Math.max(.001, s)))); this.m[q.kind].instanceMatrix.needsUpdate = true; }
  near(x, z, R) { return this.l.filter(q => q.up && Math.abs(q.x - x) < R && Math.abs(q.z - z) < R && (q.x - x) ** 2 + (q.z - z) ** 2 < R * R); }
  fly(q, vx, vz, v, by) { // knocked over
    if (!q.up) return; if (q.kind === 'boom') { this.soon.push([.04, q, by]); return; } q.up = false; q.back = AGAIN + q.i * 5 % 12; remove(q.col); const near = this.G.near(q.x, q.z); if (near > .06) { if (q.kind === 'crate') noise.broke('wood', near * .8); else if (q.kind === 'tyre') noise.thump(near * .8); else sound.crash(Math.min(.45, v * .03) * near); }
    if (q.kind === 'crate') { this.G.debris.burst('wood', 16, q.x, q.y + .5, q.z, vx * .6, vz * .6, 6, .5, [.42, .29, .16]); this.stand(q, 0); return; }
    for (const p of q.parts) { const k = span(.7, 1.25); p.f = { x: p.x, y: p.y, z: p.z, vx: vx * k + span(-2, 2), vy: span(1.5, 4) + v * .14, vz: vz * k + span(-2, 2), q: new THREE.Quaternion().setFromAxisAngle(W.set(0, 1, 0), p.a), w: new THREE.Vector3(span(-7, 7), span(-5, 5), span(-7, 7)), t: 0 }; } this.air.add(q);
  }
  bang(q, by) { if (!q.up) return; q.up = false; q.back = AGAIN + 10; remove(q.col); this.stand(q, 0); this.G.blast(q.x, q.y + .5, q.z, { power: 30, R: 6, by: by && by.hurt ? by : null }); }
  reset() { this.soon.length = 0; this.air.clear(); for (const q of this.l) { q.life = 5; if (!q.up) { q.up = true; add(q.col); } for (const p of q.parts) p.f = null; this.stand(q); } }
  step(dt) {
    for (let i = this.soon.length - 1; i >= 0; i--) if ((this.soon[i][0] -= dt) <= 0) { const [, q, by] = this.soon.splice(i, 1)[0]; this.bang(q, by); }
    for (const q of this.air) { let still = true; const K = q.K, m = this.m[q.kind], half = q.kind === 'tyre' ? .13 : .30; for (const p of q.parts) { const f = p.f; if (!f || f.rest) continue; still = false; f.t += dt; f.vy -= 18 * dt; const nx = f.x + f.vx * dt, nz = f.z + f.vz * dt; if (Math.abs(nx) > 86 || Math.abs(nz) > 86 || f.y < 2.4 && !free(nx, nz, .1)) { f.vx *= -.4; f.vz *= -.4; } else { f.x = nx; f.z = nz; } f.y += f.vy * dt; const g = over(f.x, f.z) + half; if (f.y < g) { f.y = g; if (f.vy < -2) { f.vy *= -.38; f.w.multiplyScalar(.7); } else f.vy = 0; const s = Math.exp(-dt * (q.kind === 'drum' ? 1.3 : 2.2)); f.vx *= s; f.vz *= s; f.w.multiplyScalar(Math.exp(-dt * 3)); }
        const l = f.w.length(); if (l > .01) f.q.premultiply(Q.setFromAxisAngle(W.copy(f.w).divideScalar(l), l * dt)); const slow = f.vx * f.vx + f.vz * f.vz < 1.2 && f.y < g + .05; if (slow) { if (q.kind === 'tyre') f.q.slerp(FLAT, Math.min(1, dt * 6)); if ((f.low = (f.low || 0) + dt) > 1.2 || f.t > 9) f.rest = true; }
        P.set(f.x, f.y, f.z); if (q.kind !== 'tyre') { W.set(0, -.44, 0).applyQuaternion(f.q); P.add(W); } m.setMatrixAt(p.i, M.compose(P, f.q, S.setScalar(1))); m.instanceMatrix.needsUpdate = true; } if (still) this.air.delete(q); }
    this.backT = (this.backT || 0) + dt; if (this.backT > .5) { for (const q of this.l) { if (q.up || q.grow) continue; if ((q.back -= this.backT) <= 0 && bodies.every(b => Math.abs(b.p.x - q.x) + Math.abs(b.p.z - q.z) > 9)) { this.air.delete(q); for (const p of q.parts) p.f = null; q.grow = .001; q.life = 5; } } this.backT = 0; }
    for (const q of this.l) if (q.grow) { q.grow = Math.min(1, q.grow + dt * 2.5); this.stand(q, q.grow); if (q.grow >= 1) { q.grow = 0; q.up = true; add(q.col); } }
  }
}
