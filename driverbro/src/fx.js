import * as THREE from 'three';
import { U, height, inland, shore } from './terrain.js';
import { merge, box, paint, taper, cyl } from './geo.js';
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
        else if(kind>1.){ col=vec3(.86,.92,.88)*uLight; a=smoothstep(.55,.72,n.g*.7+.42*(1.-r)); }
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
      const f = Math.exp(-dt * (p.wet === 1 ? .6 : 1.5)); p.vx = p.vx * f + (p.wet === 1 ? 0 : this.wind * dt); p.vz *= f; p.vy = p.wet === 1 ? p.vy - 13 * dt : p.wet === 2 ? p.vy + 1.2 * dt : p.vy * f; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.vr * dt;
      const s = p.s0 + (p.s1 - p.s0) * (1 - (1 - k) ** 2), a = p.al * Math.min(1, k * 9) * (1 - k) ** 1.3, j = n * 4;
      A[j] = p.x - ox; A[j + 1] = p.y; A[j + 2] = p.z - oz; A[j + 3] = s; B[j] = p.r; B[j + 1] = a; B[j + 2] = p.wet * 2; B[j + 3] = p.wet === 2 ? p.tone : k; n++;
    }
    this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0; this.a.needsUpdate = this.b.needsUpdate = true;
  }
}
export class Tracks {
  constructor(scene, N = 420) {
    this.N = N; this.w = new Float64Array(N * 2 * 4 * 3); this.age = new Float32Array(N * 2); this.i = 0; this.last = null;
    const g = new THREE.BufferGeometry(); this.pos = new THREE.BufferAttribute(new Float32Array(N * 2 * 4 * 3), 3); this.al = new THREE.BufferAttribute(new Float32Array(N * 2 * 4 * 2), 2); g.setAttribute('position', this.pos); g.setAttribute('aA', this.al);
    const ix = []; for (let q = 0; q < N * 2; q++) { const o = q * 4; ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); } g.setIndex(ix);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, vertexShader: 'attribute vec2 aA; varying vec2 vA; void main(){vA=aA; vec4 p=viewMatrix*vec4(position,1.); p.z+=.35; gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 vA; void main(){ float e=abs(vA.x); gl_FragColor=vec4(.23,.125,.05,vA.y*(1.-smoothstep(.55,1.,e))*(.75+.25*sin(e*14.))); }' });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; scene.add(this.mesh);
  }
  add(L, R, w, on, ox, oz) { // L,R = [x,z] of rear wheels
    if (!on) { this.last = null; return; } const pr = this.last; if (pr && Math.hypot(L[0] - pr.L[0], L[1] - pr.L[1]) < .7) return;
    const dx = pr ? L[0] - pr.L[0] : 1, dz = pr ? L[1] - pr.L[1] : 0, l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2;
    const cur = { L, R, nx, nz }; if (pr && l < 6) { [0, 1].forEach(s => { const a = s ? pr.R : pr.L, b = s ? R : L, q = this.i * 2 + s; const v = [[a[0] + pr.nx, a[1] + pr.nz], [a[0] - pr.nx, a[1] - pr.nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz]]; v.forEach((c, k) => { const o = (q * 4 + k) * 3; this.w[o] = c[0]; this.w[o + 1] = height(c[0], c[1]) + .03; this.w[o + 2] = c[1]; this.al.array[(q * 4 + k) * 2] = k % 2 ? 1 : -1; }); this.age[q] = 1; this.put(q, ox, oz); }); this.i = (this.i + 1) % this.N; } this.last = cur;
  }
  put(q, ox, oz) { for (let k = 0; k < 4; k++) { const o = (q * 4 + k) * 3, p = this.pos.array; p[o] = this.w[o] - ox; p[o + 1] = this.w[o + 1]; p[o + 2] = this.w[o + 2] - oz; } this.pos.needsUpdate = true; }
  rebase(ox, oz) { for (let q = 0; q < this.N * 2; q++) this.put(q, ox, oz); }
  update(dt) { const a = this.al.array; for (let q = 0; q < this.N * 2; q++) { if (this.age[q] <= 0) continue; this.age[q] = Math.max(0, this.age[q] - dt / 14); const v = Math.min(1, this.age[q] * 1.6) * .42; for (let k = 0; k < 4; k++) a[(q * 4 + k) * 2 + 1] = v; } this.al.needsUpdate = true; }
}
export class Gulls {
  constructor(scene) {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), body = merge([taper([-.35, .3, .06, -.05], [-.3, .35, .1, .1], '#f4f1ea'), box(.22, .12, .13, '#f4f1ea', .42, .05, 0), box(.14, .04, .04, '#e09a2b', .58, .04, 0), box(.3, .02, .2, '#d8d5cd', -.5, .03, 0)]);
    const wing = s => merge([taper([-.16, .2, 0, 0], [-.16, .2, 0, 0], '#fff')].slice(1).concat([paint((() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([.2, 0, 0, -.18, 0, 0, .24, 0, .62 * s, .24, 0, .62 * s, -.18, 0, 0, -.08, 0, .66 * s], 3)); g.computeVertexNormals(); return g; })(), '#e9e6de')]));
    const tip = s => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([.24, 0, 0, -.08, 0, .04 * s, -.02, 0, .62 * s, .24, 0, 0, -.02, 0, .62 * s, .06, 0, .7 * s], 3)); g.computeVertexNormals(); return paint(g, '#3c3a3a'); };
    this.b = []; for (let i = 0; i < 7; i++) { const g = new THREE.Group(); g.add(new THREE.Mesh(body, m)); const W = [-1, 1].map(s => { const a = new THREE.Mesh(wing(s), m), t = new THREE.Mesh(tip(s), m); t.position.z = .64 * s; a.add(t); g.add(a); return { a, t, s }; }); g.traverse(o => { o.castShadow = true; o.frustumCulled = false; }); g.scale.setScalar(1.5); scene.add(g); this.b.push({ g, W, ph: i * 1.7, fl: i < 4 ? 0 : 1, k: i }); }
    this.f = [{ x: -20, z: -6, dir: .2 }, { x: 60, z: 30, dir: 2.6 }];
  }
  update(dt, t, car, ox, oz, num) {
    for (const f of this.f) { // sea birds: they stay along the beach and turn back to the water when they stray inland
      const far = Math.hypot(f.x - car.x, f.z - car.z) > 95; if (far) { f.off = true; const x = car.x + (Math.random() - .5) * 150, z = shore(x) + (Math.random() - .6) * 24, d = Math.hypot(x - car.x, z - car.z); if (d > 58 && d < 92) { f.x = x; f.z = z; f.off = false; f.dir = Math.atan2(car.z - z, car.x - x) + (Math.random() - .5); } else continue; }
      const sp = 9, back = inland(f.x, f.z) - 16; f.dir += Math.sin(t * .23 + f.z) * .25 * dt; if (back > 0) f.dir += Math.sin(-Math.PI / 2 - f.dir) * Math.min(1.4, back * .08) * dt; f.x += Math.cos(f.dir) * sp * dt; f.z += Math.sin(f.dir) * sp * dt; }
    for (const b of this.b) { const f = this.f[b.fl]; b.g.visible = b.k < num && !f.off; if (!b.g.visible) continue; const q = b.k % 4, bx = -q * 2.6, bz = (q % 2 ? 1 : -1) * q * 1.6 + Math.sin(t * .8 + b.ph) * .8, c = Math.cos(f.dir), s = Math.sin(f.dir), x = f.x + c * bx - s * bz, z = f.z + s * bx + c * bz; b.g.position.set(x - ox, 9 + Math.sin(t * .6 + b.ph) * 1.2 + Math.max(0, height(x, z) * .7), z - oz); b.g.rotation.y = -f.dir; const gl = .5 + .5 * Math.sin(t * .5 + b.ph), fl = Math.sin(t * 9 + b.ph) * (.15 + .55 * gl); for (const w of b.W) { w.a.rotation.x = -w.s * (fl + .12); w.t.rotation.x = -w.s * (fl * .6 - .25); } }
  }
}

export class Drips { // oil spots left by a holed engine
  constructor(scene, n = 90) { this.n = n; this.i = 0; this.l = []; this.o = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#120d0a', transparent: true, opacity: .62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -9 }), n); this.o.count = 0; this.o.frustumCulled = false; this.o.renderOrder = 1; scene.add(this.o); this.M = new THREE.Matrix4(); }
  add(x, z, s, ox, oz) { this.l[this.i] = [x, height(x, z) + .05, z, s]; this.i = (this.i + 1) % this.n; this.rebase(ox, oz); }
  rebase(ox, oz) { this.l.forEach((d, i) => { this.M.makeScale(d[3], 1, d[3] * .8).setPosition(d[0] - ox, d[1], d[2] - oz); this.o.setMatrixAt(i, this.M); }); this.o.count = this.l.length; this.o.instanceMatrix.needsUpdate = true; }
}
