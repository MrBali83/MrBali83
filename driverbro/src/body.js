import * as THREE from 'three';
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js';
import { box, curve, cyl, merge, paint } from './engine/geo.js';
import { cabin, doorTrim, bay, trunk, room } from './inside.js';
import { U } from './terrain.js';
// Turns a modelled car into separate panels that can open, dent, crack and fall off.
// Boxes are in the modeller's units: door/hood/boot [x0, x1, y0, y1], bumpers [x limit, y limit].
// back: the rear side door [x0, x1, y0, y1, x, y, y2]. Behind x its lower edge climbs over the wheel from y to y2.
export const CUT = {
  nomad: { door: [-.30, .70, .30, .88], hood: [.86, 1.70, .74, .95], boot: [-9, -1.60, .52, .93], bf: [1.70, .52], br: [-1.70, .52] },
  astra: { door: [-.12, .86, .30, .94], back: [-1.13, -.12, .30, .94, -.92, .49, .82], hood: [1.14, 1.98, .66, 1], boot: [-9, -1.84, .56, 1.0], bf: [1.68, .50], br: [-1.70, .52] },
  zafira: { door: [-.08, .94, .30, .99], back: [-1.06, -.08, .30, 1.0, -.90, .53, .74], hood: [1.30, 2.08, .70, 1.05], boot: [-9, -1.98, .56, 1.06], bf: [1.78, .52], br: [-1.84, .52] },
  bmw: { door: [-.22, .80, .30, .965], back: [-1.03, -.22, .30, .965, -.90, .50, .78], hood: [1.04, 1.93, .72, 1.02], boot: [-9, -1.70, .72, 1.1], bf: [1.86, .50], br: [-1.88, .52] },
  mazda: { door: [-.52, .80, .30, .945], hood: [1.06, 2.12, .72, 1.05], boot: [-9, -1.78, .72, 1.35], bf: [1.84, .50], br: [-1.86, .52] },
  scorpion: { bf: [1.80, 1.2], br: [-1.86, 1.0] },
  atlas: { door: [-.12, .86, .56, 1.265], back: [-1.11, -.12, .56, 1.285, -.63, .57, 1.10], hood: [1.06, 2.22, 1.0, 1.4], boot: [-9, -2.27, .80, 1.34], bf: [2.29, .84], br: [-2.3, .76] },
  hauler: { door: [2.14, 3.30, 1.05, 1.99], bf: [3.62, 1.48], br: [-3.9, 1.2] },
};
// height of the window sills: the strip of body between the top of a door and its window swings with that door
export const SILL = { nomad: .925, astra: .985, zafira: 1.035, bmw: 1.0, mazda: .98, atlas: 1.345, hauler: 2.08 };
const AMBER = ['#e79a2c', '#e08a1e'].map(c => new THREE.Color(c));

/* triangle soup helpers: a vertex is [x,y,z, nx,ny,nz, r,g,b] */
const soup = g => { const p = g.attributes.position.array, n = g.attributes.normal.array, c = g.attributes.color.array, o = []; for (let i = 0; i < p.length; i += 9) { const t = []; for (let k = 0; k < 9; k += 3) t.push([p[i + k], p[i + k + 1], p[i + k + 2], n[i + k], n[i + k + 1], n[i + k + 2], c[i + k], c[i + k + 1], c[i + k + 2]]); o.push(t); } return o; };
const geoOf = (T, max) => { const P = [], N = [], C = []; for (const t of T) for (const v of t) { P.push(v[0], v[1], v[2]); N.push(v[3], v[4], v[5]); C.push(v[6], v[7], v[8]); } let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); if (max) { g = new TessellateModifier(max, 7).modify(g); g = g.index ? g.toNonIndexed() : g; } return g; };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// keep the side of the triangle where v[ax]*sg >= lim*sg; the rest goes to `out`
function clip(T, ax, sg, lim, out) { // ax: 0 x, 1 y, 2 z, or 'cut' for an edge that is slanted when seen from the side
  const keep = []; for (const t of T) { const d = t.map(v => ax === 'cut' ? v[0] * sg[0] + v[1] * sg[1] - lim : (v[ax] - lim) * sg); if (d.every(x => x >= -1e-6)) { keep.push(t); continue; } if (d.every(x => x <= 1e-6)) { out.push(t); continue; }
    const A = [], B = []; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; (d[i] >= 0 ? A : B).push(t[i]); if (d[i] * d[j] < 0) { const m = mix(t[i], t[j], d[i] / (d[i] - d[j])); A.push(m); B.push(m); } }
    for (const [poly, l] of [[A, keep], [B, out]]) for (let i = 1; i + 1 < poly.length; i++) l.push([poly[0], poly[i], poly[i + 1]]); }
  return keep;
}
const region = (T, planes) => { const out = []; let k = T; for (const [ax, sg, lim] of planes) k = clip(k, ax, sg, lim, out); return [k, out]; };

