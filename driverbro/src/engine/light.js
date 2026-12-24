import * as THREE from 'three';
import { U } from './uniforms.js';
// Sunlight: shadows that get softer the further away the thing is that throws them, and light that shines through leaves and cloth.
// Importing this file teaches three.js the second kind of shadow; nothing changes until softShadows(sun, true).
const C = THREE.ShaderChunk, OLD = 'if ( frustumTest ) {', K = 'shadowmap_pars_fragment';
if (!C[K].includes('softSun')) {
  // The map can only answer "is something nearer to the sun than this?". Asked for a place half a metre, two and five metres nearer, the answers tell how far away the thing is.
  const at = C[K].indexOf('float getShadow( sampler2DShadow shadowMap'), end = C[K].indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', at), body = C[K].slice(at, end);
  const soft = `float softSun( sampler2DShadow m, vec3 c, vec2 g, float k, float texel, float phi ) {
      const float M = 0.004; float wide = min( 7. * M * k, 60. * texel ), s = 0.;
      for ( int i = 0; i < 5; i ++ ) { vec2 o = vogelDiskSample( i, 5, phi ) * wide; s += texture( m, vec3( c.xy + o, c.z + clamp( dot( o, g ), - .012, .012 ) ) ); }
      s *= .2; if ( s > .995 ) return 1.; if ( s < .005 ) return 0.; float far = .30; vec3 lift = vec3( .5, 2., 5. ) * M, gain = vec3( 1., 2.2, 4. );
      for ( int j = 0; j < 3; j ++ ) { float a = 0.; for ( int i = 0; i < 3; i ++ ) { vec2 o = vogelDiskSample( i, 3, phi + float( j ) ) * wide * .8; a += 1. - texture( m, vec3( c.xy + o, c.z + clamp( dot( o, g ), - .012, .012 ) - lift[ j ] ) ); } far += gain[ j ] * min( 1., a / 3. / max( 1. - s, .05 ) ); }
      float r = clamp( far * M * k, 1.1 * texel, wide ); s = 0.;
      for ( int i = 0; i < 11; i ++ ) { vec2 o = vogelDiskSample( i, 11, phi ) * r; s += texture( m, vec3( c.xy + o, c.z + clamp( dot( o, g ), - .012, .012 ) ) ); }
      return s / 11.;
    }
    `;
  const mine = body.replace('float shadow = 1.0;', `float shadow = 1.0; vec3 sDx = dFdx( shadowCoord.xyz ), sDy = dFdy( shadowCoord.xyz ); /* the slope of the lit surface in the map: a wide filter must follow it */`)
    .replace(OLD, `if ( frustumTest && shadowRadius > 8.0 ) {
        float det = sDx.x * sDy.y - sDx.y * sDy.x; vec2 g = abs( det ) > 1e-12 ? vec2( sDy.y * sDx.z - sDx.y * sDy.z, sDx.x * sDy.z - sDy.x * sDx.z ) / det : vec2( 0. );
        shadow = softSun( shadowMap, shadowCoord.xyz, g, ( shadowRadius - 8. ) * .1, 1. / shadowMapSize.x, interleavedGradientNoise( gl_FragCoord.xy ) * PI2 );
      } else if ( frustumTest ) {`)
    .replace('return mix( 1.0, shadow, shadowIntensity );', `vec2 rim = abs( shadowCoord.xy - .5 ) * 2.; shadow = mix( shadow, 1., smoothstep( .88, .99, max( rim.x, rim.y ) ) ); // the edge of the map must not show on the ground
      return mix( 1.0, shadow, shadowIntensity );`);
  if (mine.includes('softSun(') && mine.includes('rim')) C[K] = C[K].slice(0, at) + soft + mine + C[K].slice(end); else console.warn('soft shadows: unknown three.js version');
}
// k: how wide the edge of a shadow gets per metre between the thing and its shadow. The real sun has .009; .032 looks right at the size of a phone
export function softShadows(sun, on, k = .032) { const s = sun.shadow, c = s.camera; s.radius = on ? 8 + 10 * k / .004 / (c.right - c.left) : 1; } // the reach is right for a shadow camera that sees 250 m deep
// Leaves and cloth. A thin thing lit from behind glows in its own colour. mask: GLSL, 0..1, which parts are thin (vColor is the colour of the part)
export function thin(mat, { mask = '1.', amount = .8, tint = [1, 1, 1], name = '' } = {}) {
  const before = mat.onBeforeCompile, key = mat.customProgramCacheKey; mat.onBeforeCompile = (sh, r) => {
    if (before) before.call(mat, sh, r); if (!sh.uniforms.uTsun) { sh.uniforms.uTsun = U.uSun; }
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTsun;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      { float th=clamp(${mask},0.,1.); if(th>.01){ vec3 L=directionalLights[0].direction; float bk=max(-dot(normal,L),0.), eye=max(dot(-normalize(vViewPosition),L),0.); float open=1.;
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
        DirectionalLightShadow ts=directionalLightShadows[0]; open=receiveShadow?getShadow(directionalShadowMap[0],ts.shadowMapSize,ts.shadowIntensity,-.0024,1.,vDirectionalShadowCoord[0]):1.; /* its own shadow does not count */
        #endif
        vec3 c=diffuseColor.rgb*vec3(${tint.map(v => v.toFixed(2)).join(',')}); reflectedLight.directDiffuse+=directionalLights[0].color*RECIPROCAL_PI*c*open*th*${amount.toFixed(2)}*(.30*bk+.70*sqrt(bk)*(.45+.95*eye*eye*eye*eye)); } }
      #endif`);
  };
  mat.customProgramCacheKey = () => 'thin' + mask + amount + tint + name + (key ? key.call(mat) : ''); return mat;
}
// Cloth on a pole at x = 0 that streams along +x: it waves in the wind and its light follows the folds. free: GLSL, 0 at the pole to 1 at the loose end
export function cloth(mat, { free = 'clamp(position.x,0.,1.)', deep = .10 } = {}) {
  const before = mat.onBeforeCompile, key = mat.customProgramCacheKey; mat.onBeforeCompile = (sh, r) => {
    if (before) before.call(mat, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCloth;'); sh.uniforms.uCt = U.uTime; sh.uniforms.uCw = U.uWind;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uCt,uCw; varying float vCloth;').replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      float cF=${free}, cP=0.; vCloth=cF;
      #ifdef USE_INSTANCING
      cP=instanceMatrix[3].x*.7+instanceMatrix[3].z*1.1;
      #endif
      float cT=uCt*(3.4+3.*uCw)+cP, cA=${deep.toFixed(3)}*(.55+.6*min(uCw,1.6))*cF, c1=position.x*7.-cT+position.y*1.7, c2=position.x*12.5-cT*1.7+position.y*3.1; if(cF>.001) objectNormal=normalize(vec3(-cA*(7.*cos(c1)+4.4*cos(c2)),-cA*(1.7*cos(c1)+1.1*cos(c2)),1.));`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.z+=cA*(sin(c1)+.35*sin(c2)); transformed.y-=cF*cF*.10*max(0.,1.1-uCw);');
  };
  mat.customProgramCacheKey = () => 'cloth' + free + deep + (key ? key.call(mat) : ''); return mat;
}
