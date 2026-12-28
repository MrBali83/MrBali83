// Whatever stands between the camera and your car opens up in a round, soft hole.
import { Vector4 } from 'three';
export const PEEK = { value: new Vector4(0, 0, 1, -1e4) }; // picture x, y and radius in pixels, distance from the camera
export function seeThrough(m) {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey; m.onBeforeCompile = (sh, r) => {
    before.call(m, sh, r); sh.uniforms.uPeek = PEEK; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vDeep;').replace(/}\s*$/, 'vDeep=-mvPosition.z; }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uPeek; varying float vDeep;').replace(/void main\(\)\s*{/, `void main(){ if(vDeep<uPeek.w-1.6){ float q=length((gl_FragCoord.xy-uPeek.xy)/uPeek.z), h=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))); if(h>smoothstep(.62,1.,q)*1.02+.10) discard; }`);
  }; m.customProgramCacheKey = () => 'peek' + key.call(m); return m;
}
