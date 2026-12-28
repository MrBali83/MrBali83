import { Vector2, Vector4 } from 'three';
import { U } from './engine/uniforms.js';
import { noiseAt, swell } from './engine/ground.js';
// Shared world maths. JS works in doubles; shaders work in coordinates local to a floating origin,
// so the desert can be endless without precision loss.
export const K = [
  [.011, 0, 0], [.031, 0, 1.3], [.083, 0, .7],
  [.030, .052, 0], [.017, -.023, 2], [-.061, .083, 1], [.045, .03, 4], [.21, .13, 0], [-.14, .24, 2],
];
const S = Math.sin;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const ph = (i, x, z) => K[i][0] * x + K[i][1] * z + K[i][2];
const wave = x => 14 * S(ph(0, x, 0)) + 6 * S(ph(1, x, 0)) + 2 * S(ph(2, x, 0));
// The harbour: in every second gap between the towns, where no airfield is. The coast runs straight there, so that ships can lie at the quay.
// W: half as long as the quay is, D: how far its concrete reaches inland, N and F: from where to where the straight coast turns into the natural one, S: how far the two berths are from the middle
export const HARB = { W: 112, D: 66, N: 126, F: 250, S: 48 }; const harbAt = new Map();
export const harbK = x => { const k = townK(x); return k & 1 ? k - 1 : k; }, harbX = k => { let v = harbAt.get(k); if (v === undefined) { if (harbAt.size > 200) harbAt.clear(); harbAt.set(k, v = (townX(k) + townX(k + 1)) / 2); } return v; }, harbNear = x => harbX(harbK(x)), harbZ = k => wave(harbX(k)); // harbZ: the edge of the quay
export const shore = x => { const v = wave(x), h = harbNear(x), u = Math.abs(x - h); return u < HARB.F ? v + (wave(h) - v) * (1 - ss(HARB.N, HARB.F, u)) : v; };
export const onQuay = (x, z, m = 0) => { const d = inland(x, z); return d > -m && d < HARB.D + m && Math.abs(x - harbNear(x)) < HARB.W + m; };
export const inland = (x, z) => z - shore(x), FLOOR = -5; // the bottom of the sea, 50 m out
// How high the water stands here, waves included, as the shader draws it. Only meant for places in the sea
export const seaTop = (x, z) => -.02 + swell(x, z, U.uTime.value) * ss(2, 20, -inland(x, z));
export const surface = (x, z) => inland(x, z) < 0 ? Math.max(height(x, z), seaTop(x, z)) : height(x, z); // ground or water, whichever is higher
// ---- the coast road and the towns on it ----
export const RD = 74, RH = 1.62, TOWN = 900; // the road keeps this distance from the water and this height
const th = k => { let h = Math.imul(k ^ 0x5bd1e995, 2654435761); h ^= h >>> 15; return ((Math.imul(h, 1274126177) >>> 0) % 1000) / 1000; };
export const townK = x => Math.round((x - 420) / TOWN), townX = k => k * TOWN + 420 + (th(k) - .5) * 160, townNear = x => townX(townK(x));
// The straight desert road: endless, level, at a fixed distance from the coast. A side road (LINK metres past the middle of each town) leads there.
export const HW = 340, LINK = 36;
export const DIST = { A: 50, Z: 300, W: 42 }; // the quarter along the side road: from A metres past the coast road to Z, W: half as wide as it is level
export const linkD = (x, z) => z < HW && inland(x, z) > RD ? Math.abs(x - townNear(x) - LINK) : 1e3; // distance from the middle of a side road
// The airfield: in every second gap between the towns the straight road widens to a runway. L, W: half its length and width; A, Z: half the width of the apron and how far it reaches inland
// G: the player's hangar, S: his workshop: how far west of the middle, half the width of the road that leads there. Y: how far inland their doors stand, C: where the forecourt in front of them begins
export const PORT = { L: 250, W: 13, A: 46, Z: 56, G: [-54, 5.2], S: [-93, 3.8], Y: 42, C: 27 }; const portAt = new Map();
export const portK = x => { const k = townK(x); return k & 1 ? k : k - 1; }, portX = k => { let v = portAt.get(k); if (v === undefined) { if (portAt.size > 200) portAt.clear(); portAt.set(k, v = (townX(k) + townX(k + 1)) / 2); } return v; }, portNear = x => portX(portK(x));
// The car showroom of every town: across the straight road from the end of the side road, so the town's street leads right up to it. Y: how far inland its doors stand, W: half as wide as the ground is level, D: half the width of its drive, C: where the forecourt begins
export const YARD = { Y: 42, W: 24, D: 5.2, C: 27, F: 17 }, yardX = k => townX(k) + LINK, onYard = (x, z, m = 0) => { const q = z - HW, u = Math.abs(x - townNear(x) - LINK); return q > 5 && q < YARD.Y + 1 && (u < YARD.D + m || q > YARD.C - m && u < YARD.F + m); };
// The industrial area: in every second gap, past the lonely gas station (harbX is the middle of that gap). O: how far past it, W: half the width of its yard, A, Z: where the yard begins and ends inland, G: its two gates, D: half as wide as a gate
export const WORKS = { O: 135, W: 70, A: 13.5, Z: 93, G: [-14, 58], D: 5.5 }, worksX = k => harbX(k) + WORKS.O, worksNear = x => harbNear(x) + WORKS.O, onWorks = (x, z, m = 0) => { const q = z - HW, u = x - worksNear(x); return q > 5 && q < WORKS.Z + m && (q > WORKS.A - m && Math.abs(u) < WORKS.W + m || WORKS.G.some(g => Math.abs(u - g) < WORKS.D + m)); };
// The mountain: in the same gap as the harbour, on the other side of the gas station. A road winds round it N times, inwards and up, to a level top.
// X, Z: its middle, measured from harbX and from the straight road. R: how far out the winding starts, P: how much closer to the middle each turn is, H: how much higher
// phi counts the turns: 0 at the foot, on the side of the sea, N at the top. montAt gives phi of the nearest piece of road, f: how far beside it (in turns, positive uphill), a: half the level width there, y: the height above the plain
export const MONT = { X: -200, Z: 230, R: 150, P: 40, H: 17, N: 3, VIEW: [1, 1.5, 2] }, montX = k => harbX(k) + MONT.X, montNear = x => harbNear(x) + MONT.X;
export function montAt(dx, dz) { const r = Math.sqrt(dx * dx + dz * dz), th = Math.atan2(dx, -dz) / (2 * Math.PI), t = th < 0 ? th + 1 : th, g = (MONT.R - r) / MONT.P - t, n = Math.floor(g + .5), f = g - n, q = t + n; let v = 9; for (const o of MONT.VIEW) v = Math.min(v, Math.abs(q - o)); const a = .2 + (f < 0 ? .13 * (1 - ss(.03, .055, v)) : 0), e = Math.abs(f), phi = Math.min(MONT.N, Math.max(0, q + Math.sign(f) * ss(a, 1 - a, e)));
  return { r, q, f, a, y: MONT.H * phi + ss(a, a + .12, e) * ss(0, .06, phi) * ss(0, .06, MONT.N - phi) * 2.6 * S(.23 * dx + .11 * dz) * S(.19 * dz - .13 * dx) }; }
