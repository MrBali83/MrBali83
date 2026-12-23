// The land around the town, once for feet and wheels (JavaScript) and once for the picture (GLSL). Both must stay the same.
const S = Math.sin; export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const LAND = 4; export let map = 0; export function setMap(n) { map = n; SHAPE.uniforms.uMap.value = n; } // LAND: the last one there is. 0 the town, 1 the desert, 2 the volcano, 3 the ice, 4 the harbour
export const DEEP = -9; // metres from the waterline: as far as the dead wade
export const inland = (x, z) => 129 - Math.hypot(x, z) + 4 * S(x * .05 + 1) + 3.5 * S(z * .06); // metres to the waterline: an island
const roadZ = x => 6 * S(x * .04), dunes = (x, z) => smooth(7, 26, Math.abs(z - roadZ(x))) * smooth(8, 20, Math.hypot(x + 16, z - 15)) * (1.3 + .9 * S(x * .09 + 1.7 * S(z * .05)) + .5 * S(z * .13 + x * .04)); // flat along the road and at the shelter
export const PEAK = { x: 0, z: -46, r: 6.8 }; // the volcano and how wide its lava is
const trackX = z => 4 * S(z * .06), tracks = (x, z) => Math.min(Math.abs(Math.hypot(x, z) - 84), Math.max(Math.abs(z - roadZ(x)), Math.abs(x) - 82), Math.max(Math.abs(x - trackX(z)), -z, z - 84)); // a ring round the island, one track across and one to the south
const cone = r => 10 * (1 - smooth(6, 32, r)) - 3 * (1 - smooth(3.5, 7.5, r)), jungle = (x, z) => cone(Math.hypot(x - PEAK.x, z - PEAK.z)) + smooth(6, 20, tracks(x, z)) * smooth(9, 20, Math.hypot(x + 16, z - 15)) * (.9 + .8 * S(x * .07 + 2) * S(z * .08 + 1));
export const LAKE = { x: 38, z: -36, r: 19 }; // frozen over
const icy = (x, z) => Math.min(Math.max(Math.abs(z - roadZ(x)), Math.abs(x) - 88), Math.max(Math.abs(x - trackX(z)), -z, z - 88), Math.abs(Math.hypot(x - LAKE.x, z - LAKE.z) - 27), Math.max(Math.abs(x - 38), -9 - z, z - 6), Math.max(Math.abs(x + 40 - 5 * S(z * .05)), z, -84 - z)); // the road across, one to the south, a loop round the lake, one to the north
const drifts = (x, z) => smooth(6, 19, icy(x, z)) * smooth(9, 20, Math.hypot(x + 16, z - 15)) * smooth(18, 26, Math.hypot(x - LAKE.x, z - LAKE.z)) * (1.7 + 1.5 * S(x * .06 + 1) * S(z * .07 + 2) + .35 * S(x * .19 + z * .11));
const quays = (x, z) => { const a = Math.abs(x), b = Math.abs(z); return Math.min(Math.max(b, a - 92), Math.max(a, b - 92), Math.max(Math.abs(a - 36), b - 52), Math.max(Math.abs(b - 52), a - 36)); }; // two long roads and a square round the middle
export const yard = (x, z) => Math.max(Math.abs(x), Math.abs(z)) - 60; // inside it is all concrete
const banks = (x, z) => smooth(0, 14, yard(x, z)) * smooth(6, 16, quays(x, z)) * (1 + .8 * S(x * .08) * S(z * .07 + 1));
const rise = [() => 0, dunes, jungle, drifts, banks];
export const height = (x, z) => { const d = inland(x, z); if (d < 0) return Math.max(d * .07, -1.4); return (map ? Math.min(1, d / 30) * rise[map](x, z) : 0) + 1.6 * (1 - Math.exp(-d / 14)); };
// metres from the middle of the nearest street
export const street = (x, z) => { if (map === 4) return quays(x, z); if (map === 3) return icy(x, z); if (map === 2) return tracks(x, z); if (map) return Math.max(Math.abs(z - roadZ(x)), Math.abs(x) - 88); const a = Math.abs(x), b = Math.abs(z); return Math.min(Math.max(a, b - 88), Math.max(b, a - 88), Math.max(Math.abs(a - 48), b - 44), Math.max(Math.abs(b - 44), a - 48)); };
export const SHAPE = {
  uniforms: { uMap: { value: 0 } }, ripples: .4,
  glsl: `uniform float uMap; float inlandL(vec2 p){ return 129.-length(p)+4.*sin(p.x*.05+1.)+3.5*sin(p.y*.06); }
    vec2 tideL(vec2 p){ return vec2(.05*(p.x-p.y),.11*p.x+.09*p.y); }
    float roadL(float x){ return 6.*sin(x*.04); }
    float dunesL(vec2 p){ return smoothstep(7.,26.,abs(p.y-roadL(p.x)))*smoothstep(8.,20.,length(p-vec2(-16.,15.)))*(1.3+.9*sin(p.x*.09+1.7*sin(p.y*.05))+.5*sin(p.y*.13+p.x*.04)); }
    float tracksL(vec2 p){ return min(min(abs(length(p)-84.),max(abs(p.y-roadL(p.x)),abs(p.x)-82.)),max(max(abs(p.x-4.*sin(p.y*.06)),-p.y),p.y-84.)); }
    float jungleL(vec2 p){ float r=length(p-vec2(0.,-46.)); return 10.*(1.-smoothstep(6.,32.,r))-3.*(1.-smoothstep(3.5,7.5,r))+smoothstep(6.,20.,tracksL(p))*smoothstep(9.,20.,length(p-vec2(-16.,15.)))*(.9+.8*sin(p.x*.07+2.)*sin(p.y*.08+1.)); }
    float icyL(vec2 p){ return min(min(min(max(abs(p.y-roadL(p.x)),abs(p.x)-88.),max(max(abs(p.x-4.*sin(p.y*.06)),-p.y),p.y-88.)),abs(length(p-vec2(38.,-36.))-27.)),min(max(max(abs(p.x-38.),-9.-p.y),p.y-6.),max(max(abs(p.x+40.-5.*sin(p.y*.05)),p.y),-84.-p.y))); }
    float driftsL(vec2 p){ return smoothstep(6.,19.,icyL(p))*smoothstep(9.,20.,length(p-vec2(-16.,15.)))*smoothstep(18.,26.,length(p-vec2(38.,-36.)))*(1.7+1.5*sin(p.x*.06+1.)*sin(p.y*.07+2.)+.35*sin(p.x*.19+p.y*.11)); }
    float quaysL(vec2 p){ vec2 a=abs(p); return min(min(max(a.y,a.x-92.),max(a.x,a.y-92.)),min(max(abs(a.x-36.),a.y-52.),max(abs(a.y-52.),a.x-36.))); }
    float banksL(vec2 p){ return smoothstep(0.,14.,max(abs(p.x),abs(p.y))-60.)*smoothstep(6.,16.,quaysL(p))*(1.+.8*sin(p.x*.08)*sin(p.y*.07+1.)); }
    float riseL(vec2 p){ return uMap<.5?0.:uMap<1.5?dunesL(p):uMap<2.5?jungleL(p):uMap<3.5?driftsL(p):banksL(p); }
    float heightL(vec2 p){ float d=inlandL(p); return d<0.?max(d*.07,-1.4):min(1.,d/30.)*riseL(p)+1.6*(1.-exp(-d/14.)); }
    float streetL(vec2 p){ vec2 a=abs(p); if(uMap>3.5) return quaysL(p); if(uMap>2.5) return icyL(p); if(uMap>1.5) return tracksL(p); if(uMap>.5) return max(abs(p.y-roadL(p.x)),a.x-88.); return min(min(max(a.x,a.y-88.),max(a.y,a.x-88.)),min(max(abs(a.x-48.),a.y-44.),max(abs(a.y-44.),a.x-48.))); }`,
  land: `{ float g=smoothstep(.42,.66,n1.r*.55+n2.g*.45); vec3 dirt=mix(vec3(.40,.31,.21),vec3(.27,.21,.145),n2.r), grass=mix(vec3(.30,.29,.12),vec3(.17,.20,.085),n3.g);
      sand=mix(dirt,grass,g*smoothstep(12.,26.,d)); sand=mix(vec3(.74,.62,.43),sand,smoothstep(8.,20.,d+7.*(n2.r-.5)));
      if(uMap>3.5){ // old concrete in slabs, weeds in the joints, rough grass around it
        vec3 weed=mix(vec3(.20,.22,.12),vec3(.31,.29,.17),n3.g); weed=mix(weed,vec3(.27,.23,.18),smoothstep(.5,.7,n2.a)); vec2 sl=abs(fract(vL/5.)-.5); float jt=smoothstep(.478,.494,max(sl.x,sl.y)), id=fract(sin(dot(floor(vL/5.),vec2(12.98,78.2)))*437.5); vec3 con=vec3(.36,.36,.345)*(.80+.22*id+.18*(gr.g-.5))*(1.-.25*smoothstep(.55,.75,n1.b*.4+n2.r*.6));
        con=mix(con,vec3(.10,.10,.10),.55*smoothstep(.64,.74,n2.a*.7+n3.r*.3)); con=mix(con,mix(vec3(.13,.13,.12),vec3(.20,.25,.10),smoothstep(.45,.6,n2.g)),jt); float out0=max(abs(vL.x),abs(vL.y))-60.+7.*(n2.r-.5); sand=mix(con,weed,smoothstep(-1.,.6,out0)); sand=mix(vec3(.56,.50,.40),sand,smoothstep(8.,19.,d+7.*(n2.r-.5))); }
      else if(uMap>2.5){ // snow, blue in the hollows, with a frozen lake
        sand=mix(vec3(.60,.66,.74),vec3(.74,.77,.80),smoothstep(.30,.66,n2.g*.6+n1.r*.4)); sand*=.96+.08*n3.g; sand=mix(sand,vec3(.30,.27,.23),.55*smoothstep(.66,.74,n1.b*.4+n2.a*.6)); sand=mix(vec3(.36,.37,.39),sand,smoothstep(5.,14.,d+7.*(n2.r-.5)));
        float lk=length(vL-vec2(38.,-36.))+3.*(n2.r-.5); if(lk<20.5){ vec3 ice=mix(vec3(.20,.38,.48),vec3(.42,.60,.68),n1.g*.5+n2.r*.5); float ck=min(abs(texture2D(uNoise,w/23.).a-.5),abs(texture2D(uNoise,w.yx/31.+.3).r-.5)); ice=mix(ice,vec3(.80,.88,.92),(1.-smoothstep(.0,.022,ck))*.8); ice=mix(ice,vec3(.72,.77,.82),smoothstep(.55,.70,n2.g)*.8); sand=mix(sand,ice,1.-smoothstep(18.6,20.,lk)); } }
      else if(uMap>1.5){ // black sand, thick green, and bare lava rock up the volcano
        vec3 ash=mix(vec3(.10,.095,.10),vec3(.17,.155,.15),n2.r), moss=mix(vec3(.085,.17,.045),vec3(.17,.26,.07),n3.g); moss=mix(moss,vec3(.20,.135,.075),smoothstep(.56,.74,n1.b*.5+n2.a*.5)*.8);
        float up=length(vL-vec2(0.,-46.)); sand=mix(moss,mix(vec3(.13,.11,.105),vec3(.24,.17,.14),n2.g),1.-smoothstep(17.,30.,up+9.*(n2.r-.5))); sand=mix(ash,sand,smoothstep(12.,22.,d+8.*(n2.r-.5))); }
      else if(uMap>.5) sand=mix(mix(vec3(.80,.57,.33),vec3(.62,.41,.23),n1.r),vec3(.86,.67,.43),.6*smoothstep(.35,.95,n2.g)); }`,
  over: `if(uMap>3.5){ float s=streetL(vL), r=1.-smoothstep(3.9,4.1,s+(n2.g-.5)*.4); vec2 a=abs(vL); if(r>0.){ vec3 tar=vec3(.115,.117,.123)*(.8+.45*gr.b)*(.88+.25*n1.g); float crack=1.-smoothstep(.0,.03,abs(texture2D(uNoise,w/13.).a-.5)); tar*=1.-.5*crack*smoothstep(.45,.6,n2.r); float edge=lineAt(s-3.5,.08), mid=0.; bool jn=min(a.x,a.y)<7.&&max(a.x,a.y)<7.||abs(a.x-36.)<7.&&(abs(a.y-52.)<7.||a.y<7.)||abs(a.y-52.)<7.&&a.x<7.; if(!jn){ mid=lineAt(s,.10)*step(fract((a.y<a.x&&a.y<5.||abs(a.y-52.)<5.&&a.x<30.?vL.x:vL.y)/6.),.5); }
        else edge*=0.; tar=mix(tar,vec3(.72,.52,.10),max(edge,mid)*smoothstep(.25,.5,gr.g*.5+n2.r*.5)*.8); sand=mix(sand,tar,r); gRoad=r; } }
      else if(uMap>2.5){ float s=streetL(vL), r=1.-smoothstep(3.5,4.4,s+(n2.g-.5)*1.5+(gr.r-.5)*.5); vec3 tar=vec3(.15,.155,.165)*(.8+.4*gr.b)*(.86+.3*n1.g); float mid=smoothstep(.62,.0,abs(s-.05))*.75+smoothstep(2.3,3.4,s)*.8; tar=mix(tar,vec3(.60,.65,.71)*(.9+.2*n3.g),clamp(mid+smoothstep(.52,.64,n2.a)*.8,0.,.95)); sand=mix(sand,tar,r); gRoad=r*.7; }
      else if(uMap>1.5){ float s=streetL(vL), r=1.-smoothstep(3.3,4.6,s+(n2.g-.5)*1.8+(gr.r-.5)*.6); vec3 mud=mix(vec3(.36,.20,.115),vec3(.25,.145,.09),n2.r)*(.85+.3*gr.b); mud*=1.-.28*exp(-pow((s-1.35)/.42,2.))*(.5+n3.r); mud=mix(mud,vec3(.13,.20,.06),.7*exp(-s*s*3.)*smoothstep(.40,.62,n2.a)); sand=mix(sand,mud,r); gRoad=r*.6; }
      else if(uMap>.5){ float s=streetL(vL), r=1.-smoothstep(3.8,4.15,s+(n2.g-.5)*1.3+(gr.r-.5)*.5); vec3 tar=vec3(.13,.125,.12)*(.78+.5*gr.b)*(.86+.3*n1.g); float u=vL.y-roadL(vL.x), mid=lineAt(u,.09)*step(fract(vL.x/5.),.55); mid=max(mid,lineAt(abs(u)-3.4,.06)*.7);
        tar=mix(tar,vec3(.66,.58,.40),mid*smoothstep(.30,.55,gr.g*.5+n2.r*.5)*.75); r*=1.-.85*smoothstep(.52,.66,n2.r*.6+n1.b*.4+.05*s); sand=mix(sand,tar,r); gRoad=r; } else { float s=streetL(vL), e=(n2.g-.5)*.9+(gr.r-.5)*.5; float walk=(1.-smoothstep(6.1,6.3,s+e*.5))*step(3.9,s); vec2 a=abs(vL);
      vec2 slab=fract(vL/1.6); float joint=max(smoothstep(.95,.99,slab.x),smoothstep(.95,.99,slab.y)); sand=mix(sand,vec3(.34,.33,.31)*(.82+.36*gr.g)*(1.-.45*joint),walk*(1.-smoothstep(.60,.74,n2.a+.12*gr.b)));
      float r=1.-smoothstep(3.9,4.05,s+e*.22); if(r>0.){ vec3 tar=vec3(.115,.117,.123)*(.78+.5*gr.b)*(.86+.3*n1.g); float crack=1.-smoothstep(.0,.035,abs(texture2D(uNoise,w/11.).a-.5)); tar*=1.-.6*crack*smoothstep(.42,.6,n2.r); tar=mix(tar,vec3(.06,.058,.056),smoothstep(.63,.70,n1.b*.3+n2.a*.7)*.7);
        float mid=0.; if(min(a.x,a.y)>7.&&!(abs(a.x-48.)<7.&&abs(a.y-44.)<7.)&&!(a.x<7.&&abs(a.y-44.)<7.)&&!(a.y<7.&&abs(a.x-48.)<7.)||a.y>52.&&a.x<5.||a.x>55.&&a.y<5.||(a.x<5.&&a.y>7.&&a.y<37.)||(a.y<5.&&a.x>7.&&a.x<41.)){ float u=a.x<5.||abs(a.x-48.)<5.?a.x-(a.x<5.?0.:48.):a.y-(a.y<5.?0.:44.), v=a.x<5.||abs(a.x-48.)<5.?vL.y:vL.x; mid=lineAt(u,.09)*step(fract(v/5.),.55); mid=max(mid,lineAt(abs(u)-3.5,.06)*.7); }
        tar=mix(tar,vec3(.62,.56,.38),mid*smoothstep(.30,.55,gr.g*.5+n2.r*.5)*.75); sand=mix(sand,tar,r); gRoad=max(r,walk); } else gRoad=walk; }`,
};
