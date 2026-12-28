import * as THREE from 'three';
import { U } from './uniforms.js';
// Endless ground with sea, waves, foam, puddles, snow and long shadows. The game only describes its land with a `shape`:
//   glsl      functions float inlandL(vec2 p) (metres from the waterline, negative in the sea), float heightL(vec2 p), vec2 tideL(vec2 p) (phase of the swash)
//   land      GLSL that sets `sand`, the colour of the ground. It may read w (world position), d (inland), n1 n2 n3 (noise), vCv (crest or hollow)
//   over      GLSL painted on top of it, such as roads. It sets gRoad to 1 where the ground is paved
//   ripples   0..1, how much the wind draws ripples
//   uniforms  what those functions need, next to the shared ones in uniforms.js
// height(x, z) in JavaScript must give the same land as heightL, because the wheels stand on it.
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
// The same noise for JavaScript: what the shader reads as texture2D(uNoise, vec2(x, z) / size), channel 0..3 for r g b a
export function noiseAt(x, z, size, ch) {
  const d = U.uNoise.value.image.data, N = 256, u = x / size * N - .5, v = z / size * N - .5, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, at = (a, b) => d[((b & N - 1) * N + (a & N - 1)) * 4 + ch] / 255;
  return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g;
}
// Open-water waves. Every wave fits the 512 m the shader counts in, so nothing jumps when the origin moves.
const SWELL_GLSL = `
vec3 swell(vec2 w,float t){ vec3 o=vec3(0.); float k=.0122718463; // slope x, slope z, height
  vec4 K=vec4(6.,-9.,14.,-23.)*k, M=vec4(22.,33.,47.,61.)*k, A=vec4(.150,.095,.055,.034), W=vec4(1.62,1.96,2.36,2.72), ph=K*w.x+M*w.y-W*t+vec4(0.,1.7,4.1,2.6), c=cos(ph)*A; o.x=dot(c,K); o.y=dot(c,M); o.z=dot(sin(ph),A); return o; }`;
