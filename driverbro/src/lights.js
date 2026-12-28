import * as THREE from 'three';
import { townK, townX, slope, height, roadD, LINK } from './terrain.js';
import { onRoad, townPlan } from './town.js';
// Traffic lights where the side road meets the coast road, one junction in every town. The posts belong to the town's plan and can be knocked over;
// here: when which light shows, the lit lamps, the stop lines, who has to wait, and who drove through a red light.
export const LINE = 9.200; // metres from the middle of the junction to the stop line
const LOOP = 30, WAYS = [1, -1, 0]; // 1 and -1: along the coast road, up or down in x. 0: out of the side road
const mod = (a, b) => ((a % b) + b) % b;
// the phone's own time decides, so friends in one room see the same light
export function phase(k, way, t) { const s = mod(t + k * 7, LOOP); if (way) return s < 15 ? 'green' : s < 17.500 ? 'yellow' : 'red'; return s < 19 ? 'red' : s < 26 ? 'green' : s < 28.500 ? 'yellow' : 'red'; }
export const places = k => { const X = townX(k) + LINK; return WAYS.map(way => { const p = onRoad(way ? X - way * LINE : X, way ? 2 * way : LINE + .5); return { k, way, x: way ? p.x : X + 1.600, z: p.z, a: way ? p.a + (way > 0 ? 0 : Math.PI) : -Math.PI / 2 }; }); };
const COLOR = { green: [.25, 2.6, .9], yellow: [3, 1.7, .15], red: [3, .22, .12] }, HIGH = { red: 3.920, yellow: 3.480, green: 3.040 }, MAX = 9;

export class Lights {
  constructor(scene, world, now = () => Date.now() / 1000) {
    this.world = world; this.now = now; const I = (g, m) => { const q = new THREE.InstancedMesh(g, m, MAX); q.frustumCulled = false; q.count = 0; q.visible = false; q.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3).fill(1), 3); scene.add(q); return q; };
    this.bulb = I(new THREE.SphereGeometry(.185, 14, 8).scale(1, 1, .5), new THREE.MeshBasicMaterial()); const flat = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 };
    this.line = I(new THREE.PlaneGeometry(.5, 3.300).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ ...flat, opacity: .9 })); this.line.renderOrder = -3; // the line on the road has the colour of the light: it can be read from above, where the lamps face away
    this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler(); this.P = new THREE.Vector3(); this.S = new THREE.Vector3(1, 1, 1);
  }
  up(k, way) { const L = townPlan(k).L, i = L.findIndex(o => o.t === 'signal' && o.way === way); return i >= 0 && !this.world.hit.has('T' + k + ':' + i) && L[i]; } // a post that lies on the ground shows nothing, and nobody waits for it
  light(k, way) { return this.up(k, way) ? phase(k, way, this.now()) : ''; }
  // a car of the traffic: how far it may still drive, or 99
  room(c, half) { const k = townK(c.sx), d = (townX(k) + LINK - c.dir * LINE - c.sx) * c.dir - half; if (d < -1.500 || d > 45) return 99; const l = this.light(k, c.dir); return l === 'red' || l === 'yellow' && d > c.v * c.v / 12 ? Math.max(0, d) : 99; }
  // the player: the light ahead { d, light }, or null. Says 'red' once when the car has just driven over the line at red
  watch(x, z, vx, vz) {
    const k = townK(x), X = townX(k) + LINK, side = roadD(x, z), sp = Math.hypot(vx, vz); let way = null, d = 0; this.ahead = null; if (sp < .8) return ''; // standing: the last place stays
    if (Math.abs(side) < 5 && Math.abs(vx) > sp * .7) { way = vx > 0 ? 1 : -1; d = (X - way * LINE - x) * way; } else if (Math.abs(x - X) < 4 && vz < -sp * .7) { way = 0; d = side - LINE - .5; }
    if (way === null) { this.last = null; return ''; } const l = this.light(k, way), was = this.last; this.last = { k, way, d }; if (d > 0 && d < 90 && l) this.ahead = { d, light: l }; return was && was.k === k && was.way === way && was.d > 0 && d <= 0 && was.d - d < 6 && l === 'red' ? 'red' : '';
  }
  draw(x, z, ox, oz) {
    let n = 0; const k0 = townK(x); for (let k = k0 - 1; k <= k0 + 1; k++) { if (Math.abs(townX(k) + LINK - x) > 320) continue; const L = places(k); for (const p of L) { const o = this.up(k, p.way); if (!o || n >= MAX) continue; const l = phase(k, p.way, this.now()), c = COLOR[l];
      this.bulb.setMatrixAt(n, this.M.compose(this.P.set(o.x - ox + Math.sin(o.ry) * .2, height(o.x, o.z) + HIGH[l], o.z - oz + Math.cos(o.ry) * .2), this.Q.setFromEuler(this.E.set(0, o.ry, 0)), this.S)); this.bulb.instanceColor.setXYZ(n, ...c);
      this.line.setMatrixAt(n, this.M.compose(this.P.set(p.x - ox, height(p.x, p.z) + .06, p.z - oz), this.Q.setFromEuler(this.E.set(0, -p.a, 0)), this.S)); this.line.instanceColor.setXYZ(n, Math.min(1, c[0] * .5), Math.min(1, c[1] * .5), Math.min(1, c[2] * .5)); n++; } }
    for (const q of [this.bulb, this.line]) { q.count = n; q.visible = n > 0; if (n) q.instanceMatrix.needsUpdate = q.instanceColor.needsUpdate = true; }
  }
}
