// What a scrapyard is made of. Every piece is a small coloured shape, so that hundreds of them merge into a few draw calls.
import * as THREE from 'three';
import { geo } from 'engine';
const { box, cyl, prism, rod, merge, paint, at } = geo, H = Math.PI / 2;
export const seeded = s => () => (s = s * 16807 % 2147483647) / 2147483647;
export const shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
export const DARK = '#15171a', STEEL = '#767d80', RUST = '#7b3a1d', CONC = '#8b877e', HAZ = '#d9a21c';
const tris = (P, c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return paint(g, c); };
const quad = (P, a, b, c, d) => P.push(...a, ...b, ...c, ...a, ...c, ...d);

/* ---------- containers ---------- */
export function sheet(L, h, n, d, c) { // corrugated steel, L long along x, standing, its outside towards +z
  const P = [], w = L / n, q = [[0, 0], [.32, 0], [.5, d], [.82, d], [1, 0]]; for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const [u, a] = q[k], [v, b] = q[k + 1], x0 = -L / 2 + (i + u) * w, x1 = -L / 2 + (i + v) * w; quad(P, [x0, 0, -a], [x1, 0, -b], [x1, h, -b], [x0, h, -a]); } return tris(P, c);
}
const NOTE = ['#e9e4d6', '#d8d2c2'];
export function container(L, c, seed = 1) { // 2.44 wide, 2.6 high, the doors at +x
  const r = seeded(seed * 7919 + 13), W = 2.44, h = 2.6, l = [], d = shade(c, .72), n = Math.round(L / .52);
  for (const s of [1, -1]) { const g = sheet(L - .2, h - .3, n, .07, c); if (s < 0) g.rotateY(Math.PI); g.translate(0, .16, s * (W / 2 - .015)); l.push(g, box(L, .16, .12, d, 0, .08, s * (W / 2 - .06)), box(L, .13, .10, d, 0, h - .065, s * (W / 2 - .05))); for (const e of [1, -1]) l.push(box(.16, h, .16, d, e * (L / 2 - .08), h / 2, s * (W / 2 - .08)), box(.18, .13, .18, '#3b3a38', e * (L / 2 - .08), .06, s * (W / 2 - .08)), box(.18, .12, .18, '#3b3a38', e * (L / 2 - .08), h - .05, s * (W / 2 - .08))); }
  { const g = sheet(L - .2, W - .16, Math.round(L / 1.05), .035, shade(c, .92)); g.rotateX(-H); g.translate(0, h - .035, W / 2 - .08); l.push(g); }
  { const g = sheet(W - .2, h - .3, 5, .06, c); g.rotateY(-H); g.translate(-L / 2 + .03, .16, 0); l.push(g); } // the closed end
  for (const s of [1, -1]) { l.push(box(.05, h - .3, W / 2 - .12, shade(c, .95), L / 2 - .05, h / 2, s * (W / 4 - .03))); for (const z of [.22, .82]) l.push(cyl(.024, .024, h - .16, '#a9adab', L / 2 + .005, h / 2, s * z, 0, 0, 0, 5), box(.04, .07, .26, '#a9adab', L / 2 + .02, .95 + z * .2, s * z)); for (const y of [.5, 1.3, 2.1]) l.push(box(.03, .06, .16, d, L / 2, y, s * (W / 2 - .16))); }
  l.push(box(.02, .20, .62, NOTE[r() * 2 | 0], L / 2 - .015, 2.05, .56), box(.02, .10, .40, NOTE[0], L / 2 - .015, 1.75, .56)); for (const s of [1, -1]) if (r() < .7) l.push(box(1.5 + r(), .30, .02, NOTE[0], (r() - .5) * L * .4, 1.95, s * (W / 2 + .003)));
  return l;
}
/* ---------- cars that went through the press: flat, crumpled, without glass ---------- */
export function pancake(seed, tall = .72, far = false) { // white where the paint is, so that every one gets its own colour
  const g0 = new THREE.BoxGeometry(4.25, 1, 1.72, far ? 6 : 8, far ? 1 : 3, far ? 1 : 2), g = g0.toNonIndexed(), p = g.attributes.position, col = new Float32Array(p.count * 3), r = seeded(seed * 977 + 5), a = r() * 9, b = r() * 9, roof = [.52, .60, .74, 1, 1.0, .96, .70, .58, .46], k = new THREE.Color();
  const bend = (x, y, z) => { const i = Math.min(7, Math.max(0, (x / 4.25 + .5) * 8)), f = i - Math.floor(i), t = roof[Math.floor(i)] * (1 - f) + roof[Math.min(8, Math.floor(i) + 1)] * f, n = Math.sin(x * 3.1 + a) * Math.sin(z * 4.3 + b) * .10 + Math.sin(x * 7.7 + z * 5 + b) * .05; const Y = (y + .5) * tall * (.55 + .45 * t) * (1 + n * 1.6) + .05; return [x + .10 * Math.sin(z * 3 + y * 5 + a), Y, z * (1 + .07 * Math.sin(x * 2.3 + y * 6 + b)) * (y > .1 && Math.abs(x) < 1.3 ? .86 : 1)]; };
  for (let i = 0; i < p.count; i += 3) { let x = 0, y = 0, z = 0; for (let j = 0; j < 3; j++) { x += p.getX(i + j) / 3; y += p.getY(i + j) / 3; z += p.getZ(i + j) / 3; } const glass = Math.abs(x) < 1.35 && y > .06 && y < .40 && Math.abs(z) > .8, under = y < -.45, side = y < -.17 && !far; k.set(glass || under ? '#14161a' : side ? '#8f8b85' : '#ffffff').multiplyScalar(glass || under ? 1 : .78 + .3 * r()); if (!glass && !under && r() < .20) k.set('#7a4a30'); for (let j = 0; j < 3; j++) k.toArray(col, (i + j) * 3); }
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...bend(p.getX(i), p.getY(i), p.getZ(i))); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv'); g.computeVertexNormals(); if (far) return g;
  const l = [g]; for (const x of [-1.3, 1.32]) for (const s of [-1, 1]) if (r() < .72) l.push(cyl(.27, .27, .16, '#1b1c1e', x + r() * .1, .24, s * .84, H + (r() - .5) * .5, 0, (r() - .5) * .3, 8), cyl(.15, .15, .17, '#6f7274', x, .24, s * .85, H + (r() - .5) * .4, 0, 0, 5)); l.push(box(.08, .14, 1.5, '#5c5f61', 2.14, .30, 0, 0, (r() - .5) * .2, (r() - .5) * .3), box(.08, .12, 1.4, '#4a4c4e', -2.13, .32, 0, 0, (r() - .5) * .2, 0)); return merge(l);
}
export const cube = seed => { // and one that went through it twice
  const g = new THREE.BoxGeometry(1.5, 1.15, 1.2, 4, 3, 3).toNonIndexed(), p = g.attributes.position, col = new Float32Array(p.count * 3), r = seeded(seed * 331 + 7), a = r() * 9, k = new THREE.Color(); for (let i = 0; i < p.count; i += 3) { const v = r(); k.set(v < .5 ? '#ffffff' : v < .68 ? '#8a5a3c' : v < .84 ? '#4a4c50' : '#c9c6bd').multiplyScalar(.6 + .45 * r()); for (let j = 0; j < 3; j++) k.toArray(col, (i + j) * 3); }
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = .07 * Math.sin(x * 6 + z * 5 + a) + .05 * Math.sin(y * 9 + x * 4); p.setXYZ(i, x * (1 + n), y * (1 + n) + .58, z * (1 - n)); } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv'); g.computeVertexNormals(); return g;
};
/* ---------- tyres, drums, crates ---------- */
export const tyreGeo = (r = .34, w = .24) => { const l = [], P = [[r * .62, .42], [r * .72, .5], [r * .95, .5], [r, .36], [r, -.36], [r * .95, -.5], [r * .72, -.5], [r * .62, -.42]].map(([q, y]) => new THREE.Vector2(q, y * w)); P.push(P[0].clone()); const g = new THREE.LatheGeometry(P.reverse(), 14); l.push(paint(g, '#232427')); return merge(l); }; // lies flat, its middle at 0
export function drumGeo(c, band) { const l = [cyl(.29, .29, .86, c, 0, .44, 0, 0, 0, 0, 14)]; for (const y of [.03, .30, .58, .86]) l.push(cyl(.305, .305, .035, shade(c, .82), 0, y, 0, 0, 0, 0, 14)); l.push(cyl(.05, .05, .03, '#8c9093', .15, .885, 0, 0, 0, 0, 7)); if (band) l.push(cyl(.297, .297, .22, band, 0, .44, 0, 0, 0, 0, 14)); return merge(l); }
export const crateGeo = () => { const l = [box(.86, .72, .72, '#8a6236', 0, .38, 0)]; for (const s of [-1, 1]) { for (const y of [.07, .69]) l.push(box(.92, .10, .05, '#6d4a26', 0, y, s * .375), box(.05, .10, .76, '#6d4a26', s * .445, y, 0)); for (const x of [-.42, .42]) l.push(box(.09, .72, .05, '#6d4a26', x, .38, s * .375)); l.push(box(.95, .08, .045, '#6d4a26', 0, .38, s * .38, 0, 0, .66)); } return merge(l); };
/* ---------- a heap: a rusty hill with parts of cars sticking out ---------- */
const PARTS = ['#7a3a22', '#5d6467', '#8a3622', '#35505f', '#6b4a2a', '#a8a294', '#3e4446', '#6e3a22', '#7c7f7e', '#4b5a48', '#5a2f1c', '#94702c'];
export function heap(r, h, seed, n = 90) {
  const R = seeded(seed * 613 + 3), g = new THREE.SphereGeometry(1, 22, 8, 0, Math.PI * 2, 0, H).toNonIndexed(), p = g.attributes.position, col = new Float32Array(p.count * 3), k = new THREE.Color(), a = R() * 9, up = v => (1 - v * v) ** .8; const lift = (x, z) => { const d = Math.min(1, Math.hypot(x, z)), q = 1 + .18 * Math.sin(x * 5 + a) * Math.sin(z * 6 + a); return h * up(d) * q; };
  for (let i = 0; i < p.count; i += 3) { k.set(['#4a2718', '#55301d', '#3b2117', '#47413a', '#33291f'][R() * 5 | 0]).multiplyScalar(.6 + .5 * R()); for (let j = 0; j < 3; j++) k.toArray(col, (i + j) * 3); } for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setXYZ(i, x * r, lift(x, z) - .1, z * r); } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv'); g.computeVertexNormals();
  const l = [g]; for (let i = 0; i < n; i++) { const d = Math.sqrt(R()) * .92, q = R() * 6.28, x = Math.cos(q) * d, z = Math.sin(q) * d, y = lift(x, z), c = PARTS[R() * PARTS.length | 0], t = R(), e = [R() * 6, R() * 6, R() * 6]; l.push(t < .34 ? box(.35 + R() * R() * 1.5, .05, .25 + R() * .6, c, x * r, y + .05, z * r, e[0] * .2, e[1], e[2] * .2) : t < .50 ? cyl(.07, .07, 1.2 + R() * 1.8, shade(c, .8), x * r, y + .15, z * r, e[0], e[1], e[2], 6) : t < .66 ? at(tyreGeo(), x * r, y + .08, z * r, e[0] * .3, e[1], e[2] * .3) : t < .84 ? box(.25 + R() * .45, .2 + R() * .35, .25 + R() * .4, c, x * r, y + .1, z * r, ...e) : box(.9 + R() * 1.2, .08, .08, '#6d7274', x * r, y + .2, z * r, ...e)); } return merge(l);
}
/* ---------- lattice work: masts, jibs, trusses ---------- */
export function lattice(L, w, h, n, c, t = .06) { // along x from 0 to L, w wide (z), h high (y), its lower edge at y = 0
  const l = [], x = i => L * i / n; for (const y of [0, h]) for (const z of w ? [-w / 2, w / 2] : [0]) l.push(box(L, t * 1.7, t * 1.7, c, L / 2, y, z)); const R4 = (a, b) => l.push(rod(a, b, t * .62, shade(c, .9), 4));
  for (let i = 0; i < n; i++) for (const z of w ? [-w / 2, w / 2] : [0]) { R4([x(i), i % 2 ? h : 0, z], [x(i + 1), i % 2 ? 0 : h, z]); R4([x(i + 1), 0, z], [x(i + 1), h, z]); } if (w) for (let i = 0; i <= n; i++) for (const y of [0, h]) R4([x(i), y, -w / 2], [x(Math.min(n, i + (i % 2 ? 0 : 1))), y, w / 2]); return l;
}
/* ---------- concrete barriers ---------- */
export const barrier = (L = 3, c = CONC) => [at(prism([[-.38, 0], [.38, 0], [.36, .18], [.16, .42], [.11, .95], [-.11, .95], [-.16, .42], [-.36, .18]], L - .04, c, .02), 0, 0, 0, 0, H, 0)];
/* ---------- an old bus ---------- */
export function bus(c, seed) {
  const r = seeded(seed * 71 + 9), l = [at(prism([[-5.6, .45], [5.6, .45], [5.75, 1.1], [5.6, 2.75], [5.3, 3.0], [-5.4, 3.0], [-5.65, 2.8]], 2.4, c, .10), 0, 0, 0), box(11.0, .12, 2.46, shade(c, .55), 0, 1.18, 0), box(11.2, .22, 2.3, '#24211f', 0, .42, 0)]; for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) l.push(box(1.22, .82, .04, r() < .3 ? '#050607' : '#1c2a30', -4.5 + i * 1.42, 2.02, s * 1.195)); if (s > 0) l.push(box(.95, 2.0, .05, '#10151a', 4.95, 1.55, s * 1.19)); for (const x of [-3.4, 3.6]) l.push(cyl(.50, .50, .30, '#17181a', x, .40, s * 1.08, H, 0, 0, 14), cyl(.26, .26, .32, '#8b7a63', x, .40, s * 1.09, H, 0, 0, 9)); }
  l.push(box(.05, 1.15, 2.0, '#1a272d', 5.70, 2.0, 0, 0, 0, .09), box(.06, .30, 1.3, '#0f1113', 5.66, 2.78, 0), box(.06, .9, 1.9, '#141c20', -5.64, 2.05, 0)); for (const s of [-1, 1]) l.push(cyl(.13, .13, .06, '#c9c2ae', 5.73, .92, s * .85, 0, 0, H, 10), box(.05, .3, .18, '#7d1712', -5.66, 1.0, s * .95)); for (let i = 0; i < 9; i++) l.push(box(.3 + r() * 1.5, .3 + r() * .5, .02, r() < .5 ? RUST : shade(c, .6), -5 + r() * 10, .6 + r() * .5, (r() < .5 ? -1 : 1) * 1.212)); return l;
}
/* ---------- the body of an old plane, lying on its belly: one can drive through it ---------- */
export function hull(L, R, y, { taper: T = 0, seed = 1, stripe = '#b3261c' } = {}) { // along x from 0 to L
  const r = seeded(seed * 97 + 11), N = 28, M = Math.max(4, Math.round(L / 1.25)), P = [], K = [], G = [], l = [], k = new THREE.Color(); const at2 = (i, j, q) => { const u = i / M, s = 1 - T * u * u, a = -H + j / N * Math.PI * 2; return [L * u, y + Math.sin(a) * q * s + T * u * u * R * .7, Math.cos(a) * q * s]; }, nor = (j, d) => { const a = -H + j / N * Math.PI * 2; return [0, Math.sin(a) * d, Math.cos(a) * d]; };
  const face = (i, j, q, d, c) => { const A = [i, j], B = [i, j + 1], C = [i + 1, j + 1], D = [i + 1, j]; for (const [a, b] of d > 0 ? [A, C, B, A, D, C] : [A, B, C, A, C, D]) { P.push(...at2(a, b, q)); G.push(...nor(b, d)); K.push(c.r, c.g, c.b); } };
  for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const h = Math.sin(-H + (j + .5) / N * Math.PI * 2); if (r() < .028 && h > .2) continue; /* a sheet is missing */ k.set(Math.abs(h - .04) < .13 ? stripe : h < -.35 ? '#85898b' : '#d6d3ca').multiplyScalar(.93 + .07 * r()); face(i, j, R, 1, k); k.set(i % 2 ? '#5a6656' : '#4c564b').multiplyScalar(.85 + .15 * r()); face(i, j, R - .10, -1, k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(G, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); l.push(g);
  for (const e of [0, M]) { const Q = []; for (let j = 0; j < N; j++) { const A = at2(e, j, R), B = at2(e, j + 1, R), a = at2(e, j, R - .10), b = at2(e, j + 1, R - .10); e ? quad(Q, A, a, b, B) : quad(Q, A, B, b, a); } l.push(tris(Q, '#8f938f')); } // the torn edge shows bare metal
  const q = R + .006; for (let i = 1; i < M; i++) { const u = i / M, s = 1 - T * u * u; l.push(at(paint(new THREE.TorusGeometry(q * s, .012, 3, 28), '#8b8d8b'), L * u, y + T * u * u * R * .7, 0, 0, H, 0)); } // seams
  const win = .30, zz = Math.sqrt(1 - win * win); for (let x = 1.1; x < L * (1 - T * .5) - .8; x += .95) for (const e of [-1, 1]) if (r() < .92) { const u = x / L, s = (1 - T * u * u) * R, Y = y + T * u * u * R * .7; l.push(box(.34, .46, .04, '#b9b7ae', x, Y + s * win, e * (s * zz + .004), e * -.30, 0, 0), box(.27, .38, .05, '#11181c', x, Y + s * win, e * (s * zz + .008), e * -.30, 0, 0)); } return l;
}
export { quad, tris };
