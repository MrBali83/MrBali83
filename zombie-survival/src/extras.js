// Turns the choices of quality.js into what the engine draws. Everything that is off costs nothing.
import * as THREE from 'three';
import { U, Mirror, softShadows } from 'engine';
import { valueOf, capped, NEEDS, OPTIONS } from './quality.js';
const SHADOW = [0, 512, 1024, 2048, 4096], MIST = [0, 6, 4, 3], REACH = [0, 70, 95, 120], SOFT = [0, 0, .018, .032], GLASS = [0, .22, .32, .42], SEEN = [0, .6, .8, 1], SHARE = [0, .35, .65, 1], GRASS = [0, .3, .65, 1], BLADES = [0, .35, .65, 1], CLEAR = [0, 1, 4, 8], GRADE = [0, .55, 1], FINE = [0, .4, .7, 1];
// What gets less when the game is slow, one step at a time: what costs much and is seen little goes first. Shadows never go completely: that would build all shaders anew in the middle of a run
const REST = [['aa', 1], ['soft', 1], ['sh', 2], ['mirror', 2], ['part', 2], ['fog', 1], ['mirror', 1], ['wild', 1], ['fine', 0], ['sh', 1], ['soft', 0], ['mirror', 0], ['veg', 2], ['ao', 0], ['wild', 0], ['fog', 0], ['part', 1], ['veg', 1]], NAME = Object.fromEntries(OPTIONS.map(o => [o[0], o[1]]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), LIGHT = new THREE.Color(), DARK = new THREE.Color(), DUST = new THREE.Color();
export class Extras {
  constructor(R, G) { this.G = G; this.mirror = new Mirror(R); this.fog = { thick: 0, high: 8, patchy: .7, far: 120, sun: G.sun, light: LIGHT, dark: DARK }; }
  tired = 0; // how many steps of REST are taken
  v(k, full = false) { const G = this.G; let v = valueOf(G.save.gx, G.level(), k); if (G.save.q === 'auto') v = capped(G.save.gx, G.level(), k, v); if (!full) for (let i = 0; i < this.tired; i++) if (REST[i][0] === k) v = Math.min(v, REST[i][1]); return v; }
  tire() { while (this.tired < REST.length) { const k = REST[this.tired][0], was = this.v(k), on = this.on(k); this.tired++; if (on && this.v(k) < was) return true; } return false; }
  wake() { while (this.tired > 0) { const k = REST[this.tired - 1][0], was = this.v(k); this.tired--; if (this.v(k) > was && this.on(k)) return true; } return false; }
  on(k) { if (this.v(k) < 1) return false; const n = NEEDS[k]; return !n || (n[0] === 'post' ? this.G.post.on >= n[1] : this.v(n[0]) >= n[1]); }
  get shadowSize() { return SHADOW[this.v('sh')]; }
  get samples() { return [0, 2, 4][this.v('aa')]; } // how often every edge is looked at
  get particles() { return SHARE[this.v('part')]; }
  get sight() { return SEEN[this.v('dist')]; }
  get blades() { return BLADES[this.v('wild')]; }
  get film() { return this.on('film') ? GRADE[this.v('film')] : 0; }
  get glow() { return this.on('bloom') ? GRADE[this.v('bloom')] : 0; }
  resting() { const l = new Set(); for (const [k] of REST.slice(0, this.tired)) if (this.v(k) < this.v(k, true)) l.add(NAME[k]); return [...l]; }
  text() { const G = this.G, g = G.save.gx; return `${g.none ? 'all extras off, ' : ''}${OPTIONS.map(([k]) => { const f = this.v(k, true), v = this.v(k); return `${k}${f}${v < f ? '>' + v : ''}${v && !this.on(k) ? '(off)' : ''}${!g.none && k in g.set ? '*' : ''}`; }).join(' ')}, scale ${g.res}%${g.dyn ? ' dynamic' : ''}${g.adapt ? ', adaptive' : ''}${g.even ? ', even pace' : ''}`; }
  shadows() { const v = this.on('soft') ? this.v('soft') : 0, sun = this.G.sun; if (v > 1) softShadows(sun, true, SOFT[v]); else { softShadows(sun, false); if (v) sun.shadow.radius = 3; } } // Low is the normal filter, only wider, and costs nothing more
  post() { // sizes and passes of the light effects, after the picture got its size
    const p = this.G.post; if (!p.on || !p.a) return; const n = this.samples; if (p.a.samples !== n) { p.a.depthTexture.dispose(); p.a.dispose(); p.a.samples = n; }
    if (p.ot) { const d = this.v('ao') === 1 ? 4 : 2, w = Math.max(2, p.w / d | 0), h = Math.max(2, p.h / d | 0); if (p.ot.width !== w || p.ot.height !== h) p.ot.setSize(w, h); }
    if (!this.hooked) { this.hooked = true; const pass = p.pass.bind(p); p.pass = (m, to) => { if ((m === p.lift || m === p.down || m === p.up) && !this.glow) return; pass(m, to); }; } // no glow: its eight passes are not drawn at all
  }
  fogSize() { const p = this.G.post, d = MIST[this.v('fog')]; if (!d || !p.on) return; const w = Math.ceil(p.w / d), h = Math.ceil(p.h / d); if (p.f && p.f.width === w && p.f.height === h) return; if (p.f) { p.f.setSize(w, h); p.f0.setSize(w, h); } else [p.f, p.f0] = [0, 1].map(() => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false })); }
  textures() { const v = this.v('tex'), a = CLEAR[v]; U.uDetail.value = v > 1 ? 1 : 0; for (const t of [U.uNoise.value, U.uWater.value]) if (t && t.anisotropy !== a) { t.anisotropy = a; t.needsUpdate = true; } }
  grass(g) { if (!g) return; const u = g.userData; if (u.full === undefined) u.full = g.count; g.count = Math.round(u.full * GRASS[this.v('veg')]); } // it stands in no order, so fewer means thinner everywhere
  mist(cam, ground) { // a breath of haze by day, more near the ground at night, real banks in foggy weather
    if (!this.on('fog')) return null; this.fogSize(); this.fog.far = REACH[this.v('fog')]; const w = this.G.weather, f = this.fog, n = U.uNight.value, up = clamp((cam.position.y - ground - 14) / 40, 0, 1); f.thick = (.0032 + .0050 * n + .022 * w.fog + .0025 * w.rain + .009 * w.sand) * (1 - .55 * up); f.high = 7 + 9 * w.fog + 16 * w.sand + 6 * w.rain; f.patchy = .85 - .12 * w.fog;
    LIGHT.copy(U.uSunC.value).multiplyScalar((.62 + .45 * w.fog) * (1 - .55 * w.cloud) * (1 - .45 * n)); if (w.sand > .1) LIGHT.lerp(DUST.setRGB(LIGHT.r, LIGHT.r * .7, LIGHT.r * .42), Math.min(1, w.sand)); DARK.copy(U.uSkyH.value).multiplyScalar(.50 + .16 * w.cloud).lerp(U.uSkyT.value, .18); return f;
  }
  // before the picture: true when the mirror does the reflections. sea: metres to the waterline, y: height of the ground at the car
  reflect(scene, cam, { sea, y, w, h, hide, peek, fresh }) {
    U.uCaus.value = GRADE[this.v('caus')]; U.uFine.value = FINE[this.v('fine')]; U.uRich.value = GRADE[this.v('sky')]; const m = this.mirror; if (!this.on('mirror')) { if (m.t) m.off(); return false; } const wet = Math.min(1, this.G.weather.wet * 2), near = sea < 60 && !(wet > .6 && sea > 25); if (!near && wet < .05) { m.rest(); return false; }
    const q = this.v('mirror'), k = GLASS[q], was = peek.value.w; peek.value.w = -1e4; /* no hole in the houses there */ try { m.update(scene, cam, { y: near ? -.02 : y, w: w * k, h: h * k, strength: near ? 1 : wet, fresh, hide, every: q === 1 ? 3 : 2 }); } finally { peek.value.w = was; } return true;
  }
}
