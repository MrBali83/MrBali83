// The mini crane of the workshop: it lifts what is mounted from a pallet onto the car, and what is taken off back onto a pallet.
// It only shows. What is bought and saved changes in one single moment, G.commit(): before that nothing has happened, so it can be called off at any time.
import * as THREE from 'three';
import { geo } from 'engine';
import { dressGear } from './gear.js';
const { box, cyl, merge } = geo, PI = Math.PI, BEAM = 7.95, HIGH = 7.35, HALF = 5.7, DARK = '#23292c', HOT = '#d9a514', STEEL = '#8b9498', REST = [4.4, HIGH, -4.6], ease = u => u * u * (3 - 2 * u), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), part = (u, a, b) => ease(clamp((u - a) / (b - a), 0, 1));
export const TAKES = { on: 10, off: 10, swap: 12 }; // seconds
// [what is said, seconds, what happens]
const ON = [['Crane to the equipment', 1.3, 'go'], ['Lowering the hook', 1, 'down'], ['Hooked on', .5, 'hook'], ['Lifting', 1.3, 'lift'], ['Over to the car', 2, 'over'], ['Lowering onto the mounts', 1.9, 'fit'], ['Locking', .9, 'lock'], ['Installed', 1.1, 'free']];
const OFF = [['Crane to the car', 1.6, 'go2'], ['Lowering the hook', 1.1, 'down2'], ['Hooked on', .5, 'hook2'], ['Releasing the locks', .8, 'open'], ['Lifting it off', 1.5, 'lift2'], ['Over to the store', 2, 'over2'], ['Setting it down', 1.3, 'set'], ['Removed', 1.2, 'free2']];
const film = kind => { if (kind === 'on') return ON; if (kind === 'off') return OFF; const l = [...OFF.map(([n, s, k]) => [k === 'free2' ? 'Old one stored' : n, s * .55, k]), ...ON.map(([n, s, k]) => [n, s * .65, k])]; const all = l.reduce((a, q) => a + q[1], 0); return l.map(([n, s, k]) => [n, s * TAKES.swap / all, k]); };

// one item cut out of the equipment of this car, exactly where it sits on it. All in the car's own space
function carve(model, want, env, only, item) {
  const had = model.gear; model.gear = null; let G; try { G = dressGear(model, want, env, only); } finally { model.gear = had; } model.root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(model.root.matrixWorld).invert(), M = new THREE.Matrix4(), B = new THREE.Box3(), all = new THREE.Box3(), kids = [];
  for (const o of G.all) { M.multiplyMatrices(inv, o.matrixWorld); o.removeFromParent(); o.position.set(0, 0, 0); M.decompose(o.position, o.quaternion, o.scale); o.updateMatrixWorld(true); o.traverse(q => { if (q.isMesh) q.castShadow = true; }); B.setFromObject(o); if (B.isEmpty()) continue; all.union(B); kids.push({ o, c: B.getCenter(new THREE.Vector3()), at: o.position.clone() }); }
  if (!kids.length) return null; const g = model.geo, m = (g.x0 + g.x1) / 2, c = all.getCenter(new THREE.Vector3()), s = all.getSize(new THREE.Vector3()), pivot = new THREE.Vector3(c.x, all.max.y, c.z), plates = /^armour|^hull/.test(item), body = new THREE.Group();
  for (const k of kids) { // the way each piece comes from: plates close in from their side, so nothing goes through the bodywork
    const u = (k.c.x - m) / ((g.x1 - g.x0) / 2), v = k.c.z / g.hw; k.out = item === 'front' || item === 'ram' ? [.7, 0] : item === 'tank' ? model.cab ? [0, Math.sign(k.c.z) * .6] : [-.6, 0] : !plates ? [0, 0] : Math.abs(u) > .8 ? [Math.sign(u) * .45, 0] : Math.abs(v) > .45 ? [0, Math.sign(v) * .45] : [0, 0];
    k.in = plates ? [(c.x - k.c.x) * .55, (c.z - k.c.z) * .55] : [0, 0]; k.at.sub(pivot); k.o.position.copy(k.at); body.add(k.o); }
  return { body, kids, pivot, h: s.y, w: s.x, d: s.z, plates, sling: clamp(HIGH - s.y - 5, .35, .8), held: false };
}
const spread = (p, out, tight) => { for (const k of p.kids) k.o.position.set(k.at.x + k.out[0] * out + k.in[0] * tight, k.at.y, k.at.z + k.out[1] * out + k.in[1] * tight); };
const drop = p => { if (!p) return; p.body.removeFromParent(); p.body.traverse(q => q.geometry && q.geometry.dispose()); };

