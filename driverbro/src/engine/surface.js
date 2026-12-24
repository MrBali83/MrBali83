import { U } from './uniforms.js';
import { FINE_GLSL, fineU } from './detail.js';
// Makes plain vertex-coloured things look weathered: grain, stains, blown sand on top, darker and dirtier where they meet the ground.
// Costs two texture reads and no extra triangles. `rock` adds layers and a rough surface. Works on single and instanced meshes.
export function weathered(mat, { rock = false, dust = .5, grain = 1, foot = 1, sand = [.80, .59, .35], wall = false } = {}) { // wall: plaster that has fallen off in places and shows the mud bricks; the material sets vWall to 1 where there is plaster
  const before = mat.onBeforeCompile; mat.onBeforeCompile = (sh, r) => {
    if (before) before(sh, r); fineU(sh); for (const k of ['Noise', 'Off', 'Snow', 'Wet', 'Detail']) sh.uniforms['uW' + k] = U['u' + k]; // names of their own, so a material that already uses these still compiles
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uWOff; varying vec3 vWp,vWn; varying float vFoot;').replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 q=vec4(transformed,1.); vec3 n=objectNormal; float s=1.;
      #ifdef USE_INSTANCING
      q=instanceMatrix*q; n=mat3(instanceMatrix)*n; s=length(instanceMatrix[1].xyz);
      #endif
      vWp=(modelMatrix*q).xyz+vec3(uWOff.x,0.,uWOff.y); vWn=mat3(modelMatrix)*n; vFoot=position.y*s; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uWNoise; uniform float uWSnow,uWWet,uWDetail; varying vec3 vWp,vWn; varying float vFoot; vec4 gWa; vec3 gFn; ${FINE_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      gFn=vec3(0.); gWa=vec4(.5); float fp=sqrt(length(dFdx(vWp))*length(dFdy(vWp))); /* metres per pixel: from above the camera is far away but sees sharply */ if(uWDetail>.5&&max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b))<1.5){ vec3 n=normalize(vWn+vec3(0.,1e-5,0.));
        ${rock ? 'vec2 q=vec2(vWp.x*.86+vWp.y*.41,vWp.z*.86+vWp.y*.77), q2=q; /* slanted: no seams on round shapes */' : 'vec2 q=n.y*n.y>.4?vWp.xz:vec2(abs(n.x)>abs(n.z)?vWp.z:vWp.x,vWp.y), q2=n.y*n.y>.4?q:q*vec2(1.,.4)+7.; /* rain runs down a wall */'} gWa=texture2D(uWNoise,q/4.); vec4 b=texture2D(uWNoise,q2/32.);
        diffuseColor.rgb*=1.+${grain.toFixed(2)}*(.34*(b.r-.5)+.26*(gWa.g-.5)+.20*(gWa.b-.5));
        ${rock ? `float ly=vWp.y*3.1+2.2*b.g+1.1*gWa.r; diffuseColor.rgb*=.90+.16*sin(ly)+.07*sin(ly*2.7+1.3); diffuseColor.rgb*=1.-.42*smoothstep(.045,.0,abs(gWa.a-.52))*smoothstep(.40,.60,b.a); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.12,.86,.68),smoothstep(.45,.70,b.a)*.6);` : ''}
        float up=smoothstep(.45,.95,n.y), low=1.-smoothstep(-.1,1.1,vFoot+.5*(gWa.r-.5)); vec3 sd=vec3(${sand.map(v => v.toFixed(3)).join(',')});
        ${wall ? `if(vWall>.5&&n.y*n.y<.4){ float hue=fract(dot(vColor.rgb,vec3(37.,71.,53.))); diffuseColor.rgb*=mix(vec3(1.),hue>.66?vec3(.62,.78,.86):hue>.33?vec3(.80,.55,.42):vec3(1.),(1.-smoothstep(1.10,1.13,vFoot+.05*gWa.r))); /* many houses have a painted lower part */ float pl=b.a*.62+gWa.r*.38+.10*(1.-smoothstep(.2,1.6,vFoot)), hole=smoothstep(.672,.686,pl);
          diffuseColor.rgb*=1.-.45*smoothstep(.652,.672,pl)*(1.-hole); if(hole>0.){ vec2 bq=vec2(q.x/.46,q.y/.17); float row=floor(bq.y); bq.x+=.5*mod(row,2.); vec2 bf=abs(fract(bq)-.5); float fw=max(fwidth(q.x)/.46,fwidth(q.y)/.17), mor=max(smoothstep(.44-fw,.47+fw,bf.x),smoothstep(.38-fw,.43+fw,bf.y))*(1.-smoothstep(.35,.9,fw)), id=fract(sin(dot(vec2(floor(bq.x),row),vec2(12.98,78.23)))*43758.5);
            diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.40,.225,.125)*(.74+.5*mix(id,.5,smoothstep(.3,.8,fw))),vec3(.30,.225,.155),mor)*(.85+.3*gWa.b),hole); } }` : ''}
        diffuseColor.rgb=mix(diffuseColor.rgb,sd,${dust.toFixed(2)}*max(up*smoothstep(.36,.62,b.g*.6+gWa.r*.4),low*.55)*(1.-.6*uWWet));
        diffuseColor.rgb*=1.-${(.38 * foot).toFixed(2)}*(1.-smoothstep(-.05,.55,vFoot))*(1.-up); diffuseColor.rgb*=1.-.28*uWWet;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.89,.94),uWSnow*up*.9);
        float nr=uFine*(1.-smoothstep(.024,.085,fp)); if(nr>.01){ // close by: pores, chips and grain that catch the light
          vec4 f1=texture2D(uWNoise,q*1.15), f2=texture2D(uWNoise,q*.42+.31); gFn=(f1.bgb-.5)*vec3(1.,1.,-1.)*${rock ? '1.1' : '.42'}+(f2.gbr-.5)*${rock ? '1.2' : '.34'}; gFn*=nr;
          ${rock ? 'float le=vWp.y*9.+5.*f2.r+2.*b.g, ed=cos(le); gFn.y+=ed*.38*nr*(1.-n.y*n.y); diffuseColor.rgb*=1.+nr*(.22*sin(le)*(1.-n.y*n.y)+.50*(f1.b-.5)+.45*(f2.g-.5)); float ck=smoothstep(.035,.0,abs(f2.a-.5)); diffuseColor.rgb*=1.-.38*ck*nr;'
        : `float br=smoothstep(1.55,1.9,vColor.r/max(vColor.b,.004))*(1.-smoothstep(.16,.26,vColor.r))*step(.012,vColor.r); /* dark brown is wood: long grain */ vec4 wd=texture2D(uWNoise,vec2(q.x*2.6,q.y*.16)); diffuseColor.rgb*=1.+nr*mix(.34*(f1.b-.5)+.26*(f2.g-.5),1.3*(wd.g-.5)+.7*(wd.b-.5),br); gFn+=vec3(wd.g-.5,0.,wd.g-.5)*1.1*br*nr;`}
          ${wall ? 'if(vWall>.5&&n.y*n.y<.4){ float pl=b.a*.62+gWa.r*.38+.10*(1.-smoothstep(.2,1.6,vFoot)), rim=smoothstep(.664,.679,pl)*(1.-smoothstep(.679,.694,pl)); gFn.y+=rim*.9*nr; if(pl>.686){ vec2 bq=vec2(q.x/.46,q.y/.17); bq.x+=.5*mod(floor(bq.y),2.); vec2 bf=fract(bq)-.5; vec2 e=smoothstep(vec2(.36,.28),vec2(.47,.44),abs(bf))*sign(bf); gFn+=(abs(n.x)>abs(n.z)?vec3(0.,e.y,e.x):vec3(e.x,e.y,0.))*.8*nr; } }' : ''} } }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal=normalize(normal+(viewMatrix*vec4(gWa.rgb-.5,0.)).xyz*${rock ? '.85' : (.22 * grain).toFixed(2)}+(viewMatrix*vec4(gFn,0.)).xyz);`)
      .replace('#include <opaque_fragment>', `outgoingLight+=diffuseColor.rgb*uBnc*(.62-.38*normalize(vWn+vec3(0.,1e-5,0.)).y)*exp(-max(vFoot,0.)*.34); // sunlit ground lights what stands on it\n      #include <opaque_fragment>`);
  };
  // the key also holds the text of whatever was wrapped around this later (walking legs, dents); without it three.js hands every such material the same program
  mat.customProgramCacheKey = () => 'weathered' + [rock, dust, grain, foot, sand, wall, before && before.toString().length].join() + mat.onBeforeCompile; return mat;
}
