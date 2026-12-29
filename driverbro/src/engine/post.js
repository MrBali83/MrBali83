import * as THREE from 'three';
import { U } from './uniforms.js';
// The picture after the picture: the scene is drawn into a high-range buffer, then contact shadows, reflections on wet ground,
// glow, heat haze and (as options) motion blur and depth of field are added in as few passes as a phone can take.
const VERT = 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }';
const VIEWPOS = `uniform sampler2D tDepth; uniform mat4 uPI; uniform mat4 uCW;
vec3 viewAt(vec2 u){ float z=texture2D(tDepth,u).r*2.-1.; vec2 q=u*2.-1.; return vec3(uPI[0][0]*q.x+uPI[3][0],uPI[1][1]*q.y+uPI[3][1],uPI[3][2])/(uPI[2][3]*z+uPI[3][3]); } // a perspective camera only: most of its matrix is zero
float zAt(vec2 u){ return uPI[3][2]/(uPI[2][3]*(texture2D(tDepth,u).r*2.-1.)+uPI[3][3]); }`;
const SAFE = 'vec3 safe(vec3 c){ return clamp(c,vec3(0.),vec3(24.)); }';
export class Post {
  constructor(R, shape) { // shape: the same one the ground uses. Its optional `mirror` is GLSL for where wet asphalt lies, 0 to 1, from g (place), d (metres from the sea)
    this.R = R; this.w = this.h = 0; this.on = 0; this.dead = false; this.prev = new THREE.Matrix4(); this.vp = new THREE.Matrix4(); this.fresh = true; this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.quad); this.c = new THREE.Camera(); this.M = new THREE.Matrix4();
    const mk = (fragmentShader, uniforms, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false }), v = value => ({ value }), I = this.I = { tDepth: v(null), uPI: v(new THREE.Matrix4()), uCW: v(new THREE.Matrix4()), uP4: v(new THREE.Matrix4()), uPx: v(new THREE.Vector2()) };
    // contact shadows, half size: how much of the space just above each point is filled
    this.ao = mk(`${VIEWPOS} uniform mat4 uP4; uniform vec2 uPx; varying vec2 vU;
      void main(){ vec2 o0=vU+uPx*.5; vec3 p=viewAt(o0); float z=-p.z; if(z>95.){ gl_FragColor=vec4(1.); return; }
        vec3 a=viewAt(o0+vec2(uPx.x,0.))-p, b=p-viewAt(o0-vec2(uPx.x,0.)), c=viewAt(o0+vec2(0.,uPx.y))-p, d=p-viewAt(o0-vec2(0.,uPx.y)); vec3 dx=abs(a.z)<abs(b.z)?a:b, dy=abs(c.z)<abs(d.z)?c:d; vec3 n=normalize(cross(dx,dy)+vec3(0.,0.,1e-9));
        float rnd=(mod(floor(gl_FragCoord.x),4.)*5.+mod(floor(gl_FragCoord.y),4.)*7.)*.392699, rad=.85, px=min(rad*uP4[1][1]*.5/z,.16), o=0.;
        for(int i=0;i<9;i++){ float f=(float(i)+.5)/9., t=rnd+float(i)*2.39996; vec2 q=o0+vec2(cos(t)*uPx.x/uPx.y,sin(t))*px*sqrt(f); vec3 s=viewAt(q)-p; float l2=dot(s,s), k=max(dot(s,n)-.02-.0016*z,0.)/sqrt(l2+.0004); o+=k*max(0.,1.-l2/(rad*rad)); }
        gl_FragColor=vec4(vec3(mix(clamp(1.-o*.30,.0,1.),1.,smoothstep(60.,95.,z))),1.); }`, { ...I });
    // fog with depth, a third of the size: walks along each line of sight and asks at every step how thick the mist is there and whether the sun reaches it.
    // What stands between the sun and the mist cuts dark lanes into it, so light falls in shafts between houses and leaves
    this.fogM = mk(`${VIEWPOS} uniform highp sampler2DShadow tS; uniform sampler2D uNoise; uniform mat4 uSM; uniform vec3 uSunD,uSunF,uAmb,uCar; uniform vec4 uHead; uniform vec4 uFog; uniform vec2 uOff; uniform float uTime,uHasS; varying vec2 vU; /* uFog: thickness, height, how patchy, how far */
      void main(){ vec3 p=viewAt(vU), o=uCW[3].xyz, d=(uCW*vec4(p,0.)).xyz; float len=length(d); d/=max(len,.001); float end=min(len,uFog.w); vec2 cell=mod(floor(gl_FragCoord.xy),3.); float jit=(mod(cell.x*4.+cell.y*7.,9.)+.5)/9.; // nine starts, evened out by fogB
        float s=max(dot(d,uSunD),0.), s4=s*s; s4*=s4; float ph=.36+.85*s*s+2.4*s4*s4; vec3 sum=vec3(0.); float T=1., t0=0.;
        for(int i=0;i<STEPS;i++){ float a=(float(i)+1.)/float(STEPS), t1=end*a*(.25+.75*a), dt=t1-t0, t=t0+dt*jit; t0=t1; vec3 q=o+d*t; vec2 w=q.xz+uOff; // short steps near the eye, long ones far away
          float h=max(q.y-uCar.y+1.5,0.), n=textureLod(uNoise,(w+vec2(uTime*1.3,uTime*.5))/64.+q.y*.021,0.).a*.6+textureLod(uNoise,(w.yx-vec2(uTime*.9,uTime*1.6))/21.3-q.y*.047,0.).r*.4;
          float D=uFog.x*exp(-h/uFog.y)*mix(1.,smoothstep(.34,.68,n)*2.1,uFog.z); if(D<1e-5) continue; float lit=1.;
          if(uHasS>.5){ vec3 c=(uSM*vec4(q,1.)).xyz; if(c.x>.01&&c.x<.99&&c.y>.01&&c.y<.99&&c.z<1.) lit=texture(tS,vec3(c.xy,c.z-.0012)); }
          vec3 L=uAmb+uSunF*lit*ph; if(uHead.w>0.){ vec2 r=q.xz-uCar.xz; float al=dot(r,uHead.xy)-1.6, ac=length(vec2(dot(r,vec2(-uHead.y,uHead.x)),(q.y-uCar.y-.70+max(al,0.)*.035)*2.1)); L+=vec3(1.,.86,.62)*uHead.w*1.9*smoothstep(0.,1.5,al)*exp(-max(al,0.)*.075)*exp(-pow(ac/(.75+max(al,0.)*.26),2.)); } // headlights draw cones
          float k=exp(-D*dt); sum+=L*T*(1.-k); T*=k; }
        gl_FragColor=vec4(sum,T); }`, { ...I, tS: v(null), uNoise: U.uNoise, uSM: v(new THREE.Matrix4()), uSunD: v(new THREE.Vector3(0, 1, 0)), uSunF: v(new THREE.Color()), uAmb: v(new THREE.Color()), uCar: U.uCar, uHead: U.uHead, uFog: v(new THREE.Vector4(0, 8, .7, 120)), uOff: U.uOff, uTime: U.uTime, uHasS: v(0) }, { STEPS: 12 });
    this.fogB = mk(`${VIEWPOS} uniform sampler2D tC; uniform vec2 uT; varying vec2 vU; void main(){ float z=-zAt(vU); vec4 s=vec4(0.); float w=0.; for(int i=0;i<9;i++){ vec2 q=vU+vec2(float(i%3)-1.,float(i/3)-1.)*uT; float k=1./(.02+abs(-zAt(q)-z)/z); s+=texture2D(tC,q)*k; w+=k; } gl_FragColor=s/w; }`, { ...I, tC: v(null), uT: v(new THREE.Vector2()) });
    // glow: keep what is brighter than paper white, then blur by halving and doubling
    this.lift = mk(`${SAFE} uniform sampler2D tC; uniform vec2 uT; uniform float uMin; varying vec2 vU; void main(){ vec3 s=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(i==0||i==3?-1.:1.,i<2?-1.:1.); vec3 c=min(safe(texture2D(tC,vU+o*uT).rgb),vec3(9.)); float l=max(c.r,max(c.g,c.b)); s+=c*max(0.,l-uMin)/max(l,.001)/(1.+l*.35); } gl_FragColor=vec4(s*.25,1.); }`, { tC: v(null), uT: v(new THREE.Vector2()), uMin: v(1) });
    this.down = mk(`uniform sampler2D tC; uniform vec2 uT; varying vec2 vU; void main(){ vec3 s=texture2D(tC,vU).rgb*4.; for(int i=0;i<4;i++) s+=texture2D(tC,vU+vec2(i==0||i==3?-1.:1.,i<2?-1.:1.)*uT).rgb; gl_FragColor=vec4(s/8.,1.); }`, { tC: v(null), uT: v(new THREE.Vector2()) });
    this.up = mk(`uniform sampler2D tC; uniform sampler2D tB; uniform vec2 uT; varying vec2 vU; void main(){ vec3 s=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(i==0||i==3?-1.:1.,i<2?-1.:1.); s+=texture2D(tC,vU+o*uT).rgb*2.; s+=texture2D(tC,vU+(i==0?vec2(-2.,0.):i==1?vec2(2.,0.):i==2?vec2(0.,-2.):vec2(0.,2.))*uT).rgb; } gl_FragColor=vec4(s/12.*.75+texture2D(tB,vU).rgb,1.); }`, { tC: v(null), tB: v(null), uT: v(new THREE.Vector2()) });
    // an eye that gets used to the light: one single pixel that slowly follows how bright the picture is
    this.eye = mk(`${SAFE} uniform sampler2D tC,tP; uniform float uK; void main(){ float s=0.; for(int i=0;i<36;i++){ vec2 q=(vec2(float(i%6),float(i/6))+.5)/6.; vec3 c=safe(texture2D(tC,q).rgb); s+=log(max(dot(c,vec3(.3,.59,.11)),.004)); } float now=clamp(s/36.,-6.,3.), was=texture2D(tP,vec2(.5)).r; gl_FragColor=vec4(mix(clamp(was,-6.,3.),now,uK),0.,0.,1.); }`, { tC: v(null), tP: v(null), uK: v(1) });
    const share = { ...shape.uniforms }; for (const k of ['uOff', 'uTime', 'uNoise', 'uWet', 'uCar']) share[k] = U[k];
    this.mix = mk(`${VIEWPOS} uniform vec2 uOff; uniform float uTime; ${shape.glsl} ${SAFE}
      uniform sampler2D tC,tA,tG,tF,tE,uNoise; uniform float uFilm,uEdge; uniform vec2 uFpx; uniform mat4 uP4,uPrev; uniform vec2 uPx; uniform vec3 uCar; uniform vec4 uBox; uniform vec3 uAir,uSunD; uniform float uWet,uGlow,uHeat,uExp,uBlur,uFocus,uOpen,uRefl,uSharp; varying vec2 vU;
      vec3 neutral(vec3 c){ c*=uExp; float x=min(c.r,min(c.g,c.b)), o=x<.08?x-6.25*x*x:.04; c-=o; float p=max(c.r,max(c.g,c.b)); if(p<.76) return c; float d=.24, np=1.-d*d/(p+d-.76); c*=np/p; return mix(c,vec3(np),1.-1./(.15*(p-np)+1.)); }
      vec3 srgb(vec3 c){ c=clamp(c,0.,1.); return mix(1.055*pow(max(c,vec3(1e-5)),vec3(.41666))-.055,c*12.92,vec3(lessThanEqual(c,vec3(.0031308)))); }
      void main(){ vec2 u=vU; vec3 p=viewAt(u); float z=-p.z;
        if(uHeat>.01&&z>45.){ float k=uHeat*smoothstep(45.,130.,z); vec2 n=texture2D(uNoise,vec2(u.x*3.1,u.y*7.-uTime*.35)).ga-.5; vec2 q=u+n*vec2(.0032,.0050)*k; if(-zAt(q)>42.) u=q; } // hot air over the sand
        vec3 c=safe(texture2D(tC,u).rgb);
        { // the scene is drawn a little smaller than the screen: bring the fine detail back, never brighter or darker than what is next to it
          vec3 a=safe(texture2D(tC,u+vec2(uPx.x,0.)).rgb), b=safe(texture2D(tC,u-vec2(uPx.x,0.)).rgb), e=safe(texture2D(tC,u+vec2(0.,uPx.y)).rgb), f=safe(texture2D(tC,u-vec2(0.,uPx.y)).rgb); vec3 lo=min(c,min(min(a,b),min(e,f))), hi=max(c,max(max(a,b),max(e,f))); c=clamp(c+(c-(a+b+e+f)*.25)*uSharp,lo,hi);
          if(uEdge>.01){ // stair steps: where the light changes sharply, blend along the edge instead of sharpening it
            vec3 W=vec3(.3,.59,.11); vec3 k0=safe(texture2D(tC,u).rgb); float l0=dot(k0,W), la=dot(a,W), lb=dot(b,W), le=dot(e,W), lf=dot(f,W); l0/=1.+l0; la/=1.+la; lb/=1.+lb; le/=1.+le; lf/=1.+lf; float mx=max(l0,max(max(la,lb),max(le,lf))), mn=min(l0,min(min(la,lb),min(le,lf))), ct=mx-mn; float g0=smoothstep(.06,.16,ct/max(mx,.08));
            if(g0>.01){ vec2 g=vec2(la-lb,le-lf), dr=normalize(vec2(-g.y,g.x)+vec2(1e-5))*uPx; vec3 s=safe(texture2D(tC,u+dr*.7).rgb)+safe(texture2D(tC,u-dr*.7).rgb), s2=safe(texture2D(tC,u+dr*1.9).rgb)+safe(texture2D(tC,u-dr*1.9).rgb); c=mix(c,(k0+s*1.2+s2*.55)/4.5,g0*uEdge*.85); } } }
        #ifdef AO
        { vec2 h=uPx*2.; float a=0.,w=0.; for(int i=0;i<4;i++){ vec2 q=u+vec2(i==0||i==3?-1.:1.,i<2?-1.:1.)*h; float k=1./(.04+abs(-zAt(q)-z)); a+=texture2D(tA,q).r*k; w+=k; } a/=w; float l=dot(c,vec3(.3,.6,.1)); c*=mix(a,1.,smoothstep(1.2,3.,l)); }
        #endif
        vec3 wp=(uCW*vec4(p,1.)).xyz;
        #ifdef REFL
        if(uRefl>.01&&z<90.){ // mirror what is on screen in puddles, wet asphalt and the wet edge of the sea
          vec2 g=wp.xz; float d=inlandL(g); if(d<3.6||uWet>.02){ vec2 w=g+uOff; vec4 n1=texture2D(uNoise,w/256.),n2=texture2D(uNoise,w/32.),r=texture2D(uNoise,(w+uTime*vec2(.6,.35))/9.);
            float pud=uWet*smoothstep(.50,.62,n1.a*.55+n2.r*.45), sea=1.-smoothstep(-.5,1.5,d), m=max(max(pud,uWet*.42*clamp(${shape.mirror || '0.'},0.,1.)),max(sea*.7,.5*(1.-smoothstep(0.,3.5,d))));
          if(m>.03){ float hgt=max(heightL(g),-.02), near=1.-smoothstep(.05,.16,abs(wp.y-hgt)-.36*smoothstep(0.,14.,-d)); if(near>0.){ // what can shine is looked up first, the height of the land only there
              vec3 V=normalize(p), N=normalize((vec4(normalize(vec3((r.r-.5)*mix(.06,.35,sea),1.,(r.g-.5)*mix(.06,.35,sea))),0.)*uCW).xyz), D=reflect(V,N); float fr=1.-max(dot(-V,N),0.); fr=.06+.94*fr*fr*fr;
              float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), t=.12+.25*jit, ds=.32, hit=0.; vec2 hu=u; for(int i=0;i<13;i++){ vec3 s=p+D*t; vec4 e=uP4*vec4(s,1.); vec2 su=e.xy/e.w*.5+.5; if(su.x<0.||su.x>1.||su.y<0.||su.y>1.||s.z>-1.) break; float dz=zAt(su)-s.z; if(dz>0.){ if(dz<ds*1.6+.25){ hit=1.; float lo=t-ds, hi=t; for(int j=0;j<6;j++){ float md=(lo+hi)*.5; vec3 b=p+D*md; vec4 g2=uP4*vec4(b,1.); vec2 v2=g2.xy/g2.w*.5+.5; if(zAt(v2)>b.z){ hi=md; su=v2; } else lo=md; } hu=su; if(abs(zAt(su)-(p+D*hi).z)>.22+.012*z) hit=0.; } break; } t+=ds; ds*=1.36; }
              if(hit>0.){ vec2 e=smoothstep(vec2(0.),vec2(.08),hu)*smoothstep(vec2(0.),vec2(.08),1.-hu); vec2 bl=vec2(uPx.x/uPx.y,1.9)*.0062*(1.-min(1.,pud+max(0.,sea-.6)))*min(1.,3.2/z)*(1.+t*2.2); vec3 mc=min(safe(texture2D(tC,hu).rgb),vec3(4.)); if(bl.y>.001){ mc*=.24; for(int i=0;i<6;i++){ float an=(float(i)+jit)*1.0472; mc+=min(safe(texture2D(tC,hu+vec2(cos(an),sin(an))*bl*(i%2==0?1.:.5)).rgb),vec3(4.))*.1267; } } // wet sand is no mirror: it blurs what it shows
              c=mix(c,mc,clamp(m*fr*2.1,0.,.72)*e.x*e.y*near*uRefl*(1.-smoothstep(60.,90.,z))); } } } } }
        #endif
        if(uAir.r>.004){ vec3 dr=wp-uCW[3].xyz; dr/=max(length(dr),.01); float s=max(dot(dr,uSunD),0.); s*=s; c+=uAir*(.12*s+.88*s*s*s)*(1.-exp(-max(z-9.,0.)*.011))*exp(-max(dr.y,0.)*7.); } // dust in the air lights up towards the sun
        #ifdef FOG
        { vec2 f=u/uFpx-.5, b=floor(f), r=f-b; vec4 s=vec4(0.); float w=0.; for(int i=0;i<4;i++){ vec2 o=vec2(i&1,i>>1), q=(b+o+.5)*uFpx; float k=mix(1.-r.x,r.x,o.x)*mix(1.-r.y,r.y,o.y)/(.03+abs(-zAt(q)-z)/z)+1e-4; s+=texture2D(tF,q)*k; w+=k; } s/=w; c=c*s.a+s.rgb; }
        #endif
        #ifdef BLUR
        if(uBlur>.01){ vec3 r=wp-uCar; vec2 q=vec2(dot(r.xz,uBox.xy),dot(r.xz,vec2(-uBox.y,uBox.x))); if(abs(q.x)>uBox.z||abs(q.y)>uBox.w){ vec4 o=uPrev*vec4(wp,1.); vec2 mv=(u-(o.xy/o.w*.5+.5))*uBlur; float l=length(mv); mv*=min(1.,.045/max(l,1e-5)); if(l>.0012){ vec3 s=c; float n=1.; for(int i=1;i<7;i++){ vec2 a=u-mv*(float(i)/6.); vec3 rr=(uCW*vec4(viewAt(a),1.)).xyz-uCar; vec2 b=vec2(dot(rr.xz,uBox.xy),dot(rr.xz,vec2(-uBox.y,uBox.x))); if(abs(b.x)<uBox.z&&abs(b.y)<uBox.w) continue; s+=safe(texture2D(tC,a).rgb); n+=1.; } c=s/n; } } }
        #endif
        #ifdef LENS
        if(uOpen>.01){ float co=clamp(abs(1./uFocus-1./max(z,.5))*uFocus*uOpen*1.6-uOpen*.22,0.,1.)*uOpen; if(co>.02){ vec3 s=c; float n=1.; vec2 a=vec2(uPx.x/uPx.y,1.)*.0125*co; for(int i=0;i<14;i++){ float f=sqrt((float(i)+.7)/14.), t=float(i)*2.39996; vec2 q=u+vec2(cos(t),sin(t))*f*a; float zz=-zAt(q), k=zz<uFocus*.97&&z>uFocus?.04:clamp(abs(1./uFocus-1./max(zz,.5))*uFocus*uOpen*4.,.05,1.); s+=safe(texture2D(tC,q).rgb)*k; n+=k; } c=s/n; } }
        #endif
        c+=safe(texture2D(tG,vU).rgb)*uGlow;
        if(uFilm>.01){ float ev=clamp(-1.15-texture2D(tE,vec2(.5)).r,-1.2,1.4); c*=exp(ev*.30*uFilm); }
        c=srgb(neutral(c)); { float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.03); c+=(c*c*(3.-2.*c)-c)*.20; c+=mix(vec3(-.012,.002,.024),vec3(.008,.005,-.006),smoothstep(.12,.72,l)); } // cool shadows, warm light
        if(uFilm>.01){ float l=dot(c,vec3(.3,.59,.11)); vec2 e=(vU-.5)*vec2(1.,.9); c*=1.-uFilm*.30*smoothstep(.16,.55,dot(e,e)); c=mix(c,c*mix(vec3(.93,.99,1.08),vec3(1.05,1.005,.94),smoothstep(.15,.75,l)),uFilm); c=mix(vec3(l),c,1.+.06*uFilm); } // film: darker corners, teal in the shade, gold in the light
        gl_FragColor=vec4(c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5)-.5)/255.,1.); }`,
      { ...I, ...share, tC: v(null), tA: v(null), tG: v(null), tF: v(null), tE: v(null), uFilm: v(0), uEdge: v(0), uFpx: v(new THREE.Vector2()), uPrev: v(new THREE.Matrix4()), uBox: v(new THREE.Vector4(1, 0, 3, 1.5)), uGlow: v(.5), uHeat: v(0), uExp: v(1), uBlur: v(0), uFocus: v(8), uOpen: v(0), uRefl: v(0), uSharp: v(.9), uAir: v(new THREE.Color(0)), uSunD: v(new THREE.Vector3(0, 1, 0)) });
  }
  // level 1: glow and haze; level 2: also contact shadows and reflections
  // k: size of the 3D picture against the screen
  size(w, h, level, k = 1, fine = false) { // fine: four samples for every edge also on sharp screens
    w = Math.round(w * k); h = Math.round(h * k);
    if (this.dead || !level) { this.on = 0; this.free(); return; } if (this.w === w && this.h === h && this.on === level && this.fine === fine) return; this.fine = fine; this.free(); this.w = w; this.h = h; this.on = level; const T = (a, b, o = {}) => new THREE.WebGLRenderTarget(Math.max(2, a | 0), Math.max(2, b | 0), { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, ...o });
    this.a = T(w, h, { samples: !fine && (window.devicePixelRatio || 1) > 2 ? 2 : 4, depthBuffer: true }); this.a.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.ot = level > 1 ? T(w / 2, h / 2, { type: THREE.UnsignedByteType }) : null; const small = this.R.extensions.has('EXT_color_buffer_float') ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } : {}; /* the glow needs no alpha: half the memory traffic */ this.g = []; for (let i = 0, d = 4; i < 4; i++, d *= 2) this.g.push(T(w / d, h / d, small)); this.u = this.g.slice(0, 3).map(t => T(t.width, t.height, small)); this.f = null; this.fresh = true; this.seen = 0;
  }
  free() { for (const t of [this.a, this.ot, ...(this.g || []), ...(this.u || [])]) if (t) { if (t.depthTexture) t.depthTexture.dispose(); t.dispose(); } if (this.e) { this.e.forEach(t => t.dispose()); this.e = null; } if (this.f) { this.f.dispose(); this.f0.dispose(); this.f = this.f0 = null; } this.a = this.ot = null; this.g = this.u = null; this.w = this.h = 0; }
  pass(m, to) { this.quad.material = m; this.R.setRenderTarget(to); this.R.render(this.s, this.c); }
  // o: heat, blur, focus, open (lens), refl, glow, night, box [fx, fz, half length, half width], shift [dx, dz] when the floating origin moved
  // fog (optional): { thick, high, patchy, far, sun: the DirectionalLight, light: colour of the sunlit mist, dark: colour of the mist in the shade }
  render(scene, cam, o) {
    const R = this.R, I = this.I, auto = R.shadowMap.autoUpdate; R.setRenderTarget(this.a); R.render(scene, cam);
    I.tDepth.value = this.a.depthTexture; I.uPI.value.copy(cam.projectionMatrixInverse); I.uCW.value.copy(cam.matrixWorld); I.uP4.value.copy(cam.projectionMatrix); I.uPx.value.set(1 / this.w, 1 / this.h); R.shadowMap.autoUpdate = false;
    const ao = this.ot && o.ao !== false; if (ao) this.pass(this.ao, this.ot); const px = t => [1 / t.width, 1 / t.height];
    this.lift.uniforms.tC.value = this.a.texture; this.lift.uniforms.uT.value.set(1 / this.w, 1 / this.h); this.lift.uniforms.uMin.value = 1.02 - .32 * o.night; this.pass(this.lift, this.g[0]);
    for (let i = 1; i < 4; i++) { this.down.uniforms.tC.value = this.g[i - 1].texture; this.down.uniforms.uT.value.set(...px(this.g[i - 1])); this.pass(this.down, this.g[i]); }
    const fog = o.fog && o.fog.thick > 1e-4 ? o.fog : null; if (fog) this.mist(fog);
    let last = this.g[3]; for (let i = 2; i >= 0; i--) { const q = this.up.uniforms; q.tC.value = last.texture; q.uT.value.set(...px(last)).multiplyScalar(.5); q.tB.value = this.g[i].texture; this.pass(this.up, this.u[i]); last = this.u[i]; }
    const m = this.mix, q = m.uniforms, D = {}; if (ao) D.AO = 1; if (this.ot && o.refl > .01) D.REFL = 1; if (fog) D.FOG = 1; if (o.blur > 0) D.BLUR = 1; if (o.open > .01) D.LENS = 1; const key = Object.keys(D).join(); if (key !== this.key) { this.key = key; m.defines = D; m.needsUpdate = true; }
    this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); q.uPrev.value.copy(this.fresh || o.cut ? this.vp : this.prev); if (o.shift && (o.shift[0] || o.shift[1])) q.uPrev.value.multiply(this.M.makeTranslation(-o.shift[0], 0, -o.shift[1])); this.fresh = false;
    q.tC.value = this.a.texture; q.tA.value = this.ot && this.ot.texture; q.tG.value = last.texture; if (fog) { q.tF.value = this.f.texture; q.uFpx.value.set(1 / this.f.width, 1 / this.f.height); } q.uExp.value = R.toneMappingExposure; q.uEdge.value = o.edge || 0; q.uFilm.value = o.film || 0; if (o.film) q.tE.value = this.adapt(o.dt); q.uHeat.value = o.heat; q.uBlur.value = o.blur; q.uFocus.value = o.focus; q.uOpen.value = o.open; q.uRefl.value = o.refl; q.uGlow.value = o.glow; q.uBox.value.set(...o.box); q.uSunD.value.copy(U.uSun.value).normalize(); q.uAir.value.copy(U.uSunC.value).multiplyScalar((o.air ?? 0) * (1 - U.uNight.value) * (1 - U.uCov.value));
    this.pass(m, null); this.prev.copy(this.vp); R.shadowMap.autoUpdate = auto; if (this.seen < 3 && ++this.seen === 3 && !(this.sure >= this.on)) { this.check(m); this.sure = this.on; } /* once, and again only for more effects: reading a picture back stops the game for a moment */
  }
  adapt(dt = 1 / 60) { // dark to bright takes about a second, like a real eye. The first picture starts at the right brightness
    const first = !this.e; if (first) this.e = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })); const [was, now] = this.e, q = this.eye.uniforms; q.tC.value = this.a.texture; q.tP.value = was.texture; q.uK.value = first ? 1 : 1 - Math.exp(-Math.min(.1, dt) * 1.5); this.pass(this.eye, now); this.e = [now, was]; return now.texture;
  }
  mist(f) {
    if (!this.f) [this.f, this.f0] = [0, 1].map(() => new THREE.WebGLRenderTarget(Math.ceil(this.w / 3), Math.ceil(this.h / 3), { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false })); const m = this.fogM, q = m.uniforms, n = 12, sh = f.sun && f.sun.shadow, map = sh && this.R.shadowMap.enabled && sh.map && sh.map.depthTexture; if (m.defines.STEPS !== n) { m.defines.STEPS = n; m.needsUpdate = true; }
    if (!map && !this.noS) { this.noS = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType); this.noS.compareFunction = THREE.LessEqualCompare; this.noS.needsUpdate = true; } q.tS.value = map || this.noS; q.uHasS.value = map ? 1 : 0; if (map) q.uSM.value.copy(sh.matrix); q.uSunD.value.copy(U.uSun.value).normalize(); q.uSunF.value.copy(f.light); q.uAmb.value.copy(f.dark); q.uFog.value.set(f.thick, f.high, f.patchy, f.far); this.pass(m, this.f0); this.fogB.uniforms.tC.value = this.f0.texture; this.fogB.uniforms.uT.value.set(1 / this.f.width, 1 / this.f.height); this.pass(this.fogB, this.f);
  }
  warm(blur, fog) { // builds every version of the last pass ahead of time: it is the biggest shader, and switching to a new version would stop the picture
    if (!this.on || !this.a) return; const m = this.mix; if (fog) this.mist(fog); for (let i = 0; i < 32; i++) { const D = {}; if (i & 8 && !fog || i & 16 && !this.ot || i & 4 && !blur) continue; /* also without the fog and the dark corners: they may rest while driving */ const ao = this.ot && !(i & 16); if (ao) D.AO = 1; if (ao && i & 1) D.REFL = 1; if (fog && !(i & 8)) D.FOG = 1; /* the same order as in render(): three.js takes another order for another shader and would build it again */ if (i & 4) D.BLUR = 1; if (i & 2) D.LENS = 1; m.defines = D; m.needsUpdate = true; this.pass(m, null); } this.key = null; // to the screen itself, because the colours of a texture need another version
  }
  // some phones cannot do all of this: if the result is black, go back to the plain picture for good
  check(m) { const n = 24, t = new THREE.WebGLRenderTarget(n, n, { depthBuffer: false }), a = new Uint8Array(n * n * 4), R = this.R; this.pass(m, t); R.readRenderTargetPixels(t, 0, 0, n, n, a); R.setRenderTarget(null); t.dispose(); let k = 0; for (let i = 0; i < a.length; i += 4) if (a[i] + a[i + 1] + a[i + 2] > 2) k++; if (k < n * n * .5 || R.getContext().isContextLost()) { this.dead = true; this.why = `black ${Math.round(100 - k / n / n * 100)}%`; this.size(0, 0, 0); this.onDead && this.onDead(this.why); } }
}
