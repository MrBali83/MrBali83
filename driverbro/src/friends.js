import * as THREE from 'three';
import { Room, Track, newCode, cleanCode, goodCode, CODE } from './engine/index.js';
import { CARS, buildCar, lookOf, lookKey } from './cars.js';
import { SLOTS, valid, guest, guestOf } from './own.js';
import { dress, swing, fresh, PARTS, WINS } from './engine/damage.js';
import { height, inland } from './terrain.js';
import { stand } from './legs.js';

// Driving with friends: a private room for up to four phones. Every phone drives its own car and tells the others where it is, how it looks and
// what it broke. Crashes work on both sides: each phone feels the other car as a moving body, so nobody can push a car from afar.
const F = { brake: 1, lights: 2, wreck: 4, garage: 8, away: 16, hazard: 32, back: 1024, left: 2048, right: 4096, high: 8192, horn: 16384, aux: 131072, legs: 262144, open: [['hood', 64], ['boot', 128], ['doorL', 256], ['doorR', 512], ['doorBL', 32768], ['doorBR', 65536]] };
const num = (v, lo, hi) => typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null, r3 = v => Math.round(v * 1000) / 1000, r2 = v => Math.round(v * 100) / 100;
export const nice = s => String(s ?? '').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 14) || 'Friend';
const known = (id, own) => { if (!SLOTS.includes(id)) return CARS.some(c => c.id === id) ? id : null; const d = valid(own), g = d && guest(d); return g ? g.id : null; }; // the id to draw a friend's car with; an imported one comes with its figures
function damage(d) { // someone else's damage list, checked piece by piece
  const D = fresh(); if (!d || typeof d !== 'object') return D; const v3 = (a, m) => Array.isArray(a) && a.length === 3 ? a.map(v => num(v, -m, m)) : [null];
  for (const h of Array.isArray(d.hits) ? d.hits.slice(0, 40) : []) { const p = v3(h && h.p, 8), q = v3(h && h.d, 1.5), s = num(h && h.s, 0, .5); if (!p.includes(null) && !q.includes(null) && s !== null) D.hits.push({ p, d: q, s }); }
  for (const n of Array.isArray(d.off) ? d.off.slice(0, 40) : []) if (Object.hasOwn(PARTS, n) || WINS.includes(n)) D.off.push(n); for (const n in PARTS) { const v = num(d.z && d.z[n], 0, 9); if (v) D.z[n] = v; } return D;
}

