// The back of a truck with a living box: two benches, five and five, where DriverBro has its kitchen. Its windows are real openings, so whoever sits there is seen through them.
import * as THREE from 'three';
import { geo } from 'engine';
const { box, merge } = geo, W = '#b9b19c', F = '#4a4238', B = '#6a4f34', L = '#3b3f35';
// x0 x1: from the back wall to the front one. gap: the door, on the right. left right: the places along both benches. panes: the windows of each side
const ROOM = {
  hauler: { x0: -3.75, x1: .95, gap: [-1.95, -.92], up: 0, left: [-3.35, -2.45, -1.55, -.65, .25], right: [-3.4, -2.75, -2.1, -.45, .3], panes: [[-1, [[-3.4, -2.6], [-2.1, -1.3], [-.77, .17]]], [1, [[-3.38, -2.42], [-.53, .33]]]], lean: [[-3, -1], [-2.9, 1], [-1.7, -1], [-.1, 1], [-.3, -1]] },
};
export function fitCab(model, id) { // a truck: benches in the living box if it has one, otherwise the seats of the cab, and under a tarp nobody is seen
  if (id !== 'hauler') model.crew = CREW; if (model.parts.room) model.bench = id === 'hauler' ? benches(model, ROOM.hauler) : salon(model); else model.tarp = id === 'hxcargo';
  if (id === 'hauler') model.inCab = 1; /* the Mercedes: one beside the driver, ten in the box */ if (model.crew) model.inCab = model.bench || model.tarp ? 3 : 4;
}
// The cab of the 8x8 seats four: the driver, one beside him and two behind. On the crane truck, which has no other room, a fourth passenger squeezes in between those two
const CREW = [null, [2.54, -.50], [2.54, .50], [2.54, 0]];
export function seatOf(model, i) { // where passenger i sits, or null if nobody can see them there. bench: in the living box
  const s = model.lean, cab = model.inCab ?? (model.bench ? 0 : 99); if (i >= cab) { if (!model.bench) return null; const [x, z, a] = model.bench.place(i - cab); return { x, y: model.bench.seat, z, a, size: .92, lean: -.04, bench: true }; }
  if (!i) return { x: s.x, y: s.seat, z: s.z * .48, a: 0, size: .88, lean: -.10 }; if (model.crew) return { x: CREW[i][0], y: s.seat + .10, z: CREW[i][1], a: 0, size: .86, lean: -.06 };
  const j = i - 1; return { x: s.x - .88 * (1 + (j / 3 | 0)), y: s.seat, z: ((j % 3) - 1) * s.z * .52, a: 0, size: .88, lean: -.10 };
}
// The living box of the 8x8 is furnished by DriverBro: its dinette, its long bench, the seat at the front and the lower bunks hold twelve. By the windows first, left and right in turn
const Q = Math.PI / 2, SALON = [[-1.24, -.90, Math.PI], [-2.68, .90, -Q], [-2.62, -.90, 0], [.84, .88, Math.PI], [-4.15, -.62, Q], [-1.35, .90, -Q], [-1.24, -.42, Math.PI], [-4.15, .62, -Q], [-2.62, -.42, 0], [-2.02, .90, -Q], [-3.50, -.62, Q], [-3.50, .62, -Q]];
function salon(model) { return { seat: 1.225, up: .12, glow: night => { if (model.roomMat) model.roomMat.emissiveIntensity = .30 + 2.4 * night; }, place: i => SALON[i % 12], lean: [[-1.0, -1], [-2.58, 1], [-2.25, -1], null, [.71, 1], [-4.04, -1], [-1.28, 1], null, [-4.04, 1]] }; }
// cuts openings into a wall: every triangle that lies between z0 and z1 (either side) loses what is inside one of the windows [side, x0, x1, y0, y1]
function pierce(g, z0, z1, wins) {
  const names = ['position', 'normal', 'color'], at = names.map(n => g.attributes[n]), size = at.map(a => a.itemSize), W = size.reduce((a, b) => a + b, 0), n = at[0].count, out = names.map(() => []);
  const put = v => { let o = 0; for (let k = 0; k < 3; k++) { for (let j = 0; j < size[k]; j++) out[k].push(v[o + j]); o += size[k]; } }, fan = q => { for (let i = 1; i + 1 < q.length; i++) { put(q[0]); put(q[i]); put(q[i + 1]); } };
  const split = (q, axis, at, s) => { const a = [], b = []; for (let i = 0; i < q.length; i++) { const p = q[i], r = q[(i + 1) % q.length], u = (p[axis] - at) * s, w = (r[axis] - at) * s; (u > 0 ? a : b).push(p); if (u > 0 !== w > 0) { const k = u / (u - w), m = new Array(W); for (let j = 0; j < W; j++) m[j] = p[j] + (r[j] - p[j]) * k; a.push(m); b.push(m); } } return [a, b]; }; // [beyond the line, the rest]
  for (let t = 0; t < n; t += 3) {
    const q = [0, 1, 2].map(k => { const v = []; for (const a of at) for (let j = 0; j < a.itemSize; j++) v.push(a.array[(t + k) * a.itemSize + j]); return v; }), s = Math.sign(q[0][2]); let l = [q];
    if (q.every(v => v[2] * s > z0 && v[2] * s < z1)) for (const [side, x0, x1, y0, y1] of wins) { if (side !== s) continue; const keep = []; for (let c of l) { if (c.every(v => v[0] <= x0) || c.every(v => v[0] >= x1) || c.every(v => v[1] <= y0) || c.every(v => v[1] >= y1)) { keep.push(c); continue; } for (const [axis, at, d] of [[0, x0, -1], [0, x1, 1], [1, y0, -1], [1, y1, 1]]) { const [a, b] = split(c, axis, at, d); if (a.length > 2) keep.push(a); c = b; if (c.length < 3) break; } } l = keep; }
    l.forEach(fan);
  }
  names.forEach((k, i) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(out[i]), size[i]))); return g;
}
function openShell(q, wins) { // a part of DriverBro's truck; what it needs to be dented and repaired is taken anew
  const g = q.mesh.geometry; pierce(g, 1.16, 1.285, wins); g.setAttribute('aD', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1)); q.base = g.attributes.position.array.slice(); q.baseN = g.attributes.normal.array.slice(); delete q.box; }
