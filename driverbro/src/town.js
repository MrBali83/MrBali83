import * as THREE from 'three';
import { box, cyl, prism, rod, merge, paint, at } from './engine/geo.js';
import { weathered } from './engine/surface.js';
import { U, height, shore, slope, townX, townK, RD, HW, LINK } from './terrain.js';
// The coast road's furniture and the small desert towns on it. Pure white parts take the tint of each copy; glowing parts light up at night.
const W = '#ffffff', glow = (g, r, gr, b) => { const c = g.attributes.color; for (let i = 0; i < c.count; i++) c.setXYZ(i, r, gr, b); return g; };
export const lit = g => glow(g, 3, 2.1, 1.05), white = g => glow(g, 3, 2.85, 2.3), red = g => glow(g, 3, .2, .15);
export function glowMat(o = {}, wall = false) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
  m.onBeforeCompile = sh => { for (const k of ['uNight', 'uSkyT', 'uSkyH']) sh.uniforms[k] = U[k];
    if (wall) for (const k of ['vertexShader', 'fragmentShader']) sh[k] = sh[k].replace('#include <common>', '#include <common>\nvarying float vWall;');
    sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
      ${wall ? 'vWall=step(.995,min(color.r,min(color.g,color.b)))*step(color.r,1.5);' : ''}
      { vec3 k=color.rgb; bool tint=min(k.r,min(k.g,k.b))>.97&&k.r<1.5;
      #ifdef USE_INSTANCING_COLOR
      vColor.rgb=tint?instanceColor.rgb:k;
      #endif
      }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight; uniform vec3 uSkyT,uSkyH;').replace('#include <opaque_fragment>', `{ float hi=vColor.g/3.; bool pane=vColor.r>1.5?hi>.3&&hi<.85:vColor.b>vColor.r*1.9&&vColor.b<.03&&vColor.b>.008; // window glass: the sky and the land opposite, more of it the flatter one looks
        if(pane){ vec3 V=normalize(vViewPosition), r=inverseTransformDirection(reflect(-V,normal),viewMatrix); float f=1.-clamp(dot(normal,V),0.,1.); f=.16+.70*f*f*f; float up=r.y-.05-.03*sin(r.x*7.+r.z*5.); outgoingLight=mix(outgoingLight,mix(uSkyH*vec3(.40,.31,.21),mix(uSkyH*1.05,uSkyT,smoothstep(0.,.7,up)),smoothstep(-.02,.02,up)),f*(1.-.6*uNight)); } }
      #include <opaque_fragment>`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if(vColor.r>1.5){ vec3 e=vColor.rgb/3.; diffuseColor.rgb=e.g>.85?vec3(.8):e.g<.3?vec3(.35,.03,.03):vec3(.07,.10,.12); totalEmissiveRadiance+=e*smoothstep(.12,.6,uNight)*1.05; }`); };
  return weathered(m, { dust: .4, grain: .62, wall });
}
const win = (x, y, z, w, h, on = 1, s = 1) => { const f = box(w + .16, h + .16, .05, '#6b4a30', x, y, z), g = box(w, h, .05, '#121c22', x, y, z + s * .03); return [f, on ? lit(g) : g, box(w + .3, .08, .18, '#cdbb9a', x, y - h / 2 - .1, z + s * .05), box(.05, h, .03, '#6b4a30', x, y, z + s * .06)]; };
const door = (x, z, c = '#2f6f78', s = 1) => [box(1.15, 2.15, .06, '#5a3d28', x, 1.07, z), box(.98, 2.0, .06, c, x, 1.02, z + s * .03), box(1.4, .14, .5, '#b7a486', x, .07, z + s * .25)];
function shellBox(w, h, d, par = .45) { return [box(w, h + .5, d, W, 0, h / 2 - .25, 0), box(w + .14, .5, d + .14, '#8a6a48', 0, .1, 0), box(w, par, .22, W, 0, h + par / 2, d / 2 - .11), box(w, par, .22, W, 0, h + par / 2, .11 - d / 2), box(.22, par, d, W, w / 2 - .11, h + par / 2, 0), box(.22, par, d, W, .11 - w / 2, h + par / 2, 0), box(w - .4, .04, d - .4, '#a78a66', 0, h + .02, 0)]; }
function house() { // one floor, clay walls, roof beams, shade over the door
  const l = shellBox(10, 3.5, 7.6); for (let i = 0; i < 9; i++) l.push(rod([-4.4 + i * 1.1, 3.05, 3.6], [-4.4 + i * 1.1, 3.05, 4.25], .09, '#5b412a', 5));
  l.push(...door(-1.2, 3.82), ...win(2.4, 1.75, 3.82, 1.5, 1.2), ...win(-3.6, 1.75, 3.82, 1.1, 1.2, 0), ...win(1.5, 1.75, -3.82, 1.5, 1.1, 1, -1), box(1.1, .8, .8, '#d8d4c8', 2.6, 3.95, -1.4), cyl(.5, .5, 1.1, '#2d3a40', -3, 4.1, -1.6, 0, 0, 0, 12), box(2.6, .06, 1.5, '#b5653a', -1.2, 2.6, 4.5, .16), rod([-2.4, 0, 5.1], [-2.4, 2.5, 5.1], .04, '#5b412a'), rod([0, 0, 5.1], [0, 2.5, 5.1], .04, '#5b412a')); return merge(l);
}
function tall() { // two floors with a balcony and an outside stair
  const l = shellBox(9.6, 6.6, 7.6); l.push(...door(2.6, 3.82, '#a8482c'), ...win(-2.2, 1.8, 3.82, 1.6, 1.2), ...win(-2.6, 4.9, 3.82, 1.2, 1.3), ...win(3.0, 4.9, 3.82, 1.2, 1.3, 0), ...win(-2, 4.9, -3.82, 1.4, 1.2, 1, -1), ...win(2, 1.8, -3.82, 1.4, 1.2, 0, -1));
  l.push(lit(box(1.1, 2, .05, W, .2, 4.4, 3.84)), box(6.4, .16, 1.3, '#9b7a55', .2, 3.36, 4.4), box(6.4, .06, .06, '#4a3423', .2, 4.35, 5.0)); for (let i = 0; i < 13; i++) l.push(box(.05, .95, .05, '#4a3423', -2.9 + i * .52, 3.9, 5.0)); for (const x of [-2.8, 3.2]) l.push(rod([x, 0, 4.9], [x, 3.4, 4.9], .08, '#5b412a'));
  l.push(rod([3.4, 6.6, -2], [3.4, 9.2, -2], .04, '#55585e'), box(1.4, .04, .04, '#55585e', 3.4, 8.9, -2), box(1.0, .04, .04, '#55585e', 3.4, 8.5, -2), box(1.1, .8, .8, '#d8d4c8', -3, 7.05, 1)); return merge(l);
}
function shop() { // wide lit window, striped awning, sign board in the tint of the copy
  const l = shellBox(10, 4.2, 7.6, .3).map(g => g); for (const g of l.slice(0, 1).concat(l.slice(2, 6))) { const c = new THREE.Color('#e8d9bb'); glow(g, c.r, c.g, c.b); }
  l.push(box(5.4, 2.1, .06, '#4a3a2c', -1.6, 1.6, 3.82), lit(box(2.5, 1.85, .05, W, -2.95, 1.6, 3.86)), lit(box(2.5, 1.85, .05, W, -.25, 1.6, 3.86)), ...door(3.2, 3.82, '#3c5a3a'), glow(box(8.6, .95, .14, W, 0, 4.05, 3.92), .985, .985, .985), box(6.2, .12, .05, '#fdf6e4', 0, 4.18, 4.01), box(4.0, .12, .05, '#fdf6e4', 0, 3.92, 4.01));
  for (let i = 0; i < 9; i++) l.push(box(.95, .05, 1.7, i % 2 ? '#f1e8d2' : W, -3.8 + i * .95, 2.95, 4.6, .3)); for (const x of [-4.2, 4.2]) l.push(rod([x, 0, 5.3], [x, 2.7, 5.3], .04, '#55585e'));
  l.push(box(.7, .5, .7, '#c9773a', -4.1, .25, 4.6), box(.7, .4, .7, '#7c9a45', -3.3, .2, 4.7), box(.6, .95, .5, '#b5442b', 4.4, .5, 4.4)); return merge(l);
}
function dome() { const l = shellBox(8, 3.6, 8, .3), g = new THREE.SphereGeometry(3, 20, 9, 0, 6.2832, 0, 1.5708); l.push(paint(at(g, 0, 3.7, 0), '#d9cdb2'), cyl(3.05, 3.05, .35, W, 0, 3.75, 0, 0, 0, 0, 20), rod([0, 6.6, 0], [0, 7.5, 0], .05, '#c79a40')); l.push(paint(at(new THREE.CylinderGeometry(.75, .75, .1, 14, 1, false, 0, 3.1416), 0, 2.2, 4.0, Math.PI / 2, 0, Math.PI / 2), '#2f6f78'), box(1.5, 2.2, .1, '#2f6f78', 0, 1.1, 4.0), ...win(-2.6, 1.9, 4.02, .8, 1.5), ...win(2.6, 1.9, 4.02, .8, 1.5)); return merge(l); }
function fuel() { // canopy on two posts, two pumps, a charger for electric cars between them, kiosk behind
  const l = [box(.62, 1.9, .42, '#eef0ee', 0, 1.0, 2.2), lit(box(.40, .30, .03, W, 0, 1.55, 2.42)), box(.12, .34, .04, '#2fae7a', 0, 1.10, 2.42), rod([.33, 1.25, 2.3], [.42, .55, 2.44], .028, '#1d1f22', 6), rod([.42, .55, 2.44], [.33, .95, 2.45], .028, '#1d1f22', 6), box(11, .55, 6.4, W, 0, 4.4, 2.2), box(11.04, .18, 6.44, '#f3ead6', 0, 4.4, 2.2), white(box(3, .04, .5, W, -2.4, 4.11, 2.2)), white(box(3, .04, .5, W, 2.4, 4.11, 2.2))]; for (const x of [-3.6, 3.6]) l.push(cyl(.2, .2, 4.3, '#d9d5c9', x, 2.15, 2.2), box(.75, 1.6, .55, W, x + (x < 0 ? 1 : -1) * .8, .95, 2.2), lit(box(.5, .35, .03, W, x + (x < 0 ? 1 : -1) * .8, 1.4, 2.5)), box(2.7, .16, 1.2, '#b9b2a2', x + (x < 0 ? .5 : -.5), .08, 2.2));
  l.push(box(6.4, 3, 3.6, '#e8d9bb', 0, 1.5, -3.4), box(6.6, .3, 3.8, W, 0, 3.1, -3.4), lit(box(3, 1.4, .05, W, -1.2, 1.7, -1.58)), box(1, 2, .06, '#4a3a2c', 1.9, 1, -1.58), box(1.3, .06, 1.9, '#f6efdf', -.3, 4.72, 2.2), box(.8, .07, .55, '#2a2622', -.3, 4.74, 1.75), box(1.7, .06, .28, '#f6efdf', -.3, 4.72, 3.3), box(.5, .06, .2, '#f6efdf', .55, 4.72, 2.2), box(.2, .06, 1.2, '#f6efdf', .85, 4.72, 1.9), /* a pump painted on the roof, to find it from above */ rod([6.4, 0, 4.6], [6.4, 5.6, 4.6], .09, '#d9d5c9'), box(1.5, 2, .2, W, 6.4, 5.2, 4.6), white(box(1.2, .4, .24, W, 6.4, 5.6, 4.6))); return merge(l);
}
function tank() { const l = [cyl(2, 2, 2.6, W, 0, 8, 0, 0, 0, 0, 18), cyl(.1, 2.1, .8, '#7f8587', 0, 9.7, 0, 0, 0, 0, 18), cyl(2.2, 2.2, .12, '#55493c', 0, 6.65, 0, 0, 0, 0, 18)]; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .785, b = a + Math.PI / 2, P = (q, y, r) => [Math.cos(q) * r, y, Math.sin(q) * r]; l.push(rod(P(a, -.3, 2.3), P(a, 6.6, 1.6), .1, '#55493c'), rod(P(a, .6, 2.2), P(b, 3.4, 1.9), .04, '#55493c', 4), rod(P(a, 3.4, 1.9), P(b, 6.4, 1.65), .04, '#55493c', 4), rod(P(a, 3.4, 1.9), P(b, 3.4, 1.9), .04, '#55493c', 4)); } return merge(l); }
function stall() { const l = []; for (const x of [-1.3, 1.3]) for (const z of [-.8, .8]) l.push(rod([x, 0, z], [x, 2.2, z], .04, '#5b412a')); for (let i = 0; i < 6; i++) l.push(box(.5, .04, 2.2, i % 2 ? '#f1e8d2' : W, -1.25 + i * .5, 2.25, 0, .12)); l.push(box(2.6, .1, 1.3, '#8c683f', 0, .85, 0), box(2.5, .75, .05, '#a07a50', 0, .42, .6)); for (let i = 0; i < 9; i++) l.push(paint(at(new THREE.IcosahedronGeometry(.13, 0), -1 + i * .25, 1, (i % 3 - 1) * .3), ['#d9772f', '#c23b2a', '#7c9a45'][i % 3])); return merge(l); }
const lamp = () => merge([rod([0, -.3, 0], [0, 5.6, 0], .08, '#4a4f52', 6), rod([0, 5.55, 0], [0, 5.8, 1.7], .05, '#4a4f52', 5), box(.32, .12, .7, '#4a4f52', 0, 5.82, 1.9), white(box(.24, .05, .55, W, 0, 5.74, 1.9)), cyl(.16, .2, .5, '#4a4f52', 0, .2, 0)]);
const rail = () => merge([box(4, .30, .06, '#b9bdbe', 0, .62, 0), box(4, .06, .09, '#8f9496', 0, .62, .02), box(.12, .9, .12, '#7b7f80', -1.4, .3, -.08), box(.12, .9, .12, '#7b7f80', 1.4, .3, -.08), red(box(.12, .1, .03, W, 0, .64, .06))]);
const post = () => merge([rod([0, -.3, 0], [0, 2.9, 0], .045, '#8f9496', 6)]), posts = () => merge([rod([-1.5, -.3, 0], [-1.5, 3.4, 0], .07, '#8f9496', 6), rod([1.5, -.3, 0], [1.5, 3.4, 0], .07, '#8f9496', 6)]);
// sign faces share one drawn sheet
export const NAME = 'BALI BAY';
let sheetT; export const signMat = () => new THREE.MeshLambertMaterial({ map: sheetT || (sheetT = sheet()), transparent: true, alphaTest: .5, side: THREE.DoubleSide });
function sheet() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#8f9496'; g.fillRect(0, 0, 512, 512); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#1f6b4a'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(8, 8, 496, 112); g.fillStyle = '#fff'; g.font = '700 62px Saira, sans-serif'; g.fillText(NAME, 256, 52); g.font = '600 26px Saira, sans-serif'; g.fillText('mrbali83.eu', 256, 98);
  const tri = x => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x + 64, 134); g.lineTo(x + 124, 250); g.lineTo(x + 4, 250); g.closePath(); g.fill(); g.strokeStyle = '#c22a20'; g.lineWidth = 11; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x + 64, 143); g.lineTo(x + 115, 243); g.lineTo(x + 13, 243); g.closePath(); g.stroke(); };
  tri(0); g.fillStyle = '#15120f'; g.beginPath(); g.ellipse(62, 212, 19, 8, 0, 0, 7); g.ellipse(62, 203, 9, 9, 0, 0, 7); g.fill(); g.lineWidth = 4; g.strokeStyle = '#15120f'; g.beginPath(); for (const x of [47, 54, 71, 78]) { g.moveTo(x, 214); g.lineTo(x, 234); } g.moveTo(78, 210); g.quadraticCurveTo(90, 210, 88, 194); g.lineTo(95, 194); g.stroke();
  tri(128); g.lineWidth = 9; g.beginPath(); g.moveTo(180, 234); g.quadraticCurveTo(180, 212, 192, 206); g.quadraticCurveTo(204, 200, 202, 184); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(320, 192, 60, 0, 7); g.fill(); g.strokeStyle = '#c22a20'; g.lineWidth = 13; g.beginPath(); g.arc(320, 192, 51, 0, 7); g.stroke(); g.fillStyle = '#15120f'; g.font = '700 58px Saira, sans-serif'; g.fillText('50', 320, 196);
  g.fillStyle = '#1d4f8f'; g.fillRect(0, 256, 512, 128); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(8, 264, 496, 112); g.fillStyle = '#fff'; g.font = '700 54px Saira, sans-serif'; g.fillText('EGYPT ROAD', 282, 306); g.font = '600 30px Saira, sans-serif'; g.fillText('Straight ahead. No limit', 256, 352);
  { g.save(); g.translate(64, 306); g.rotate(-.5); g.beginPath(); for (const [i, [x, y]] of [[-30, -4], [22, -5], [32, 0], [22, 5], [-30, 4]].entries()) i ? g.lineTo(x, y) : g.moveTo(x, y); g.closePath(); g.fill(); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(12, 0); g.lineTo(-10, s * 32); g.lineTo(-19, s * 32); g.lineTo(-6, 0); g.fill(); g.beginPath(); g.moveTo(-20, 0); g.lineTo(-30, s * 13); g.lineTo(-36, s * 13); g.lineTo(-30, 0); g.fill(); } g.restore(); } // the road also leads to the airfield
  g.fillStyle = '#1d2a33'; g.fillRect(0, 384, 512, 128); g.fillStyle = '#fff'; g.font = '700 74px Saira, sans-serif'; g.fillText(NAME + ' AIRPORT', 256, 452, 490);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export const face = (u, v, w, h, sx, sy, y) => { const g = new THREE.PlaneGeometry(sx, sy); const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, (u + a.getX(i) * w) / 512, 1 - (v + (1 - a.getY(i)) * h) / 512); g.translate(0, y, .07); return g.toNonIndexed(); };
