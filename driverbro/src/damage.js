import * as THREE from 'three';
import { height } from './terrain.js';
import { freshMech } from './vehicle.js';
// What a crash does to the car: dents where it was hit, parts that crack, hang or fall off, and mechanical faults.
export const fresh = () => ({ hits: [], z: {}, off: [], mech: freshMech() });
const cl = v => Math.min(1, Math.max(0, v)), r3 = v => Math.round(v * 1000) / 1000;
export const PARTS = { bumperF: 'Front bumper', bumperR: 'Rear bumper', hood: 'Hood', boot: 'Boot lid', doorL: 'Left door', doorR: 'Right door', mirrorL: 'Left mirror', mirrorR: 'Right mirror', winF: 'Windshield', winB: 'Rear window', winL: 'Left windows', winR: 'Right windows', lampL: 'Left headlight', lampR: 'Right headlight', tailL: 'Left tail light', tailR: 'Right tail light', fendFL: 'Front left fender', fendFR: 'Front right fender', fendRL: 'Rear left panel', fendRR: 'Rear right panel', roof: 'Roof' };
export const MECH = { engine: 'Engine', rad: 'Radiator', trans: 'Gearbox', brake: 'Brakes', steer: 'Steering', align: 'Wheel alignment', susp: 'Suspension', tyre: 'Tyres' };
const LIMIT = { bumperF: .85, bumperR: .85, mirrorL: .3, mirrorR: .3, hood: 1.5, boot: 1.5, doorL: 1.5, doorR: 1.5, winF: 1, winB: .8, winL: .6, winR: .6, winDL: .6, winDR: .6 }; // damage at which a part comes off
const DARK = { lampL: .35, lampR: .35, tailL: .35, tailR: .35 };

