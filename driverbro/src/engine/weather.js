import * as THREE from 'three';
import { U } from './uniforms.js';
// Weather: a handful of 0..1 amounts that drift towards a target. Light, sky, sand, grip, dust, grass and sound all read them.
const K = ['cloud', 'rain', 'snow', 'fog', 'wind', 'storm', 'sand'];
const of = o => ({ cloud: 0, rain: 0, snow: 0, fog: 0, wind: .3, storm: 0, sand: 0, ...o });
export const KINDS = { clear: of({ cloud: .1 }), cloudy: of({ cloud: .75, wind: .45 }), rain: of({ cloud: .85, rain: .7, fog: .18, wind: .5 }), fog: of({ cloud: .55, fog: 1, wind: .1 }), storm: of({ cloud: 1, rain: 1, fog: .28, wind: 1, storm: 1 }), sand: of({ cloud: .30, wind: 1, sand: 1 }) };
export class Weather {
  constructor(scene) {
    Object.assign(this, KINDS.clear); this.wet = 0; this.white = 0; this.flash = 0; this.next = 60; this.t = 0; this.bolt = 9; this.auto = 'clear'; this.real = null; this.onThunder = null; this.room = null; /* amounts that overrule everything, for players who share one sky */
    const cap = 1500, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const s = new Float32Array(cap * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4));
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uC: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3(44, 26, 44) }, uV: { value: new THREE.Vector3(0, -30, 0) }, uLen: { value: 1 }, uW: { value: .0011 }, uCol: { value: new THREE.Color() }, uA: { value: 0 }, uSnowy: { value: 0 } },
      vertexShader: `attribute vec4 aS; uniform float uT,uLen,uW,uSnowy; uniform vec3 uC,uB,uV; varying vec2 vP; varying float vF;
      void main(){ vec3 v=uV*(.85+.3*aS.w); vec3 p=mod(aS.xyz*uB+v*uT-uC,uB)-uB*.5; p.xz+=uSnowy*vec2(sin(uT*1.3+aS.w*40.),cos(uT*1.1+aS.x*40.))*.5; p+=uC; // the box of drops travels with the player
        vec3 d=normalize(v), e=cameraPosition-p; float l=length(e); vec3 s=cross(d,e/l); s/=max(length(s),.05); float w=uW*max(l,3.)*(1.+uSnowy*2.6); vec3 a=mix(d*uLen*.9,normalize(cross(s,e/l))*w*2.,uSnowy);
        vP=vec2(position.x,position.y); vF=smoothstep(.5,2.5,l)*(.45+.55*aS.w); gl_Position=projectionMatrix*viewMatrix*vec4(p+s*w*position.x-a*(position.y-.5*uSnowy),1.); }`,
      fragmentShader: `uniform vec3 uCol; uniform float uA,uSnowy; varying vec2 vP; varying float vF;
      void main(){ float r=length(vec2(vP.x,vP.y*2.-1.)); float a=mix((1.-abs(vP.x))*vP.y*(1.-vP.y)*3.,1.-smoothstep(.35,1.,r),uSnowy); gl_FragColor=vec4(uCol,a*uA*vF);
      #include <colorspace_fragment>
      }` });
    this.cap = cap; this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.visible = false; scene.add(this.mesh);
  }
  target(mode) { return this.room ? this.room : mode === 'real' ? this.real || KINDS.clear : mode === 'auto' ? KINDS[this.auto] : KINDS[mode] || KINDS.clear; }
  update(dt, mode, focus, ox, oz, amount, light, high) {
    this.t += dt; if (mode === 'auto' && (this.next -= dt) < 0) { const r = Math.random(); this.auto = this.auto !== 'clear' && r < .7 ? 'clear' : ['clear', 'cloudy', 'rain', 'fog', 'storm', 'sand'][r * 6 | 0]; this.next = (this.auto === 'clear' ? 150 : 60) + Math.random() * 60; }
    const T = this.target(mode), k = 1 - Math.exp(-dt * .35); for (const n of K) { this[n] += (T[n] - this[n]) * k; if (Math.abs(T[n] - this[n]) < .002) this[n] = T[n]; }
    this.wet += (Math.min(1, this.rain * 1.5) - this.wet) * (1 - Math.exp(-dt * (this.rain > this.wet * .6 ? .16 : .02))); this.white += (Math.min(1, this.snow * 1.4) - this.white) * (1 - Math.exp(-dt * .05)); // sand soaks fast and dries slowly
    this.flash *= Math.exp(-dt * 7); if (this.storm > .5 && (this.bolt -= dt) < 0) { this.bolt = 9 + Math.random() * 14; this.flash = 1; if (this.onThunder) this.onThunder(.4 + Math.random() * 2.2); }
    U.uWet.value = this.wet; U.uSnow.value = this.white; U.uCov.value = this.cloud; U.uWind.value = .45 + this.wind * 1.5; U.uRain.value = this.rain; U.uGust.value = Math.min(1, Math.max(0, this.wind - .38) * 1.6 + this.sand * .3) * (1 - this.rain);
    const f = Math.max(this.rain, this.snow, this.sand), dry = this.sand > Math.max(this.rain, this.snow), m = this.mesh; m.visible = f > .02 && amount > 0; if (!m.visible) return; const q = this.mat.uniforms, sn = this.snow > this.rain ? 1 : 0; m.geometry.instanceCount = Math.min(this.cap, amount * (.25 + .75 * f)) | 0;
    q.uSnowy.value = sn; dry ? q.uV.value.set(30, -1.6, 8) : q.uV.value.set(this.wind * (sn ? 3.5 : 9), sn ? -2.6 : -27, this.wind * (sn ? 1 : 2.5)); q.uT.value = this.t % 997; q.uLen.value = high ? 2.2 : 1.05; q.uW.value = high ? .0013 : .0011; q.uB.value.set(high ? 62 : 40, high ? 30 : 24, high ? 80 : 40); q.uC.value.copy(focus); this.off = [ox, oz]; dry ? q.uCol.value.copy(light).multiply(SAND) : q.uCol.value.copy(light).lerp(WHITE, .35); q.uA.value = dry ? .34 * f : sn ? .85 : .46 + .2 * f;
  }
  label() { const s = this.storm > .5 ? 'storm' : this.snow > .2 ? 'snow' : this.rain > .15 ? 'rain' : this.sand > .4 ? 'sandstorm' : this.fog > .5 ? 'fog' : this.cloud > .5 ? 'cloudy' : 'clear'; return s; }
}
const WHITE = new THREE.Color('#dfe8f0'), SAND = new THREE.Color(1.0, .78, .50);
/* ---------- real weather ---------- */
// WMO weather code + cloud %, mm of rain per hour and km/h of wind -> our amounts
export function fromReal(c) {
  const code = c.weather_code | 0, r = v => Math.min(1, Math.max(0, v)), w = of({ cloud: r((c.cloud_cover ?? 0) / 100), wind: r((c.wind_speed_10m ?? 8) / 55) });
  const level = { 51: .22, 53: .32, 55: .45, 56: .3, 57: .45, 61: .4, 63: .7, 65: 1, 66: .4, 67: .9, 80: .45, 81: .75, 82: 1, 95: .85, 96: .9, 97: 1, 99: 1 }[code], snow = { 71: .35, 73: .65, 75: 1, 77: .3, 85: .5, 86: 1 }[code];
  if (level) { w.rain = level; w.cloud = Math.max(w.cloud, .7); w.fog = level * .25; } if (snow) { w.snow = snow; w.cloud = Math.max(w.cloud, .7); w.fog = snow * .35; } if (code === 45 || code === 48) { w.fog = 1; w.cloud = Math.max(w.cloud, .5); } if (code >= 95) { w.storm = 1; w.wind = Math.max(w.wind, .7); } if (!level && !snow && code < 45 && (c.wind_speed_10m ?? 0) > 45) w.sand = r((c.wind_speed_10m - 40) / 25); /* a strong dry wind lifts the desert */ return w;
}
export const wmo = c => c >= 95 ? 'Thunderstorm' : c >= 85 ? 'Snow showers' : c >= 80 ? 'Rain showers' : c >= 71 ? 'Snow' : c >= 61 ? 'Rain' : c >= 51 ? 'Drizzle' : c >= 45 ? 'Fog' : ['Clear', 'Mostly clear', 'Partly cloudy', 'Overcast'][c] || 'Clear';
export async function fetchReal(lat, lon) { // the position is rounded to about 10 km before it leaves the phone
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), 12000), n = v => (Math.round(v * 10) / 10).toFixed(1);
  try { const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${n(lat)}&longitude=${n(lon)}&current=temperature_2m,weather_code,cloud_cover,wind_speed_10m&timezone=auto`, { signal: ac.signal, cache: 'no-store' }); if (!r.ok) throw Error('weather ' + r.status); const c = (await r.json()).current; if (!c || typeof c.weather_code !== 'number') throw Error('weather reply'); return c; } finally { clearTimeout(to); }
}
