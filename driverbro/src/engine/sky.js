import * as THREE from 'three';
import { U } from './uniforms.js';
// Sky dome. The horizon has exactly the fog colour, so the end of the world cannot be seen.
export function makeSky() {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uHor: { value: new THREE.Color() }, uTop: { value: new THREE.Color() }, uSunC: { value: new THREE.Color() }, uDir: { value: new THREE.Vector3(0, 1, 0) }, uNight: U.uNight, uNoise: U.uNoise, uTime: U.uTime, uCov: U.uCov, uFl: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); gl_Position.z=gl_Position.w; }',
    fragmentShader: `varying vec3 vD; uniform vec3 uHor,uTop,uSunC,uDir; uniform float uNight,uTime,uCov,uFl; uniform sampler2D uNoise;
    void main(){ vec3 d=normalize(vD); float h=max(d.y,0.); vec3 c=mix(uHor,uTop,1.-exp(-h*3.6)); float s=max(dot(d,uDir),0.);
      vec2 q=d.xz/(h+.22); float cl=texture2D(uNoise,q*.055+uTime*.0006).a*.6+texture2D(uNoise,q*.16-uTime*.0009).r*.4; cl=smoothstep(.50-.34*uCov,.74-.20*uCov,cl)*smoothstep(.02,.22,h); float sh2=texture2D(uNoise,q*.09+uTime*.0011).r; vec2 sq=q+uDir.xz/max(uDir.y+.35,.35)*.55; float thick=texture2D(uNoise,sq*.055+uTime*.0006).a*.6+texture2D(uNoise,sq*.16-uTime*.0009).r*.4, lit2=smoothstep(.72,.42,thick); // less cloud towards the sun: this side is lit
      c=mix(c,mix(uHor,uSunC,.35*(1.-uCov))*mix(.80+.46*lit2,.62+.55*sh2,uCov),cl*mix(.55,.95,uCov)*(1.-.75*uNight*(1.-uCov))); c+=uSunC*cl*(1.-cl)*pow(s,6.)*1.1*(1.-uCov); c+=vec3(.75,.8,1.)*uFl*(.35+.65*sh2);
      c+=uSunC*(.22*exp((s-1.)*22.)+.9*smoothstep(.9992,.9996,s))*smoothstep(-.02,.03,d.y)*(1.-uCov*.96);
      vec2 g=floor(d.xz/(h+.4)*150.); float r=fract(sin(dot(g,vec2(127.1,311.7)))*43758.5453); c+=step(.9965,r)*uNight*smoothstep(.05,.3,h)*(1.-cl)*(1.-uCov)*.7;
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }` });
  const o = new THREE.Mesh(new THREE.SphereGeometry(100, 24, 16), m); o.frustumCulled = false; o.renderOrder = 3; return o; // drawn last, behind everything, so that covered sky costs nothing
}