// The lamps of a friend's car: a glare for whoever they point at, and a pool of light that lies on the sand in front of it.
const NX = 9, NZ = 6; let dot = null, cone = null;
function pictures() {
  if (dot) return; const mk = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  dot = mk(64, 64, g => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(.12, '#d8d2c4'); q.addColorStop(.35, '#4a4338'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
  cone = mk(128, 64, g => { const d = g.createImageData(128, 64); for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) { const u = (x + .5) / 128, v = Math.abs((y + .5) / 32 - 1), w = .16 + .74 * u, k = Math.exp(-((v / w) ** 2) * 3) * Math.min(1, u * 9) * (1 - u) ** 1.5 * (v < .97 ? 1 : 0), i = (y * 128 + x) * 4; d.data[i] = 255 * k; d.data[i + 1] = 226 * k; d.data[i + 2] = 176 * k; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); });
}
class Beams {
  constructor(scene) {
    pictures(); const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }; this.g = new THREE.PlaneGeometry(1, 1, NX - 1, NZ - 1); this.pool = new THREE.Mesh(this.g, new THREE.MeshBasicMaterial({ map: cone, ...add })); this.pool.frustumCulled = false; this.pool.renderOrder = 2;
    this.eyes = [0, 1].map(() => new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, ...add }))); this.all = [this.pool, ...this.eyes]; for (const o of this.all) { o.visible = false; scene.add(o); }
  }
  off() { for (const o of this.all) o.visible = false; }
  // x, z, y: the car in the world; F: its forward direction; night 0..1; cam: camera position in the scene
  set(M, x, y, z, fx, fz, high, dark, world, cam, D) {
    const g = M.geo, far = high ? 62 : 30, wide = high ? 9.5 : 7, k = Math.max(0, dark) * (high ? 1.25 : .85); this.pool.visible = k > .03; if (this.pool.visible) {
      const P = this.g.attributes.position; for (let i = 0, j = 0; j < NZ; j++) for (let q = 0; q < NX; q++, i++) { const u = (q / (NX - 1)) ** 1.6, a = g.x1 + .4 + u * far, b = (j / (NZ - 1) * 2 - 1) * wide, px = x + fx * a - fz * b, pz = z + fz * a + fx * b; P.setXYZ(i, px - x, Math.max(height(px, pz), -.1) + .10 + u * .22 - y, pz - z); this.g.attributes.uv.setXY(i, u, j / (NZ - 1)); } P.needsUpdate = this.g.attributes.uv.needsUpdate = true; this.pool.position.set(x - world.ox, y, z - world.oz); this.pool.material.color.setScalar(k * .42); }
    const lx = x - world.ox + fx * g.x1, lz = z - world.oz + fz * g.x1, dx = cam.x - lx, dy = cam.y - y - .8, dz = cam.z - lz, l = Math.hypot(dx, dy, dz) || 1, face = Math.max(0, (dx * fx + dz * fz) / l), e = face ** (high ? 3 : 7) * (.25 + .75 * dark) * (high ? 1.7 : .55), size = Math.min(7, (high ? .9 : .5) + l * (high ? .040 : .016));
    this.eyes.forEach((s, i) => { const n = i ? 'R' : 'L', sd = i ? 1 : -1; s.visible = e > .02 && !D.off.includes('lamp' + n); if (!s.visible) return; s.position.set(lx - fz * sd * g.hw * .68 + dx / l * .3, y + .72 * M.k, lz + fx * sd * g.hw * .68 + dz / l * .3); s.scale.setScalar(size); s.material.color.setRGB(e, e * .95, e * .84); });
  }
}
export class Friends {
  // g: { scene, world, dust, env, car, me() -> { name, car, D, flags }, spot(x, z), toast, share() -> sky, follow(sky or null), changed() }
  constructor(g, net) {
    this.g = g; this.all = new Map(); this.spare = {}; this.cols = []; this.bodies = []; this.broken = []; this.told = ''; this.mark = 1; this.placed = false; this.T = 0;
    this.blob = null; this.box = document.getElementById('tags'); this.v = new THREE.Vector3(); this.q = new THREE.Quaternion();
    this.room = new Room({ ...net, max: 4, info: () => { const m = g.me(); return { name: m.name, car: m.car, own: m.own, n: this.mark, open: this.public }; }, on: {
      state: (s, why) => { this.why = why; if (s === 'off') this.placed = this.public = false; if (s === 'again' && this.was === 'on') g.toast('Connection lost. Trying again', 1800); this.was = s; this.lead(); g.changed(); },
      join: p => { this.add(p); this.heed(p); g.toast(p.car.name + ' is here', 1800); }, info: p => { this.heed(p); const f = p.car; if (!f) return; const n = nice(p.info.name); if (n !== f.name) { f.name = n; f.tag.firstChild.textContent = n; g.changed(); } const id = known(p.info.car, p.info.own); if (id && id !== f.id) this.wear(f, id, null); const now = performance.now(); if (p.info.n > 0 && p.info.n !== f.mark && now - f.born > 2500 && now - (f.asked || -1e4) > 5000) { f.asked = now; this.room.send('look', 1, p); } }, // n counts the states of his car. Whoever missed one, because a message was lost or the phone slept, asks for it
     
      leave: p => { if (!p.car) return; if (this.room.on) g.toast(p.car.name + ' left', 1800); this.remove(p); }, data: (p, k, d, way) => this.data(p, k, d, way), event: (k, x) => { if (k === 'dry') g.toast('Backup connection used up for this month', 3000); if (k === 'version') this.why = x ? 'Your friend has a newer version. Update yours first.' : 'Your friend has an older version and needs to update.'; g.changed(); } } });
    setInterval(() => this.send(), 66);
  }
  get on() { return this.room.on; }
  get list() { return [...this.all.values()]; }
  open(all = false) { this.enter(newCode()); this.made = true; this.public = all; } // all: everybody sees it in the list
  heed(p) { if (!this.made && p.info && p.info.open === true && !this.public) { this.public = true; this.g.changed(); } } // whoever joins an open room keeps it open when the others leave. My own private room stays private, whatever arrives
  get ad() { // what the list says about this room. One phone speaks for all
    if (!this.on || !this.room.live || !this.public || document.hidden) return null; for (const f of this.all.values()) if (f.now && !(f.now.flags & F.away) && f.peer.id < this.room.id) return null;
    const m = this.g.me(); return { code: this.room.code, n: this.all.size + 1, car: m.car, name: m.name };
  }
  enter(code) { this.why = ''; this.guest = false; this.placed = false; this.told = ''; this.broken = []; this.gone = new Set(); this.room.enter(code); this.made = this.public = false; }
  leave() { this.room.leave(); this.lead(); }
  lead() { // the one who came first sets time of day and weather for everybody
    let boss = null; for (const p of this.room.peers.values()) if (p.since < (boss ? boss.since : this.room.since) || p.since === (boss ? boss.since : this.room.since) && p.id < (boss ? boss.id : this.room.id)) boss = p; this.boss = this.on ? boss : null; if (!this.boss) this.g.follow(null);
  }
  /* ---------- cars of the others ---------- */
  add(p) {
    const tag = document.createElement('div'), n = document.createElement('b'), d = document.createElement('i'); tag.append(n, d); this.box.append(tag);
    const f = p.car = { born: performance.now(), peer: p, name: nice(p.info.name), tag, id: '', model: null, D: fresh(), track: new Track(), out: { p: [0, 0, 0], v: [0, 0, 0], q: [0, 0, 0, 1] }, s: null, dv: [0, 0], acc: 0, body: { x: 0, z: 0, vx: 0, vz: 0, sp: 0, fx: 1, fz: 0, hx: 2, mx: 0, hw: .9, r: .9 } }; n.textContent = f.name;
    f.col = { car: f, x: 0, z: 0, hx: 2, hz: .9, pr: .7, ca: 1, sa: 0, r: 2.3, h: 1.4, y: 0, m: 1, vx: 0, vz: 0, kind: 'car', push: (jx, jz) => { const m = f.col.m; f.dv[0] += jx / m; f.dv[1] += jz / m; f.col.vx += jx / m; f.col.vz += jz / m; } }; // felt here at once, the news from the other phone follows
    this.all.set(p.id, f); this.wear(f, known(p.info.car, p.info.own) || 'nomad', null); this.room.send('car', this.look(), p); const gone = [...this.gone].slice(-400); for (let i = 0; i < gone.length; i += 100) this.room.send('brk', gone.slice(i, i + 100), p); this.skyT = 0; this.lead(); this.g.changed();
  }
  remove(p) { const f = p.car; p.car = null; if (f.beams) for (const o of f.beams.all) this.g.scene.remove(o); this.g.honk(false, f, 0); this.all.delete(p.id); f.tag.remove(); this.park(f); this.cols = this.cols.filter(c => c !== f.col); this.lead(); this.g.changed(); }
  park(f) { if (!f.model) return; this.g.scene.remove(f.model.root); if (f.shade) this.g.scene.remove(f.shade); if (f.beams) f.beams.off(); (this.spare[f.model.look] || (this.spare[f.model.look] = [])).push(f.model); f.model = null; }
  wear(f, id, D, look) {
    if (f.id !== id) f.look = null; if (look) f.look = lookOf(id, look); const L = lookKey(id, f.look);
    if (f.id !== id || !f.model || f.model.look !== L) { this.park(f); f.id = id; f.spec = CARS.find(c => c.id === id) || guestOf(id); f.model = (this.spare[L] || []).pop() || buildCar(id, this.g.env, f.look); if (this.g.slim && !f.model.slim) { f.model.slim = true; this.g.slim(f.model); } f.model.root.visible = false; this.g.scene.add(f.model.root); if (f.shade) this.g.scene.add(f.shade); f.spin = 0; f.burnt = null;
      const g = f.model.geo, c = f.col, b = f.body; c.hx = b.hx = (g.x1 - g.x0) / 2; b.mx = (g.x1 + g.x0) / 2; c.hz = b.hw = b.r = g.hw; c.r = Math.hypot(c.hx, c.hz); c.h = f.spec.phys.h; c.m = f.spec.phys.m; f.D = fresh(); f.model.rebuild([]); dress(f.model, f.D); this.g.changed(); }
    if (D) { f.D = D; f.model.rebuild(D.hits); dress(f.model, D); }
  }
  look() { const m = this.g.me(), D = m.D; return { n: this.mark, car: m.car, own: m.own, look: m.look, hits: D.hits, off: D.off, z: D.z }; }
  /* ---------- what arrives ---------- */
  data(p, k, d, way) {
    const f = p.car; if (!f) return; f.way = way;
    if (k === 'fast') { if (!Array.isArray(d) || d.length !== 14) return; const a = d.map(v => num(v, -1e13, 1e13)); if (a.includes(null) || Math.abs(a[1]) > 1e7 || Math.abs(a[3]) > 1e7 || Math.abs(a[2]) > 500) return; const q = a.slice(7, 11), l = Math.hypot(...q); if (l < .5) return; const v = a.slice(4, 7).map(x => Math.min(90, Math.max(-90, x)));
      const s = { p: a.slice(1, 4), v, q: q.map(x => x / l), steer: Math.min(1, Math.max(-1, a[11])), flags: a[12] & 524287, rpm: Math.min(1, Math.max(0, a[13])) }; if (f.track.add(a[0], performance.now(), s)) { f.s = s; if (this.boss === p && !this.placed && this.g.idle()) { this.placed = true; this.g.spot(s.p[0], s.p[2], f); } } }
    else if (k === 'car') { const id = d && known(d.car, d.own); if (id) { const had = f.id === id && f.knew ? f.D.off : null, D = damage(d); if (had && f.model && f.now !== false) { const l = D.off.filter(n => !had.includes(n) && !n.startsWith('win')); if (l.length) this.g.lost(f, l); } f.knew = 1; f.mark = d.n; this.wear(f, id, D, d.look); } }
    else if (k === 'look') { if (performance.now() - (f.sent || -1e4) > 2000) { f.sent = performance.now(); this.room.send('car', this.look(), p); } }
    else if (k === 'brk') { if (Array.isArray(d)) { const l = d.slice(0, 100).filter(i => typeof i === 'string' && /^[\w:,.|/-]{1,48}$/.test(i)); if (this.gone.size > 4000) this.gone.clear(); for (const i of l) this.gone.add(i); this.g.world.gone(l); } }
    else if (k === 'sky' && this.boss === p && Array.isArray(d) && d.length === 8) { const a = d.map(v => num(v, 0, 1)); if (!a.includes(null)) this.g.follow({ clock: a[0] % 1, w: a.slice(1) }); }
  }
  /* ---------- what is sent ---------- */
  broke(ids) { if (!this.on || !ids) return; for (const i of ids) { this.gone.add(i); this.broken.push(i); } }
  send() {
    if (!this.on || !this.all.size) return; const now = performance.now(), c = this.g.car, m = this.g.me(), P = this.v; c.ref(P); const q = c.q, still = m.flags & F.away || Math.abs(c.vx) + Math.abs(c.vz) + Math.abs(c.v.y) < .05, v = still ? [0, 0, 0] : [r2(c.vx), r2(c.v.y), r2(c.vz)];
    if (!still || now - (this.sentAt || 0) > 480) { this.sentAt = now; this.room.fast([Math.round(now), r2(P.x), r2(P.y), r2(P.z), ...v, r3(q.x), r3(q.y), r3(q.z), r3(q.w), r2(c.steer), m.flags, r2(c.rpm)], still, Math.min(...[...this.room.peers.values()].map(p => p.direct ? 1e9 : p.car && p.car.s ? Math.hypot(p.car.s.p[0] - P.x, p.car.s.p[2] - P.z) : 0)), 250); }
    if (now - (this.slowT || 0) < 700) return; this.slowT = now; const D = m.D, key = m.car + lookKey(m.car, m.look) + D.hits.length + ',' + D.off.length + ',' + (D.hits.length ? D.hits[D.hits.length - 1].p : ''); if (key !== this.told) { this.mark++; if (this.told) this.room.send('car', this.look()); this.told = key; }
    if (this.broken.length) { const l = this.broken.splice(0, 100); this.room.send('brk', l); } if (!this.boss && now - (this.skyT || 0) > 8000) { this.skyT = now; this.room.send('sky', this.g.share()); }
  }
  /* ---------- every frame ---------- */
  update(dt, hide) {
    this.cols.length = 0; this.bodies.length = 0; if (!this.all.size) return; const now = performance.now(), { world, car, dust } = this.g; this.T += dt;
    for (const f of this.all.values()) {
      const s = f.track.at(now, f.out); if (!s) continue; const { p, v, q } = f.out, M = f.model, Q = this.q.set(q[0], q[1], q[2], q[3]); f.now = s; M.root.visible = !hide && Math.hypot(p[0] - car.x, p[2] - car.z) < 420; M.root.position.set(p[0] - world.ox, p[1], p[2] - world.oz); M.root.quaternion.copy(Q);
      const X = this.v.set(1, 0, 0).applyQuaternion(Q), l = Math.hypot(X.x, X.z) || 1, fx = X.x / l, fz = X.z / l, sp = v[0] * fx + v[2] * fz, wreck = !!(s.flags & F.wreck), b = f.body, c = f.col, k = Math.exp(-dt * 5); f.dv[0] *= k; f.dv[1] *= k; b.fx = fx; b.fz = fz; b.x = p[0]; b.z = p[2]; b.vx = v[0]; b.vz = v[2]; b.sp = Math.hypot(v[0], v[2]);
      c.x = p[0] + fx * b.mx; c.z = p[2] + fz * b.mx; c.y = p[1]; c.ca = fx; c.sa = fz; c.vx = v[0] + f.dv[0]; c.vz = v[2] + f.dv[1]; if (!hide) { this.cols.push(c); this.bodies.push(b); }
      f.steer = (f.steer || 0) + (s.steer - (f.steer || 0)) * Math.min(1, dt * 10); f.spin += sp / M.geo.wheels[0][3] * dt; for (const w of M.wheels) { w.steer.rotation.y = -f.steer * (w.turn || 0); w.spin.rotation.z = -f.spin; } for (const [k, b] of F.open) M.open[k] = s.flags & b ? 1 : 0; swing(M, dt, true);
      { const h = !!(s.flags & F.horn) && !(s.flags & F.away); if (h !== !!f.hoots) { f.hoots = h; const c = this.g.car; this.g.honk(h, f, 1 / (1 + (Math.hypot(p[0] - c.x, p[2] - c.z) / 22) ** 2)); } } const n = this.g.night(), on = !wreck && s.flags & F.lights, br = s.flags & F.brake ? 1 : 0, high = on && !!(s.flags & F.high), L = on ? Math.max(.75, n) * (high ? 1.7 : 1) : 0; if (M.legs) { const d = s.flags & F.legs ? 1 : 0; f.legs = f.legs === undefined ? d : f.legs + Math.max(-.02, Math.min(.02, d - f.legs)); if (Math.abs(f.legs - d) < .001) f.legs = d; stand(M, f.legs, this.g.world.ox, this.g.world.oz); } if (M.auxMat) M.auxMat.color.setScalar(!wreck && s.flags & F.aux ? 1.9 : .5); M.lampMat.color.setRGB(.62 + L * .9, .60 + L * .8, .52 + L * .55); { const B = f.beams || (f.beams = new Beams(this.g.scene)); if (on && M.root.visible && !(s.flags & F.away)) B.set(M, p[0], p[1], p[2], fx, fz, high, Math.max(0, n - .15) * 1.2, world, this.g.eye(), f.D); else B.off(); } M.tailMat.color.setRGB(.35 + L * .5 + br * .6, .03, .03); { const t = this.T * 1.5 % 1 < .5; for (const [m, b] of [[M.blinkL, F.left], [M.blinkR, F.right]]) { const y = t && s.flags & (F.hazard | b); m.color.setRGB(y ? 2.3 : .42, y ? 1.0 : .2, y ? .07 : .04); } M.backMat.color.setScalar(s.flags & F.back ? 1.5 : .55); } for (const m of M.mats) if (m.userData.env) m.envMapIntensity = m.userData.env * this.g.shine();
      if (f.burnt !== wreck) { if (wreck && f.burnt !== null) this.g.boom(p[0], p[1], p[2], f); f.burnt = wreck; M.mats.forEach(m => m.color.setScalar(wreck ? .035 : 1)); }
      if (!f.shade) { f.shade = this.g.shade(); this.g.scene.add(f.shade); } f.shade.visible = M.root.visible && this.g.flat(); if (f.shade.visible) { f.shade.position.set(c.x - world.ox + .5, height(c.x, c.z) + .24, c.z - world.oz - .35); f.shade.rotation.set(-Math.PI / 2, Math.atan2(-fz, fx), 0, 'YXZ'); f.shade.scale.set(f.spec.len * 2.75, 5, 1); }
      if (M.root.visible && Math.hypot(c.x - car.x, c.z - car.z) < 90) { const d = inland(c.x, c.z), up = p[1] - height(p[0], p[2]); f.acc += dt * (wreck ? 14 : b.sp > 3 && up < .5 ? (6 + b.sp * 1.6) * this.g.much() : 0); while (f.acc > 1) { f.acc--; const j = () => Math.random() - .5, sd = Math.random() < .5 ? -1 : 1, x = p[0] - fx * 1.3 - fz * sd * .8, z = p[2] - fz * 1.3 + fx * sd * .8; if (wreck) dust.emit(p[0] + fx + j(), p[1] + 1.1, p[2] + fz + j(), j(), 2.4, j(), .5, 4, 1.8, .55, 2, .05); else if (d < .5) { const o = 1.5 + b.sp * .16; dust.emit(x, .1, z, v[0] * .5 - fz * sd * o + j(), 1.4 + b.sp * .13, v[2] * .5 + fx * sd * o + j(), .3, 1.6, .7, .9, 1); dust.emit(x, .1, z, v[0] * .4 - fz * sd * o + j(), 1.2 + b.sp * .09, v[2] * .4 + fx * sd * o + j(), .4, 2.4, .9, .5, 1.25); } else dust.emit(x, p[1] + .25, z, v[0] * .25 + j() * 2, 1.1, v[2] * .25 + j() * 2, .7, 3.2, 1.2, .32); } }
    }
  }
  sounds() { return this.bodies.map(b => ({ x: b.x, z: b.z, vx: b.vx, vz: b.vz, v: b.sp })).filter(b => b.v > 1); }
  tags(cam, W, H, show) { // names over the cars; at the edge of the screen for those out of sight
    for (const f of this.all.values()) {
      const t = f.tag; if (!show || !f.now) { t.style.display = 'none'; continue; } const { p } = f.out, { world, car } = this.g, d = Math.hypot(p[0] - car.x, p[2] - car.z), X = this.v.set(p[0] - world.ox, p[1] + f.col.h + .9, p[2] - world.oz); X.applyMatrix4(cam.matrixWorldInverse); const behind = X.z > -.5; if (behind) X.z = -.5; X.applyMatrix4(cam.projectionMatrix); let x = (X.x + 1) / 2 * W, y = (1 - X.y) / 2 * H; const m = 54, top = 150, bot = H - 130, out = behind || x < 20 || x > W - 20 || y < top - 40 || y > bot + 60;
      if (out) { const cx = W / 2, cy = H / 2; let dx = x - cx, dy = y - cy; if (behind && Math.abs(dy) < 1) dy = H; const k = Math.min((W / 2 - m) / Math.max(1, Math.abs(dx)), (dy < 0 ? cy - top : bot - cy) / Math.max(1, Math.abs(dy))); x = cx + dx * k; y = cy + dy * k; }
      t.style.display = ''; t.classList.toggle('out', out); t.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; const s = f.now.flags & F.away ? 'away' : f.now.flags & F.garage ? 'in the garage' : out || d > 60 ? d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(1) + ' km' : ''; if (s !== f.said) t.lastChild.textContent = f.said = s;
    }
  }
  report() { return this.on ? `${this.room.state}, ${this.all.size} friends, ${this.list.map(f => f.way || 'waiting').join(' ')}` : 'off'; }
}
export { cleanCode, goodCode, CODE, F as FLAG };
