// The Tesla coil outside the gas station. It does one thing at a time: fill the anhilator of a car beside it, or strike the giants around it. Then it rests for a minute.
// It stands on a concrete block on the flat roof of the shop, the side building of the station. The clock on it shows the time of day, or in orange the seconds until it is ready again. In a storm it is the lightning rod: no bolt hits anything else near it.
// With friends there is one coil for everybody: the phone that leads decides (`lead`), the others show what it says (`heard`).
import * as THREE from 'three';
import { geo } from 'engine';
import { seeThrough } from './town.js';
const { box, cyl, merge } = geo, R01 = Math.random;
export const READY = 0, CHARGING = 1, STRIKING = 2, RESTING = 3, REST = 60, FILL = 3, STRIKE = 1.4; // seconds
export const PLACE = [-12.6, 2.2], PARK = [-18.6, -1], ROOF = 3.55, NEAR = 14, ZAP = 34, HURT = 1500, FOOT = .45, RIBS = 5, TOP = FOOT + .96 + RIBS * .92, ROD = 70; // from the middle of the station: the coil and the ring on the ground; how high the roof of the shop is, how close a car has to be, how far it strikes, what a giant loses, how high the block is, how high the ring hangs, how far around it the lightning is caught
const COLOR = ['#e9f3ea', '#8fd4ff', '#ffffff', '#ff9d2e'], GLOW = ['#7dea8c', '#8fd4ff', '#ffffff', '#ffb04a'], MOST = 520, FLIP = .28;

