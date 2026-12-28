// Everybody on two legs: the survivor and the dead. One shape per kind, drawn many times. The shader bends knees, hips, elbows and necks,
// so a crowd costs one draw call and no work for the processor beyond a few numbers per body.
import * as THREE from 'three';
import { geo, U } from 'engine';
import { GLSL } from './step.js';
export const [FIX, SHIRT, PANTS, SKIN, HAIR, EYE] = [0, 1, 2, 3, 4, 5]; // what colours a piece: its own colour, or one that each body brings
const BODY = 0, LEGL = 1, LEGR = 2, ARML = 3, ARMR = 4, HEAD = 5, SIDE = [0, -1, 1, -1, 1, 0];
const V = (x, y, z) => new THREE.Vector3(x, y, z); let rough = false; // true while the plain shapes for far away are being made: the same body from a third of the triangles
const plainly = make => { rough = true; try { return make(); } finally { rough = false; } };
let armAt = .215; // how far from the middle the arms of this body hang
const tag = (g, part, mat) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), z = SIDE[part] * (part === ARML || part === ARMR ? armAt * 1.05 : .105); for (let i = 0; i < n; i++) { a[i * 3] = part; a[i * 3 + 1] = mat; a[i * 3 + 2] = z; } g.setAttribute('aJ', new THREE.BufferAttribute(a, 3)); return g; }; // which part, what colours it, where its axis is
const ball = (r, c, x, y, z, sx = 1, sy = 1, sz = 1, d = 8) => { const g = rough ? new THREE.SphereGeometry(r, d > 8 ? 6 : 4, d > 8 ? 4 : 3) : new THREE.SphereGeometry(r, d, Math.max(5, d - 2)); g.scale(sx, sy, sz); return geo.paint(g.translate(x, y, z), c); };
const limb = (a, b, r1, r2, c) => { const A = V(...a), B = V(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r2, r1, d.length(), rough ? 4 : 7, rough ? 1 : 2, rough); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); const m = A.add(B).multiplyScalar(.5); return geo.paint(g.translate(m.x, m.y, m.z), c); };
// a body from rings [y, half depth, half width, x shift]
const trunk = (rings, c, n = 10) => { if (rough) n = n > 10 ? 10 : 7; const P = [], I = []; for (const [y, dx, dz, ox = 0] of rings) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; P.push(Math.cos(a) * dx + ox, y, Math.sin(a) * dz); } for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + (i + 1) % n; I.push(a, a + n, b, b, a + n, b + n); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); g.computeVertexNormals(); return geo.paint(g, c); };
const W = '#ffffff';
const legs = (l, shoe, bare) => { for (const p of [LEGL, LEGR]) { const z = SIDE[p] * .105; l.push(tag(limb([0, .96, z], [.01, .5, z], .105, .078, W), p, PANTS), tag(ball(.078, W, .01, .5, z), p, PANTS), tag(limb([.01, .5, z], [-.01, .12, z], .076, .056, W), p, bare && p === LEGL ? SKIN : PANTS), tag(ball(.075, shoe, .045, .055, z, 1.75, .8, .95), p, FIX)); } };

