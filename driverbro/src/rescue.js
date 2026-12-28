import * as THREE from 'three';
import { box, cyl, prism, taper, merge } from './engine/geo.js';
import { U, roadD, slope, inTown } from './terrain.js';
import { white, red } from './town.js';
// Ambulance, police and fire engine on the coast road. One at a time comes by with blue lights and a siren, or drives to a car that was wrecked.
// It passes the others where there is room, and they move over to the edge of the road for it.
const W = '#f4f5f3', DK = '#10181d', R = Math.random, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), EDGE = 3.45, LANE = 1.9, WAYS = [LANE, .9, 0, -1.1, -2.2];
const wheel = (x, z, r) => [cyl(r, r, .24, '#1d1c20', x, r, z, Math.PI / 2, 0, 0, 18), cyl(r * .6, r * .6, .26, '#c2c5c9', x, r, z, Math.PI / 2, 0, 0, 12)], wheels = (xs, z, r) => xs.flatMap(x => [...wheel(x, z, r), ...wheel(x, -z, r)]);
const ends = (x0, x1, y, z) => [-1, 1].flatMap(s => [white(box(.06, .16, .32, W, x1, y, s * z)), red(box(.06, .18, .26, W, x0, y + .08, s * z))]);
const bar = (x, y, w) => [box(.3, .06, w, '#1b1d20', x, y, 0), box(.24, .11, w * .96, '#2c63d8', x, y + .08, 0)];
function ambulance() { // a van with a high box, yellow and red bands
  const l = [prism([[1.05, .4], [2.7, .4], [2.72, .98], [2.15, 1.2], [1.6, 2.05], [1.05, 2.1]], 1.94, W, .08), box(3.8, 2.05, 2.08, W, -.85, 1.525, 0), box(.06, 1.8, 1.7, '#e4e6e4', -2.77, 1.5, 0), taper([1.64, 2.18, .84, 1.23], [1.5, 1.69, .8, 1.96], DK), box(5.4, .2, 1.96, '#2a2d30', 0, .42, 0), box(.56, .5, 1.98, DK, 1.36, 1.56, 0), box(.05, 1.7, .03, '#8b8f92', -2.81, 1.5, 0), ...bar(1.3, 2.18, 1.5), ...bar(-2.55, 2.59, 1.7), ...wheels([-1.65, 1.85], .9, .38), ...ends(-2.8, 2.74, .85, .74)];
  for (const s of [-1, 1]) { l.push(box(3.76, .26, .02, '#d9311f', -.85, 1.25, s * 1.046), box(3.76, .12, .02, '#f2c21c', -.85, 1.04, s * 1.046), box(1.3, .26, .02, '#d9311f', 1.7, .86, s * .978), box(1.1, .42, .02, DK, -1.1, 1.95, s * 1.046)); for (let i = 0; i < 5; i++) l.push(box(.3, .2, .02, i & 1 ? '#f2c21c' : '#d9311f', -2.812, .78 + i * .22, s * .7, 0, Math.PI / 2, 0)); }
  return merge(l);
}
function police() { // an estate car, silver with blue bands
  const S = '#dfe3e6', B = '#1d4fa8', l = [prism([[-2.3, .36], [2.3, .36], [2.34, .7], [2.1, .86], [1.05, .98], [-2.3, .98]], 1.78, S, .08), taper([-2.18, 1.15, .8, .96], [-1.85, .3, .64, 1.48], DK), box(2.15, .06, 1.3, S, -.78, 1.5, 0), box(4.4, .16, 1.76, '#22252a', 0, .38, 0), box(.04, .1, .46, '#eef0f0', -2.33, .6, 0), box(.04, .1, .46, '#eef0f0', 2.35, .48, 0), ...bar(-.35, 1.55, 1.15), ...wheels([-1.4, 1.42], .8, .34), ...ends(-2.32, 2.33, .72, .66)];
  for (const s of [-1, 1]) l.push(box(4.1, .2, .02, B, -.1, .76, s * .896), box(4.1, .05, .02, '#f2f04a', -.1, .62, s * .896), box(.14, .12, .18, S, .8, 1.02, s * .94)); l.push(box(1.000, .012, 1.5, B, 1.56, .945, 0, 0, 0, -.105)); return merge(l);
}
function fire() { // cab for the whole crew, shutters, a ladder on the roof
  const F = '#c4231a', l = [prism([[1.45, .6], [3.75, .6], [3.8, 1.25], [3.56, 2.65], [1.45, 2.7]], 2.42, F, .08), box(5.05, 2.15, 2.44, F, -1.2, 1.7, 0), box(.05, .95, 2.12, DK, 3.68, 2.06, 0, 0, 0, .165), box(7.4, .32, 2.3, '#25282b', 0, .62, 0), box(.16, .34, 2.44, '#e9ebea', 3.82, .72, 0), box(5.05, .06, 2.3, '#8f9497', -1.2, 2.8, 0), ...bar(2.5, 2.74, 1.8), ...bar(-3.45, 2.86, 1.5), ...wheels([-2.05, 2.55], 1.08, .5), ...ends(-3.76, 3.9, 1.05, .96)];
  for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) { l.push(box(1.38, 1.35, .02, '#aab0b3', -2.85 + i * 1.56, 1.95, s * 1.226)); for (let j = 1; j < 6; j++) l.push(box(1.38, .018, .03, '#7d8386', -2.85 + i * 1.56, 1.3 + j * .22, s * 1.228)); } l.push(box(.82, .8, .02, DK, 2.9, 2.12, s * 1.216), box(.72, .8, .02, DK, 1.96, 2.12, s * 1.216), box(7.2, .16, .02, '#f4f5f3', -.05, 1.08, s * 1.232), box(5.4, .08, .08, '#c9cdcf', -.9, 3.02, s * .3)); }
  for (let i = 0; i < 14; i++) l.push(box(.05, .05, .6, '#c9cdcf', -3.45 + i * .39, 3.02, 0)); return merge(l);
}
export const FIRST = 3; // their place in CARSET
export const RESCUE = [
  { L: 5.6, W: 2.08, H: 2.6, m: 2.8, g: ambulance, blue: [[1.3, 2.27, .7], [-2.55, 2.68, .8]], name: 'An ambulance' },
  { L: 4.7, W: 1.8, H: 1.6, m: 1.6, g: police, blue: [[-.35, 1.64, .55], [-.35, 1.64, .28]], name: 'The police' },
  { L: 7.8, W: 2.44, H: 2.9, m: 6.5, g: fire, blue: [[2.5, 2.83, .85], [-3.45, 2.95, .7]], name: 'The fire engine' },
];