const hashN = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const wobble = (x, y, z) => Math.sin(x * 9.1 + y * 5.3) * Math.sin(z * 8.3 - y * 7.1 + x * 2.2); // smooth, so neighbours move together

function damageMat(o, glass) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, ...o });
  m.onBeforeCompile = sh => {
    sh.uniforms.uNoise = U.uNoise; sh.uniforms.uIn = U.uIn; sh.uniforms.uRain = U.uRain; sh.uniforms.uTime = U.uTime; for (const k of ['uSkyT', 'uSkyH', 'uSun', 'uSunC']) sh.uniforms[k] = U[k];
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aD; varying float vD; varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvD=aD; vO=position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uNoise; uniform vec3 uSkyT,uSkyH,uSun,uSunC; uniform float uIn,uRain,uTime; varying float vD; varying vec3 vO; float gScr;
      vec2 cell(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5); }`)
      .replace('#include <color_fragment>', glass ? `#include <color_fragment>
      gScr=0.; if(vD>.02){ // cracks: borders between random cells, finer near the impact
        vec2 q=vec2(vO.x*.8+vO.y*1.1,vO.z+vO.x*.35)*mix(7.,15.,vD); vec2 b=floor(q),f=fract(q); float d1=9.,d2=9.;
        for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){ vec2 g=vec2(float(i),float(j)); vec2 r=g+cell(b+g)-f; float d=dot(r,r); if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d; }
        gScr=(1.-smoothstep(.0,.09,sqrt(d2)-sqrt(d1)))*smoothstep(.02,.35,vD); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.86,.88),max(gScr,.18*vD)); }
        diffuseColor.a=mix(1.,.07+.8*gScr,uIn);
        if(uIn>.5&&uRain>.02){ // drops on the glass, some running down
          vec2 q=vec2(vO.z,vO.y-vO.x*.6)*26.; float col=floor(q.x), sp=fract(sin(col*91.7)*437.5); q.y+=uTime*(.4+sp*2.4)*step(.55,sp); vec2 b=floor(q), f=fract(q); vec2 h=cell(b); float on=step(1.-uRain*.6,fract(h.x*7.3+h.y*3.1+floor(uTime*.35+h.x*5.)*.37)); float dr=1.-smoothstep(.10,.26,length((f-.25-.5*h)*vec2(1.,.75)));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.50,.72),dr*on); diffuseColor.a=max(diffuseColor.a,dr*on*.5); }` : `#include <color_fragment>
      if(!gl_FrontFacing) diffuseColor.rgb=mix(vec3(.060,.060,.064),diffuseColor.rgb,.04); // the inner side of roof, doors and lids is lined, not painted
      gScr=0.; if(vD>.01){ // scratches along the panel, then primer and bare metal
        float n=texture2D(uNoise,vec2(vO.x*.35+vO.z*.21,(vO.y+vO.z*.4)*3.1)).g, m=texture2D(uNoise,vec2(vO.x+vO.z*.7,vO.y*1.3+vO.z)*.9).a;
        float s=smoothstep(.66-.22*vD,.72-.20*vD,n); float bare=smoothstep(.80-.30*vD,.86-.28*vD,m); gScr=max(s*.6,bare);
        vec3 dull=diffuseColor.rgb*.62+vec3(.035,.032,.03); diffuseColor.rgb=mix(diffuseColor.rgb,dull,min(1.,vD*1.2)); // paint loses its shine
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.22,.215),s*.6*min(1.,vD*2.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.115,.105),bare*.85*min(1.,vD*1.6)); diffuseColor.rgb*=1.-.28*vD; }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      float trim=${glass ? '0.' : 'step(vColor.r+.0001,vColor.b)*(1.-smoothstep(.030,.045,vColor.b))'}; // near-black with a hint of blue is plastic or rubber: no lacquer
      roughnessFactor=mix(roughnessFactor,.74,clamp(gScr*.7+vD*.75+trim*.75,0.,1.));`)
      .replace('#include <opaque_fragment>', `{ // clear lacquer over the paint, and glass: a sharp mirror of the sky, the horizon and the sun as they are now
        vec3 V=normalize(vViewPosition), r=inverseTransformDirection(reflect(-V,normal),viewMatrix); float nv=clamp(dot(normal,V),0.,1.), f=1.-nv; f=${glass ? '.075+.925' : '.045+.80'}*f*f*f*f; float ridge=.05+.07*texture2D(uNoise,vec2(atan(r.z,r.x)*.16,.31)).r, up=r.y-ridge;
        vec3 land=uSkyH*vec3(.52,.40,.27)*(1.+.5*clamp(r.y*3.,-1.,0.)), sky=mix(uSkyH*1.12,uSkyT,smoothstep(0.,.75,up)), m=mix(land,sky,smoothstep(-.012,.012,up)); float shine=${glass ? '1.-.8*gScr' : '(1.-clamp(gScr+vD*1.1,0.,1.))*(1.-.86*trim)'}, lit=clamp(dot(reflectedLight.directSpecular+reflectedLight.directDiffuse,vec3(1.))*4.,0.,1.);
        float s=max(dot(r,uSun),0.), s2=s*s; s2*=s2; s2*=s2; s2*=s2; s2*=s2; s2*=s2; s2*=s2; vec3 glint=uSunC*(s2*s2*s2*s2*26.+s2*.5)*lit;
        ${glass ? '' : 'vec3 fl=texture2D(uNoise,(vO.xz+vO.yy*vec2(.7,.3))*2.3).rgb; glint+=uSunC*outgoingLight*smoothstep(.62,.80,fl.b)*s2*3.*lit; '}outgoingLight=outgoingLight*(1.-f*shine)+(m*f*${glass ? '1.25' : '1.7'}+glint*(.06+f))*shine; }
      #include <opaque_fragment>`);
  }; return m;
}