export function deadGeometry(kind) { // 0 thin, 1 broad
  const l = [], k = kind ? 1.28 : 1, sw = armAt = .215 * k; legs(l, '#1c1916', !kind);
  l.push(tag(trunk([[.86, .13, .17], [.98, .135 * k, .175 * k], [1.12, .115 * k, .155 * k], [1.32, .14 * k, .20 * k], [1.44, .125 * k, .205 * k], [1.51, .07, .10]], W), BODY, SHIRT));
  if (!rough) l.push(tag(ball(.052, '#3a0a08', .105 * k, 1.16, .07, .45, 1.7, .8), BODY, FIX), tag(ball(.036, '#430c0a', .118 * k, 1.37, -.09, .45, .7, 1.9), BODY, FIX)); // wounds
  if (kind) l.push(tag(ball(.17, W, -.05, 1.42, 0, 1.1, .8, 1.35), BODY, SHIRT)); // a hunched back
  for (const p of [ARML, ARMR]) { const z = SIDE[p] * sw; l.push(tag(ball(.075 * k, W, 0, 1.43, z), p, SHIRT), tag(limb([0, 1.43, z], [0, 1.15, z * 1.08], .066 * k, .052 * k, W), p, p === ARML ? SHIRT : SKIN), tag(ball(.052 * k, W, 0, 1.15, z * 1.08), p, SKIN), tag(limb([0, 1.15, z * 1.08], [0, .9, z * 1.08], .048 * k, .036 * k, W), p, SKIN), tag(ball(.052 * k, W, .01, .84, z * 1.08, .8, 1.35, .6), p, SKIN), tag(limb([.02, .82, z * 1.0], [.05, .73, z * .98], .016, .010, W), p, SKIN), tag(limb([.02, .82, z * 1.14], [.05, .73, z * 1.18], .016, .010, W), p, SKIN)); }
  l.push(tag(limb([0, 1.48, 0], [.03, 1.6, 0], .052, .047, W), HEAD, SKIN), tag(ball(.108, W, .035, 1.69, 0, 1.02, 1.18, .9, 10), HEAD, SKIN), tag(ball(.07, W, .08, 1.615, 0, 1, .75, .95), HEAD, SKIN), tag(ball(.033, '#1d0706', .143, 1.615, 0, .5, .9, 1.2), HEAD, FIX), tag(ball(.112, W, -.018, 1.722, 0, .95, 1.0, .93, 9), HEAD, HAIR));
  for (const z of [-.04, .04]) l.push(tag(ball(.032, '#ffb02e', .128, 1.712, z, .8, 1, 1, 6), HEAD, EYE));
  return geo.merge(l);
}
export function giantGeometry(v = 0) { // v 1: the XXL giant, with bone plates on its back and horns. v 2: the growing one, with a mouth across the belly and lumps all over
  /* v 0 */ // the fattest of them: a ball on two pillars, a bare belly under a torn vest, a small head sunk between the shoulders
  const l = [], D = '#4a0d0a'; for (const p of [LEGL, LEGR]) { const z = SIDE[p] * .25; l.push(tag(limb([0, .98, z], [.02, .5, z * 1.05], .245, .185, W), p, PANTS), tag(ball(.185, W, .02, .5, z * 1.05), p, PANTS), tag(limb([.02, .5, z * 1.05], [0, .13, z * 1.05], .18, .135, W), p, SKIN), tag(ball(.15, W, .06, .07, z * 1.05, 1.5, .55, 1), p, SKIN)); }
  l.push(tag(trunk([[.60, .16, .22, .02], [.70, .42, .44, .05], [.86, .60, .58, .11], [1.02, .66, .61, .13], [1.16, .60, .59, .09], [1.27, .50, .53, .03]], W, 18), BODY, SKIN), tag(trunk([[1.10, .635, .62, .085], [1.24, .555, .57, .035], [1.38, .43, .50, -.02], [1.50, .30, .40, -.05], [1.60, .13, .19, -.02]], W, 18), BODY, SHIRT), tag(trunk([[.68, .44, .46, .045], [.80, .57, .57, .085], [.84, .575, .575, .09]], W, 18), BODY, PANTS));
  for (const [x, y, z, r] of [[.72, 1.0, .20, .075], [.755, .93, -.12, .055], [.55, 1.02, .44, .065], [-.50, 1.0, .20, .08], [-.44, 1.08, -.30, .07]]) l.push(tag(ball(r, D, x, y, z, .6, 1, 1), BODY, FIX), tag(ball(r * .6, '#ff8a2a', x + Math.sign(x) * r * .32, y, z, .7, 1, 1, 6), BODY, EYE)); // boils that glow, so that it can be told from far away
  l.push(tag(ball(.09, D, .775, 1.045, .01, .3, .5, 2.3), BODY, FIX)); // a gash across the belly
  for (const p of [ARML, ARMR]) { const z = SIDE[p] * .50, o = z * 1.22; l.push(tag(ball(.19, W, -.02, 1.43, z), p, SKIN), tag(limb([0, 1.43, z], [0, 1.15, o], .175, .135, W), p, SKIN), tag(ball(.135, W, 0, 1.15, o), p, SKIN), tag(limb([0, 1.15, o], [0, .84, o], .135, .10, W), p, SKIN), tag(ball(.115, W, .01, .76, o, .9, 1.25, .8), p, SKIN)); for (const q of [-.05, 0, .05]) l.push(tag(limb([.03, .70, o + q], [.09, .56, o + q * 1.3], .026, .016, W), p, SKIN)); }
  l.push(tag(ball(.20, W, .02, 1.58, 0, 1.0, .62, 1.15, 12), HEAD, SKIN), tag(ball(.145, W, .08, 1.70, 0, 1, 1, .95, 12), HEAD, SKIN), tag(ball(.125, W, .13, 1.62, 0, 1, .7, 1.15, 10), HEAD, SKIN), tag(ball(.06, '#1d0706', .235, 1.645, 0, .5, .8, 1.35), HEAD, FIX), tag(ball(.135, W, .035, 1.745, 0, .95, .9, .95, 10), HEAD, HAIR));
  for (const z of [-.055, .055]) l.push(tag(ball(v === 1 ? .05 : .036, '#ff4a1e', .205, 1.735, z, .8, 1, 1, 6), HEAD, EYE));
  if (v === 1) { const B = '#b9ad8c'; for (let i = 0; i < 7; i++) { const y = .78 + i * .13, x = -.50 + i * i * .009, h = .16 + .16 * Math.sin((i + 1) / 8 * 3.1); l.push(tag(limb([x, y, 0], [x - h * 1.3, y + h, 0], .075, .008, B), BODY, FIX)); if (i > 1) for (const s of [-1, 1]) l.push(tag(limb([x + .05, y, s * .24], [x - h * .7, y + h * .8, s * .34], .055, .006, B), BODY, FIX)); }
    for (const p of [ARML, ARMR]) { const z = SIDE[p] * .50; for (const [a, h] of [[-.06, .30], [.06, .22]]) l.push(tag(limb([a, 1.54, z * 1.05], [a * 2, 1.54 + h, z * 1.38], .055, .006, B), p, FIX)); l.push(tag(geo.cyl(.155, .165, .10, '#3c4043', 0, .93, z * 1.22, 0, 0, 0, 12), p, FIX)); }
    for (const s of [-1, 1]) l.push(tag(limb([.05, 1.80, s * .10], [.16, 1.99, s * .23], .045, .005, B), HEAD, FIX)); }
  if (v === 2) { l.push(tag(ball(.30, '#2a0508', .62, 1.02, 0, .55, .62, 1.25, 12), BODY, FIX)); for (let i = 0; i < 9; i++) { const z = (i - 4) * .078, c = Math.cos(z * 2.6); for (const s of [-1, 1]) l.push(tag(limb([.745 * (.94 + .06 * c), 1.02 + s * .185 * c, z], [.80 * (.94 + .06 * c), 1.02 + s * .06 * c, z], .026, .004, '#d9cfa8'), BODY, FIX)); }
    for (const [x, y, z, r] of [[-.42, 1.36, .22, .17], [-.50, 1.14, -.16, .20], [-.30, 1.50, -.24, .15], [.18, 1.42, .46, .14], [.05, .92, -.60, .16], [-.20, .86, .52, .15]]) l.push(tag(ball(r, W, x, y, z, 1, 1, 1, 9), BODY, SKIN), tag(ball(r * .42, '#9fe04a', x + Math.sign(x) * r * .75, y + r * .25, z * 1.12, 1, 1, 1, 6), BODY, EYE)); }
  return geo.merge(l);
}
export function survivorGeometry(J = '#2f74a6', guest = false, tube = false) { // from the hips up: whoever sits in the car or leans out of its window. The weapon is a separate shape
  const C = guest ? SHIRT : FIX, H = guest ? '#4a3325' : '#29402f', l = [], D = '#2b2a28', K = '#c99772';
  l.push(tag(trunk([[.86, .13, .175], [.99, .14, .18], [1.13, .125, .17], [1.33, .15, .215], [1.45, .13, .21], [1.52, .075, .10]], J), BODY, C), tag(geo.cyl(.146, .146, .05, D, 0, .985, 0, 0, 0, 0, 10), BODY, FIX));
  const arm = (z, e, h) => { const s = [0, 1.43, z]; l.push(tag(ball(.082, J, ...s), BODY, C), tag(limb(s, e, .07, .056, J), BODY, C), tag(ball(.056, J, ...e), BODY, C), tag(limb(e, h, .054, .042, J), BODY, C), tag(ball(.05, D, ...h), BODY, FIX)); };
  if (tube) { arm(.215, [.13, 1.20, .33], [.21, 1.43, .22]); arm(-.215, [.27, 1.24, -.10], [.45, 1.44, .20]); } /* a launcher lies on the right shoulder, a hand on each grip */ else { arm(.215, [.10, 1.17, .27], [.36, 1.25, .10]); arm(-.215, [.27, 1.18, -.22], [.60, 1.27, .055]); }
  if (!guest) l.push(tag(geo.box(.12, .018, .17, H, .16, 1.735, 0, 0, 0, -.12), HEAD, FIX));
  l.push(tag(limb([0, 1.49, 0], [.02, 1.6, 0], .052, .05, K), HEAD, FIX), tag(ball(.108, K, .03, 1.69, 0, 1, 1.16, .9, 10), HEAD, FIX), tag(ball(.075, '#4a3325', .075, 1.63, 0, .9, .8, .95), HEAD, FIX), tag(ball(.119, H, .015, 1.735, 0, 1.03, .85, .98, 10), HEAD, FIX));
  return geo.merge(l);
}
export function guardGeometry() { const l = [survivorGeometry('#ffffff', true)]; legs(l, '#2b2017'); return geo.merge(l); } // the same with legs and boots: for whoever shoots standing up
export function sitterGeometry() { // somebody in a seat, whole from head to foot, hands on the knees or the wheel
  const l = []; l.push(tag(trunk([[.84, .14, .18], [.99, .14, .18], [1.13, .125, .17], [1.33, .15, .215], [1.45, .13, .21], [1.52, .075, .10]], W), BODY, SHIRT));
  for (const z of [-.11, .11]) l.push(tag(limb([0, .90, z], [.44, .94, z * 1.1], .10, .075, W), BODY, PANTS), tag(ball(.076, W, .44, .94, z * 1.1), BODY, PANTS), tag(limb([.44, .94, z * 1.1], [.56, .56, z], .072, .052, W), BODY, PANTS), tag(ball(.065, '#1c1916', .61, .54, z, 1.6, .8, .95), BODY, FIX));
  for (const q of [-1, 1]) { const s = [0, 1.43, q * .215], e = [.13, 1.16, q * .25], h = [.40, 1.17, q * .13]; l.push(tag(ball(.08, W, ...s), BODY, SHIRT), tag(limb(s, e, .068, .055, W), BODY, SHIRT), tag(ball(.054, W, ...e), BODY, SHIRT), tag(limb(e, h, .050, .038, W), BODY, SKIN), tag(ball(.046, W, ...h), BODY, SKIN)); }
  l.push(tag(limb([0, 1.49, 0], [.02, 1.6, 0], .052, .05, W), HEAD, SKIN), tag(ball(.108, W, .03, 1.69, 0, 1, 1.16, .9, 12), HEAD, SKIN), tag(ball(.072, W, .070, 1.618, 0, .95, .75, .95, 9), HEAD, SKIN), tag(ball(.020, W, .142, 1.668, 0, 1, 1.25, .8, 6), HEAD, SKIN), tag(ball(.118, W, -.012, 1.732, 0, .98, .93, .97, 12), HEAD, HAIR), tag(ball(.075, W, -.055, 1.645, 0, .75, 1, 1.15, 8), HEAD, HAIR), tag(ball(.03, '#7a3328', .128, 1.618, 0, .4, .28, 1, 6), HEAD, FIX)); // nose, chin, hair, mouth
  for (const z of [-1, 1]) l.push(tag(ball(.018, '#f2ece2', .121, 1.694, z * .038, .55, .75, 1.1, 6), HEAD, FIX), tag(ball(.009, '#1a1210', .131, 1.694, z * .038, .6, 1, 1, 5), HEAD, FIX), tag(ball(.024, W, .025, 1.68, z * .099, .8, 1.25, .4, 6), HEAD, SKIN)); return geo.merge(l);
}
/* ---------- weapons, muzzle towards +x, the right hand at the origin ---------- */
export const gunGeometry = {
  pistol: () => geo.merge([geo.box(.24, .05, .035, '#25272b', .28, .05, -.05), geo.box(.05, .13, .035, '#1a1a1c', .2, -.02, -.05), geo.box(.02, .02, .02, '#d8dce0', .395, .085, -.05)]),
  shotgun: () => geo.merge([geo.cyl(.021, .021, .66, '#2a2c30', .42, .06, -.02, 0, 0, Math.PI / 2, 8), geo.cyl(.019, .019, .52, '#2a2c30', .36, .02, -.02, 0, 0, Math.PI / 2, 8), geo.box(.18, .055, .055, '#7a4b28', .30, .015, -.02), geo.box(.20, .07, .045, '#1f2023', .02, .04, -.01), geo.box(.26, .085, .04, '#7a4b28', -.2, .0, .0, 0, 0, .14)]),
  rifle: () => geo.merge([geo.cyl(.014, .014, .34, '#222428', .62, .055, -.03, 0, 0, Math.PI / 2, 8), geo.box(.30, .065, .05, '#3c4032', .34, .05, -.03), geo.box(.28, .085, .05, '#1e2023', .06, .045, -.02), geo.box(.06, .20, .035, '#17181a', .12, -.08, -.02, 0, 0, .22), geo.box(.24, .075, .04, '#1e2023', -.20, .03, .0), geo.box(.14, .045, .03, '#111214', .06, .115, -.02)]),
};
const POSE = `attribute vec3 aJ; attribute vec4 aA; attribute vec4 aB; attribute vec4 aW; attribute vec4 aX; attribute vec3 aShirt,aPants; attribute vec4 aSkin;
  ${GLSL}
  void turn(inout vec3 p,inout vec3 n,vec2 o,float a){ p.xy=o+rot2(p.xy-o,a); n.xy=rot2(n.xy,a); }
  // aSkin.w: what is torn off, see limbs.js. Everything beyond the cut is pressed flat onto it, which closes the stump. 8192: the other way round, only that piece is left
  float gStump=0.; bool gLoose=false;
  void cutOff(inout vec3 p,inout vec3 n){ int m=int(aSkin.w+.5); if(m==0) return; int k=int(aJ.x+.5), s=k==2||k==4?1:0; float at=-1., r=.05; gLoose=(m&8192)!=0;
    if(k==5){ if((m&1)!=0) at=1.545; } else if(k==3||k==4){ if((m&(2<<s))!=0){ at=1.37; r=.062; } else if((m&(8<<s))!=0){ at=1.08; r=.05; } else if((m&(32<<s))!=0){ at=.885; r=.036; } } else if(k==1||k==2){ if((m&(128<<s))!=0){ at=.82; r=.094; } else if((m&(512<<s))!=0){ at=.46; r=.072; } else if((m&(2048<<s))!=0){ at=.14; r=.052; } }
    bool gone=at>0.&&(k==5?p.y>at:p.y<at), flat_=gone;
    if(gLoose){ if(at<0.){ p=vec3(0.,1.,0.); return; } flat_=!gone; if(k!=5&&!gone&&p.y>at+.9) flat_=true; }
    if(flat_){ vec2 c=vec2(k==5?.02:0.,aJ.z), d=p.xz-c; float l=length(d); p.xz=c+d*min(1.,r/max(l,.001)); p.y=at+(gLoose?-1.:1.)*(k==5?1.:-1.)*.02*(1.-min(1.,l/r)); n=vec3(0.,(k==5)!=gLoose?1.:-1.,0.); gStump=1.; } }
  // aA: step phase, stride, arms raised, fallen 0..1    aB: lean, sway, elbow, which way it falls    aW: head tilt, flash, glow of the eyes, limp    aX: which arm hangs, running, hunched, a twitch of the head
  void pose(inout vec3 p,inout vec3 n){ cutOff(p,n); if(gLoose) return; int k=int(aJ.x+.5); float side=k==2||k==4?1.:-1., st=aA.y, S=st*.42, R=max(0.,aX.y), C=max(0.,-aX.y), lp=max(0.,aW.w), go=min(1.,st*2.5), alive=aW.w<0.?0.:1., y0=p.y;
    float ph=aA.x+.60*lp*sin(aA.x)*(1.-R), on=cos(ph-1.95), h=.94, dead=1.-aA.w; // the bad leg (+) is slow and drags, the good one hurries; "on": the weight is on the bad leg
    float drop=alive*(h-sqrt(max(h*h-S*S*.7,.2)))*(1.-R*.5)+.09*C*dead+alive*dead*(.022+.045*lp*max(0.,on)*go), rock=alive*go*(1.-.65*R)*(.055+.06*lp)*on;
    if(k==1||k==2){ vec3 f=footAt(ph+(side>0.?0.:3.14159),S,R,mix(.11,.30,R)*go+.30*C*go+.0001); float bad=side>0.?lp*go*(1.-R)*(1.-C):0.; f.x=mix(f.x,f.x*.62-.17,bad); f.y*=1.-.92*bad; f.z=mix(f.z,-.30,bad);
      legTo(p.xy,n.xy,y0<.118?2.:y0<.50?1.:0.,vec2(0.,h),vec2(.01,.5),vec2(-.01,.12),vec2(0.,h-drop),vec2(-.01+f.x,.12+f.y),1.,f.z*alive); p.z+=rock*smoothstep(.1,h,y0)+side*.05*lp*(1.-smoothstep(.1,h,y0)); }
    else { float tw=alive*go*mix(.16,.26,R)*cos(ph), hang=k==3?max(0.,-aX.x):k==4?max(0.,aX.x):0.;
      if(k==3||k==4){ float c=cos(ph+(side>0.?0.:3.14159)), up=mix(aA.z*(1.-hang)*(1.+side*.12*lp),.95-.50*c,C); if(p.y<1.15) turn(p,n,vec2(0.,1.15),mix(aB.z+.12*sin(aA.x*.5+side),.12+.10*sin(ph-1.3),hang)); turn(p,n,vec2(0.,1.43),up-c*S*(.75+R)*(1.-min(1.,up*.6))+hang*(.10+.26*sin(ph-.9)*go)); }
      if(k==5){ float a=aW.x+alive*(.13*sin(ph-1.1)*go*(1.-R)), cc=cos(a), ss=sin(a); vec2 q=p.zy-vec2(0.,1.5); p.zy=vec2(0.,1.5)+vec2(cc*q.x-ss*q.y,ss*q.x+cc*q.y); n.zy=vec2(cc*n.z-ss*n.y,ss*n.z+cc*n.y); p.xz=rot2(p.xz,aX.w); n.xz=rot2(n.xz,aX.w); turn(p,n,vec2(0.,1.5),alive*(aB.x*.45+aX.z*.75+.05*sin(ph*2.)*go)); }
      float w=tw*smoothstep(.9,1.4,y0); p.xz=rot2(p.xz,w); n.xz=rot2(n.xz,w); if(aX.z>.001) turn(p,n,vec2(-.02,1.14),-aX.z*smoothstep(1.02,1.30,y0));
      turn(p,n,vec2(0.,.94),-aB.x-.38*C); p.y-=drop; p.z+=rock; }
    { float a=aB.y, cc=cos(a), ss=sin(a), y=p.y; float z=p.z; p.z=cc*z-ss*y; p.y=ss*z+cc*y; float nz=n.z; n.z=cc*nz-ss*n.y; n.y=ss*nz+cc*n.y; }
    p.y+=alive*R*go*.05*cos(ph*2.+2.); if(aA.w>0.){ turn(p,n,vec2(0.,.06),aB.w*aA.w*1.5); p.y+=.10*aA.w; } }`;
