// The heavy effects from DriverBro's engine: switches in Settings, all off until the player wants them. Each one costs speed.
import * as THREE from 'three';
import { U, Mirror, softShadows } from 'engine';
export const EXTRAS = [['fog', 'Volumetric fog', 'Mist with depth, sun rays between the houses and headlight beams at night', 1], ['soft', 'Soft shadows', 'Shadows get softer the further they fall', 0], ['caus', 'Water caustics', 'Nets of sunlight on the sea floor and finer waves', 0], ['fine', 'Surface detail', 'Stones, grit, grained leather and steel, metallic paint', 0], ['wild', 'Rich ground', 'Thick grass and loose stones around the car', 0], ['mirror', 'Mirror reflections', 'Cars, houses and clouds reflected in the sea and on wet streets', 0], ['sky', 'Cinematic sky', 'Glowing sunrise and sunset, finer clouds, more stars', 0], ['film', 'Cinematic colours', 'Brightness adapts like your eyes, film look', 1], ['aa', 'Smoother edges', 'Less stair steps on roofs, wires and cars', 1]]; // the last number: 1 needs the light effects
export const SETS = { off: [], low: ['caus', 'sky'], medium: ['caus', 'sky', 'film', 'aa'], high: ['caus', 'sky', 'film', 'aa', 'mirror', 'fog', 'wild'], ultra: EXTRAS.map(e => e[0]) }; // one tap for all of them
const SHADOW = [0, 1024, 2048, 4096], SHARP = [0, .64, .82], step = (v, n) => Number.isInteger(v) && v > 0 && v <= n ? v : 0; // 0 = automatic, and the full sharpness
export const cleanExtras = g => { const o = g && typeof g === 'object' ? g : {}; return { ...Object.fromEntries(EXTRAS.map(([k]) => [k, o[k] === true])), sh: step(o.sh, 3), res: step(o.res, 2), noao: o.noao === true }; };
const REST = ['aa', 'soft', 'mirror', 'fine', 'fog', 'wild']; // on a slow moment they rest one at a time: the dearest that is seen the least goes first
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), LIGHT = new THREE.Color(), DARK = new THREE.Color(), DUST = new THREE.Color();
export class Extras {
  constructor(R, G) { this.G = G; this.mirror = new Mirror(R); this.fog = { thick: 0, high: 8, patchy: .7, far: 120, sun: G.sun, light: LIGHT, dark: DARK }; }
  tired = 0; // how many of REST are resting
  tire() { while (this.tired < REST.length) { const shown = this.on(REST[this.tired]); this.tired++; if (shown) return true; } return false; }
  wake() { while (this.tired > 0) if (this.on(REST[--this.tired])) return true; return false; }
  resting(k) { const i = REST.indexOf(k); return i >= 0 && i < this.tired; }
  on(k) { const G = this.G; return !!G.save.gfx[k] && !this.resting(k) && (EXTRAS.find(e => e[0] === k)[3] ? G.post.on > 0 : G.level() !== 'low'); }
  set() { const now = EXTRAS.map(e => e[0]).filter(k => this.G.save.gfx[k]).sort().join(); return Object.keys(SETS).find(p => [...SETS[p]].sort().join() === now) || ''; }
  shadowSize(auto) { return SHADOW[this.G.save.gfx.sh] || auto; }
  get sharpness() { return SHARP[this.G.save.gfx.res]; }
  held() { // why something that is switched on does not show
    const and = l => l.map(e => e[1]).join(' and '), on = EXTRAS.filter(e => this.G.save.gfx[e[0]]), rest = on.filter(e => !this.on(e[0])), tired = rest.filter(e => this.resting(e[0])); if (!on.length) return ''; if (!rest.length) return 'If the game gets slow, switch one off again.'; if (tired.length && this.G.level() !== 'low') return `Resting now to keep the game smooth: ${tired.map(e => e[1]).join(', ')}. ${tired.length > 1 ? 'They come' : 'It comes'} back when there is room.`; return this.G.level() === 'low' ? 'These need Medium graphics or better.' : `${and(rest)} ${rest.length > 1 ? 'need' : 'needs'} "Light effects and reflections" on, and Medium graphics or better.`;
  }
  text() { return `${EXTRAS.filter(e => this.G.save.gfx[e[0]]).map(e => e[0] + (this.on(e[0]) ? '' : ' resting')).join(' ') || 'none'}, shadows ${this.G.save.gfx.sh ? this.shadowSize() : 'auto'}, sharpness ${this.sharpness ? Math.round(this.sharpness * 100) + '%' : 'full'}${this.G.save.gfx.noao ? ', no contact shadows' : ''}`; }
  shadows() { softShadows(this.G.sun, this.on('soft')); }
  mist(cam, ground) { // a breath of haze by day, more near the ground at night, real banks in foggy weather
    if (!this.on('fog')) return null; const w = this.G.weather, f = this.fog, n = U.uNight.value, up = clamp((cam.position.y - ground - 14) / 40, 0, 1); f.thick = (.0032 + .0050 * n + .022 * w.fog + .0025 * w.rain + .009 * w.sand) * (1 - .55 * up); f.high = 7 + 9 * w.fog + 16 * w.sand + 6 * w.rain; f.patchy = .85 - .12 * w.fog;
    LIGHT.copy(U.uSunC.value).multiplyScalar((.62 + .45 * w.fog) * (1 - .55 * w.cloud) * (1 - .45 * n)); if (w.sand > .1) LIGHT.lerp(DUST.setRGB(LIGHT.r, LIGHT.r * .7, LIGHT.r * .42), Math.min(1, w.sand)); DARK.copy(U.uSkyH.value).multiplyScalar(.50 + .16 * w.cloud).lerp(U.uSkyT.value, .18); return f;
  }
  // before the picture: true when the mirror does the reflections. sea: metres to the waterline, y: height of the ground at the car
  reflect(scene, cam, { sea, y, w, h, hide, peek, fresh }) {
    U.uCaus.value = this.on('caus') ? 1 : 0; U.uFine.value = this.on('fine') ? 1 : 0; U.uRich.value = this.on('sky') ? 1 : 0; const m = this.mirror; if (!this.on('mirror')) { if (m.t) m.off(); return false; } const wet = Math.min(1, this.G.weather.wet * 2), near = sea < 60 && !(wet > .6 && sea > 25); if (!near && wet < .05) { m.rest(); return false; }
    const k = this.G.level() === 'ultra' ? .42 : .32, was = peek.value.w; peek.value.w = -1e4; /* no hole in the houses there */ try { m.update(scene, cam, { y: near ? -.02 : y, w: w * k, h: h * k, strength: near ? 1 : wet, fresh, hide }); } finally { peek.value.w = was; } return true;
  }
}
