import * as THREE from 'three';
import { cyl, merge } from './engine/geo.js';
import { height, slope } from './terrain.js';
// How the cars of the traffic ride: wheels that roll as far as the car goes, front wheels that steer, springs, the weight that goes forward under braking and outward in a bend, and an engine that suits the size of the car.
// All cars of one kind are one drawing (instanced), so the wheels and the body move in the shader: three numbers more per corner and eight per car. aW: x, z and radius of the wheel a corner belongs to (radius 0: body) and, on a front wheel, how far it stands from the rear axle.
// aG: how far the wheels have turned, how sharply the car turns (1 / radius), lean, dive. aS: twist of the road under the four wheels, how high the body rides, brake lights, indicator (-1 left, 1 right, 2 both)
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
let take = null; // while a car is taken apart, its wheels go in here
export const wheels = (xs, z, r, w = .15) => xs.flatMap(x => [-1, 1].flatMap(s => { if (take) { take.push([x, s * z, r, w]); return []; } return wheel(x, s * z, r, w); }));
function wheel(x, z, r, w) { const T = [Math.PI / 2, 0, 0], l = [cyl(r, r, w, '#222125', x, r, z, ...T, 18), cyl(r * .90, r * .90, w + .07, '#1b1a1d', x, r, z, ...T, 16), cyl(r * .62, r * .62, w + .082, '#c2c5c9', x, r, z, ...T, 14), cyl(r * .16, r * .16, w + .10, '#55585d', x, r, z, ...T, 8)]; for (let i = 0; i < 5; i++) l.push(cyl(r * .13, r * .13, w + .088, '#1a1b1e', x + Math.cos(i * 1.257) * r * .38, r + Math.sin(i * 1.257) * r * .38, z, ...T, 6)); return l; }
const mark = (g, x, z, r, L) => { const n = g.attributes.position.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([x, z, r, L], i * 4); g.setAttribute('aW', new THREE.BufferAttribute(a, 4)); if (g.attributes.uv) g.deleteAttribute('uv'); return g; };
export function apart(T, fine) { // the geometry of a kind of car with its wheels marked. T gets the places of its wheels
  take = []; let g, l; try { g = T.g(); } finally { l = take; take = null; } const rear = Math.min(...l.map(q => q[0])), front = Math.max(...l.map(q => q[0])); T.axle = { rear, front, z: l[0][1] < 0 ? -l[0][1] : l[0][1], r: l[0][2] };
  return merge([mark(fine(g), 0, 0, 0, 0), ...l.map(([x, z, r, w]) => mark(merge(wheel(x, z, r, w)), x, z, r, x > (rear + front) / 2 ? front - rear : 0))]);
}
export const VERT = { // goes into the shader of the cars
  head: `attribute vec4 aW,aG,aS; varying vec2 vLt; vec2 rot(vec2 v,float a){ float s=sin(a),c=cos(a); return vec2(c*v.x-s*v.y,s*v.x+c*v.y); }
  float steerOf(){ return aW.w>0.?atan(aW.w*aG.y/(1.-clamp(aG.y*aW.y,-.6,.6))):0.; }`, // the inner wheel of a bend turns further than the outer one
  normal: `if(aW.z>0.){ objectNormal.xy=rot(objectNormal.xy,-aG.x); objectNormal.xz=rot(objectNormal.xz,steerOf()); } else { objectNormal.xy=rot(objectNormal.xy,aG.w); objectNormal.yz=rot(objectNormal.yz,aG.z); }`,
  place: `if(aW.z>0.){ vec3 q=transformed-vec3(aW.x,aW.z,aW.y); q.xy=rot(q.xy,-aG.x); q.xz=rot(q.xz,steerOf()); transformed=q+vec3(aW.x,aW.z+aS.x*sign(aW.y)*(aW.w>0.?1.:-1.),aW.y); }
  else { vec3 q=transformed-vec3(0.,.45,0.); q.xy=rot(q.xy,aG.w); q.yz=rot(q.yz,aG.z); transformed=q+vec3(0.,.45+aS.y,0.); }
  vLt=vec2(aS.z,aS.w>1.5?1.:step(.5,aS.w*sign(position.z)));`,
  light: `if(vColor.r>1.5){ bool rear=vColor.g/3.<.3; if(rear&&vLt.x>.5) totalEmissiveRadiance+=vec3(1.1,.07,.04); if(vLt.y>.5) totalEmissiveRadiance=vec3(1.5,.55,.03); }`,
};
// what the driver asks of the engine and the brakes. want: the speed he would like. The pedals move, they do not jump, and between two gears the push is gone for a moment
const GEARS = [4.4, 8.2, 12.6];
export function pace(c, T, want, dt, push = 1) { // push: how hard this driver uses the pedal
  const d = want - c.v, was = c.v, ax = c.ax || 0; if ((c.sh = (c.sh || 0) - dt) < 0 && d > .8 && ax > .5) for (const g of GEARS) if (was < g && was + ax * dt >= g) c.sh = .30;
  const to = d > 0 ? Math.min(c.sh > 0 ? .15 : T.A * push * (1 - Math.min(.7, was / 26)), d * 1.6) : Math.max(-T.B, d * 5), J = to < ax ? d < -3 ? 70 : 32 : ax < 0 ? 30 : T.A * 2.4; c.ax = ax + clamp(to - ax, -J * dt, J * dt); c.v = Math.max(0, was + c.ax * dt); if (want < .05 && c.v < .12) c.v = 0; if (c.v === 0 && c.ax < 0 || dt === 0) c.ax = 0; return c.v;
}
// sideways on the road, as somebody steers it: soon under way, and straight again before he is there. v: how fast at most
export function glide(c, to, v, dt) { const d = to - c.o, w = clamp(d * 1.5, -v, v); c.ov = (c.ov || 0) + clamp(w - (c.ov || 0), -2.6 * dt, 2.6 * dt); c.o += c.ov * dt; if (Math.abs(d) < .02 && Math.abs(c.ov) < .05) { c.o = to; c.ov = 0; } }
// how fast the bend that comes next can be taken by this kind of car
export function bendSpeed(c, T) { const u = c.dir * (4 + c.v * .9), a = Math.atan(slope(c.sx + u)), b = Math.atan(slope(c.sx + u + c.dir * 5)), k = Math.abs(b - a) / 5 * Math.cos(a); return Math.sqrt(T.lat / Math.max(k, .002)); }
const spring = (c, x, v, to, w, dt) => { c[v] = (c[v] || 0) + (w * w * (to - (c[x] || 0)) - .62 * w * (c[v] || 0)) * dt; c[x] = (c[x] || 0) + c[v] * dt; };
export function ride(c, T, dt, near) { // after the car has moved. near: worth looking at all four wheels
  const X = T.axle, ca = Math.cos(c.a), sa = Math.sin(c.a), v = c.hit ? c.vx * ca + c.vz * sa : c.v; c.spin = ((c.spin || 0) + v * dt / X.r) % 6.2831853; const loose = c.crane || c.roll || c.hop;
  if (!c.hit && c.v > .5 && dt > 0) { const k = clamp(wrap(c.a - (c.pa ?? c.a)) / (c.v * dt), -.16, .16); c.bow = (c.bow || 0) + (k - (c.bow || 0)) * (1 - Math.exp(-dt * 6)); } c.pa = c.a; c.kap = clamp((c.bow || 0) * 2.2, -.2, .2); // tyres slip a little, so the wheels turn further than the bend itself
  if (loose) { c.lean = c.dive = c.heave = c.warp = 0; c.lv = c.dv = c.hv = 0; c.py = undefined; return; }
  const at = (x, z) => height(c.x + ca * x - sa * z, c.z + sa * x + ca * z); let yf, yr, tilt = 0; c.warp = 0;
  if (near) { const a = at(X.front, X.z), b = at(X.front, -X.z), d = at(X.rear, X.z), e = at(X.rear, -X.z); yf = (a + b) / 2; yr = (d + e) / 2; tilt = (a + d - b - e) / 2 / (2 * X.z); c.warp = clamp((a - b - d + e) / 4, -.12, .12); } else { yf = at(X.front, 0); yr = at(X.rear, 0); }
  c.pz = Math.atan((yf - yr) / (X.front - X.rear)); c.px = -Math.atan(tilt); c.py = yr - X.rear * Math.tan(c.pz); // the plane the wheels stand on
  const s = Math.min(dt, .04), w = T.f * 6.283, ay = clamp(c.hit ? 0 : c.v * c.v * (c.bow || 0), -6, 6), q = c.hit ? 0 : Math.min(1, c.v / 9), u = c.sx * T.f; if (s > 0) { spring(c, 'lean', 'lv', -T.roll * ay + .006 * q * Math.sin(u * 1.13 + c.k), w, s); spring(c, 'dive', 'dv', T.dive * clamp(c.hit ? 0 : c.ax || 0, -9, 5), w, s); spring(c, 'heave', 'hv', .012 * q * (Math.sin(u * .9) + Math.sin(u * 2.3 + 1)), w * 1.15, s); }
  c.lean = clamp(c.lean, -.11, .11); c.dive = clamp(c.dive, -.07, .05);
}
