import * as THREE from 'three';
// A finely built car throws the same shadow as a coarse one: the shadow map cannot show anything smaller than a few centimetres.
// lightShadow(root, sun) gives every mesh that casts a shadow a coarse twin which only the light sees, and takes the fine one out of the shadow map.
// The twin shares the positions of the original, so dents, doors, steering and torn off panels stay right. Call it once per model.
const LAYER = 5;
export function coarse(geo, cell) { // joins all corners inside one small cube and drops the triangles that vanish
  const P = geo.attributes.position, X = geo.index, n = X ? X.count : P.count, first = new Map(), id = new Uint32Array(P.count), out = [];
  for (let i = 0; i < P.count; i++) { const k = (Math.round(P.getX(i) / cell) + 512) * 1048576 + (Math.round(P.getY(i) / cell) + 512) * 1024 + Math.round(P.getZ(i) / cell) + 512; let v = first.get(k); if (v === undefined) first.set(k, v = i); id[i] = v; }
  const seen = new Set(); for (let i = 0; i < n; i += 3) { const [a, b, c] = [0, 1, 2].map(j => id[X ? X.getX(i + j) : i + j]); if (a === b || b === c || a === c) continue; const k = a < b && a < c ? `${a},${b},${c}` : b < c ? `${b},${c},${a}` : `${c},${a},${b}`; if (!seen.has(k)) { seen.add(k); out.push(a, b, c); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', P); if (geo.attributes.normal) g.setAttribute('normal', geo.attributes.normal); /* unused, but without it the shadow would need a shader of its own */ g.setIndex(out); return g;
}
export function lightShadow(root, sun, cell = .075) {
  sun.shadow.camera.layers.enable(LAYER); const twins = new Map(), l = []; root.traverse(o => { if (o.isMesh && o.castShadow && !o.isInstancedMesh && !Array.isArray(o.material)) l.push(o); });
  for (const o of l) { let g = twins.get(o.geometry); if (!g) { twins.set(o.geometry, g = coarse(o.geometry, cell)); o.geometry.addEventListener('dispose', () => g.dispose()); } const t = new THREE.Mesh(g, o.material); t.layers.set(LAYER); t.castShadow = true; t.frustumCulled = false; t.userData.twin = true; o.castShadow = false; o.add(t); }
}
