import * as THREE from 'three';
import { merge, box, cyl } from './engine/geo.js';
import { height } from './terrain.js';
// The support legs of the crane truck: three on each side (behind the bumper, beside the crane, at the back). They slide out sideways, then go down until the plate stands on the ground.
export const LIFT = .36; // so far the body is raised: the wheels hang free
const OUT = .46, FOOT = .60, LONGEST = 1.35, AT = [[4.24, 1.02, .74, 1.34], [-.52, 1.12, .825, 1.775], [-4.64, 1.11, .80, 1.42]]; // x, z, and the outer tube from y to y
const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
export function legs(M, paint) { // one mesh for all six: vertices know their leg and how far they follow the plate
  const list = [], leg = [], low = [], S = '#8f9396', D = '#1f2022';
  AT.forEach(([x, z, y0, y1], n) => { for (const s of [-1, 1]) { const i = n * 2 + (s > 0 ? 1 : 0), Z = s * z, put = (g, w) => { list.push(g); const c = (g.index ? g.toNonIndexed() : g).attributes.position.count; for (let k = 0; k < c; k++) { leg.push(i); low.push(w); } };
    put(box(.22, y1 - y0, .22, paint, x, (y0 + y1) / 2, Z), 0); put(box(.26, .05, .26, D, x, y0 + .02, Z), 0); put(box(.16, .15, .62, D, x, y1 - .16, Z - s * .38), 0); put(box(.03, .10, .012, '#e8b21c', x, y1 - .22, Z + s * .115), 0);
    put(box(.14, y1 - y0 - .12, .14, S, x, (FOOT + .04 + y1 - .08) / 2, Z), 2); put(cyl(.07, .10, .06, D, x, FOOT + .07, Z, 0, 0, 0, 12), 1); put(cyl(.19, .21, .04, D, x, FOOT + .02, Z, 0, 0, 0, 20), 1); } });
  const g = merge(list), P = g.attributes.position, base = P.array.slice(); if (P.count !== leg.length) throw Error('legs: ' + P.count + ' vertices, ' + leg.length + ' known');
  for (let k = 0; k < leg.length; k++) if (low[k] === 2) low[k] = base[k * 3 + 1] < .9 ? 1 : 0; // the lower end of the inner tube goes down with the plate
  g.setAttribute('aD', new THREE.BufferAttribute(new Float32Array(P.count), 1)); P.setUsage(THREE.DynamicDrawUsage);
  const m = new THREE.Mesh(g, M.mats[0]); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; M.body.add(m); return { m, base, leg, low, t: 0, d: [0, 0, 0, 0, 0, 0] };
}
const V = new THREE.Vector3();
// t: 0 stowed, 1 standing. Each plate finds its own ground
export function stand(M, t, ox, oz) {
  const L = M.legs; if (!L || t === 0 && L.t === 0) return; L.t = t; const out = OUT * ease(t / .38), down = ease((t - .30) / .40);
  if (down > 0) { M.body.updateWorldMatrix(true, false); for (let i = 0; i < 6; i++) { const [x, z] = AT[i >> 1]; V.set(x, FOOT, (i & 1 ? 1 : -1) * (z + OUT)).applyMatrix4(M.body.matrixWorld); L.d[i] = Math.max(0, Math.min(LONGEST, (V.y - height(V.x + ox, V.z + oz)) / (M.k || 1))); } }
  const P = L.m.geometry.attributes.position, a = P.array, b = L.base; for (let k = 0, j = 0; k < L.leg.length; k++, j += 3) { const i = L.leg[k]; a[j + 1] = b[j + 1] - (L.low[k] ? L.d[i] * down : 0); a[j + 2] = b[j + 2] + (i & 1 ? out : -out); } P.needsUpdate = true;
}
export class Legs {
  constructor(say) { this.say = say; this.t = 0; this.want = 0; this.beat = 0; }
  get lift() { return LIFT * ease((this.t - .68) / .32); } // the plates stand first, then they push the truck up
  get up() { return this.t === 0; } // only then the truck may drive
  reset(M) { this.t = this.want = 0; if (M && M.legs) stand(M, 0, 0, 0); }
  set(down) { if (this.want === (down ? 1 : 0)) return; this.want = down ? 1 : 0; this.say.click(); }
  press(truck) { if (!this.want && Math.hypot(truck.vx, truck.vz) > .6) { this.say.toast('Stop the truck first'); return; } this.set(!this.want); }
  // drive: the driver gives gas. The wheels then spin in the air, the truck stays until its legs are lowered
  tick(dt, M, ox, oz, drive) {
    if (drive && this.want) { this.nag = (this.nag || 0) - dt; if (this.t === 1 && this.nag <= 0) { this.nag = 9; this.say.toast('The truck stands on its legs. Tap the yellow button to lower it'); } } else this.nag = Math.min(this.nag || 0, 1.2); if (this.t !== this.want) { const was = this.t; this.t = this.want ? Math.min(1, this.t + dt / 2.6) : Math.max(0, this.t - dt / 2); if ((this.beat += dt) > .42) { this.beat = 0; this.say.work(); } if (this.t === 1) this.say.thud(); else if (this.t === 0 && was) this.say.done(); }
    if (this.t || M.legs.t) stand(M, this.t, ox, oz);
  }
}
