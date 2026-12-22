import * as THREE from 'three';
// Shared world maths. JS works in doubles; shaders work in coordinates local to a floating origin,
// so the desert can be endless without precision loss.
export const K = [
  [.011, 0, 0], [.031, 0, 1.3], [.083, 0, .7],
  [.030, .052, 0], [.017, -.023, 2], [-.061, .083, 1], [.045, .03, 4], [.21, .13, 0], [-.14, .24, 2],
];
const S = Math.sin;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const ph = (i, x, z) => K[i][0] * x + K[i][1] * z + K[i][2];
export const shore = x => 14 * S(ph(0, x, 0)) + 6 * S(ph(1, x, 0)) + 2 * S(ph(2, x, 0));
export const inland = (x, z) => z - shore(x);
export function height(x, z) {
  const d = inland(x, z);
  if (d < 0) return Math.max(d * .07, -1.4);
  const m = ss(12, 85, d);
  const a = 11 * Math.pow(.5 + .5 * S(ph(3, x, z) + 1.1 * S(ph(4, x, z))), 1.7);
  const b = 4.6 * Math.pow(.5 + .5 * S(ph(5, x, z) + .8 * S(ph(6, x, z))), 1.5);
  const c = .28 * S(ph(7, x, z)) * S(ph(8, x, z));
  return 1.7 * (1 - Math.exp(-d / 24)) + m * (a + b) + ss(6, 25, d) * c;
}
export const TERRAIN_GLSL = `
uniform float uP[9]; uniform float uOz; uniform vec2 uOff; uniform float uTime;
float shoreL(float x){ return 14.*sin(.011*x+uP[0])+6.*sin(.031*x+uP[1])+2.*sin(.083*x+uP[2]); }
float inlandL(vec2 p){ return p.y+uOz-shoreL(p.x); }
float heightL(vec2 p){
  float d=inlandL(p);
  if(d<0.) return max(d*.07,-1.4);
  float m=smoothstep(12.,85.,d);
  float a=11.*pow(.5+.5*sin(dot(p,vec2(.030,.052))+uP[3]+1.1*sin(dot(p,vec2(.017,-.023))+uP[4])),1.7);
  float b=4.6*pow(.5+.5*sin(dot(p,vec2(-.061,.083))+uP[5]+.8*sin(dot(p,vec2(.045,.03))+uP[6])),1.5);
  float c=.28*sin(dot(p,vec2(.21,.13))+uP[7])*sin(dot(p,vec2(-.14,.24))+uP[8]);
  return 1.7*(1.-exp(-d/24.))+m*(a+b)+smoothstep(6.,25.,d)*c;
}`;
export const U = {
  uP: { value: new Float32Array(9) }, uOz: { value: 0 }, uOff: { value: new THREE.Vector2() }, uTime: { value: 0 },
  uNoise: { value: null }, uCar: { value: new THREE.Vector3() }, uHead: { value: new THREE.Vector4() },
  uSunC: { value: new THREE.Color() }, uNight: { value: 0 }, uDetail: { value: 1 },
};
export function setOrigin(ox, oz) {
  const T = Math.PI * 2;
  K.forEach((k, i) => { U.uP.value[i] = (((k[0] * ox + k[1] * oz + k[2]) % T) + T) % T; });
  U.uOz.value = oz;
  U.uOff.value.set(((ox % 512) + 512) % 512, ((oz % 512) + 512) % 512);
}
export function makeNoise() {
  const N = 256, out = new Uint8Array(N * N * 4);
  const layer = (cells, seed) => {
    const g = new Float32Array(cells * cells); let s = seed;
    for (let i = 0; i < g.length; i++) { s = (s * 16807) % 2147483647; g[i] = s / 2147483647; }
    return (x, y) => {
      const fx = x / N * cells, fy = y / N * cells, ix = fx | 0, iy = fy | 0;
      let u = fx - ix, v = fy - iy; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
      const a = ix % cells, b = (ix + 1) % cells, c = iy % cells * cells, d = (iy + 1) % cells * cells;
      return (g[c + a] * (1 - u) + g[c + b] * u) * (1 - v) + (g[d + a] * (1 - u) + g[d + b] * u) * v;
    };
  };
  const mk = (base, oct, seed) => { const L = []; for (let i = 0; i < oct; i++) L.push(layer(base << i, seed + i * 77)); return (x, y) => { let a = 0, w = .5, t = 0; for (const l of L) { a += l(x, y) * w; t += w; w *= .5; } return a / t; }; };
  const r = mk(4, 6, 11), g = mk(16, 4, 222), b = mk(64, 2, 3333), a = mk(8, 5, 444);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4;
    out[i] = r(x, y) * 255; out[i + 1] = g(x, y) * 255; out[i + 2] = b(x, y) * 255; out[i + 3] = a(x, y) * 255;
  }
  const t = new THREE.DataTexture(out, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
export function makeGround() {
  U.uNoise.value = makeNoise();
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  mat.onBeforeCompile = sh => {
    for (const k of ['uP', 'uOz', 'uOff', 'uTime', 'uNoise', 'uCar', 'uHead', 'uSunC', 'uNight', 'uDetail']) sh.uniforms[k] = U[k];
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      ${TERRAIN_GLSL}
      varying vec2 vL; varying float vH;`)
      .replace('#include <beginnormal_vertex>', `
      vec2 gp=(modelMatrix*vec4(position,1.)).xz; vL=gp; vH=heightL(gp);
      float e=.9; vec3 objectNormal=normalize(vec3(heightL(gp-vec2(e,0.))-heightL(gp+vec2(e,0.)),2.*e,heightL(gp-vec2(0.,e))-heightL(gp+vec2(0.,e))));`)
      .replace('#include <begin_vertex>', `vec3 transformed=vec3(position.x,max(vH,-.02),position.z);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      ${TERRAIN_GLSL}
      uniform sampler2D uNoise; uniform vec3 uCar; uniform vec4 uHead; uniform vec3 uSunC; uniform float uNight; uniform float uDetail;
      varying vec2 vL; varying float vH; float gSea; float gGlint; float gFoam;`)
      .replace('#include <color_fragment>', `
      vec2 w=vL+uOff; float d=inlandL(vL);
      vec4 n1=texture2D(uNoise,w/256.), n2=texture2D(uNoise,w/32.), n3=texture2D(uNoise,vec2(w.x*3.+w.y,w.y*3.-w.x)/64.);
      float swash=1.1*sin(uTime*.55+.05*vL.x+uP[1])+2.6*(n2.r-.5)+.8*sin(uTime*.9+uP[2]+.13*vL.x)-1.;
      float sd=d-swash;
      gSea=1.-smoothstep(-.25,.25,sd);
      // sand
      vec3 sand=mix(vec3(.70,.455,.215),vec3(.89,.655,.375),smoothstep(.3,.72,n1.r*.6+n1.a*.4));
      sand*=.90+.2*n2.r; sand*=mix(1.,.86+.28*n3.g,uDetail);
      sand=mix(sand,sand*vec3(1.13,1.08,1.0),smoothstep(3.,11.,vH));
      float speck=smoothstep(.66,.80,texture2D(uNoise,w/7.1111).b)*uDetail; sand*=1.-.13*speck;
      float wet=1.-smoothstep(0.,5.5,sd+1.8*(n2.a-.5)); sand=mix(sand,sand*vec3(.60,.55,.52),wet*.85);
      // sea
      float dep=max(-sd,0.);
      float q=dep+16.*(n1.r-.5)*smoothstep(3.,30.,dep);
      vec3 sea=mix(vec3(.46,.44,.24),vec3(.25,.50,.33),smoothstep(0.,9.,q));
      sea=mix(sea,vec3(.085,.36,.33),smoothstep(8.,24.,q));
      sea=mix(sea,vec3(.035,.20,.27),smoothstep(20.,44.,q));
      sea=mix(sea,vec3(.018,.085,.15),smoothstep(38.,80.,q));
      vec4 m1=texture2D(uNoise,(w+vec2(uTime*.9,uTime*.5))/64.), m2=texture2D(uNoise,(w.yx*2.+vec2(-uTime*1.1,uTime*.7))/64.);
      float swell=m1.a+m2.r-1.;
      sea*=1.+.55*swell;
      // broken surf lines rolling in
      float line=sin(dep*.62+uTime*.85+6.*n2.r+2.*n1.a);
      float surf=smoothstep(.80,1.,line)*(1.-smoothstep(3.,26.,dep))*smoothstep(.50,.66,m2.g+.25*m1.r-.05);
      float edge=(1.-smoothstep(0.,2.6,dep))*smoothstep(.36,.62,m2.g+.22*(m1.g-.5)+.2*(1.-smoothstep(0.,1.,dep)));
      float lace=(1.-smoothstep(1.5,7.5,dep))*smoothstep(.60,.70,m1.g)*.7;
      gFoam=clamp(max(max(surf,edge),lace),0.,1.);
      sea=mix(sea,vec3(.88,.92,.88),gFoam);
      vec4 g1=texture2D(uNoise,(w+vec2(uTime*.5,-uTime*.25))/11.636), g2=texture2D(uNoise,(w*3.+vec2(-uTime*.8,uTime*.9))/26.947);
      gGlint=smoothstep(.71,.78,g1.b*.5+g2.b*.5+.16*(n1.r-.5)+.10*(m1.a-.5))*smoothstep(1.,12.,dep);
      diffuseColor.rgb=mix(sand,sea,gSea);`)
      .replace('#include <normal_fragment_maps>', `
      {
        vec2 rp=vec2(w.x*2.+w.y*5.,0.);
        float rr=6.2831*(rp.x/8.)+7.*n2.r+9.*n1.a*2.;
        float fade=uDetail*(1.-gSea)*smoothstep(8.,40.,d)*(.35+.65*n1.r);
        vec3 bump=vec3(2.,0.,5.)*(cos(rr)*.022*fade);
        bump+=vec3(n3.r-.5,0.,n3.a-.5)*.42*uDetail*(1.-gSea);
        vec3 wn=inverseTransformDirection(normal,viewMatrix);
        vec3 sn=normalize(vec3((m1.g-.5)*.7,1.,(m2.g-.5)*.7));
        wn=normalize(mix(wn+bump,sn,gSea));
        normal=normalize((viewMatrix*vec4(wn,0.)).xyz);
      }`)
      .replace('#include <opaque_fragment>', `
      outgoingLight+=uSunC*gGlint*gSea*.75;
      if(uHead.w>0.){
        vec2 r=vL-uCar.xz; float al=dot(r,uHead.xy); float ac=dot(r,vec2(-uHead.y,uHead.x));
        float s=1.; float wdt=.7+al*.33;
        float c=exp(-pow(abs(ac)/wdt,2.6))*smoothstep(1.6,4.5,al)*exp(-al*.052);
        outgoingLight+=diffuseColor.rgb*vec3(1.,.86,.62)*c*uHead.w*2.1;
        float tl=exp(-dot(r+uHead.xy*3.4,r+uHead.xy*3.4)*.35); outgoingLight+=diffuseColor.rgb*vec3(1.,.08,.04)*tl*uHead.w*.7;
      }
      #include <opaque_fragment>`);
  };
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  mesh.receiveShadow = true; mesh.frustumCulled = false;
  return mesh;
}
export function groundGeometry(size, seg) { const g = new THREE.PlaneGeometry(size, size, seg, seg); g.rotateX(-Math.PI / 2); g.userData.step = size / seg; return g; }
