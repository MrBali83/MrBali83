// The ground of the scrapyard, once for the wheels (JavaScript) and once for the picture (GLSL). Both must stay the same.
const S = Math.sin; export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const HALF = 88, ROUND = 14; // the fence runs 88 m from the middle, with round corners
export const PIT = { r: 14, R: 33, deep: 3.4 }, RING = { r: 40.5, w: 5 }; // the hole in the middle, and the road round it
export const BASES = [[-60, -60], [60, -60], [60, 60], [-60, 60]].map(([x, z], i) => ({ i, x, z, a: Math.atan2(-z, -x) })); // one garage in each corner, its front door looks to the middle
export const TEAM = ['#ffb21e', '#2f8fff', '#ff3b2f', '#35c04a'], TEAMS = ['Yellow', 'Blue', 'Red', 'Green'];
export const MOUNDS = [[66, -13, 16, 13, 2.6], [67, 20, 14, 11, 1.9]]; // gravel hills in the east: middle, half sizes, height
export const NORTH = { x: 0, z: -66, hx: 43, hz: 17 }, SOUTH = { x: 0, z: 67, hx: 31, hz: 17 }; // concrete: the container yard and the press hall
export const edge = (x, z) => { const a = Math.max(0, Math.abs(x) - HALF + ROUND), b = Math.max(0, Math.abs(z) - HALF + ROUND); return ROUND - Math.sqrt(a * a + b * b); }; // metres to the fence near it, 14 anywhere inside
const mound = (x, z, [a, b, p, q, h]) => { const u = (x - a) / p, v = (z - b) / q, d = u * u + v * v; return h * (1 - smooth(.08, 1, d)); };
export const height = (x, z) => {
  const r = Math.sqrt(x * x + z * z); let h = r < PIT.R ? -PIT.deep * (1 - smooth(PIT.r, PIT.R, r)) : 0; if (x > 45) for (const m of MOUNDS) h += mound(x, z, m);
  const w = smooth(47, 58, Math.abs(x)) * (1 - smooth(38, 48, Math.abs(z))); if (w > 0) h += w * .16 * S(x * .33 + 1) * S(z * .27);
  const o = -edge(x, z); if (o > 0) h += smooth(1, 20, o) * (6.4 + 2.2 * S(x * .13 + 1) + 1.9 * S(z * .11) + 1.3 * S((x + z) * .31)); return h;
};
export const inland = () => 60; // there is no sea here
/* what a place is made of, for tyres, dust and sound */
const lane = (x, z) => { const a = Math.abs(x), b = Math.abs(z), u = (a + b) * .70711, v = Math.abs(a - b) * .70711; return u > 38 && u < 104 ? v - (u > 73 ? 10 : 4.2) : 9; }; // the road from the ring to a garage, and the concrete round it
const rect = (x, z, o) => Math.max(Math.abs(x - o.x) - o.hx, Math.abs(z - o.z) - o.hz);
export const paved = (x, z) => Math.abs(Math.sqrt(x * x + z * z) - RING.r) < RING.w || lane(x, z) < 0 || rect(x, z, NORTH) < 0 || rect(x, z, SOUTH) < 0;
export const OIL = [[-14, 6, 3.2], [9, -11, 2.6], [29, 32, 2.2], [-36, -19, 2.4], [-70, 24, 3], [16, 66, 2.6], [-22, -58, 2.2], [36, 51, 2]]; // slippery
export const oily = (x, z) => { for (const [a, b, r] of OIL) { const u = x - a, v = z - b; if (u * u + v * v < r * r * .8) return true; } return false; };
export const soil = (x, z) => oily(x, z) ? 'oil' : paved(x, z) ? 'road' : 'gravel';

