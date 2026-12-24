import * as THREE from 'three';
import { U } from './uniforms.js';
// Sky dome. The horizon has exactly the fog colour, so the end of the world cannot be seen.
// uHills (x, z, strength): far mountains towards that side, 0 = none.
export function makeSky() {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uHor: { value: new THREE.Color() }, uTop: { value: new THREE.Color() }, uSunC: { value: new THREE.Color() }, uDir: { value: new THREE.Vector3(0, 1, 0) }, uNight: U.uNight, uNoise: U.uNoise, uTime: U.uTime, uCov: U.uCov, uHullP: U.uHullP, uFl: { value: 0 }, uHills: { value: new THREE.Vector3(0, 0, 0) } },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); gl_Position.z=gl_Position.w; }',
    fragmentShader: `varying vec3 vD; uniform vec3 uHor,uTop,uSunC,uDir,uHills; uniform vec4 uHullP; uniform float uNight,uTime,uCov,uFl; uniform sampler2D uNoise;
    void main(){ vec3 d=normalize(vD); float h=max(d.y,0.); vec3 c=mix(uHor,uTop,1.-exp(-h*6.2)); float s=max(dot(d,uDir),0.);
      vec2 q=d.xz/(h+.22); float cl=texture2D(uNoise,q*.055+uTime*.0006).a*.6+texture2D(uNoise,q*.16-uTime*.0009).r*.4; cl=smoothstep(.45-.29*uCov,.70-.16*uCov,cl)*smoothstep(.005,.11,h); float sh2=texture2D(uNoise,q*.09+uTime*.0011).r; vec2 sq=q+uDir.xz/max(uDir.y+.35,.35)*.55; float thick=texture2D(uNoise,sq*.055+uTime*.0006).a*.6+texture2D(uNoise,sq*.16-uTime*.0009).r*.4, lit2=smoothstep(.72,.42,thick); // less cloud towards the sun: this side is lit
      c=mix(c,mix(uHor,uSunC,.35*(1.-uCov))*mix(.92+.50*lit2,.62+.55*sh2,uCov),cl*mix(.55,.95,uCov)*(1.-.75*uNight*(1.-uCov))); c+=uSunC*cl*(1.-cl)*pow(s,6.)*1.1*(1.-uCov); c+=vec3(.75,.8,1.)*uFl*(.35+.65*sh2);
      c+=uSunC*(.22*exp((s-1.)*22.)+.9*smoothstep(.9992,.9996,s))*smoothstep(-.02,.03,d.y)*(1.-uCov*.96);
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
