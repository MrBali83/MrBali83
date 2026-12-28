import * as THREE from 'three';
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js';
import { U } from './uniforms.js';
import { FINE_GLSL, fineU } from './detail.js';
// Sheet metal that bends where it is hit. A model is { parts: { name: { mesh, base, baseN, pv } }, geo: { x1 } }; every mesh has unshared
// triangles, vertex colours and an attribute aD (0 = as new, 1 = wrecked) that the material turns into scratches, bare metal or cracked glass.
const wobble = (x, y, z) => Math.sin(x * 9.1 + y * 5.3) * Math.sin(z * 8.3 - y * 7.1 + x * 2.2); // smooth, so neighbours move together
// cuts the triangles of a coloured geometry small enough to bend, size in metres
export function sheet(g, size = .3) { let q = g.index ? g.toNonIndexed() : g; q = new TessellateModifier(size, 5).modify(q); if (q.index) q = q.toNonIndexed(); return q; }
// a whole car made of panels: parts by name (see PARTS in damage.js), wheels [{ steer, spin }], geo as for the Vehicle. crash() and dress() work on it
export function wreckable(parts, wheels, geo, top) {
  const M = { parts, wheels, geo, top, groups: {}, open: {}, sw: {} }; for (const n in parts) { const p = parts[n], b = p.mesh.geometry; b.computeBoundingBox(); p.c = b.boundingBox.getCenter(new THREE.Vector3()).add(new THREE.Vector3(...p.pv)); }
  M.dent = h => dent(M, h); M.rebuild = hits => rebuild(M, hits); return M;
}
// makes a part of a mesh: its undamaged shape is remembered, so it can be repaired
export function panel(mesh, pv = [0, 0, 0]) {
  const g = mesh.geometry; g.setAttribute('aD', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1)); return { mesh, pv, base: g.attributes.position.array.slice(), baseN: g.attributes.normal.array.slice(), mat: mesh.material, kind: 'paint' };
}
export function panelMat(o, glass) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, ...o });
  m.onBeforeCompile = sh => { fineU(sh);
    sh.uniforms.uNoise = U.uNoise; sh.uniforms.uIn = U.uIn; sh.uniforms.uRain = U.uRain; sh.uniforms.uTime = U.uTime; for (const k of ['uSkyT', 'uSkyH', 'uSun', 'uSunC']) sh.uniforms[k] = U[k];
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aD; varying float vD; varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvD=aD; vO=position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uNoise; uniform vec3 uSkyT,uSkyH,uSun,uSunC; uniform float uIn,uRain,uTime; varying float vD; varying vec3 vO; float gScr; ${FINE_GLSL}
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
      .replace('#include <normal_fragment_maps>', glass ? '#include <normal_fragment_maps>' : `#include <normal_fragment_maps>
      if(uFine>.01&&uIn<.9){ float nr=uFine*(1.-smoothstep(5.,14.,length(vViewPosition))); if(nr>.01){ vec3 fg=texture2D(uNoise,vec2(vO.x*.9+vO.y*.5,vO.z+vO.y*.8)*3.4).bgb-.5; fg.z=-fg.z; float tr=step(vColor.r+.0001,vColor.b)*(1.-smoothstep(.030,.045,vColor.b)); normal=normalize(normal+(viewMatrix*vec4(fg,0.)).xyz*mix(.022+.3*vD,.30,tr)*nr); diffuseColor.rgb*=1.+tr*nr*.35*fg.y; } } /* a breath of orange peel in the lacquer, grained plastic */`)
      .replace('#include <opaque_fragment>', `{ // clear lacquer over the paint, and glass: a sharp mirror of the sky, the horizon and the sun as they are now
        vec3 V=normalize(vViewPosition), r=inverseTransformDirection(reflect(-V,normal),viewMatrix); float nv=clamp(dot(normal,V),0.,1.), f=1.-nv; f=${glass ? '.075+.925' : '.045+.80'}*f*f*f*f; float ridge=.05+.07*texture2D(uNoise,vec2(atan(r.z,r.x)*.16,.31)).r, up=r.y-ridge;
        vec3 land=uSkyH*vec3(.52,.40,.27)*(1.+.5*clamp(r.y*3.,-1.,0.)), sky=mix(uSkyH*1.12,uSkyT,smoothstep(0.,.75,up)), m=mix(land,sky,smoothstep(-.012,.012,up)); float shine=${glass ? '1.-.8*gScr' : '(1.-clamp(gScr+vD*1.1,0.,1.))*(1.-.86*trim)*(1.-.80*step(.9,uIn))'}, lit=clamp(dot(reflectedLight.directSpecular+reflectedLight.directDiffuse,vec3(1.))*4.,0.,1.);
        float s=max(dot(r,uSun),0.), s2=s*s; s2*=s2; s2*=s2; s2*=s2; s2*=s2; s2*=s2; s2*=s2; vec3 glint=uSunC*(s2*s2*s2*s2*26.+s2*.5)*lit;${glass ? '' : ' outgoingLight=mix(outgoingLight,min(outgoingLight,diffuseColor.rgb*(uSkyH+uSunC*.6)*1.1+.010),step(.9,uIn)*.94);'} // seen flat over the hood: the colour of the paint, not a sheet of sky
        
        ${glass ? '' : 'if(uFine>.01&&uIn<.9){ float cl=(1.-clamp(gScr+vD*1.1,0.,1.))*(1.-trim)*uFine; outgoingLight*=mix(1.,.80+.42*nv*nv,cl); /* metallic paint: bright towards you, deeper at the edges */ float nr=1.-smoothstep(4.,13.,length(vViewPosition)); if(nr>.01){ vec3 k=texture2D(uNoise,(vO.xz*vec2(1.,1.1)+vO.yy*vec2(.7,.4))*7.3).rgb; float hl=pow(max(dot(normalize(r+vec3(0.,1e-4,0.)),uSun),0.),6.); outgoingLight+=(diffuseColor.rgb*1.6+.05)*(uSunC*hl*lit+uSkyT*.18)*smoothstep(.60,.78,k.b)*nr*cl*1.5; } if(r.y<0.){ vec2 gp=r.xz/max(.12,-r.y); float gn=texture2D(uNoise,vO.xz*.12+gp*.05).g; m*=1.+.7*(gn-.5)*uFine; m+=uBnc*.55*cl*smoothstep(0.,-.25,r.y); } } vec3 fl=texture2D(uNoise,(vO.xz+vO.yy*vec2(.7,.3))*2.3).rgb; glint+=uSunC*outgoingLight*smoothstep(.62,.80,fl.b)*s2*3.*lit; '}${glass ? '' : 'outgoingLight+=diffuseColor.rgb*uBnc*max(0.,.50-.62*inverseTransformDirection(normal,viewMatrix).y)*(1.-step(.9,uIn)); '}outgoingLight=outgoingLight*(1.-f*shine)+(m*f*${glass ? '1.25' : '1.7'}+glint*(.06+f))*shine;${glass ? '' : ' if(distance(vColor.rgb,vec3(.0931,.1620,.2159))<.012) { float y=r.y*.8+.13; vec2 g=r.xz/max(.05,-y+.03); vec3 n=texture2D(uNoise,g*.035).rgb; float hz=.02+.07*texture2D(uNoise,vec2(atan(r.z,r.x)*.35,.7)).g; vec3 sand=uSkyH*vec3(.62,.46,.30)*(.72+.55*n.g), far=mix(sand,uSkyH*.95,smoothstep(-.16,.0,y)); outgoingLight=mix(mix(far,uSkyH*vec3(.62,.60,.62),smoothstep(-.004,.004,y)),mix(uSkyH*1.08,uSkyT,smoothstep(.02,.6,y)),smoothstep(hz-.004,hz+.004,y))*(.92-.25*vD)+glint*.3; } /* the glass of the mirrors shows the land behind the car */'} }
      #include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => 'panel' + (glass ? 'glass' : 'paint'); return m; // paint and glass have the same text here, so without a key they would share one program
}
// h = { p:[x,y,z] point, d:[x,y,z] direction into the car, s: depth in metres }
export function dent(M, h) { for (const n in M.parts) bend(M, n, h); }
function bend(M, n, h, from, to) { touched.length = 0; const q = M.parts[n]; if (push(q, h, M.geo, from, to) && h.s >= .01) normals(q, touched); } // only the triangles this hit has moved get new normals
const touched = [];
// A hard crash sends several hits at once. later() only notes them, settle() bends them piece by piece for about ms milliseconds of each picture, so the picture does not stop
export function later(M, h) { const l = M.todo || (M.todo = []); for (const n in M.parts) l.push([n, h, 0]); }
export function settle(M, ms = 4) { const l = M.todo; if (!l || !l.length) return; const t = performance.now(); let i = 0; do { const o = l[i], q = M.parts[o[0]]; if (far(q, o[1], M.geo)) { i++; continue; } bend(M, o[0], o[1], o[2], o[2] + PIECE); if ((o[2] += PIECE) >= q.base.length) i++; } while (i < l.length && performance.now() - t < ms); l.splice(0, i); }
const PIECE = 18000; // 2,000 triangles
const reach = (h, geo) => (.42 + h.s * 1.7) * (geo.x1 > 3.5 ? 1.5 : 1);
function far(q, h, geo) { // panels out of reach cost nothing
  if (!q.box) q.box = new THREE.Box3().setFromArray(q.base); const b = q.box, R = reach(h, geo), [ox, oy, oz] = q.pv, [hx, hy, hz] = h.p, o = (v, a, c) => Math.max(a - v, 0, v - c), x = o(hx - ox, b.min.x, b.max.x), y = o(hy - oy, b.min.y, b.max.y) * .8, z = o(hz - oz, b.min.z, b.max.z); return x * x + y * y + z * z > R * R;
}
function push(q, h, geo, from = 0, to = 1e9) {
  if (far(q, h, geo)) return false;
  const g = q.mesh.geometry, P = g.attributes.position.array, A = g.attributes.aD.array, B = q.base, [ox, oy, oz] = q.pv, [hx, hy, hz] = h.p, [dx, dy, dz] = h.d, big = geo.x1 > 3.5 ? 1.5 : 1, R = reach(h, geo), R2 = R * R, cap = .62 * big, graze = h.s < .01; let hit = false;
  for (let i = from, e = Math.min(to, P.length); i < e; i += 3) {
    const x = B[i] + ox - hx, y = (B[i + 1] + oy - hy) * .8, z = B[i + 2] + oz - hz, d2 = x * x + y * y + z * z; if (d2 > R2) continue; hit = true; { const t = i - i % 9; if (touched[touched.length - 1] !== t) touched.push(t); } const f = (1 - d2 / R2) ** 2; if (graze) { A[i / 3] = Math.max(A[i / 3], Math.min(.5, A[i / 3] + f * .22)); continue; } const n = wobble(B[i] + ox, B[i + 1] + oy, B[i + 2] + oz), s = h.s * f * (1 + .55 * n), c = h.s * f * .38;
    let ex = P[i] - B[i] + dx * s + c * wobble(z * 2 + 3, x, y), ey = P[i + 1] - B[i + 1] + dy * s + c * .7 * n * (Math.abs(dy) > .6 ? .4 : 1), ez = P[i + 2] - B[i + 2] + dz * s + c * wobble(y * 2, z + 5, x); if (h.s > .1) { const u = x * dx + y * dy + z * dz, a = Math.sin(u * 21 + n * 2.2) * h.s * f * .16; ey += a * (1 - Math.abs(dy)); if (Math.abs(dx) > Math.abs(dz)) ez += a * .7 * Math.sign(B[i + 2] + oz); else ex += a * .7; } const l = Math.hypot(ex, ey, ez); if (l > cap) { ex *= cap / l; ey *= cap / l; ez *= cap / l; }
    if (geo.room) { const G = geo.room, X = B[i] + ox, Y = B[i + 1] + oy, Z = B[i + 2] + oz; if (X >= G.x1 && X + ex < G.x1) ex = G.x1 - X; else if (X <= G.x0 && X + ex > G.x0) ex = G.x0 - X; if (Y >= G.y && Y + ey < G.y) ey = G.y - Y; if (Math.abs(Z) >= G.z && Math.abs(Z + ez) < G.z && X > G.x0 && X < G.x1) ez = Math.sign(Z) * G.z - Z; if (X > G.x0 && X < G.x1 && Y < G.y && Math.abs(Z) < G.z) { const q = Math.hypot(ex, ey, ez); if (q > .12) { ex *= .12 / q; ey *= .12 / q; ez *= .12 / q; } } }
    P[i] = B[i] + ex; P[i + 1] = B[i + 1] + ey; P[i + 2] = B[i + 2] + ez; A[i / 3] = Math.min(1, A[i / 3] + f * (.18 + h.s * 3.2));
  }
  if (hit) { g.attributes.aD.needsUpdate = true; if (!graze) g.attributes.position.needsUpdate = true; } return hit; // a graze only scratches the paint
}
function normals(q, only) { // turn each vertex normal by as much as its triangle turned, which leaves sharp creases in the metal
  const P = q.mesh.geometry.attributes.position.array, N = q.mesh.geometry.attributes.normal.array, B = q.base, BN = q.baseN; const fn = (A, i, o) => { const ax = A[i + 3] - A[i], ay = A[i + 4] - A[i + 1], az = A[i + 5] - A[i + 2], bx = A[i + 6] - A[i], by = A[i + 7] - A[i + 1], bz = A[i + 8] - A[i + 2]; let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.hypot(x, y, z) || 1; o[0] = x / l; o[1] = y / l; o[2] = z / l; }, a = [0, 0, 0], b = [0, 0, 0];
  for (let j = 0, n = only ? only.length : P.length / 9; j < n; j++) { const i = only ? only[j] : j * 9; let moved = false; for (let k = 0; k < 9; k++) if (P[i + k] !== B[i + k]) { moved = true; break; } if (!moved) { for (let k = 0; k < 9; k++) N[i + k] = BN[i + k]; continue; } fn(P, i, a); fn(B, i, b); for (let k = 0; k < 9; k += 3) { const x = BN[i + k] + a[0] - b[0], y = BN[i + k + 1] + a[1] - b[1], z = BN[i + k + 2] + a[2] - b[2], l = Math.hypot(x, y, z) || 1; N[i + k] = x / l; N[i + k + 1] = y / l; N[i + k + 2] = z / l; } }
  q.mesh.geometry.attributes.normal.needsUpdate = true;
}
export function rebuild(M, hits) { if (M.todo) M.todo.length = 0; touched.length = 0; for (const n in M.parts) { const q = M.parts[n], g = q.mesh.geometry; g.attributes.position.array.set(q.base); g.attributes.normal.array.set(q.baseN); g.attributes.aD.array.fill(0); g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = g.attributes.aD.needsUpdate = true; let any = false; for (const h of hits) any = push(q, h, M.geo) || any; touched.length = 0; if (any) normals(q); } }