// Lamp lenses. The piece's vertex colour holds its own u, v and width/height, so reflectors sit right in every lamp.
// wide: one rectangular reflector with fluted glass instead of round ones
function lensMat(color, kind, wide) {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }); m.onBeforeCompile = sh => {
    for (const k of ['uSkyT', 'uSkyH']) sh.uniforms[k] = U[k];
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 color; varying vec3 vL,vNn,vPp;').replace('#include <project_vertex>', '#include <project_vertex>\nvL=color; vNn=normalMatrix*normal; vPp=mvPosition.xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSkyT,uSkyH; varying vec3 vL,vNn,vPp;').replace('#include <opaque_fragment>', `{ vec3 N=normalize(vNn+vec3(0.,0.,1e-5)), V=normalize(-vPp); if(dot(N,V)<0.) N=-N; float f=1.-max(dot(N,V),0.); f=.05+.75*f*f*f*f; vec3 r=inverseTransformDirection(reflect(-V,N),viewMatrix), sky=mix(uSkyH*.6,uSkyT,smoothstep(-.1,.6,r.y));
      vec2 q=vL.xy; float n=clamp(floor(vL.z*.75+.5),1.,3.); vec2 c=vec2(fract(q.x*n)-.5,q.y-.5)*vec2(vL.z/n,1.); float d=length(c)*2., edge=min(min(q.x,1.-q.x)*vL.z,min(q.y,1.-q.y));
      ${kind === 'head' ? wide ? `float on=smoothstep(.72,1.3,diffuse.r); vec2 w=(q-.5)*2.; w*=w; w*=w; float e=sqrt(sqrt(w.x+w.y)), bowl=1.-smoothstep(.80,.92,e), flute=.5+.5*sin(q.x*vL.z*34.), lamp=1.-smoothstep(.10,.20,length(c)*1.6);
      vec3 off=mix(vec3(.12,.125,.13),(sky*.55+.30)*(.62+.26*flute)*(.70+.45*abs(q.y-.5)*2.),bowl); off=mix(off,vec3(.80,.82,.80),lamp*.55); off=mix(off,vec3(.50,.52,.54),(1.-smoothstep(.0,.05,abs(e-.86)))*.6);
      outgoingLight=off*(1.-on*.6)+diffuse*on*(.45+.95*(1.-smoothstep(.0,1.,e))*(.85+.15*flute));` : `float on=smoothstep(.72,1.3,diffuse.r), bowl=1.-smoothstep(.80,.90,d), rays=.5+.5*sin(c.x*70.), depth=smoothstep(.0,.85,d);
      vec3 off=mix(vec3(.10,.11,.12)+.10*q.y,mix(vec3(.10,.115,.13),sky*.62+.13,depth*(.80+.20*rays)),bowl); off+=vec3(.42)*(1.-smoothstep(.07,.13,d)); off=mix(off,vec3(.34,.36,.38),(1.-smoothstep(.0,.06,abs(d-.86)))*.8);
      outgoingLight=off*(1.-on*.6)+diffuse*on*(.34+1.0*(1.-smoothstep(.0,.95,d)));`
      : `float rib=.82+.18*sin(q.y*(kind_ribs)), lit=smoothstep(${kind === 'tail' ? '.5,1.1' : '.6,1.4'},diffuse.r); outgoingLight=diffuse*rib*(.72+.28*q.y)*(.65+(.35+.55*lit)*(1.-smoothstep(.1,1.,d))); outgoingLight+=diffuse*.55*(1.-smoothstep(.16,.24,d));`.replace('kind_ribs', '42.')}
      outgoingLight*=mix(.35,1.,smoothstep(.0,.05,edge)); outgoingLight+=sky*f; }
      #include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => 'lens' + kind + (wide ? 'w' : ''); return m;
}
// one material for the whole wheel: dark vertices are rubber, bright ones are metal
const metalWheel = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nfloat mt=smoothstep(.05,.22,dot(vColor.rgb,vec3(.333))); roughnessFactor=mix(.86,.30,mt);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(0.,.55,mt);'); };
// write u (inner to outer), v and the aspect of a lamp piece into its colours
function lensUV(g) {
  g.computeBoundingBox(); const b = g.boundingBox, p = g.attributes.position, c = g.attributes.color, h = Math.max(b.max.y - b.min.y, .01), dz = b.max.z - b.min.z, dx = b.max.x - b.min.x, useX = dz < dx * .3, w = Math.max(useX ? dx : dz, .01), s = b.min.z + b.max.z < 0 ? -1 : 1;
  for (let i = 0; i < p.count; i++) { let u = useX ? (p.getX(i) - b.min.x) / w : (p.getZ(i) - b.min.z) / w; if (!useX && s < 0) u = 1 - u; c.setXYZ(i, u, (p.getY(i) - b.min.y) / h, w / h); } return g;
}
export function assemble(id, m, env, wheelGeo, decalMat) {
  const k = m.scale || 1, cut = CUT[id] || {}, root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const paintMat = damageMat({ envMap: env, roughness: .27, metalness: .18, envMapIntensity: .95 }), glassMat = damageMat({ envMap: env, roughness: .06, metalness: .55, envMapIntensity: 1.5 }, true), innerMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, envMap: env, envMapIntensity: .55, side: THREE.DoubleSide }), mats = [paintMat, glassMat, innerMat];
  const lampOn = lensMat(0xfff2d0, 'head', m.wide), tailMat = lensMat(0x7a0d08, 'tail'), dead = new THREE.MeshStandardMaterial({ color: '#22262a', roughness: .35, metalness: .3 }), blinkL = lensMat(0x8a5312, 'tail'), blinkR = lensMat(0x8a5312, 'tail'), backMat = new THREE.MeshBasicMaterial({ color: '#8d8f90' });
  const all = new THREE.Box3(); m.b.forEach(g => { g.computeBoundingBox(); }); const sh = m.b.reduce((a, g) => { const s = g.boundingBox, v = (s.max.x - s.min.x) * (s.max.z - s.min.z) * (s.max.y - s.min.y); return v > a[0] && !g.userData.glass ? [v, s] : a; }, [0, null])[1]; const HW = Math.max(sh.max.z, 0.6);
  // mirrors stand clear of the doors
  const S = {}; const put = (n, T) => { if (T.length) (S[n] || (S[n] = [])).push(...T); }; const amber = [], rest = [], glass = [];
  for (const g of m.b) {
    const b = g.boundingBox, sx = b.max.x - b.min.x, sy = b.max.y - b.min.y, cz = (b.max.z + b.min.z) / 2, c = g.attributes.color, col = new THREE.Color(c.getX(0), c.getY(0), c.getZ(0)); const T = soup(g);
    if (g.userData.part) put(g.userData.part, T); else if (g.userData.glass) glass.push(...T); else if (AMBER.some(a => Math.abs(a.r - col.r) + Math.abs(a.g - col.g) + Math.abs(a.b - col.b) < .02)) amber.push(...soup(lensUV(g)));
    else if (id !== 'scorpion' && Math.min(Math.abs(b.min.z), Math.abs(b.max.z)) > HW * .93 && sx < .3 && sy > .055 && sy < .6 && (b.min.x + b.max.x) / 2 > 0 && b.min.y > sh.max.y - .15) put(cz < 0 ? 'mirrorL' : 'mirrorR', T); else rest.push(...T);
  }
  const HATCH = ['nomad', 'astra', 'zafira', 'atlas'].includes(id) || !!cut.hatch; let B = rest, r; const IN = {}, inn = [];
  if (cut.door) { const [a, b, c, d] = cut.door; for (const s of [-1, 1]) { [r, B] = region(B, [[0, 1, a], [0, -1, b], [1, 1, c], [1, -1, d], [2, s, s * HW * .72]]); put(s < 0 ? 'doorL' : 'doorR', r); } }
  if (cut.back) { const [a, b, c, d, x, y, y2] = cut.back, n = [y2 - y, x - a], side = s => [2, s, s * HW * .72]; for (const s of [-1, 1]) for (const P of [[[0, 1, x], [0, -1, b], [1, 1, c], [1, -1, d], side(s)], [[0, 1, a], [0, -1, x], [1, -1, d], ['cut', n, x * n[0] + y * n[1]], side(s)]]) { [r, B] = region(B, P); put(s < 0 ? 'doorBL' : 'doorBR', r); } }
  if (cut.seat) for (const q of [cut.door, cut.back && [cut.back[0], cut.back[1], cut.back[2], cut.back[3]]]) if (q) { [r, B] = region(B, [[0, 1, q[0] + .01], [0, -1, q[1] + .02], [1, 1, q[2] + .06], [1, -1, q[3]], [2, 1, -HW * .80], [2, -1, HW * .80]]); B.push(...r.filter(t => Math.abs(t[0][4] + t[1][4] + t[2][4]) / 3 > .75)); } // nothing of the wheel arches reaches into the cabin
  for (const [q, n] of [[cut.door, 'door'], [cut.back, 'doorB']]) if (q) for (const s of [-1, 1]) { [r, B] = region(B, [[0, 1, q[0]], [0, -1, q[1]], [1, 1, q[3]], [1, -1, SILL[id]], [2, s, s * HW * .82]]); put(n + (s < 0 ? 'L' : 'R'), r); }
  if (cut.back) for (const s of [-1, 1]) inn.push(box(.085, SILL[id] - cut.back[2], .06, '#1b1c1f', cut.back[1], (SILL[id] + cut.back[2]) / 2, s * HW * .86)); // the post between the doors
  if (id === 'hauler') { [r, B] = region(B, [[0, 1, -1.91], [0, -1, -.99], [1, 1, 1.34], [1, -1, 3.06], [2, 1, 1.2]]); IN.room = room(); } // the wall behind the cabin door is left out
  if (cut.hood) { const [a, b, c, d] = cut.hood; [r, B] = region(B, [[0, 1, a], [0, -1, b], [1, 1, c], [1, -1, d], [2, 1, -HW * .86], [2, -1, HW * .86]]); const ny = t => (t[0][4] + t[1][4] + t[2][4]) / 3, my = t => (t[0][1] + t[1][1] + t[2][1]) / 3, hx = t => (t[0][0] + t[1][0] + t[2][0]) / 3, hz = t => Math.abs(t[0][2] + t[1][2] + t[2][2]) / 3, up = r.filter(t => cut.deck && hz(t) < HW * .88 && my(t) < curve(cut.deck, hx(t)) - (cut.mid ? .03 : .06) ? 0 : ny(t) > .3 || !cut.deck && ny(t) < -.3 && my(t) > c + .08); B.push(...r.filter(t => !up.includes(t))); put('hood', up);
    if (id === 'nomad') { let q; [q, B] = region(B, [[0, 1, a], [0, -1, b], [1, 1, c - .3], [1, -1, c + .02], [2, 1, -HW * .86], [2, -1, HW * .86]]); B.push(...q.filter(t => Math.abs(ny(t)) < .97)); } } // its body block has a flat lid at engine height
  if (cut.boot) { const [, b, c, d] = cut.boot; [r, B] = region(B, [[0, -1, b], [1, 1, c], [1, -1, d], [2, 1, -HW * .84], [2, -1, HW * .84]]); put('boot', r); }
  if (cut.bf) { [r, B] = region(B, [[0, 1, cut.bf[0]], [1, -1, cut.bf[1]]]); put('bumperF', r); }
  if (cut.br) { [r, B] = region(B, [[0, -1, cut.br[0]], [1, -1, cut.br[1]]]); put('bumperR', r); }
  // what shows once a panel is open or gone: engine bay, seats, boot well, crash beams
  if (cut.mid) { const q = cut.boot, r = [Math.max(q[1] - .95, cut.tail + .22), q[1] - .02, q[2] + .05]; IN.well = bay(id, { ...cut, hood: r }, HW, m.tune); IN.bay = trunk(id, { ...cut, lid: cut.hood[2] + .02, boot: [0, cut.hood[0] + .16, cut.hood[2] - .16] }, HW); } /* engine behind the seats, luggage in front */ else { if (cut.hood) IN.bay = bay(id, cut, HW, m.tune); if (cut.boot) IN.well = trunk(id, cut, HW); }
  if (cut.door) { const q = cabin(id, cut, HW); IN.cabin = q.rest; IN.dash = q.dash; for (const s of [-1, 1]) for (const g of doorTrim(id, cut, id === 'hauler' ? 1.06 : HW, s)) put(s < 0 ? 'doorL' : 'doorR', soup(g)); }
  if (cut.back) for (const s of [-1, 1]) for (const g of doorTrim(id, { door: [cut.back[4], ...cut.back.slice(1, 4)] }, HW, s)) put(s < 0 ? 'doorBL' : 'doorBR', soup(g));
  if (HATCH) inn.push(box(cut.door[0] - 1.14 - cut.boot[1] - .10, .025, HW * 1.42, '#1f2023', (cut.door[0] - 1.14 + cut.boot[1] + .10) / 2, cut.boot[3] - .04, 0)); // parcel shelf over the luggage
  if (cut.bf && cut.hood) inn.push(box(.08, .12, HW * 1.1, '#6e7277', cut.bf[0] + .03, cut.bf[1] - .1, 0), box(.05, .2, HW * 1.0, '#2b2d31', cut.bf[0] - .02, cut.bf[1] - .12, 0)); if (cut.br && cut.boot) inn.push(box(.08, .12, HW * 1.4, '#6e7277', cut.br[0] - .06, cut.br[1] - .1, 0));
  if (cut.door) { // the body's closed top under the windows is taken away while the player sits inside
    const [a, b, c, d] = cut.door, w = HW * .82; let t; [r, B] = region(B, [[0, 1, HATCH ? cut.boot[1] : a - 1.1], [0, -1, b + .22], [1, 1, c + .1], [1, -1, d + .10], [2, 1, -w], [2, -1, w]]); t = r.filter(q => Math.abs(q[0][4] + q[1][4] + q[2][4]) / 3 > .45); B.push(...r.filter(q => !t.includes(q))); put('lid', t); }
  for (const g of inn) B.push(...soup(g)); put('shell', B);
  // glass panes; the hidden top and bottom of the cabin block are dropped
  const G = {}, pg = (n, t) => (G[n] || (G[n] = [])).push(t); { let g2 = glass; if (cut.door) { const [a, b, , d] = cut.door; for (const s of [-1, 1]) { [r, g2] = region(g2, [[0, 1, a], [0, -1, b], [2, s, s * HW * .3]]); for (const t of r) { const nz = (t[0][5] + t[1][5] + t[2][5]) / 3; (Math.abs(nz) > .6 ? pg(s < 0 ? 'winDL' : 'winDR', t) : g2.push(t)); } } }
    if (cut.back) for (const s of [-1, 1]) { [r, g2] = region(g2, [[0, 1, cut.back[0]], [0, -1, cut.back[1]], [2, s, s * HW * .3]]); for (const t of r) (Math.abs(t[0][5] + t[1][5] + t[2][5]) / 3 > .6 ? pg(s < 0 ? 'winBL' : 'winBR', t) : g2.push(t)); }
    for (const t of g2) { const n = [3, 4, 5].map(i => (t[0][i] + t[1][i] + t[2][i]) / 3); if (Math.abs(n[1]) > .93) continue; pg(n[0] > .35 ? 'winF' : n[0] < -.35 ? 'winB' : n[2] < 0 ? 'winL' : 'winR', t); } }
  const parts = {}, max = id === 'hauler' ? .34 : .17, hinge = { hood: cut.hood && [cut.hood[0], cut.hood[3] - .06, 0], boot: cut.boot && [cut.boot[1], cut.boot[3] - .04, 0], doorL: cut.door && [cut.door[1], cut.door[2], -HW], doorR: cut.door && [cut.door[1], cut.door[2], HW], doorBL: cut.back && [cut.back[1], cut.back[2], -HW], doorBR: cut.back ? [cut.back[1], cut.back[2], HW] : id === 'hauler' && [-1.91, 1.34, 1.262], stairs: id === 'hauler' && [-1.45, 1.226, 1.24] };
  const add = (name, T, mat, group, kind, tess = max) => { const g = geoOf(T, tess), pv = (group && group.userData.pivot) || [0, 0, 0]; g.scale(k, k, k); g.translate(-pv[0], -pv[1], -pv[2]); const n = g.attributes.position.count; g.setAttribute('aD', new THREE.BufferAttribute(new Float32Array(n), 1)); const o = new THREE.Mesh(g, mat); o.castShadow = kind === 'paint'; o.receiveShadow = kind === 'paint' || kind === 'glass'; o.frustumCulled = false; (group || body).add(o); const c = new THREE.Vector3(); g.computeBoundingBox(); g.boundingBox.getCenter(c).add(new THREE.Vector3(...pv)); return parts[name] = { name, mesh: o, group, kind, pv, mat, base: g.attributes.position.array.slice(), baseN: g.attributes.normal.array.slice(), c }; };
  if (HATCH && G.winB && hinge.boot) { let t = null; for (const q of G.winB) for (const v of q) if (!t || v[1] > t[1]) t = v; hinge.boot = [t[0], t[1], 0]; } // the whole tailgate, glass included, swings from the roof
  const groups = {}; for (const n in S) { let gp = null; if (hinge[n]) { gp = groups[n] = new THREE.Group(); gp.userData.pivot = hinge[n].map(v => v * k); gp.position.fromArray(gp.userData.pivot); body.add(gp); } add(n, S[n], paintMat, gp, 'paint'); }
  for (const n in G) add(n, G[n], glassMat, n === 'winDL' ? groups.doorL : n === 'winDR' ? groups.doorR : n === 'winBL' ? groups.doorBL : n === 'winBR' ? groups.doorBR : n === 'winB' && HATCH ? groups.boot : null, 'glass'); for (const n in IN) { const T = []; for (const g of IN[n]) T.push(...soup(g)); add(n, T, innerMat, null, 'inner', 0).mesh.receiveShadow = true; } for (const s of ['L', 'R']) if (parts['mirror' + s] && groups['door' + s]) { const p = parts['mirror' + s], pv = groups['door' + s].userData.pivot; p.mesh.geometry.translate(-pv[0], -pv[1], -pv[2]); p.base = p.mesh.geometry.attributes.position.array.slice(); p.pv = pv; groups['door' + s].add(p.mesh); }
  const [QB, QA] = cut.boot ? region(soup(merge(m.tail.map(lensUV))), [[0, -1, cut.boot[1]], [1, 1, cut.boot[2]], [2, 1, -HW * .84], [2, -1, HW * .84]]) : [[], soup(merge(m.tail.map(lensUV)))]; const side = (T, s) => T.filter(t => Math.sign(t[0][2] + t[1][2] + t[2][2]) === s); const L = soup(merge(m.lamp.map(lensUV))), Q = QA, RV = m.back ? soup(merge(m.back)) : null;
  for (const [s, c] of [[-1, 'L'], [1, 'R']]) { const l = side(L, s), t = side(Q, s), a0 = side(amber, s), [ab, a] = cut.boot ? region(a0, [[0, -1, cut.boot[1]], [1, 1, cut.boot[2]], [2, 1, -HW * .84], [2, -1, HW * .84]]) : [[], a0]; if (ab.length) add('blinkB' + c, ab, c === 'L' ? blinkL : blinkR, groups.boot, 'lamp', 0); if (l.length) add('lamp' + c, l, lampOn, null, 'lamp', 0); if (t.length) add('tail' + c, t, tailMat, null, 'lamp', 0); { const q = side(QB, s); if (q.length) add('tailB' + c, q, tailMat, groups.boot, 'lamp', 0); if (RV) { const [r1, r2] = cut.boot ? region(side(RV, s), [[0, -1, cut.boot[1]], [1, 1, cut.boot[2]], [2, 1, -HW * .84], [2, -1, HW * .84]]) : [[], side(RV, s)]; for (const [r, gp] of [[r1, groups.boot], [r2, null]]) if (r.length) { const pv = gp ? gp.userData.pivot : [0, 0, 0], g = geoOf(r); g.scale(k, k, k); g.translate(-pv[0], -pv[1], -pv[2]); g.deleteAttribute('color'); (gp || body).add(new THREE.Mesh(g, backMat)); } } } if (a.length) add('blink' + c, a, c === 'L' ? blinkL : blinkR, null, 'lamp', 0); if (t.length && !RV) { const e = [9, -9, 9, -9]; for (const q of t) for (const v of q) { e[0] = Math.min(e[0], v[0]); e[1] = Math.max(e[1], v[1]); e[2] = Math.min(e[2], Math.abs(v[2])); } const o = new THREE.Mesh(new THREE.BoxGeometry(.03, .05, .11), backMat); o.position.set((e[0] - .004) * k, (e[1] - .05) * k, s * (e[2] + .07) * k); o.scale.setScalar(k); parts['tail' + c].mesh.add(o); } } // a small white reverse light in each tail light
  if (decalMat) { const [w, h, x, y, z] = m.decal; mats.push(decalMat); for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w * k, h * k), decalMat); p.position.set((s < 0 ? x : -2.9) * k, y * k, s * z * k); if (s > 0) p.scale.setScalar(.8); if (s < 0) p.rotation.y = Math.PI; body.add(p); } }
  const wheels = []; m.wheels.forEach(([x, y, z, rr, w], i) => { const g = wheelGeo(rr, w); g.scale(k, k, k); const wm = new THREE.MeshStandardMaterial({ vertexColors: true, envMap: env, roughness: .72, envMapIntensity: .6 }); mats.push(wm); wm.onBeforeCompile = metalWheel; for (const s of [-1, 1]) { const steer = new THREE.Group(), spin = new THREE.Mesh(g, wm); spin.castShadow = spin.receiveShadow = true; steer.position.set(x * k, y * k, s * z * k); steer.add(spin); root.add(steer); wheels.push({ steer, spin, r: rr * k, front: i === 0, y0: y * k, z0: s * z * k, side: s }); } });
  for (const p of Object.values(parts)) if (p.kind === 'paint') all.expandByObject(p.mesh); const last = m.wheels[m.wheels.length - 1];
  const M = { k, hatch: HATCH, roofless: !!m.open, sw: {}, halfW: HW, door: cut.door, glassMat, root, body, parts, groups, wheels, lampMat: lampOn, tailMat, blinkL, blinkR, backMat, dead, mats, rear: last.map(v => v * k), open: { hood: 0, boot: 0, doorL: 0, doorR: 0, doorBL: 0, doorBR: 0 }, cab: id === 'hauler', geo: { wheels: m.wheels.map(w => w.slice(0, 4).map(v => v * k)), x0: Math.max(all.min.x, sh.min.x * k - .3), x1: id === 'hauler' ? all.max.x - .06 : Math.min(all.max.x, sh.max.x * k + .25), hw: Math.min(HW * k, Math.max(...m.wheels.map(w => w[2])) * k + .2) } };
  M.dent = h => dent(M, h); M.rebuild = hits => rebuild(M, hits); for (const q of mats) q.userData.env = q.envMapIntensity; return M;
}