export const onMont = (x, z, m = 0) => { const dx = x - montNear(x), dz = z - HW - MONT.Z; if (Math.abs(dx) > MONT.R + 20 || dz > MONT.R + 20 || dz < -MONT.Z) return false; if (Math.abs(dx) < 4.2 + m && dz < 8 - MONT.R || dx * dx + (dz + MONT.R + 6) ** 2 < (13 + m) ** 2) return true; const o = montAt(dx, dz); return o.r < 20 + m || o.q > -.004 && o.q < MONT.N + .25 && (Math.abs(o.f) * MONT.P < 4.4 + m || o.f < 0 && -o.f < o.a - .04 && o.a > .26); }; // the winding road with its viewpoints, the way to its foot and the top
export const onDrive = (x, z, m = 0) => { if (onYard(x, z, m) || onWorks(x, z, m)) return true; const u = x - portNear(x), q = z - HW; return q > 5 && q < PORT.Y + 1 && (q > PORT.C - m && u > -104 - m && u < -36 + m || [PORT.G, PORT.S].some(r => Math.abs(u - r[0]) < r[1] + m)); }; // the roads to the hangar and the workshop, and the forecourt
export const onPort = (x, z, m = 0) => { if (onDrive(x, z, m)) return true; const q = z - HW; if (q < -PORT.W - m || q > PORT.Z + m) return false; const u = Math.abs(x - portNear(x)); return u < PORT.L + m && q < PORT.W + m || u < PORT.A + m; }; // runway or apron
export const straight = (x, z, m = 0) => onPort(x, z, m) || Math.abs(z - HW) < 6.1 + m || linkD(x, z) < 3.2 + m;
export const inDist = (x, z, m = 0) => z < DIST.Z + m && inland(x, z) > RD + DIST.A - m && Math.abs(x - townNear(x) - LINK) < DIST.W + m;
export const slope = x => { const s = .154 * Math.cos(ph(0, x, 0)) + .186 * Math.cos(ph(1, x, 0)) + .166 * Math.cos(ph(2, x, 0)), h = harbNear(x), u = Math.abs(x - h); if (u >= HARB.F) return s; const t = Math.max(0, (u - HARB.N) / (HARB.F - HARB.N)); return s * ss(HARB.N, HARB.F, u) - (wave(h) - wave(x)) * 6 * t * (1 - t) / (HARB.F - HARB.N) * Math.sign(x - h); };
export const roadD = (x, z) => { const s = slope(x); return (inland(x, z) - RD) / Math.sqrt(1 + s * s); }; // signed distance from the centre line, positive inland
export const inTown = (x, z, m = 0) => Math.abs(x - townNear(x)) < 78 + m && Math.abs(inland(x, z) - RD) < 44 + m;
export function paved(x, z) { if (straight(x, z) || onQuay(x, z) || onMont(x, z)) return true; const r = Math.abs(roadD(x, z)); if (r < 4.2) return true; if (r > 39) return false; const t = Math.abs(x - townNear(x)); return t < 76 && r < 9 || Math.abs(t - 36) < 3.2; }
export const gravel = (x, z) => { const r = Math.abs(roadD(x, z)); return r >= 4.2 && r < 6.1 && Math.abs(x - townNear(x)) > 77; }; // the strip of small stones beside the coast road
export const muddy = (x, z) => noiseAt(x, z, 256, 3) * .55 + noiseAt(x, z, 32, 0) * .45 > .57; // the hollows where the shader draws puddles once it has rained
// A flat place for a building: the ground is level inside the box and meets the desert 9 m further out. The shader does the same (padG).
export const PAD = { on: false, x: 0, z: 0, y: 0, c: 1, s: 0, x0: 0, x1: 0, hz: 0 };
export function padAt(x, z) { if (!PAD.on) return 0; const dx = x - PAD.x, dz = z - PAD.z, u = dx * PAD.c + dz * PAD.s, v = -dx * PAD.s + dz * PAD.c, a = Math.max(PAD.x0 - u, u - PAD.x1, 0), b = Math.max(Math.abs(v) - PAD.hz, 0); return a > 9 || b > 9 ? 0 : 1 - ss(0, 9, Math.hypot(a, b)); }
export function height(x, z) { const h = raw(x, z), k = padAt(x, z); return k ? h + (PAD.y - h) * k : h; }
export function raw(x, z) { // the desert alone
  const d = inland(x, z), h = mountain(x, z, wild(x, z, d)), q = Math.abs(d - RD), hq = Math.abs(z - HW), cq = linkD(x, z); let f = 0;
  if (z > HW - 70 && z < HW + 160) { const u = Math.max(0, Math.abs(x - portNear(x)) - PORT.L - 8), v = Math.max(0, HW - 16 - z, z - HW - 108), e = Math.sqrt(u * u + v * v); if (e < 50) f = 1 - ss(0, 50, e); const w = Math.max(0, Math.abs(x - townNear(x) - LINK) - YARD.W), g = Math.sqrt(w * w + v * v); if (g < 40) f = Math.max(f, 1 - ss(0, 40, g)); const i = Math.max(0, Math.abs(x - worksNear(x)) - WORKS.W - 10), n = Math.sqrt(i * i + v * v); if (n < 40) f = Math.max(f, 1 - ss(0, 40, n)); }
  if (q <= 92) { const w = 6 + 38 * (1 - ss(82, 112, Math.abs(x - townNear(x)))); f = Math.max(f, 1 - ss(w, w + (d > RD ? 46 : 28), q)); }
  if (hq < 57) f = Math.max(f, 1 - ss(7, 57, hq)); if (cq < 76) { const w = 4 + 38 * (1 - ss(HW - 42, HW - 12, z)); f = Math.max(f, 1 - ss(w, w + 34, cq)); } const o = h + (RH - h) * f; if (d > -14 && d < RD) { const u = Math.abs(x - harbNear(x)); if (u < HARB.W + 14) { const e = d > 0 ? RH : Math.max(FLOOR, RH + d * 7); return o + (e - o) * (1 - ss(HARB.W, HARB.W + 14, u)); } } else if (d <= -14 && d > -55) { const u = Math.abs(x - harbNear(x)); if (u < HARB.W + 14) return o + (FLOOR - o) * (1 - ss(HARB.W, HARB.W + 14, u)); } return o; // the harbour: a level quay with deep water right in front of it
}
function mountain(x, z, h) { // the hill with its winding road, and level ground for the way to its foot
  const v = z - HW; if (v < 4 || v > MONT.Z + MONT.R + 62) return h; const dx = x - montNear(x), dz = v - MONT.Z, r2 = dx * dx + dz * dz, l = Math.sqrt(Math.max(0, Math.abs(dx) - 12) ** 2 + Math.max(0, dz + MONT.R + 8) ** 2); if (l < 30) h += (RH - h) * (1 - ss(0, 30, l)); if (r2 > (MONT.R + 60) ** 2) return h;
  const o = montAt(dx, dz); return h + (RH + o.y - h) * (1 - ss(MONT.R + 14, MONT.R + 60, o.r));
}
function wild(x, z, d) {
  if (d < 0) return d > -20 ? d * .07 : Math.max(-1.4 + (d + 20) * .12, FLOOR);
  const m = ss(12, 85, d);
  const crest = s => Math.max(0, 1 - Math.sqrt(s * s + .03));
  const a = 12.5 * crest(S(ph(3, x, z) * .5 + .55 * S(ph(4, x, z))));
  const b = 3.8 * crest(S(ph(5, x, z) * .5 + .4 * S(ph(6, x, z))));
  const c = .28 * S(ph(7, x, z)) * S(ph(8, x, z));
  return 1.7 * (1 - Math.exp(-d / 24)) + m * (a + b) + ss(6, 25, d) * c;
}
const TERRAIN_GLSL = `
uniform vec4 uPad,uPadR; uniform float uPadH;
float padG(vec2 p,float h){ if(uPad.w<.5) return h; vec2 r=p-uPad.xy, q=vec2(dot(r,uPadR.xy),dot(r,vec2(-uPadR.y,uPadR.x))), e=vec2(max(max(uPadR.z-q.x,q.x-uPadR.w),0.),max(abs(q.y)-uPadH,0.)); return mix(h,uPad.z,1.-smoothstep(0.,9.,length(e))); }
uniform float uP[9]; uniform float uOz; uniform float uTown; uniform float uPort; uniform vec2 uHarb;
float shoreL(float x){ float v=14.*sin(.011*x+uP[0])+6.*sin(.031*x+uP[1])+2.*sin(.083*x+uP[2]); return mix(uHarb.y,v,smoothstep(126.,250.,abs(x-uHarb.x))); }
vec2 tideL(vec2 p){ return vec2(.05*p.x+uP[1],.13*p.x+uP[2]); }
float inlandL(vec2 p){ return p.y+uOz-shoreL(p.x); }
float wildL(vec2 p,float d){
  if(d<0.) return d>-20.?d*.07:max(-1.4+(d+20.)*.12,-5.);
  float m=smoothstep(12.,85.,d);
  float s1=sin(.5*(dot(p,vec2(.030,.052))+uP[3])+.55*sin(dot(p,vec2(.017,-.023))+uP[4]));
  float s2=sin(.5*(dot(p,vec2(-.061,.083))+uP[5])+.4*sin(dot(p,vec2(.045,.03))+uP[6]));
  float a=12.5*max(0.,1.-sqrt(s1*s1+.03)), b=3.8*max(0.,1.-sqrt(s2*s2+.03));
  float c=.28*sin(dot(p,vec2(.21,.13))+uP[7])*sin(dot(p,vec2(-.14,.24))+uP[8]);
  return 1.7*(1.-exp(-d/24.))+m*(a+b)+smoothstep(6.,25.,d)*c;
}
vec4 montL(vec2 m){ float r=length(m), t=fract(atan(m.x,-m.y)/6.2831853+1.), g=(150.-r)/40.-t, n=floor(g+.5), f=g-n, q=t+n, v=min(abs(q-1.),min(abs(q-1.5),abs(q-2.))), a=.2+(f<0.?.13*(1.-smoothstep(.03,.055,v)):0.), e=abs(f), ph=clamp(q+sign(f)*smoothstep(a,1.-a,e),0.,3.);
  return vec4(q,f,a,17.*ph+smoothstep(a,a+.12,e)*smoothstep(0.,.06,ph)*smoothstep(0.,.06,3.-ph)*2.6*sin(.23*m.x+.11*m.y)*sin(.19*m.y-.13*m.x)); } // see montAt
float mountL(vec2 p,float h){ float v=p.y+uOz-340.; if(v<4.||v>442.) return h; vec2 m=vec2(p.x-uHarb.x+200.,v-230.); float l=length(max(vec2(abs(m.x)-12.,m.y+158.),0.)); h=mix(h,1.62,1.-smoothstep(0.,30.,l)); float r=length(m); if(r>210.) return h; return mix(h,1.62+montL(m).w,1.-smoothstep(164.,210.,r)); }
float heightL(vec2 p){ float d=inlandL(p), h=mountL(p,wildL(p,d)), q=abs(d-74.), zz=p.y+uOz, f=1.-smoothstep(7.,57.,abs(zz-340.));
  { vec2 e=vec2(max(0.,abs(p.x-uPort)-258.),max(0.,max(324.-zz,zz-448.))); f=max(f,1.-smoothstep(0.,50.,length(e))); e.x=max(0.,abs(p.x-uTown-36.)-24.); f=max(f,1.-smoothstep(0.,40.,length(e))); e.x=max(0.,abs(p.x-uHarb.x-135.)-80.); f=max(f,1.-smoothstep(0.,40.,length(e))); }
  if(q<92.){ float w=6.+38.*(1.-smoothstep(82.,112.,abs(p.x-uTown))); f=max(f,1.-smoothstep(w,w+(d>74.?46.:28.),q)); }
  if(d>74.&&zz<340.){ float w=4.+38.*(1.-smoothstep(298.,328.,zz)); f=max(f,1.-smoothstep(w,w+34.,abs(p.x-uTown-36.))); } float o=mix(h,1.62,f), hu=abs(p.x-uHarb.x); if(hu<126.&&d>-55.&&d<74.) o=mix(d>0.?1.62:max(-5.,1.62+d*7.),o,smoothstep(112.,126.,hu)); return padG(p,o); }`;
