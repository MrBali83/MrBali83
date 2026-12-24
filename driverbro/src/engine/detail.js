import { U } from './uniforms.js';
// Fine surface detail as one switch: U.uFine 0 = off, 1 = on. Every shader that knows it asks first, so it costs nothing while it is off.
// U.uBnc is the sunlight that comes back up from the ground, in the colour of the ground. Black = none, as before.
export const FINE_GLSL = 'uniform float uFine; uniform vec3 uBnc;';
export const fineU = sh => { sh.uniforms.uFine = U.uFine; sh.uniforms.uBnc = U.uBnc; };
// grain of leather, plastic and rubber on a standard material with vertex colours. `tyre`: the wheel turns round its z axis
export function grained(mat, tyre) {
  const before = mat.onBeforeCompile; mat.onBeforeCompile = (sh, r) => {
    if (before) before(sh, r); fineU(sh); sh.uniforms.uFNoise = U.uNoise;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFp=position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${FINE_GLSL} uniform sampler2D uFNoise; varying vec3 vFp;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if(uFine>.01){ float near=uFine*(1.-smoothstep(${tyre ? '7.,16.' : '3.,8.'},length(vViewPosition)));
        if(near>.01){ ${tyre ? `float R=length(vFp.xy), a=atan(vFp.y,vFp.x+1e-5), rub=1.-smoothstep(.05,.16,dot(vColor.rgb,vec3(.333))); vec3 g=texture2D(uFNoise,vec2(a*1.9,R*3.+vFp.z)*1.7).rgb-.5;
        vec3 rd=vec3(vFp.xy/max(R,.01),0.); float ring=cos(R*260.)*step(abs(rd.x*normal.x),2.); normal=normalize(normal+(viewMatrix*vec4(g,0.)).xyz*.55*near*rub); diffuseColor.rgb*=1.+near*rub*(.10*ring+.7*g.b); /* moulded rings and dust in the rubber */`
        : `vec2 q=vec2(vFp.x*.8+vFp.y*.6,vFp.z+vFp.y*.35); vec4 g=texture2D(uFNoise,q*6.3), h=texture2D(uFNoise,q*2.3+.37); near*=1.-.75*smoothstep(3.,8.,vColor.r/max(vColor.b,.004)); /* polished wood stays smooth */ float cr=smoothstep(.10,.0,abs(g.g-.5)); /* small creases between the grains */
        normal=normalize(normal+(viewMatrix*vec4(g.bgr-.5,0.)).xyz*.20*near); diffuseColor.rgb*=1.+near*(.26*(g.b-.5)-.12*cr+.10*(h.b-.5)); roughnessFactor=clamp(roughnessFactor+near*(.16*cr-.10+.3*(h.g-.5)),.25,1.);`} } }`);
  };
  const key = mat.customProgramCacheKey; mat.customProgramCacheKey = () => 'grained' + (tyre ? 't' : '') + (before ? before.toString().length : 0) + (key ? key.call(mat).length : 0); return mat;
}
