// Damage numbers over what was hit: one mesh for all of them, a fixed number of places, and hits on the same zombie shortly after each other are added up.
import * as THREE from 'three';
const MOST = 28, DIGITS = 5, LIFE = .8, JOIN = .3, KIND = { '': [1.5, 1.4, 1.2, 1], big: [1, .45, .12, 1.35], blast: [1, .70, .16, .95], fire: [1, .30, .16, .85] };
export class Numbers {
  constructor(scene) {
    const c = document.createElement('canvas'); c.width = 640; c.height = 96; const g = c.getContext('2d'); g.font = '700 84px "Saira Condensed",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; for (let i = 0; i < 10; i++) { g.lineWidth = 14; g.strokeStyle = '#120c08'; g.strokeText(i, i * 64 + 32, 52); g.fillStyle = '#fff'; g.fillText(i, i * 64 + 32, 52); }
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const n = MOST * DIGITS, G = this.g = new THREE.BufferGeometry(), at = (k, s) => { const a = new THREE.BufferAttribute(new Float32Array(n * 4 * s), s); a.setUsage(THREE.DynamicDrawUsage); G.setAttribute(k, a); return a; }; this.p = at('position', 3); this.uv = at('uv', 2); this.c = at('color', 4); const ix = []; for (let i = 0; i < n; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); G.setIndex(ix); G.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(G, new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 40; scene.add(this.mesh); this.l = Array.from({ length: MOST }, () => ({ z: null, k: '', v: 0, t: 9, x: 0, y: 0, h: 0, s: 1 })); this.X = new THREE.Vector3(); this.Y = new THREE.Vector3();
  }
  add(z, v, k) { // the oldest one makes room
    let o = null, old = this.l[0]; for (const q of this.l) { if (q.z === z && q.k === k && q.t < JOIN) { o = q; break; } if (q.t > old.t) old = q; } if (o) { o.v += v; o.n++; o.t = Math.min(o.t, .1); if (o.n > 12) o.z = null; } else { o = old; o.z = z; o.k = k; o.v = v; o.n = 1; o.t = 0; o.s = (o.s % 3) + 1; o.side = k === 'blast' ? .5 : k === 'fire' ? -.5 : (o.s - 2) * .22; } o.x = z.x; o.y = z.z; o.h = (z.y || 0) + 1.9 * z.size;
  }
  clear() { for (const o of this.l) { o.t = 9; o.z = null; } }
  update(dt, cam) {
    let n = 0; const X = this.X.setFromMatrixColumn(cam.matrixWorld, 0), Y = this.Y.setFromMatrixColumn(cam.matrixWorld, 1), { p, uv, c } = this; for (const o of this.l) { if (o.t >= LIFE) { o.z = null; continue; } o.t += dt; const s = String(Math.max(1, Math.round(o.v))).slice(0, DIGITS), K = KIND[o.k], far = Math.hypot(cam.position.x - o.x, cam.position.y - o.h, cam.position.z - o.y), h = far * .030 * Math.tan(cam.fov * .00873) * 2.2 * K[3] * (1 + .5 * Math.max(0, 1 - o.t * 9)), w = h * .667, a = Math.min(1, (LIFE - o.t) * 4), up = h * .6 + o.t * .9, x0 = o.side * h * 2 - s.length * w * .36;
      for (let i = 0; i < s.length; i++) { const d = +s[i], u = x0 + i * w * .72; for (const [j, a1, b1] of CORNER) { const e = n * 4 + j, r = u + a1 * w, y = up + b1 * h; p.setXYZ(e, o.x + X.x * r + Y.x * y, o.h + X.y * r + Y.y * y, o.y + X.z * r + Y.z * y); uv.setXY(e, (d + a1) / 10, b1); c.setXYZW(e, K[0], K[1], K[2], a); } n++; } }
    this.g.setDrawRange(0, n * 6); this.mesh.visible = n > 0; if (n) p.needsUpdate = uv.needsUpdate = c.needsUpdate = true;
  }
}
const CORNER = [[0, 0, 0], [1, 1, 0], [2, 1, 1], [3, 0, 1]];
