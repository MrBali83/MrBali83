import * as THREE from 'three';
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js';
import { box, curve, cyl, merge, paint } from './engine/geo.js';
import { panelMat as damageMat, dent, rebuild } from './engine/dents.js';
import { grained } from './engine/detail.js';
import { cabin, doorTrim, bay, trunk, room } from './inside.js';
import { U } from './terrain.js';
import { turnOf } from './engine/vehicle.js';
// Turns a modelled car into separate panels that can open, dent, crack and fall off.
// Boxes are in the modeller's units: door/hood/boot [x0, x1, y0, y1], bumpers [x limit, y limit].
// back: the rear side door [x0, x1, y0, y1, x, y, y2]. Behind x its lower edge climbs over the wheel from y to y2.
export const CUT = {
  nomad: { door: [-.30, .70, .30, .88], hood: [.86, 1.70, .74, .95], boot: [-9, -1.60, .52, .93], bf: [1.70, .52], br: [-1.70, .52] },
  astra: { door: [-.12, .86, .30, .94], back: [-1.13, -.12, .30, .94, -.92, .49, .82], hood: [1.14, 1.98, .66, 1], boot: [-9, -1.84, .56, 1.0], bf: [1.68, .50], br: [-1.70, .52] },
  zafira: { door: [-.08, .94, .30, .99], back: [-1.06, -.08, .30, 1.0, -.90, .53, .74], hood: [1.30, 2.08, .70, 1.05], boot: [-9, -1.98, .56, 1.06], bf: [1.78, .52], br: [-1.84, .52] },
  leon: { door: [-.50, .86, .30, .965], hood: [1.12, 2.05, .66, 1.02], top: .14, boot: [-9, -1.92, .612, 1.05], bf: [1.70, .52], br: [-1.78, .54], hatch: 1 },
  bmw: { door: [-.22, .80, .30, .965], back: [-1.03, -.22, .30, .965, -.90, .50, .78], hood: [1.04, 1.93, .72, 1.02], boot: [-9, -1.70, .72, 1.1], bf: [1.86, .50], br: [-1.88, .52] },
  mazda: { door: [-.52, .80, .30, .945], hood: [1.06, 2.12, .72, 1.05], boot: [-9, -1.78, .72, 1.35], bf: [1.84, .50], br: [-1.86, .52] },
  scorpion: { bf: [1.80, 1.2], br: [-1.86, 1.0] },
  atlas: { door: [-.12, .86, .56, 1.265], back: [-1.11, -.12, .56, 1.285, -.63, .57, 1.10], hood: [1.06, 2.22, 1.0, 1.4], boot: [-9, -2.24, .834, 1.34], bf: [2.26, .845], br: [-2.24, .822], lid0: -2.02 },
  sprinter: { door: [.76, 1.90, .56, 1.355], hood: [2.24, 2.74, 1.17, 1.42], bf: [2.70, .80], br: [-2.98, .72], rear: -1.30 },
  hauler: { door: [2.14, 3.30, 1.05, 1.99], bf: [3.62, 1.48], br: [-3.9, 1.2] },
  hxcrane: { door: [2.86, 4.02, 1.50, 2.12], bf: [4.12, 1.365], br: [-4.68, 1.26] }, hxcargo: { door: [2.86, 4.02, 1.50, 2.12], bf: [4.12, 1.365], br: [-4.68, 1.26] },
};
// height of the window sills: the strip of body between the top of a door and its window swings with that door
export const SILL = { nomad: .925, astra: .985, zafira: 1.035, leon: .992, bmw: 1.0, mazda: .98, sprinter: 1.47, atlas: 1.345, hauler: 2.08, hxcrane: 2.17, hxcargo: 2.17 };
const AMBER = ['#e79a2c', '#e08a1e'].map(c => new THREE.Color(c));

