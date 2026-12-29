// The four garages, built like the one in ZombieLand: brick walls, a fast roller door at each end that a remote control moves, a flag on the roof.
// Your car is mended inside. In "Capture the flag" the flag that others want stands on the plate in the middle.
import * as THREE from 'three';
import { geo, thin, cloth } from 'engine';
import { skin, IRON, REDBRICK } from 'zombie/skin.js';
import { twoSided, paint } from 'zombie/flags.js';
import { BASES, TEAM, height } from './land.js';
import { add, remove, block, near } from './solid.js';
import { metal, stone, glow, finish } from './yard.js';
import { shade, tyreGeo, HAZ, CONC } from './props.js';
import { seeThrough } from './peek.js';
const { box, cyl, rod, merge, at } = geo, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const DEEP = 6.6, WIDE = 5.5, DOOR = 4.1, HIGH = 4.5; // half its length, half its width, half a door, and how high it is
export const SHELL = 110, SHUT = 14, REST = 18, TIME = .8; // what a door stands, how long it stays shut, how long until it can shut again, how long it takes
const N = 8, SLAT = 3.7 / N, BEND = .36, STRAIGHT = 3.62, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), E = new THREE.Euler(), ONE = new THREE.Vector3(1, 1, 1), DARK = new THREE.Matrix4().makeScale(0, 0, 0);
const FLAG = [2.9, 1.63, 4.4];
export function flagGeo([w, h, top] = FLAG) { const p = []; for (let i = 0; i < 12; i++) for (let j = 0; j < 6; j++) for (const [a, b] of [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]]) p.push((i + a) / 12 * w + .03, top - (j + b) / 6 * h, 0); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 2 ? 1 : 0), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(p.flatMap((x, i) => i % 3 ? [] : [(x - .03) / w, 1 - (top - p[i + 1]) / h]), 2)); return g; }
export const flagMat = (w = 1) => thin(cloth(twoSided(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })), { free: `smoothstep(.06,.75,position.x*${w.toFixed(2)})` }), { mask: 'vCloth*9.', amount: .85 });

