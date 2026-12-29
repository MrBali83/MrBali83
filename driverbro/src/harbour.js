import * as THREE from 'three';
import { box, cyl, taper, rod, merge, paint, at } from './engine/geo.js';
import { HARB, harbK, harbX, harbZ, harbNear, RH } from './terrain.js';
import { glowMat, lit, red } from './town.js';
// The international harbour: two car ferries at the quay, one for each of our other games. The player drives up the ramp, parks in the marked place on the
// deck and the ship takes him to that game. Everything is measured from the middle of the quay's edge: x along the coast, y up from the concrete, z inland, so the ships lie at negative z.
const PI = Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const DECK = 1.3, STERN = -3, RAMP = 13.2, HALF = 5, IN = 9.6, END = -86, ROOF = 7.5, TOP = 15.4, TIP = -124; // the car deck, where the ship begins, its ramp (length, half its width), the hall of the car deck (half its width, its far end, its ceiling), the weather deck, the bow
export const PARK = { z0: -28, z1: -46, w: 3.1 }; // the marked place on the car deck
// app: how the phone calls the game the ship leads to (see Bridge in MainActivity.java). open: whether that game exists yet
export const SHIPS = [
  { id: 'zombie', game: 'zombieland', app: 'zombie', name: 'ZombieLand', side: -1, open: true, hull: '#2f5e49', band: '#7fbf3a', deck: '#39463f', ink: '#a8f05a', back: '#16221d' },
  { id: 'scrap', game: 'scrapland', app: 'scrap', name: 'ScrapLand', side: 1, open: true, hull: '#a8502a', band: '#e8c23a', deck: '#5b5048', ink: '#ffd257', back: '#3a2016' },
];

