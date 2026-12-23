// The land around the town, once for feet and wheels (JavaScript) and once for the picture (GLSL). Both must stay the same.
const S = Math.sin; export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const EDGE = 104; // nobody gets further out than this
export const inland = (x, z) => z + 118 + 7 * S(x * .031) + 4 * S(x * .077 + 1);
export const height = (x, z) => { const d = inland(x, z); if (d < 0) return Math.max(d * .07, -1.4); return 1.6 * (1 - Math.exp(-d / 14)) + Math.min(1, d / 50) * smooth(80, 150, Math.hypot(x, z)) * (9 + 3 * S(x * .05) + 3 * S(z * .06 + 2)); };
// metres from the middle of the nearest street
export const street = (x, z) => { const a = Math.abs(x), b = Math.abs(z); return Math.min(Math.max(a, b - 88), Math.max(b, a - 88), Math.max(Math.abs(a - 48), b - 44), Math.max(Math.abs(b - 44), a - 48)); };
export const SHAPE = {
  uniforms: {}, ripples: .25,
  glsl: `float inlandL(vec2 p){ return p.y+118.+7.*sin(p.x*.031)+4.*sin(p.x*.077+1.); }
    vec2 tideL(vec2 p){ return vec2(.05*p.x,.11*p.x+.04*p.y); }
    float heightL(vec2 p){ float d=inlandL(p); return d<0.?max(d*.07,-1.4):1.6*(1.-exp(-d/14.))+min(1.,d/50.)*smoothstep(80.,150.,length(p))*(9.+3.*sin(p.x*.05)+3.*sin(p.y*.06+2.)); }
    float streetL(vec2 p){ vec2 a=abs(p); return min(min(max(a.x,a.y-88.),max(a.y,a.x-88.)),min(max(abs(a.x-48.),a.y-44.),max(abs(a.y-44.),a.x-48.))); }`,
  land: `{ float g=smoothstep(.42,.66,n1.r*.55+n2.g*.45); vec3 dirt=mix(vec3(.40,.31,.21),vec3(.27,.21,.145),n2.r), grass=mix(vec3(.30,.29,.12),vec3(.17,.20,.085),n3.g);
      sand=mix(dirt,grass,g*smoothstep(12.,26.,d)); sand=mix(vec3(.74,.62,.43),sand,smoothstep(8.,20.,d+7.*(n2.r-.5))); }`,
  over: `{ float s=streetL(vL), e=(n2.g-.5)*.9+(gr.r-.5)*.5; float walk=(1.-smoothstep(6.1,6.3,s+e*.5))*step(3.9,s); vec2 a=abs(vL);
      vec2 slab=fract(vL/1.6); float joint=max(smoothstep(.95,.99,slab.x),smoothstep(.95,.99,slab.y)); sand=mix(sand,vec3(.34,.33,.31)*(.82+.36*gr.g)*(1.-.45*joint),walk*(1.-smoothstep(.60,.74,n2.a+.12*gr.b)));
      float r=1.-smoothstep(3.9,4.05,s+e*.22); if(r>0.){ vec3 tar=vec3(.115,.117,.123)*(.78+.5*gr.b)*(.86+.3*n1.g); float crack=1.-smoothstep(.0,.035,abs(texture2D(uNoise,w/11.).a-.5)); tar*=1.-.6*crack*smoothstep(.42,.6,n2.r); tar=mix(tar,vec3(.06,.058,.056),smoothstep(.63,.70,n1.b*.3+n2.a*.7)*.7);
        float mid=0.; if(min(a.x,a.y)>7.&&!(abs(a.x-48.)<7.&&abs(a.y-44.)<7.)&&!(a.x<7.&&abs(a.y-44.)<7.)&&!(a.y<7.&&abs(a.x-48.)<7.)||a.y>52.&&a.x<5.||a.x>55.&&a.y<5.||(a.x<5.&&a.y>7.&&a.y<37.)||(a.y<5.&&a.x>7.&&a.x<41.)){ float u=a.x<5.||abs(a.x-48.)<5.?a.x-(a.x<5.?0.:48.):a.y-(a.y<5.?0.:44.), v=a.x<5.||abs(a.x-48.)<5.?vL.y:vL.x; mid=lineAt(u,.09)*step(fract(v/5.),.55); mid=max(mid,lineAt(abs(u)-3.5,.06)*.7); }
        tar=mix(tar,vec3(.62,.56,.38),mid*smoothstep(.30,.55,gr.g*.5+n2.r*.5)*.75); sand=mix(sand,tar,r); gRoad=max(r,walk); } else gRoad=walk; }`,
};