// the same waves for JavaScript: how high the open water stands at x, z at the time t (uTime), against still water
const SW = [[6, 22, .150, 1.62, 0], [-9, 33, .095, 1.96, 1.7], [14, 47, .055, 2.36, 4.1], [-23, 61, .034, 2.72, 2.6]];
export const swell = (x, z, t) => { const k = Math.PI * 2 / 512; let h = 0; for (const [a, b, A, w, p] of SW) h += A * Math.sin((a * x + b * z) * k - w * t + p); return h; };
// water detail, tileable: slope x, slope z, height of the small waves, and a lace of foam bubbles
function makeWater() {
  const N = 256, L = 2048, sn = new Float32Array(L), H = new Float32Array(N * N), out = new Uint8Array(N * N * 4); for (let i = 0; i < L; i++) sn[i] = Math.sin(i / L * Math.PI * 2); let seed = 77; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let k = 0; k < 34; k++) { const f = 2 + rnd() * rnd() * 22, a = rnd() * 6.28, kx = Math.round(Math.cos(a) * f), ky = Math.round(Math.sin(a) * f), n = Math.hypot(kx, ky); if (!n) continue; const amp = 1 / n ** 1.15, p = rnd() * L; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = sn[((kx * x + ky * y) * (L / N) + p + L * 64) & (L - 1)]; H[y * N + x] += amp * (1 - 2 * Math.abs(v) ** 1.4 * .5 + v * .5); } }
  let lo = 1e9, hi = -1e9; for (const v of H) { lo = Math.min(lo, v); hi = Math.max(hi, v); } const h = (x, y) => (H[(y & N - 1) * N + (x & N - 1)] - lo) / (hi - lo), C = 18, px = [], py = []; for (let i = 0; i < C * C; i++) { px.push(rnd()); py.push(rnd()); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, wob = h(x * 2, y * 2) * .7, u = x / N * C + wob, v = y / N * C + wob, cx = Math.floor(u), cy = Math.floor(v); let a = 9, b = 9; for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const q = ((cy + j) % C + C) % C * C + ((cx + k) % C + C) % C, d = Math.hypot(cx + k + px[q] - u, cy + j + py[q] - v); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    out[i] = 128 + Math.max(-1, Math.min(1, (h(x + 1, y) - h(x - 1, y)) * 9)) * 127; out[i + 1] = 128 + Math.max(-1, Math.min(1, (h(x, y + 1) - h(x, y - 1)) * 9)) * 127; out[i + 2] = h(x, y) * 255; out[i + 3] = 255 * Math.max(0, 1 - (b - a) * 1.9);
  }
  const t = new THREE.DataTexture(out, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
export function makeGround(shape) {
  U.uNoise.value = makeNoise(); U.uWater.value = makeWater();
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, shape.uniforms); for (const k of ['uOff', 'uTime', 'uNoise', 'uCar', 'uHead', 'uRear', 'uAux', 'uTailC', 'uSunC', 'uNight', 'uDetail', 'uSun', 'uWet', 'uSnow', 'uCov', 'uRain', 'uSkyC', 'uGust', 'uSkyT', 'uSkyH', 'uWater', 'uWake', 'uWakeN', 'uHull', 'uHullP', 'uMir', 'uMirM', 'uMirP', 'uCaus', 'uFine']) sh.uniforms[k] = U[k];
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      uniform vec2 uOff; uniform float uTime; ${shape.glsl} ${SWELL_GLSL}
      uniform vec3 uSun; varying vec2 vL; varying float vH; varying float vSh; varying float vCv;`)
      .replace('#include <beginnormal_vertex>', `
      vec2 gp=(modelMatrix*vec4(position,1.)).xz; vL=gp; vH=heightL(gp);
      float e=.9; vec3 objectNormal=normalize(vec3(heightL(gp-vec2(e,0.))-heightL(gp+vec2(e,0.)),2.*e,heightL(gp-vec2(0.,e))-heightL(gp+vec2(0.,e))));
      // dunes cast long soft shadows on each other: march towards the sun
      float hl=max(length(uSun.xz),.001), tn=uSun.y/hl; vec2 sdir=uSun.xz/hl; vSh=1.;
      for(int i=1;i<9;i++){ float t=1.2+float(i*i)*.72; vSh=min(vSh,smoothstep(-1.,1.,(vH+tn*t-heightL(gp+sdir*t))/(.12+.045*t))); }
      // crest / hollow measure for colour
      vCv=vH-.25*(heightL(gp+vec2(5.,0.))+heightL(gp-vec2(5.,0.))+heightL(gp+vec2(0.,5.))+heightL(gp-vec2(0.,5.)));`)
      .replace('#include <begin_vertex>', `float sea0=smoothstep(2.,20.,-inlandL(gp)); vec3 transformed=vec3(position.x,max(vH,-.02)+(sea0>0.?swell(gp+uOff,uTime).z*sea0:0.),position.z);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec2 uOff; uniform float uTime; ${shape.glsl} ${SWELL_GLSL}
      uniform sampler2D uWater; uniform vec3 uSkyT,uSkyH,uSun; uniform vec4 uWake[10]; uniform int uWakeN; uniform vec4 uHull,uHullP; vec3 gWn; float gFace; float gThin;
      uniform sampler2D uNoise; uniform vec3 uCar; uniform vec4 uHead; uniform vec4 uRear; uniform vec4 uAux; uniform vec3 uTailC; uniform vec3 uSunC; uniform float uNight; uniform float uDetail;
      varying vec2 vL; varying float vH; varying float vSh; varying float vCv; float gCloud; float gSea; float gGlint; float gFoam; float gRoad; float lineAt(float x,float w){ float f=fwidth(x)+.012; return smoothstep(w+f,w-f*.3,abs(x)); } uniform float uWet,uSnow,uCov,uRain,uGust; uniform vec3 uSkyC; float gPud; uniform sampler2D uMir; uniform mat4 uMirM; uniform vec4 uMirP; uniform float uCaus,uFine; vec3 gFn;
      vec3 mirrorAt(vec3 q,vec3 N,vec3 other,float far){ // what stands above the water, looked up in the mirrored picture; waves bend it
        vec4 m=uMirM*vec4(q.x,uMirP.y,q.z,1.); if(m.w<.05) return other; vec2 u=m.xy/m.w; vec3 b=(viewMatrix*vec4(N.x,N.y-1.,N.z,0.)).xyz; u+=b.xy*vec2(.16,.30)/(1.+far*.018); vec2 e=smoothstep(vec2(-.02),vec2(.05),u)*smoothstep(vec2(-.02),vec2(.05),1.-u); vec4 r=texture2D(uMir,clamp(u,vec2(.002),vec2(.998))); return mix(other,min(r.rgb,vec3(6.)),r.a*e.x*e.y*uMirP.x); }`)
      .replace('#include <color_fragment>', `
      vec2 w=vL+uOff; float fp=sqrt(length(dFdx(vL))*length(dFdy(vL))); /* metres per pixel: from above the camera is far away but sees sharply */ float d=inlandL(vL); gFn=vec3(0.);
      vec4 n1=texture2D(uNoise,w/256.), n2=texture2D(uNoise,w/32.), n3=texture2D(uNoise,vec2(w.x*3.+w.y,w.y*3.-w.x)/64.);
      float swash=1.1*sin(uTime*.55+tideL(vL).x)+2.6*(n2.r-.5)+.8*sin(uTime*.9+tideL(vL).y)-1.;
      float sd=d-swash;
      gSea=1.-smoothstep(-.25,.25,sd);
      // sand
      vec3 sand=vec3(0.); gRoad=0.; gPud=0.; vec4 gr=texture2D(uNoise,w/4.); float shade=texture2D(uNoise,(w+uTime*vec2(3.4,1.3))/512.).r;
      gCloud=mix(mix(.70,1.,smoothstep(.40,.56,shade)),.88,smoothstep(.75,1.,uCov));
      if(gSea<.999){ ${shape.land}
      sand*=.93+.14*n2.r; sand*=1.+uDetail*(.20*(gr.b-.5)+.16*(n3.g-.5));
      if(uDetail>.5){ vec3 vv=normalize(vViewPosition); vec2 gc=floor(w*42.); float gh=fract(sin(dot(gc,vec2(12.98,78.23)))*43758.5); sand+=vec3(1.,.93,.78)*step(.988,gh)*smoothstep(.72,1.,sin(gh*9e3+vv.x*31.+vv.y*23.))*(1.-smoothstep(5.,17.,length(vViewPosition)))*.55*(1.-uWet)*(1.-uNight); } // single grains catch the sun close by
      float wet=1.-smoothstep(0.,5.5,sd+1.8*(n2.a-.5)); sand=mix(sand,sand*vec3(.60,.55,.52),max(wet*.85,uWet*.8));
      ${shape.over || ''}
      if(uGust>.01){ // snakes of sand that the wind drives over the ground and the asphalt
        vec2 q=vec2(w.x*.97+w.y*.26,w.y*.97-w.x*.26); float s1=texture2D(uNoise,vec2(q.x-uTime*11.,q.y*5.)/128.).g, s2=texture2D(uNoise,vec2(q.x-uTime*7.,q.y*3.+uTime*.6)/64.).a; float sn=smoothstep(.52,.74,s1*.62+s2*.42)*uGust*(1.-uWet); sand=mix(sand,vec3(.93,.74,.48),sn*(.30+.45*gRoad)); }
      if(uFine>.01){ float nr=uFine*(1.-smoothstep(.022,.075,fp)); if(nr>.01){ // close by: sand grains, stones of three sizes lying about, and the grit in the asphalt
        vec4 f1=texture2D(uNoise,w*1.0), f2=texture2D(uNoise,w.yx*vec2(.53,-.53)+.2); float land=1.-gRoad;
        gFn=vec3(f1.b-.5,0.,f1.g-.5)*mix(.40,.62,gRoad)+vec3(f2.b-.5,0.,f2.g-.5)*.20; sand*=1.+nr*(.30*(f1.b-.5)+.08*(f2.b-.5))*(1.+.5*gRoad);
        float grit=smoothstep(.62,.74,f1.b)*gRoad; sand=mix(sand,vec3(.34,.32,.29)*(.7+.6*f2.g),grit*.26*nr);
        for(int k=0;k<2;k++){ float cs=k==0?2.7:8.3; vec2 sq=w*cs+float(k)*17.3, sc=floor(sq), sf=fract(sq)-.5; vec2 sh2=fract(sin(vec2(dot(sc,vec2(127.1,311.7)),dot(sc,vec2(269.5,183.3))))*43758.5); float on=step(k==0?.93:.85,sh2.x)*smoothstep(.40,.58,n1.a*.5+n2.a*.5+.10*float(k)); if(on>0.){ vec2 so=sf-(sh2-.5)*.4; float an=sh2.y*6.28; so=vec2(so.x*cos(an)-so.y*sin(an),so.x*sin(an)+so.y*cos(an))*vec2(1.,1.5); float rr=(.09+.13*fract(sh2.y*7.))*(1.+.22*sin(atan(so.y,so.x+1e-4)*3.+sh2.x*40.)+.10*sin(atan(so.y,so.x+1e-4)*5.+sh2.y*30.)), l=length(so)/rr; float body=1.-smoothstep(.86,1.,l), foot=(1.-smoothstep(.75,1.35,length(sf-(sh2-.5)*.4+uSun.xz*rr*.75)/rr))*(1.-body);
          sand*=1.-.32*foot*nr*land; vec3 st=mix(vec3(.52,.39,.26),vec3(.78,.67,.53),fract(sh2.y*13.))*(.75+.6*f1.b); sand=mix(sand,st*(1.-.35*uWet),body*nr*land*step(4.,sd)); vec2 sn=sf-(sh2-.5)*.4; gFn=mix(gFn,vec3(sn.x,0.,sn.y)/rr*.95+vec3(f1.g-.5,0.,f1.b-.5)*.8,body*land*step(4.,sd)); } }
        gFn*=nr; } }
      // puddles gather in the hollows, snow stays off them
      gPud=uWet*smoothstep(.50,.62,n1.a*.55+n2.r*.45-vCv*.05)*smoothstep(4.,9.,sd); sand=mix(sand,vec3(.23,.155,.09)*(.8+.4*gr.b),.62*gPud);
      sand=mix(sand,vec3(.86,.89,.94),uSnow*smoothstep(.30,.52,n2.a*.6+n1.r*.4+uSnow*.32)*(1.-gPud)*smoothstep(1.,6.,sd)); } // nothing of this is worked out where the sea covers it
      // sea: the bottom seen through moving water, light lost with depth, foam on top
      gWn=vec3(0.,1.,0.); gFace=0.; gThin=0.; gFoam=0.; gGlint=0.;
      if(gSea>.001){
        float dep=max(-sd,0.), open=smoothstep(2.,20.,-d); float far=length(vViewPosition); vec3 sw=swell(w,uTime)*open*(1.-.88*smoothstep(90.,330.,far));
        vec4 a1=texture2D(uWater,(w+vec2(uTime*.35,uTime*1.05))/16.), a2=texture2D(uWater,(w.yx*vec2(1.,-1.)+vec2(uTime*.62,uTime*.41))/6.4), a3=texture2D(uWater,(w+vec2(-uTime*1.1,uTime*1.9))/51.2);
        vec2 sl=(a1.rg-.5)*.42+(a2.gr-.5)*vec2(-.34,.34)*(1.-smoothstep(20.,90.,far))+(a3.rg-.5)*.40; sl*=1.-.55*smoothstep(150.,500.,far); sl*=(.35+.65*smoothstep(0.,7.,dep))*(.75+.7*uGust); sl+=sw.xy*vec2(1.6);
        // breakers: a foam front that runs up the beach and dissolves behind itself
        float ph=dep*.42+uTime*.62+5.5*n2.r+2.2*n1.a, p=fract(ph*.159155), zone=smoothstep(.6,3.5,dep)*(1.-smoothstep(13.,27.,dep)), brk=smoothstep(.44,.60,textureLod(uNoise,vec2(w.x*2.+floor(ph*.159155)*37.,floor(ph*.159155)*61.)/128.,1.).r+.12*(n1.g-.5)), roll=max(0.,1.-p/.42); gFace=smoothstep(.80,.97,p)*(1.-smoothstep(.985,1.,p))*zone*(.35+.65*brk); sl.y+=gFace*.55-smoothstep(0.,.05,p)*(1.-smoothstep(.05,.3,p))*zone*.22;
        float amt=roll*roll*zone*brk*1.15; float lap=(1.-smoothstep(0.,3.4,dep))*(.62+.5*sin(uTime*.55+tideL(vL).x+1.2)); amt=max(amt,lap*.85); amt=max(amt,smoothstep(.17,.30,sw.z)*smoothstep(.55,.72,n1.a*.6+n2.g*.4)*(.25+.75*uGust)); // caps on the open water when it blows
        // the wake: a ribbon through the last places of the car. Churned white in the middle, two waves run off to the sides
        float churn=0.; if(uWakeN>1){ float bd=1e4; vec2 bq=vec2(0.); vec2 bk=vec2(9.,0.); for(int i=0;i<9;i++){ if(i>=uWakeN-1) break; vec4 a=uWake[i], b=uWake[i+1]; if(b.w<=0.||a.w<=0.) continue; vec2 e=b.xy-a.xy, r=vL-a.xy; float t=clamp(dot(r,e)/max(dot(e,e),.01),0.,1.); vec2 q=r-e*t; float l=dot(q,q); if(l<bd){ bd=l; bq=q; bk=mix(a.zw,b.zw,t); } }
          if(bd<170.){ float l=sqrt(bd), age=bk.x, fade=bk.y*max(0.,1.-age/4.), ar=.95+age*(1.1+bk.y*1.3), rg=(l-ar)/(.30+age*.16), g=exp(-rg*rg); sl+=bq/max(l,.05)*(-rg*g*.62+sin((l-ar)*4.2)*exp(-rg*rg*.18)*.16)*fade; amt=max(amt,g*fade*(1.10-.30*age));
            float mid=1.-smoothstep(.45,1.15+age*.42,l); churn=mid*fade; sl+=(texture2D(uWater,(w-vec2(uTime*.4,-uTime*.7))/2.9).rg-.5)*churn*1.1; amt=max(amt,churn*(1.18-.26*age)); } }
        // the body pushes a wave ahead of it, and foam clings along its sides
        if(uHullP.w>0.){ vec2 r=vL-uHullP.xy, q=vec2(dot(r,uHull.xy),dot(r,vec2(-uHull.y,uHull.x))), o=abs(q)-uHull.zw; float l=length(max(o,0.)); if(l<7.){ float sp=uHullP.z, aft=uHull.z-q.x, side=abs(q.y)-uHull.w*.9;
            float ln=texture2D(uNoise,(w+uTime*vec2(.5,.8))/7.).r; float hug=exp(-l*l*(9.-5.*sp))*(.55+.55*sp)*(.6+.8*ln); amt=max(amt,hug*1.15);
            float ridge=(side-max(aft,0.)*(.20+.16*(1.-sp))-.12)/(.17+.045*max(aft,0.)), bow=exp(-ridge*ridge)*smoothstep(-1.2,.1,aft)*exp(-max(aft-1.5,0.)*.22)*sp; vec2 nrm=vec2(-uHull.y,uHull.x)*(q.y<0.?-1.:1.); sl-=nrm*ridge*bow*.85; amt=max(amt,bow*(.7+.6*ln)*1.05);
            float fr=(q.x-uHull.z-.22-.3*sp)/.28, nose=exp(-fr*fr)*(1.-smoothstep(uHull.w*.8,uHull.w*1.25,abs(q.y)))*sp; sl-=uHull.xy*fr*nose*.8; amt=max(amt,nose*(.8+.6*ln));
            // small ripples round a car that stands in the water
            sl+=normalize(r+vec2(.001))*sin(l*6.5-uTime*4.6)*exp(-l*1.1)*.10*(1.-sp); } }
        float lace=texture2D(uWater,(w+sl*.6+vec2(uTime*.05,uTime*.12))/7.31).a*.62+texture2D(uWater,(w.yx-vec2(uTime*.09))/3.2).a*.38; gFoam=smoothstep(1.02-amt,1.22-amt*.75,lace+.12); gFoam=max(gFoam,smoothstep(.9,1.15,amt)*.8); gFoam=max(gFoam,churn*.55*smoothstep(.25,.7,lace+.25*n3.g)); { float e=1.-smoothstep(.0,.30,dep); gFoam=max(gFoam,e*.85*smoothstep(.2,.5,lace+.2)); }
        if(uCaus>.01&&far<34.) sl+=((texture2D(uWater,(w+vec2(uTime*.31,-uTime*.22))/2.57).rg-.5)*.30+(texture2D(uWater,(w.yx-vec2(uTime*.17,uTime*.27))/1.13).gr-.5)*vec2(-.16,.16))*uCaus*smoothstep(.1,1.2,dep)*(1.-smoothstep(7.,34.,far)); // fine ripples close by
        gWn=normalize(vec3(-sl.x,1.,-sl.y));
        // the bottom, bent by the surface, with nets of sunlight running over it
        float dm=dep*.085; vec2 bw=w+sl*min(dm,1.6)*1.3; vec3 bed=mix(vec3(.62,.47,.28),vec3(.80,.66,.42),texture2D(uNoise,bw/32.).r); bed*=.9+.22*(texture2D(uNoise,bw/4.).b-.5); float weed=smoothstep(.56,.66,texture2D(uNoise,bw/80.).a)*smoothstep(7.,16.,dep); bed=mix(bed,vec3(.13,.17,.09),weed*.75);
        float amt2=uCaus>.01?smoothstep(.015,.10,dm)*exp(-max(dm-.25,0.)*1.5)*smoothstep(.10,.45,uSun.y)*(1.-uCov)*(1.-uNight)*uCaus*(1.-smoothstep(55.,95.,far)):0.;
        if(amt2>.012){ // only where one can see it: that saves a sixth of the whole picture at the coast. Sunlight focused by the waves: it comes in at the angle of the sun, is sharp at two metres, spreads further down, and its edges split into colours
          vec2 q=bw+uSun.xz/max(uSun.y,.35)*dm*2.2+sl*.25, rq=vec2(q.x*.83-q.y*.56,q.x*.56+q.y*.83), wp1=(texture2D(uWater,q/7.9+vec2(uTime*.043,-uTime*.031)).rg-.5)*.075+(texture2D(uWater,rq/13.7-vec2(uTime*.029,uTime*.037)).rg-.5)*.10; float bl=clamp((dm-.17)*4.,0.,4.); vec2 dv=normalize(uSun.xz+vec2(.001))*(.0010+.0030*dm), q1=q/21.+wp1+uTime*.006, q2=rq/12.4-wp1*1.3-uTime*.007;
          vec3 net=vec3(texture2D(uWater,q1+dv,bl).a,texture2D(uWater,q1,bl).a,texture2D(uWater,q1-dv,bl).a); float fine=texture2D(uWater,q2,bl).a; net*=net*net; net*=.45+1.1*fine; net+=.38*fine*fine*fine*fine; // a wide net and a finer one over it
          float wv=smoothstep(.25,.65,texture2D(uNoise,(w+uTime*.4)/23.).r); bed*=1.+amt2*(net*(1.1+1.5*wv)-.24); }
        else if(uDetail>.5&&uCaus<.01){ float c1=texture2D(uWater,(bw+vec2(uTime*.42,uTime*.30))/12.8).a, c2=texture2D(uWater,(bw.yx+vec2(-uTime*.34,uTime*.38))/20.5).a; float ca=min(c1,c2); bed*=1.+1.7*ca*ca*(.35+.65*smoothstep(.40,.62,n2.g))*smoothstep(.05,.35,dm)*(1.-smoothstep(.7,1.7,dm))*(1.-uCov)*(1.-uNight); }
        bed*=mix(1.,.62,smoothstep(0.,.10,dm)); vec3 vis=exp(-dm*vec3(1.75,.62,.52)*1.6); vec3 body=mix(vec3(.022,.335,.375),vec3(.006,.085,.185),smoothstep(.9,4.6,dm+1.1*(n1.r-.5)));
        body*=1.+.9*max(sw.z,-.3)+.22*(a3.b-.5); body+=vec3(.05,.30,.24)*(gFace*.9+max(sw.z,0.)*.5)*(1.-uNight); // light shines through the thin top of a wave
        vec3 sea=mix(body,bed*vec3(.90,1.,.95),vis); sea=mix(sea,vec3(dot(sea,vec3(.3,.5,.2)))*vec3(.92,1.,1.04),.45*uCov); sea=mix(sea,vec3(.85,.93,.96)*(.80+.25*lace),gFoam); gThin=1.-smoothstep(0.,1.2,dep);
        diffuseColor.rgb=mix(sand,sea,gSea); } else diffuseColor.rgb=sand;`)
      .replace('#include <normal_fragment_maps>', `
      {
        float land=${(shape.ripples ?? 1).toFixed(2)}*uDetail*(1.-gSea)*smoothstep(5.,22.,d)*(1.-gRoad);
        // wind ripples: fine sharp ones over broad soft ones, broken up in patches
        float r1=6.28318*(w.x*215.+w.y*527.)/512.+11.*n2.r+16.*n1.a, r2=6.28318*(w.x*2.+w.y*5.)/16.+8.*n2.r+18.*n1.a;
        float c1=cos(r1); c1=c1*.6+c1*abs(c1)*.7;
        vec3 bump=vec3(215.,0.,527.)/569.*(c1*.20*(.25+.9*smoothstep(.35,.7,n2.a)))*land+vec3(2.,0.,5.)*(cos(r2)*.020*land);
        bump+=vec3(n3.r-.5,0.,n3.a-.5)*.30*uDetail*(1.-gSea)+vec3(gr.g-.5,0.,gr.r-.5)*.30*uDetail*(1.-gSea); bump*=1.-.6*gRoad; bump+=gFn*(1.-gSea)*(1.-.9*gPud)*(1.-.5*uSnow);
        vec3 wn=inverseTransformDirection(normal,viewMatrix);
        wn=normalize(mix(wn+bump,normalize(vec3(gWn.x*.6,1.,gWn.z*.6)),gSea));
        normal=normalize((viewMatrix*vec4(wn,0.)).xyz);
      }`)
      .replace('#include <aomap_fragment>', `reflectedLight.directDiffuse*=mix(vSh,1.,gSea)*gCloud;
      #include <aomap_fragment>`)
      .replace('#include <opaque_fragment>', `
      { // the surface: sky mirrored at shallow angles, the sun broken into sparks; the sand the sea has just left shines too
        float wetS=(1.-smoothstep(0.,4.5,d))*(1.-gSea); if(gSea>.001||wetS>.01){ vec3 V=normalize(cameraPosition-vec3(vL.x,vH<0.?0.:vH,vL.y)); float far=length(vViewPosition);
        vec3 N=gSea>.001?normalize(vec3(gWn.x,1.+smoothstep(30.,160.,far)*.9,gWn.z)):vec3(0.,1.,0.); vec3 r=reflect(-V,N); r.y=abs(r.y); float f=1.-max(dot(N,V),0.); f=.02+.98*f*f*f*f*f; f=min(f,mix(.62,.80,smoothstep(120.,420.,far))); vec3 sky=mix(uSkyH,uSkyT,smoothstep(-.12,.42,r.y)); if(uMirP.x>.01&&uMirP.y<.2) sky=mirrorAt(vec3(vL.x,0.,vL.y),N,sky,far);
        float s=max(dot(r,uSun),0.), s2=s*s; s2*=s2; s2*=s2; s2*=s2; s2*=s2; float wide=s2; s2*=s2; s2*=s2; s2*=s2; vec3 sun=uSunC*(s2*9.+wide*.16)*gCloud*(1.-.9*uCov);
        float m=gSea*(1.-gFoam*.9)*(1.-.55*gThin); outgoingLight=mix(outgoingLight,sky,f*m)+sun*m*(.25+.75*f+.15); outgoingLight=mix(outgoingLight,sky,wetS*wetS*(.05+.55*f)); outgoingLight+=uSunC*wide*wetS*.10*gCloud; } }
      if(uWet>.01){ // wet ground mirrors the sky, more at shallow angles; raindrops draw rings in the puddles
        vec3 V=normalize(vViewPosition), up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); vec3 rn=normalize(mix(normal,up,gPud*.92)); float fr=clamp(1.-max(dot(V,rn),0.),0.,1.); fr=.04+.96*fr*fr*fr*fr;
        vec2 rc=fract((vL+uOff)*.9), rq=floor((vL+uOff)*.9); float rh=fract(sin(dot(rq,vec2(12.98,78.23)))*43758.5), rt=fract(uTime*1.1+rh), rd=length(rc-.5); float ring=(1.-smoothstep(0.,.05,abs(rd-rt*.45)))*(1.-rt)*uRain*gPud;
        float mir=(1.-gSea)*(gPud*(.25+.75*fr)+uWet*fr*(.45+.25*uMirP.x)); vec3 mc=uSkyC; if(uMirP.x>.01&&mir>.02){ float hy=(1.-smoothstep(.10,.45,abs(max(vH,0.)-uMirP.y)))*clamp(max(gRoad,gPud*1.4),0.,1.); /* wet sand on a slope is no mirror */ if(hy>0.) mc=mix(mc,mirrorAt(vec3(vL.x,vH,vL.y),vec3((gr.r-.5)*.10*(1.-gPud),1.,(gr.g-.5)*.10*(1.-gPud))+vec3(ring*.12,0.,0.),mc,length(vViewPosition)),hy); } outgoingLight=mix(outgoingLight,mc,clamp(mir,0.,.85)); outgoingLight+=uSkyC*ring*.35; }
      if(uHead.w>0.){
        vec2 r=vL-uCar.xz; float al=dot(r,uHead.xy); float ac=dot(r,vec2(-uHead.y,uHead.x));
        float fw=max(al,0.); float wdt=.7+fw*(.33+.10*uHead.z);
        float c=exp(-pow(abs(ac)/wdt,2.6))*smoothstep(1.6,4.5,al)*exp(-fw*mix(.052,.021,uHead.z))*(1.+.45*uHead.z);
        outgoingLight+=diffuseColor.rgb*vec3(1.,.86,.62)*c*uHead.w*2.1;
        float tl=exp(-dot(r+uHead.xy*3.4,r+uHead.xy*3.4)*.35); outgoingLight+=diffuseColor.rgb*vec3(1.,.08,.04)*tl*uHead.w*.7;
      }
      if(uAux.w>0.){ // lamps all round a truck light the ground on every side. uAux: middle, half length, half width, strength
        vec2 r=vL-uCar.xz, q=vec2(abs(dot(r,uRear.xy)-uAux.x)-uAux.y,abs(dot(r,vec2(-uRear.y,uRear.x)))-uAux.z); float e=length(max(q,vec2(0.))); outgoingLight+=diffuseColor.rgb*vec3(.90,.96,1.)*uAux.w*(exp(-e*e*.022)+.35*exp(-e*.16))*smoothstep(-.6,1.6,max(q.x,q.y)); }
      if(uRear.w>0.){ // brake and reverse lights on the ground behind the car. uRear: where the car points, how far back its lights are, strength
        vec2 r=vL-uCar.xz; float bk=-dot(r,uRear.xy)-uRear.z, sd=dot(r,vec2(-uRear.y,uRear.x)); outgoingLight+=diffuseColor.rgb*uTailC*uRear.w*smoothstep(-.7,.7,bk)*exp(-max(bk,0.)*.36-sd*sd/(1.6+max(bk,0.)*.5)); }
      if(uHullP.w>1.5){ vec2 r=vL-uHullP.xy, q=vec2(dot(r,uHull.xy),dot(r,vec2(-uHull.y,uHull.x))); if(q.x<uHull.z*(uHullP.w>2.5?uHullP.w-3.:.5)&&q.x>-uHull.z&&abs(q.y)<uHull.w*.93){ if(uHullP.w>2.5) discard; /* deep water: its surface would cut through the cabin */ outgoingLight=vec3(.022,.020,.019)*(.4+uSkyH*.9); } } /* seen from the driver's seat no water stands in the footwell */
      #include <opaque_fragment>`);
  };
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  mesh.receiveShadow = true; mesh.frustumCulled = false;
  return mesh;
}
// fine cells around the car, cells twice as wide further out; the seam shares its points, so there are no cracks
// Ground for the map view: one sheet out to the horizon, fine around the car and coarser with distance.
export function vistaGeometry(half, n) {
  const P = [], I = [], f = i => { const u = i / n * 2 - 1; return half * (.13 * u + .87 * u * u * u); }; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) P.push(f(i), 0, f(j));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(P.length), 3)); g.setIndex(I); g.userData.step = 1; return g;
}
// The land beyond the square of groundGeometry, coarse, with a hole in the middle. Only for a view from high up. half: how far it reaches, hole: half the width of the hole, s: size of a cell
export function skirtGeometry(half, hole, s) {
  const n = Math.ceil(half / s), h = Math.floor(hole / s), P = [], I = []; for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) P.push(i * s, 0, j * s);
  for (let j = -n; j < n; j++) for (let i = -n; i < n; i++) { if (i >= -h && i < h && j >= -h && j < h) continue; const a = (j + n) * (2 * n + 1) + i + n, b = a + 2 * n + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(P.length), 3)); g.setIndex(I); g.userData.step = s; return g;
}
export function groundGeometry(size, seg) {
  const h = Math.round(seg / 4) * 2, s = size / (h * 2), f = Math.round(h / 4) * 2, id = new Map(), P = [], I = []; // f: half width of the fine part, in cells
  const at = (i, j) => { const k = i * 4096 + j; let v = id.get(k); if (v === undefined) { v = P.length / 3; P.push(i * s, 0, j * s); id.set(k, v); } return v; };
  for (let j = -f; j < f; j++) for (let i = -f; i < f; i++) { const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j + 1), d = at(i + 1, j); I.push(a, b, d, b, c, d); }
  for (let j = -h; j < h; j += 2) for (let i = -h; i < h; i += 2) {
    if (i >= -f && i < f && j >= -f && j < f) continue; const a = at(i, j), b = at(i, j + 2), c = at(i + 2, j + 2), d = at(i + 2, j), ins = j >= -f && j < f, jns = i >= -f && i < f;
    if (ins && i === f) { const m = at(i, j + 1); I.push(d, a, m, d, m, b, d, b, c); } else if (ins && i + 2 === -f) { const m = at(i + 2, j + 1); I.push(a, b, c, a, c, m, a, m, d); }
    else if (jns && j === f) { const m = at(i + 1, j); I.push(b, d, m, b, m, a, b, c, d); } else if (jns && j + 2 === -f) { const m = at(i + 1, j + 2); I.push(a, b, m, a, m, c, a, c, d); } else I.push(a, b, d, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(P.length), 3)); g.setIndex(I); g.userData.step = s * 2; cutUp(g, P, I, size / 2); return g;
}
// The fine ground reaches out on all sides, but the camera sees only a part of it. Cut into squares, the ones out of sight cost nothing.
const CUT = 7;
function cutUp(g, P, I, half) {
  const lists = Array.from({ length: CUT * CUT }, () => []), cell = v => Math.min(CUT - 1, Math.max(0, Math.floor((v / half + 1) / 2 * CUT)));
  for (let i = 0; i < I.length; i += 3) lists[cell((P[I[i] * 3 + 2] + P[I[i + 1] * 3 + 2] + P[I[i + 2] * 3 + 2]) / 3) * CUT + cell((P[I[i] * 3] + P[I[i + 1] * 3] + P[I[i + 2] * 3]) / 3)].push(I[i], I[i + 1], I[i + 2]);
  const w = half / CUT; g.userData.tiles = lists.map((l, k) => { const t = new THREE.BufferGeometry(); t.setAttribute('position', g.attributes.position); t.setAttribute('normal', g.attributes.normal); t.setIndex(l); t.boundingSphere = new THREE.Sphere(new THREE.Vector3((k % CUT * 2 + 1 - CUT) * w, 14, ((k / CUT | 0) * 2 + 1 - CUT) * w), Math.hypot(w * 1.5 + 2, w * 1.5 + 2, 22)); return t; }); // the ground shader lifts the points, so the ball reaches from the sea floor to the top of the dunes
  g.setDrawRange(0, 0); g.addEventListener('dispose', () => { for (const t of g.userData.tiles) t.dispose(); });
}
export function tileGround(mesh) { // call before drawing: shows the squares of the geometry the mesh has now
  const g = mesh.geometry, l = g.userData.tiles || []; if (mesh.userData.of === g) return; mesh.userData.of = g;
  while (mesh.children.length < l.length) { const m = new THREE.Mesh(l[0], mesh.material); m.receiveShadow = true; m.renderOrder = mesh.renderOrder; mesh.add(m); }
  mesh.children.forEach((m, i) => { m.visible = i < l.length; if (l[i]) m.geometry = l[i]; });
}