// Ships are seen from further away than anything else here: the haze takes them later. shine: how much a room below deck glows by itself, because its many lamps are only painted on
const later = (m, shine = 0) => { const was = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { if (was) was.call(m, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', '#ifdef USE_FOG\n gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,.80*smoothstep(fogNear*1.8,fogFar*2.5,vFogDepth));\n#endif'); if (shine) sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n if(vColor.r<1.5) totalEmissiveRadiance+=vColor.rgb*${shine.toFixed(2)};`); }; const key = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : () => ''; m.customProgramCacheKey = () => key() + 'harbour' + shine; return m; };

/* ---------- signs: one picture for all of them ---------- */
const ROWS = [['ZOMBIELAND', SHIPS[0]], ['SCRAPLAND', SHIPS[1]], ['DRIVERLAND HARBOUR', { ink: '#ffb648', back: '#1d2a33' }], ['INTERNATIONAL CAR FERRIES', { ink: '#ffffff', back: '#1d2a33' }]];
function sheet() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  ROWS.forEach(([t, k], i) => { g.fillStyle = k.ink; g.font = '700 104px "Saira Condensed",sans-serif'; g.fillText(t, 512, i * 128 + 70, 960); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return later(new THREE.MeshLambertMaterial({ map: t, alphaTest: .45, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .42 }));
}
const sign = (row, w, h, x, y, z, ry = 0) => { const g = new THREE.PlaneGeometry(w, h).toNonIndexed(), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, 1 - (row + 1 - u.getY(i)) / 4); return at(g, x, y, z, 0, ry, 0); };

/* ---------- small things ---------- */
const PAINTS = ['#c9ccd0', '#8d2f27', '#2d4f7c', '#e6e2d8', '#3b3f45', '#c98a2b', '#4f6b52', '#707880'];
function cargo(x, y, z, c, a = 0, van = false) { // a waiting car, very simple: there are dozens
  const l = van ? [box(4.9, 1.75, 1.9, c, -.1, 1.25, 0), taper([1.9, 2.75, .93, .45], [1.9, 2.3, .85, 1.6], c), box(.6, .55, 1.7, '#151b20', 2.1, 1.65, 0)] : [box(4.3, .62, 1.76, c, 0, .62, 0), taper([-1.7, 1.1, .82, .9], [-1.2, .45, .68, 1.45], '#151b20'), box(1.6, .06, 1.34, c, -.38, 1.47, 0)];
  for (const u of [-1.35, 1.4]) for (const s of [-1, 1]) l.push(cyl(.32, .32, .22, '#141416', u, .32, s * .8, PI / 2, 0, 0, 10)); return l.map(g => at(g, x, y, z, 0, a, 0));
}
function container(x, y, z, c, a = 0) { const l = [box(12.2, 2.6, 2.44, c, 0, 1.3, 0)]; for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) l.push(box(.5, 2.2, .06, c, -5.4 + i * 1.35, 1.3, s * 1.24)); l.push(box(12.3, .16, .12, '#2b2e32', 0, .08, s * 1.2), box(12.3, .16, .12, '#2b2e32', 0, 2.56, s * 1.2)); } l.push(box(.08, 2.2, .1, '#d8d8d4', 6.12, 1.3, .3), box(.08, 2.2, .1, '#d8d8d4', 6.12, 1.3, -.3)); return l.map(g => at(g, x, y, z, 0, a, 0)); }
const mast = (x, z) => [cyl(.16, .28, 17, '#8b9297', x, 8.5, z), box(3.4, .3, .5, '#5d656b', x, 17, z), ...[-1.2, 0, 1.2].map(u => lit(box(.9, .2, .7, '#ffffff', x + u, 16.8, z))), cyl(.55, .6, .7, '#c9b13a', x, .35, z)];

/* ---------- the quay ---------- */
const BOX = [['#a63d2f', '#2f5f86', '#3f7a52', '#c98a2b', '#8b9196', '#5a3f6b']][0];
const QC = []; // what a car bumps into on the quay: [x, z, half x, half z, height]
const kerb = (l, a, b, z) => { const w = b - a; l.push(taper([-w / 2, w / 2, .32, 0], [-w / 2, w / 2, .14, .85], '#b9b4a8').translate((a + b) / 2, 0, z), box(w, .12, .30, '#d9a52a', (a + b) / 2, .86, z)); QC.push([(a + b) / 2, z, w / 2, .3, .9]); };
function quay() {
  const l = [box(HARB.W * 2 + 3, 7.4, 1.5, '#8a857a', 0, -3.67, -.42), box(HARB.W * 2 + 3, .16, .5, '#6b675f', 0, .02, -.9)], S = HARB.S;
  for (let i = -18; i <= 18; i++) l.push(cyl(.75, .75, .55, '#1b1b1d', i * 6.1, -1.0, -1.42, PI / 2, 0, 0, 12), cyl(.34, .34, .58, '#4a4a4c', i * 6.1, -1.0, -1.42, PI / 2, 0, 0, 8)); // tyres as fenders
  for (const [a, b] of [[-HARB.W, -S - 6.4], [-S + 6.4, S - 6.4], [S + 6.4, HARB.W]]) kerb(l, a, b, 1.1);
  for (const s of [-1, 1]) { for (const u of [-15, -9.5, 9.5, 15]) { const x = s * S + u; l.push(cyl(.28, .36, .8, '#2b2f33', x, .4, 2.2, 0, 0, 0, 10), cyl(.5, .5, .2, '#d9a52a', x, .85, 2.2, 0, 0, 0, 10)); QC.push([x, 2.2, .45, .45, 1]); } // bollards
    for (const u of [-1, 1]) { const x = s * S + u * 6.9; l.push(box(.5, 7.4, .5, '#4d565d', x, 3.7, 14), box(.9, .5, .9, '#d9a52a', x, .25, 14)); QC.push([x, 14, .5, .5, 7]); } l.push(box(14.4, .4, .4, '#4d565d', s * S, 7.2, 14), box(13.2, 1.9, .25, '#1d2a33', s * S, 8.4, 14)); // the arch over each lane
    l.push(...mast(s * 24, 30), ...mast(s * 76, 30), ...mast(s * 24, 60)); QC.push([s * 24, 30, .6, .6, 9], [s * 76, 30, .6, .6, 9], [s * 24, 60, .6, .6, 9]); }
  // containers on the right, stacked
  [[84, 36, 3], [97, 36, 2], [84, 39, 2], [97, 39, 3], [84, 50, 2], [97, 50, 3], [97, 53, 1], [70, 53, 2]].forEach(([x, z, n], i) => { for (let k = 0; k < n; k++) l.push(...container(x, k * 2.62, z, BOX[(i * 2 + k * 5) % 6])); QC.push([x, z, 6.2, 1.3, n * 2.6]); });
  // the warehouse on the left: three doors, one of them open
  { const x = -86, z = 50; l.push(box(40, 7, 18, '#b9b2a2', x, 3.5, z), taper([-20.4, 20.4, 9.4, 7], [-20.4, 20.4, .6, 10.2], '#6f787d').translate(x, 0, z), box(40.2, 1, 18.2, '#2f5f6b', x, .5, z)); for (const u of [-12, 0, 12]) { l.push(box(7, 5.2, .2, u ? '#8e979c' : '#15181b', x + u, 2.6, z - 9.05), box(7.6, .3, .4, '#e0b23a', x + u, 5.4, z - 9.1), lit(box(1.6, .16, .3, '#ffffff', x + u, 6.1, z - 9.3))); for (let i = 1; u && i < 6; i++) l.push(box(7, .06, .24, '#6b7479', x + u, i * .86, z - 9.08)); } for (let i = 0; i < 8; i++) l.push(lit(box(2.6, .9, .1, '#ffffff', x - 16 + i * 4.6, 6.2, z + 9.03))); QC.push([x, z, 20, 9, 8]); }
  // the terminal: glass front towards the ships
  { const x = 38, z = 57; l.push(box(24, 7, 9, '#e4dfd2', x, 3.5, z), box(25, .4, 10.4, '#2f3b44', x, 7.1, z), box(25, .3, 11.4, '#2f3b44', x, 3.5, z - .6), box(10, .1, 3.4, '#c9c2b2', x, .06, z - 6)); for (const y of [1.8, 5.3]) for (let i = 0; i < 8; i++) l.push(lit(box(2.5, 2.4, .12, '#ffffff', x - 10.1 + i * 2.9, y, z - 4.5))); for (let i = 0; i < 5; i++) l.push(lit(box(2.4, 1.6, .12, '#ffffff', x - 9 + i * 4.5, 5.2, z + 4.5))); l.push(rod([x + 9, 7.2, z], [x + 9, 12, z], .07, '#55585e'), red(box(.3, .3, .3, '#ffffff', x + 9, 12.1, z))); QC.push([x, z, 12.2, 4.7, 8]); }
  // the gate at the road: two houses, raised barriers, a beam with the name
  for (const s of [-1, 1]) { const x = s * 11.6; l.push(box(2.4, 2.9, 3.4, '#e4dfd2', x, 1.45, 62), box(2.9, .25, 4, '#2f3b44', x, 3, 62), lit(box(.1, 1.1, 2.2, '#ffffff', x - s * 1.22, 1.8, 62)), lit(box(1.5, 1.1, .1, '#ffffff', x, 1.8, 60.28)), box(.7, 8, .7, '#4d565d', s * 14, 4, 65)); QC.push([x, 62, 1.3, 1.8, 3], [s * 14, 65, .5, .5, 8]);
    l.push(box(.4, 1.1, .4, '#d9a52a', s * 9.6, .55, 62)); for (let i = 0; i < 6; i++) l.push(box(.12, 1.1, .12, i % 2 ? '#e8e4da' : '#b8352a', s * 9.6 - s * .1 * i, 1.6 + i * 1.08, 62, 0, 0, s * .09)); QC.push([s * 9.6, 62, .3, .3, 1.2]);
    const a = 14.6, b = HARB.W, n = 32; for (let i = 0; i <= n; i++) l.push(rod([s * (a + (b - a) * i / n), 0, 65.4], [s * (a + (b - a) * i / n), 2.3, 65.4], .045, '#8b9297', 4)); for (const y of [.15, .8, 1.5, 2.2]) l.push(box(b - a, .05, .05, '#9aa1a5', s * (a + b) / 2, y, 65.4)); QC.push([s * (a + b) / 2, 65.4, (b - a) / 2, .2, 2.3]); // the fence
    for (let i = 0; i < 20; i++) l.push(rod([s * b, 0, 2 + i * 3.3], [s * b, 2.3, 2 + i * 3.3], .045, '#8b9297', 4)); for (const y of [.15, .8, 1.5, 2.2]) l.push(box(.05, .05, 63, '#9aa1a5', s * b, y, 33.6)); QC.push([s * b, 33.6, .2, 32, 2.3]); }
  l.push(box(28.6, .5, .5, '#4d565d', 0, 7.8, 65), box(24, 1.7, .3, '#1d2a33', 0, 6.7, 65));
  // a forklift, pallets, barrels
  l.push(box(2.1, .9, 1.2, '#d9902a', -66, .75, 40), box(.1, 2.6, 1.0, '#33373b', -64.9, 1.5, 40), box(1.2, .08, .16, '#33373b', -64.3, .2, 39.7), box(1.2, .08, .16, '#33373b', -64.3, .2, 40.3), rod([-66.8, 1.2, 39.5], [-66.8, 2.3, 39.5], .05, '#33373b'), rod([-66.8, 1.2, 40.5], [-66.8, 2.3, 40.5], .05, '#33373b'), box(1.4, .07, 1.2, '#33373b', -66.4, 2.3, 40), ...[-66.8, -65.3].flatMap(x => [39.5, 40.5].map(z => cyl(.34, .34, .25, '#17181a', x, .34, z, PI / 2, 0, 0, 12)))); QC.push([-65.8, 40, 1.4, .7, 2]);
  for (let i = 0; i < 5; i++) l.push(cyl(.32, .32, .95, i % 2 ? '#2f6f78' : '#b5442b', 62 + i * .8, .48, 60 + (i % 2) * .5, 0, 0, 0, 12)); QC.push([63.6, 60.2, 2, .6, 1]);
  for (const x of [0, -99, 99]) for (const s of [-1, 1]) for (const z of [5.5, 21]) QC.push([x + s * 8.5, z, .8, .9, 9]);
  return merge(l);
}
function crane() { // a container bridge: its arm reaches out over the water
  const l = [], c = '#2f6fa3', w = '#e4e6e6'; for (const s of [-1, 1]) { const x = s * 8.5; for (const z of [5.5, 21]) l.push(box(.9, 25, .9, c, x, 13, z), box(1.5, .8, 2.6, '#33383c', x, .5, z), rod([x, 3, z], [x, 3.01, z], .1, c)); l.push(box(.8, .9, 16.4, c, x, 3, 13.2), box(.8, 1, 16.4, c, x, 25, 13.2), rod([x, 3.4, 5.5], [x, 24.6, 21], .28, c), rod([s * 1.9, 27, 5.5], [s * 1.2, 37, 8], .24, c)); l.push(box(.5, 1.2, 74, w, s * 1.9, 27, -5)); }
  for (const z of [5.5, 21]) l.push(box(17.8, 1.1, .9, c, 0, 25.6, z)); for (let i = 0; i < 13; i++) l.push(box(3.6, .16, .3, w, 0, 26.5, -41 + i * 6)); l.push(box(2.8, .4, .5, c, 0, 37, 8), rod([0, 37, 8], [0, 27.6, -36], .09, '#50575c', 4), rod([0, 37, 8], [0, 27.6, 30], .09, '#50575c', 4), box(5, 3, 7, w, 0, 29.4, 25), box(5.2, .3, 7.2, c, 0, 31, 25)); l.push(red(box(.4, .4, .4, '#ffffff', 0, 37.5, 8)), red(box(.3, .3, .3, '#ffffff', 0, 27.9, -41.6))); for (const s of [-1, 1]) for (const z of [4, 22]) l.push(lit(box(1.1, .2, .7, '#ffffff', s * 4, 25, z))); return merge(l);
}
const trolley = () => merge([box(3.4, .7, 3, '#d9a52a', 0, 0, 0), box(1.8, 1.7, 1.6, '#e4e6e6', 2.3, -1.4, 0), box(1.84, .8, 1.3, '#151b20', 2.32, -1.3, 0), ...[-1, 1].flatMap(s => [-1, 1].map(u => rod([s * 1.1, 0, u * .8], [s * 3.2, -10, u * .9], .05, '#33383c', 4))), box(7, .4, 2, '#d9a52a', 0, -10.1, 0), ...container(0, -12.9, 0, '#a63d2f')]);

/* ---------- a ship ---------- */
const tipAt = y => TIP + 9 * (1 - clamp((y + 7) / 23, 0, 1)), wide = (z, y) => { const p = clamp((-z - 88) / (-tipAt(y) - 88), 0, 1); return 12 * Math.sqrt(Math.max(0, 1 - p ** 2.6)) * (1 - .16 * p * (1 - clamp((y + 7) / 23, 0, 1))); };
function plating(k) { // the sides, from the stern to the bow, in bands of colour
  const B = [[-7, -1.35, '#7a2a22'], [-1.35, -1.0, '#e8e4da'], [-1.0, 4.2, k.hull], [4.2, 9, k.hull], [9, 12.9, k.hull], [12.9, 14.1, k.band], [14.1, 16.5, k.hull]], l = [], T = []; for (let i = 0; i <= 26; i++) T.push(i <= 10 ? i / 10 * .705 : .705 + (i - 10) / 16 * .295);
  const pt = (t, y, s) => { const e = tipAt(y), z = t <= .705 ? STERN + (-88 - STERN) * t / .705 : -88 + (e + 88) * (t - .705) / .295; return [s * wide(z, y), y, z]; };
  for (const [a, b, c] of B) { const P = []; for (let i = 0; i < T.length - 1; i++) for (const s of [-1, 1]) { const A = pt(T[i], a, s), Q = pt(T[i + 1], a, s), D = pt(T[i], b, s), E = pt(T[i + 1], b, s); P.push(...(s > 0 ? [A, Q, D, Q, E, D] : [A, D, Q, Q, D, E]).flat()); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); l.push(paint(g, c)); } return l;
}
function decks(k) { // the weather deck as a flat piece with the outline of the hull
  const P = [], y = TOP, n = 30; for (let i = 0; i < n; i++) { const a = STERN + (tipAt(y) + .3 - STERN) * i / n, b = STERN + (tipAt(y) + .3 - STERN) * (i + 1) / n, u = wide(a, y), v = wide(b, y); P.push(-u, y, a, u, y, a, v, y, b, -u, y, a, v, y, b, -v, y, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return paint(g, k.deck);
}
const SC = []; // what a car bumps into on board, measured from the middle of the ship's stern
function ship(k) {
  const out = [...plating(k), decks(k)], W = '#d9d6cb', cols = [], C = (x, z, hx, hz, h = 5) => cols.push([x, z, hx, hz, h]);
  let l = out; // the stern: posts beside the opening and the wall above it
  for (const s of [-1, 1]) { l.push(box(6.9, 23.2, .6, k.hull, s * 8.55, 4.75, STERN - .2), box(.5, 6.4, .7, '#d9a52a', s * 5.25, DECK + 3.1, STERN - .1)); C(s * 8.6, STERN - .3, 3.45, .5); } l.push(box(10.4, 8.9, .6, k.hull, 0, 11.95, STERN - .2), box(10.4, 8.3, .6, k.hull, 0, -2.9, STERN - .2), box(24, 1.2, .64, k.band, 0, 13.5, STERN - .2), box(10.6, .4, .9, '#d9a52a', 0, ROOF - .1, STERN - .1));
  l = []; // the hall of the car deck
  l.push(box(IN * 2, .2, STERN - END, '#565c5f', 0, DECK - .1, (STERN + END) / 2), box(IN * 2, .3, STERN - END, W, 0, ROOF + .15, (STERN + END) / 2), box(IN * 2, 6.4, .3, W, 0, DECK + 3.1, END)); C(0, END, IN, 1); for (const s of [-1, 1]) { l.push(box(.2, 6.3, STERN - END, W, s * IN, DECK + 3.1, (STERN + END) / 2), box(.24, 1.1, STERN - END, k.band, s * (IN - .03), DECK + .55, (STERN + END) / 2)); C(s * (IN + 1), (STERN + END) / 2, 1.1, (STERN - END) / 2);
    for (let z = -10; z > END; z -= 12) { l.push(box(.42, 6.3, .42, '#8b9297', s * 5.6, DECK + 3.1, z), box(.5, 1, .5, '#d9a52a', s * 5.6, DECK + .5, z)); C(s * 5.6, z, .3, .3); } for (let z = -8; z > END; z -= 8) l.push(lit(box(.5, .1, 3.4, '#ffffff', s * 3.4, ROOF - .06, z))); }
  for (let z = -8; z > END; z -= 6) l.push(box(IN * 2, .4, .3, '#a9a698', 0, ROOF - .2, z)); // beams
  { const y = DECK + .012, c = '#e2b52c', P = PARK, m = (P.z0 + P.z1) / 2, h = P.z0 - P.z1; for (const s of [-1, 1]) l.push(box(.16, .02, h, c, s * P.w, y, m), box(.12, .02, 22, '#e8e3d6', s * 4.6, y, -15)); for (const z of [P.z0, P.z1]) l.push(box(P.w * 2, .02, .16, c, 0, y, z)); for (let i = 0; i < 4; i++) l.push(box(.2, .02, 2, '#e8e3d6', 0, y, -7 - i * 5)); for (const s of [-1, 1]) l.push(box(.24, .02, 2.2, c, s * .7, y, m, 0, s * .7, 0)); }
  // the ramp to the upper decks at the far end, closed for the player
  l.push(box(7, .3, 19, '#565c5f', 0, DECK + 2.7, -74.5, .30), box(.2, .8, 19.6, '#d9a52a', 3.5, DECK + 3.1, -74.5, .30), box(.2, .8, 19.6, '#d9a52a', -3.5, DECK + 3.1, -74.5, .30)); for (let i = 0; i < 5; i++) l.push(box(1.4, .5, .12, i % 2 ? '#e8e4da' : '#b8352a', -2.8 + i * 1.4, DECK + .8, -63.6)); C(0, -73, 3.8, 10);
  // the other passengers' cars
  let i = k.side > 0 ? 3 : 0; for (const s of [-1, 1]) for (let z = -15.5; z > END + 4; z -= 6) if (++i % 7) { const van = i % 5 === 0; l.push(...cargo(s * 7.7, DECK, z, PAINTS[i * 3 % 8], PI / 2, van)); C(s * 7.7, z, 1, 2.6, 2); } const room = l; l = out; for (let r = 0; r < 4; r++) for (let q = 0; q < 6; q++) if ((r * 5 + q * 3) % 7) l.push(...cargo(-7.8 + r * 5.2, TOP, -28 - q * 6.2, PAINTS[(r * 3 + q) % 8], PI / 2, (r + q) % 5 === 0));
  // openings in the sides of the upper decks
  for (const s of [-1, 1]) { for (let q = 0; q < 11; q++) l.push(box(.1, 1.7, 5.2, '#14181a', s * 12.02, 10.9, -9 - q * 7.2), box(.14, .2, 5.6, k.band, s * 12.04, 9.95, -9 - q * 7.2)); for (let q = 0; q < 9; q++) l.push(lit(cyl(.32, .32, .1, '#ffffff', s * 12.03, 6.6, -14 - q * 8, 0, 0, PI / 2, 10)));
    const R = []; for (let q = 0; q <= 22; q++) { const z = STERN - 1 + (-112 - STERN) * q / 22, x = s * (wide(z, 16.5) - .2); R.push([x, z]); l.push(rod([x, 16.4, z], [x, 17.5, z], .04, W, 4)); } for (let q = 0; q < 22; q++) l.push(rod([R[q][0], 17.5, R[q][1]], [R[q + 1][0], 17.5, R[q + 1][1]], .05, W, 4));
    for (const z of [-68, -78]) l.push(taper([-1.3, 1.3, 3.1, 17.2], [-1.0, 1.0, 2.6, 19.4], '#e2571f').translate(s * 11, 0, z), box(.2, 3.6, .2, W, s * 11.6, 18, z - 2.6), box(.2, 3.6, .2, W, s * 11.6, 18, z + 2.6), box(1.8, .2, 5.6, W, s * 11, 19.9, z)); } // lifeboats
  // bridge, funnel, masts
  l.push(box(21, 3.2, 17, W, 0, TOP + 1.6, -96), box(20, 3.2, 14, W, 0, TOP + 4.8, -95.5), box(18, 3.2, 11, W, 0, TOP + 8, -95), box(27, .4, 8, k.band, 0, TOP + 9.8, -97), box(27, 2.6, 5.5, W, 0, TOP + 11.2, -97.4), box(27.6, .35, 6.6, k.hull, 0, TOP + 12.7, -97.2)); for (const [y, w, z0, h] of [[1.9, 21, -87.45, 7], [5.1, 20, -88.45, 7], [8.3, 18, -89.45, 6]]) for (let q = 0; q < h; q++) l.push(lit(box(1.7, 1.1, .1, '#ffffff', (q - (h - 1) / 2) * (w - 2) / h, TOP + y, z0))); for (const s of [-1, 1]) for (let q = 0; q < 4; q++) l.push(lit(box(.1, 1.1, 1.8, '#ffffff', s * 10.52, TOP + 1.9, -90 - q * 3.6)), lit(box(.1, 1.1, 1.8, '#ffffff', s * 10.02, TOP + 5.1, -90 - q * 3.2)));
  l.push(box(26.4, 1.2, .12, '#182b34', 0, TOP + 11.5, -100.2), box(26.4, 1.2, .12, '#182b34', 0, TOP + 11.5, -94.6), taper([-2.6, 2.6, 3.4, TOP], [-2.1, 2.1, 2.6, TOP + 9], k.hull).translate(0, 0, -17), box(5, 1.8, 6.4, k.band, 0, TOP + 5.6, -17), cyl(.5, .5, 1.6, '#1d1f21', -.9, TOP + 9.6, -16, 0, 0, 0, 10), cyl(.5, .5, 1.6, '#1d1f21', .9, TOP + 9.6, -18, 0, 0, 0, 10)); l.push(rod([0, TOP + 12.8, -96], [0, TOP + 20, -96], .18, W), box(4.6, .3, .4, W, 0, TOP + 16.4, -96), box(3.4, .4, .5, '#e8e4da', 0, TOP + 18, -96), rod([0, TOP, -114], [0, TOP + 7, -114], .16, W)); for (const s of [-1, 1]) l.push(cyl(.7, .8, .7, '#4d565d', s * 3, TOP + .4, -108, PI / 2, 0, 0, 10));
  return { g: merge(l), room: merge(room), cols };
}
const flap = k => merge([box(HALF * 2, .28, RAMP, '#4a5054', 0, -.14, RAMP / 2), ...[-1, 1].map(s => box(.22, .42, RAMP, k.band, s * (HALF - .1), .07, RAMP / 2)), ...Array.from({ length: 12 }, (_, i) => box(HALF * 2 - .8, .03, .16, '#7b8286', 0, .012, .8 + i * 1.08)), ...[-1, 1].map(s => box(.5, .5, RAMP - .6, '#33383c', s * 2.4, -.34, RAMP / 2 - .5))]);
const DOWN = Math.asin((DECK - .04) / RAMP);
function foam() { const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d'); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 900; i++) { const v = r(), u = .5 + (r() - .5) * (.45 + .5 * v); g.fillStyle = `rgba(255,255,255,${(1 - v) * (.10 + .35 * r())})`; g.beginPath(); g.ellipse(u * 128, v * 256, 2 + r() * 7, 1 + r() * 4, r() * 3, 0, 7); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

export class Harbour {
  constructor(h) { this.h = h; this.near = false; this.cols = []; this.sail = null; this.t = 0; } // h: { sound(name), spray(x, y, z, vx, vy, vz, big) }
  build() {
    const m = later(glowMat({}, false, .22)), below = later(glowMat({}, false, 0), .34), s = this.signs = sheet(), G = this.g = new THREE.Group(), put = (g, M, p, cast = true) => { const o = new THREE.Mesh(g, M); o.castShadow = cast; o.receiveShadow = true; p.add(o); return o; }; QC.length = 0;
    put(quay(), m, G); { const g = crane(); for (const x of [0, -99, 99]) put(g, m, G).position.x = x; this.cars = [0, -99, 99].map((x, i) => { const o = put(this.tg ||= trolley(), m, G); o.position.set(x, 26, 0); o.userData.p = i * 2.1; return o; }); }
    put(merge([sign(2, 22, 2.2, 38, 5.9 + 3.2, 52.2, PI), sign(2, 24, 1.7, 0, 6.7, 65.17), sign(3, 24, 1.7, 0, 6.7, 64.83, PI), ...SHIPS.map((k, i) => sign(i, 13, 1.8, k.side * HARB.S, 8.4, 14.14))]), s, G, false);
    this.ships = SHIPS.map((k, i) => { const g = new THREE.Group(), q = ship(k); g.position.x = k.side * HARB.S; put(q.g, m, g); put(q.room, below, g); put(merge([sign(i, 60, 7.2, 12.06, 3.2 + .4, -44, PI / 2), sign(i, 60, 7.2, -12.06, 3.2 + .4, -44, -PI / 2), sign(i, 19, 3.2, 0, 10.6, STERN + .13), sign(i, 9, 1.1, 0, ROOF - .85, END + .3)]), s, g, false);
      const f = put(flap(k), m, g); f.position.set(0, DECK, STERN); f.rotation.x = DOWN;
      const warn = put(merge([-1, 1].map(u => box(.4, .5, .4, '#ff9d1e', u * 5.6, ROOF + .3, STERN + .3))), new THREE.MeshBasicMaterial({ color: '#ffb23a', fog: true }), g, false), nav = put(merge([box(.6, .6, .6, '#ff2a1a', -13.6, TOP + 11.4, -99.6), box(.6, .6, .6, '#22ff55', 13.6, TOP + 11.4, -99.6), box(.5, .5, .5, '#ffffff', 0, TOP + 20.2, -96), box(.5, .5, .5, '#ffffff', 0, TOP + 7.2, -114), box(.5, .5, .5, '#ffffff', 0, 14.6, STERN + .2)]), new THREE.MeshBasicMaterial({ vertexColors: true }), g, false);
      const ropes = put(merge([-1, 1].flatMap(u => [[9.5, 9], [15, 11.6]].map(([a, b]) => rod([u * a, .7, 2.2], [u * b, 5.4, STERN], .06, '#c9b78a', 4)))), m, g, false); G.add(g); return { k, g, f, warn, nav, ropes, cols: q.cols, dz: 0 }; });
    this.wake = new THREE.Mesh(new THREE.PlaneGeometry(26, 70).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: foam(), transparent: true, depthWrite: false, opacity: 0 })); this.wake.position.y = -1.45; this.wake.renderOrder = -1; this.wake.visible = false; G.add(this.wake); G.visible = false;
  }
  // built while the player looks at his car, so that nothing has to be made when he first drives up
  prepare(scene, compile) { if (this.g) return; this.build(); scene.add(this.g); compile(this.g); }
  // which ship this point of the world is on, as { i, u, v }: u across from its middle, v along
  on(x, z) { const k = harbK(x), X = harbX(k), v = z - harbZ(k); for (let i = 0; i < 2; i++) { const u = x - X - SHIPS[i].side * HARB.S; if (Math.abs(u) < 13 && v < STERN + RAMP + .2 && v > TIP) return { i, u, v }; } return null; }
  // the steel under a wheel: the ramp or the car deck
  deckAt(x, z) { if (Math.abs(x - harbNear(x)) > 62) return null; const q = this.on(x, z); if (!q || this.sail) return null; if (q.v > STERN) { if (Math.abs(q.u) > HALF) return null; const a = q.v - STERN; if (a > RAMP) return null; const y = DECK - a * Math.tan(DOWN); return y > 0 ? { y: RH + y, n: Math.sin(DOWN), c: Math.cos(DOWN) } : null; } return Math.abs(q.u) < IN + .4 && q.v > END ? { y: RH + DECK, n: 0, c: 1 } : null; }
  inside(x, z) { const q = this.on(x, z); return q && q.v < STERN - .5 && Math.abs(q.u) < IN && q.v > END ? q : null; } // under the roof of the car deck
  parked(x, z, a, len = 2.2) { const q = this.inside(x, z); return !!q && q.v < PARK.z0 + 1.2 - Math.min(3, len) && q.v > PARK.z1 - 1.2 + Math.min(3, len) && Math.abs(q.u) < 1.5 && Math.abs(Math.sin(a)) > .9; }
  spot(k, i) { return { x: harbX(k) + SHIPS[i].side * HARB.S, z: harbZ(k) + 27 }; } // in front of the ship, on the quay
  box(x, z) { const k = harbK(x), q = this.on(x, z), X = x - q.u, Z = harbZ(k); return [X - IN + .5, X + IN - .5, Z + END + 1, Z + STERN - .6, 4.9]; }
  solid(k) { const X = harbX(k), Z = harbZ(k), add = (x, z, hx, hz, h, y) => this.cols.push({ x: X + x, z: Z + z, hx, hz, ca: 1, sa: 0, r: Math.hypot(hx, hz), pr: Math.min(1, hx * .9, hz * .9), h, y, kind: 'rock' }); this.cols = []; for (const [x, z, a, b, h] of QC) add(x, z, a, b, h, RH); for (const s of this.ships) { const o = s.k.side * HARB.S; for (const [x, z, a, b, h] of s.cols) add(o + x, z, a, b, h, RH + DECK); for (const u of [-1, 1]) add(o + u * (HALF + .25), STERN + 4.6, .15, 4.6, 1.6, RH); } }
  // c: { x, z, ox, oz, dt, wide }: where the car is, the origin of the picture
  stand(scene, c) {
    const k = harbK(c.x), X = harbX(k), far = Math.abs(c.x - X) > 520 || c.z - harbZ(k) > (c.y > 14 ? 700 : 480); if (far) { if (this.near) { this.near = false; this.g.visible = false; this.cols = []; this.k = null; } return; }
    if (!this.g) this.build(); if (!this.g.parent) scene.add(this.g); if (this.k !== k) { this.k = k; this.solid(k); } this.near = true; this.g.visible = true; this.g.position.set(X - c.ox, RH, harbZ(k) - c.oz); const t = this.t += c.dt;
    for (const o of this.cars) { const p = t * .11 + o.userData.p, a = Math.sin(p); o.position.z = -14 + 24 * clamp(a * 1.5, -1, 1); } // the cranes at work
    const flash = t * 2.2 % 1 < .5; this.ships.forEach((s, i) => { const S = this.sail && this.sail.i === i ? this.sail : null; s.g.position.z = S ? -S.go : 0; s.g.position.y = S ? .12 * Math.sin(S.t * 1.3) * Math.min(1, S.go * .2) : 0; s.f.rotation.x = DOWN - (DOWN + PI / 2) * (S ? ease(.35, 2.1, S.t) : 0); s.warn.visible = S ? flash && S.t > .2 : false; s.nav.visible = S ? S.t > 1 : c.night > .3; s.ropes.visible = !S || S.t < 1.2; });
    const S = this.sail, w = this.wake; w.visible = !!S && S.go > .2; if (w.visible) { w.position.set(SHIPS[S.i].side * HARB.S, -1.45, STERN - S.go + 34); w.material.opacity = Math.min(.8, S.go * .09); }
  }
  /* ---------- leaving ---------- */
  start(i) { if (this.sail || !SHIPS[i].open) return false; this.sail = { i, t: 0, go: 0, v: 0, done: 0 }; this.h.sound('start'); return true; }
  // moves the ship on. Returns how far it went, so that the car on its deck goes with it
  tick(dt) { const S = this.sail; if (!S) return 0; const was = S.t; S.t += dt; for (const [at, n] of [[.35, 'ramp'], [2.05, 'horn']]) if (was < at && S.t >= at) this.h.sound(n); if (S.t < 2.2) { const b = Math.floor(S.t / .55); if (b !== S.b) { S.b = b; this.h.sound('beep'); } }
    if (S.t < 2.3) return 0; S.v = Math.min(11, S.v + dt * 4.6); const d = S.v * dt; S.go += d; const k = this.k, x = harbX(k) + SHIPS[S.i].side * HARB.S, z = harbZ(k) + STERN - S.go; S.f = (S.f || 0) + dt * 34; while (S.f > 1) { S.f--; const j = () => Math.random() - .5; this.h.spray(x + j() * 18, .1, z + 1 + Math.random() * 3, j() * 5, 1.4 + Math.random() * 2.2, 3 + Math.random() * 5); } return d; }
  camera(P, L, tall) { // P where it stands, L what it looks at, in world metres. Returns the angle of view
    const S = this.sail, k = this.k, s = SHIPS[S.i].side, X = harbX(k) + s * HARB.S, Z = harbZ(k), t = S.t; if (t < 2.05) { const e = t / 2.05; P.set(X - s * (10.5 - e * 2), RH + 3.6 + e * 1.6, Z + 31 + e * 5); L.set(X, RH + 4.6 + e * 2.2, Z - 4); return tall ? 66 : 44; }
    if (t < 3.3) { const e = (t - 2.05) / 1.25; P.set(X - s * (31 + e * 3), RH + 7 + e * 3, Z - 4 + e * 6); L.set(X, RH + 9, Z - 40 - S.go); return tall ? 84 : 58; } const e = ease(3.3, 6.5, t); P.set(X - s * (50 - e * 6), RH + 17 + e * 8, Z - 146 - S.go * .6); L.set(X + s * 2, RH + 7, Z - 48 - S.go); return tall ? 78 : 50; }
  stop() { this.sail = null; }
}
