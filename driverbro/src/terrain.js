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
// ---- the coast road and the towns on it ----
export const RD = 74, RH = 1.62, TOWN = 900; // the road keeps this distance from the water and this height
const th = k => { let h = Math.imul(k ^ 0x5bd1e995, 2654435761); h ^= h >>> 15; return ((Math.imul(h, 1274126177) >>> 0) % 1000) / 1000; };
export const townK = x => Math.round((x - 420) / TOWN), townX = k => k * TOWN + 420 + (th(k) - .5) * 160, townNear = x => townX(townK(x));
export const slope = x => .154 * Math.cos(ph(0, x, 0)) + .186 * Math.cos(ph(1, x, 0)) + .166 * Math.cos(ph(2, x, 0));
export const roadD = (x, z) => { const s = slope(x); return (inland(x, z) - RD) / Math.sqrt(1 + s * s); }; // signed distance from the centre line, positive inland
export const inTown = (x, z, m = 0) => Math.abs(x - townNear(x)) < 78 + m && Math.abs(inland(x, z) - RD) < 44 + m;
export function paved(x, z) { const r = Math.abs(roadD(x, z)); if (r < 4.2) return true; if (r > 39) return false; const t = Math.abs(x - townNear(x)); return t < 76 && r < 9 || Math.abs(t - 36) < 3.2; }
export function height(x, z) {
  const d = inland(x, z), h = wild(x, z, d), q = Math.abs(d - RD); if (q > 92) return h;
  const w = 6 + 38 * (1 - ss(82, 112, Math.abs(x - townNear(x)))), f = 1 - ss(w, w + (d > RD ? 46 : 28), q); return h + (RH - h) * f;
}
function wild(x, z, d) {
  if (d < 0) return Math.max(d * .07, -1.4);
  const m = ss(12, 85, d);
  const crest = s => Math.max(0, 1 - Math.sqrt(s * s + .03));
  const a = 12.5 * crest(S(ph(3, x, z) * .5 + .55 * S(ph(4, x, z))));
  const b = 3.8 * crest(S(ph(5, x, z) * .5 + .4 * S(ph(6, x, z))));
  const c = .28 * S(ph(7, x, z)) * S(ph(8, x, z));
  return 1.7 * (1 - Math.exp(-d / 24)) + m * (a + b) + ss(6, 25, d) * c;
}
export const TERRAIN_GLSL = `
uniform float uP[9]; uniform float uOz; uniform vec2 uOff; uniform float uTime; uniform float uTown;
float shoreL(float x){ return 14.*sin(.011*x+uP[0])+6.*sin(.031*x+uP[1])+2.*sin(.083*x+uP[2]); }
float inlandL(vec2 p){ return p.y+uOz-shoreL(p.x); }
float wildL(vec2 p,float d){
  if(d<0.) return max(d*.07,-1.4);
  float m=smoothstep(12.,85.,d);
  float s1=sin(.5*(dot(p,vec2(.030,.052))+uP[3])+.55*sin(dot(p,vec2(.017,-.023))+uP[4]));
  float s2=sin(.5*(dot(p,vec2(-.061,.083))+uP[5])+.4*sin(dot(p,vec2(.045,.03))+uP[6]));
  float a=12.5*max(0.,1.-sqrt(s1*s1+.03)), b=3.8*max(0.,1.-sqrt(s2*s2+.03));
  float c=.28*sin(dot(p,vec2(.21,.13))+uP[7])*sin(dot(p,vec2(-.14,.24))+uP[8]);
  return 1.7*(1.-exp(-d/24.))+m*(a+b)+smoothstep(6.,25.,d)*c;
}
float heightL(vec2 p){ float d=inlandL(p), h=wildL(p,d), q=abs(d-74.); if(q>92.) return h; float w=6.+38.*(1.-smoothstep(82.,112.,abs(p.x-uTown))); return mix(h,1.62,1.-smoothstep(w,w+(d>74.?46.:28.),q)); }`;
export const U = { uIn: { value: 0 }, uWet: { value: 0 }, uSnow: { value: 0 }, uCov: { value: 0 }, uWind: { value: 1 }, uRain: { value: 0 }, uSkyC: { value: new THREE.Color() }, uSkyT: { value: new THREE.Color() }, uSkyH: { value: new THREE.Color() }, uGust: { value: 0 },
  uP: { value: new Float32Array(9) }, uTown: { value: 1e5 }, uOz: { value: 0 }, uOff: { value: new THREE.Vector2() }, uTime: { value: 0 },
  uNoise: { value: null }, uCar: { value: new THREE.Vector3() }, uHead: { value: new THREE.Vector4() },
  uSunC: { value: new THREE.Color() }, uNight: { value: 0 }, uDetail: { value: 1 }, uSun: { value: new THREE.Vector3(0, 1, 0) },
};
export function setOrigin(ox, oz) {
  const T = Math.PI * 2;
  K.forEach((k, i) => { U.uP.value[i] = (((k[0] * ox + k[1] * oz + k[2]) % T) + T) % T; });
  U.uOz.value = oz; U.uTown.value = townNear(ox) - ox;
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
    for (const k of ['uTown', 'uP', 'uOz', 'uOff', 'uTime', 'uNoise', 'uCar', 'uHead', 'uSunC', 'uNight', 'uDetail', 'uSun', 'uWet', 'uSnow', 'uCov', 'uRain', 'uSkyC', 'uGust']) sh.uniforms[k] = U[k];
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      ${TERRAIN_GLSL}
      uniform vec3 uSun; varying vec2 vL; varying float vH; varying float vSh; varying float vCv;`)
      .replace('#include <beginnormal_vertex>', `
      vec2 gp=(modelMatrix*vec4(position,1.)).xz; vL=gp; vH=heightL(gp);
      float e=.9; vec3 objectNormal=normalize(vec3(heightL(gp-vec2(e,0.))-heightL(gp+vec2(e,0.)),2.*e,heightL(gp-vec2(0.,e))-heightL(gp+vec2(0.,e))));
      // dunes cast long soft shadows on each other: march towards the sun
      float hl=max(length(uSun.xz),.001), tn=uSun.y/hl; vec2 sdir=uSun.xz/hl; vSh=1.;
      for(int i=1;i<9;i++){ float t=1.2+float(i*i)*.72; vSh=min(vSh,smoothstep(-1.,1.,(vH+tn*t-heightL(gp+sdir*t))/(.12+.045*t))); }
      // crest / hollow measure for colour
      vCv=vH-.25*(heightL(gp+vec2(5.,0.))+heightL(gp-vec2(5.,0.))+heightL(gp+vec2(0.,5.))+heightL(gp-vec2(0.,5.)));`)
      .replace('#include <begin_vertex>', `vec3 transformed=vec3(position.x,max(vH,-.02),position.z);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      ${TERRAIN_GLSL}
      uniform sampler2D uNoise; uniform vec3 uCar; uniform vec4 uHead; uniform vec3 uSunC; uniform float uNight; uniform float uDetail;
      varying vec2 vL; varying float vH; varying float vSh; varying float vCv; float gCloud; float gSea; float gGlint; float gFoam; float gRoad; float lineAt(float x,float w){ float f=fwidth(x)+.012; return smoothstep(w+f,w-f*.3,abs(x)); } uniform float uWet,uSnow,uCov,uRain,uGust; uniform vec3 uSkyC; float gPud;`)
      .replace('#include <color_fragment>', `
      vec2 w=vL+uOff; float d=inlandL(vL);
      vec4 n1=texture2D(uNoise,w/256.), n2=texture2D(uNoise,w/32.), n3=texture2D(uNoise,vec2(w.x*3.+w.y,w.y*3.-w.x)/64.);
      float swash=1.1*sin(uTime*.55+.05*vL.x+uP[1])+2.6*(n2.r-.5)+.8*sin(uTime*.9+uP[2]+.13*vL.x)-1.;
      float sd=d-swash;
      gSea=1.-smoothstep(-.25,.25,sd);
      // sand
      vec3 sand=mix(vec3(.66,.43,.215),vec3(.90,.69,.43),smoothstep(.28,.74,n1.r*.6+n1.a*.4));
      sand=mix(sand,vec3(.60,.36,.17),.55*smoothstep(.1,1.6,-vCv)); sand=mix(sand,vec3(.97,.80,.56),.65*smoothstep(.15,1.7,vCv));
      vec4 gr=texture2D(uNoise,w/4.);
      sand*=.93+.14*n2.r; sand*=1.+uDetail*(.20*(gr.b-.5)+.16*(n3.g-.5));
      gCloud=mix(.70,1.,smoothstep(.40,.56,texture2D(uNoise,(w+uTime*vec2(3.4,1.3))/512.).r)); gCloud=mix(gCloud,.85,uCov);
      float wet=1.-smoothstep(0.,5.5,sd+1.8*(n2.a-.5)); sand=mix(sand,sand*vec3(.60,.55,.52),max(wet*.85,uWet*.8));
      // coast road, town streets and pavements, with sand blown over them
      { float sl=.154*cos(.011*vL.x+uP[0])+.186*cos(.031*vL.x+uP[1])+.166*cos(.083*vL.x+uP[2]), rd=(d-74.)/sqrt(1.+sl*sl), ar=abs(rd), tx=abs(vL.x-uTown), rag=.45*(n2.r-.5)+.3*(gr.r-.5);
        float inT=1.-smoothstep(74.,77.,tx+rag), jx=abs(tx-36.), side=(1.-smoothstep(3.1,3.4,jx+rag*.5))*(1.-smoothstep(38.,41.,ar+rag)), mainR=1.-smoothstep(4.1,4.45,ar+rag*(1.-inT)); gRoad=max(mainR,side);
        float walk=inT*(1.-gRoad)*(1.-smoothstep(8.8,9.1,ar)); vec2 tl=abs(fract(vec2(w.x,rd)*.8)-.5); vec3 pav=vec3(.50,.43,.34)*(.88+.2*gr.b)*(1.-.28*smoothstep(.46,.49,max(tl.x,tl.y))*uDetail); sand=mix(sand,pav*(1.-.35*uWet),walk); sand*=1.-.30*walk*smoothstep(4.75,4.45,ar);
        vec3 as=vec3(.118,.112,.108)*(.80+.42*gr.b+.25*(n3.g-.5)); as*=1.-.22*exp(-((ar-1.95)*(ar-1.95)*1.21))*mainR; as*=1.-.4*smoothstep(.035,.0,abs(n1.g+.35*n2.g-.70))*uDetail; as*=1.-.4*uWet;
        float cross=inT*step(abs(tx-29.),1.5)*mainR, dash=step(fract(w.x/8.),.46), open=1.-side; float mk=max(max(lineAt(ar-3.72,.07),lineAt(rd,.07)*dash)*open*(1.-cross),cross*smoothstep(.0,.06,.25-abs(fract(rd*.9)-.5))); as=mix(as,vec3(.80,.77,.68),mk*mainR*(.62+.3*gr.g));
        float drift=smoothstep(.56,.80,n2.a*.7+n1.r*.4)*.55*(1.-uWet*.6)+.35*smoothstep(3.,4.3,ar)*mainR*(1.-inT); sand=mix(sand,mix(as,sand,drift*(1.-mk*.4)),gRoad); gRoad=max(gRoad*(1.-drift*.6),walk); }
      if(uGust>.01){ // snakes of sand that the wind drives over the ground and the asphalt
        vec2 q=vec2(w.x*.97+w.y*.26,w.y*.97-w.x*.26); float s1=texture2D(uNoise,vec2(q.x-uTime*11.,q.y*5.)/128.).g, s2=texture2D(uNoise,vec2(q.x-uTime*7.,q.y*3.+uTime*.6)/64.).a; float sn=smoothstep(.52,.74,s1*.62+s2*.42)*uGust*(1.-uWet); sand=mix(sand,vec3(.93,.74,.48),sn*(.30+.45*gRoad)); }
      // puddles gather in the hollows, snow stays off them
      gPud=uWet*smoothstep(.50,.62,n1.a*.55+n2.r*.45-vCv*.05)*smoothstep(4.,9.,sd); sand*=1.-.35*gPud;
      sand=mix(sand,vec3(.86,.89,.94),uSnow*smoothstep(.30,.52,n2.a*.6+n1.r*.4+uSnow*.32)*(1.-gPud)*smoothstep(1.,6.,sd));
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
      gGlint=smoothstep(.75,.82,g1.b*.5+g2.b*.5+.34*(n1.r-.5)+.24*(m1.a-.5))*smoothstep(1.,12.,dep);
      sea=mix(sea,vec3(dot(sea,vec3(.3,.5,.2)))*vec3(.92,1.,1.04),.5*uCov); diffuseColor.rgb=mix(sand,sea,gSea);`)
      .replace('#include <normal_fragment_maps>', `
      {
        float land=uDetail*(1.-gSea)*smoothstep(5.,22.,d)*(1.-gRoad);
        // wind ripples: fine sharp ones over broad soft ones, broken up in patches
        float r1=6.28318*(w.x*215.+w.y*527.)/512.+11.*n2.r+16.*n1.a, r2=6.28318*(w.x*2.+w.y*5.)/16.+8.*n2.r+18.*n1.a;
        float c1=cos(r1); c1=c1*.6+c1*abs(c1)*.7;
        vec3 bump=vec3(215.,0.,527.)/569.*(c1*.20*(.25+.9*smoothstep(.35,.7,n2.a)))*land+vec3(2.,0.,5.)*(cos(r2)*.020*land);
        bump+=vec3(n3.r-.5,0.,n3.a-.5)*.30*uDetail*(1.-gSea)+vec3(gr.g-.5,0.,gr.r-.5)*.30*uDetail*(1.-gSea); bump*=1.-.6*gRoad;
        vec3 wn=inverseTransformDirection(normal,viewMatrix);
        vec3 sn=normalize(vec3((m1.g-.5)*.7,1.,(m2.g-.5)*.7));
        wn=normalize(mix(wn+bump,sn,gSea));
        normal=normalize((viewMatrix*vec4(wn,0.)).xyz);
      }`)
      .replace('#include <aomap_fragment>', `reflectedLight.directDiffuse*=mix(vSh,1.,gSea)*gCloud;
      #include <aomap_fragment>`)
      .replace('#include <opaque_fragment>', `
      outgoingLight+=uSunC*gGlint*gSea*gCloud*.8*(1.-.85*uCov);
      if(uWet>.01){ // wet ground mirrors the sky, more at shallow angles; raindrops draw rings in the puddles
        vec3 V=normalize(vViewPosition), up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); vec3 rn=normalize(mix(normal,up,gPud*.92)); float fr=clamp(1.-max(dot(V,rn),0.),0.,1.); fr=.04+.96*fr*fr*fr*fr;
        vec2 rc=fract((vL+uOff)*.9), rq=floor((vL+uOff)*.9); float rh=fract(sin(dot(rq,vec2(12.98,78.23)))*43758.5), rt=fract(uTime*1.1+rh), rd=length(rc-.5); float ring=smoothstep(.05,.0,abs(rd-rt*.45))*(1.-rt)*uRain*gPud;
        float mir=(1.-gSea)*(gPud*(.25+.75*fr)+uWet*fr*.45); outgoingLight=mix(outgoingLight,uSkyC,clamp(mir,0.,.85)); outgoingLight+=uSkyC*ring*.35; }
      if(uHead.w>0.){
        vec2 r=vL-uCar.xz; float al=dot(r,uHead.xy); float ac=dot(r,vec2(-uHead.y,uHead.x));
        float fw=max(al,0.); float wdt=.7+fw*.33;
        float c=exp(-pow(abs(ac)/wdt,2.6))*smoothstep(1.6,4.5,al)*exp(-fw*.052);
        outgoingLight+=diffuseColor.rgb*vec3(1.,.86,.62)*c*uHead.w*2.1;
        float tl=exp(-dot(r+uHead.xy*3.4,r+uHead.xy*3.4)*.35); outgoingLight+=diffuseColor.rgb*vec3(1.,.08,.04)*tl*uHead.w*.7;
      }
      #include <opaque_fragment>`);
  };
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  mesh.receiveShadow = true; mesh.frustumCulled = false;
  return mesh;
}
// fine cells around the car, cells twice as wide further out; the seam shares its points, so there are no cracks
export function groundGeometry(size, seg) {
  const h = Math.round(seg / 4) * 2, s = size / (h * 2), f = Math.round(h / 4) * 2, id = new Map(), P = [], I = []; // f: half width of the fine part, in cells
  const at = (i, j) => { const k = i * 4096 + j; let v = id.get(k); if (v === undefined) { v = P.length / 3; P.push(i * s, 0, j * s); id.set(k, v); } return v; };
  for (let j = -f; j < f; j++) for (let i = -f; i < f; i++) { const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j + 1), d = at(i + 1, j); I.push(a, b, d, b, c, d); }
  for (let j = -h; j < h; j += 2) for (let i = -h; i < h; i += 2) {
    if (i >= -f && i < f && j >= -f && j < f) continue; const a = at(i, j), b = at(i, j + 2), c = at(i + 2, j + 2), d = at(i + 2, j), ins = j >= -f && j < f, jns = i >= -f && i < f;
    if (ins && i === f) { const m = at(i, j + 1); I.push(d, a, m, d, m, b, d, b, c); } else if (ins && i + 2 === -f) { const m = at(i + 2, j + 1); I.push(a, b, c, a, c, m, a, m, d); }
    else if (jns && j === f) { const m = at(i + 1, j); I.push(b, d, m, b, m, a, b, c, d); } else if (jns && j + 2 === -f) { const m = at(i + 1, j + 2); I.push(a, b, m, a, m, c, a, c, d); } else I.push(a, b, d, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(P.length), 3)); g.setIndex(I); g.userData.step = s * 2; return g;
}
