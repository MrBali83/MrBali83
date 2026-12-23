import * as THREE from 'three';
import { U } from './uniforms.js';
// Dust, smoke, fire and spray; tyre tracks; oil spots; loose panels, glass and splinters. All of them reuse their slots.
export const MIST = 1.25; // `wet` of emit(): 0 dust, 1 drops of water, MIST fine spray, 2 smoke, 3 fire
export class Dust {
  constructor(scene, cap = 1100) {
    this.wind = .9; this.cap = cap; this.n = 0; this.max = cap; this.p = Array.from({ length: cap }, () => ({ life: 0, t: 1 })); this.i = 0;
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.attributes.position = q.attributes.position;
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.a.usage = this.b.usage = THREE.DynamicDrawUsage; g.setAttribute('aP', this.a); g.setAttribute('aQ', this.b);
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uNoise: U.uNoise, uLight: { value: new THREE.Color(1, 1, 1) }, uSunV: { value: new THREE.Vector3(0, 1, 0) } },
      vertexShader: `attribute vec4 aP; attribute vec4 aQ; varying vec2 vU; varying vec4 vQ; varying vec2 vR;
      void main(){ vU=position.xy*2.; vQ=aQ; float c=cos(aQ.x),s=sin(aQ.x); vR=mat2(c,-s,s,c)*vU; vec4 mv=viewMatrix*vec4(aP.xyz,1.); mv.xy+=position.xy*aP.w; mv.z+=aP.w*.28; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform sampler2D uNoise; uniform vec3 uLight; uniform vec3 uSunV; varying vec2 vU; varying vec4 vQ; varying vec2 vR;
      void main(){ float r=length(vU); if(r>1.) discard; vec4 n=texture2D(uNoise,vR*.13+vQ.xx*.37); float kind=vQ.z;
        float a=(1.-smoothstep(.05,1.,r))*smoothstep(.16,.62,n.a*.65+.45*(1.-r));
        // light each puff like a little cloud, bright towards the sun
        vec3 nv=normalize(vec3(vU+(n.rg-.5)*1.3,sqrt(max(0.,1.-r*r))+.25)); float li=.62+.55*dot(nv,uSunV);
        vec3 col=vec3(.95,.74,.49)*(li+.25*(n.r-.5))*uLight;
        if(kind>5.){ float h=clamp(1.25-vQ.w*1.5-.5*r+.5*(n.g-.5),0.,1.); col=mix(vec3(.10,.06,.05),mix(vec3(1.,.13,.01),vec3(1.,.60,.16),h*h),smoothstep(.05,.45,h)); a=smoothstep(.2,.5,n.g*.6+.6*(1.-r)); }
        else if(kind>3.){ col=mix(vec3(.05),vec3(.34,.33,.33),vQ.w)*(.5+li*.6)*(uLight*.7+.15); }
        else if(kind>1.){ // water: white with a little of the sky, never the colour of the sand
          vec3 L=mix(vec3(dot(uLight,vec3(.3,.5,.2))),uLight,.30);
          if(kind>2.3){ a=(1.-r*r)*(1.-r*r)*smoothstep(.40,.92,n.a*.85+.38*(1.-r)+.10*(1.-vQ.w)); col=mix(vec3(.56,.70,.76),vec3(1.02,1.03,1.03),clamp(li*.95,0.,1.))*L; } // fine spray
          else { a=0.; float li2=.8; for(int i=0;i<2;i++){ float s=i==0?1.:1.9; vec2 g=vR*vec2(.35,.35)*s+vU*vec2(4.6,3.0)*s+vQ.xx*(3.1+float(i)*5.); vec2 c=floor(g); vec3 h=fract(sin(vec3(dot(c,vec2(12.98,78.23)),dot(c,vec2(39.35,11.14)),dot(c,vec2(73.16,52.24)))+vQ.x)*43758.5); vec2 q=(fract(g)-.5-(h.xy-.5)*.5)*vec2(1.,.80); float rad=(.07+.30*h.z*h.z*h.z)*(1.-.45*vQ.w), l=length(q); float k=1.-smoothstep(rad*.45,rad,l); if(k>a){ a=k; li2=.62+.55*clamp(.5+q.y/max(rad,.02)*.6,0.,1.); } } // single drops
            a*=1.-smoothstep(.55,1.,r); col=vec3(.93,.98,1.02)*li2*1.12*L; } }
        gl_FragColor=vec4(col,a*vQ.y);
        #include <colorspace_fragment>
      }`,
    });
    this.mat = m; this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh);
  }
  emit(x, y, z, vx, vy, vz, s0, s1, life, al, wet = 0, tone = 0) { const p = this.p[this.i]; this.i = (this.i + 1) % this.max; Object.assign(p, { x, y, z, vx, vy, vz, s0, s1, life, t: 0, al, wet, tone, r: Math.random() * 6.28, vr: (Math.random() - .5) * .8 }); }
  update(dt, ox, oz) {
    let n = 0; const A = this.a.array, B = this.b.array;
    for (let i = 0; i < this.max; i++) {
      const p = this.p[i]; if (p.t >= p.life) continue; p.t += dt; const k = p.t / p.life; if (k >= 1) { p.t = p.life; continue; }
      const f = Math.exp(-dt * (p.wet === 1 ? .6 : p.wet === MIST ? 2.4 : 1.5)); p.vx = p.vx * f + (p.wet === 1 ? 0 : this.wind * dt); p.vz *= f; p.vy = p.wet === 1 ? p.vy - 11 * dt : p.wet === MIST ? p.vy * f - 3.2 * dt : p.wet === 2 ? p.vy + 1.2 * dt : p.vy * f; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.vr * dt;
      const s = p.s0 + (p.s1 - p.s0) * (1 - (1 - k) ** 2), a = p.al * Math.min(1, k * 9) * (1 - k) ** 1.3, j = n * 4;
      A[j] = p.x - ox; A[j + 1] = p.y; A[j + 2] = p.z - oz; A[j + 3] = s; B[j] = p.r; B[j + 1] = a; B[j + 2] = p.wet * 2; B[j + 3] = p.wet === 2 ? p.tone : k; n++;
    }
    this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0; this.a.needsUpdate = this.b.needsUpdate = true;
  }
}
export class Tracks {
  constructor(scene, height, N = 420) { this.height = height;
    this.N = N; this.w = new Float64Array(N * 2 * 4 * 3); this.age = new Float32Array(N * 2); this.i = 0; this.last = null;
    const g = new THREE.BufferGeometry(); this.pos = new THREE.BufferAttribute(new Float32Array(N * 2 * 4 * 3), 3); this.al = new THREE.BufferAttribute(new Float32Array(N * 2 * 4 * 2), 2); g.setAttribute('position', this.pos); g.setAttribute('aA', this.al);
    const ix = []; for (let q = 0; q < N * 2; q++) { const o = q * 4; ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); } g.setIndex(ix);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, vertexShader: 'attribute vec2 aA; varying vec2 vA; void main(){vA=aA; vec4 p=viewMatrix*vec4(position,1.); p.z+=.35; gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 vA; void main(){ float e=abs(vA.x); gl_FragColor=vec4(.23,.125,.05,vA.y*(1.-smoothstep(.55,1.,e))*(.75+.25*sin(e*14.))); }' });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; scene.add(this.mesh);
  }
  add(L, R, w, on, ox, oz) { // L,R = [x,z] of rear wheels
    if (!on) { this.last = null; return; } const pr = this.last; if (pr && Math.hypot(L[0] - pr.L[0], L[1] - pr.L[1]) < .7) return;
    const dx = pr ? L[0] - pr.L[0] : 1, dz = pr ? L[1] - pr.L[1] : 0, l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2;
    const cur = { L, R, nx, nz }; if (pr && l < 6) { [0, 1].forEach(s => { const a = s ? pr.R : pr.L, b = s ? R : L, q = this.i * 2 + s; const v = [[a[0] + pr.nx, a[1] + pr.nz], [a[0] - pr.nx, a[1] - pr.nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz]]; v.forEach((c, k) => { const o = (q * 4 + k) * 3; this.w[o] = c[0]; this.w[o + 1] = this.height(c[0], c[1]) + .03; this.w[o + 2] = c[1]; this.al.array[(q * 4 + k) * 2] = k % 2 ? 1 : -1; }); this.age[q] = 1; this.put(q, ox, oz); }); this.i = (this.i + 1) % this.N; } this.last = cur;
  }
  put(q, ox, oz) { for (let k = 0; k < 4; k++) { const o = (q * 4 + k) * 3, p = this.pos.array; p[o] = this.w[o] - ox; p[o + 1] = this.w[o + 1]; p[o + 2] = this.w[o + 2] - oz; } this.pos.needsUpdate = true; }
  rebase(ox, oz) { for (let q = 0; q < this.N * 2; q++) this.put(q, ox, oz); }
  update(dt) { const a = this.al.array; for (let q = 0; q < this.N * 2; q++) { if (this.age[q] <= 0) continue; this.age[q] = Math.max(0, this.age[q] - dt / 14); const v = Math.min(1, this.age[q] * 1.6) * .42; for (let k = 0; k < 4; k++) a[(q * 4 + k) * 2 + 1] = v; } this.al.needsUpdate = true; }
}
export class Drips { // oil spots left by a holed engine
  constructor(scene, height, n = 90) { this.height = height; this.n = n; this.i = 0; this.l = []; this.o = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#120d0a', transparent: true, opacity: .62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -9 }), n); this.o.count = 0; this.o.frustumCulled = false; this.o.renderOrder = 1; scene.add(this.o); this.M = new THREE.Matrix4(); }
  add(x, z, s, ox, oz) { this.l[this.i] = [x, this.height(x, z) + .05, z, s]; this.i = (this.i + 1) % this.n; this.rebase(ox, oz); }
  rebase(ox, oz) { this.l.forEach((d, i) => { this.M.makeScale(d[3], 1, d[3] * .8).setPosition(d[0] - ox, d[1], d[2] - oz); this.o.setMatrixAt(i, this.M); }); this.o.count = this.l.length; this.o.instanceMatrix.needsUpdate = true; }
}
/* ---- loose parts, glass and splinters ---- */
export class Debris {
  constructor(scene, height) {
    this.scene = scene; this.height = height; this.l = []; const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .06, -.05, 0, -.04, .06, 0, -.03], 3)); tri.computeVertexNormals();
    const mk = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); scene.add(o); return { o, l: [], n, i: 0 }; };
    this.glass = mk(tri, new THREE.MeshStandardMaterial({ color: '#bfe0e2', roughness: .1, metalness: .4, side: THREE.DoubleSide, emissive: '#3b5558', emissiveIntensity: .5 }), 160); this.wood = mk(new THREE.BoxGeometry(1, .05, .16), new THREE.MeshLambertMaterial(), 150); this.wood.o.castShadow = true; this.metal = mk(new THREE.BoxGeometry(.17, .014, .10), new THREE.MeshStandardMaterial({ roughness: .5, metalness: .2 }), 110);
    this.spark = { l: [], n: 140, i: 0, o: new THREE.InstancedMesh(new THREE.BoxGeometry(1, .022, .022), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.9, .9) }), 140) }; this.spark.o.frustumCulled = false; this.spark.o.count = 0; scene.add(this.spark.o); this.XA = new THREE.Vector3(1, 0, 0);
    this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.P = new THREE.Vector3(); this.S = new THREE.Vector3(); this.E = new THREE.Euler();
  }
  shard(k, x, y, z, vx, vy, vz, s, c) { const b = this[k], o = { x, y, z, vx, vy, vz, s, c, t: 0, e: [Math.random() * 6, Math.random() * 6, Math.random() * 6], w: [0, 0, 0].map(() => (Math.random() - .5) * 22) }; b.l[b.i] = o; b.i = (b.i + 1) % b.n; }
  burst(k, n, x, y, z, vx, vz, sp, s, c) { for (let i = 0; i < n; i++) { const j = () => Math.random() - .5; this.shard(k, x + j() * .9, y + j() * .5, z + j() * .9, vx + j() * sp, 1.5 + Math.random() * sp * .5, vz + j() * sp, s * (.5 + Math.random()), c); } }
  sparks(n, x, y, z, vx, vz, sp) { const b = this.spark, j = () => Math.random() - .5; for (let i = 0; i < n; i++) { b.l[b.i] = { x, y, z, vx: vx + j() * sp, vy: 1 + Math.random() * sp * .45, vz: vz + j() * sp, t: 0, d: .35 + Math.random() * .75 }; b.i = (b.i + 1) % b.n; } } // glowing streaks, as long as they are fast
  wheel(model, i, car, kick) { // a wheel tears off, bounces and rolls on by itself until it falls over
    const w = model.wheels[i], m = new THREE.Mesh(w.spin.geometry, w.spin.material), q = w.steer.position.clone().applyQuaternion(car.q).add(car.ref(new THREE.Vector3())), h = Math.atan2(car.vz, car.vx) + (Math.random() - .5) * .5, sp = Math.max(5, Math.hypot(car.vx, car.vz) * .85); m.castShadow = true; m.frustumCulled = false; this.scene.add(m); const s = i % 2 ? 1 : -1, fx = Math.cos(car.a || 0), fz = Math.sin(car.a || 0);
    this.l.push({ m, keep: 1, x: q.x, y: q.y, z: q.z, vx: Math.cos(h) * sp - fz * s * kick, vy: 2.5 + kick * .5, vz: Math.sin(h) * sp + fx * s * kick, w: new THREE.Vector3(), t: 0, roll: { r: model.geo.wheels[i >> 1][3], s, a: 0, lean: 0, h: Math.atan2(Math.sin(h) * sp + fx * s * kick, Math.cos(h) * sp - fz * s * kick) } }); if (this.l.length > 18) this.drop(this.l.shift());
  }
  part(model, p, car, kick) { // the panel itself flies off
    const c = p.c, m = new THREE.Mesh(p.mesh.geometry.clone(), p.mat.clone()); m.material.onBeforeCompile = p.mat.onBeforeCompile; m.material.customProgramCacheKey = p.mat.customProgramCacheKey; m.geometry.translate(p.pv[0] - c.x, p.pv[1] - c.y, p.pv[2] - c.z); m.castShadow = true; m.frustumCulled = false; const w = c.clone().applyQuaternion(car.q), o = car.ref(new THREE.Vector3()).add(w); m.quaternion.copy(car.q); this.scene.add(m); w.y = 0; w.normalize(); const j = () => Math.random() - .5;
    this.l.push({ m, x: o.x, y: o.y, z: o.z, vx: car.vx * .75 + w.x * kick + j() * 3, vy: 3 + Math.random() * 3 + kick * .3, vz: car.vz * .75 + w.z * kick + j() * 3, w: new THREE.Vector3(j(), j(), j()).multiplyScalar(11), t: 0 }); if (this.l.length > 18) this.drop(this.l.shift());
  }
  rolling(o, dt, ox, oz) {
    const k = o.roll; o.vy -= 18 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; const g = this.height(o.x, o.z) + k.r * Math.cos(k.lean) + .10 * Math.sin(k.lean); let v = Math.hypot(o.vx, o.vz);
    if (o.y < g) { o.y = g; if (o.vy < -1.6) o.vy *= -.48; else { o.vy = 0; const e = 1.5, sx = (this.height(o.x + e, o.z) - this.height(o.x - e, o.z)) / (2 * e), sz = (this.height(o.x, o.z + e) - this.height(o.x, o.z - e)) / (2 * e); if (k.lean < .5) { o.vx -= sx * 9 * dt; o.vz -= sz * 9 * dt; } const f = Math.exp(-dt * (k.lean > .5 ? 5 : .38)); o.vx *= f; o.vz *= f; } v = Math.hypot(o.vx, o.vz); if (v > .5 && k.lean < .5) k.h = Math.atan2(o.vz, o.vx); if (v < 2.6 || o.t > 9) k.lean = Math.min(Math.PI / 2, k.lean + dt * (.25 + k.lean * 4)); }
    k.a += v / k.r * dt * (k.lean > 1 ? 0 : 1); o.m.quaternion.setFromEuler(this.E.set(k.s * k.lean, -k.h, -k.a, 'YXZ')); this.E.order = 'XYZ'; o.m.position.set(o.x - ox, o.y, o.z - oz);
  }
  drop(o) { this.scene.remove(o.m); if (o.keep) return; /* a wheel shares its shape with the car */ o.m.geometry.dispose(); o.m.material.dispose(); }
  update(dt, ox, oz) {
    for (let i = this.l.length - 1; i >= 0; i--) { const o = this.l[i]; o.t += dt; if (o.t > 40) { this.drop(o); this.l.splice(i, 1); continue; } if (o.roll) { this.rolling(o, dt, ox, oz); continue; } o.vy -= 18 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; const g = this.height(o.x, o.z) + .12; if (o.y < g) { o.y = g; o.vy = o.vy < -2 ? o.vy * -.32 : 0; const f = Math.exp(-dt * 7); o.vx *= f; o.vz *= f; o.w.multiplyScalar(Math.exp(-dt * 9)); } const a = o.w.length() * dt; if (a > 1e-4) o.m.quaternion.premultiply(this.Q.setFromAxisAngle(this.P.copy(o.w).normalize(), a)); o.m.position.set(o.x - ox, o.y, o.z - oz); }
    { const b = this.spark; let n = 0; for (const o of b.l) { if (o.t > o.d) continue; o.t += dt; o.vy -= 15 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; const g = this.height(o.x, o.z) + .03; if (o.y < g) { o.y = g; o.vy *= -.35; o.vx *= .7; o.vz *= .7; } const k = 1 - o.t / o.d, v = Math.hypot(o.vx, o.vy, o.vz) || 1; this.P.set(o.vx / v, o.vy / v, o.vz / v); this.Q.setFromUnitVectors(this.XA, this.P); this.S.set(Math.min(.9, .05 + v * .034) * (.3 + .7 * k), .3 + k, .3 + k); this.P.set(o.x - ox, o.y, o.z - oz); b.o.setMatrixAt(n++, this.M.compose(this.P, this.Q, this.S)); } b.o.count = n; b.o.visible = n > 0; b.o.instanceMatrix.needsUpdate = true; }
    for (const k of ['glass', 'wood', 'metal']) { const b = this[k]; let n = 0; for (const o of b.l) { if (!o || o.t > 14) continue; o.t += dt; o.vy -= 18 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; const g = this.height(o.x, o.z) + .04; if (o.y < g) { o.y = g; o.vy = o.vy < -2 ? o.vy * -.3 : 0; const f = Math.exp(-dt * 8); o.vx *= f; o.vz *= f; o.w = o.w.map(v => v * f); if (k === 'wood') { o.e[0] *= f; o.e[2] *= f; } } o.e = o.e.map((v, i) => v + o.w[i] * dt); const s = o.s * (o.t > 13 ? 14 - o.t : 1) + .001; this.P.set(o.x - ox, o.y, o.z - oz); this.Q.setFromEuler(this.E.set(...o.e)); k === 'wood' ? this.S.set(s, 1, 1) : this.S.setScalar(s); b.o.setMatrixAt(n, this.M.compose(this.P, this.Q, this.S)); const c = o.c || [1, 1, 1]; b.o.instanceColor.setXYZ(n, c[0], c[1], c[2]); n++; } b.o.count = n; b.o.visible = n > 0; b.o.instanceMatrix.needsUpdate = b.o.instanceColor.needsUpdate = true; }
  }
}
