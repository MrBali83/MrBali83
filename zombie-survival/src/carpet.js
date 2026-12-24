// What grows and lies on the ground around the car: a carpet of grass tufts and loose stones that comes along, so only the part you see has to be drawn.
// Every tuft finds its own place in the shader: the height of the land, the colour of the ground under it, and whether anything grows there at all.
import * as THREE from 'three';
import { U, thin } from 'engine';
import { SHAPE, GAS } from './land.js';
const REACH = 30, R = Math.random; // metres from the middle to the edge
const LOWEST = [.80, 9, .90, 9, .84, .82, .64]; // from how much green against red the ground counts as grown over, per map. 9: nothing but stones there
const HEAD = `attribute vec3 aAt; attribute float aTip; uniform sampler2D uNoise; uniform float uDetail,uTime,uWind,uLow,uGrass; uniform vec2 uMid; uniform vec4 uTyre; uniform vec2 uTyre2; vec2 vL; varying vec3 vTuft; ${SHAPE.glsl}
  vec3 groundAt(vec2 p){ vL=p; vec2 w=p; float d=inlandL(p); vec4 n1=texture2D(uNoise,w/256.), n2=texture2D(uNoise,w/32.), n3=texture2D(uNoise,vec2(w.x*3.+w.y,w.y*3.-w.x)/64.), gr=texture2D(uNoise,w/4.); vec3 sand=vec3(0.); ${SHAPE.land} return sand*(.93+.14*n2.r); }
  vec3 cPlace(vec3 q){ float S=${(REACH * 2).toFixed(1)}; vec2 p=(aAt.xy+floor(uMid/S-aAt.xy+.5))*S; /* the copy of this tuft that is nearest to the car */
    float s=streetL(p), edge=1.-smoothstep(${(REACH * .72).toFixed(1)},${REACH.toFixed(1)},length(p-uMid)), in_=inlandL(p), rnd=fract(aAt.z*7.31); vec2 g=abs(p-vec2(${GAS.x}.,${GAS.z}.)); float free=step(.5,max(g.x-10.4,g.y-10.)+.5)*smoothstep(9.,22.,in_+6.*rnd); float size=edge*free*step(uMap>5.5?3.4+rnd*1.6:uMap>4.5?6.3:4.1+rnd*.8,s); if(size<.02){ vTuft=vec3(0.); return vec3(p.x,-90.,p.y); } /* nothing here: do not work it all out */
    vec3 c=groundAt(p); float hi=max(c.r,max(c.g,c.b)), lo=min(c.r,min(c.g,c.b)), grow=smoothstep(uLow-.06,uLow+.05,c.g/max(c.r,.001))*smoothstep(.22,.38,(hi-lo)/max(hi,.001));
    if(uGrass>.5){ size*=step(rnd,.15+.85*grow)*step(.12,grow); float lush=texture2D(uNoise,p/21.).g; size*=(.75+.75*fract(aAt.z*3.7))*(.62+1.1*smoothstep(.34,.66,lush)); /* it stands in clumps */ vTuft=c*mix(vec3(.42,.46,.38),uMap>5.5?vec3(1.62,1.50,1.18):vec3(1.42,1.72,1.02),aTip)*(.74+.52*fract(aAt.z*11.3)); } else { size*=.35+1.1*pow(fract(aAt.z*5.1),4.); vTuft=mix(c,vec3(dot(c,vec3(.333))),.5)*(.92+.55*fract(aAt.z*9.7)); }
    float a=aAt.z*6.2832, cs=cos(a), sn=sin(a); q.xz=vec2(cs*q.x-sn*q.z,sn*q.x+cs*q.z); q*=size;
    if(uGrass>.5){ float y=q.y; vec2 wind=vec2(.8,.6)*(sin(uTime*(1.5+.5*uWind)+p.x*.35+p.y*.27)+.45*sin(uTime*3.7+p.x*1.3+aAt.z*9.))*.10*min(uWind,2.); q.xz+=wind*aTip*size; vec2 r=p-uTyre.xy; r=vec2(dot(r,uTyre.zw),dot(r,vec2(-uTyre.w,uTyre.z))); float under=(1.-smoothstep(uTyre2.x-.2,uTyre2.x+.5,abs(r.x)))*(1.-smoothstep(uTyre2.y-.1,uTyre2.y+.4,abs(r.y))); q.y*=1.-.86*under; /* the car presses it down */ }
    return vec3(p.x,heightL(p)-.015,p.y)+q; }`;
