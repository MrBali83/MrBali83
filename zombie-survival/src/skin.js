// What walls and roofs are made of: boards, shingles, bricks, concrete, corrugated iron, logs, bamboo, straw. Drawn by the shader, without pictures and without extra corners.
// A shape gets its kind with skin(kind, shape). Everything is counted in the shape's own space, so a wall that breaks off keeps its bricks.
import * as THREE from 'three';
import { U } from 'engine';
export const BOARD = 1, SHINGLE = 2, BRICK = 3, PANEL = 4, IRON = 5, LOG = 6, BAMBOO = 7, STRAW = 8, LEAF = 9, REDBRICK = 10, ASHLAR = 11;
export const skin = (k, g) => { g.skin = k; return g; };
export function skinned(merged, list) { // the kinds of the shapes that went into it, corner by corner
  const a = new Float32Array(merged.attributes.position.count); let n = 0; for (const g of list) { const m = g.index ? g.index.count : g.attributes.position.count; if (g.skin) a.fill(g.skin, n, n + m); n += m; } merged.setAttribute('skin', new THREE.BufferAttribute(a, 1)); return merged;
}
const HEAD = `uniform mat3 normalMatrix; uniform float uSkin; varying vec3 vSp,vSn; varying float vSk; vec3 gSk;
  float sRnd(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
  /* brick by brick: x, y inside one (0 to 1), its number, and how far the joint shows */
  vec4 sTile(vec2 q,vec2 s,float shift){ q/=s; float r=floor(q.y); q.x+=shift*mod(r,2.); vec2 i=floor(q); return vec4(q-i,sRnd(i),0.); }`;
