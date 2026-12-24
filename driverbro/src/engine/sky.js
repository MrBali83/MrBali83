import * as THREE from 'three';
import { U } from './uniforms.js';
// Sky dome. The horizon has exactly the fog colour, so the end of the world cannot be seen.
// uHills (x, z, strength): far mountains towards that side, 0 = none.
export function makeSky() {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uHor: { value: new THREE.Color() }, uTop: { value: new THREE.Color() }, uSunC: { value: new THREE.Color() }, uDir: { value: new THREE.Vector3(0, 1, 0) }, uNight: U.uNight, uNoise: U.uNoise, uTime: U.uTime, uCov: U.uCov, uRich: U.uRich, uHullP: U.uHullP, uFl: { value: 0 }, uHills: { value: new THREE.Vector3(0, 0, 0) } },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); gl_Position.z=gl_Position.w; }',
    fragmentShader: `varying vec3 vD; uniform vec3 uHor,uTop,uSunC,uDir,uHills; uniform vec4 uHullP; uniform float uNight,uTime,uCov,uFl,uRich; uniform sampler2D uNoise;
    void main(){ vec3 d=normalize(vD); float h=max(d.y,0.); vec3 c=mix(uHor,uTop,1.-exp(-h*6.2)); float s=max(dot(d,uDir),0.);
      vec2 q=d.xz/(h+.22); float cl=texture2D(uNoise,q*.055+uTime*.0006).a*.6+texture2D(uNoise,q*.16-uTime*.0009).r*.4; if(uRich>.01){ float f3=texture2D(uNoise,q*.41+uTime*.0013).b, f4=texture2D(uNoise,q*.23-uTime*.001).g; cl+=uRich*(.16*(f4-.5)+.10*(f3-.5)); } /* torn edges */ float full=smoothstep(.80,1.,uCov); cl=smoothstep(.45-.09*uCov-.20*full,.70-.14*uCov-.02*full,cl)*smoothstep(.005,.11,h); float sh2=texture2D(uNoise,q*.09+uTime*.0011).r; vec2 sq=q+uDir.xz/max(uDir.y+.35,.35)*.55; float thick=texture2D(uNoise,sq*.055+uTime*.0006).a*.6+texture2D(uNoise,sq*.16-uTime*.0009).r*.4, lit2=smoothstep(.72,.42,thick); // less cloud towards the sun: this side is lit
      c=mix(c,mix(uHor,uSunC,.35*(1.-.55*uCov))*mix(mix(.92+.50*lit2,.60+.62*lit2+.16*sh2,min(1.,uCov*1.25)),.58+.50*sh2+.16*lit2,full),cl*mix(.55,.95,uCov)*(1.-.75*uNight*(1.-uCov))); c+=uSunC*cl*(1.-cl)*pow(s,6.)*1.1*(1.-uCov); c+=vec3(.75,.8,1.)*uFl*(.35+.65*sh2);
      c+=uSunC*(.22*exp((s-1.)*22.)+.9*smoothstep(.9992,.9996,s))*smoothstep(-.02,.03,d.y)*(1.-uCov*.96);
      if(uRich>.01){ // evening and morning: a band of fire on the side of the sun, rose above it, the blue shadow of the earth on the other side; big clouds get dark bellies
        float low=smoothstep(.62,.22,uDir.y)*(1.-uNight*.75)*(1.-uCov)*uRich, az=.5+.5*dot(d.xz/max(length(d.xz),.01),uDir.xz/max(length(uDir.xz),.01)), up=smoothstep(.0,.05,h), az3=az*az*az; c*=mix(vec3(1.),mix(vec3(.74,.78,.96),vec3(1.02,.66,.42),az3*exp(-h*4.5)),low*up*.85); c+=uSunC*vec3(1.,.48,.16)*low*up*az3*(.34*exp(-h*13.)+.08*exp(-h*4.)); c+=vec3(.50,.14,.26)*low*up*(.35+.65*az)*exp(-(h-.20)*(h-.20)*46.)*.12; c=mix(c,c*vec3(.72,.80,1.02),low*up*(1.-az)*(1.-az)*exp(-h*7.)*.6);
        c*=1.-uRich*.26*cl*cl*smoothstep(.40,.72,thick)*(1.-uNight); c+=uSunC*cl*(1.-.6*cl)*low*az3*lit2*vec3(.60,.24,.09)*.45; c+=uSunC*exp((s-1.)*160.)*.45*up*(1.-uCov)*uRich*(1.-cl*.5); c+=uSunC*smoothstep(.9990,.9996,s)*cl*low*.9;
        if(uNight>.2){ float mw=exp(-pow(dot(d,normalize(vec3(.62,.32,-.71)))*4.6,2.)), n1=texture2D(uNoise,q*.12+.4).a, n2=texture2D(uNoise,q*.5).g; c+=vec3(.30,.34,.50)*mw*(.25+n1)*smoothstep(.30,.75,n2*.5+n1*.5)*uNight*(1.-uCov)*(1.-cl)*.30*up*uRich; vec2 g2=floor(d.xz/(h+.4)*260.); float r2=fract(sin(dot(g2,vec2(269.5,183.3)))*43758.5453); c+=vec3(.8,.88,1.)*step(.990-.012*mw,r2)*uNight*smoothstep(.05,.3,h)*(1.-cl)*(1.-uCov)*.22*uRich; } }
      vec2 g=floor(d.xz/(h+.4)*150.); float r=fract(sin(dot(g,vec2(127.1,311.7)))*43758.5453); c+=step(.9965,r)*uNight*smoothstep(.05,.3,h)*(1.-cl)*(1.-uCov)*.7;
      if(uHills.z>.01&&d.y<.16&&d.y>-.02){ // two ranges, the far one paler; their feet stand in the haze
        vec2 a=d.xz/max(length(d.xz),.01); float side=smoothstep(-.25,.45,dot(a,uHills.xy))*uHills.z, lit=.5+.5*dot(a,normalize(vec2(-uDir.z,uDir.x)+vec2(.001)));
        for(int i=0;i<2;i++){ float k=float(i); vec4 n=texture2D(uNoise,a*(.21+.13*k)+vec2(.31+.4*k,.17)), n2=texture2D(uNoise,a*(.93+.35*k)+.3*k); float top=(.030+.115*smoothstep(.30,.80,n.a)+.040*(n2.r-.5)+.022*(n2.g-.5)+.014*(abs(texture2D(uNoise,a*(2.3+k)).r-.5)*2.-.4))*(1.-.42*k)*side;
          float on=smoothstep(.0,.0028,top-d.y)*smoothstep(.004,.02,top), rib=texture2D(uNoise,vec2(dot(a,vec2(3.1,-2.3))+d.y*2.2,d.y*5.+a.x*1.7)).r; vec3 rock=mix(uTop*.42,uHor*.62,.30+.45*rib+.25*lit); c=mix(c,mix(uHor,rock,(.36+.32*k)*smoothstep(-.012,.045+.015*k,d.y)+.06),on); } }
      gl_FragColor=vec4(c,1.); if(uHullP.w>2.5) gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.03,.20,.24)*(1.-.8*uNight),1.-smoothstep(-.10,-.05,normalize(vD).y)); /* from inside a car deep in the sea: under water behind the glass */
      #include <colorspace_fragment>
    }` });
  const o = new THREE.Mesh(new THREE.SphereGeometry(100, 24, 16), m); o.frustumCulled = false; o.renderOrder = 3; return o; // drawn last, behind everything, so that covered sky costs nothing
}