/* triangle soup helpers: a vertex is [x,y,z, nx,ny,nz, r,g,b] */
const soup = g => { const p = g.attributes.position.array, n = g.attributes.normal.array, c = g.attributes.color.array, o = []; for (let i = 0; i < p.length; i += 9) { const t = []; for (let k = 0; k < 9; k += 3) t.push([p[i + k], p[i + k + 1], p[i + k + 2], n[i + k], n[i + k + 1], n[i + k + 2], c[i + k], c[i + k + 1], c[i + k + 2]]); o.push(t); } return o; };
export const PLAIN = { on: false }; // on: for a copy that is only looked at, without dents. Its surface is not split into the small pieces that dents need, which takes a third of the time
const geoOf = (T, max) => { const P = [], N = [], C = []; for (const t of T) for (const v of t) { P.push(v[0], v[1], v[2]); N.push(v[3], v[4], v[5]); C.push(v[6], v[7], v[8]); } let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); if (max && !PLAIN.on) { g = new TessellateModifier(max, 7).modify(g); g = g.index ? g.toNonIndexed() : g; } return g; };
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


// Lamp lenses. The piece's vertex colour holds its own u, v and width/height, so reflectors sit right in every lamp.
const ROUND = `float on=smoothstep(.72,1.3,diffuse.r), bowl=1.-smoothstep(.80,.90,d), rays=.5+.5*sin(c.x*70.), depth=smoothstep(.0,.85,d);
      vec3 off=mix(vec3(.10,.11,.12)+.10*q.y,mix(vec3(.10,.115,.13),sky*.62+.13,depth*(.80+.20*rays)),bowl); off+=vec3(.42)*(1.-smoothstep(.07,.13,d)); off=mix(off,vec3(.34,.36,.38),(1.-smoothstep(.0,.06,abs(d-.86)))*.8);
      outgoingLight=off*(1.-on*.6)+diffuse*on*(.34+1.0*(1.-smoothstep(.0,.95,d)));`; // one or more round reflectors
