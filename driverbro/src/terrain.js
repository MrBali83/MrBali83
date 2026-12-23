import { U } from './engine/uniforms.js';
import { noiseAt } from './engine/ground.js';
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
// The straight desert road: endless, level, at a fixed distance from the coast. A side road (LINK metres past the middle of each town) leads there.
export const HW = 340, LINK = 36;
export const linkD = (x, z) => z < HW && inland(x, z) > RD ? Math.abs(x - townNear(x) - LINK) : 1e3; // distance from the middle of a side road
export const straight = (x, z, m = 0) => Math.abs(z - HW) < 6.1 + m || linkD(x, z) < 3.2 + m;
export const slope = x => .154 * Math.cos(ph(0, x, 0)) + .186 * Math.cos(ph(1, x, 0)) + .166 * Math.cos(ph(2, x, 0));
export const roadD = (x, z) => { const s = slope(x); return (inland(x, z) - RD) / Math.sqrt(1 + s * s); }; // signed distance from the centre line, positive inland
export const inTown = (x, z, m = 0) => Math.abs(x - townNear(x)) < 78 + m && Math.abs(inland(x, z) - RD) < 44 + m;
export function paved(x, z) { if (straight(x, z)) return true; const r = Math.abs(roadD(x, z)); if (r < 4.2) return true; if (r > 39) return false; const t = Math.abs(x - townNear(x)); return t < 76 && r < 9 || Math.abs(t - 36) < 3.2; }
export const gravel = (x, z) => { const r = Math.abs(roadD(x, z)); return r >= 4.2 && r < 6.1 && Math.abs(x - townNear(x)) > 77; }; // the strip of small stones beside the coast road
export const muddy = (x, z) => noiseAt(x, z, 256, 3) * .55 + noiseAt(x, z, 32, 0) * .45 > .57; // the hollows where the shader draws puddles once it has rained
export function height(x, z) {
  const d = inland(x, z), h = wild(x, z, d), q = Math.abs(d - RD), hq = Math.abs(z - HW), cq = linkD(x, z); let f = 0;
  if (q <= 92) { const w = 6 + 38 * (1 - ss(82, 112, Math.abs(x - townNear(x)))); f = 1 - ss(w, w + (d > RD ? 46 : 28), q); }
  if (hq < 57) f = Math.max(f, 1 - ss(7, 57, hq)); if (cq < 38) f = Math.max(f, 1 - ss(4, 38, cq)); return h + (RH - h) * f;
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
const TERRAIN_GLSL = `
uniform float uP[9]; uniform float uOz; uniform float uTown;
float shoreL(float x){ return 14.*sin(.011*x+uP[0])+6.*sin(.031*x+uP[1])+2.*sin(.083*x+uP[2]); }
vec2 tideL(vec2 p){ return vec2(.05*p.x+uP[1],.13*p.x+uP[2]); }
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
float heightL(vec2 p){ float d=inlandL(p), h=wildL(p,d), q=abs(d-74.), zz=p.y+uOz, f=1.-smoothstep(7.,57.,abs(zz-340.));
  if(q<92.){ float w=6.+38.*(1.-smoothstep(82.,112.,abs(p.x-uTown))); f=max(f,1.-smoothstep(w,w+(d>74.?46.:28.),q)); }
  if(d>74.&&zz<340.) f=max(f,1.-smoothstep(4.,38.,abs(p.x-uTown-36.))); return mix(h,1.62,f); }`;
Object.assign(U, { uP: { value: new Float32Array(9) }, uTown: { value: 1e5 }, uOz: { value: 0 } });
export { U };
export function setOrigin(ox, oz) {
  const T = Math.PI * 2;
  K.forEach((k, i) => { U.uP.value[i] = (((k[0] * ox + k[1] * oz + k[2]) % T) + T) % T; });
  U.uOz.value = oz; U.uTown.value = townNear(ox) - ox;
  U.uOff.value.set(((ox % 512) + 512) % 512, ((oz % 512) + 512) % 512);
}
// What the engine needs to know about this desert.
export const SHAPE = {
  glsl: TERRAIN_GLSL, uniforms: { uP: U.uP, uTown: U.uTown, uOz: U.uOz },
  land: `
      sand=mix(vec3(.72,.48,.25),vec3(.94,.74,.475),smoothstep(.28,.74,n1.r*.6+n1.a*.4));
      sand=mix(sand,vec3(.60,.36,.17),.55*smoothstep(.1,1.6,-vCv)); sand=mix(sand,vec3(.97,.80,.56),.65*smoothstep(.15,1.7,vCv));
`,
  over: `
      // coast road, town streets and pavements, with sand blown over them
      if(abs(d-74.)<52.){ float sl=.154*cos(.011*vL.x+uP[0])+.186*cos(.031*vL.x+uP[1])+.166*cos(.083*vL.x+uP[2]), rd=(d-74.)/sqrt(1.+sl*sl), ar=abs(rd), tx=abs(vL.x-uTown), rag=.45*(n2.r-.5)+.3*(gr.r-.5);
        float inT=1.-smoothstep(74.,77.,tx+rag), jx=abs(tx-36.), side=(1.-smoothstep(3.1,3.4,jx+rag*.5))*(rd>0.&&vL.x>uTown?1.:1.-smoothstep(38.,41.,ar+rag)), mainR=1.-smoothstep(4.1,4.45,ar+rag*(1.-inT)); gRoad=max(mainR,side);
        float walk=inT*(1.-gRoad)*(1.-smoothstep(8.8,9.1,ar)); vec2 tl=abs(fract(vec2(w.x,rd)*.8)-.5); vec3 pav=vec3(.50,.43,.34)*(.88+.2*gr.b)*(1.-.28*smoothstep(.46,.49,max(tl.x,tl.y))*uDetail); sand=mix(sand,pav*(1.-.35*uWet),walk); sand*=1.-.30*walk*smoothstep(4.75,4.45,ar);
        vec3 as=vec3(.118,.112,.108)*(.80+.42*gr.b+.25*(n3.g-.5)); as*=1.-.22*exp(-((ar-1.95)*(ar-1.95)*1.21))*mainR; as*=1.-.4*smoothstep(.035,.0,abs(n1.g+.35*n2.g-.70))*uDetail; as*=1.-.4*uWet;
        float cross=inT*step(abs(tx-29.),1.5)*mainR, dash=step(fract(w.x/8.),.46), open=1.-side; float mk=max(max(lineAt(ar-3.72,.07),lineAt(rd,.07)*dash)*open*(1.-cross),cross*smoothstep(.0,.06,.25-abs(fract(rd*.9)-.5))); as=mix(as,vec3(.80,.77,.68),mk*mainR*(.62+.3*gr.g));
        float drift=smoothstep(.56,.80,n2.a*.7+n1.r*.4)*.55*(1.-uWet*.6)+.35*smoothstep(3.,4.3,ar)*mainR*(1.-inT); float shoulder=(1.-inT)*smoothstep(4.0,4.4,ar)*(1.-smoothstep(5.7,6.5,ar+rag)); vec2 gq=floor(w*13.); float st=mix(fract(sin(dot(gq,vec2(41.3,289.1)))*9631.7),.45,smoothstep(7.,26.,length(vViewPosition))); sand=mix(sand,mix(vec3(.40,.34,.27),vec3(.62,.54,.44),st)*(.85+.3*gr.b)*(1.-.35*uWet),shoulder*(.5+.4*smoothstep(.1,.4,st))); sand=mix(sand,mix(as,sand,drift*(1.-mk*.4)),gRoad); gRoad=max(gRoad*(1.-drift*.6),walk); }
      else { float zz=vL.y+uOz, hr=abs(zz-340.), cx=abs(vL.x-uTown-36.); if(hr<9.||(cx<5.&&zz<340.&&d>74.)){ // the straight desert road and the side roads to it
        float rag=.45*(n2.r-.5)+.3*(gr.r-.5), link=(1.-smoothstep(3.1,3.4,cx+rag*.5))*step(zz,340.), H=1.-smoothstep(5.85,6.2,hr+rag*.6); gRoad=max(H,link);
        vec3 as=vec3(.112,.107,.104)*(.80+.42*gr.b+.25*(n3.g-.5)); as*=1.-.18*exp(-((hr-2.9)*(hr-2.9)*.9))*H; as*=1.-.4*uWet;
        float mk=max(lineAt(hr-5.45,.08)*(1.-link),lineAt(hr,.08)*step(fract(w.x/16.),.5))*H; as=mix(as,vec3(.82,.79,.70),mk*(.66+.3*gr.g));
        float drift=smoothstep(.60,.84,n2.a*.7+n1.r*.4)*.42*(1.-uWet*.6); sand=mix(sand,mix(as,sand,drift*(1.-mk*.4)),gRoad); gRoad*=1.-drift*.6; } }
`,
};
