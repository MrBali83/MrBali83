import * as THREE from 'three';
import LOGO from './art/mrbali83.webp';
// The round MrBali83 magnet on both front doors, small or big. It follows the shape of the door, opens with it and is lost with it.
const SIZES = [0, .21, .34], RING = 4, SEG = 28, TAU = Math.PI * 2; // SIZES: the radius in metres it would like to have
let mat; function badge() { // one for all cars; the picture arrives a moment later
  if (mat) return mat; mat = new THREE.MeshStandardMaterial({ color: '#17130c', roughness: .5, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const i = new Image(); i.onload = () => { const e = document.createElement('canvas'), n = 256; e.width = e.height = n; const c = e.getContext('2d'); c.drawImage(i, 0, 0, n, n); c.strokeStyle = '#c9a23c'; c.lineWidth = 7; c.beginPath(); c.arc(n / 2, n / 2, n / 2 - 3, 0, TAU); c.stroke(); const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; mat.map = t; mat.color.set('#fff'); mat.needsUpdate = true; }; i.src = LOGO; return mat;
}
function outmost(tri, x, y, s) { // how far out the triangles reach at this point of the door
  let best = null; for (const p of tri) for (let i = 0; i < p.length; i += 9) { const ax = p[i], ay = p[i + 1], bx = p[i + 3], by = p[i + 4], cx = p[i + 6], cy = p[i + 7], d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(d) < 1e-9) continue; const u = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d, v = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d; if (u < -.001 || v < -.001 || u + v > 1.001) continue; const z = p[i + 2] * u + p[i + 5] * v + p[i + 8] * (1 - u - v); if (best === null || z * s > best * s) best = z; } return best;
}
const flat = g => (g.index ? g.toNonIndexed() : g).attributes.position.array;
export function magnet(model, size) { // size: 0 none, 1 small, 2 big
  model.magnet = null; if (!size) return; const all = [];
  for (const [n, s] of [['doorL', -1], ['doorR', 1]]) {
    const door = model.parts[n], pane = !door && model.panes && model.panes.find(q => q.pane === 'winFront' + n[4]), p = door || pane && model.parts.shell; if (!p) continue; /* vans and buses have their doors in one piece with the body */ const a = p.base, N = p.baseN, face = []; let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (let i = 0; i < a.length; i += 9) { if ((N[i + 2] + N[i + 5] + N[i + 8]) * s < 1.5) continue; if (pane) { if (Math.min(a[i], a[i + 3], a[i + 6]) + p.pv[0] > pane.x + .5 || Math.max(a[i], a[i + 3], a[i + 6]) + p.pv[0] < pane.x - .5) continue; } for (let j = 0; j < 9; j++) face.push(a[i + j]); for (let j = 0; j < 9; j += 3) { x0 = Math.min(x0, a[i + j]); x1 = Math.max(x1, a[i + j]); y0 = Math.min(y0, a[i + j + 1]); y1 = Math.max(y1, a[i + j + 1]); } } if (!face.length) continue;
    const w = model.parts['winD' + n[4]] || model.parts['win' + n[4]]; if (w) { let b = 9; for (let i = 1; i < w.base.length; i += 3) b = Math.min(b, w.base[i] + w.pv[1] - p.pv[1]); y1 = Math.min(y1, b); } // below the window
    if (pane) { x0 = pane.x - pane.w / 2 - p.pv[0]; x1 = pane.x + pane.w / 2 - p.pv[0]; y1 = pane.y - pane.h / 2 - .04 - p.pv[1]; y0 = Math.max(y0, y1 - .75); }
    const r = Math.min(SIZES[size], (x1 - x0) / 2 - .04, (y1 - y0) / 2 - .03); if (r < .08) continue; let cx = 0, cy = 0, low = 1e9; const free = [(x1 - x0) / 2 - .02 - r, (y1 - y0) / 2 - .02 - r];
    const skin = [face], over = p.mesh.children.filter(m => m.isMesh && m.geometry && !m.userData.magnet).map(m => flat(m.geometry)), pts = [[0, 0]]; for (let i = 1; i <= RING; i++) for (let k = 0; k < SEG; k++) pts.push([Math.cos(k / SEG * TAU) * i / RING, Math.sin(k / SEG * TAU) * i / RING]);
    for (const i of [0, -.5, .5, -1, 1]) for (const j of [0, -.5, .5, -1, 1]) { // the smoothest place: not over the handle, not over the wheel arch
      const x = (x0 + x1) / 2 + i * Math.min(.18, free[0]), y = (y0 + y1) / 2 + j * free[1]; let miss = 0, m = 0; const l = []; for (let k = 0; k < pts.length; k += 3) { const q = outmost(skin, x + pts[k][0] * r, y + pts[k][1] * r, s); if (q === null) miss++; else l.push([pts[k][1], q * s]); }
      for (const [v, q] of l) for (const [w, o] of l) if (Math.abs(v - w) < .12) m = Math.max(m, Math.abs(q - o)); /* at the same height the door is even, unless something sticks out */ const bad = miss * .05 + m + (Math.abs(i) + Math.abs(j)) * .004; if (bad < low) { low = bad; cx = x; cy = y; } }
    const z = pts.map(([u, v]) => outmost(skin, cx + u * r, cy + v * r, s)), known = z.filter(q => q !== null); if (!known.length) continue; const mean = known.reduce((q, v) => q + v, 0) / known.length; let lift = .006; if (over.length) pts.forEach(([u, v], i) => { const o = outmost(over, cx + u * r, cy + v * r, s); if (o !== null) lift = Math.max(lift, (o - (z[i] ?? mean)) * s + .004); }); // on top of the plates, if there are any
    const P = [], U = [], I = []; pts.forEach(([u, v], i) => { P.push(cx + u * r, cy + v * r, (z[i] ?? mean) + s * lift); U.push(.5 + u * s * .5, .5 + v * .5); }); for (let k = 0; k < SEG; k++) { const q = (i, k) => 1 + (i - 1) * SEG + k % SEG, t = (a, b, c) => s > 0 ? I.push(a, b, c) : I.push(a, c, b); t(0, q(1, k), q(1, k + 1)); for (let i = 1; i < RING; i++) { t(q(i, k), q(i + 1, k), q(i + 1, k + 1)); t(q(i, k), q(i + 1, k + 1), q(i, k + 1)); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, badge()); m.userData.magnet = true; m.receiveShadow = true; m.frustumCulled = false; p.mesh.add(m); all.push(m);
  }
  model.magnet = { all, size };
}
