import * as THREE from 'three';
import { merge, box, paint, at } from './engine/geo.js';
import { lensUV } from './body.js';
import { DECK } from './hx.js';
import { CARSET } from './life.js';
import { height, inland, townK } from './terrain.js';
// The crane of the HX2: lifts a car or an SUV of the traffic onto the flat bed, carries it, and sets it down again. All places are counted from the truck.
const AXIS = .30, PV = [.55, 2.98], T0 = [-5.01, -.56], DIR = new THREE.Vector2(-3.65, -.26).normalize(), CYL = [.05, 2.40], ROD0 = [-1.10, 2.62]; // turret axis, hinge of the boom, its tip and its direction at rest (seen from the hinge), foot and head of the lifting cylinder
const L0 = Math.hypot(...T0), LMAX = 10.6, R0 = 5.01 - (PV[0] - AXIS); // R0: how far from the turret the hook hangs at rest
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), mix = (a, b, t) => a + (b - a) * t, ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
export const REACH = 9.4;

// the moving parts, built once with the truck: turret > boom > two sliding pieces, the cylinder, and the hook that always hangs straight down
export function rig(M, P) {
  const mat = M.mats[0], G = () => new THREE.Group(), mesh = (l, p, o = [0, 0, 0]) => { const g = merge(l); g.translate(-o[0], -o[1], -o[2]); g.setAttribute('aD', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1)); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; p.add(m); return m; };
  const turret = G(), boom = G(), cyl = G(), rod = G(), hook = G(), B = [PV[0], PV[1], 0], F = [CYL[0], CYL[1], 0]; turret.position.x = AXIS; boom.position.set(PV[0] - AXIS, PV[1], 0); cyl.position.set(CYL[0] - AXIS, CYL[1], 0); mesh(P.krT, turret, [AXIS, 0, 0]); mesh(P.krB, boom, B); const c = mesh(P.krC, boom, B), d = mesh(P.krD, boom, B); mesh(P.krL, cyl, F); mesh(P.krS, rod, F); cyl.add(rod); mesh(P.krH, hook, [-4.46, 2.02, 0]); turret.add(boom, cyl, hook); M.body.add(turret);
  if (P.krX) { const g = merge(P.krX.map(lensUV)); g.translate(-B[0], -B[1], 0); g.setAttribute('aD', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1)); const m = new THREE.Mesh(g, M.auxMat); m.frustumCulled = false; boom.add(m); } // lamps on the boom
  const cable = mesh([box(.024, 1, .024, '#6d7072', 0, .5, 0)], hook), straps = mesh([[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([x, z]) => { const a = new THREE.Vector3(x, -1, z), g = new THREE.BoxGeometry(.03, a.length(), .03); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), a.clone().normalize())); return paint(g.translate(x / 2, -.5, z / 2), '#d8921e'); }), hook); cable.position.y = .06; straps.position.y = -.24; straps.visible = false;
  const C = { turret, boom, cyl, rod, hook, c, d, cable, straps }; pose(C, 0, R0, 2.02); return C;
}
// yaw: 0 = over the bed, r: distance of the hook from the turret, y: height of the hook, top: how high the tip of the boom should be
export function pose(C, yaw, r, y, top = 0) {
  const wx = -(r + PV[0] - AXIS); let wy = top ? top - PV[1] : T0[1], L = Math.hypot(wx, wy); if (L < L0) { L = L0; wy = Math.sqrt(Math.max(0, L0 * L0 - wx * wx)) * (top ? 1 : -1); if (!top) wy = T0[1]; } L = Math.min(L, LMAX);
  const b = T0[0] * DIR.x + T0[1] * DIR.y, e = Math.max(0, -b + Math.sqrt(Math.max(0, b * b - L0 * L0 + L * L))), tx = T0[0] + DIR.x * e, ty = T0[1] + DIR.y * e, a = Math.atan2(-wy, -wx) - Math.atan2(-ty, -tx); // the boom reaches out by e and turns up by -a
  C.turret.rotation.y = yaw; C.boom.rotation.z = a; for (const [m, k] of [[C.c, .55], [C.d, 1]]) m.position.set(DIR.x * e * k, DIR.y * e * k, 0);
  const s = Math.sin(a), q = Math.cos(a), hx = ROD0[0] - PV[0], hy = ROD0[1] - PV[1], ex = PV[0] + hx * q - hy * s - CYL[0], ey = PV[1] + hx * s + hy * q - CYL[1], bx = ROD0[0] - CYL[0], by = ROD0[1] - CYL[1], l = Math.hypot(ex, ey), l0 = Math.hypot(bx, by); C.cyl.rotation.z = Math.atan2(-ey, -ex) - Math.atan2(-by, -bx); C.rod.position.set(bx / l0 * (l - l0), by / l0 * (l - l0), 0);
  const tipX = PV[0] - AXIS + tx * q - ty * s, tipY = PV[1] + tx * s + ty * q, h = Math.min(y, tipY - .1); C.hook.position.set(tipX, h, 0); C.cable.rotation.set(0, 0, 0); C.cable.scale.y = tipY - h; C.e = e; C.tip = tipY; C.at = [AXIS + tipX * Math.cos(yaw), h, -tipX * Math.sin(yaw)];
}
function hang(C, yaw, sx, sz) { const c = Math.cos(yaw), s = Math.sin(yaw), x = sx * c - sz * s, z = sx * s + sz * c, l = Math.max(.3, C.cable.scale.y); C.hook.position.x += x; C.hook.position.z = z; C.cable.rotation.set(-Math.atan(z / l), 0, Math.atan(x / l)); C.at[0] += sx; C.at[2] += sz; } // the cable leans from the tip of the boom to the hook
const P = new THREE.Vector3(), Q = new THREE.Quaternion(), I = new THREE.Matrix4(), E = new THREE.Euler();
export class Crane {
  constructor({ life, world, say }) { Object.assign(this, { life, world, say, c: null, st: 'rest', t: 0, wait: 0 }); } // st: rest, up (loading), on (carries a car), down (unloading)
  get busy() { return this.st === 'up' || this.st === 'down'; }
  local(M, c) { M.body.updateWorldMatrix(true, false); I.copy(M.body.matrixWorld).invert(); P.set(c.x - this.world.ox, c.y, c.z - this.world.oz).applyMatrix4(I); return { x: P.x, y: P.y, z: P.z }; }
  // the car the crane can take now: upright, standing or stopped, near enough. far: also one that still drives, which then stops for the truck
  find(M) { let best = null, d0 = REACH; for (const c of this.life.cars) { if (c.crane || c.em || Math.cos(c.roll) < .9 || c.hop > .05 || Math.hypot(c.vx, c.vz) > 1) continue; const p = this.local(M, c), d = Math.hypot(p.x - AXIS, p.z); if (d < REACH && c === this.want && Math.abs(p.y) < 1.6) return c; if (d < d0 && Math.abs(p.y) < 1.6) { d0 = d; best = c; } } return best; } // want: the car of a delivery goes first, also when another one stands nearer
  call(M) { let best = null, d0 = 1e9; for (const c of this.life.cars) { if (c.crane || c.em || c.hit || c.tr || c.v < 1) continue; for (let u = c.v * c.v / 12 + 3; u < 70; u += 1.5) { const s = c.sx + u * c.dir * .97, p = this.life.lane(c, s), q = this.local(M, { x: p.x, y: height(p.x, p.z), z: p.z }), d = Math.hypot(q.x - AXIS, q.z); if (d < 7.6 && u < d0) { d0 = u; best = [c, s]; } } } if (best) { const q = best[0]; delete q.turn; q.jk = townK(q.sx + q.dir * 60); q.pass = null; } /* it comes to him now, wherever it wanted to go */ if (best) best[0].wave = best[1]; return best && best[0]; }
  press(M, truck) {
    if (this.busy) return; if (Math.hypot(truck.vx, truck.vz) > .6) { this.say.toast('Stop the truck first'); return; }
    if (this.st === 'on') { const p = this.room(M); if (!p) { this.say.toast('No room to set it down here'); return; } this.to = p; this.go('down'); return; }
    const c = this.find(M); if (c) { this.take(M, c); return; } const w = this.call(M); if (w) { this.wait = 14; this.called = w; this.say.toast('That car stops for you'); this.say.click(); } else this.say.toast('Park next to a car, then press the crane');
  }
  take(M, c) { const p = this.local(M, c), F = P.set(Math.cos(c.a), 0, Math.sin(c.a)).transformDirection(I); this.wait = 0; this.called = null; delete c.wave; c.crane = 1; c.v = c.vx = c.vz = c.w = 0; c.brake = false; this.c = c; this.to = { ...p, a: Math.atan2(F.z, F.x) }; this.go('up'); }
  go(st) { this.st = st; this.t = 0; this.beat = 0; this.say.click(); }
  room(M) { // a free, fairly level place beside or behind the truck
    M.body.updateWorldMatrix(true, false); for (const [x, z] of [[-2.8, 5.0], [-2.8, -5.0], [-8.6, 0], [-1, 5.6], [-1, -5.6]]) { P.set(x, 0, z).applyMatrix4(M.body.matrixWorld); const X = P.x + this.world.ox, Z = P.z + this.world.oz, h = height(X, Z); if (inland(X, Z) < 3 || Math.abs(h - P.y) > 1.3 || [-1.7, 0, 1.7].some(u => { const v = P.set(x + u, 0, z).applyMatrix4(M.body.matrixWorld); return this.life.solid(v.x + this.world.ox, v.z + this.world.oz, 1.0); }) || this.life.cars.some(c => c !== this.c && Math.hypot(c.x - X, c.z - Z) < 5)) continue; return { x, y: h - (P.set(x, 0, z).applyMatrix4(M.body.matrixWorld).y), z, a: this.bedA || 0 }; } return null; // set down the way it lies: nothing turns it round
  }
  drop() { const c = this.c; this.c = null; this.st = 'rest'; this.wait = 0; if (this.called) delete this.called.wave; this.called = null; if (c) { const i = this.life.cars.indexOf(c); if (i >= 0) { this.life.off(c); this.life.cars.splice(i, 1); } } return !!c; } // the bed is empty again
  // one step. Returns the weight the truck carries now
  tick(dt, M, truck) {
    const C = M.crane; let c = this.c; if (c && !this.life.cars.includes(c)) { this.c = null; this.st = 'rest'; }
    if (this.wait > 0) { this.wait -= dt; const w = this.called; if (Math.hypot(truck.vx, truck.vz) < .6 && w && w.v < .3 && this.find(M) === w) this.take(M, w); else if (this.wait <= 0) { if (w) delete w.wave; this.called = null; } }
    c = this.c; if (!c) { pose(C, 0, R0, 2.02); C.straps.visible = false; return 0; } if (this.busy) this.feel(M, c); const T = CARSET[c.k], H = T.H + .75, bed = { x: -.62 - T.L / 2, y: DECK, z: 0 }, G = this.to, rest = Math.max(4.1, DECK + T.H + .95 + 1.2);
    const th = Math.atan2(G.z, -(G.x - AXIS)), r = Math.hypot(G.x - AXIS, G.z), a1 = this.st === 'down' ? G.a : Math.abs(wrap(G.a)) < Math.PI / 2 ? 0 : Math.PI * Math.sign(G.a || 1), rb = AXIS - bed.x, high = Math.abs(th) > 1.75 ? 4.2 : 2.25, top = high + H + .9;
    if (this.st === 'on') { this.car(M, bed.x, bed.y, 0, this.bedA || 0); pose(C, 0, rb, DECK + H, rest); this.straps(C, T); return T.m; }
    // up: turn to the car, hook down, lift, swing over, set down. down: the same the other way round
    const N = [1.8, 1.0, 1.5, 2.2 + Math.abs(th) * 1.3, 1.6, .8], end = N.reduce((a, b) => a + b), was = this.t; this.t = Math.min(end, this.t + dt); const t = this.st === 'up' ? this.t : end - this.t, u = i => { let s = 0; for (let k = 0; k < i; k++) s += N[k]; return ease((t - s) / N[i]); }, [q0, q1, q2, q3, q4, q5] = [0, 1, 2, 3, 4, 5].map(u);
    const swing = q3, out = r + (Math.max(r, 6.2) - r) * Math.min(1, swing * 3), rr = mix(out, rb, ease((swing - .45) / .55)), yaw = th * (1 - ease(swing / .8)), x = AXIS - rr * Math.cos(yaw), z = rr * Math.sin(yaw), Y = mix(mix(G.y, high, q2), bed.y, q4);
    if (q2 <= 0) pose(C, th * q0, mix(R0, r, q0), mix(mix(2.02, top - .5, ease(q0 * 2)), G.y + H, q1), mix(3.2, top, ease(q0 * 2))); else { const [sx, sz] = this.sway(dt, x, z, Math.min(1, q2 * 1.5) * (1 - ease(q4 * 2.5))); this.car(M, x + sx, Y, z + sz, mix(G.a, a1, ease(swing / .9))); pose(C, yaw, rr, Y + H, mix(top, rest, q4)); hang(C, yaw, sx, sz); }
    C.straps.visible = q1 > .95; if (C.straps.visible) this.straps(C, T);
    if (q2 > 0 && c.crane === 1) { c.crane = 2; this.life.off(c); } if ((this.beat += dt) > .42) { this.beat = 0; this.say.work(); } const mark = N[0] + N[1] + N[2] + N[3] + N[4], w0 = this.st === 'up' ? was : end - was; if ((w0 - mark) * (t - mark) <= 0 && w0 !== t) this.say.thud();
    if (this.t >= end) { if (this.st === 'up') { this.st = 'on'; this.bedA = a1; this.say.toast('Car on board. Press the crane again to set it down'); } else this.release(M); this.say.done(); } return q2 > 0 ? T.m : 0;
  }
  // the truck rises on its legs while the crane already moves: the place on the ground is measured again until the car hangs
  feel(M, c) { const G = this.to; if (this.st === 'up') { if (c.crane === 1) { const p = this.local(M, c); G.x = p.x; G.y = p.y; G.z = p.z; } } else { M.body.updateWorldMatrix(true, false); const v = P.set(G.x, 0, G.z).applyMatrix4(M.body.matrixWorld), y = height(v.x + this.world.ox, v.z + this.world.oz) - v.y; G.y = y; } }
  // a load on a cable lags behind the hook and swings after it, calm on the ground and on the bed (free: 0 to 1)
  sway(dt, x, z, free) { const S = this.sw ||= { x: 0, z: 0, u: 0, w: 0, px: x, pz: z, vx: 0, vz: 0, n: 0 }; if (this.t < .05 || Math.hypot(x - S.px, z - S.pz) > 1) Object.assign(S, { x: 0, z: 0, u: 0, w: 0, px: x, pz: z, vx: 0, vz: 0 }); if (dt > 0) { const vx = (x - S.px) / dt, vz = (z - S.pz) / dt; S.u += (vx - S.vx) * -.55 + (-S.x * 3.2 - S.u * .9) * dt; S.w += (vz - S.vz) * -.55 + (-S.z * 3.2 - S.w * .9) * dt; S.x += S.u * dt; S.z += S.w * dt; const l = Math.hypot(S.x, S.z); if (l > .32) { S.x *= .32 / l; S.z *= .32 / l; } Object.assign(S, { px: x, pz: z, vx, vz }); } return [S.x * free, S.z * free]; }
  straps(C, T) { C.straps.visible = true; C.straps.scale.set(T.L * .30, .75 + T.H * .45, T.W * .5 + .03); C.straps.rotation.y = -C.turret.rotation.y - (this.ca || 0); }
  car(M, x, y, z, a) { const c = this.c; c.loc = { x, y, z, a }; this.ca = a; M.body.updateWorldMatrix(true, false); P.set(x, y, z).applyMatrix4(M.body.matrixWorld); c.x = P.x + this.world.ox; c.y = P.y; c.z = P.z + this.world.oz; c.sx = c.x; }
  // where the picture shows the car: always on the truck, also between two steps
  static show(c, M, p, q) { p.set(c.loc.x, c.loc.y, c.loc.z).applyMatrix4(M.body.matrixWorld); q.setFromRotationMatrix(M.body.matrixWorld).multiply(Q.setFromEuler(E.set(0, -c.loc.a, 0))); }
  release(M) { const c = this.c; this.c = null; this.st = 'rest'; const F = P.set(Math.cos(c.loc.a), 0, Math.sin(c.loc.a)).transformDirection(M.body.matrixWorld); c.a = Math.atan2(F.z, F.x); delete c.crane; delete c.loc; c.hit = .01; c.still = 0; c.vx = c.vz = c.w = c.v = 0; c.dir = Math.cos(c.a) < 0 ? -1 : 1; this.life.place(c); this.world.cols.push(c.col); }
}