export function townTypes(T) { // T(name, geometry, material, capacity, castsShadow)
  const m = glowMat(), b = glowMat({}, true), s = signMat();
  T('house', house(), b, 40); T('tall', tall(), b, 24); T('shop', shop(), m, 24); T('dome', dome(), b, 10); T('fuel', fuel(), m, 4); T('tank', tank(), m, 4); T('stall', stall(), m, 16); T('lamp', lamp(), m, 40); T('rail', rail(), m, 90); T('post1', post(), m, 40); T('post2', posts(), m, 8);
  T('fTown', face(0, 0, 512, 128, 3.6, .95, 2.9), s, 8, false); T('fFast', face(0, 256, 512, 128, 3.6, .95, 2.9), s, 8, false); T('fCamel', face(0, 128, 128, 128, 1.05, 1.05, 2.55), s, 16, false); T('fCurve', face(128, 128, 128, 128, 1.05, 1.05, 2.55), s, 16, false); T('fFifty', face(256, 128, 128, 128, 1.05, 1.05, 2.55), s, 16, false);
  T('pool', new THREE.CircleGeometry(5.6, 20).rotateX(-Math.PI / 2).toNonIndexed(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, uniforms: { uNight: U.uNight }, vertexShader: 'varying vec2 vP; void main(){ vP=position.xz/5.6; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'uniform float uNight; varying vec2 vP; void main(){ float r=1.-min(1.,length(vP)); gl_FragColor=vec4(vec3(1.,.74,.42)*r*r*.42*smoothstep(.12,.6,uNight),1.); }' }), 40, false);
}
export const TOWNBRK = { lamp: { J: 7, r: .22, h: 5.5, soft: 1, tree: 1 }, stall: { J: 1.6, r: .7, h: 2.2, soft: .5 }, rail: { J: 9, r: .22, h: .9, soft: .9 }, post1: { J: .8, r: .12, h: 2.8, soft: .5 }, post2: { J: 2.5, r: .15, h: 3.2, soft: .6 } };
const SOLID = { house: [[0, 0, 5, 3.8, 3.9]], tall: [[0, 0, 4.8, 3.8, 7]], shop: [[0, 0, 5, 3.8, 4.5]], dome: [[0, 0, 4, 4, 6]], fuel: [[0, -3.4, 3.2, 1.8, 3.2], [-3.2, 2.2, 1.1, .6, 4], [3.2, 2.2, 1.1, .6, 4]], tank: [[0, 0, 2.1, 2.1, 8]] };
const rnd = s => () => { s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5 | 0; let t = Math.imul(s ^ (s >>> 13), 3266489917); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
const PAINT = [[.86, .66, .45], [.93, .80, .60], [.80, .55, .38], [.95, .90, .78], [.75, .62, .47], [.90, .72, .62]], SIGN = [[.72, .16, .10], [.09, .34, .42], [.85, .52, .10], [.16, .36, .16]];
export const onRoad = (x, side) => { const s = slope(x), l = Math.sqrt(1 + s * s), z = shore(x) + RD; return { x: x - s / l * side, z: z + side / l, a: Math.atan2(s, 1) }; }; // a point beside the road, and the road's direction there
const solids = (t, x, z, ry) => { const c = Math.cos(ry), s = Math.sin(ry); return (SOLID[t] || []).map(([lx, lz, hx, hz, h]) => ({ x: x + lx * c + lz * s, z: z - lx * s + lz * c, hx, hz, ca: c, sa: -s, r: Math.hypot(hx, hz), pr: Math.min(1, hz * .9), h: h + 1, y: height(x, z), kind: 'rock' })); };
const lone = new Map();
export function lonePlan(k) { // the station on its own beside the straight road, between town k and the next one; every second gap has one
  if (k % 2) return null; if (lone.has(k)) return lone.get(k); const X = (townX(k) + townX(k + 1)) / 2, z = HW + 19, L = [{ t: 'fuel', x: X, z, ry: Math.PI, c: SIGN[(k / 2 & 3)], s: 1 }];
  for (const [u, v] of [[-13, 5], [12, 7], [15, 2]]) L.push({ t: 'palm', x: X + u, z: z + v, ry: u, s: .9 + (u & 3) * .1 }); for (const [u, a] of [[-8.6, -.5], [8.6, -.35]]) L.push({ t: 'banner', x: X + u, z: HW + 9.2, ry: a, s: 1 }); for (const u of [-11, 11]) { const e = { t: 'lamp', x: X + u, z: HW + 8.6, ry: Math.PI, s: 1 }; L.push(e, { t: 'pool', x: X + u, z: HW + 6.7, ry: 0, dy: .05, s: 1, of: e }); }
  const p = { L, B: solids('fuel', X, z, Math.PI), X, z }; lone.set(k, p); if (lone.size > 20) lone.delete(lone.keys().next().value); return p;
}
const plans = new Map();
export function townPlan(k) { // everything in town k: [{ t, x, z, ry, c, s }], and boxes that stop a car
  if (plans.has(k)) return plans.get(k); const r = rnd(k * 7919 + 17), X = townX(k), L = [], B = [];
  const put = (t, u, side, o = {}) => { const p = onRoad(X + u, side), ry = (side > 0 ? Math.PI - p.a : -p.a) + (o.turn || 0), e = { t, x: p.x, z: p.z, ry, c: o.c, s: o.s ?? 1 }; L.push(e); B.push(...solids(t, p.x, p.z, ry)); return e; };
  const fuelAt = r() < .5 ? -1 : 1, plaza = r() < .5 ? -8 : 8, tankAt = r() < .5 ? -24 : 24;
  for (const side of [-1, 1]) for (const row of [15, 31]) for (const u of [-65, -50, -24, -8, 8, 24, 50, 65]) {
    if (row === 15 && u === 50 * fuelAt && side === fuelAt) { put('fuel', u + 7 * fuelAt, side * 17, { c: SIGN[(r() * 4) | 0] }); for (const v of [-8.4, 8.4]) put('banner', u + 7 * fuelAt + v, side * 9.4, { turn: side > 0 ? 2.7 : -.4 }); continue; } if (row === 15 && u === 65 * fuelAt && side === fuelAt) continue;
    if (side === 1 && u === plaza && row === 15) { for (const [a, b] of [[-3, 12], [3, 13], [0, 18]]) L.push({ ...pt(X + u + a, b), t: 'palm', ry: r() * 6, s: .9 + r() * .3 }); for (const a of [-4.5, 0, 4.5]) put('stall', u + a, 10.6, { c: SIGN[(r() * 4) | 0] }); continue; }
    if (row === 31 && u === tankAt && side === 1) { put('tank', u, 31, { c: [.72, .74, .72] }); continue; } if (row === 31 && r() < .34) { if (r() < .6) L.push({ ...pt(X + u, side * 30), t: 'palm', ry: r() * 6, s: .8 + r() * .4 }); continue; }
    const q = r(), t = row === 15 ? (q < .42 ? 'shop' : q < .72 ? 'tall' : 'house') : q < .55 ? 'house' : q < .85 ? 'tall' : 'dome'; put(t, u, side * (row + (t === 'dome' ? .6 : 0)), { c: t === 'shop' ? SIGN[(r() * 4) | 0] : PAINT[(r() * 6) | 0] });
  }
  for (const u of [-68, -46, -18, 0, 18, 46, 68]) for (const side of [-1, 1]) if ((u / 2 | 0) % 2 === (side > 0 ? 0 : 1) || Math.abs(u) === 46) { const e = put('lamp', u, side * 5.1); const p = onRoad(X + u, side * 3.2); L.push({ t: 'pool', x: p.x, z: p.z, ry: 0, dy: .05, s: 1, of: e }); }
  for (const d of [-1, 1]) { sign('post2', 'fTown', X - d * 96, d * 7, d); sign('post1', 'fFifty', X - d * 84, d * 5.6, d); }
  { const p = onRoad(X + LINK + 6, 10.2), e = { t: 'post2', x: p.x, z: p.z, ry: Math.PI, s: 1 }; L.push(e, { t: 'fFast', x: p.x, z: p.z, ry: Math.PI, s: 1, of: e }); } // points to the side road
  function pt(x, side) { const p = onRoad(x, side); return { x: p.x, z: p.z }; }
  function sign(post, f, x, side, d) { signs(L, post, f, x, side, d); }
  const plan = { L, B, X }; plans.set(k, plan); if (plans.size > 12) plans.delete(plans.keys().next().value); return plan;
}
export function signs(L, post, f, x, side, d) { const p = onRoad(x, side), ry = (d > 0 ? -Math.PI / 2 : Math.PI / 2) - p.a, e = { t: post, x: p.x, z: p.z, ry, s: 1 }; L.push(e, { t: f, x: p.x, z: p.z, ry, s: 1, of: e }); } // faces the traffic that drives in direction d
export { townK };
