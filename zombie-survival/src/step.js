// How everybody walks. A foot stands still on the ground while it carries weight, swings forward, and the two bones of the leg reach for it:
// so nobody slides. The shader does the bending; the processor only counts the steps with stepOn().
import * as THREE from 'three';
import { glowMat } from 'driverbro/town.js';
const DUTY = [.62, .36], clamp = (v, a, b) => Math.min(b, Math.max(a, v)); // the share of a step that a foot is on the ground, walking and running. The same numbers are in GLSL below
export function stepOn(o, v, dt, long, size) { // o: ph place in the step, amp half its length, run 0..1. long: [walking, running] half steps, in the creature's own metres
  o.run += ((v > (o.trot || 2.4) ? 1 : 0) - o.run) * Math.min(1, dt * 5); const want = v < .08 ? 0 : long[0] * Math.min(1, .55 + v * .35) * (1 - o.run) + long[1] * o.run, duty = DUTY[0] + (DUTY[1] - DUTY[0]) * o.run;
  o.amp += (want - o.amp) * Math.min(1, dt * 8); if (v > .02) o.ph += Math.min(22.5, v * duty * Math.PI / (Math.max(o.amp, long[0] * .5) * size)) * dt;
}
export const GLSL = `
  vec2 rot2(vec2 v,float a){ float c=cos(a),s=sin(a); return vec2(c*v.x-s*v.y,s*v.x+c*v.y); }
  // where a foot is: x forward, y up, z how it is tilted. ph: place in the step (0 = it touches down), S: half the step, lift: how high it swings
  vec3 footAt(float ph,float S,float run,float lift){ float u=fract(ph/6.2831853), D=mix(.62,.36,run), g=min(1.,S*9.);
    if(u<D){ float w=u/D, k=smoothstep(.62,1.,w); return vec3(S*(1.-2.*w),k*lift*.22,(-.55*k+.22*(1.-smoothstep(0.,.16,w)))*g); }
    float w=(u-D)/(1.-D); return vec3(mix(-S,S,w*w*(3.-2.*w)),lift*(sin(3.14159*pow(w,.8))+.22*(1.-w)),mix(-.55-.75*sin(3.14159*min(1.,w*1.5)),.22,smoothstep(.45,1.,w))*g); }
  // one leg: h k f are hip, knee and ankle at rest, H F where the hip and the ankle are now. bend 1: the knee points forward, -1 back. seg 0 upper bone, 1 lower bone, 2 foot
  void legTo(inout vec2 q,inout vec2 n,float seg,vec2 h,vec2 k,vec2 f,vec2 H,vec2 F,float bend,float toe){
    float a=distance(h,k), b=distance(k,f), l=max(length(F-H),1e-3), L=clamp(l,abs(a-b)+.02,(a+b)*.999), x=(a*a-b*b+L*L)/(2.*L); vec2 d=(F-H)/l, E=H+d*L, K=H+d*x+vec2(-d.y,d.x)*bend*sqrt(max(a*a-x*x,0.));
    vec2 o=seg<.5?h:seg<1.5?k:f, O=seg<.5?H:seg<1.5?K:E, r=seg<.5?k-h:f-k, R=seg<.5?K-H:E-K; float t=seg>1.5?toe:atan(R.y,R.x)-atan(r.y,r.x); q=O+rot2(q-o,t); n=rot2(n,t); }`;
