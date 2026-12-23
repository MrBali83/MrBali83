import * as THREE from 'three';
import { box, cyl, merge, paint, at } from './engine/geo.js';
import { height, inland, roadD, townK, paved, portK } from './terrain.js';
import { portPlan } from './airport.js';
import { townPlan, lonePlan } from './town.js';
// Time chests. One at a time stands somewhere in the desert and an arrow shows the way. Up to MAX are kept, and in the garage one finishes
// everything the workshop is doing to a car. Every player in a room finds their own.
export const MAX = 3, FIRST = 45, PAUSE = 120, REACH = 4.6; // seconds of driving until the first and the next one, metres to pick it up
const OUT = 1100; // further away than this it is given up, and a new one appears nearer
function boxed(x, z, r) { // inside a building of a town or of a lone station
  const K = townK(x); for (const p of [townPlan(K - 1), townPlan(K), townPlan(K + 1), lonePlan(K - 1), lonePlan(K), portPlan(portK(x))]) if (p) for (const b of p.B) { const dx = x - b.x, dz = z - b.z; if (Math.abs(dx * b.ca + dz * b.sa) < b.hx + r && Math.abs(-dx * b.sa + dz * b.ca) < b.hz + r) return true; } return false;
}
export function good(x, z) { // dry, fairly flat open ground, off the asphalt
  if (inland(x, z) < 9 || paved(x, z) || Math.abs(roadD(x, z)) < 7 || boxed(x, z, 3)) return false; const y = height(x, z); return [[3, 0], [-3, 0], [0, 3], [0, -3]].every(([a, b]) => Math.abs(height(x + a, z + b) - y) < 1.1);
}
export function place(x, z, rnd = Math.random) { // a random spot 220 to 520 m from x, z
  for (let i = 0; i < 80; i++) { const a = rnd() * Math.PI * 2, d = 220 + rnd() * 300, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (good(X, Z)) return { x: X, z: Z }; } return null;
}
export const readChest = c => c && Number.isFinite(c.x) && Number.isFinite(c.z) && Math.abs(c.x) < 1e7 && Math.abs(c.z) < 1e7 ? { x: c.x, z: c.z } : null;
export const count = n => Number.isInteger(n) ? Math.min(MAX, Math.max(0, n)) : 0;
function build() {
  const W = '#7a4a24', G = '#e9b23a', D = '#4c2c14', l = [box(1.5, .62, .96, W, 0, .43, 0), box(1.56, .08, 1.02, G, 0, .16, 0), box(1.56, .08, 1.02, G, 0, .76, 0)];
  for (const y of [.33, .52]) l.push(box(1.51, .015, .97, D, 0, y, 0)); l.push(paint(at(new THREE.CylinderGeometry(.48, .48, 1.5, 18, 1, false, 0, Math.PI), 0, .78, 0, 0, 0, Math.PI / 2), W));
  for (const x of [-.70, 0, .70]) l.push(paint(at(new THREE.CylinderGeometry(.505, .505, .12, 18, 1, false, 0, Math.PI), x, .78, 0, 0, 0, Math.PI / 2), G)); for (const x of [-.70, .70]) l.push(box(.12, .62, 1.0, G, x, .45, 0));
  for (const s of [-1, 1]) { // a clock on both sides instead of a lock
    const z = s * .52; l.push(cyl(.30, .30, .07, G, 0, .70, z, Math.PI / 2, 0, 0, 26), cyl(.245, .245, .085, '#fff6dc', 0, .70, z, Math.PI / 2, 0, 0, 26), box(.026, .17, .1, '#2a1a10', 0, .77, z), box(.13, .026, .1, '#2a1a10', s * .06, .70, z)); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; l.push(box(.02, .04, .095, '#2a1a10', Math.sin(a) * .205, .70 + Math.cos(a) * .205, z, 0, 0, -a)); } }
  const g = new THREE.Group(), o = new THREE.Mesh(merge(l), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .15, emissive: '#ffae3a', emissiveIntensity: .10 })); o.castShadow = o.receiveShadow = true; o.scale.setScalar(1.25); g.add(o);
  // a soft column of light that is seen from far away
  const h = 26, c = new THREE.CylinderGeometry(.5, .8, h, 20, 6, true).toNonIndexed(), p = c.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const f = Math.pow(Math.max(0, .5 - p.getY(i) / h), 1.6); a[i * 3] = 1 * f; a[i * 3 + 1] = .70 * f; a[i * 3 + 2] = .24 * f; } c.setAttribute('color', new THREE.BufferAttribute(a, 3)); c.translate(0, h / 2, 0);
  const beam = new THREE.Mesh(c, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); beam.renderOrder = 5; g.add(beam); return { g, o, beam };
}
export class Chests {
  static place = place;
  // o: { save (chests: how many are kept, chest: where the next one is), scene, solid(x, z, r) true when something stands there, got(n), full() }
  constructor(o) { Object.assign(this, o); this.next = this.save.chest ? 0 : FIRST; this.m = build(); this.m.g.visible = false; this.scene.add(this.m.g); this.d = 1e9; this.t = 0; this.told = false; this.settled = false; }
  hide() { if (this.m) this.m.g.visible = false; this.d = 1e9; }
  update(dt, x, y, z, ox, oz, busy) { // the car's place, and the origin the scene is drawn around
    const s = this.save; this.t += dt; if (!s.chest) { this.hide(); if (busy || (this.next -= dt) > 0) return; s.chest = place(x, z); this.settled = false; this.told = false; this.next = 3; if (!s.chest) return; }
    const c = s.chest; this.d = Math.hypot(c.x - x, c.z - z); if (this.d > OUT) { s.chest = null; this.next = 1; this.hide(); return; }
    if (!this.settled && this.d < 80) { this.settled = true; for (let i = 0; i < 40 && this.solid(c.x, c.z, 2.2); i++) { const a = i * 2.4, r = 2 + i * .45; const X = c.x + Math.cos(a) * r, Z = c.z + Math.sin(a) * r; if (good(X, Z) && !this.solid(X, Z, 2.2)) { c.x = X; c.z = Z; } } } // a rock or a cactus is already there
    if (this.d < 420) { const m = this.m, h = height(c.x, c.z); m.g.visible = true; m.g.position.set(c.x - ox, h, c.z - oz); m.o.position.y = .35 + Math.sin(this.t * 2) * .12; m.o.rotation.y = this.t * .8; m.beam.material.opacity = Math.min(.55, .12 + this.d / 90) * (.88 + .12 * Math.sin(this.t * 3)); } else if (this.m) this.m.g.visible = false;
    if (busy || this.d > REACH || Math.abs(y - height(c.x, c.z)) > 4) { if (this.d > 14) this.told = false; return; }
    if (s.chests >= MAX) { if (!this.told) { this.told = true; this.full(); } return; } s.chests++; s.chest = null; this.next = PAUSE; const at = { x: c.x, y: height(c.x, c.z), z: c.z }; this.hide(); this.got(s.chests, at);
  }
}
