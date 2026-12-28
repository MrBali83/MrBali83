import * as THREE from 'three';
import { box, rod, merge, paint, at } from './engine/geo.js';
import { podLow } from './house.js';
import { glowMat } from './town.js';
import { EYES } from './cockpit.js';
import { CUT } from './body.js';
import { BENCH } from './hx.js';
import { isTruck } from './setup.js';
// The people in the car while it carries passengers: the driver (seen from outside only) and up to six passengers on the real seats.
const SKIN = '#8a5a3c', HAIR = '#1d1512', LEG = '#2d3648', W = '#ffffff', SEATED = .70; // SEATED: from the hip to the middle of the head
function sitting(drives) { // the hip is at 0, looking along +x. White takes the colour of the clothes
  const ball = (r, c, x, y, z, a = 1, b = 1, d = 1) => paint(at(new THREE.SphereGeometry(r, 12, 9).scale(a, b, d), x, y, z), c), l = [podLow(-.01, .06, 0, .13, .10, .17, LEG, .7), podLow(-.055, .30, 0, .105, .235, .185, W, .7, 0, 0, .14), rod([-.09, .48, 0], [-.09, .62, 0], .048, SKIN, 8), ball(.098, SKIN, -.08, .70, 0, 1, 1.22, .86), ball(.104, HAIR, -.102, .728, 0, .98, 1.12, .92), ball(.016, SKIN, .022, .69, 0), box(.008, .014, .028, '#120c09', .006, .722, -.035), box(.008, .014, .028, '#120c09', .006, .722, .035)];
  for (const s of [-1, 1]) { const e = drives ? [.10, .24, s * .24] : [.02, .19, s * .235], h = drives ? [.37, .37, s * .135] : [.24, .14, s * .10]; l.push(rod([.02, .05, s * .09], [.40, .10, s * .11], .072, LEG, 8), ball(.074, LEG, .40, .10, s * .11), rod([.40, .10, s * .11], [.50, -.28, s * .11], .052, LEG, 8), box(.22, .07, .09, '#2a1d14', .54, -.31, s * .11), ball(.066, W, -.085, .465, s * .185), rod([-.085, .465, s * .185], e, .050, W, 8), ball(.046, W, ...e), rod(e, h, .038, W, 8), ball(.042, SKIN, ...h)); }
  return merge(l);
}
export function placesIn(id, model, eye) { // where the hips are, in the units of the model: the driver first, then the seats in the order in which they fill
  const o = EYES[id], d = CUT[id] && CUT[id].door, z = Math.abs(eye.z) / model.k, x = eye.x / model.k, y = eye.y / model.k, low = o ? y - .74 : d[2] + (isTruck(id) ? .40 : .27), s = Math.min(1.06, Math.max(.62, (y - .02 - low) / SEATED)), P = [[x, low, -z, s], [x, low, z, s]]; if (o) return P;
  if (id.startsWith('hx')) for (const q of [-1, 1]) P.push([BENCH[0] + .02, BENCH[1] + .12, q * .50, .98]); else if (!isTruck(id)) { const X = d[0] + .22 - .72, b = s * .95, w = model.halfW * .81 * .62; P.push([X, low + .01, -w, b], [X, low + .01, w, b], [X, low + .01, 0, b * .97]); if (id === 'zafira' || id === 'sprinter') P.push([X - .78, low + (id === 'zafira' ? .06 : .01), -w * .8, b * .92], [X - .78, low + (id === 'zafira' ? .06 : .01), w * .8, b * .92]); }
  return P;
}
export class Crew {
  constructor(scene) { const m = glowMat(), I = (g, n) => { const q = new THREE.InstancedMesh(g, m, n); q.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); q.frustumCulled = false; q.castShadow = false; q.count = 0; q.visible = false; scene.add(q); return q; }; this.driver = I(sitting(true), 1); this.people = I(sitting(false), 6); this.key = ''; this.M = new THREE.Matrix4(); this.S = new THREE.Matrix4(); }
  // n: how many passengers sit in the car, tints: the colours of their clothes. inside: the player looks through the driver's eyes
  show(model, id, eye, n, tints, inside, back) {
    const can = n > 0 && (!!EYES[id] || CUT[id] && CUT[id].door && (!model.box || id.startsWith('hx'))), key = can ? [id, n, inside, back, model.look, tints.length].join() : ''; if (key === this.key && this.of === model) return; this.key = key; this.of = model; if (!can) { this.driver.visible = this.people.visible = false; return; }
    const P = placesIn(id, model, eye), set = (q, i, p, c) => { q.setMatrixAt(i, this.M.makeTranslation(p[0] * model.k, p[1] * model.k, p[2] * model.k).multiply(this.S.makeScale(p[3] * model.k, p[3] * model.k, p[3] * model.k))); q.instanceColor.setXYZ(i, ...c); };
    for (const q of [this.driver, this.people]) model.body.add(q); set(this.driver, 0, P[0], [.93, .93, .90]); this.driver.count = 1; this.driver.visible = !inside && !EYES[id]; /* the buggy has its own */ const m = Math.min(n, P.length - 1); for (let i = 0; i < m; i++) set(this.people, i, P[i + 1], tints[i % tints.length]); this.people.count = m; this.people.visible = !(inside && back); for (const q of [this.driver, this.people]) q.instanceMatrix.needsUpdate = q.instanceColor.needsUpdate = true;
  }
  get on() { return this.key !== ''; }
}