export class Coil { // on: { full(by), strike(by), lost(by), begin(by) }: what happens at the moment the state changes
  constructor(scene, home) {
    this.x = home.x + PLACE[0]; this.z = home.z + PLACE[1]; this.y = 0; this.px = home.x + PARK[0]; this.pz = home.z + PARK[1]; this.state = READY; this.left = 0; this.by = 0; this.on = { full() {}, strike() {}, lost() {}, begin() {} }; this.t = 0; this.next = 0; this.marks = [];
    const F = FOOT, up = (...l) => l.map(g => g.translate(0, F, 0)), l = up(cyl(1.0, 1.15, .5, '#3a3f42', 0, .2, 0, 0, 0, 0, 16), cyl(.86, .62, .7, '#17191b', 0, .8, 0, 0, 0, 0, 18), box(.34, .42, .34, '#a5281d', .95, .2, .95), box(.34, .42, .34, '#a5281d', -.95, .2, .95), box(.5, .5, .4, '#23282b', -.95, .22, -.95, .7));
    l.push(box(2.6, F, 2.6, '#a8a69e', 0, F / 2, 0), box(2.36, .1, 2.36, '#bab8b0', 0, F + .02, 0), box(2.68, .12, 2.68, '#8f8d85', 0, .06, 0)); for (const a of [-1, 1]) for (const b of [-1, 1]) l.push(cyl(.09, .09, .12, '#4a4f52', a * 1.05, F + .1, b * 1.05, 0, 0, 0, 6)); for (const s of [-1, 1]) for (const v of [.25]) l.push(box(2.63, .035, .04, '#7d7b74', 0, v, s * 1.29), box(.04, .035, 2.63, '#7d7b74', s * 1.29, v, 0)); /* the concrete block, with the marks of its formwork */
    for (let i = 0; i < RIBS; i++) { const y = F + 1.35 + i * .92; l.push(cyl(.50, .56, .88, i % 2 ? '#2a2620' : '#332d24', 0, y, 0, 0, 0, 0, 18), cyl(.60, .60, .07, '#8d7440', 0, y - .44, 0, 0, 0, 0, 18)); for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; l.push(box(.05, .86, .05, '#15130f', Math.cos(a) * .55, y, Math.sin(a) * .55)); } } // the ribbed column
    const ring = (r, t, c, y, sy = .78) => geo.paint(new THREE.TorusGeometry(r, t, 12, 28).rotateX(Math.PI / 2).scale(1, sy, 1), c).translate(0, y, 0); l.push(ring(1.45, .56, '#6b5c44', TOP), cyl(.5, .5, .1, '#4a4032', 0, TOP - .3, 0, 0, 0, 0, 16)); for (const d of [-.12, 0, .12]) l.push(ring(1.995, .025, '#e6dcc0', TOP + d, 1)); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .4; l.push(geo.rod([0, TOP - .25, 0], [Math.cos(a) * 1.4, TOP - .1, Math.sin(a) * 1.4], .05, '#2a2620', 5)); }
    const g = this.g = new THREE.Group(), m = new THREE.Mesh(merge(l), seeThrough(new THREE.MeshLambertMaterial({ vertexColors: true }))); m.castShadow = m.receiveShadow = true; g.add(m); g.position.set(this.x, 0, this.z); scene.add(g);
    /* the clock: a metal box around the column, with number plates that fall over, the same on all four sides */
    const c = this.canvas = document.createElement('canvas'); c.width = 320; c.height = 144; this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace; const W = 2.9, L = .29, H = .58, D = W / 2 + L + .05, y = F + 3.5, b0 = [new THREE.CylinderGeometry((D - L * 1.15) * Math.SQRT2, (D + L * 1.15) * Math.SQRT2, H * 2.3, 4).rotateY(Math.PI / 4).translate(0, y, 0)].map(q => geo.paint(q, '#4a5256')); b0.push(box((D - L) * 2 + .1, .12, (D - L) * 2 + .1, '#7b8388', 0, y + H * 1.15 + .03, 0), box((D + L) * 2 + .24, .12, (D + L) * 2 + .24, '#7b8388', 0, y - H * 1.15 - .03, 0)); /* the sides lean back: the camera looks down on them */ const box4 = new THREE.Mesh(merge(b0), m.material); box4.castShadow = true; g.add(box4);
    const pos = [], uv = [], ix = []; for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, C = Math.cos(a), S = Math.sin(a), n = k * 4; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const d = D - v * L + .025; pos.push(S * d + C * u * W / 2, y + v * H, C * d - S * u * W / 2); uv.push((u + 1) / 2, (v + 1) / 2); } ix.push(n, n + 1, n + 2, n, n + 2, n + 3); } const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); f.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); f.setIndex(ix); g.add(new THREE.Mesh(f, new THREE.MeshBasicMaterial({ map: this.tex, fog: false, toneMapped: false }))); this.told = ''; this.plates = null; this.flip = 0;
    /* the ring on the ground: here the car has to stand */
    this.spotMat = new THREE.MeshBasicMaterial({ color: '#7dea8c', transparent: true, opacity: .35, depthWrite: false, side: THREE.DoubleSide }); this.spot = new THREE.Mesh(new THREE.RingGeometry(3.1, 3.35, 56).rotateX(-Math.PI / 2), this.spotMat); scene.add(this.spot);
    /* lightning: flat strips that look at the camera, made anew twenty times a second */
    const b = this.bolts = new THREE.BufferGeometry(); this.p = new Float32Array(MOST * 18); b.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); this.mesh = new THREE.Mesh(b, new THREE.MeshBasicMaterial({ color: new THREE.Color(.75, 1.25, 3.0), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh); this.n = 0; this.sky = null;
    this.A = new THREE.Vector3(); this.B = new THREE.Vector3(); this.C = new THREE.Vector3(); this.D = new THREE.Vector3();
  }
  place(height) { this.y = height(this.x, this.z) + ROOF; this.g.position.y = this.y; this.spot.position.set(this.px, height(this.px, this.pz) + .16, this.pz); }
  reset() { this.state = READY; this.left = this.by = 0; this.sky = null; }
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
    const s = this.state, text = s === READY ? clock() : s === RESTING ? String(Math.ceil(this.left)).padStart(2, '0') : String(REST), key = (s === READY ? '0' : s) + text; if (key !== this.told) { const l = s === READY ? [...text] : [' ', ...text, ' ']; this.old = this.plates && this.plates.length === l.length ? this.plates : l; this.plates = l; this.told = key; this.flip = FLIP; this.drawn = 9; this.spotMat.color.set(GLOW[s]); }
    if (this.flip > 0 || this.drawn) { this.flip = Math.max(0, this.flip - dt); const v = Math.ceil(this.flip / FLIP * 5); if (v !== this.drawn) { this.drawn = v; this.write(v / 5, COLOR[s], s === READY); } }
    this.spotMat.opacity = near && s !== RESTING ? .55 : .22; if (this.sky && (this.sky.t -= dt) <= 0) this.sky = null;
    if ((this.next -= dt) > 0) return; this.next = s === CHARGING || s === STRIKING || this.sky ? .05 : .07; this.n = 0; if (on) { if (this.sky) { const { x, y, z, a } = this.sky; for (const w of [.34, .12]) this.bolt(cam, [x + Math.cos(a) * 16, y + 62, z + Math.sin(a) * 16], [x, y, z], w, 24, 6); for (let i = 0; i < 7; i++) { const b = R01() * 6.28, r = 1.5 + R01() * 3; this.bolt(cam, [x, y, z], [x + Math.cos(b) * r, y - R01() * (this.sky.rod ? 6 : .6) + .2, z + Math.sin(b) * r], .075, 9, 2); } }
      const from = (x, z) => { const dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz) || 1; return [this.x + dx / d * 2, this.y + TOP - .2, this.z + dz / d * 2]; };
      if (s === CHARGING || s === STRIKING) for (const m of this.marks) for (let i = 0; i < (s === STRIKING ? 3 : 2); i++) this.bolt(cam, from(m[0], m[2]), [m[0] + (R01() - .5) * m[3], m[1] + R01() * m[4], m[2] + (R01() - .5) * m[3]], .1, 16, 5);
      if (s === CHARGING || s === STRIKING || s === READY && R01() < .16) for (let i = 0; i < (s === READY ? 1 : 3); i++) { const a = R01() * 6.28, r = 2 + R01() * (s === READY ? 1.1 : 2.6), p = [this.x + Math.cos(a) * 1.9, this.y + TOP, this.z + Math.sin(a) * 1.9]; this.bolt(cam, p, [this.x + Math.cos(a + .3) * (r + 1), this.y + TOP - 1 + R01() * 2.2, this.z + Math.sin(a + .3) * (r + 1)], .034, 8, 2); } }
    this.mesh.visible = this.n > 0; this.bolts.setDrawRange(0, this.n * 6); if (this.n) { const q = this.bolts.attributes.position; q.clearUpdateRanges(); q.addUpdateRange(0, this.n * 18); q.needsUpdate = true; }
  }
  bolt(cam, a, b, w, n, more) { // from a to b with kinks, and thinner branches that end in the air
    const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), j = L / n * .75; let p = a; for (let i = 1; i <= n; i++) { const v = i / n, e = i < n ? 1 : 0, q = [0, 1, 2].map(c => a[c] + (b[c] - a[c]) * v + (R01() - .5) * j * 2 * e); this.strip(cam, p, q, w * (1.15 - .4 * v)); if (more && i > 1 && i < n - 1 && R01() < more / n) { const f = L * (.18 + R01() * .22), d = [0, 1, 2].map(c => (b[c] - a[c]) / L + (R01() - .5) * 1.5); this.bolt(cam, q, [0, 1, 2].map(c => q[c] + d[c] * f), w * .4, 6, w > .04 ? 1 : 0); } p = q; }
  }
  strip(cam, a, b, w) {
    if (this.n >= MOST) return; const { A, B, C, D, p } = this; A.set(...a); B.set(...b); C.subVectors(B, A); D.subVectors(cam.position, A).cross(C).normalize().multiplyScalar(w); const o = this.n++ * 18, v = (i, P, s) => { p[o + i] = P.x + D.x * s; p[o + i + 1] = P.y + D.y * s; p[o + i + 2] = P.z + D.z * s; }; v(0, A, 1); v(3, A, -1); v(6, B, 1); v(9, B, 1); v(12, A, -1); v(15, B, -1);
  }
  lightning(x, y, z, rod) { this.sky = { x, y, z, rod, a: R01() * 6.28, t: .5 }; this.next = 0; } // a bolt out of the clouds, for half a second
  crown() { const a = R01() * 6.28; return [this.x + Math.cos(a) * 1.9, this.y + TOP, this.z + Math.sin(a) * 1.9]; }
  write(v, color, time) { // v: how much of the falling plates is left, 1 to 0
    const c = this.canvas.getContext('2d'), l = this.plates, o = this.old, w = 66, h = 118, y = 13, X = i => time ? [10, 80, 174, 244][i > 2 ? i - 1 : i] : [0, 88, 166, 0][i]; c.fillStyle = '#0a0c0d'; c.fillRect(0, 0, 320, 144); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 112px "Saira Condensed",sans-serif';
    const half = (ch, x, low, k, dark) => { c.save(); c.translate(x, y + h / 2); c.scale(1, k); c.beginPath(); c.rect(0, low ? 1.5 : -h / 2, w, h / 2 - 1.5); c.clip(); c.fillStyle = dark ? '#1c2022' : low ? '#262b2e' : '#2f3538'; c.beginPath(); c.roundRect(0, -h / 2, w, h, 8); c.fill(); c.fillStyle = color; c.globalAlpha = dark ? .6 : 1; c.fillText(ch, w / 2, 6); c.restore(); };
    for (let i = 0; i < l.length; i++) { if (l[i] === ' ') continue; if (l[i] === ':') { c.fillStyle = color; c.fillRect(154, 48, 12, 12); c.fillRect(154, 84, 12, 12); continue; } const x = X(i), a = o[i] === ' ' ? l[i] : o[i], b = l[i], turn = v > 0 && a !== b; half(b, x, false, 1); half(turn ? a : b, x, true, 1); if (turn) { if (v > .5) half(a, x, false, (v - .5) * 2, true); else half(b, x, true, 1 - v * 2, true); } c.fillStyle = '#8b9296'; c.fillRect(x - 3, y + h / 2 - 6, 5, 12); c.fillRect(x + w - 2, y + h / 2 - 6, 5, 12); }
    this.tex.needsUpdate = true;
  }
}
const clock = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