function tuft() { // seven curved blades: each two pieces that lean outwards
  const P = [], T = [], N = [], I = [], C = new THREE.Vector3(); for (let b = 0; b < 7; b++) { const a = b * 2.4, r = .03 + .016 * b, h = .20 + (b * 5 % 7) * .035, w = .024, x = Math.cos(a), z = Math.sin(a), at = (o, y, k) => [x * (r + o) - z * k, y, z * (r + o) + x * k], A = [at(0, 0, -w), at(0, 0, w), at(.07, h * .62, w * .8), at(.07, h * .62, -w * .8), at(.19, h, 0)]; n = b * 5; for (const q of A) { P.push(...q); T.push(q[1] / h); C.set(x * .45, 1, z * .45).normalize(); N.push(C.x, C.y, C.z); } I.push(n, n + 1, n + 2, n, n + 2, n + 3, n + 3, n + 2, n + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aTip', new THREE.Float32BufferAttribute(T, 1)); g.setIndex(I); return g;
}
function stone() { const g = new THREE.IcosahedronGeometry(.13, 0).scale(1.25, .62, .95).translate(0, .03, 0); g.setAttribute('aTip', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1)); return g; }
export class Carpet {
  constructor(scene) { this.scene = scene; this.on = false; this.l = null; this.mid = { value: new THREE.Vector2() }; this.tyre = { value: new THREE.Vector4(0, 0, 1, 0) }; this.half = { value: new THREE.Vector2(2, 1) }; this.low = { value: 1 }; }
  make(shape, n, grass) {
    const g = new THREE.InstancedBufferGeometry(); g.setIndex(shape.index); for (const k in shape.attributes) if (k !== 'uv') g.setAttribute(k, shape.attributes[k]); const a = new Float32Array(n * 3).map(() => R()); g.setAttribute('aAt', new THREE.InstancedBufferAttribute(a, 3)); g.instanceCount = n;
    const m = new THREE.MeshLambertMaterial({ side: grass ? THREE.DoubleSide : THREE.FrontSide }); m.onBeforeCompile = sh => { Object.assign(sh.uniforms, SHAPE.uniforms, { uNoise: U.uNoise, uDetail: U.uDetail, uTime: U.uTime, uWind: U.uWind, uMid: this.mid, uTyre: this.tyre, uTyre2: this.half, uLow: this.low, uGrass: { value: grass ? 1 : 0 } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <begin_vertex>', 'vec3 transformed=cPlace(position);'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTuft;').replace('#include <color_fragment>', 'diffuseColor.rgb=vTuft;'); if (grass) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal), nonPerturbedNormal=normal;'); }; m.customProgramCacheKey = () => 'carpet' + grass;
    const o = new THREE.Mesh(g, grass ? thin(m, { amount: .5, tint: [1.05, 1.1, .6] }) : m); o.frustumCulled = false; o.receiveShadow = true; o.matrixAutoUpdate = false; this.scene.add(o); return o;
  }
  show(on, map, much = 1) { // made when it is wanted for the first time
    if (on && !this.l) this.l = [this.make(tuft(), 15000, true), this.make(stone(), 1800, false)]; if (this.l) { this.l[0].geometry.instanceCount = 15000 * much | 0; this.l[0].visible = on && LOWEST[map] < 5; this.l[1].visible = on; } this.low.value = LOWEST[map]; this.on = on;
  }
  update(x, z, car, geo) { this.mid.value.set(x, z); this.tyre.value.set(car.x + car.F.x * (geo.x1 + geo.x0) / 2, car.z + car.F.z * (geo.x1 + geo.x0) / 2, car.F.x, car.F.z); this.half.value.set((geo.x1 - geo.x0) / 2, geo.hw); }
  get meshes() { return this.l || []; }
}