function shellOf(c) { // walls, roof and what stands inside; the front looks along +x
  const W = '#8f3324', s = [], m = [], g = [], L = DEEP * 2, z1 = WIDE - .15; for (const q of [-1, 1]) {
    s.push(skin(REDBRICK, box(L, HIGH, .28, W, 0, HIGH / 2, q * z1)), box(L + .04, .34, .34, '#6f6a62', 0, .17, q * z1), box(L + .06, .18, .36, '#d8d2c2', 0, HIGH - .06, q * z1)); for (const x of [-DEEP + .2, -2.2, 2.2, DEEP - .2]) s.push(skin(REDBRICK, box(.46, HIGH, .46, '#7d2b1f', x, HIGH / 2, q * z1)));
    for (const e of [-1, 1]) { s.push(skin(REDBRICK, box(.36, HIGH, WIDE - DOOR, W, e * (DEEP - .18), HIGH / 2, q * (DOOR + (WIDE - DOOR) / 2)))); m.push(box(.16, 3.9, .12, '#4b5355', e * (DEEP - .10), 1.95, q * (DOOR + .06)), box(2.3, .08, .10, '#4b5355', e * (DEEP - 1.4), 3.95, q * (DOOR + .04))); for (let i = 0; i < 5; i++) m.push(box(.05, .36, .20, i % 2 ? '#1b1c1e' : HAZ, e * (DEEP + .02), .22 + i * .37, q * (DOOR + .16))); } }
  for (const e of [-1, 1]) { s.push(skin(REDBRICK, box(.36, HIGH - 3.75, L * 0 + DOOR * 2 + .1, W, e * (DEEP - .18), (HIGH + 3.75) / 2, 0))); m.push(box(.10, .52, DOOR * 2 - .4, c, e * (DEEP + .03), 4.13, 0), box(.13, .07, DOOR * 2 - .3, '#e9e4d6', e * (DEEP + .03), 4.42, 0), box(.13, .07, DOOR * 2 - .3, '#e9e4d6', e * (DEEP + .03), 3.84, 0)); }
  m.push(skin(IRON, box(L + .5, .07, WIDE * 2 + .5, '#737c7f', 0, HIGH + .10, 0)), box(L + .6, .22, .12, c, 0, HIGH + .10, WIDE + .22), box(L + .6, .22, .12, c, 0, HIGH + .10, -WIDE - .22)); for (const x of [-4.3, 0, 4.3]) m.push(box(.14, .24, WIDE * 2 - .3, '#4d565a', x, HIGH - .16, 0)); m.push(cyl(.42, .42, .5, '#8b9294', -3.2, HIGH + .4, 2.6, 0, 0, 0, 12), box(1.3, .8, 1.0, '#8d9496', 3.1, HIGH + .55, -2.7), cyl(.38, .38, .05, '#1c1e20', 3.1, HIGH + .97, -2.7, 0, 0, 0, 12));
  /* inside: bench, shelves, a tool trolley, tyres, a compressor, lamps */
  m.push(box(3.4, .09, .72, '#7a5a36', 0, .92, 4.7), box(3.2, .8, .06, '#5d666a', 0, .48, 4.95), box(.09, .9, .6, '#3f474a', -1.6, .45, 4.7), box(.09, .9, .6, '#3f474a', 1.6, .45, 4.7), box(3.2, 1.0, .04, '#4a5357', 0, 1.75, 5.03)); for (let i = 0; i < 9; i++) m.push(box(.05, .28 + (i * 7 % 4) * .09, .03, ['#b9bfc0', '#c43a22', '#d9a21c'][i % 3], -1.4 + i * .35, 1.8, 4.99)); for (const [x, c2] of [[-3.6, '#b3261c'], [3.6, '#2f5570']]) { m.push(box(.95, 1.05, .55, c2, x, .60, 4.72)); for (let i = 0; i < 4; i++) m.push(box(.85, .03, .02, '#d8d2c2', x, .32 + i * .22, 4.43)); }
  m.push(cyl(.32, .32, 1.1, '#a8502a', -4.9, .62, -4.6, H90, 0, H90, 12), box(.5, .4, .4, '#33393b', -4.9, 1.1, -4.6)); for (let i = 0; i < 4; i++) s.push(at(tyreGeo(.36, .26), 4.9, .14 + i * .27, -4.6)); for (let i = 0; i < 3; i++) s.push(at(tyreGeo(.34, .24), 4.1, .12 + i * .25, -4.75)); m.push(box(3.0, .05, .5, '#5d666a', -.4, 1.5, -4.95), box(3.0, .05, .5, '#5d666a', -.4, 2.3, -4.95)); for (let i = 0; i < 7; i++) m.push(cyl(.11, .11, .28, ['#c43a22', '#d9a21c', '#3f6b78', '#d8d2c2'][i % 4], -1.7 + i * .42, 1.66 + (i % 3 ? 0 : .8), -4.95, 0, 0, 0, 8));
  for (const x of [-3, 3]) for (const z of [-2.4, 2.4]) { m.push(box(1.7, .06, .24, '#5d666a', x, HIGH - .34, z)); g.push(box(1.6, .05, .10, '#fff3d6', x, HIGH - .39, z)); }
  s.push(cyl(.62, .68, .10, '#4b5054', 0, .05, 0, 0, 0, 0, 24)); g.push(cyl(.52, .52, .02, c, 0, .115, 0, 0, 0, 0, 24)); return { s, m, g };
}
const H90 = Math.PI / 2;
let slatGeo = null, footGeo = null, tornGeo = null;
export class Base {
  constructor(scene, i, on) { // on: { sound(what, base), sparks(x, y, z) }
    const B = BASES[i], g = this.g = new THREE.Group(); Object.assign(this, { i, x: B.x, z: B.z, a: B.a, ca: Math.cos(B.a), sa: Math.sin(B.a), y: height(B.x, B.z), on, open: [1, 1], want: false, life: [SHELL, SHELL], hit: [0, 0], shutT: 0, restT: 0, held: [false, false], t: 0, flag: null, far: null }); g.position.set(this.x, this.y, this.z); g.rotation.y = -this.a; scene.add(g);
    const { s, m, g: gl } = shellOf(TEAM[i]); for (const [l, mat] of [[s, stone], [m, metal], [gl, glow]]) { const q = new THREE.Mesh(mat === glow ? merge(l.map(o => o.index ? o.toNonIndexed() : o)) : finish(l), mat); q.castShadow = mat !== glow; q.receiveShadow = mat !== glow; g.add(q); }
    /* what stops a car, a bullet and a rocket */
    const W = (u, v, hu, hv, h = HIGH) => add(block(...this.world(u, v), hu, hv, this.a, h, 'rock', { base: this })); for (const q of [-1, 1]) { W(0, q * (WIDE - .15), DEEP, .2); for (const e of [-1, 1]) W(e * (DEEP - .18), q * (DOOR + (WIDE - DOOR) / 2), .24, (WIDE - DOOR) / 2); W(0, q * 4.72, 4.4, .4, 1.4); }
    this.gate = [1, -1].map((e, k) => block(...this.world(e * (DEEP - .12), 0), .14, DOOR + .1, this.a, 3.7, 'metal', { base: this, door: k }));
    /* the doors: slats that run up two rails and lie down under the roof */
    slatGeo ||= finish([box(.07, SLAT + .01, DOOR * 2, '#8c999c', 0, 0, 0), box(.11, .05, DOOR * 2, '#667377', 0, .17, 0), box(.09, .03, DOOR * 2, '#a9b4b6', 0, -.10, 0)]); footGeo ||= finish([box(.12, .16, DOOR * 2, '#23272a', 0, -.18, 0), ...Array.from({ length: 12 }, (_, k) => box(.14, .15, .34, HAZ, 0, -.18, -DOOR + .34 + k * .68))]); tornGeo ||= finish([[-3.0, .3, .2, .2], [2.6, .25, .5, -.3], [-.8, .06, .9, .5], [1.4, .08, -.9, -.6], [3.2, 1.3, 0, .1]].map(([z, y, x, r], k) => box(.07, SLAT - .04, 1.7 + k % 3 * .6, k % 2 ? '#7a8689' : '#8c999c', x, y, z, r, r * 1.3, k === 4 ? .4 : 1.4)));
    this.doors = [1, -1].map(e => { const o = new THREE.Group(), sl = new THREE.InstancedMesh(slatGeo, metal, N), f = new THREE.Mesh(footGeo, metal), torn = new THREE.Mesh(tornGeo, metal); for (const q of [sl, f, torn]) { q.castShadow = q.receiveShadow = true; q.frustumCulled = false; } o.add(sl, f); torn.position.x = e * DEEP; torn.visible = false; g.add(o, torn); return { o, sl, f, torn, e, x: e * (DEEP - .12) }; });
    /* the flag on the roof, and the one others may steal */
    const pole = new THREE.Mesh(finish([cyl(.035, .06, FLAG[2] + .15, '#c9c6bd', 0, FLAG[2] / 2 + .07, 0, 0, 0, 0, 8), cyl(.08, .08, .08, '#d9a441', 0, FLAG[2] + .17, 0, 0, 0, 0, 8), box(.3, .12, .3, '#4b5355', 0, .05, 0)]), metal), roof = this.roof = new THREE.Mesh(flagGeo(), flagMat()), rg = new THREE.Group(); pole.castShadow = roof.castShadow = true; roof.frustumCulled = false; rg.add(pole, roof); rg.position.set(DEEP - .8, HIGH + .1, WIDE - .7); rg.rotation.y = this.a + .4; g.add(rg);
    /* the number over the doors */
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const k = c.getContext('2d'); const write = () => { k.clearRect(0, 0, 256, 64); k.font = '52px "Black Ops One",sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillStyle = '#17120d'; k.fillText(this.name || 'GARAGE ' + (i + 1), 128, 35, 250); }; const tx = this.sign = new THREE.CanvasTexture(c); this.rename = n => { this.name = n; write(); tx.needsUpdate = true; }; write(); if (document.fonts) document.fonts.load('52px "Black Ops One"').then(() => { write(); tx.needsUpdate = true; }, () => {}); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
    const sm = seeThrough(new THREE.MeshLambertMaterial({ map: tx, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); for (const e of [1, -1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(2.0, .5), sm); q.position.set(e * (DEEP + .09), 4.13, 0); q.rotation.y = e * H90; g.add(q); } this.slats(true);
  }
  world(u, v) { return [this.x + this.ca * u - this.sa * v, this.z + this.sa * u + this.ca * v]; }
  local(x, z, o = this.o ||= [0, 0]) { const a = x - this.x, b = z - this.z; o[0] = a * this.ca + b * this.sa; o[1] = b * this.ca - a * this.sa; return o; }
  inside(x, z, more = 0) { const [u, v] = this.local(x, z); return Math.abs(u) < DEEP + more && Math.abs(v) < WIDE + more; }
  fly(id) { this.roof.visible = !!id; if (id) paint(this.roof.material, id); }
  fix(dt) { for (const k of [0, 1]) { if (this.life[k] >= SHELL) continue; const was = this.life[k]; this.life[k] = Math.min(SHELL, was + dt * 16); if (was <= 0) { this.doors[k].o.visible = true; this.doors[k].torn.visible = false; this.open[k] = 1; this.sync(); this.slats(); } } } // whoever stands in it repairs the doors too
  shut(k) { return this.life[k] > 0 && this.open[k] < .5; }
  get sealed() { return this.shut(0) && this.shut(1); }
  get state() { if (this.life[0] <= 0 || this.life[1] <= 0) return 'broken'; if (this.want) return this.held[0] || this.held[1] ? 'blocked' : 'shut'; return this.restT > 0 ? 'rest' : 'open'; }
  press() { if (this.want) { this.want = false; this.restT = REST; return 'open'; } if (this.restT > 0) return 'rest'; if (this.life[0] <= 0 || this.life[1] <= 0) return 'broken'; this.want = true; this.shutT = SHUT; return 'shut'; } // the button of the remote control
  hurt(k, n) { if (this.life[k] <= 0) return; if (this.far) { this.hit[k] = 1; this.far.hurt(k, n); return; } this.life[k] = Math.max(0, this.life[k] - n); this.hit[k] = 1; if (this.life[k] <= 0) { this.doors[k].o.visible = false; this.doors[k].torn.visible = true; this.on.sound('fell', this, k); this.want = false; this.restT = REST; this.sync(); } }
  get told() { return [this.i, this.want ? 1 : 0, Math.ceil(this.life[0]), Math.ceil(this.life[1]), Math.round(this.shutT * 10) / 10, Math.round(this.restT * 10) / 10]; }
  tell([, want, a, b, shutT, restT]) { this.want = !!want; this.shutT = shutT; this.restT = restT; [a, b].forEach((l, k) => { const was = this.life[k]; if (l === Math.ceil(was)) return; if (l < was) this.hit[k] = 1; this.life[k] = l; if (l <= 0 !== was <= 0) { const D = this.doors[k]; D.o.visible = l > 0; D.torn.visible = l <= 0; this.open[k] = 1; if (l <= 0) this.on.sound('fell', this, k); this.sync(); this.slats(); } }); } // another phone looks after this one
  mend() { this.life = [SHELL, SHELL]; this.open = [1, 1]; this.want = false; this.shutT = this.restT = 0; this.held = [false, false]; for (const D of this.doors) { D.o.visible = true; D.torn.visible = false; } this.sync(); this.slats(true); }
  sync() { for (const k of [0, 1]) if (this.shut(k)) add(this.gate[k]); else remove(this.gate[k]); }
  update(dt, cars) { // cars: what may stand in the way, { x, z, a, geo }
    this.t += dt; if (this.want && (this.shutT -= dt) <= 0) { this.want = false; this.restT = REST; } else if (!this.want) this.restT = Math.max(0, this.restT - dt); let moved = false;
    for (const k of [0, 1]) { if (this.life[k] <= 0) { this.open[k] = 1; continue; } const was = this.open[k], stop = this.want && was > 0 && cars.some(c => this.under(k, c)), to = this.want && !stop ? 0 : 1; this.held[k] = stop; if (to === was) continue; if (was === (to ? 0 : 1)) this.on.sound(to ? 'open' : 'close', this, k); this.open[k] = clamp(was + Math.sign(to - was) * dt / TIME, 0, 1); if (this.open[k] === 0) this.on.sound('shut', this, k); moved = true; }
    if (moved) this.sync(); const shake = this.hit[0] || this.hit[1]; this.hit[0] = Math.max(0, this.hit[0] - dt * 5); this.hit[1] = Math.max(0, this.hit[1] - dt * 5); if (moved || shake) this.slats();
  }
  under(k, c) { const [u, v] = this.local(c.x, c.z), g = c.geo, L = (g.x1 - g.x0) / 2, d = c.a - this.a, r = Math.abs(Math.cos(d)) * L + Math.abs(Math.sin(d)) * g.hw + .25; return Math.abs(v) < DOOR + 1 && Math.abs(u - this.doors[k].x) < r; }
  slats() { for (const k of [0, 1]) { const D = this.doors[k], q = this.open[k], o = q * q * (3 - 2 * q), life = this.life[k] / SHELL, jog = this.hit[k] * .06 * Math.sin(this.t * 40), place = s => { if (s <= STRAIGHT) { P.set(D.x + jog, s, 0); Q.setFromEuler(E.set(.012 * (1 - life) * Math.sin(s * 5), 0, D.e * .06 * (1 - life) * Math.sin(s * 9 + k))); } else { const w = (s - STRAIGHT) / BEND, f = Math.min(w, H90), rest = Math.max(0, w - f) * BEND; P.set(D.x + jog - D.e * (BEND * (1 - Math.cos(f)) + rest * .52), STRAIGHT + BEND * Math.sin(f) + .004 * rest, 0); Q.setFromEuler(E.set(0, 0, D.e * f)); } };
    for (let i = 0; i < N; i++) { place((i + .5) * SLAT + o * N * SLAT); D.sl.setMatrixAt(i, life < .66 && i === 3 || life < .33 && i === 5 ? DARK : M.compose(P, Q, ONE)); } place(.5 * SLAT + o * N * SLAT); D.f.position.copy(P); D.f.quaternion.copy(Q); D.sl.instanceMatrix.needsUpdate = true; } }
}