export function crash(D, h, model, armor) { // h from Vehicle.hitAt. Returns { loss, off, glass }
  const g = model.geo, e = h.e * h.soft, loss = Math.min(75, .10 * e * armor), s = Math.min(.5, .0215 * Math.sqrt(e * armor)), S = s / .42; if (loss < .25) return null;
  const p = h.p, d = h.d, front = p.x > g.x1 * .62, rear = p.x < g.x0 * .62, L = p.z < -.15, R = p.z > .15, top = p.y > model.top * .72, z = D.z, off = [], add = (n, v) => { if (model.parts[n] || n.startsWith('fend') || n === 'roof') z[n] = r3((z[n] || 0) + v); };
  const q = { p: [r3(p.x), r3(Math.max(p.y, .3)), r3(p.z)], d: [r3(d.x), r3(d.y * .6), r3(d.z)], s: r3(s) }; D.hits.push(q); if (D.hits.length > 40) D.hits.splice(D.hits.indexOf(D.hits.reduce((a, b) => b.s < a.s ? b : a)), 1); model.dent(q);
  const lengthwise = Math.abs(d.x) > .5, m = D.mech, sg = p.z >= 0 ? 1 : -1;
  if (top) { add('roof', S); for (const n of ['winF', 'winB', 'winL', 'winR', 'winDL', 'winDR']) add(n, S * .7); }
  else if (front && lengthwise) { add('bumperF', S * .8); add('hood', S * .62); add('winF', S * .32); if (!R) add('lampL', S * (L ? 1 : .6)); if (!L) add('lampR', S * (R ? 1 : .6)); add(L ? 'fendFL' : 'fendFR', S * (L || R ? .8 : .4)); m.rad = cl(m.rad + S * .34); m.engine = cl(m.engine + S * .17); m.align = Math.max(-1, Math.min(1, m.align + S * .22 * (L ? -1 : R ? 1 : (z.hood || 0) % .2 > .1 ? .6 : -.6))); m.steer = cl(m.steer + S * .12); }
  else if (rear && lengthwise) { add('bumperR', S * .8); add('boot', S * .7); add('winB', S * .4); if (!R) add('tailL', S); if (!L) add('tailR', S); add(L ? 'fendRL' : 'fendRR', S * .7); m.trans = cl(m.trans + S * .22); m.brake = cl(m.brake + S * .12); }
  else { const c = sg < 0 ? 'L' : 'R'; if (front) { add('fendF' + c, S); add('lamp' + c, S * .5); add('mirror' + c, S * .3); m.steer = cl(m.steer + S * .2); m.align = Math.max(-1, Math.min(1, m.align - sg * S * .3)); } else if (rear) { add('fendR' + c, S); add('tail' + c, S * .5); add('win' + c, S * .4); m.trans = cl(m.trans + S * .12); } else { add('door' + c, S); add('mirror' + c, S * .5); add('winD' + c, S * .7); add('win' + c, S * .4); add('winF', S * .15); m.brake = cl(m.brake + S * .08); } }
  // the nearest wheel takes some of it
  let bi = -1, bd = 1.0; g.wheels.forEach((w, i) => [-1, 1].forEach((k, j) => { const dd = Math.hypot(w[0] - p.x, k * w[2] - p.z); if (dd < bd) { bd = dd; bi = i * 2 + j; } })); if (bi >= 0 && !top) { m.susp[bi] = cl(m.susp[bi] + S * .34 * (1.2 - bd)); if (S > .55) m.tyre[bi] = cl(m.tyre[bi] + S * .5 * (1.2 - bd)); }
  let glass = false; for (const n in z) { if (D.off.includes(n)) continue; if (LIMIT[n] && z[n] >= LIMIT[n]) { D.off.push(n); off.push(n); if (n.startsWith('win')) glass = true; if (n === 'doorL') D.off.push('mirrorL', 'winDL'); if (n === 'doorR') D.off.push('mirrorR', 'winDR'); } else if (DARK[n] && z[n] >= DARK[n]) { D.off.push(n); glass = true; } }
  return { loss, off, glass, S, bare: q };
}
export function landing(D, v) { const k = (v - 13) * .02; if (k <= 0) return 0; for (let i = 0; i < 6; i++) D.mech.susp[i] = cl(D.mech.susp[i] + k * (.6 + Math.random() * .8)); return k * 30; }
// show what has cracked, hangs open or is missing
export function dress(model, D, clean) {
  for (const n in model.parts) { const p = model.parts[n], gone = !clean && D.off.includes(n); if (p.kind === 'lamp') { p.mesh.material = gone ? model.dead : p.mat; } else if (p.kind !== 'inner') p.mesh.visible = !gone && !(n === 'winB' && model.hatch && !clean && D.off.includes('boot')); }
  const h = n => clean || D.off.includes(n) ? 0 : D.z[n] || 0; model.bent = { hood: Math.max(0, h('hood') - .55) * .55, boot: Math.max(0, h('boot') - .5) * .6, doorL: Math.max(0, h('doorL') - .7) * .5, doorR: Math.max(0, h('doorR') - .7) * .5 };
}
const ease = t => t * t * (3 - 2 * t);
export function swing(model, dt, quick, done) { // hinges follow model.open (tapped open, slowly) and model.bent (bent open)
  const o = model.open, b = model.bent || {}, g = model.groups, w = model.sw, to = (n, ax, sg, full) => { if (!g[n]) return; const was = w[n] || 0, v = w[n] = o[n] > was ? Math.min(o[n], was + dt / 1.6) : Math.max(o[n], was - dt / (quick ? .35 : 1.4)); if (was > 0 && v === 0 && done) done(n); const t = sg * Math.max(ease(v) * full, b[n] || 0), r = g[n].rotation; r[ax] = was !== v ? t : r[ax] + (t - r[ax]) * Math.min(1, dt * 6); }; to('hood', 'z', 1, .95); to('boot', 'z', -1, model.hatch ? 1.25 : .9); to('doorL', 'y', -1, 1.05); to('doorR', 'y', 1, 1.05);
}
export const mechList = m => ({ engine: m.engine, rad: m.rad, trans: m.trans, brake: m.brake, steer: m.steer, align: Math.abs(m.align), susp: Math.max(...m.susp), tyre: Math.max(...m.tyre) });

