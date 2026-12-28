// The Tesla coil outside the gas station. It does one thing at a time: fill the anhilator of a car beside it, or strike the giants around it. Then it rests for a minute.
// With friends there is one coil for everybody: the phone that leads decides (`lead`), the others show what it says (`heard`).
import * as THREE from 'three';
import { geo } from 'engine';
import { seeThrough } from './town.js';
const { box, cyl, merge } = geo, R01 = Math.random;
export const READY = 0, CHARGING = 1, STRIKING = 2, RESTING = 3, REST = 60, FILL = 3, STRIKE = 1.4; // seconds
export const PLACE = [10.9, -8.2], NEAR = 8, ZAP = 16, HURT = 1500, TOP = 7.6; // from the middle of the station; how close a car has to be, how far it strikes, what a giant loses, how high the ring hangs
const WORDS = ['AVAILABLE', 'CHARGING', 'ATTACKING', 'COOLDOWN'], COLOR = ['#7dea8c', '#8fd4ff', '#ffffff', '#ffb04a'], MOST = 420;

export class Coil { // on: { full(by), strike(by), lost(by), begin(by) }: what happens at the moment the state changes
  constructor(scene, home) {
    this.x = home.x + PLACE[0]; this.z = home.z + PLACE[1]; this.y = 0; this.state = READY; this.left = 0; this.by = 0; this.on = { full() {}, strike() {}, lost() {}, begin() {} }; this.t = 0; this.next = 0; this.marks = [];
    this.col = { x: this.x, z: this.z, r: 1.0, h: 7, kind: 'metal' };
    const l = [cyl(1.0, 1.15, .5, '#3a3f42', 0, .2, 0, 0, 0, 0, 16), cyl(.86, .62, .7, '#17191b', 0, .8, 0, 0, 0, 0, 18), box(.8, .7, .5, '#b9bcb8', -.75, .45, .75, .5), box(.34, .42, .34, '#a5281d', .75, .4, .85), box(.34, .42, .34, '#a5281d', 1.0, .4, .45), box(.55, .5, .45, '#23282b', .95, .4, -.6, -.4)];
    for (let i = 0; i < 7; i++) { const y = 1.35 + i * .92; l.push(cyl(.50, .56, .88, i % 2 ? '#2a2620' : '#332d24', 0, y, 0, 0, 0, 0, 18), cyl(.60, .60, .07, '#8d7440', 0, y - .44, 0, 0, 0, 0, 18)); for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; l.push(box(.05, .86, .05, '#15130f', Math.cos(a) * .55, y, Math.sin(a) * .55)); } } // the ribbed column
    const ring = (r, t, c, y, sy = .78) => geo.paint(new THREE.TorusGeometry(r, t, 12, 28).rotateX(Math.PI / 2).scale(1, sy, 1), c).translate(0, y, 0); l.push(ring(1.45, .56, '#6b5c44', TOP), cyl(.5, .5, .1, '#4a4032', 0, TOP - .3, 0, 0, 0, 0, 16)); for (const d of [-.12, 0, .12]) l.push(ring(1.995, .025, '#e6dcc0', TOP + d, 1)); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .4; l.push(geo.rod([0, TOP - .25, 0], [Math.cos(a) * 1.4, TOP - .1, Math.sin(a) * 1.4], .05, '#2a2620', 5)); }
    const g = this.g = new THREE.Group(), m = new THREE.Mesh(merge(l), seeThrough(new THREE.MeshLambertMaterial({ vertexColors: true }))); m.castShadow = m.receiveShadow = true; g.add(m); g.position.set(this.x, 0, this.z); scene.add(g);
    /* the sign: what it does now, and the seconds that are left */
    const c = this.canvas = document.createElement('canvas'); c.width = 256; c.height = 128; this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace; this.sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, transparent: true, fog: false, toneMapped: false })); this.sign.scale.set(2.5, 1.25, 1); g.add(this.sign); this.told = '';
    /* the ring on the ground: here the car has to stand */
    this.spotMat = new THREE.MeshBasicMaterial({ color: '#7dea8c', transparent: true, opacity: .35, depthWrite: false, side: THREE.DoubleSide }); this.spot = new THREE.Mesh(new THREE.RingGeometry(NEAR - 5.1, NEAR - 4.9, 48).rotateX(-Math.PI / 2), this.spotMat); this.spot.position.y = .16; g.add(this.spot);
    /* lightning: flat strips that look at the camera, made anew twenty times a second */
    const b = this.bolts = new THREE.BufferGeometry(); this.p = new Float32Array(MOST * 18); b.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); this.mesh = new THREE.Mesh(b, new THREE.MeshBasicMaterial({ color: new THREE.Color(.75, 1.25, 3.0), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh); this.n = 0;
    this.A = new THREE.Vector3(); this.B = new THREE.Vector3(); this.C = new THREE.Vector3(); this.D = new THREE.Vector3();
  }
  place(height) { this.y = height(this.x, this.z); this.g.position.y = this.y; }
  reset() { this.state = READY; this.left = this.by = 0; }
  get busy() { return this.state !== READY; }
  near(x, z) { return Math.hypot(x - this.x, z - this.z) < NEAR; }
  prey(dead) { return dead.filter(z => z.kind === 'giant' && z.life > 0 && Math.hypot(z.x - this.x, z.z - this.z) < ZAP); }
  begin(what, by) { if (this.busy) return false; this.turn(what, what === CHARGING ? FILL : STRIKE, by); return true; } // only the phone that leads calls this
  turn(state, left, by, quiet) {
    const was = this.state; this.state = state; this.left = left; this.by = by; if (quiet || was === state) return;
    if (state === CHARGING) this.on.begin(by); if (state === STRIKING) this.on.strike(by); if (state === RESTING && was === CHARGING) this.on.full(by); if (state === READY && was === CHARGING) this.on.lost(by);
  }
  heard(state, left, by, quiet) { if (state !== this.state) this.turn(state, left, by, quiet); else { if (Math.abs(left - this.left) > .7) this.left = left; this.by = by; } }
  update(dt, lead, stays) { // stays(by): the car that is being filled is still there
    this.t += dt; if (this.busy) { this.left = Math.max(0, this.left - dt); if (lead) { if (this.state === CHARGING && !stays(this.by)) this.turn(READY, 0, 0); else if (this.left <= 0) { if (this.state === RESTING) this.turn(READY, 0, 0); else this.turn(RESTING, REST, this.by); } } }
  }
  show(dt, cam, on, near) { // near: the player's car is close, so the ring on the ground lights up
    const s = this.state, k = s === RESTING ? String(Math.ceil(this.left)) : '', key = s + k; if (key !== this.told) { this.told = key; this.write(WORDS[s], k, COLOR[s]); this.spotMat.color.set(COLOR[s]); }
    this.spotMat.opacity = near && s !== RESTING ? .55 : .22; { const dx = cam.position.x - this.x, dz = cam.position.z - this.z, d = Math.hypot(dx, dz) || 1; this.sign.position.set(dx / d * .95, 4.4, dz / d * .95); }
    if ((this.next -= dt) > 0) return; this.next = s === CHARGING || s === STRIKING ? .05 : .07; this.n = 0; if (on) { const from = (x, z) => { const dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz) || 1; return [this.x + dx / d * 2, this.y + TOP - .2, this.z + dz / d * 2]; };
      if (s === CHARGING || s === STRIKING) for (const m of this.marks) for (let i = 0; i < (s === STRIKING ? 3 : 2); i++) this.bolt(cam, from(m[0], m[2]), [m[0] + (R01() - .5) * m[3], m[1] + R01() * m[4], m[2] + (R01() - .5) * m[3]], .055, 16, 5);
      if (s === CHARGING || s === STRIKING || s === READY && R01() < .16) for (let i = 0; i < (s === READY ? 1 : 3); i++) { const a = R01() * 6.28, r = 2 + R01() * (s === READY ? 1.1 : 2.6), p = [this.x + Math.cos(a) * 1.9, this.y + TOP, this.z + Math.sin(a) * 1.9]; this.bolt(cam, p, [this.x + Math.cos(a + .3) * (r + 1), this.y + TOP - 1 + R01() * 2.2, this.z + Math.sin(a + .3) * (r + 1)], .026, 8, 2); } }
    this.mesh.visible = this.n > 0; this.bolts.setDrawRange(0, this.n * 6); if (this.n) { const q = this.bolts.attributes.position; q.clearUpdateRanges(); q.addUpdateRange(0, this.n * 18); q.needsUpdate = true; }
  }
  bolt(cam, a, b, w, n, more) { // from a to b with kinks, and thinner branches that end in the air
    const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), j = L / n * .75; let p = a; for (let i = 1; i <= n; i++) { const v = i / n, e = i < n ? 1 : 0, q = [0, 1, 2].map(c => a[c] + (b[c] - a[c]) * v + (R01() - .5) * j * 2 * e); this.strip(cam, p, q, w * (1.15 - .4 * v)); if (more && i > 1 && i < n - 1 && R01() < more / n) { const f = L * (.18 + R01() * .22), d = [0, 1, 2].map(c => (b[c] - a[c]) / L + (R01() - .5) * 1.5); this.bolt(cam, q, [0, 1, 2].map(c => q[c] + d[c] * f), w * .4, 6, w > .04 ? 1 : 0); } p = q; }
  }
  strip(cam, a, b, w) {
    if (this.n >= MOST) return; const { A, B, C, D, p } = this; A.set(...a); B.set(...b); C.subVectors(B, A); D.subVectors(cam.position, A).cross(C).normalize().multiplyScalar(w); const o = this.n++ * 18, v = (i, P, s) => { p[o + i] = P.x + D.x * s; p[o + i + 1] = P.y + D.y * s; p[o + i + 2] = P.z + D.z * s; }; v(0, A, 1); v(3, A, -1); v(6, B, 1); v(9, B, 1); v(12, A, -1); v(15, B, -1);
  }
  write(word, n, color) {
    const c = this.canvas.getContext('2d'); c.clearRect(0, 0, 256, 128); c.fillStyle = 'rgba(8,12,14,.86)'; c.beginPath(); c.roundRect(4, 4, 248, 120, 14); c.fill(); c.lineWidth = 5; c.strokeStyle = color; c.stroke(); c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${n ? 30 : 38}px "Saira Condensed",sans-serif`; c.fillText(word, 128, n ? 32 : 66); if (n) { c.font = '700 74px "Saira Condensed",sans-serif'; c.fillText(n, 128, 86); } this.tex.needsUpdate = true;
  }
}
