import * as THREE from 'three';
import { box, cyl, prism, taper, rod, merge, paint, at } from './geo.js';
const GLASS = '#10181d', BLK = '#15151a', CHR = '#c9ccd0', RUB = '#17161a';
export const CARS = [
  { id: 'nomad', name: 'Nomad 74', tag: 'Old saloon, loud engine', vmax: 30, acc: 15, grip: 2.7, turn: 2.7, len: 2.5, stats: [.66, .6, .55] },
  { id: 'scorpion', name: 'Scorpion', tag: 'Light dune buggy, loves jumps', vmax: 36, acc: 24, grip: 2.2, turn: 3.3, len: 2.0, stats: [.95, .95, .5] },
  { id: 'atlas', name: 'Atlas 4x4', tag: 'Climbs anything, holds the line', vmax: 33, acc: 19, grip: 4.6, turn: 2.8, len: 2.3, stats: [.8, .75, .95] },
  { id: 'hauler', name: 'Bali Hauler', tag: 'The big one. Crates fear it', vmax: 28, acc: 12, grip: 3.4, turn: 2.1, len: 3.7, stats: [.55, .45, .72] },
];
function wheel(r, w, rim) {
  const l = [cyl(r, r, w, RUB, 0, 0, 0, Math.PI / 2, 0, 0, 20)];
  for (const s of [-1, 1]) {
    l.push(cyl(r * .62, r * .62, .02, rim, 0, 0, s * w * .5, Math.PI / 2, 0, 0, 14), cyl(r * .16, r * .16, .05, BLK, 0, 0, s * w * .52, Math.PI / 2, 0, 0, 8));
    for (let i = 0; i < 5; i++) { const a = i * 1.2566; l.push(box(r * .5, r * .13, .025, BLK, Math.cos(a) * r * .38, Math.sin(a) * r * .38, s * (w * .5 + .008), 0, 0, a)); }
  }
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; l.push(box(.05, .04, w * .98, '#232228', Math.cos(a) * r, Math.sin(a) * r, 0, 0, 0, a)); }
  return merge(l);
}
function nomad() {
  const C = '#ece6d6', b = [], lamp = [], tail = [];
  b.push(prism([[-2.42, .42], [-1.92, .36], [-1.46, .36, .46], [-1.0, .32], [1.0, .32], [1.47, .36, .46], [1.95, .36], [2.4, .42], [2.42, .8], [2.3, .92], [.95, 1.0], [-1.35, 1.0], [-2.36, .95], [-2.46, .82]], 1.86, C, .07));
  b.push(taper([-1.42, 1.02, .82, .98], [-.98, .3, .66, 1.45], GLASS));
  b.push(prism([[-1.06, 1.42], [.36, 1.42], [.3, 1.5], [-.98, 1.5]], 1.4, C, .035));
  for (const s of [-1, 1]) {
    b.push(rod([1.0, .98, s * .82], [.3, 1.45, s * .67], .035, C), rod([-1.4, .98, s * .82], [-.96, 1.45, s * .67], .06, C), rod([-.25, .98, s * .84], [-.28, 1.45, s * .69], .035, C));
    b.push(box(4.3, .05, .02, CHR, 0, .66, s * .935), box(.2, .1, .14, CHR, .85, 1.08, s * .98), box(.16, .03, .03, CHR, -.1, .84, s * .94));
    lamp.push(cyl(.12, .12, .05, '#fff', 2.42, .7, s * .68, 0, 0, Math.PI / 2), cyl(.1, .1, .05, '#fff', 2.42, .7, s * .42, 0, 0, Math.PI / 2));
    tail.push(box(.05, .12, .42, '#fff', -2.46, .74, s * .62));
  }
  b.push(box(.14, .14, 1.9, CHR, 2.46, .46, 0), box(.14, .14, 1.9, CHR, -2.48, .48, 0), box(.05, .24, 1.6, BLK, 2.4, .7, 0));
  // blown engine through the bonnet
  b.push(box(.72, .14, .62, BLK, 1.55, 1.03, 0), box(.5, .2, .42, '#8d9096', 1.55, 1.17, 0), box(.3, .12, .5, BLK, 1.62, 1.31, 0));
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) b.push(rod([1.3 + i * .16, 1.05, s * .3], [1.24 + i * .16, 1.3, s * .5], .035, CHR));
  b.push(box(1.0, .012, .22, '#7c2f1d', -1.9, 1.0, .24), box(1.0, .012, .22, '#7c2f1d', -1.9, 1.0, -.24), box(1.24, .012, .22, '#7c2f1d', -.34, 1.507, .24), box(1.24, .012, .22, '#7c2f1d', -.34, 1.507, -.24));
  b.push(rod([-1.7, 1, .7], [-1.85, 1.9, .7], .012, BLK));
  return { b, lamp, tail, wheels: [[1.47, .38, .82, .38, .26], [-1.46, .4, .82, .4, .32]], rim: CHR };
}
function scorpion() {
  const C = '#f0641e', D = '#26272c', b = [], lamp = [], tail = [];
  b.push(prism([[-1.3, .42], [1.15, .36], [1.95, .56], [1.9, .68], [.95, .86], [.5, .8], [-1.2, .8]], 1.05, C, .06));
  b.push(prism([[-.75, .8], [.55, .8], [.45, .9], [-.7, .95]], .96, D, .03));
  b.push(box(1.1, .02, .26, '#fff', 1.2, .815, 0, 0, 0, -.2));
  const t = (a, c) => { b.push(rod(a, c, .04, D), rod([a[0], a[1], -a[2]], [c[0], c[1], -c[2]], .04, D)); };
  t([.75, .8, .5], [.2, 1.62, .46]); t([.2, 1.62, .46], [-.75, 1.62, .46]); t([-.75, 1.62, .46], [-1.75, .85, .5]); t([-.75, 1.62, .46], [-.8, .7, .52]); t([1.0, .5, .55], [-1.0, .5, .72]); t([-1.0, .5, .72], [-1.75, .85, .5]); t([.2, 1.62, .46], [-.8, 1.1, .5]);
  for (const x of [.2, -.75, -1.75]) b.push(rod([x, x < -1 ? .85 : 1.62, -.5], [x, x < -1 ? .85 : 1.62, .5], .04, D));
  b.push(prism([[-.72, 1.63], [.16, 1.63], [.14, 1.68], [-.7, 1.68]], .9, C, .01));
  for (const s of [-1, 1]) {
    b.push(box(.5, .5, .4, BLK, -.42, 1.05, s * .25, 0, 0, .15), box(.5, .12, .4, BLK, -.12, .9, s * .25));
    b.push(rod([1.35, .5, s * .4], [1.4, .4, s * .95], .045, CHR), rod([-1.35, .55, s * .4], [-1.35, .46, s * .95], .06, CHR), rod([1.35, .5, s * .82], [1.1, .95, s * .45], .05, '#ffd23c'), rod([-1.35, .5, s * .85], [-1.0, 1.15, s * .5], .06, '#ffd23c'));
    lamp.push(cyl(.11, .11, .1, '#fff', .32, 1.76, s * .3, 0, 0, Math.PI / 2), cyl(.1, .1, .08, '#fff', 1.95, .68, s * .28, 0, 0, Math.PI / 2));
    tail.push(box(.05, .1, .16, '#fff', -1.78, .86, s * .42));
    b.push(rod([-1.5, .9, s * .2], [-2.0, 1.15, s * .22], .06, CHR));
  }
  b.push(box(.6, .42, .6, '#8d9096', -1.35, .92, 0), box(.36, .16, .4, C, -1.35, 1.2, 0));
  b.push(paint(at(new THREE.SphereGeometry(.18, 12, 8), -.32, 1.33, -.25), '#f3f1e8'), box(.3, .36, .36, '#2c63b8', -.36, 1.05, -.25));
  b.push(rod([-1.7, .85, 0], [-1.95, 2.3, 0], .012, D), box(.34, .2, .01, '#ffd23c', -1.8, 2.22, 0));
  return { b, lamp, tail, wheels: [[1.4, .4, .98, .4, .26], [-1.35, .5, 1.0, .5, .42]], rim: '#ffd23c' };
}
function atlas() {
  const C = '#2f8f8a', b = [], lamp = [], tail = [];
  b.push(prism([[-2.1, .62], [-1.86, .55], [-1.32, .52, .56], [-.76, .5], [.82, .5], [1.38, .52, .56], [1.94, .55], [2.1, .62], [2.1, 1.12], [1.98, 1.2], [.92, 1.24], [-2.06, 1.24], [-2.12, 1.1]], 1.86, C, .05));
  b.push(taper([-2.02, 1.0, .86, 1.22], [-1.94, .6, .78, 1.82], GLASS));
  b.push(prism([[-2.0, 1.8], [.68, 1.8], [.62, 1.9], [-1.96, 1.9]], 1.68, '#f1ead8', .035));
  for (const s of [-1, 1]) {
    for (const [x, u] of [[.98, .6], [-.1, -.12], [-1.05, -1.05], [-2.0, -1.93]]) b.push(rod([x, 1.22, s * .86], [u, 1.82, s * .79], .05, C));
    for (const x of [1.38, -1.32]) b.push(box(1.3, .07, .2, BLK, x, 1.1, s * .99));
    b.push(box(1.5, .1, .16, BLK, .03, .48, s * .97), box(.12, .2, .2, BLK, .85, 1.36, s * 1.0));
    lamp.push(cyl(.15, .15, .05, '#fff', 2.12, .95, s * .62, 0, 0, Math.PI / 2)); tail.push(box(.05, .26, .14, '#fff', -2.13, .95, s * .78));
    b.push(rod([-1.85, 2.02, s * .72], [.5, 2.02, s * .72], .025, BLK));
  }
  for (let i = 0; i < 6; i++) b.push(rod([-1.8 + i * .45, 2.0, -.72], [-1.8 + i * .45, 2.0, .72], .02, BLK));
  b.push(box(.75, .3, .55, '#8a5f34', -1.35, 2.18, .3), box(.6, .26, .5, '#5d6b3c', -1.4, 2.16, -.35), cyl(.36, .36, .22, RUB, -.35, 2.13, 0, 0, 0, 0, 16), cyl(.2, .2, .24, CHR, -.35, 2.13, 0, 0, 0, 0, 12));
  b.push(cyl(.4, .4, .24, RUB, -2.28, 1.12, 0, 0, 0, Math.PI / 2, 16), cyl(.22, .22, .26, CHR, -2.29, 1.12, 0, 0, 0, Math.PI / 2, 12));
  b.push(box(.12, .2, 1.8, BLK, 2.2, .62, 0), rod([2.26, .7, -.5], [2.26, 1.15, -.5], .035, BLK), rod([2.26, .7, .5], [2.26, 1.15, .5], .035, BLK), rod([2.26, 1.15, -.5], [2.26, 1.15, .5], .035, BLK), box(.03, .34, .8, BLK, 2.11, .92, 0));
  b.push(rod([.9, 1.2, .97], [.7, 1.95, .92], .05, BLK), box(.9, .03, .9, '#287a76', 1.45, 1.245, 0));
  for (let i = -2; i < 3; i++) lamp.push(box(.06, .12, .2, '#fff', .62, 2.0, i * .28));
  return { b, lamp, tail, wheels: [[1.38, .5, .86, .5, .34], [-1.32, .5, .86, .5, .34]], rim: '#d9d2c0' };
}
function hauler() {
  const C = '#c8321f', W = '#f2eee2', b = [], lamp = [], tail = [];
  b.push(box(7.0, .22, 1.1, BLK, -.1, .72, 0));
  b.push(prism([[1.55, .62], [1.82, .6], [2.45, .58, .6], [3.06, .6], [3.45, .62], [3.5, 1.35], [3.32, 1.5], [2.98, 2.42], [2.8, 2.52], [1.55, 2.52]], 2.2, C, .07));
  b.push(taper([3.0, 3.38, .96, 1.5], [2.8, 3.04, .9, 2.38], GLASS));
  for (const s of [-1, 1]) {
    b.push(box(.95, .72, .03, GLASS, 2.35, 1.95, s * 1.1), box(1.4, .1, .04, W, 2.45, 1.38, s * 1.11), box(.1, .5, .26, BLK, 3.2, 1.9, s * 1.32));
    lamp.push(box(.06, .2, .36, '#fff', 3.5, .92, s * .78)); tail.push(box(.06, .16, .4, '#fff', -3.72, .8, s * .85));
    b.push(cyl(.09, .09, 2.3, CHR, 1.36, 1.95, s * .98), box(1.7, .4, .34, '#55585e', .3, .68, s * .88));
    b.push(box(4.9, .06, .04, '#c8a24a', -1.2, 1.2, s * 1.27), box(4.9, .06, .04, '#c8a24a', -1.2, 3.02, s * 1.27));
    lamp.push(box(.08, .08, .2, '#fff', 2.86, 2.6, s * .6));
  }
  b.push(prism([[-3.7, .95], [1.25, .95], [1.25, 3.2], [-3.7, 3.2]], 2.5, W, .06));
  b.push(prism([[1.7, 2.5], [2.75, 2.5], [1.75, 3.05]], 1.9, C, .04));
  b.push(box(.2, .3, 2.3, CHR, 3.56, .6, 0), box(.05, .3, 1.1, BLK, 3.51, 1.18, 0), box(.04, 1.9, .03, '#a9a699', -3.72, 2.05, 0));
  return { b, lamp, tail, wheels: [[2.45, .52, .98, .52, .34], [-1.6, .52, .98, .52, .42], [-2.75, .52, .98, .52, .42]], rim: CHR, decal: true };
}
const BUILD = { nomad, scorpion, atlas, hauler };
function decal() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#f2eee2'; g.fillRect(0, 0, 1024, 512); g.fillStyle = '#c8321f'; g.fillRect(0, 372, 1024, 60); g.fillStyle = '#c8a24a'; g.fillRect(0, 440, 1024, 22);
  g.fillStyle = '#17161a'; g.font = '700 190px "Saira Condensed",sans-serif'; g.textAlign = 'center'; g.fillText('#MrBali83', 512, 270);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function buildCar(id, env) {
  const m = BUILD[id](), root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const paintMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .36, metalness: .12, envMap: env, envMapIntensity: .8 });
  const mesh = new THREE.Mesh(merge(m.b), paintMat); mesh.castShadow = mesh.receiveShadow = true; body.add(mesh);
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff2d0 }), tailMat = new THREE.MeshBasicMaterial({ color: 0x7a0d08 });
  body.add(new THREE.Mesh(merge(m.lamp), lampMat), new THREE.Mesh(merge(m.tail), tailMat));
  const mats = [paintMat];
  if (m.decal) {
    const dm = new THREE.MeshStandardMaterial({ map: decal(), roughness: .5, envMap: env, envMapIntensity: .5 }); mats.push(dm);
    const roof = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 2.2), dm); roof.rotation.x = -Math.PI / 2; roof.position.set(-1.22, 3.212, 0); roof.receiveShadow = true; body.add(roof);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.7), dm); p.position.set(-1.22, 2.1, s * 1.262); if (s < 0) p.rotation.y = Math.PI; body.add(p); }
  }
  const wheels = [];
  m.wheels.forEach(([x, y, z, r, w], i) => {
    const g = wheel(r, w, m.rim), wm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }); mats.push(wm);
    for (const s of [-1, 1]) { const steer = new THREE.Group(), spin = new THREE.Mesh(g, wm); spin.castShadow = true; steer.position.set(x, y, s * z); steer.add(spin); root.add(steer); wheels.push({ steer, spin, r, front: i === 0, y0: y }); }
  });
  return { root, body, wheels, lampMat, tailMat, mats, rear: m.wheels[m.wheels.length - 1] };
}
