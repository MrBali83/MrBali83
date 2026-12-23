import * as THREE from 'three';
import { box, cyl, prism, rod, merge, GLASS } from './engine/geo.js';
import { height } from './terrain.js';
// The tow truck behind the R button. It backs up to the car, hooks it, puts it on its wheels, pulls it to open ground and drives off.
const LEN = 7.2, UP = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), ez = t => t * t * (3 - 2 * t), cl = t => Math.min(1, Math.max(0, t));
function build() { // origin at the tail, nose along +x
  const Y = '#f2b01e', D = '#2b2d31', S = '#8d939a', W = '#f3efe4', R = '#c8321f', l = [];
  l.push(box(6.9, .26, .9, D, 3.5, .72, 0), prism([[4.7, .8], [6.95, .8], [7.05, 1.5], [6.72, 1.72], [6.3, 2.75], [4.8, 2.82]], 2.2, Y, .08)); // frame and cab
  l.push(box(.05, .82, 1.86, GLASS, 6.6, 2.2, 0, 0, 0, .38)); for (const s of [-1, 1]) l.push(box(1.05, .62, .04, GLASS, 5.55, 2.25, s * 1.11), box(.03, 1.5, .03, '#8a6410', 4.98, 1.75, s * 1.115), box(.18, .06, .05, D, 5.15, 1.72, s * 1.13), box(.12, .34, .26, D, 6.35, 2.2, s * 1.3), box(.08, .26, .4, W, 7.06, 1.22, s * .78), box(.06, .1, .3, '#e8842a', 7.07, .98, s * .82), box(2.0, .12, .12, S, 4.0, .62, s * 1.08), box(.06, .16, .34, '#d8241a', .0, .86, s * .85));
  l.push(box(.12, .42, 1.1, D, 7.08, 1.24, 0), box(.2, .3, 2.24, D, 7.1, .72, 0)); for (let i = 0; i < 4; i++) l.push(box(.04, .04, 1.0, S, 7.15, 1.1 + i * .1, 0));
  l.push(box(4.5, .12, 2.2, S, 2.4, 1.02, 0), box(.7, .9, 2.1, Y, 4.2, 1.5, 0)); for (const s of [-1, 1]) { l.push(box(4.4, .34, .1, Y, 2.4, 1.2, s * 1.08)); for (let i = 0; i < 7; i++) l.push(box(.3, .1, .03, i % 2 ? W : R, .5 + i * .6, 1.12, s * 1.14)); }
  for (const s of [-.55, .55]) l.push(rod([3.5, 1.05, s], [.35, 3.0, s * .35], .1, Y), rod([2.4, 1.05, s], [1.9, 2.05, s * .7], .07, S)); // crane
  l.push(cyl(.2, .2, .5, S, .32, 3.02, 0, Math.PI / 2, 0, 0, 12), cyl(.26, .26, .9, D, 3.35, 1.35, 0, Math.PI / 2, 0, 0, 12), box(.9, .3, 2.0, D, -.02, .62, 0)); for (const s of [-.6, .6]) l.push(cyl(.14, .17, .34, '#ff7a1c', 1.0, 1.25, s, 0, 0, 0, 8));
  l.push(box(.34, .1, 1.5, D, 5.6, 2.9, 0));
  const g = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ vertexColors: true }), b = new THREE.Mesh(merge(l), mat); b.castShadow = b.receiveShadow = true; b.frustumCulled = false; g.add(b);
  const wg = merge([cyl(.52, .52, .36, '#1b1a19', 0, 0, 0, Math.PI / 2, 0, 0, 18), cyl(.28, .28, .38, W, 0, 0, 0, Math.PI / 2, 0, 0, 12), box(.44, .08, .4, S, 0, 0, 0), box(.08, .44, .4, S, 0, 0, 0)]), wheels = [];
  for (const [x, z, k] of [[1.1, .98, 1.5], [2.3, .98, 1.5], [5.85, 1.0, 1]]) for (const s of [-1, 1]) { const w = new THREE.Mesh(wg, mat); w.castShadow = true; w.scale.z = k; w.position.set(x, .52, s * z); g.add(w); wheels.push(w); }
  const lamp = [-1, 1].map(s => { const m = new THREE.Mesh(new THREE.BoxGeometry(.26, .2, .4), new THREE.MeshBasicMaterial({ color: '#7a4a08' })); m.position.set(5.6, 3.03, s * .5); g.add(m); return m; });
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96; const x = cv.getContext('2d'); x.fillStyle = '#f2b01e'; x.fillRect(0, 0, 512, 96); x.fillStyle = '#23201c'; x.font = '700 70px "Saira Condensed", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('MRBALI83 TOWING', 256, 52, 490); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(2.0, .375), new THREE.MeshLambertMaterial({ map: tx })); p.position.set(5.85, 1.3, s * 1.125); if (s < 0) p.rotation.y = Math.PI; g.add(p); }
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 1, 6), new THREE.MeshLambertMaterial({ color: '#3a3a3c' })); rope.castShadow = true; rope.frustumCulled = false; return { g, wheels, lamp, rope };
}
export class Tow {
  constructor(scene, on) { this.scene = scene; this.on = on; this.phase = ''; } // on: { say(phase), dust(x, y, z) }
  ready() { if (!this.m) { this.m = build(); this.m.g.visible = this.m.rope.visible = false; this.scene.add(this.m.g, this.m.rope); } } // built before it is needed, so nothing stutters
  get busy() { return !!this.phase; }
  get hold() { return this.phase && this.phase !== 'away'; } // the car hangs on the truck, so its own physics pause
  start(car, to, can = false) { // to = { x, z, ux, uz }: open ground and the direction the truck pulls. can: it only brings fuel, the car stays where it is
    this.can = can; if (can) to = { ...to, x: car.p.x, z: car.p.z };
    this.ready(); const m = this.m; m.g.visible = true; m.rope.visible = false; this.car = car; this.to = to; this.s0 = [car.p.x, car.p.y, car.p.z]; this.q0 = car.q.clone(); this.D = Math.hypot(to.x - car.p.x, to.z - car.p.z); this.turned = car.U.y < .6;
    const a = Math.atan2(to.uz, to.ux), same = Math.cos(a - car.a) >= 0; this.sg = same ? 1 : -1; this.q1 = can ? car.q.clone() : new THREE.Quaternion().setFromAxisAngle(UP, -(same ? a : a + Math.PI)); this.half = Math.max(car.x1, -car.x0); this.gap = this.half + 2.6; this.s = this.gap + 46; this.t = 0; this.v = 0; if (!can || car.v.length() < 3) car.stop(); this.go('come');
  }
  go(p) { this.phase = p; this.t = 0; this.on.say(p); }
  end() { if (!this.phase) return; if (this.hold) this.release(); this.phase = ''; if (this.m) this.m.g.visible = this.m.rope.visible = false; }
  release() { if (this.can) return; const c = this.car, { x, z } = this.to; c.p.set(x, height(x, z) + c.s.hc + .25, z); c.q.copy(this.q1); c.stop(); c.axes(); c.pin.t = 0; for (const w of c.wheels) w.comp = c.s.sag; }
  update(dt, ox, oz, time) {
    if (!this.phase) return; const { car, to, s0, m } = this, was = this.s; this.t += dt; const T = this.turned ? 1.8 : .8, P = Math.max(1.3, this.D / 5.5); let up = 0, k = 0, turn = 0;
    if (this.phase === 'come') { const q = cl(this.t / 2.7); this.s = this.gap + 46 * (1 - q) ** 2; if (q === 1) this.go(this.can ? 'fill' : 'hook'); }
    else if (this.phase === 'fill') { if (this.t > 2.4) this.go('away'); }
    else if (this.phase === 'hook') { if (this.t > .55) this.go('lift'); }
    else if (this.phase === 'lift') { turn = ez(cl(this.t / T)); up = turn; if (this.t >= T) this.go('pull'); }
    else if (this.phase === 'pull') { turn = up = 1; k = ez(cl(this.t / P)); this.s = this.gap + this.D * k; if (this.t >= P) this.go('drop'); }
    else if (this.phase === 'drop') { turn = k = 1; up = 1 - ez(cl(this.t / .5)); if (this.t >= .5) { this.release(); this.go('away'); } }
    else { this.s += Math.min(22, this.t * 11) * dt; if (this.t > 4) { this.end(); return; } }
    if (this.hold && !this.can) { // carry the car
      const x = s0[0] + (to.x - s0[0]) * k, z = s0[2] + (to.z - s0[2]) * k, rest = height(x, z) + car.s.hc + .1, arc = this.turned && this.phase === 'lift' ? Math.sin(turn * Math.PI) * 1.1 : 0; car.p.set(x, s0[1] + (Math.max(rest, s0[1] * (1 - k) + rest * k) - s0[1]) * turn + up * .45 + arc, z);
      if (this.phase === 'pull') car.p.y += Math.sin(this.t * 9) * .05; car.q.copy(this.q0).slerp(this.q1, turn); if (up) car.q.multiply(Q.setFromAxisAngle(A.set(0, 0, 1), this.sg * .16 * up)); car.v.set(0, 0, 0); car.om.set(0, 0, 0); car.axes(); for (const w of car.wheels) { w.comp += ((turn ? .02 : w.comp) - w.comp) * Math.min(1, dt * 6); if (this.phase === 'pull') w.spin += this.sg * (this.s - was) / w.r; }
    }
    // the truck itself follows the ground
    const px = s0[0] + to.ux * this.s, pz = s0[2] + to.uz * this.s, h = (f, r) => height(px + to.ux * f - to.uz * r, pz + to.uz * f + to.ux * r), hr = h(1.7, 0), hf = h(5.85, 0), hl = h(3.5, -1), hR = h(3.5, 1);
    A.set(to.ux * 4.15, hf - hr, to.uz * 4.15).normalize(); C.set(-to.uz * 2, hR - hl, to.ux * 2).normalize(); B.crossVectors(C, A).normalize(); C.crossVectors(A, B); m.g.quaternion.setFromRotationMatrix(M.makeBasis(A, B, C)); m.g.position.set(px - ox, hr - (hf - hr) / 4.15 * 1.7, pz - oz); m.g.updateMatrixWorld(true);
    const roll = (this.s - was) / .52; for (const w of m.wheels) w.rotation.z -= roll; if (Math.abs(this.s - was) > .05) for (const f of [1.1, 5.8]) this.on.dust(px + to.ux * f - to.uz * (Math.random() < .5 ? 1 : -1), h(f, 0) + .2, pz + to.uz * f + to.ux * (Math.random() < .5 ? 1 : -1));
    m.lamp.forEach((l, i) => l.material.color.setRGB(...((time * 2.6 + i * .5) % 1 < .5 ? [1.6, .85, .1] : [.35, .17, .02])));
    const tied = ['hook', 'lift', 'pull', 'fill'].includes(this.phase); m.rope.visible = tied; if (tied) { A.set(.32, 2.85, 0).applyMatrix4(m.g.matrixWorld); B.set(this.sg * this.half * .8, -.1, 0).applyQuaternion(car.q).add(C.set(car.p.x - ox, car.p.y, car.p.z - oz)); if (this.phase === 'hook' || this.phase === 'fill') B.lerpVectors(A, B.clone(), ez(cl(this.t / .5))); C.subVectors(B, A); const L = Math.max(.01, C.length()); m.rope.position.copy(A).addScaledVector(C, .5); m.rope.scale.set(1, L, 1); m.rope.quaternion.setFromUnitVectors(UP, C.divideScalar(L)); }
  }
}
export { LEN };
