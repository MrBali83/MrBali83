// The arc that fills a car from the Tesla coil: one focused band of many thin threads from the ring to one point. The threads are the same path a moment
// apart, as air carries a real arc aside, so they run side by side, fan out where it bends and meet in the point it hits. Drawn in one call.
import * as THREE from 'three';
const SEG = 30, THREADS = 22, KNOTS = 9, SPARKS = 5, BITS = 7, QUADS = (THREADS + 3) * SEG + SPARKS * BITS * 2 + 2, hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
const drift = (k, t) => { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return hash(k, i) * (1 - u) + hash(k, i + 1) * u; }; // a knot of the path wanders from one place to the next
export class Arc {
  constructor(scene) {
    const g = this.g = new THREE.BufferGeometry(), at = (n, v) => { const a = new THREE.BufferAttribute(new Float32Array(QUADS * 4 * n), n).setUsage(THREE.DynamicDrawUsage); g.setAttribute(v, a); return a; }; this.p = at(3, 'position'); this.c = at(3, 'color'); this.s = at(2, 'aS'); const ix = new Uint16Array(QUADS * 6); for (let i = 0; i < QUADS; i++) ix.set([0, 1, 2, 2, 1, 3].map(k => i * 4 + k), i * 6); g.setIndex(new THREE.BufferAttribute(ix, 1));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexColors: true, vertexShader: 'attribute vec2 aS; varying vec2 vS; varying vec3 vC; void main(){ vS=aS; vC=color; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vS; varying vec3 vC; void main(){ float a=clamp(1.-length(vS),0.,1.); gl_FragColor=vec4(vC*a*a,1.); }' })); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 5; scene.add(this.mesh); this.t = 0; this.n = 0; this.share = 1;
    this.V = Array.from({ length: 6 }, () => new THREE.Vector3()); this.path = Array.from({ length: SEG + 1 }, () => new THREE.Vector3()); this.last = this.path.map(() => new THREE.Vector3());
  }
  hide() { this.mesh.visible = false; this.n = 0; }
  along(o, a, b, t, L) { // the path at one moment: knots that wander, and a finer crackle between them. It hangs out to one side and ends exactly in b
    const [U, W] = this.V; U.set(b.x - a.x, 0, b.z - a.z); if (U.lengthSq() < 1e-6) U.x = 1; U.normalize(); W.set(-U.z, 0, U.x);
    for (let i = 0; i <= SEG; i++) { const v = i / SEG, q = v * KNOTS, k = Math.min(KNOTS - 1, Math.floor(q)), f = q - k, m = (c, s) => { const p = j => j <= 0 || j >= KNOTS ? 0 : drift(c + j, t * s + j * .37); return p(k) * (1 - f) + p(k + 1) * f; }, e = Math.sqrt(Math.max(0, Math.sin(Math.PI * v))) * (1 - v * .45), r = L * .15 * Math.max(0, e), z = i && i < SEG ? L * .012 * Math.max(.25, e) : 0, bow = Math.sin(Math.PI * v) * L * .07;
      const x = m(10, 1) * r + hash(i, 5) * z, y = m(40, 1) * r * .8 + hash(i, 9) * z + bow, s = m(70, .8) * r * .5; o[i].set(a.x + (b.x - a.x) * v + W.x * x + U.x * s, a.y + (b.y - a.y) * v + y, a.z + (b.z - a.z) * v + W.z * x + U.z * s); } return o;
  }
  strip(cam, A, B, w0, w1, c, l0, l1) { // a soft edged piece that looks at the camera
    if (this.n >= QUADS) return; const [, , C, D] = this.V, n = this.n++ * 4; C.subVectors(B, A); D.subVectors(cam.position, A).cross(C); const d = D.length() || 1; D.multiplyScalar(1 / d); const p = this.p, q = this.c, s = this.s;
    p.setXYZ(n, A.x + D.x * w0, A.y + D.y * w0, A.z + D.z * w0); p.setXYZ(n + 1, A.x - D.x * w0, A.y - D.y * w0, A.z - D.z * w0); p.setXYZ(n + 2, B.x + D.x * w1, B.y + D.y * w1, B.z + D.z * w1); p.setXYZ(n + 3, B.x - D.x * w1, B.y - D.y * w1, B.z - D.z * w1); for (let k = 0; k < 4; k++) { const l = k < 2 ? l0 : l1; q.setXYZ(n + k, c[0] * l, c[1] * l, c[2] * l); s.setXY(n + k, k % 2 ? 1 : -1, 0); }
  }
  spot(cam, P, r, c) { // a round glow
    if (this.n >= QUADS) return; const n = this.n++ * 4, [, , X, Y] = this.V, m = cam.matrixWorld.elements; X.set(m[0], m[1], m[2]); Y.set(m[4], m[5], m[6]); for (let k = 0; k < 4; k++) { const x = k % 2 ? 1 : -1, y = k < 2 ? -1 : 1; this.p.setXYZ(n + k, P.x + (X.x * x + Y.x * y) * r, P.y + (X.y * x + Y.y * y) * r, P.z + (X.z * x + Y.z * y) * r); this.c.setXYZ(n + k, ...c); this.s.setXY(n + k, x, y); }
  }
  draw(dt, cam, a, b, power) { // power: 0 to 1, it grows at the start and fades at the end
    this.t += dt * 2.6; this.n = 0; const { path, last, t } = this, L = a.distanceTo(b), N = Math.max(13, Math.round(THREADS * this.share)), far = Math.max(1, cam.position.distanceTo(b) / 16), flick = (.86 + .14 * hash(Math.floor(t * 9), 3)) * power;
    this.along(path, a, b, t - .42, L); for (let i = 0; i < SEG; i++) { const v = i / SEG; this.strip(cam, path[i], path[i + 1], .85 - .4 * v, .85 - .4 * (v + 1 / SEG), [.035, .10, .42], flick, flick); }
    for (let k = 0; k < N; k++) { const u = k / (N - 1), o = this.along(last, a, b, t - u * .85, L), edge = k === 0 || k === N - 1 || hash(k, 2) > .55, w = (edge ? .030 : .017) * far, l = (edge ? 1.15 : .5) * (.8 + .2 * hash(k, Math.floor(t * 12))) * flick * Math.sqrt(THREADS / N); for (let i = 0; i < SEG; i++) { const v = i / SEG, h = v < .12 ? 1 + (.12 - v) * 5 : 1 + Math.max(0, v - .72) * 4.5, j = 1 + Math.max(0, v - .72) * 2; this.strip(cam, o[i], o[i + 1], w * j, w * j, [.62, .86, 1.5], l * h, l * h); } }
    const [, , , , P, Q] = this.V; for (let s = 0; s < SPARKS; s++) { const beat = Math.floor(t * 5 + s * .4), r = c => hash(beat * 7 + s, c); if (r(1) < -.35) continue; const i = 2 + Math.floor((r(2) + 1) / 2 * SEG * .62), len = .7 + (r(3) + 1) * .7, dx = r(4), dy = .35 + r(5) * .8, dz = r(6), m = Math.hypot(dx, dy, dz) || 1; for (let fork = 0; fork < 2; fork++) { P.copy(path[i]); for (let q = 1; q <= BITS; q++) { const e = len / BITS * (fork ? .7 : 1); Q.set(P.x + dx / m * e + hash(q + fork * 9, beat + s) * .07 + fork * q * .018, P.y + dy / m * e + hash(q + 20 + fork * 9, beat + s) * .07, P.z + dz / m * e + hash(q + 40 + fork * 9, beat + s) * .07 - fork * q * .02); this.strip(cam, P, Q, .02 * far, .02 * far, [.62, .30, 1.25], flick * (1 - (q - 1) / BITS), flick * (1 - q / BITS)); P.copy(Q); } } }
    this.spot(cam, b, 1.5, [.10 * flick, .24 * flick, .95 * flick]); this.spot(cam, b, .38, [2.2 * flick, 2.6 * flick, 3.2 * flick]);
    for (const [q, w] of [[this.p, 3], [this.c, 3], [this.s, 2]]) { q.clearUpdateRanges(); q.addUpdateRange(0, this.n * 4 * w); q.needsUpdate = true; } this.g.setDrawRange(0, this.n * 6); this.mesh.visible = power > .01;
  }
}
