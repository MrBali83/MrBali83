// The animals of the islands that are not camels. They walk with DriverBro's camel shader: legs with a knee, a head that nods, one draw call per kind.
import * as THREE from 'three';
import { geo } from 'engine';
const { box, rod, merge, paint, at } = geo, P = Math.PI;
const limb = (g, l, part, x = 0) => { const n = g.attributes.position.count, a = new Float32Array(n * 4), b = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a.set(l, i * 4); b[i * 3] = part; b[i * 3 + 1] = x; } g.setAttribute('aLeg', new THREE.BufferAttribute(a, 4)); g.setAttribute('aPart', new THREE.BufferAttribute(b, 3)); return g; }; // see life.js: which joint a piece hangs on
const ball = (r, c, x, y, z, sx = 1, sy = 1, sz = 1, d = 1) => paint(at(new THREE.IcosahedronGeometry(r, d).scale(sx, sy, sz), x, y, z), c);
// four legs, a trunk and a head. h: hip height, l: half the trunk, r: its thickness, neck: where the head sits [x, y], c d: fur above and on the legs
function beast({ h, l, r, neck, head, c, d, belly = c, leg = .05, hoof = '#2a211b', extra = () => [], onHead = () => [], tail }) {
  const [nx, ny] = neck, H = [l * .8, h + r * .3, .05, 0], out = [ball(r, c, 0, h + r * .25, 0, (l + r * .35) / r, 1, .82, 2), ball(r * .92, belly, 0, h + r * .10, 0, l / r, .95, .78, 2), ball(r * .98, c, l * .62, h + r * .30, 0, .95, 1.05, .86), ball(r * .98, c, -l * .62, h + r * .30, 0, .95, 1.02, .88), ...tail, ...extra()].map(g => limb(g, [0, 0, 0, 0], 0));
  out.push(...[rod([l * .72, h + r * .35, 0], [nx, ny, 0], head * 1.02, c, 8), ball(head, c, nx, ny, 0, 1.25, 1, .92), ball(head * .62, d, nx + head * 1.35, ny - head * .25, 0, 1.5, .85, .85), ball(head * .20, '#15100d', nx + head * 2.2, ny - head * .15, 0), ...[-1, 1].map(s => ball(head * .16, '#15100d', nx + head * .72, ny + head * .30, s * head * .74)), ...onHead(nx, ny, head)].map(g => limb(g, H, 7)));
  for (const x of [-l * .72, l * .72]) for (const s of [-1, 1]) { const a = s > 0 ? 0 : P, L = [h, h * .5, a + (x < 0 ? P / 2 : 0), a + (x < 0 ? P : 0)], z = s * r * .48; out.push(limb(rod([x, h * 1.05, z], [x, h * .48, z], leg * 1.35, c, 6), L, 5, x), limb(ball(leg * 1.6, c, x, h, z, 1.4, 1.7, .9), L, 5, x), limb(rod([x, h * .52, z], [x, .05, z], leg * .85, d, 6), L, 6, x), limb(box(leg * 2.6, .07, leg * 2.0, hoof, x + leg * .4, .035, z), L, 6, x)); }
  const g = merge(out), a = g.attributes.aPart; for (let i = 0; i < a.count; i++) a.setZ(i, h); return g;
}
const ears = (c, up, out, w = .035) => (x, y, r) => [-1, 1].map(s => rod([x - r * .3, y + r * .6, s * r * .5], [x - r * .5, y + r * .6 + up, s * (r * .5 + out)], w, c, 5));
function antlers(k, c) { return (x, y, r) => [-1, 1].flatMap(s => { const p = [[x - r * .2, y + r * .8, s * r * .4], [x - .16 * k, y + r + .22 * k, s * .20 * k], [x - .06 * k, y + r + .50 * k, s * .34 * k], [x + .10 * k, y + r + .68 * k, s * .30 * k]], l = []; for (let i = 0; i < 3; i++) l.push(rod(p[i], p[i + 1], .024 * k, c, 5)); for (const [i, e] of [[1, [.20, .16, .02]], [2, [-.16, .18, .06]], [2, [.20, .06, .04]]]) l.push(rod(p[i], [p[i][0] + e[0] * k, p[i][1] + e[1] * k, p[i][2] + s * e[2] * k], .018 * k, c, 5)); return l; }); }
const MAKE = {
  deer: () => beast({ h: .84, l: .52, r: .25, neck: [.92, 1.52], head: .115, c: '#9a5f33', d: '#7c4a28', belly: '#d9bd97', tail: [ball(.075, '#f3ead9', -.68, .98, 0, .8, 1.3, .8)], extra: () => [-1, 1].flatMap(s => [[-.35, 1.02], [-.12, 1.06], [.12, 1.03], [-.22, .92], [.02, .93], [.30, .97]].map(([x, y]) => ball(.028, '#f0dfc4', x, y, s * .195))), onHead: (x, y, r) => [...ears('#9a5f33', .10, .13)(x, y, r), ...antlers(.8, '#d8c6a4')(x, y, r)] }),
  boar: () => beast({ h: .46, l: .46, r: .29, neck: [.72, .60], head: .17, c: '#4a3a30', d: '#33271f', leg: .055, tail: [rod([-.60, .62, 0], [-.74, .46, 0], .018, '#33271f', 4)], extra: () => [box(.80, .10, .06, '#231a15', .10, .80, 0)], onHead: (x, y, r) => [...ears('#33271f', .09, .04, .04)(x, y, r), ...[-1, 1].map(s => rod([x + r * 1.5, y - r * .5, s * r * .45], [x + r * 1.75, y - r * .05, s * r * .62], .016, '#efe6cf', 5)), ball(r * .42, '#7a5a4c', x + r * 2.15, y - r * .25, 0, .5, 1, 1)] }),
  reindeer: () => beast({ h: .82, l: .58, r: .30, neck: [1.0, 1.38], head: .135, c: '#8d7f72', d: '#5d5047', belly: '#cfc6ba', leg: .058, tail: [ball(.08, '#f4f1ea', -.76, 1.0, 0, .8, 1.2, .8)], extra: () => [ball(.21, '#e9e4da', .70, 1.12, 0, 1, 1.25, .92)], onHead: (x, y, r) => [...ears('#8d7f72', .06, .12)(x, y, r), ...antlers(1.25, '#b7a68a')(x, y, r)] }),
  fox: () => beast({ h: .34, l: .30, r: .135, neck: [.46, .56], head: .095, c: '#f2f3f4', d: '#d9dde0', leg: .030, hoof: '#9ba3a8', tail: [rod([-.36, .40, 0], [-.70, .34, 0], .075, '#f2f3f4', 7), ball(.095, '#ffffff', -.74, .33, 0, 1.5, 1, 1)], onHead: ears('#c4cbd0', .10, .02, .035) }),
  dog: () => beast({ h: .44, l: .36, r: .165, neck: [.58, .76], head: .115, c: '#ffffff', d: '#c9c4bc', leg: .036, tail: [rod([-.44, .54, 0], [-.70, .80, 0], .030, '#ffffff', 6)], onHead: ears('#8f867a', .09, .03, .040), extra: () => [rod([.42, .56, 0], [.47, .63, 0], .128, '#b3231c', 10)] }), // each one brings its own fur colour
};
const FUR = [[.62, .42, .24], [.22, .19, .17], [.80, .66, .46], [.70, .70, .70]], WHITE = [1, 1, 1];
// near: how close a zombie must get, room: its width for walls and cars, steps: per metre, lie: height of a dead one's middle
export const ANIMALS = {
  camel: { name: 'camel', size: .95, life: 160, near: 1.6, room: .9, walk: 1, flee: 6.4, steps: .95, stride: .30, lie: .5 },
  deer: { name: 'deer', size: 1, life: 70, near: 1.1, room: .5, walk: 1, flee: 7.4, steps: 1.9, stride: .36, lie: .2, cap: 8 },
  boar: { name: 'wild boar', size: 1, life: 130, near: 1.1, room: .5, walk: .9, flee: 5.6, steps: 3.2, stride: .34, lie: .24, cap: 8 },
  reindeer: { name: 'reindeer', size: 1.05, life: 110, near: 1.2, room: .55, walk: .9, flee: 6.6, steps: 1.9, stride: .34, lie: .24, cap: 8 },
  fox: { name: 'snow fox', size: 1, life: 40, near: .9, room: .3, walk: 1.1, flee: 6.2, steps: 4.2, stride: .38, lie: .1, cap: 8 },
  dog: { name: 'dog', size: 1, life: 55, near: .95, room: .35, walk: 1.2, flee: 6.4, steps: 3.4, stride: .38, lie: .13, cap: 8, fur: 1 },
};
export const LIVES = [['camel'], ['camel'], ['deer', 'boar'], ['reindeer', 'fox'], ['dog'], ['dog']], MANY = [3, 5, 6, 4, 3, 4]; // who lives on which island, and how many
export const furOf = (k, id) => { if (!ANIMALS[k].fur) return WHITE; let h = 7; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return FUR[h % FUR.length]; }; // the same on every phone
export function animals(scene, like) { // like: DriverBro's camels, for their shader
  const out = {}; for (const k in MAKE) { const n = ANIMALS[k].cap, m = out[k] = new THREE.InstancedMesh(MAKE[k](), like.material, n); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); m.geometry.setAttribute('aStep', m.step = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.count = 0; m.visible = false; scene.add(m); } return out;
}