// wide: one rectangular reflector with fluted glass instead of round ones; 'clear': a clear lens over a projector and a high beam
function lensMat(color, kind, wide) {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }); m.onBeforeCompile = sh => {
    for (const k of ['uSkyT', 'uSkyH']) sh.uniforms[k] = U[k];
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 color; varying vec3 vL,vNn,vPp;').replace('#include <project_vertex>', '#include <project_vertex>\nvL=color; vNn=normalMatrix*normal; vPp=mvPosition.xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSkyT,uSkyH; varying vec3 vL,vNn,vPp;').replace('#include <opaque_fragment>', `{ vec3 N=normalize(vNn+vec3(0.,0.,1e-5)), V=normalize(-vPp); if(dot(N,V)<0.) N=-N; float f=1.-max(dot(N,V),0.); f=.05+.75*f*f*f*f; vec3 r=inverseTransformDirection(reflect(-V,N),viewMatrix), sky=mix(uSkyH*.6,uSkyT,smoothstep(-.1,.6,r.y));
      vec2 q=vL.xy; float n=clamp(floor(vL.z*.75+.5),1.,3.); vec2 c=vec2(fract(q.x*n)-.5,q.y-.5)*vec2(vL.z/n,1.); float d=length(c)*2., edge=min(min(q.x,1.-q.x)*vL.z,min(q.y,1.-q.y));
      ${kind === 'head' ? wide === 'clear' ? `if(vL.z<1.3||vL.z>4.){ ${ROUND} } else { float on=smoothstep(.72,1.3,diffuse.r), a=vL.z; vec2 p1=(q-vec2(.60,.54))*vec2(a,1.), p2=(q-vec2(.27,.44))*vec2(a,1.); float r1=length(p1), r2=length(p2), step1=.5+.5*sin(q.x*a*26.);
      vec3 off=sky*.26+vec3(.20,.21,.215)*(.6+.4*step1)*(.5+.7*q.y); off=mix(off,vec3(.075,.08,.085),1.-smoothstep(.36,.40,r1)); off=mix(off,vec3(.40,.42,.43),1.-smoothstep(.0,.035,abs(r1-.33))); off=mix(off,mix(vec3(.04,.05,.065),sky*.55,smoothstep(-.12,.24,p1.y)),1.-smoothstep(.22,.25,r1)); off+=vec3(.55)*(1.-smoothstep(.03,.08,length(p1-vec2(-.07,.09))));
      off=mix(off,sky*.28+vec3(.28)*smoothstep(.0,.26,r2),1.-smoothstep(.25,.29,r2)); off=mix(off,vec3(.38),1.-smoothstep(.0,.03,abs(r2-.27))); off=mix(off,vec3(.75),1.-smoothstep(.05,.08,r2));
      outgoingLight=off*(1.-on*.55)+diffuse*on*(.30+1.05*(1.-smoothstep(.0,.42,r1))+.75*(1.-smoothstep(.0,.36,r2))); }` : wide ? `float on=smoothstep(.72,1.3,diffuse.r); vec2 w=(q-.5)*2.; w*=w; w*=w; float e=sqrt(sqrt(w.x+w.y)), bowl=1.-smoothstep(.80,.92,e), flute=.5+.5*sin(q.x*vL.z*34.), lamp=1.-smoothstep(.10,.20,length(c)*1.6);
      vec3 off=mix(vec3(.12,.125,.13),(sky*.55+.30)*(.62+.26*flute)*(.70+.45*abs(q.y-.5)*2.),bowl); off=mix(off,vec3(.80,.82,.80),lamp*.55); off=mix(off,vec3(.50,.52,.54),(1.-smoothstep(.0,.05,abs(e-.86)))*.6);
      outgoingLight=off*(1.-on*.6)+diffuse*on*(.45+.95*(1.-smoothstep(.0,1.,e))*(.85+.15*flute));` : ROUND
      : `float rib=.82+.18*sin(q.y*(kind_ribs)), lit=smoothstep(${kind === 'tail' ? '.5,1.1' : '.6,1.4'},diffuse.r); outgoingLight=diffuse*rib*(.72+.28*q.y)*(.65+(.35+.55*lit)*(1.-smoothstep(.1,1.,d))); outgoingLight+=diffuse*.55*(1.-smoothstep(.16,.24,d));`.replace('kind_ribs', '42.')}
      outgoingLight*=mix(.35,1.,smoothstep(.0,.05,edge)); outgoingLight+=sky*f; }
      #include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => 'lens' + kind + (wide === 'clear' ? 'c' : wide ? 'w' : ''); return m;
}
// one material for the whole wheel: dark vertices are rubber, bright ones are metal
const metalWheel = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nfloat mt=smoothstep(.05,.22,dot(vColor.rgb,vec3(.333))); roughnessFactor=mix(.86,.30,mt);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(0.,.55,mt);'); };
// write u (inner to outer), v and the aspect of a lamp piece into its colours
export function lensUV(g) {
  g.computeBoundingBox(); const b = g.boundingBox, p = g.attributes.position, c = g.attributes.color, h = Math.max(b.max.y - b.min.y, .01), dz = b.max.z - b.min.z, dx = b.max.x - b.min.x, useX = dz < dx * .3, w = Math.max(useX ? dx : dz, .01), s = b.min.z + b.max.z < 0 ? -1 : 1;
  for (let i = 0; i < p.count; i++) { let u = useX ? (p.getX(i) - b.min.x) / w : (p.getZ(i) - b.min.z) / w; if (!useX && s < 0) u = 1 - u; c.setXYZ(i, u, (p.getY(i) - b.min.y) / h, w / h); } return g;
}
// a painted brake caliper: it sits over the disc, turns with the steering and stands still while the wheel spins
const caliper = (r, w, c, way, s) => merge([-.36, -.12, .12, .36].map(a => { const q = (way > 0 ? Math.PI : 0) + a, R = r * .51; return box(r * .15, r * .145, .036, c, Math.cos(q) * R, Math.sin(q) * R, s * (w * .5 - r * .075 + .012), 0, 0, q); }));
export function assemble(id, m, env, wheelGeo, decalMat) {
  const k = m.scale || 1, cut = CUT[id] || {}, root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const paintMat = damageMat(m.matte ? { envMap: env, roughness: .74, metalness: .04, envMapIntensity: .55 } : { envMap: env, roughness: .27, metalness: .18, envMapIntensity: .95 }), glassMat = damageMat({ envMap: env, roughness: .06, metalness: .55, envMapIntensity: 1.5 }, true), innerMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, envMap: env, envMapIntensity: .55, side: THREE.DoubleSide }), roomMat = m.room ? innerMat.clone() : null, mats = [paintMat, glassMat, innerMat]; grained(innerMat); if (roomMat) { grained(roomMat); roomMat.emissive.set('#5a4326'); mats.push(roomMat); }
  const lampOn = lensMat(0xfff2d0, 'head', m.lens || m.wide), tailMat = lensMat(0x7a0d08, 'tail'), dead = new THREE.MeshStandardMaterial({ color: '#59636a', roughness: .28, metalness: .55, flatShading: true }) /* a smashed lens: dull splinters */, blinkL = lensMat(0x8a5312, 'tail'), blinkR = lensMat(0x8a5312, 'tail'), backMat = new THREE.MeshBasicMaterial({ color: '#8d8f90' });
  const all = new THREE.Box3(); m.b.forEach(g => { g.computeBoundingBox(); }); const sh = m.b.reduce((a, g) => { const s = g.boundingBox, v = (s.max.x - s.min.x) * (s.max.z - s.min.z) * (s.max.y - s.min.y); return v > a[0] && !g.userData.glass ? [v, s] : a; }, [0, null])[1]; const HW = m.hw || Math.max(sh.max.z, 0.6), truck = id === 'hauler' || !!m.truck, live = id === 'hauler' ? [0, 0] : m.live; /* live: where the living box is, against that of the Mercedes */
  // mirrors stand clear of the doors
  const S = {}; const put = (n, T) => { if (T.length) (S[n] || (S[n] = [])).push(...T); }; const amber = [], rest = [], glass = [];
  for (const g of m.b) {
    const b = g.boundingBox, sx = b.max.x - b.min.x, sy = b.max.y - b.min.y, cz = (b.max.z + b.min.z) / 2, c = g.attributes.color, col = new THREE.Color(c.getX(0), c.getY(0), c.getZ(0)); const T = soup(g);
    if (g.userData.part) put(g.userData.part, T); else if (g.userData.glass) glass.push(...T); else if (AMBER.some(a => Math.abs(a.r - col.r) + Math.abs(a.g - col.g) + Math.abs(a.b - col.b) < .02)) amber.push(...soup(lensUV(g)));
    else if (id !== 'scorpion' && !m.truck && Math.min(Math.abs(b.min.z), Math.abs(b.max.z)) > HW * .93 && sx < .3 && sy > .055 && sy < .6 && (b.min.x + b.max.x) / 2 > 0 && b.min.y > sh.max.y - .15) put(cz < 0 ? 'mirrorL' : 'mirrorR', T); else rest.push(...T);
  }
  const HATCH = ['nomad', 'astra', 'zafira', 'atlas'].includes(id) || !!cut.hatch; let B = rest, r; const IN = {}, inn = [];
  if (cut.door) { const [a, b, c, d] = cut.door; for (const s of [-1, 1]) { [r, B] = region(B, [[0, 1, a], [0, -1, b], [1, 1, c], [1, -1, d], [2, s, s * HW * .72]]); put(s < 0 ? 'doorL' : 'doorR', r); } }
  if (cut.back) { const [a, b, c, d, x, y, y2] = cut.back, n = [y2 - y, x - a], side = s => [2, s, s * HW * .72]; for (const s of [-1, 1]) for (const P of [[[0, 1, x], [0, -1, b], [1, 1, c], [1, -1, d], side(s)], [[0, 1, a], [0, -1, x], [1, -1, d], ['cut', n, x * n[0] + y * n[1]], side(s)]]) { [r, B] = region(B, P); put(s < 0 ? 'doorBL' : 'doorBR', r); } }
  if (cut.seat) for (const q of [cut.door, cut.back && [cut.back[0], cut.back[1], cut.back[2], cut.back[3]]]) if (q) { [r, B] = region(B, [[0, 1, q[0] + .01], [0, -1, q[1] + .02], [1, 1, q[2] + .06], [1, -1, q[3]], [2, 1, -HW * .80], [2, -1, HW * .80]]); B.push(...r.filter(t => Math.abs(t[0][4] + t[1][4] + t[2][4]) / 3 > .75)); } // nothing of the wheel arches reaches into the cabin
  for (const [q, n] of [[cut.door, 'door'], [cut.back, 'doorB']]) if (q) for (const s of [-1, 1]) { [r, B] = region(B, [[0, 1, q[0]], [0, -1, q[1]], [1, 1, q[3]], [1, -1, SILL[id]], [2, s, s * HW * .82]]); put(n + (s < 0 ? 'L' : 'R'), r); }
  if (cut.back) for (const s of [-1, 1]) inn.push(box(.085, SILL[id] - cut.back[2], .06, '#1b1c1f', cut.back[1], (SILL[id] + cut.back[2]) / 2, s * HW * .86)); // the post between the doors
  if (live) { const [u, v] = live; [r, B] = region(B, [[0, 1, -1.91 + u], [0, -1, -.99 + u], [1, 1, 1.34 + v], [1, -1, 3.06 + v], [2, 1, 1.2]]); IN.room = m.room || room().map(g => g.translate(u, v, 0)); } // the wall behind the cabin door is left out
  if (cut.hood) { const [a, b, c, d] = cut.hood; [r, B] = region(B, [[0, 1, a], [0, -1, b], [1, 1, c], [1, -1, d], [2, 1, -HW * .86], [2, -1, HW * .86]]); const ny = t => (t[0][4] + t[1][4] + t[2][4]) / 3, my = t => (t[0][1] + t[1][1] + t[2][1]) / 3, hx = t => (t[0][0] + t[1][0] + t[2][0]) / 3, hz = t => Math.abs(t[0][2] + t[1][2] + t[2][2]) / 3, up = r.filter(t => cut.deck && hz(t) < HW * .88 && my(t) < curve(cut.deck, hx(t)) - (cut.mid ? .03 : .06) ? 0 : ny(t) > .3 || !cut.deck && ny(t) < -.3 && my(t) > c + .08); B.push(...r.filter(t => !up.includes(t))); put('hood', up);
    if (id === 'nomad') { let q; [q, B] = region(B, [[0, 1, a], [0, -1, b], [1, 1, c - .3], [1, -1, c + .02], [2, 1, -HW * .86], [2, -1, HW * .86]]); B.push(...q.filter(t => Math.abs(ny(t)) < .97)); } } // its body block has a flat lid at engine height
  if (cut.boot) { const [, b, c, d] = cut.boot; [r, B] = region(B, [[0, -1, b], [1, 1, c], [1, -1, d], [2, 1, -HW * .84], [2, -1, HW * .84]]); put('boot', r); }
  if (cut.bf) { [r, B] = region(B, [[0, 1, cut.bf[0]], [1, -1, cut.bf[1]]]); put('bumperF', r); }
  if (cut.br) { [r, B] = region(B, [[0, -1, cut.br[0]], [1, -1, cut.br[1]]]); put('bumperR', r); }
  // what shows once a panel is open or gone: engine bay, seats, boot well, crash beams
  if (cut.mid) { const q = cut.boot, r = [Math.max(q[1] - .95, cut.tail + .22), q[1] - .02, q[2] + .05]; IN.well = bay(id, { ...cut, hood: r }, HW, m.tune); IN.bay = trunk(id, { ...cut, lid: cut.hood[2] + .02, boot: [0, cut.hood[0] + .16, cut.hood[2] - .16] }, HW); } /* engine behind the seats, luggage in front */ else { if (cut.hood) IN.bay = bay(id, cut, HW, m.tune); if (cut.boot) IN.well = trunk(id, cut, HW); }
  if (cut.door) { const q = cabin(id, cut, HW); IN.cabin = q.rest.concat(m.more || []); IN.dash = q.dash; for (const s of [-1, 1]) for (const g of doorTrim(id, cut, id === 'hauler' ? 1.06 : HW, s)) put(s < 0 ? 'doorL' : 'doorR', soup(g)); }
  if (cut.back) for (const s of [-1, 1]) for (const g of doorTrim(id, { door: [cut.back[4], ...cut.back.slice(1, 4)] }, HW, s)) put(s < 0 ? 'doorBL' : 'doorBR', soup(g));
  if (HATCH) inn.push(box(cut.door[0] - 1.14 - cut.boot[1] - .10, .025, HW * 1.42, '#1f2023', (cut.door[0] - 1.14 + cut.boot[1] + .10) / 2, cut.boot[3] - .04, 0)); // parcel shelf over the luggage
  if (cut.bf && cut.hood) inn.push(box(.08, .12, HW * 1.1, '#6e7277', cut.bf[0] + .03, cut.bf[1] - .1, 0), box(.05, .2, HW * 1.0, '#2b2d31', cut.bf[0] - .02, cut.bf[1] - .12, 0)); if (cut.br && cut.boot) inn.push(box(.08, .12, HW * 1.4, '#6e7277', cut.br[0] - .06, cut.br[1] - .1, 0));
  if (cut.door) { // the body's closed top under the windows is taken away while the player sits inside
    const [a, b, c, d] = cut.door, w = HW * .82; let t; [r, B] = region(B, [[0, 1, HATCH ? cut.lid0 ?? cut.boot[1] : cut.rear ?? a - 1.1], [0, -1, b + .22], [1, 1, c + .1], [1, -1, d + (cut.top || .10)], [2, 1, -w], [2, -1, w]]); t = r.filter(q => Math.abs(q[0][4] + q[1][4] + q[2][4]) / 3 > .45 && (q[0][3] + q[1][3] + q[2][3] < .75 || (q[0][0] + q[1][0] + q[2][0]) / 3 < b - .2)); /* the foot of the windscreen pillars leans and stays */ B.push(...r.filter(q => !t.includes(q))); put('lid', t); }
  for (const g of inn) B.push(...soup(g)); put('shell', B);
  // glass panes; the hidden top and bottom of the cabin block are dropped
  const G = {}, pg = (n, t) => (G[n] || (G[n] = [])).push(t); { let g2 = glass; if (cut.door) { const [a, b, , d] = cut.door; for (const s of [-1, 1]) { [r, g2] = region(g2, [[0, 1, a], [0, -1, b], [2, s, s * HW * .3]]); for (const t of r) { const nz = (t[0][5] + t[1][5] + t[2][5]) / 3; (Math.abs(nz) > .6 ? pg(s < 0 ? 'winDL' : 'winDR', t) : g2.push(t)); } } }
    if (cut.back) for (const s of [-1, 1]) { [r, g2] = region(g2, [[0, 1, cut.back[0]], [0, -1, cut.back[1]], [2, s, s * HW * .3]]); for (const t of r) (Math.abs(t[0][5] + t[1][5] + t[2][5]) / 3 > .6 ? pg(s < 0 ? 'winBL' : 'winBR', t) : g2.push(t)); }
    for (const t of g2) { const n = [3, 4, 5].map(i => (t[0][i] + t[1][i] + t[2][i]) / 3); if (Math.abs(n[1]) > .93) continue; pg(n[0] > .35 ? 'winF' : n[0] < -.35 ? 'winB' : n[2] < 0 ? 'winL' : 'winR', t); } }
  const parts = {}, max = m.truck ? .46 : truck ? .34 : .17, hinge = { hood: cut.hood && [cut.hood[0], cut.hood[3] - .06, 0], boot: cut.boot && [cut.boot[1], cut.boot[3] - .04, 0], doorL: cut.door && [cut.door[1], cut.door[2], -HW], doorR: cut.door && [cut.door[1], cut.door[2], HW], doorBL: cut.back ? [cut.back[1], cut.back[2], -HW] : m.aft, stairsB: m.aftSteps, doorBR: cut.back ? [cut.back[1], cut.back[2], HW] : live && [-1.91 + live[0], 1.34 + live[1], 1.262], stairs: live && [-1.45 + live[0], 1.226 + live[1], 1.24] };
  const add = (name, T, mat, group, kind, tess = max) => { const g = geoOf(T, tess), pv = (group && group.userData.pivot) || [0, 0, 0]; g.scale(k, k, k); g.translate(-pv[0], -pv[1], -pv[2]); const n = g.attributes.position.count; g.setAttribute('aD', new THREE.BufferAttribute(new Float32Array(n), 1)); const o = new THREE.Mesh(g, mat); o.castShadow = kind === 'paint'; o.receiveShadow = kind === 'paint' || kind === 'glass'; o.frustumCulled = false; (group || body).add(o); const c = new THREE.Vector3(); g.computeBoundingBox(); g.boundingBox.getCenter(c).add(new THREE.Vector3(...pv)); return parts[name] = { name, mesh: o, group, kind, pv, mat, base: g.attributes.position.array.slice(), baseN: g.attributes.normal.array.slice(), c }; };
  if (HATCH && G.winB && hinge.boot) { let t = null; for (const q of G.winB) for (const v of q) if (!t || v[1] > t[1]) t = v; hinge.boot = [t[0], t[1], 0]; } // the whole tailgate, glass included, swings from the roof
  const groups = {}; for (const n in S) { let gp = null; if (hinge[n]) { gp = groups[n] = new THREE.Group(); gp.userData.pivot = hinge[n].map(v => v * k); gp.position.fromArray(gp.userData.pivot); body.add(gp); } add(n, S[n], paintMat, gp, 'paint'); }
  for (const n in G) add(n, G[n], glassMat, n === 'winDL' ? groups.doorL : n === 'winDR' ? groups.doorR : n === 'winBL' ? groups.doorBL : n === 'winBR' ? groups.doorBR : n === 'winB' && HATCH ? groups.boot : null, 'glass'); for (const n in IN) { const T = []; for (const g of IN[n]) T.push(...soup(g)); add(n, T, n === 'room' && m.room ? roomMat : innerMat, null, 'inner', 0).mesh.receiveShadow = true; } for (const s of ['L', 'R']) if (parts['mirror' + s] && groups['door' + s]) { const p = parts['mirror' + s], pv = groups['door' + s].userData.pivot; p.mesh.geometry.translate(-pv[0], -pv[1], -pv[2]); p.base = p.mesh.geometry.attributes.position.array.slice(); p.pv = pv; groups['door' + s].add(p.mesh); }
  const [QB, QA] = cut.boot ? region(soup(merge(m.tail.map(lensUV))), [[0, -1, cut.boot[1]], [1, 1, cut.boot[2]], [2, 1, -HW * .84], [2, -1, HW * .84]]) : [[], soup(merge(m.tail.map(lensUV)))]; const side = (T, s) => T.filter(t => Math.sign(t[0][2] + t[1][2] + t[2][2]) === s); const L = soup(merge(m.lamp.map(lensUV))), Q = QA, RV = m.back ? soup(merge(m.back)) : null;
  for (const [s, c] of [[-1, 'L'], [1, 'R']]) { const l = side(L, s), t = side(Q, s), a0 = side(amber, s), [ab, a] = cut.boot ? region(a0, [[0, -1, cut.boot[1]], [1, 1, cut.boot[2]], [2, 1, -HW * .84], [2, -1, HW * .84]]) : [[], a0]; if (ab.length) add('blinkB' + c, ab, c === 'L' ? blinkL : blinkR, groups.boot, 'lamp', 0); if (l.length) add('lamp' + c, l, lampOn, null, 'lamp', 0); if (t.length) add('tail' + c, t, tailMat, null, 'lamp', 0); { const q = side(QB, s); if (q.length) add('tailB' + c, q, tailMat, groups.boot, 'lamp', 0); if (RV) { const [r1, r2] = cut.boot ? region(side(RV, s), [[0, -1, cut.boot[1]], [1, 1, cut.boot[2]], [2, 1, -HW * .84], [2, -1, HW * .84]]) : [[], side(RV, s)]; for (const [r, gp] of [[r1, groups.boot], [r2, null]]) if (r.length) { const pv = gp ? gp.userData.pivot : [0, 0, 0], g = geoOf(r); g.scale(k, k, k); g.translate(-pv[0], -pv[1], -pv[2]); g.deleteAttribute('color'); (gp || body).add(new THREE.Mesh(g, backMat)); } } } if (a.length) add('blink' + c, a, c === 'L' ? blinkL : blinkR, null, 'lamp', 0); if (t.length && !RV) { const e = [9, -9, 9, -9]; for (const q of t) for (const v of q) { e[0] = Math.min(e[0], v[0]); e[1] = Math.max(e[1], v[1]); e[2] = Math.min(e[2], Math.abs(v[2])); } const o = new THREE.Mesh(new THREE.BoxGeometry(.03, .05, .11), backMat); o.position.set((e[0] - .004) * k, (e[1] - .05) * k, s * (e[2] + .07) * k); o.scale.setScalar(k); parts['tail' + c].mesh.add(o); } } // a small white reverse light in each tail light
  let auxMat = null; if (m.aux) { auxMat = lensMat(0x8d9296, 'head'); add('aux', soup(merge(m.aux.map(lensUV))), auxMat, null, 'lamp', 0); }
  if (decalMat) { const [w, h, x, y, z] = m.decal; mats.push(decalMat); for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w * k, h * k), decalMat); p.position.set((s < 0 ? x : -2.9) * k, y * k, s * z * k); if (s > 0) p.scale.setScalar(.8); if (s < 0) p.rotation.y = Math.PI; body.add(p); } }
  const wheels = []; m.wheels.forEach(([x, y, z, rr, w], i) => { const g = wheelGeo(rr, w); g.scale(k, k, k); const wm = new THREE.MeshStandardMaterial({ vertexColors: true, envMap: env, roughness: .72, envMapIntensity: .6 }); mats.push(wm); wm.onBeforeCompile = metalWheel; grained(wm, true); for (const s of [-1, 1]) { const steer = new THREE.Group(), spin = new THREE.Mesh(g, wm); spin.castShadow = spin.receiveShadow = true; steer.position.set(x * k, y * k, s * z * k); steer.add(spin); if (m.brake) { const c = new THREE.Mesh(caliper(rr, w, m.brake, x > 0 ? 1 : -1, s).scale(k, k, k), wm); c.receiveShadow = true; steer.add(c); } root.add(steer); wheels.push({ steer, spin, r: rr * k, front: i === 0, turn: turnOf(i, m.wheels.length), y0: y * k, z0: s * z * k, side: s }); } });
  for (const p of Object.values(parts)) if (p.kind === 'paint') all.expandByObject(p.mesh); const last = m.wheels[m.wheels.length - 1];
  const M = { k, hatch: HATCH, roofless: !!m.open, sw: {}, halfW: HW, door: cut.door, glassMat, roomMat, root, body, parts, groups, wheels, lampMat: lampOn, tailMat, auxMat, blinkL, blinkR, backMat, dead, mats, rear: last.map(v => v * k), open: { hood: 0, boot: 0, doorL: 0, doorR: 0, doorBL: 0, doorBR: 0 }, cab: truck, aft: !!m.aft, geo: { wheels: m.wheels.map(w => w.slice(0, 4).map(v => v * k)), x0: m.truck ? all.min.x : Math.max(all.min.x, sh.min.x * k - .3), x1: truck ? all.max.x - .06 : Math.min(all.max.x, sh.max.x * k + .25), hw: Math.min(HW * k, Math.max(...m.wheels.map(w => w[2])) * k + .2) } };
  if (cut.door) { let top = 0; for (const n in G) for (const t of G[n]) for (const v of t) top = Math.max(top, v[1]); M.geo.room = { x0: (truck ? cut.door[0] - .1 : cut.door[0] - 1.0) * k, x1: (cut.door[1] + (truck ? .1 : .16)) * k, z: HW * .74 * k, y: (top - .10) * k }; } // the space of the people inside: no dent reaches into it
  M.dent = h => dent(M, h); M.rebuild = hits => rebuild(M, hits); for (const q of mats) q.userData.env = q.envMapIntensity; return M;
}