const BODY = `gSk=vec3(0.); if(vSk>.5&&(uSkin>.5||vSk>9.5)){ vec3 n=normalize(vSn); float flat_=step(.985,abs(n.y)); vec3 t=flat_>.5?vec3(1.,0.,0.):normalize(vec3(n.z,0.,-n.x)), b=cross(n,t); vec2 q=vec2(dot(vSp,t),dot(vSp,b)), w=fwidth(q); int k=int(vSk+.5); vec3 c=vec3(1.); vec2 d=vec2(0.);
  if(k==1){ if(flat_<.5){ vec4 e=sTile(q,vec2(3.1,.20),.37); float f=1.-smoothstep(.05,.14,w.y), g=smoothstep(.0,.10+w.y*4.,e.y)*smoothstep(0.,.006+w.x*.6,min(e.x,1.-e.x)); c*=mix(1.,(.62+.38*g)*(.86+.28*e.z),f); d.y=-.34*f*g; } }
  else if(k==2){ vec4 e=sTile(q,vec2(.34,.30),.5); float f=1.-smoothstep(.07,.22,max(w.x,w.y)), g=smoothstep(0.,.10+w.x*2.,min(e.x,1.-e.x))*smoothstep(0.,.16+w.y*2.,e.y); c*=mix(1.,(.50+.55*g)*(.72+.56*e.z),f); d=vec2((e.z-.5)*.25,-.30)*f*g; }
  else if(k==3){ if(flat_<.5){ vec4 e=sTile(q,vec2(.44,.16),.5); float f=1.-smoothstep(.035,.12,w.y), jx=smoothstep(0.,.035+w.x*1.5,min(e.x,1.-e.x)), jy=smoothstep(0.,.09+w.y*4.,min(e.y,1.-e.y)), g=jx*jy; vec3 r=mix(vec3(.80,.72,.68),vec3(1.14,1.02,.94),e.z); c=mix(c,mix(vec3(1.18,1.20,1.20),r,g),f); d=vec2((e.x-.5)*(1.-jx),(e.y-.5)*(1.-jy))*.9*f; } }
  else if(k==4){ vec4 e=sTile(q,vec2(2.6,1.5),0.); float f=1.-smoothstep(.06,.3,max(w.x,w.y)); vec2 m=min(e.xy,1.-e.xy)*vec2(2.6,1.5); float g=smoothstep(.0,.03+max(w.x,w.y),min(m.x,m.y)), h=1.-smoothstep(.035,.05+w.x,length(m-vec2(.45,.38))); c*=mix(1.,(.68+.32*g)*(1.-.45*h)*(.93+.14*e.z),f); }
  else if(k==5){ float p=q.x*24.; float f=1.-smoothstep(.05,.15,w.x), s=sin(p); vec4 e=sTile(q,vec2(1.05,2.3),0.); float g=smoothstep(0.,.02+w.y,min(e.y,1.-e.y)*2.3); c*=mix(1.,(.86+.16*s)*(.90+.18*e.z)*(.72+.28*g),f); d.x=cos(p)*.55*f; }
  else if(k==6){ if(flat_<.5){ vec4 e=sTile(q,vec2(60.,.36),0.); float f=1.-smoothstep(.08,.24,w.y), y=e.y*2.-1.; c*=mix(1.,(.45+.6*sqrt(max(0.,1.-y*y)))*(.88+.24*e.z),f); d.y=y*.85*f; } }
  else if(k==7){ vec4 e=sTile(q,vec2(.12,60.),0.); float f=1.-smoothstep(.03,.09,w.x), x=e.x*2.-1., j=1.-smoothstep(.0,.03+w.y,abs(fract(q.y/.9+e.z)-.5)*.9); c*=mix(1.,(.50+.55*sqrt(max(0.,1.-x*x)))*(.82+.36*e.z)*(1.-.35*j),f); d.x=x*.7*f; }
  else if(k==9){ /* small leaves lying over each other: light tips, dark between them */ vec2 u=q*5.2; vec2 i=floor(u); float hi=0., sh=.5; vec2 dir=vec2(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=i+vec2(float(x),float(y)); float r=sRnd(g), a=r*6.283; vec2 o=g+.5+.38*vec2(cos(a*3.),sin(a*5.))-u, e=vec2(cos(a),sin(a)), m=vec2(dot(o,e),dot(o,vec2(-e.y,e.x))*2.1); float v=1.-length(m)*1.15; if(v>0.&&r>hi){ hi=r; sh=.70+.55*r*(.5+.5*v); dir=e*(r-.5); } } float f=1.-smoothstep(.10,.34,max(w.x,w.y)); c*=mix(1.,sh,f); d=dir*.8*f; }
  else if(k==10){ /* a real brick wall: every brick has its own red, some are burnt dark or brown, light mortar lies deeper between them */ if(flat_<.5){ vec4 e=sTile(q,vec2(.34,.125),.5); vec2 id=floor(vec2((q.x/.34)+.5*mod(floor(q.y/.125),2.),q.y/.125)); float u=sRnd(id*1.7+4.3), f=1.-smoothstep(.030,.10,w.y), jx=smoothstep(.018,.045+w.x*2.,min(e.x,1.-e.x)), jy=smoothstep(.05,.11+w.y*5.,min(e.y,1.-e.y)), g=jx*jy, stain=sRnd(floor(q*vec2(1.3,.9)))*.10;
    vec3 r=mix(vec3(.80,.74,.72),vec3(1.22,1.10,1.02),e.z); r=mix(r,vec3(.50,.47,.50),step(.88,u)); r=mix(r,vec3(.92,1.12,1.04),step(.72,u)*step(u,.88)); r*=.93+.14*sRnd(floor(q*90.)); vec3 base=max(diffuseColor.rgb,vec3(.02)); vec3 joint=vec3(.40,.37,.33)/base; c=mix(vec3(1.),mix(joint,r,g),f)*(1.-stain); d=vec2((e.x-.5)*(1.-jx),(e.y-.5)*(1.-jy))*1.2*f; } }
  else if(k==11){ /* blocks of stone in rows of different width, worn at the edges, moss low down */ if(flat_<.5){ float row=floor(q.y/.46), rw=sRnd(vec2(row,7.)); vec4 e=sTile(q+vec2(rw*3.,0.),vec2(.72+.42*rw,.46),.5); float f=1.-smoothstep(.10,.34,w.y), jx=smoothstep(.0,.05+w.x*1.5,min(e.x,1.-e.x)), jy=smoothstep(.0,.09+w.y*2.5,min(e.y,1.-e.y)), g=jx*jy, u=sRnd(floor(q*vec2(9.,11.))); vec3 r=mix(vec3(.72,.71,.70),vec3(1.20,1.15,1.05),e.z)*(.93+.14*u); c=mix(vec3(.98),mix(vec3(.50,.47,.43),r,g),f); c*=mix(1.,.80,smoothstep(.55,.9,sRnd(floor(q*vec2(.31,.23)+3.)))); d=vec2((e.x-.5)*(1.-jx),(e.y-.5)*(1.-jy))*1.3*f; } }
  else { float f=1.-smoothstep(.04,.16,max(w.x,w.y)), a=sRnd(vec2(floor(q.x*26.),floor(q.y*2.2+sRnd(vec2(floor(q.x*26.),3.))))), r=fract(q.y/.55+.12*sin(q.x*3.)); c*=mix(1.,(.70+.6*a)*(.66+.34*smoothstep(0.,.25,r)),f); d.y=-.25*f; }
  diffuseColor.rgb*=c; gSk=t*d.x+b*d.y; }`;
export function wears(m) { // after weathered(): dirt and snow lie on top of it
  const before = m.onBeforeCompile, key = m.customProgramCacheKey; m.onBeforeCompile = (sh, r) => {
    before.call(m, sh, r); sh.uniforms.uSkin = U.uDetail;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float skin; varying vec3 vSp,vSn; varying float vSk;').replace('#include <project_vertex>', '#include <project_vertex>\nvSp=position; vSn=normal; vSk=skin;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <color_fragment>', '#include <color_fragment>\n' + BODY).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+normalMatrix*gSk);');
  }; m.customProgramCacheKey = () => 'skin' + key.call(m); return m;
}
