import * as THREE from 'three';
import { U } from './uniforms.js';
// A real mirror for water and wet ground: the scene is drawn once more, upside down, into a small picture that the ground shader looks things up in.
// update() before the picture is drawn; the ground then reads uMir, uMirM (world place to picture) and uMirP (strength, height of the mirror).
const N = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), V = new THREE.Vector3(), L = new THREE.Vector3(), M = new THREE.Matrix4(), PL = new THREE.Plane(), C4 = new THREE.Vector4(), Q4 = new THREE.Vector4(), HALF = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
export class Mirror {
  constructor(R) { this.R = R; this.cam = new THREE.PerspectiveCamera(); this.t = null; this.k = 0; this.y = NaN; this.old = new THREE.Color(); }
  off() { U.uMirP.value.x = 0; if (this.t) { this.t.dispose(); this.t = null; U.uMir.value = null; } this.k = 0; }
  rest() { U.uMirP.value.x = 0; this.k = 0; } // nothing to mirror just now
  // y: height of the mirror. hide: things that need no reflection, the ground first of all. every: 2 = a new picture only every second time. fresh: the world has jumped, draw now
  update(scene, cam, { y, w, h, strength = 1, hide = [], every = 2, fresh = false }) {
    const R = this.R; w = Math.max(64, Math.round(w)); h = Math.max(64, Math.round(h)); if (cam.position.y < y + .05) { this.rest(); return; }
    if (!this.t || this.t.width !== w || this.t.height !== h) { if (this.t) this.t.dispose(); this.t = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, generateMipmaps: false }); this.k = 0; } U.uMirP.value.set(strength, y, 0, 0); U.uMir.value = this.t.texture;
    if (this.k++ % every && !fresh && Math.abs(y - this.y) < .02) return; this.y = y; const c = this.cam; P.set(0, y, 0);
    V.copy(cam.position); V.y = 2 * y - V.y; c.position.copy(V); M.extractRotation(cam.matrixWorld); L.set(0, 0, -1).applyMatrix4(M).add(cam.position); L.y = 2 * y - L.y; c.up.set(0, 1, 0).applyMatrix4(M).reflect(N); c.lookAt(L); c.near = cam.near; c.far = cam.far; c.updateMatrixWorld(); const m = c.projectionMatrix.copy(cam.projectionMatrix), e = m.elements; e[8] *= -1; e[12] *= -1;
    U.uMirM.value.copy(HALF).multiply(m).multiply(c.matrixWorldInverse);
    // the near plane is laid into the water, so nothing below it gets into the picture (Lengyel's oblique clipping)
    PL.setFromNormalAndCoplanarPoint(N, P).applyMatrix4(c.matrixWorldInverse); C4.set(PL.normal.x, PL.normal.y, PL.normal.z, PL.constant); Q4.set((Math.sign(C4.x) + e[8]) / e[0], (Math.sign(C4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); C4.multiplyScalar(2 / C4.dot(Q4)); e[2] = C4.x; e[6] = C4.y; e[10] = C4.z + 1 - .003; e[14] = C4.w; c.projectionMatrixInverse.copy(m).invert();
    const seen = hide.map(o => o && o.visible), bg = scene.background, auto = R.shadowMap.autoUpdate, need = R.shadowMap.needsUpdate, a = R.getClearAlpha(), to = R.getRenderTarget(); R.getClearColor(this.old); for (const o of hide) if (o) o.visible = false;
    scene.background = null; R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = false; R.setClearColor(0, 0); const on = U.uMirP.value.x; U.uMirP.value.x = 0; U.uMir.value = null; // never read the picture that is being drawn
    try { R.setRenderTarget(this.t); R.clear(); R.render(scene, c); } finally { R.setRenderTarget(to); R.setClearColor(this.old, a); R.shadowMap.autoUpdate = auto; R.shadowMap.needsUpdate = need; scene.background = bg; hide.forEach((o, i) => { if (o) o.visible = seen[i]; }); U.uMirP.value.x = on; U.uMir.value = this.t.texture; }
  }
}