const NORMAL = 'vec3 pP=position; vec3 objectNormal=normal; move(pP,objectNormal);';
const ILL = `float ill=floor(instanceColor.r*.5); vec3 ic=instanceColor.rgb; ic.r-=ill*2.; ic=tint?ic:k; float lum=dot(ic,vec3(.3,.55,.15)); vColor.rgb=mix(ic,vec3(.20,.37,.17)*(.18+1.9*lum),ill*.043);`; // how ill an animal is travels in the red of its colour, in steps of two
export const illRed = (r, ill) => ill ? r + 2 * Math.round(ill * 20) : r;
function material(key, code, base) { // DriverBro's material, bent by our own code, and shadows that walk along
  const m = glowMat(), was = m.onBeforeCompile, head = '#include <common>\nattribute vec4 aStep,aLife;\n' + GLSL + code; m.onBeforeCompile = (sh, r) => { was.call(m, sh, r); sh.vertexShader = sh.vertexShader.replace('#include <common>', head).replace('#include <beginnormal_vertex>', NORMAL).replace('#include <begin_vertex>', 'vec3 transformed=pP;'); if (key === '4') sh.vertexShader = sh.vertexShader.replace('vColor.rgb=tint?instanceColor.rgb:k;', ILL); }; m.customProgramCacheKey = () => 'step' + key;
  const d = new THREE.MeshDepthMaterial(); d.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', head).replace('#include <begin_vertex>', 'vec3 transformed=position; { vec3 dn=vec3(0.,1.,0.); move(transformed,dn); }'); }; d.customProgramCacheKey = () => 'stepD' + key; return [m, d];
}
export function herdMesh(scene, geometry, [mat, depth], n) {
  const g = geometry.clone(), m = new THREE.InstancedMesh(g, mat, n); for (const k of ['aStep', 'aLife']) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); m.step = g.attributes.aStep; m.mood = g.attributes.aLife;
  m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); m.customDepthMaterial = depth; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.count = 0; m.visible = false; scene.add(m); return m;
}
// aStep: place in the step, half a step, running 0..1, where the head looks.  aLife: people: panic, waving, breath, crouch. animals: grazing, frightened, breath, turning
export const FOUR = () => material('4', `
  attribute vec4 aJ, aK; // aJ: which part, hip x, hip y, knee x (what is no leg: the height of the hips). aK: knee y, ankle x, when it steps walking and running (of one step); neck: head x, y, how far down to graze, how far the head lifts again
  void move(inout vec3 p,inout vec3 n){ float S=aStep.y, R=aStep.z, ph=aStep.x, part=aJ.x, h=part>.5&&part<6.5?aJ.z:aJ.w, go=min(1.,S/h*4.), fear=aLife.y;
    float sink=(h-sqrt(max(h*h-S*S*.72,.04*h*h)))*(1.-R*.62), bob=-sink+h*(mix(.012*cos(ph*2.+2.2),.075*cos(ph+1.1),R)*go), limp=min(1.,max(0.,-aLife.x)), down=max(0.,-aLife.x-1.), eat=max(0.,aLife.x), z0=p.z, pitch=R*go*.085*cos(ph-.4)+.012*sin(ph*2.)*go*(1.-R), side=(1.-R)*go*h*.030*sin(ph+.6), bend=go*mix(.050,.02,R)*sin(ph+.3)+aLife.w*.10; bob-=limp*h*.24; // below nothing: shot, the legs give way, then it lies there
    float y0=p.y; vec2 C=vec2(0.,h);
    if(part>.5&&part<6.5){ bool hind=part>3.5; vec2 H0=aJ.yz, K0=vec2(aJ.w,aK.x), F0=vec2(aK.y,h*.085), H=C+rot2(H0-C,pitch)+vec2(0.,bob); vec3 f=footAt(ph+mix(aK.z,aK.w,R)*6.2831853,S,R,h*mix(.13,.26,R)*go);
      legTo(p.xy,n.xy,mod(part-1.,3.),H0,K0,F0,H,vec2(F0.x+f.x*(1.-.12*R),F0.y+f.y),hind?-1.:1.,f.z*(hind?1.:1.15)*(1.-limp)-limp*.5); p.z*=1.-.10*go; }
    else { if(part<.5){ float b=1.+.014*sin(aLife.z)*(1.-go*.5); p.z*=b; }
      if(part>7.5&&part<8.5){ float a=aK.w*eat-.05*go*sin(ph*2.+2.)-pitch*.8; p.xy=aK.xy+rot2(p.xy-aK.xy,a); n.xy=rot2(n.xy,a); } // the head keeps level
      if(part>6.5&&part<8.5){ float a=-aK.z*eat-limp*.30+mix(.045*sin(ph*2.+.9),.10*sin(ph+2.2),R)*go-R*go*.16+fear*(1.-go)*.14+.012*sin(aLife.z)-pitch*.4; p.xy=aJ.yz+rot2(p.xy-aJ.yz,a); n.xy=rot2(n.xy,a); float k=smoothstep(0.,.5,length(p.xy-aJ.yz)/max(.1,distance(aK.xy,aJ.yz))), w=(aStep.w+aLife.w*.6)*k; vec2 z=rot2(vec2(p.x-aJ.y,p.z),w); p.x=aJ.y+z.x; p.z=z.y; n.xz=rot2(n.xz,w); }
      if(part>8.5){ float l=distance(p.xy,aJ.yz), a=-(R*go*.9+fear*.35)*aK.x, w=(.30*sin(aLife.z*2.)*(1.-R*.6)+.20*sin(ph)*go)*min(1.,l*3.)*aK.y; p.xy=aJ.yz+rot2(p.xy-aJ.yz,a); vec2 z=rot2(vec2(p.x-aJ.y,p.z),w); p.x=aJ.y+z.x; p.z=z.y; }
      p.xy=C+rot2(p.xy-C,pitch)+vec2(0.,bob); n.xy=rot2(n.xy,pitch); }
    float up=smoothstep(.1*h,h,y0); p.z+=side*up+bend*p.x*abs(p.x)*.5*up*sign(p.x+1e-4);
    if(down>0.){ if(part>.5&&part<6.5) p.z+=down*max(0.,-z0)*1.5*smoothstep(0.,1.,(h-y0)/h); if(part>6.5&&part<8.5) p.z+=down*h*.10*smoothstep(0.,.8,length(p.xy-aJ.yz)/h); } }`);