export class Hoist {
  constructor(hangar) { this.hangar = hangar; hangar.hoist = this; this.pos = new THREE.Vector3(...REST); this.on = false; this.shown = false; this.new = this.old = this.ghost = null; this.name = ''; this.u = 0; this.sway = [0, 0, 0, 0]; this.was = this.pos.clone(); this.sparks = Array.from({ length: 40 }, () => ({ t: 0 })); }
  build() { // part of the hall
    if (this.crane) return; const H = this.hangar, home = H.free, lit = H.lit, add = (l, to = home) => { const o = new THREE.Mesh(merge(l), lit); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; to.add(o); return o; };
    add([-1, 1].flatMap(s => [box(.16, .22, 17, HOT, s * HALF, BEAM - .1, 2), ...[-5.5, 0, 5.5, 10].map(z => box(.1, .55, .1, DARK, s * HALF, BEAM + .25, z))])); // the two rails under the roof
    const bridge = this.crane = add([box(HALF * 2, .30, .16, HOT, 0, 0, -.22), box(HALF * 2, .30, .16, HOT, 0, 0, .22), ...[-1, 1].map(s => box(.4, .3, .9, DARK, s * HALF, .02, 0)), ...Array.from({ length: 8 }, (_, i) => box(.5, .31, .17, '#1d2123', -4.9 + i * 1.4, 0, .225))]); bridge.position.y = BEAM - .18;
    this.trolley = add([box(.8, .22, .7, DARK, 0, -.18, 0), box(.5, .3, .5, '#4d5a34', 0, .22, 0), cyl(.13, .13, .56, STEEL, 0, -.2, 0, PI / 2, 0, 0, 14)], bridge);
    const rope = (r, c) => { const o = new THREE.Mesh(geo.paint(new THREE.CylinderGeometry(r, r, 1, 6), c), lit); o.frustumCulled = false; home.add(o); return o; }; this.cables = [rope(.018, '#c3c9cb'), rope(.018, '#c3c9cb')]; this.slings = [0, 1, 2, 3].map(() => rope(.02, '#e08a2c'));
    const hook = new THREE.TorusGeometry(.13, .035, 8, 16, 4.6).rotateZ(-2.4).translate(0, -.42, 0); this.hook = add([box(.26, .30, .2, HOT, 0, 0, 0), cyl(.1, .1, .22, DARK, 0, .05, 0, PI / 2, 0, 0, 12), cyl(.03, .03, .16, DARK, 0, -.22, 0), geo.paint(hook, '#b9c2c4')]);
    this.pallets = [0, 1].map(() => add([...[-.7, -.35, 0, .35, .7].map(z => box(2.1, .04, .24, '#8a6a44', 0, .14, z)), ...[-.9, 0, .9].map(x => box(.12, .12, 1.6, '#6b5033', x, .06, 0))])); // the store
    this.bolts = [0, 1, 2, 3].map(() => { const o = new THREE.Mesh(merge([cyl(.075, .075, .05, '#fff', 0, 0, 0, 0, 0, 0, 6), cyl(.03, .03, .16, '#fff', 0, -.06, 0, 0, 0, 0, 8), box(.24, .03, .05, '#fff', 0, .035, 0)]), new THREE.MeshBasicMaterial({ color: '#ff8a2a' })); o.frustumCulled = false; home.add(o); return o; });
    this.fire = new THREE.InstancedMesh(new THREE.BoxGeometry(.05, .018, .018), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.8, .9) }), this.sparks.length); this.fire.frustumCulled = false; home.add(this.fire); this.glass = new THREE.MeshBasicMaterial({ color: '#7dea8c', transparent: true, opacity: .3, depthWrite: false }); this.M = new THREE.Matrix4(); this.V = new THREE.Vector3(); this.W = new THREE.Vector3(); this.pose();
  }
  // what is shown before anybody agrees: the thing itself on the pallet, and where it goes on the car as a light. kind: on, off, swap
  offer(model, env, { kind, item, only, want, had }) {
    this.build(); this.clear(); const g = model.geo; this.kind = kind; this.item = item; this.model = model; this.top = model.top; const base = this.base = this.hangar.base || new THREE.Vector3(-(g.x0 + g.x1) / 2, .01, 0), B = new THREE.Box3(), root = new THREE.Matrix4().copy(model.root.matrixWorld).invert(); if (model.gear) for (const o of model.gear.all) { B.setFromObject(o).applyMatrix4(root); if (!B.isEmpty() && B.max.y < 8) this.top = Math.max(this.top, B.max.y); }
    if (kind !== 'off') this.new = carve(model, want, env, only, item); if (kind !== 'on') this.old = carve(model, had, env, only, item); const p = this.new || this.old; if (!p) return false; if (kind === 'swap' && !this.old) this.kind = 'on';
    const z = g.hw + 2.3; const two = this.new && this.old; this.spots = [new THREE.Vector3(two ? 1.3 : .8, 0, z), new THREE.Vector3(two ? -1.3 : .8, 0, z)]; for (const [q, i] of [[this.new, 0], [this.old, 1]]) if (q) { q.spot = this.spots[i]; q.mount = q.pivot.clone().add(base); this.hangar.free.add(q.body); }
    this.ghost = new THREE.Group(); for (const k of p.kids) { const o = k.o.clone(true); o.position.copy(k.at); o.traverse(q => { if (q.isMesh) { q.material = this.glass; q.castShadow = q.receiveShadow = false; q.renderOrder = 5; } }); this.ghost.add(o); } this.ghost.position.copy(p.mount); this.ghost.scale.setScalar(1.004); this.hangar.free.add(this.ghost); this.glass.color.set(kind === 'off' ? '#ffb648' : '#7dea8c');
    this.shown = true; this.on = false; this.t = 0; if (this.new) this.lay(this.new); if (this.old) this.old.body.visible = false; this.pose(); return true;
  }
  lay(p, yaw = .5) { spread(p, 0, 1); p.body.position.set(p.spot.x, .16 + p.h, p.spot.z); p.body.rotation.set(0, yaw, 0); p.yaw = yaw; }
  start(G) { if (!this.shown || this.on) return false; this.G = G; this.on = true; this.done = false; this.t = 0; this.i = -1; this.list = film(this.kind); this.len = this.list.reduce((a, q) => a + q[1], 0); this.from = this.pos.clone(); this.ghost.visible = false; return true; }
  get left() { return this.on ? Math.max(0, this.len - this.t) : 0; }
  get rate() { return this.on ? clamp(this.t / this.len, 0, 1) : 0; }
  get late() { return this.done; } // too late to call it off
  commit() { if (this.done) return; this.done = true; this.G.commit(); }
  cancel() { if (!this.on || this.done) return false; this.on = false; const G = this.G; this.clear(); G.undo(); return true; }
  skip() { if (!this.on) return; if (!this.done) this.commit(); this.finish(); }
  finish() { if (!this.on) return; this.on = false; const G = this.G; this.clear(); G.end(); }
  clear() { drop(this.new); drop(this.old); if (this.ghost) this.ghost.removeFromParent(); this.new = this.old = this.ghost = null; this.shown = this.on = false; this.name = ''; for (const s of this.sparks) s.t = 0; if (this.crane) this.pose(); }
  // the next step of the film begins
  enter(k) {
    this.from = this.pos.clone(); const n = this.new, o = this.old, high = p => Math.min(HIGH, this.base.y + this.top + .35 + p.h + p.sling), N = this.hangar.noise, len = this.list[this.i][1], { V } = this;
    const go = (p, spot, y) => V.set(spot ? p.spot.x : p.mount.x, y, spot ? p.spot.z : p.mount.z).clone(), low = p => .16 + p.h + p.sling, on = p => p.mount.y + p.sling;
    this.to = { go: () => go(n, 1, Math.min(HIGH, low(n) + 1.6)), down: () => go(n, 1, low(n)), hook: () => go(n, 1, low(n)), lift: () => go(n, 1, high(n)), over: () => go(n, 0, high(n)), fit: () => go(n, 0, on(n)), lock: () => go(n, 0, on(n)), free: () => go(n, 0, HIGH), go2: () => go(o, 0, Math.min(HIGH, on(o) + 1.2)), down2: () => go(o, 0, on(o)), hook2: () => go(o, 0, on(o)), open: () => go(o, 0, on(o)), lift2: () => go(o, 0, high(o)), over2: () => go(o, 1, high(o)), set: () => go(o, 1, low(o)), free2: () => go(o, 1, Math.min(HIGH, low(o) + 2)) }[k]();
    if (k === 'hook') n.held = true; if (k === 'free') { n.held = false; n.body.visible = false; } /* from here on it is the car's own */ if (k === 'lift2') { this.G.bare(); o.held = true; o.body.visible = true; if (this.kind === 'off') this.commit(); } if (k === 'free2') o.held = false;
    if (/hook|lock|open/.test(k)) this.ratchet(k); else if (k === 'free' || k === 'free2') this.clank(.9); else this.motor(len);
  }
  motor(len) { const N = this.hangar.noise, g = N.bus(); if (!g) return; const C = g.context, o = C.createOscillator(), n = C.currentTime; o.type = 'sawtooth'; o.frequency.setValueAtTime(58, n); o.frequency.linearRampToValueAtTime(96, n + .3); o.frequency.setValueAtTime(96, n + Math.max(.31, len - .3)); o.frequency.linearRampToValueAtTime(52, n + len); N.voice(o, [[.12, .05], [Math.max(.2, len - .15), .05], [len, 0]], len, N.band('lowpass', 420, .8)); N.voice(N.hiss(), [[.15, .008], [Math.max(.2, len - .15), .008], [len, 0]], len, N.band('bandpass', 1100, 2)); }
  clank(v = 1) { const N = this.hangar.noise, g = N.bus(); if (!g) return; const C = g.context; for (const [f, d] of [[410, .22], [1130, .12], [2270, .07]]) { const o = C.createOscillator(); o.type = 'triangle'; o.frequency.value = f; N.voice(o, [[.004, .07 * v], [d, 0]], d); } N.voice(N.hiss(), [[.004, .10 * v], [.05, 0]], .05, N.band('lowpass', 900, .7)); }
  ratchet(k) { this.clank(k[0] === 'h' ? .8 : 1); if (k[0] === 'h') return; const N = this.hangar.noise; if (N.bus()) { N.ratchet(); if (k === 'lock') N.weld(.55); } }
  burst(n, x, y, z) { for (const s of this.sparks) { if (s.t > 0 || n-- <= 0) continue; const a = Math.random() * 6.283, v = .6 + Math.random() * 2; Object.assign(s, { t: .35 + Math.random() * .4, x, y, z, vx: Math.cos(a) * v, vy: .5 + Math.random() * 2.2, vz: Math.sin(a) * v }); } }
  tick(dt) {
    if (!this.crane) return; dt = Math.min(.1, dt); if (!this.shown) { if (this.pos.distanceTo(this.V.set(...REST)) > .01) { this.pos.lerp(this.V, Math.min(1, dt * 1.6)); this.pose(); } return; }
    if (!this.on) { this.t += dt; this.glass.opacity = .22 + .14 * Math.sin(this.t * 4); if (this.new) this.new.body.rotation.y = this.new.yaw = .5 + this.t * .5; this.pose(); return; }
    this.t += dt; let e = 0, i = 0; while (i < this.list.length && this.t >= e + this.list[i][1]) e += this.list[i++][1]; while (this.i < Math.min(i, this.list.length - 1)) { if (this.to) this.pos.copy(this.to); this.settle(1); this.i++; this.enter(this.list[this.i][2]); if (!this.on) return; } if (i >= this.list.length) { this.finish(); return; }
    const [name, len, k] = this.list[i], u = (this.t - e) / len; this.name = name; this.u = u; this.pos.lerpVectors(this.from, this.to, ease(u)); this.k = k; this.settle(u, dt);
    if (k === 'lock' && u > .6 && !this.done) { this.commit(); if (!this.on) return; if (this.new) this.new.body.visible = false; } if ((k === 'lock' || k === 'open') && Math.random() < dt * 40) { const p = k === 'lock' ? this.new : this.old, b = this.bolts[Math.random() * 4 | 0].position; this.burst(3, b.x, b.y, b.z); } for (const s of this.sparks) if (s.t > 0) { s.t -= dt; s.vy -= 9 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (s.y < .02) { s.y = .02; s.vy *= -.3; } }
    this.pose();
  }
  settle(u, dt = 0) { // where the pieces are within the step k
    const { k, new: n, old: o } = this, W = this.sway; if (dt > 0) { for (const [j, v] of [[0, this.pos.x - this.was.x], [2, this.pos.z - this.was.z]]) { const a = v / dt; W[j + 1] += ((-(a - (this['v' + j] || 0)) / dt * .05) - W[j] * 16 - W[j + 1] * 2.4) * dt; W[j] = clamp(W[j] + W[j + 1] * dt, -.09, .09); this['v' + j] = a; } } this.was.copy(this.pos);
    const hang = (p, free) => { p.body.position.set(this.pos.x, this.pos.y - p.sling, this.pos.z); p.body.rotation.set(W[2] * free, p.yaw, -W[0] * free); };
    if (n && n.held && n.body.visible) { if (k === 'over') { n.yaw = (n.y0 ??= n.yaw % (2 * PI) > PI ? n.yaw % (2 * PI) - 2 * PI : n.yaw % (2 * PI)) * (1 - part(u, .1, .9)); spread(n, part(u, .2, .9), 1 - part(u, 0, .7)); hang(n, 1); } else if (k === 'fit') { n.yaw = 0; spread(n, 1 - part(u, .72, 1), 0); hang(n, 1 - part(u, .3, .75)); } else if (k === 'lock') { n.yaw = 0; spread(n, 0, 0); hang(n, 0); } else if (k === 'lift' || k === 'hook') hang(n, k === 'lift' ? 1 : 0); }
    if (o && o.held) { if (k === 'lift2') { o.yaw = 0; spread(o, part(u, 0, .3), 0); hang(o, part(u, .4, .8)); } else if (k === 'over2') { o.yaw = .5 * part(u, .1, .9); spread(o, 1 - part(u, .3, .9), part(u, .3, 1)); hang(o, 1); } else if (k === 'set') { o.yaw = .5; spread(o, 0, 1); hang(o, 1 - part(u, .3, .8)); } }
  }
  line(o, a, b) { const { V, W } = this; V.copy(b).sub(a); const l = V.length() || .001; o.position.copy(a).addScaledVector(V, .5); o.scale.set(1, l, 1); o.quaternion.setFromUnitVectors(W.set(0, 1, 0), V.divideScalar(l)); }
  pose() {
    const { pos: p, V } = this, A = new THREE.Vector3(), B = new THREE.Vector3(); this.crane.position.z = p.z; this.trolley.position.x = p.x; this.hook.position.set(p.x, p.y + .5, p.z); this.cables.forEach((c, i) => this.line(c, A.set(p.x + (i ? .1 : -.1), BEAM - .5, p.z), B.set(p.x + (i ? .06 : -.06), p.y + .6, p.z)));
    const q = this.on && [this.new, this.old].find(o => o && o.held), near = q || this.on && /^hook2|^open/.test(this.k) && this.old; this.slings.forEach((s, i) => { s.visible = !!near; if (!near) return; const b = near.body, sx = i & 1 ? 1 : -1, sz = i & 2 ? 1 : -1, tight = near.plates && near.body.visible && /^(lift|hook|over2|set)$/.test(this.k) ? .5 : .85; const y = near.plates ? -near.h * .25 : -.06; B.set(sx * near.w / 2 * tight, y, sz * near.d / 2 * tight); if (near.body.visible && near.held) B.applyEuler(b.rotation).add(b.position); else B.add(near.mount); this.line(s, A.set(p.x, p.y + .06, p.z), B); });
    const lock = this.on && (this.k === 'lock' || this.k === 'open'), t = this.k === 'lock' ? this.new : this.old, u = this.k === 'lock' ? this.u : 1 - this.u; this.bolts.forEach((o, i) => { o.visible = !!lock; if (!lock) return; const y = t.plates ? t.mount.y - t.h / 2 : t.mount.y - t.h + .1; o.position.set(t.mount.x + (i & 1 ? 1 : -1) * Math.max(.16, t.w * .4), y + .28 * (1 - part(u, 0, .6)) + .05, t.mount.z + (i & 2 ? 1 : -1) * Math.max(.16, t.d * .45)); o.rotation.y = part(u, 0, .7) * PI * 3; o.material.color.set(u > .6 ? '#5dff7a' : '#ff8a2a'); });
    this.pallets.forEach((o, i) => { const s = this.shown && (i ? this.old : this.new); o.visible = !!s; if (s) o.position.copy(s.spot); }); let n = 0; for (const s of this.sparks) if (s.t > 0) { this.M.makeRotationY(Math.atan2(-s.vz, s.vx)).setPosition(s.x, s.y, s.z); this.fire.setMatrixAt(n++, this.M); } this.fire.count = n; this.fire.instanceMatrix.needsUpdate = true;
  }
}