const V = l => `vec4(${l.map(v => v.toFixed(2)).join(',')})`, F = v => v.toFixed(2), C = h => { const n = parseInt(h.slice(1), 16); return `vec3(${[n >> 16, n >> 8 & 255, n & 255].map(v => ((v / 255) ** 2.2).toFixed(3)).join(',')})`; };
export const SHAPE = {
  uniforms: {}, ripples: 0,
  glsl: `float gOily; float inlandL(vec2 p){ return 60.; } vec2 tideL(vec2 p){ return vec2(0.); }
    float edgeL(vec2 p){ return ${F(ROUND)}-length(max(abs(p)-${F(HALF - ROUND)},0.)); }
    float moundL(vec2 p,vec4 m,float h){ vec2 q=(p-m.xy)/m.zw; return h*(1.-smoothstep(.08,1.,dot(q,q))); }
    float heightL(vec2 p){ float h=-${F(PIT.deep)}*(1.-smoothstep(${F(PIT.r)},${F(PIT.R)},length(p)));
      if(p.x>45.){ ${MOUNDS.map(m => `h+=moundL(p,${V(m.slice(0, 4))},${F(m[4])});`).join(' ')} }
      h+=smoothstep(47.,58.,abs(p.x))*(1.-smoothstep(38.,48.,abs(p.y)))*.16*sin(p.x*.33+1.)*sin(p.y*.27);
      float o=-edgeL(p); if(o>0.) h+=smoothstep(1.,20.,o)*(6.4+2.2*sin(p.x*.13+1.)+1.9*sin(p.y*.11)+1.3*sin((p.x+p.y)*.31)); return h; }
    float rectL(vec2 p,vec4 o){ vec2 q=abs(p-o.xy)-o.zw; return max(q.x,q.y); }
    vec4 junkL(vec2 q,vec4 n,float s,float w){ vec2 c=floor(q), f=fract(q)-.5; vec2 h2=fract(sin(vec2(dot(c,vec2(127.1,311.7)),dot(c,vec2(269.5,183.3)))+s)*43758.5); float h=h2.x, k=fract(h*17.3), a=h2.y*6.28; f-=(h2-.5)*.35; f=vec2(f.x*cos(a)-f.y*sin(a),f.x*sin(a)+f.y*cos(a)); // one bit of metal in every square, lying in any direction, long or short
      vec2 z=vec2(.18+.24*k,.07+.20*h2.y); float on=smoothstep(w,-w,abs(f.x)-z.x)*smoothstep(w,-w,abs(f.y)-z.y)*step(.22,k); vec3 m=k<.55?vec3(.20,.080,.032):k<.70?vec3(.24,.24,.23):k<.78?vec3(.085,.15,.21):k<.84?vec3(.30,.075,.045):k<.90?vec3(.34,.25,.075):vec3(.40,.385,.35); return vec4(m*(.45+.95*h)*(.75+.5*n.g),on); }`,
  // rust-coloured dirt with gravel and trodden-in metal; heaps of scrap outside the fence
  land: `{ float g=smoothstep(.36,.66,n1.r*.5+n2.g*.5), e=edgeL(vL); vec3 dirt=mix(vec3(.30,.205,.135),vec3(.205,.135,.090),n2.r), rust=mix(vec3(.30,.135,.060),vec3(.20,.085,.042),n3.g), stone=mix(vec3(.29,.265,.235),vec3(.20,.18,.16),gr.g);
      sand=mix(dirt,rust,g*.62); sand=mix(sand,stone,smoothstep(.50,.68,n2.a*.55+n3.r*.45)*.75);
      float hill=vL.x>45.?smoothstep(.15,.9,vH):0.; sand=mix(sand,mix(vec3(.34,.29,.23),vec3(.23,.19,.15),gr.b),hill*.85);
      sand*=1.+.55*(gr.g-.5)+.35*(gr.b-.5);
      { vec4 j=junkL(w*2.6,n3,3.,.03+4.*fp); sand=mix(sand,j.rgb*1.25,j.a*(1.-hill)*step(.63,n2.b*.6+n1.g*.4)*.85); } // splinters of metal, in patches
      sand=mix(sand,vec3(.075,.058,.045),.55*smoothstep(.60,.76,n2.a*.4+n1.a*.6)); // old oil in the ground
      { float r=length(vL), down=1.-smoothstep(17.,31.5,r); float way=.5+.5*sin(atan(vL.y,vL.x)*46.+9.*n2.r); /* the pit: the earth gets darker further down, water has cut grooves into its sides */ float side=smoothstep(18.,22.,r)*(1.-smoothstep(27.,30.5,r)); sand*=mix(1.,.56,down); sand=mix(sand,vec3(.155,.075,.040)*(.7+.7*gr.g),side*(.30+.35*way*smoothstep(.35,.6,n2.g))); }
      if(e<1.5){ float o=smoothstep(1.5,-1.,e); vec3 heap=mix(vec3(.085,.045,.027),vec3(.165,.078,.038),n2.g)*(.6+.8*gr.g); vec4 j=junkL(w*.52+3.1,n2,1.,.02+.9*fp), j2=junkL(w.yx*.93+vec2(7.3,1.7),n3,2.,.02+1.6*fp), j3=junkL(w*1.9+vec2(2.1,5.),n3,4.,.02+3.*fp); heap=mix(heap,j.rgb,j.a); heap=mix(heap,j2.rgb,j2.a); heap=mix(heap,j3.rgb,j3.a*.9); heap*=.62+.75*n1.g; sand=mix(sand,heap,o); } }`,
  over: `{ gOily=0.; float r=length(vL); vec2 a=abs(vL); float u=(a.x+a.y)*.70711, v=(a.x-a.y)*.70711, av=abs(v);
      float lip=lineAt(r-31.1,.42); sand=mix(sand,mix(vec3(.05),vec3(.66,.46,.06),step(.5,fract(atan(vL.y,vL.x)*17.5+r*.35)))*(.7+.5*gr.g),lip*smoothstep(.34,.52,n3.a*.6+n2.g*.4)*.9); /* a worn stripe where the pit begins */
      float ring=abs(r-${F(RING.r)})-${F(RING.w)}, ln=max(av-4.2,max(38.-u,u-74.)), pad=max(av-10.,max(73.-u,u-104.)), slab=min(pad,min(rectL(vL,${V([NORTH.x, NORTH.z, NORTH.hx, NORTH.hz])}),rectL(vL,${V([SOUTH.x, SOUTH.z, SOUTH.hx, SOUTH.hz])})));
      float ragged=1.1*(n2.g-.5)+.7*(gr.r-.5), way=min(ring,ln)+ragged, conc=slab+.35*(gr.r-.5);
      if(way<.4&&conc>0.){ // worn asphalt: patches, cracks, tyre marks, a tired middle line
        float on=smoothstep(.35,-.15,way); vec3 tar=mix(vec3(.105,.098,.092),vec3(.155,.143,.130),n2.r)*(.80+.42*gr.g); float ck=min(abs(n2.a-.5),abs(n3.r-.52)); tar*=1.-.50*smoothstep(.0085,.002,ck)*smoothstep(.46,.60,n1.g);
        tar=mix(tar,vec3(.075,.070,.066),.65*step(.60,texture2D(uNoise,floor(w/3.1)/37.).b)*smoothstep(.1,.2,min(fract(w.x/3.1),fract(w.y/3.1)))); // mended squares
        float across=ln<ring?v:r-${F(RING.r)}, along=ln<ring?u:atan(vL.y,vL.x)*${F(RING.r)}; float dash=lineAt(across,.09)*step(.42,fract(along/5.3))*smoothstep(.36,.60,n3.g); tar=mix(tar,vec3(.62,.50,.20),dash*.8);
        float rim=lineAt(abs(across)-(ln<ring?3.75:4.5),.07)*smoothstep(.40,.62,n3.a); tar=mix(tar,vec3(.52,.50,.45),rim*.65);
        float skid=smoothstep(.56,.72,texture2D(uNoise,vec2(along*.35,across*4.2)/32.).g); tar*=1.-.36*skid; tar=mix(tar,sand,.55*smoothstep(.58,.72,n1.g*.5+n2.b*.5)); sand=mix(sand,tar,on); gRoad=max(gRoad,on); }
      if(conc<.3){ // concrete slabs with seams, oil and rust that ran out of the scrap
        float on=smoothstep(.25,-.1,conc); vec2 sq=pad<.5?vec2(u,v):vL, s=abs(fract(sq/4.6)-.5)*4.6; float fw=fwidth(sq.x)+fwidth(sq.y), seam=max(smoothstep(2.24-fw,2.28,s.x),smoothstep(2.24-fw,2.28,s.y)), id=fract(sin(dot(floor(sq/4.6),vec2(12.98,78.2)))*437.5);
        vec3 c=mix(vec3(.250,.240,.222),vec3(.335,.320,.292),id)*(.82+.36*gr.g); c*=1.-.40*seam; c*=1.-.42*smoothstep(.008,.002,abs(n2.g-.5))*step(.5,id); c=mix(c,vec3(.23,.115,.055),.50*smoothstep(.50,.74,n2.r*.6+n1.a*.4)); c=mix(c,vec3(.085,.075,.066),.55*smoothstep(.52,.72,n1.g*.55+n2.a*.45)); c*=.90+.20*n1.r;
        if(pad<.5){ // the garage's own ground: a border in the colour of the team, and hazard stripes in front of the doors
          vec3 tc=vL.x<0.?(vL.y<0.?${C(TEAM[0])}:${C(TEAM[3])}):(vL.y<0.?${C(TEAM[1])}:${C(TEAM[2])}); float wear=smoothstep(.30,.62,n3.a*.6+gr.r*.4), edge=min(10.-av,min(u-73.,104.-u)); c=mix(c,tc*.80,lineAt(edge-.85,.30)*wear*.9);
          float hz=max(lineAt(u-76.4,.55),lineAt(u-93.6,.55))*step(av,4.6); c=mix(c,mix(vec3(.035),vec3(.72,.50,.06),step(.5,fract((u+v)*.62))),hz*(.35+.65*wear)); }
        else if(vL.y<0.){ vec2 q=abs(fract((vL+vec2(1.5,0.))/vec2(14.6,9.2))-.5)*vec2(14.6,9.2); float ln2=max(lineAt(q.x-6.6,.06)*step(q.y,1.75),lineAt(q.y-1.70,.06)*step(q.x,6.6)); c=mix(c,vec3(.62,.50,.16),ln2*smoothstep(.42,.60,n3.g)*.75); } // where containers used to stand
        else { float ed=min(lineAt(abs(vL.x)-27.,.16),1.); c=mix(c,vec3(.68,.49,.08),ed*smoothstep(.38,.60,n3.a)*.8); }
        sand=mix(sand,c,on); gRoad=max(gRoad,on); }
      ${OIL.map(([x, z, r]) => `{ float q=length(vL-vec2(${F(x)},${F(z)}))+1.3*(n2.r-.5)+.5*(gr.g-.5); gOily=max(gOily,1.-smoothstep(${F(r - .5)},${F(r)},q)); }`).join(' ')}
      if(gOily>.01){ sand=mix(sand,vec3(.018,.016,.017),gOily*.94); float film=texture2D(uNoise,w/5.+n2.rg*.3).g; sand+=gOily*smoothstep(.45,.75,film)*(.5+.5*cos(6.28*(film*3.+vec3(0.,.33,.67))))*vec3(.040,.030,.055); } }`,
};