export class Rescue {
  constructor(life, scene) {
    this.life = life; this.c = null; this.wait = 70 + R() * 60; this.off = false; const I = (g, m, n) => { const q = new THREE.InstancedMesh(g, m, n); q.frustumCulled = false; q.count = 0; q.visible = false; scene.add(q); return q; }, add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    this.lamp = I(new THREE.SphereGeometry(.17, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, 1.5, 6) }), 4);
    this.shine = I(new THREE.PlaneGeometry(15, 15).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ ...add, uniforms: { uNight: U.uNight }, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, vertexShader: 'varying vec2 vP; void main(){ vP=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'uniform float uNight; varying vec2 vP; void main(){ float f=max(0.,1.-length(vP)); gl_FragColor=vec4(vec3(.05,.2,1.)*f*f*(.14+.46*uNight),1.); }' }), 1); this.shine.renderOrder = -2;
    this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler(); this.P = new THREE.Vector3(); this.S = new THREE.Vector3(1, 1, 1); this.V = new THREE.Vector3();
  }
  // on the way with lights and siren: 1, standing at a wreck with lights only: 2, else 0
  get state() { const c = this.c; return !c || c.hit || c.crane ? 0 : c.work > 0 ? 2 : 1; }
  send(k, x, dir, goal) { const c = this.life.addCar(x, dir, k); c.tint = [1, 1, 1]; c.em = 1; c.o = LANE; c.v = 15; c.goal = goal; c.work = 0; this.c = c; return c; }
  tick(dt, me) {
    const L = this.life; if (this.c && !L.cars.includes(this.c)) { this.c = null; this.wait = 110 + R() * 130; } if (this.c || this.off) return;
    if (Math.abs(roadD(me.x, me.z)) > 60) return; const w = L.cars.find(c => c.hit && !c.crane && !c.seen && c.still > 4 && c.nd && Math.abs(roadD(c.x, c.z)) < 12); if (w && this.wait > 6) this.wait = 6; if ((this.wait -= dt) > 0) return;
    const ahead = Math.abs(me.vx) > 3 ? Math.sign(me.vx) : R() < .5 ? -1 : 1, s = R() < .65 ? -ahead : ahead, x = me.x + s * (118 + R() * 14), dir = -s; if (L.cars.some(c => Math.abs(c.sx - x) < 15 || Math.abs(c.x - x) < 15)) { this.wait = .5; return; }
    if (w && (w.x - x) * dir > 30) { w.seen = 1; this.send(FIRST + (w.roll ? 0 : 1), x, dir, w.x - dir * 10); } else this.send(FIRST + (R() * 3 | 0), x, dir);
  }
  // the others: over to the edge of the road when it is near. Returns how fast this one may still go
  yield(c, dt) {
    const e = this.c, u = e && this.state === 1 ? (c.sx - e.sx) * e.dir : -99, near = u > -9 && u < 75, to = near ? EDGE : 2; if (c.o === undefined) { if (!near) return 99; c.o = 2; } const was = c.o; if (c.v > .8) c.o += clamp(to - c.o, -1.7 * dt, 1.7 * dt); c.ov = dt > 0 ? (c.o - was) / dt : 0; if (!near && c.o === 2) { delete c.o; c.ov = 0; } return near ? u < 42 ? 2.5 : 6 : 99;
  }
  drive(c, dt) {
    const L = this.life, T = RESCUE[c.k - FIRST], hl = T.L / 2, hw = T.W / 2, l = Math.sqrt(1 + slope(c.sx) ** 2), B = []; if (c.work > 0) { c.work -= dt; c.v = 0; c.brake = true; c.ov = 0; if (c.work <= 0) c.goal = undefined; L.place(c); return; }
    const see = (x, z, r, len) => { const u = (x - c.sx) * c.dir * l; if (u > -len - hl - 1 && u < 70) B.push([u - len - hl, roadD(x, z) * c.dir, r]); }; for (const m of L.who) see(m.x + m.fx * m.mx, m.z + m.fz * m.mx, Math.abs(m.fx) > .7 ? m.r : m.hx, Math.abs(m.fx) > .7 ? m.hx : m.r); for (const o of L.cars) if (o !== c) see(o.x, o.z, o.hit ? 1.6 : 1, 2.5); let calm = 99; for (const h of L.herd) if (Math.abs(h.x - c.x) < 50) { see(h.x, h.z, .7, .6); const u = (h.x - c.sx) * c.dir; if (u > -4 && u < 34 && Math.abs(roadD(h.x, h.z) * c.dir - c.o) < 4.5) calm = Math.min(calm, Math.sqrt(25 + Math.max(0, u) * 9)); } // slowly past people
    const free = (o, on) => { let g = 99; for (const [u, v, r] of B) if (!(on && u < -.5) && Math.abs(v - o) < r + hw + .3) g = Math.min(g, u); return g; }; if ((c.look = (c.look || 0) - dt) <= 0) { c.look = .25; let best = -1e9; for (const o of WAYS) { const q = Math.min(free(o), 50) - Math.abs(o - LANE) * 2 - Math.abs(o - (c.to ?? LANE)) * 1.5; if (q > best) { best = q; c.to = o; } } }
    const was = c.o; if (c.v > .5) c.o += clamp(c.to - c.o, -2.4 * dt, 2.4 * dt); c.ov = dt > 0 ? (c.o - was) / dt : 0; let gap = free(c.o, true); /* who is beside it already does not hold it up */ if (c.goal !== undefined) { const d = (c.goal - c.sx) * c.dir; gap = Math.min(gap, Math.max(0, d) + 2.2); if (d < 1.5 && c.v < 1) { c.work = 24; return; } }
    const want = Math.min(inTown(c.x, c.z) ? 13 : 19, calm, Math.sqrt(Math.max(0, (gap - 2.2) * 11))); c.v += clamp(want - c.v, -10 * dt, 4.5 * dt); c.brake = want < c.v - .6 || c.v < .3; c.sx += c.v * c.dir * dt / l; L.place(c);
    const me = L.who[0], u = (me.x - c.sx) * c.dir; if (!c.told && u > 6 && u < 62 && Math.abs(roadD(me.x, me.z)) < 6 && L.say) { c.told = 1; L.say('rescue', c, me.vx * c.dir > 1 ? 1 : 0); }
  }
  draw(ox, oz, t) {
    let n = 0, m = 0; const c = this.life.cars.find(c => c.em); if (c && (this.state || c.hit) && !(c.hit && c.bend > .5)) { this.Q.setFromEuler(this.E.set(c.roll, -c.a, 0, 'YXZ')); this.P.set(c.x - ox, c.y + c.lift + c.hop, c.z - oz); const f = t * 2.1 % 1, on = f < .5 ? 1 : -1, lit = f % .5 % .2 < .12;
      if (lit) { for (const [x, y, z] of RESCUE[c.k - FIRST].blue) { this.V.set(x, y, z * on).applyQuaternion(this.Q).add(this.P); this.lamp.setMatrixAt(n++, this.M.compose(this.V, this.Q, this.S)); } this.shine.setMatrixAt(m++, this.M.compose(this.V.set(0, .08, on * 1.5).applyQuaternion(this.Q).add(this.P), this.Q, this.S)); } }
    this.lamp.count = n; this.lamp.visible = n > 0; this.shine.count = m; this.shine.visible = m > 0; if (n) this.lamp.instanceMatrix.needsUpdate = this.shine.instanceMatrix.needsUpdate = true;
  }
}