Object.assign(U, { uP: { value: new Float32Array(9) }, uTown: { value: 1e5 }, uPort: { value: 1e5 }, uHarb: { value: new Vector2(1e5, 0) }, uOz: { value: 0 }, uPad: { value: new Vector4() }, uPadR: { value: new Vector4(1, 0, 0, 0) }, uPadH: { value: 0 } });
export { U };
export function setOrigin(ox, oz) {
  U.uPad.value.set(PAD.x - ox, PAD.z - oz, PAD.y, PAD.on ? 1 : 0); U.uPadR.value.set(PAD.c, PAD.s, PAD.x0, PAD.x1); U.uPadH.value = PAD.hz;
  const T = Math.PI * 2;
  K.forEach((k, i) => { U.uP.value[i] = (((k[0] * ox + k[1] * oz + k[2]) % T) + T) % T; });
  U.uOz.value = oz; U.uTown.value = townNear(ox) - ox; U.uPort.value = portNear(ox) - ox; U.uHarb.value.set(harbNear(ox) - ox, harbZ(harbK(ox)));
  U.uOff.value.set(((ox % 512) + 512) % 512, ((oz % 512) + 512) % 512);
}
// What the engine needs to know about this desert.
export const SHAPE = {
  glsl: TERRAIN_GLSL, uniforms: { uPad: U.uPad, uPadR: U.uPadR, uPadH: U.uPadH, uP: U.uP, uTown: U.uTown, uPort: U.uPort, uHarb: U.uHarb, uOz: U.uOz },
  land: `
      sand=mix(vec3(.72,.48,.25),vec3(.94,.74,.475),smoothstep(.28,.74,n1.r*.6+n1.a*.4));
      sand=mix(sand,vec3(.60,.36,.17),.55*smoothstep(.1,1.6,-vCv)); sand=mix(sand,vec3(.97,.80,.56),.65*smoothstep(.15,1.7,vCv));
      { // what the sea leaves behind: two ragged lines of dark weed with bits of shell
        float l1=d-6.6-1.6*(n1.r-.5)*4., l2=d-9.4-1.4*(n1.a-.5)*4., ln=max(exp(-l1*l1*2.2),.7*exp(-l2*l2*1.6)); if(ln>.02){ float bits=smoothstep(.60-.16*ln,.74-.10*ln,texture2D(uNoise,w/1.9).r*.6+gr.g*.4); sand=mix(sand,vec3(.17,.13,.075),bits*ln*.62*uDetail); vec2 cq=floor(w*9.); float ch=fract(sin(dot(cq,vec2(12.98,78.23)))*43758.5); sand=mix(sand,vec3(.93,.87,.78),step(.965,ch)*(1.-smoothstep(.18,.34,length(fract(w*9.)-.5)))*ln*(1.-smoothstep(.02,.09,fp))); } }
      { // not sand everywhere: plains of gravel, red earth and pale dried mud with cracks, each with a ragged edge
        float away=smoothstep(26.,44.,d), g1=n1.g*.62+n1.b*.38+.16*(n2.g-.5)+.05*(gr.r-.5), fl=1.-smoothstep(.25,1.1,abs(vCv)); float nearK=1.-smoothstep(.035,.14,fp);
        float red=smoothstep(.45,.66,n1.b*.7+n1.a*.3+.12*(n3.r-.5))*away; sand=mix(sand,vec3(.56,.30,.155)*(.86+.3*n3.b),red*.55);
        float grv=smoothstep(.485,.60,g1)*away*(.45+.55*fl); vec2 gq=floor(w*7.), gf=fract(w*7.)-.5; vec2 gh=fract(sin(vec2(dot(gq,vec2(41.3,289.1)),dot(gq,vec2(157.7,113.5))))*9631.7); float peb=(1.-smoothstep(.16,.42,length(gf-(gh-.5)*.45)/(.45+.75*gh.x)))*nearK*uDetail;
        vec3 gc=mix(vec3(.43,.325,.225),vec3(.60,.485,.355),n3.a*.6+gr.g*.4)*(.90+.2*n2.a); gc=mix(gc,mix(vec3(.30,.235,.175),vec3(.80,.70,.56),gh.y),peb*.75); sand=mix(sand,gc,grv*.88);
        float mud=smoothstep(.475,.395,g1)*away*fl*smoothstep(.46,.56,n1.r); vec2 mq=w*.95+.55*(n3.rg-.5), mi=floor(mq), mf=fract(mq); float m1=9., m2=9.; for(int j=-1;j<2;j++) for(int i=-1;i<2;i++){ vec2 o=vec2(float(i),float(j)), h2=fract(sin(vec2(dot(mi+o,vec2(127.1,311.7)),dot(mi+o,vec2(269.5,183.3))))*43758.5)*.8+.1-mf+o; float q=dot(h2,h2); if(q<m1){ m2=m1; m1=q; } else m2=min(m2,q); }
        float crack=1.-smoothstep(.02,.09,sqrt(m2)-sqrt(m1)); sand=mix(sand,vec3(.80,.69,.52)*(.9+.2*n3.g)*(1.-(.26+.20*n3.a)*crack*nearK*uDetail),mud*.72); }
`,
  mirror: 'max(1.-smoothstep(4.,4.6,abs(d-74.)),1.-smoothstep(5.8,6.4,abs(g.y+uOz-340.)-7.*step(abs(g.x-uPort),250.)))', // the coast road, the straight one and the runway
  over: `
      // coast road, town streets and pavements, with sand blown over them
      float hx=vL.x-uHarb.x; if(abs(hx)<113.&&d>-.9&&d<69.6&&(d<66.||abs(hx)<17.)){ // the quay: concrete slabs, two lanes that lead to the ships, a yellow line along the edge
        vec2 sl2=abs(fract(vec2(hx,d)/5.)-.5); float cr=smoothstep(.030,.0,abs(n1.g+.35*n2.g-.70)); vec3 as=vec3(.36,.345,.315)*(.80+.26*gr.b+.24*(n2.g-.5)+.2*(n3.g-.5))*(1.-.38*smoothstep(.484,.494,max(sl2.x,sl2.y))*uDetail)*(1.-.35*cr*uDetail)*(1.-.35*uWet); as*=1.-.25*smoothstep(.52,.72,n2.r*.6+n1.g*.4); // slabs with joints, cracks and old oil
        float s=abs(abs(hx)-48.), mk=0., yl=0.; mk=lineAt(s-5.,.10)*step(11.,d)*step(d,44.); mk=max(mk,lineAt(s,.08)*step(fract(d/4.),.5)*step(20.,d)*step(d,44.)); { float q=fract((d-14.)/9.)*9.; mk=max(mk,step(14.,d)*step(d,41.)*max(step(s,.20)*step(1.8,q)*step(q,4.2),step(s,(q-.2)*.55)*step(q,1.8))); } mk=max(mk,lineAt(d-44.,.08)*step(abs(hx),53.)); mk=max(mk,lineAt(hx,.08)*step(fract(d/4.),.5)*step(44.,d)); mk=max(mk,lineAt(abs(hx)-9.,.08)*step(46.,d)); // arrows towards the ships
        yl=lineAt(d-3.2,.12)*step(5.4,s); yl=max(yl,step(.5,fract((hx+d)*.5))*step(s,5.)*step(10.6,d)*step(d,12.2)); as=mix(as,vec3(.84,.82,.76),mk*(.60+.3*gr.g)); as=mix(as,vec3(.86,.60,.10),yl*(.7+.25*gr.g)); sand=as; gRoad=1.; }
      else if(abs(d-74.)<52.){ float sl=.154*cos(.011*vL.x+uP[0])+.186*cos(.031*vL.x+uP[1])+.166*cos(.083*vL.x+uP[2]); if(abs(vL.x-uHarb.x)<250.) sl=shoreL(vL.x+.5)-shoreL(vL.x-.5); float rd=(d-74.)/sqrt(1.+sl*sl), ar=abs(rd), tx=abs(vL.x-uTown), rag=.45*(n2.r-.5)+.3*(gr.r-.5);
        float inT=1.-smoothstep(74.,77.,tx+rag), jx=abs(tx-36.), side=(1.-smoothstep(3.1,3.4,jx+rag*.5))*(rd>0.&&vL.x>uTown?1.:1.-smoothstep(38.,41.,ar+rag)), mainR=1.-smoothstep(4.1,4.45,ar+rag*(1.-inT)); gRoad=max(mainR,side);
        float walk=max(inT*(1.-gRoad)*(1.-smoothstep(8.8,9.1,ar)),(1.-gRoad)*step(9.,rd)*step(uTown,vL.x)*(1.-smoothstep(6.1,6.4,jx))); vec2 tl=abs(fract(vec2(w.x,rd)*.8)-.5); vec3 pav=vec3(.50,.43,.34)*(.88+.2*gr.b)*(1.-.28*smoothstep(.46,.49,max(tl.x,tl.y))*uDetail); sand=mix(sand,pav*(1.-.35*uWet),walk); sand*=1.-.30*walk*smoothstep(4.75,4.45,ar);
        vec3 as=vec3(.142,.134,.127)*(.78+.46*gr.b+.25*(n3.g-.5)); { vec2 pc=vec2(w.x/16.,rd/4.4+.5), pi=floor(pc), pf=abs(fract(pc)-.5); float ph=fract(sin(dot(pi,vec2(12.98,78.23)))*43758.5), pe=max(pf.x/(.14+.26*fract(ph*7.)),pf.y/(.26+.16*fract(ph*13.)))+.10*(gr.r-.5); as*=1.-step(.62,ph)*mainR*uDetail*(.22*(1.-smoothstep(.97,1.,pe))+.30*(1.-smoothstep(.0,.05,abs(pe-1.)))); } /* mended squares with a tar edge */ as*=1.-.22*exp(-((ar-1.95)*(ar-1.95)*1.21))*mainR; as*=1.-.4*smoothstep(.035,.0,abs(n1.g+.35*n2.g-.70))*uDetail; as*=1.-.4*uWet;
        float cross=inT*step(abs(tx-29.),1.5)*mainR, dash=step(fract(w.x/8.),.46), open=1.-side; float mk=max(max(lineAt(ar-3.72,.07),lineAt(rd,.07)*dash)*open*(1.-cross),cross*smoothstep(.0,.06,.25-abs(fract(rd*.9)-.5))); as=mix(as,vec3(.80,.77,.68),mk*mainR*(.62+.3*gr.g));
        float drift=smoothstep(.56,.80,n2.a*.7+n1.r*.4)*.55*(1.-uWet*.6)+.35*smoothstep(3.,4.3,ar)*mainR*(1.-inT); float shoulder=(1.-inT)*smoothstep(4.0,4.4,ar)*(1.-smoothstep(5.7,6.5,ar+rag)); vec2 gq=floor(w*13.); float st=mix(fract(sin(dot(gq,vec2(41.3,289.1)))*9631.7),.45,smoothstep(.02,.07,fp)); sand=mix(sand,mix(vec3(.40,.34,.27),vec3(.62,.54,.44),st)*(.85+.3*gr.b)*(1.-.35*uWet),shoulder*(.5+.4*smoothstep(.1,.4,st))); sand=mix(sand,mix(as,sand,drift*(1.-mk*.4)),gRoad); gRoad=max(gRoad*(1.-drift*.6),walk); }
      else { float zz=vL.y+uOz, hr=abs(zz-340.), cx=abs(vL.x-uTown-36.), px=vL.x-uPort, pa=abs(px), pz=zz-340.;
      if(px>-112.&&px<-34.&&pz>5.&&pz<43.&&!(px>-46.&&pz<27.)&&!(hr<12.4)){ // the roads to the player's hangar and workshop, and the forecourt they lead to
        float rag=.30*(n2.r-.5)+.2*(gr.r-.5); vec2 q1=abs(vec2(px+54.,pz-20.))-vec2(5.2,16.), q2=abs(vec2(px+93.,pz-20.))-vec2(3.8,16.), q3=abs(vec2(px+70.,pz-35.))-vec2(34.,8.);
        float r1=max(q1.x,q1.y), r2=max(q2.x,q2.y), r3=max(q3.x,q3.y), r4=pz-12.6, dv=min(r1,r2); { float h1=max(5.-abs(dv-r3),0.)/5.; dv=min(dv,r3)-h1*h1*1.25; float h2=max(5.-abs(dv-r4),0.)/5.; dv=min(dv,r4)-h2*h2*1.25; }
        float on=1.-smoothstep(-.12,.16,dv+rag*.5); vec3 as=vec3(.105,.102,.101)*(.82+.40*gr.b+.22*(n3.g-.5)); as*=1.-.4*uWet; float c1=abs(px+54.), c2=abs(px+93.), up=step(14.,pz)*step(pz,26.);
        float mk=lineAt(dv+.34,.07)*step(13.4,pz)*step(pz,41.6); mk=max(mk,lineAt(min(c1,c2),.07)*step(fract(pz/3.),.5)*up); as=mix(as,vec3(.84,.82,.76),mk*(.62+.3*gr.g));
        float cc=min(c1,c2), ar=max(step(cc,.16)*step(30.,pz)*step(pz,34.),step(cc,(37.-pz)*.45)*step(34.,pz)*step(pz,37.)); float hz=step(.5,fract((px+pz)*.6))*step(39.6,pz)*step(pz,41.4)*max(step(c1,13.),step(c2,3.6)); as=mix(as,vec3(.86,.58,.10),max(ar,hz)*(.7+.25*gr.g)); // where to: an arrow, and a striped threshold before each door
        float drift=smoothstep(.66,.90,n2.a*.7+n1.r*.4)*.30*(1.-uWet*.6); gRoad=on; sand=mix(sand,mix(as,sand,drift*(1.-mk*.4)),on); gRoad*=1.-drift*.6; }
      else if((pa<252.&&hr<14.)||(pa<47.5&&pz>0.&&pz<57.5)){ // runway and apron
        float rag=.45*(n2.r-.5)+.3*(gr.r-.5), rw=(1.-smoothstep(12.6,13.,hr+rag*.5))*(1.-smoothstep(249.,250.5,pa+rag)); rw=max(rw,1.-smoothstep(5.85,6.2,hr+rag*.5)); float ap=(1.-smoothstep(45.6,46.2,pa+rag*.6))*(1.-smoothstep(55.5,56.1,pz+rag*.6))*step(0.,pz)*(1.-rw); gRoad=max(rw,ap);
        vec3 as=vec3(.128,.124,.122)*(.80+.42*gr.b+.25*(n3.g-.5)); as*=1.-.34*exp(-hr*hr*.05)*smoothstep(.35,.7,n2.r*.6+n1.g*.4)*smoothstep(235.,200.,pa); as*=1.-.4*uWet; // dark rubber where the wheels touch down
        vec2 sl2=abs(fract(vec2(px,pz)/6.)-.5); vec3 con=vec3(.40,.38,.345)*(.84+.26*gr.b+.2*(n2.g-.5))*(1.-.35*smoothstep(.485,.494,max(sl2.x,sl2.y))*uDetail)*(1.-.35*uWet); as=mix(as,con,ap);
        float mk=max(lineAt(hr-12.1,.16)*(1.-step(pa,46.)*step(0.,pz)),lineAt(hr,.2)*step(fract(pa/18.),.55)*step(pa,206.)); mk=max(mk,step(abs(pa-234.),9.)*step(abs(hr-6.1),4.8)*smoothstep(.22,.27,abs(fract(hr/2.4+.04)-.5))); mk=max(mk,step(abs(pa-168.),8.)*step(abs(hr-4.6),1.)); as=mix(as,vec3(.84,.82,.76),mk*rw*(.62+.3*gr.g));
        float yl=max(lineAt(px-9.,.09)*step(pz,27.),lineAt(pz-27.,.09)*step(9.,px)*step(px,28.)); yl=max(yl,lineAt(px-28.,.09)*step(pz,27.)); as=mix(as,vec3(.80,.56,.10),yl*ap*.85);
        float drift=smoothstep(.62,.86,n2.a*.7+n1.r*.4)*.36*(1.-uWet*.6); sand=mix(sand,mix(as,sand,drift*(1.-mk*.4)),gRoad); gRoad*=1.-drift*.6; }
      else if(cx<19.&&pz>5.8&&pz<43.&&(cx<9.||pz>25.)){ // the drive and the forecourt of the car showroom
        float rag=.30*(n2.r-.5)+.2*(gr.r-.5); vec2 q1=vec2(cx,abs(pz-20.))-vec2(5.2,16.), q3=vec2(cx,abs(pz-35.))-vec2(17.,8.); float r1=max(q1.x,q1.y), r3=max(q3.x,q3.y), r4=pz-6., h1=max(5.-abs(r1-r3),0.)/5., dv=min(r1,r3)-h1*h1*1.25, h2=max(3.-abs(dv-r4),0.)/3.; dv=min(dv,r4)-h2*h2*.75;
        float on=1.-smoothstep(-.12,.16,dv+rag*.5); vec3 as=vec3(.105,.102,.101)*(.82+.40*gr.b+.22*(n3.g-.5)); as*=1.-.4*uWet; float mk=lineAt(dv+.34,.07)*step(7.4,pz)*step(pz,41.6); mk=max(mk,lineAt(cx,.07)*step(fract(pz/3.),.5)*step(9.,pz)*step(pz,26.)); as=mix(as,vec3(.84,.82,.76),mk*(.62+.3*gr.g));
        float ar=max(step(cx,.16)*step(30.,pz)*step(pz,34.),step(cx,(37.-pz)*.45)*step(34.,pz)*step(pz,37.)), hz=step(.5,fract((px+pz)*.6))*step(39.6,pz)*step(pz,41.4)*step(cx,13.); as=mix(as,vec3(.86,.58,.10),max(ar,hz)*(.7+.25*gr.g));
        float drift=smoothstep(.66,.90,n2.a*.7+n1.r*.4)*.30*(1.-uWet*.6); gRoad=on; sand=mix(sand,mix(as,sand,drift*(1.-mk*.4)),on); gRoad*=1.-drift*.6; }
      else if(length(vec2(vL.x-uHarb.x+200.,pz-230.))<176.||(abs(vL.x-uHarb.x+200.)<6.&&pz>6.2&&pz<80.)){ // the mountain: layers of rock on its steep sides, a road that winds up, places to stop with a view
        vec2 mo=vec2(vL.x-uHarb.x+200.,pz-230.); vec4 mt=montL(mo); float mr=length(mo), rag=.35*(n2.r-.5)+.25*(gr.r-.5), e=abs(mt.y), up=clamp(mt.w/17.,0.,3.);
        float bank=smoothstep(mt.z-.01,mt.z+.07,e+rag*.03)*smoothstep(.02,.14,up)*smoothstep(0.,.05,3.-up); float ly=vH*1.15+2.2*(n1.g-.5)+1.4*(n2.a-.5); vec3 rk=mix(vec3(.47,.27,.155),vec3(.70,.47,.29),smoothstep(-.5,.7,sin(ly*2.1)+.5*sin(ly*5.3)))*(.70+.30*gr.b+.42*(n3.g-.5)+.3*(n2.g-.5)); rk*=1.-.45*uDetail*smoothstep(.10,.0,abs(n1.r+.4*n2.b-.72)); sand=mix(sand,rk,bank*.94);
        float wide=step(.26,mt.z)*step(mt.y,0.), ar=e*40., on=step(-.004,mt.x)*step(mt.x,3.25)*(1.-smoothstep(4.05,4.45,ar+rag)); float pl=1.-smoothstep(19.7,20.3,mr+rag); on=max(on,max(pl,1.-smoothstep(12.7,13.3,length(mo+vec2(0.,156.))+rag))); on=max(on,(1.-smoothstep(4.05,4.45,abs(mo.x)+rag))*step(mo.y,-142.)); float park=wide*step(0.,mt.x)*step(e,mt.z-.03)*step(4.,ar);
        vec3 as=vec3(.125,.118,.112)*(.80+.42*gr.b+.25*(n2.g-.5))*(1.-.4*uWet); float len=6.2832*mt.x*(150.-20.*mt.x), mk=(lineAt(ar,.07)*step(fract(len/9.),.45)+lineAt(ar-3.7,.07)*step(.03,mt.x))*step(.02,mt.x)*step(mt.x,2.96)*(1.-pl); mk=max(mk,lineAt(mr-19.,.08)*step(mr,20.));
        vec3 gv=vec3(.56,.45,.33)*(.78+.45*gr.g+.2*(n2.g-.5)); sand=mix(sand,gv*(1.-.35*uWet),max(park,(1.-bank)*step(-.004,mt.x)*step(mt.x,3.)*(1.-smoothstep(6.2,7.6,ar+rag*2.))*.55)); as=mix(as,vec3(.82,.79,.72),clamp(mk,0.,1.)*(.60+.3*gr.g)); float drift=smoothstep(.66,.90,n2.a*.7+n1.r*.4)*.34*(1.-uWet*.6); sand=mix(sand,mix(as,sand,drift),on); gRoad=max(on*(1.-drift*.6),park*.7); }
      else if(abs(vL.x-uHarb.x-135.)<71.&&pz>6.2&&pz<94.&&(pz>13.||min(abs(vL.x-uHarb.x-121.),abs(vL.x-uHarb.x-193.))<7.)){ // the yard of the industrial area: concrete slabs with oil, a driving lane and hatched places
        float ix=vL.x-uHarb.x-135., ag=.30*(n2.r-.5)+.2*(gr.r-.5), gt=min(abs(ix+14.),abs(ix-58.)), dv=min(max(abs(ix)-70.,max(13.5-pz,pz-93.)),max(gt-5.5,pz-14.)); float on=1.-smoothstep(-.12,.16,dv+ag*.5); vec2 sl2=abs(fract(vec2(ix,pz)/5.)-.5); float cr=smoothstep(.030,.0,abs(n1.g+.35*n2.g-.70));
        vec3 as=vec3(.33,.315,.29)*(.80+.26*gr.b+.24*(n2.g-.5)+.2*(n3.g-.5))*(1.-.38*smoothstep(.484,.494,max(sl2.x,sl2.y))*uDetail)*(1.-.35*cr*uDetail)*(1.-.35*uWet); as*=1.-.42*smoothstep(.50,.72,n2.r*.6+n1.g*.4);
        float lane=1.-smoothstep(3.9,4.1,min(abs(pz-52.),pz<52.?gt:99.)); as=mix(as,vec3(.115,.11,.106)*(.82+.40*gr.b)*(1.-.4*uWet),lane*.86); // where the trucks drive
        float mk=lineAt(pz-52.,.08)*step(fract(ix/5.),.5); mk=max(mk,lineAt(gt,.08)*step(fract(pz/4.),.5)*step(pz,48.)); mk=max(mk,step(19.8,ix)*step(ix,50.2)*step(18.2,pz)*step(pz,23.8)*lineAt(abs(fract((ix-20.)/6.)*6.-3.)-3.,.08)); float yl=step(.5,fract((ix+pz)*.45))*step(20.,ix)*step(ix,60.)*step(56.2,pz)*step(pz,57.6); yl=max(yl,lineAt(abs(ix+36.)-23.6,.10)*step(21.6,pz)*step(pz,45.2));
        as=mix(as,vec3(.82,.79,.72),mk*(.60+.3*gr.g)); as=mix(as,vec3(.86,.60,.10),yl*(.66+.25*gr.g)); float drift=smoothstep(.64,.88,n2.a*.7+n1.r*.4)*.34*(1.-uWet*.6); gRoad=on; sand=mix(sand,mix(as,sand,drift*(1.-mk*.4)),on); gRoad*=1.-drift*.6; }
      else if(hr<9.||(cx<6.6&&zz<340.&&d>74.)){ // the straight desert road and the side roads to it
        float rag=.45*(n2.r-.5)+.3*(gr.r-.5), link=(1.-smoothstep(3.1,3.4,cx+rag*.5))*step(zz,340.), H=1.-smoothstep(5.85,6.2,hr+rag*.6); gRoad=max(H,link);
        float walk=(1.-gRoad)*(1.-smoothstep(6.1,6.4,cx))*step(zz,302.); if(walk>.01){ vec2 tl=abs(fract(vec2(w.y,cx)*.8)-.5); vec3 pav=vec3(.50,.43,.34)*(.88+.2*gr.b)*(1.-.28*smoothstep(.46,.49,max(tl.x,tl.y))*uDetail); sand=mix(sand,pav*(1.-.35*uWet),walk); sand*=1.-.30*walk*smoothstep(3.75,3.45,cx); } // pavements of the new quarter
        vec3 as=vec3(.112,.107,.104)*(.80+.42*gr.b+.25*(n3.g-.5)); as*=1.-.18*exp(-((hr-2.9)*(hr-2.9)*.9))*H; as*=1.-.4*uWet;
        float mk=max(lineAt(hr-5.45,.08)*(1.-link),lineAt(hr,.08)*step(fract(w.x/16.),.5))*H; mk=max(mk,lineAt(cx,.07)*step(fract(w.y/8.),.46)*link*step(zz,302.)*(1.-H)); as=mix(as,vec3(.82,.79,.70),mk*(.66+.3*gr.g));
        float drift=smoothstep(.60,.84,n2.a*.7+n1.r*.4)*.42*(1.-uWet*.6); sand=mix(sand,mix(as,sand,drift*(1.-mk*.4)),gRoad); gRoad*=1.-drift*.6; gRoad=max(gRoad,walk); } }
`,
};