function benches(model, { x0: X0, x1: X1, gap: [ga, gb], up, left, right, panes: PANES, lean }) {
  const FLOOR = 1.33 + up, Y0 = 2.25 + up - (up ? 0 : -.02), Y1 = Y0 + .5, half = left.length, all = left.map(x => [x, -.86, Math.PI / 2]).concat(right.map(x => [x, .86, -Math.PI / 2]));
  if (model.parts.room) model.parts.room.mesh.visible = false; const l = [box(X1 - X0, .04, 2.36, F, (X0 + X1) / 2, FLOOR, 0), box(X1 - X0, .04, 2.36, W, (X0 + X1) / 2, 3.05 + up, 0), box(.04, 1.7, 2.36, W, X0, 2.2 + up, 0), box(.04, 1.7, 2.36, W, X1, 2.2 + up, 0), box(X1 - X0, 1.7, .04, W, (X0 + X1) / 2, 2.2 + up, -1.19), box(ga - X0 - .05, 1.7, .04, W, (X0 + ga - .05) / 2, 2.2 + up, 1.19), box(X1 - gb - .02, 1.7, .04, W, (X1 + gb + .02) / 2, 2.2 + up, 1.19)];
  for (const [a, b, z] of [[X0, X1, -.92], [X0, ga, .92], [gb, X1, .92]]) { const s = Math.sign(z), m = (a + b) / 2, w = b - a - .06; l.push(box(w, .07, .46, B, m, 1.76 + up, z), box(w, .34, .05, B, m, 2.06 + up, s * 1.13), box(w, .38, .04, L, m, 1.54 + up, z - s * .16)); }
  l.push(box(.5, .05, .12, '#fff0c8', X0 + 1.55, 3.01 + up, 0), box(.5, .05, .12, '#fff0c8', X1 - 1.35, 3.01 + up, 0)); const wins = PANES.flatMap(([side, list]) => list.map(([a, b]) => [side, a, b, Y0, Y1])), lamp = new THREE.Mesh(pierce(merge(l), 1.10, 1.24, wins), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#5a4326', emissiveIntensity: .75 })); lamp.receiveShadow = true; model.body.add(lamp); openShell(model.parts.shell, wins);
  return { seat: 1.02 + up, glow: night => { lamp.material.emissiveIntensity = .75 + 1.5 * night; }, lean, up, wins, place: i => all[((i >> 1) + (i & 1) * half) % all.length] /* left, right, left, ... so that both benches fill evenly */ };
}