const RIM = { value: new THREE.Color() }; export const rim = RIM.value;
export function bodyMaterial(inside) { // inside: under the lamp of a living box
  const m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.onBeforeCompile = sh => {
    sh.uniforms.uRim = RIM; sh.uniforms.uBn = U.uNoise; sh.uniforms.uBd = U.uDetail; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + POSE + ' varying vec2 vGl; varying float vSick; varying vec4 vBp; varying float vBs;')
      .replace('#include <color_vertex>', `#include <color_vertex>
        { int m=int(aJ.y+.5); vec3 c=m==1?aShirt:m==2?aPants:m==3?aSkin.rgb:m==4?aSkin.rgb*vec3(.20,.16,.14):vColor.rgb; float dirt=.72+.28*smoothstep(.0,1.2,position.y); vColor.rgb=c*(m==0||aW.w<0.?1.:dirt*(.86+.28*fract(sin(dot(floor(position*17.),vec3(12.98,78.23,37.7)))*4375.5))); vGl=vec2(m==5?aW.z:0.,aW.y); vSick=aW.w<0.?-1.:m==3?1.:0.; vBp=vec4(position,float(m)); { vec3 q=position, u=normal; cutOff(q,u); if(gStump>.5){ vColor.rgb=vec3(.20,.012,.010); vBp.w=0.; vGl.x=0.; vSick=0.; } } vBs=dot(aShirt,vec3(3.1,7.3,5.7))+dot(aPants,vec3(9.1,2.3,4.9)); }`)
      .replace('#include <beginnormal_vertex>', 'vec3 pP=position; vec3 objectNormal=normal; pose(pP,objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed=pP;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vGl; varying float vSick; varying vec4 vBp; varying float vBs; uniform vec3 uRim; uniform sampler2D uBn; uniform float uBd; vec3 gBn;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        gBn=vec3(0.); if(uBd>.5&&vBp.w>.5&&vBp.w<3.5){ vec2 q=vec2(vBp.x*.83+vBp.z*.71,vBp.y)+vBs; vec4 a=texture2D(uBn,q*.55), b=texture2D(uBn,q*2.3+.37); bool dead=vSick>-.5;
          if(vBp.w>2.5){ if(dead){ diffuseColor.rgb*=.66+.62*a.r+.30*(b.g-.5); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.13,.17),.62*smoothstep(.50,.66,a.g)); /* bruises */
            diffuseColor.rgb*=1.-.42*(1.-smoothstep(.0,.030,abs(b.b-.5)))*smoothstep(.42,.58,a.a); /* veins */ gBn=(b.rgb-.5)*.55; } }
          else { diffuseColor.rgb*=.74+.52*a.r+.24*(b.r-.5); /* folds and wear */ gBn=(a.rgb-.5)*1.1+(b.rgb-.5)*.35; if(dead) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.052,.036),.75*smoothstep(.53,.68,b.a*.4+a.b*.6)); /* mud */ }
          if(dead) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.012,.010),.85*smoothstep(.572,.612,a.a*.65+b.r*.35)*smoothstep(.55,1.0,vBp.y)); }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+gBn);')
      .replace('#include <opaque_fragment>', '{ float f=1.-max(dot(normalize(vViewPosition),normal),0.); outgoingLight+=uRim*f*f*(.35+diffuseColor.rgb); outgoingLight+=max(vSick,0.)*(.35+2.*diffuseColor.g)*vec3(.16,.34,.07)*(.12+length(uRim)); if(vSick<0.) outgoingLight+=diffuseColor.rgb*vec3(.62,.46,.30)*min(1.,length(uRim)); ' + (inside ? 'outgoingLight+=diffuseColor.rgb*vec3(.62,.48,.32);' : '') + ' outgoingLight=mix(outgoingLight,vec3(1.1,.42,.30),vGl.y*.6); outgoingLight+=vec3(4.2,1.35,.18)*vGl.x; }\n#include <opaque_fragment>');
  }; m.customProgramCacheKey = () => inside ? 'bodyIn' : 'body'; return m;
}
function depthMaterial() { const m = new THREE.MeshDepthMaterial(); m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + POSE).replace('#include <begin_vertex>', 'vec3 transformed=position; { vec3 dn=vec3(0.,1.,0.); pose(transformed,dn); }'); }; m.customProgramCacheKey = () => 'bodyDepth'; return m; }

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), SC = new THREE.Vector3();
// What the picture shows now. A body outside of it is left out (its shadow still counts, so there is a margin), and one that is only a few pixels tall gets the plain shape.
const SEEN = new THREE.Frustum(), BALL = new THREE.Sphere(), EYE_ = new THREE.Vector3(), VP = new THREE.Matrix4(), TALL = 75; let far2 = 1e9, ready = false;
export function lookFrom(cam, pixels) { EYE_.setFromMatrixPosition(cam.matrixWorld); SEEN.setFromProjectionMatrix(VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const d = 1.8 * pixels / (2 * Math.tan(cam.fov * Math.PI / 360) * Math.min(TALL, pixels * .11)); far2 = d * d; ready = true; }
export const seen = (x, y, z, r = 4.5) => { if (!ready) return true; BALL.center.set(x, y + 1, z); BALL.radius = r; return SEEN.intersectsSphere(BALL); };
export class Crowd { // begin(), put(body) for each, end()
  constructor(scene, geometry, cap, mat, plain) { // plain: makes the shape for far away
    if (plain) this.far = new Crowd(scene, plainly(plain), cap, mat);
    const g = geometry; this.cap = cap; this.n = 0; const attr = (name, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.a = attr('aA', 4); this.b = attr('aB', 4); this.w = attr('aW', 4); this.x = attr('aX', 4); this.c = ['aShirt', 'aPants', 'aSkin'].map(k => attr(k, k === 'aSkin' ? 4 : 3));
    const o = this.o = new THREE.InstancedMesh(g, mat, cap); o.customDepthMaterial = depthMaterial(); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.count = 0; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(o);
  }
  begin() { this.n = 0; if (this.far) this.far.n = 0; }
  put(b) { // b: x y z dir size | phase stride arms fall lean sway elbow back tilt flash glow limp hang run hunch yaw | shirt pants skin. on: a quaternion, for whoever sits in something that leans; dir then counts from its nose
    if (!b.on && !seen(b.x, b.y, b.z, 3 + b.size * 1.5)) return; if (this.far) { const x = b.x - EYE_.x, y = b.y - EYE_.y, z = b.z - EYE_.z; if (x * x + y * y + z * z > far2 * b.size * b.size * (b.on ? .4 : 1)) return this.far.put(b); }
    if (this.n >= this.cap) return; const i = this.n++; this.o.setMatrixAt(i, M.compose(P.set(b.x, b.y, b.z), b.on ? Q2.copy(b.on).multiply(Q.setFromAxisAngle(UP, -b.dir)) : Q.setFromAxisAngle(UP, -b.dir), SC.setScalar(b.size)));
    this.a.setXYZW(i, b.phase, b.stride, b.arms, b.fall); this.b.setXYZW(i, b.lean, b.sway, b.elbow, b.back); this.w.setXYZW(i, b.tilt, b.flash, b.glow, b.limp); this.x.setXYZW(i, b.hang || 0, (b.run || 0) - (b.clim || 0) * (1 + (b.run || 0)) /* below nothing: climbing */, b.hunch || 0, b.yaw || 0); let k = b.shirt; this.c[0].setXYZ(i, k[0], k[1], k[2]); k = b.pants; this.c[1].setXYZ(i, k[0], k[1], k[2]); k = b.skin; this.c[2].setXYZW(i, k[0], k[1], k[2], b.lost || 0);
  }
  end() { const o = this.o; o.count = this.n; o.visible = this.n > 0; if (this.n) for (const a of this.all ||= [o.instanceMatrix, this.a, this.b, this.w, this.x, ...this.c]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; } if (this.far) this.far.end(); } // only what is used goes to the graphics chip
}