/* ---- loose parts, glass and splinters ---- */
export class Debris {
  constructor(scene) {
    this.scene = scene; this.l = []; const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .06, -.05, 0, -.04, .06, 0, -.03], 3)); tri.computeVertexNormals();
    const mk = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); scene.add(o); return { o, l: [], n, i: 0 }; };
    this.glass = mk(tri, new THREE.MeshStandardMaterial({ color: '#bfe0e2', roughness: .1, metalness: .4, side: THREE.DoubleSide, emissive: '#3b5558', emissiveIntensity: .5 }), 160); this.wood = mk(new THREE.BoxGeometry(1, .05, .16), new THREE.MeshLambertMaterial(), 150); this.wood.o.castShadow = true; this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.P = new THREE.Vector3(); this.S = new THREE.Vector3(); this.E = new THREE.Euler();
  }
  shard(k, x, y, z, vx, vy, vz, s, c) { const b = this[k], o = { x, y, z, vx, vy, vz, s, c, t: 0, e: [Math.random() * 6, Math.random() * 6, Math.random() * 6], w: [0, 0, 0].map(() => (Math.random() - .5) * 22) }; b.l[b.i] = o; b.i = (b.i + 1) % b.n; }
  burst(k, n, x, y, z, vx, vz, sp, s, c) { for (let i = 0; i < n; i++) { const j = () => Math.random() - .5; this.shard(k, x + j() * .9, y + j() * .5, z + j() * .9, vx + j() * sp, 1.5 + Math.random() * sp * .5, vz + j() * sp, s * (.5 + Math.random()), c); } }
  part(model, p, car, kick) { // the panel itself flies off
    const c = p.c, m = new THREE.Mesh(p.mesh.geometry.clone(), p.mat.clone()); m.material.onBeforeCompile = p.mat.onBeforeCompile; m.material.customProgramCacheKey = p.mat.customProgramCacheKey; m.geometry.translate(p.pv[0] - c.x, p.pv[1] - c.y, p.pv[2] - c.z); m.castShadow = true; m.frustumCulled = false; const w = c.clone().applyQuaternion(car.q), o = car.ref(new THREE.Vector3()).add(w); m.quaternion.copy(car.q); this.scene.add(m); w.y = 0; w.normalize(); const j = () => Math.random() - .5;
    this.l.push({ m, x: o.x, y: o.y, z: o.z, vx: car.vx * .75 + w.x * kick + j() * 3, vy: 3 + Math.random() * 3 + kick * .3, vz: car.vz * .75 + w.z * kick + j() * 3, w: new THREE.Vector3(j(), j(), j()).multiplyScalar(11), t: 0 }); if (this.l.length > 12) this.drop(this.l.shift());
  }
  drop(o) { this.scene.remove(o.m); o.m.geometry.dispose(); o.m.material.dispose(); }
  update(dt, ox, oz) {
    for (let i = this.l.length - 1; i >= 0; i--) { const o = this.l[i]; o.t += dt; if (o.t > 40) { this.drop(o); this.l.splice(i, 1); continue; } o.vy -= 18 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; const g = height(o.x, o.z) + .12; if (o.y < g) { o.y = g; o.vy = o.vy < -2 ? o.vy * -.32 : 0; const f = Math.exp(-dt * 7); o.vx *= f; o.vz *= f; o.w.multiplyScalar(Math.exp(-dt * 9)); } const a = o.w.length() * dt; if (a > 1e-4) o.m.quaternion.premultiply(this.Q.setFromAxisAngle(this.P.copy(o.w).normalize(), a)); o.m.position.set(o.x - ox, o.y, o.z - oz); }
    for (const k of ['glass', 'wood']) { const b = this[k]; let n = 0; for (const o of b.l) { if (!o || o.t > 14) continue; o.t += dt; o.vy -= 18 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; const g = height(o.x, o.z) + .04; if (o.y < g) { o.y = g; o.vy = o.vy < -2 ? o.vy * -.3 : 0; const f = Math.exp(-dt * 8); o.vx *= f; o.vz *= f; o.w = o.w.map(v => v * f); if (k === 'wood') { o.e[0] *= f; o.e[2] *= f; } } o.e = o.e.map((v, i) => v + o.w[i] * dt); const s = o.s * (o.t > 13 ? 14 - o.t : 1) + .001; this.P.set(o.x - ox, o.y, o.z - oz); this.Q.setFromEuler(this.E.set(...o.e)); k === 'wood' ? this.S.set(s, 1, 1) : this.S.setScalar(s); b.o.setMatrixAt(n, this.M.compose(this.P, this.Q, this.S)); const c = o.c || [1, 1, 1]; b.o.instanceColor.setXYZ(n, c[0], c[1], c[2]); n++; } b.o.count = n; b.o.visible = n > 0; b.o.instanceMatrix.needsUpdate = b.o.instanceColor.needsUpdate = true; }
  }
}