/* ---- denting ---- */
// h = { p:[x,y,z] point, d:[x,y,z] direction into the car, s: depth in metres }
function dent(M, h) { for (const n in M.parts) { const q = M.parts[n]; if (push(q, h, M.geo)) normals(q); } }
function push(q, h, geo) {
  const g = q.mesh.geometry, P = g.attributes.position.array, A = g.attributes.aD.array, B = q.base, [ox, oy, oz] = q.pv, [hx, hy, hz] = h.p, [dx, dy, dz] = h.d, big = geo.x1 > 3.5 ? 1.5 : 1, R = (.42 + h.s * 1.7) * big, R2 = R * R, cap = .62 * big; let hit = false;
  for (let i = 0; i < P.length; i += 3) {
    const x = B[i] + ox - hx, y = (B[i + 1] + oy - hy) * .8, z = B[i + 2] + oz - hz, d2 = x * x + y * y + z * z; if (d2 > R2) continue; hit = true; const f = (1 - d2 / R2) ** 2, n = wobble(B[i] + ox, B[i + 1] + oy, B[i + 2] + oz), s = h.s * f * (1 + .55 * n), c = h.s * f * .38;
    let ex = P[i] - B[i] + dx * s + c * wobble(z * 2 + 3, x, y), ey = P[i + 1] - B[i + 1] + dy * s + c * .7 * n * (Math.abs(dy) > .6 ? .4 : 1), ez = P[i + 2] - B[i + 2] + dz * s + c * wobble(y * 2, z + 5, x); if (h.s > .1) { const u = x * dx + y * dy + z * dz, a = Math.sin(u * 21 + n * 2.2) * h.s * f * .16; ey += a * (1 - Math.abs(dy)); if (Math.abs(dx) > Math.abs(dz)) ez += a * .7 * Math.sign(B[i + 2] + oz); else ex += a * .7; } const l = Math.hypot(ex, ey, ez); if (l > cap) { ex *= cap / l; ey *= cap / l; ez *= cap / l; }
    P[i] = B[i] + ex; P[i + 1] = B[i + 1] + ey; P[i + 2] = B[i + 2] + ez; A[i / 3] = Math.min(1, A[i / 3] + f * (.18 + h.s * 3.2));
  }
  if (hit) { g.attributes.position.needsUpdate = g.attributes.aD.needsUpdate = true; } return hit;
}
function normals(q) { // turn each vertex normal by as much as its triangle turned, which leaves sharp creases in the metal
  const P = q.mesh.geometry.attributes.position.array, N = q.mesh.geometry.attributes.normal.array, B = q.base, BN = q.baseN; const fn = (A, i, o) => { const ax = A[i + 3] - A[i], ay = A[i + 4] - A[i + 1], az = A[i + 5] - A[i + 2], bx = A[i + 6] - A[i], by = A[i + 7] - A[i + 1], bz = A[i + 8] - A[i + 2]; let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.hypot(x, y, z) || 1; o[0] = x / l; o[1] = y / l; o[2] = z / l; }, a = [0, 0, 0], b = [0, 0, 0];
  for (let i = 0; i < P.length; i += 9) { let moved = false; for (let k = 0; k < 9; k++) if (P[i + k] !== B[i + k]) { moved = true; break; } if (!moved) { for (let k = 0; k < 9; k++) N[i + k] = BN[i + k]; continue; } fn(P, i, a); fn(B, i, b); for (let k = 0; k < 9; k += 3) { const x = BN[i + k] + a[0] - b[0], y = BN[i + k + 1] + a[1] - b[1], z = BN[i + k + 2] + a[2] - b[2], l = Math.hypot(x, y, z) || 1; N[i + k] = x / l; N[i + k + 1] = y / l; N[i + k + 2] = z / l; } }
  q.mesh.geometry.attributes.normal.needsUpdate = true;
}
function rebuild(M, hits) { for (const n in M.parts) { const q = M.parts[n], g = q.mesh.geometry; g.attributes.position.array.set(q.base); g.attributes.normal.array.set(q.baseN); g.attributes.aD.array.fill(0); g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = g.attributes.aD.needsUpdate = true; let any = false; for (const h of hits) any = push(q, h, M.geo) || any; if (any) normals(q); } }