export const TWO = () => material('2', `
  attribute vec4 aLeg; attribute vec3 aPart; // DriverBro's people: aLeg hip y, knee y. aPart 0 body, 1 thigh, 2 shin and shoe, 3 upper arm, 4 forearm, 7 head
  void move(inout vec3 p,inout vec3 n){ float S=aStep.y, R=aStep.z, ph=aStep.x, part=aPart.x, go=min(1.,S*5.), fear=aLife.x, wave=max(0.,aLife.y), Up=max(0.,-aLife.y), h=.86, sd=p.z<0.?-1.:1., off=sd>0.?0.:3.14159; vec3 q0=p;
    float bob=-(h-sqrt(max(h*h-S*S*.62,.1)))*(1.-R*.45)+go*mix(.016*cos(ph*2.+2.6),.050*cos(ph*2.+2.0),R)-aLife.w*.16-.08*Up-.012*(1.-go), side=(1.-R*.7)*go*.030*sin(ph-.6)+(1.-go)*.018*sin(aLife.z*.5), lean=-(R*go*.24+(1.-R)*go*.045+aLife.w*.35+Up*.36+fear*(1.-go)*.10), twist=go*mix(.11,.20,R)*cos(ph);
    vec2 C=vec2(0.,h);
    if(part>.5&&part<2.5){ vec3 f=footAt(ph+off,S,R,mix(.10,.30,R)*go+.28*Up*go+.0001); float seg=part<1.5?0.:q0.y<.10?2.:1.; legTo(p.xy,n.xy,seg,vec2(0.,h),vec2(.012,aLeg.y),vec2(0.,.075),vec2(0.,h+bob),vec2(f.x-R*go*.05,.075+f.y),1.,f.z); p.z+=side*smoothstep(.05,h,q0.y); }
    else { if(part>2.5&&part<4.5){ float s=cos(ph+off), up=max(wave*(sd>0.?1.:.25),fear*(.35+.65*R)); // arms swing against the legs, tucked in when running, thrown up in panic
        float elbow=mix(.22+.16*go*(1.-s),1.45+.35*s,R*go)+fear*.5*(1.-up)+up*(.45+.35*sin(aLife.z*4.+sd)), shoulder=-s*go*mix(.42,.85,R)-.06+R*go*.12, high=2.35+.28*sin(aLife.z*4.+sd*1.4); shoulder=mix(mix(shoulder,high,up*.85),1.0-.50*s,Up); elbow=mix(elbow,.40,Up);
        if(part>3.5){ p.xy=vec2(0.,1.1)+rot2(p.xy-vec2(0.,1.1),elbow); n.xy=rot2(n.xy,elbow); } p.xy=vec2(0.,1.4)+rot2(p.xy-vec2(0.,1.4),shoulder); n.xy=rot2(n.xy,shoulder);
        float o=sd*(.09+R*go*.10+up*.28+fear*.10); vec2 z=rot2(vec2(p.y-1.4,p.z-sd*.205),-o); p.y=1.4+z.x; p.z=sd*.205+z.y; }
      if(part>6.5){ float w=aStep.w-twist*.0, a=-lean*.75+.03*sin(ph*2.)*go; p.xy=vec2(0.,1.52)+rot2(p.xy-vec2(0.,1.52),a); n.xy=rot2(n.xy,a); p.xz=rot2(p.xz,w); n.xz=rot2(n.xz,w); }
      else if(part<.5){ float b=1.+.022*sin(aLife.z)*smoothstep(1.,1.35,p.y)*(1.+fear); p.x*=b; }
      float w=twist*smoothstep(.85,1.4,q0.y)-twist*.45*(1.-smoothstep(.85,1.1,q0.y)); if(part<6.5){ p.xz=rot2(p.xz,w); n.xz=rot2(n.xz,w); }
      if(part<.5&&q0.y<.82){ float k=(.82-q0.y)/.4; p.x+=k*S*.55*cos(ph)*sd*.6; } // the hem of a robe goes with the legs
      p.xy=C+rot2(p.xy-C,lean)+vec2(0.,bob); n.xy=rot2(n.xy,lean); p.z+=side; } }`);
