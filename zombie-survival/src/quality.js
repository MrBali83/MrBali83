// The graphics choices: every single one, the five profiles, and which profile fits which phone. No drawing here, so it can be tested alone.
const three = ['Off', 'Low', 'Med', 'High'], two = ['Off', 'Low', 'High'], sizes = ['Low', 'Med', 'High']; // sizes start at 1: they can be small, but never gone
export const OPTIONS = [ // key, name, what it does, the steps, heading
  ['sh', 'Shadow quality', 'How sharp the shadows are. Off removes them', [...three, 'Max'], 'Light and shadow'],
  ['soft', 'Soft shadows', 'Shadows get softer the further they fall', three],
  ['ao', 'Ambient occlusion', 'Dark corners under and between things', two],
  ['bloom', 'Bloom', 'Lamps, fire and the sun glow', two],
  ['fog', 'Volumetric fog', 'Mist with depth, sun rays and headlight beams', three, 'Air and sky'],
  ['sky', 'Cinematic sky', 'Glowing sunrise and sunset, finer clouds, more stars', two],
  ['part', 'Particle quality', 'Dust, smoke, spray, rain and snow', sizes],
  ['dist', 'Draw distance', 'How far you see before the haze begins', sizes],
  ['fine', 'Surface detail', 'Stones, grit, grained leather, metallic paint', three, 'Ground and water'],
  ['wild', 'Rich ground', 'Thick grass and loose stones around the car', three],
  ['veg', 'Vegetation density', 'How much dry grass grows on the map', sizes],
  ['tex', 'Texture quality', 'How clear the ground stays at a flat angle', sizes],
  ['caus', 'Water caustics', 'Nets of sunlight on the sea floor', two],
  ['mirror', 'Mirror reflections', 'Cars, houses and clouds in the sea and on wet streets', three],
  ['post', 'Post processing', 'The light effects over the whole picture. High adds simple reflections on wet ground', two, 'The finished picture'],
  ['film', 'Cinematic colours', 'Brightness adapts like your eyes, film look', two],
  ['aa', 'Smoother edges', 'Anti-aliasing: less stair steps on roofs and cars', two],
  ['mb', 'Motion blur', 'Fast things smear a little', ['Off', 'On']],
];
export const KEYS = OPTIONS.map(o => o[0]), low = k => STEPS[k][0] === 'Off' ? 0 : 1, top = k => STEPS[k].length - 1 + low(k);
const STEPS = Object.fromEntries(OPTIONS.map(o => [o[0], o[3]]));
export const NEEDS = { soft: ['sh', 1], ao: ['post', 2], bloom: ['post', 1], fog: ['post', 1], film: ['post', 1], mb: ['post', 1] }; // what cannot show without something else
const P = (label, pr, seg, s) => ({ label, pr, seg, set: Object.fromEntries(s.split(' ').map(q => q.split(':')).map(([k, v]) => [k, +v])) });
// pr: how many points the 3D picture has for each point of the page. seg: how fine the land is
export const PROFILES = {
  perf: P('Performance', 1, 90, 'sh:0 soft:0 ao:0 bloom:0 fog:0 sky:0 part:1 dist:1 fine:0 wild:0 veg:1 tex:1 caus:0 mirror:0 post:0 film:0 aa:0 mb:0'),
  low: P('Low', 1, 110, 'sh:0 soft:0 ao:0 bloom:0 fog:0 sky:0 part:1 dist:2 fine:0 wild:0 veg:2 tex:2 caus:0 mirror:0 post:0 film:0 aa:1 mb:0'),
  medium: P('Medium', 1.5, 140, 'sh:1 soft:0 ao:0 bloom:2 fog:0 sky:1 part:2 dist:3 fine:0 wild:0 veg:3 tex:2 caus:1 mirror:0 post:1 film:0 aa:1 mb:0'),
  high: P('High', 2, 160, 'sh:2 soft:1 ao:2 bloom:2 fog:1 sky:2 part:3 dist:3 fine:2 wild:1 veg:3 tex:3 caus:2 mirror:1 post:2 film:1 aa:1 mb:0'),
  ultra: P('Ultra', 3, 200, 'sh:3 soft:3 ao:2 bloom:2 fog:3 sky:2 part:3 dist:3 fine:3 wild:3 veg:3 tex:3 caus:2 mirror:3 post:2 film:2 aa:2 mb:0'),
};
export const ORDER = Object.keys(PROFILES), FRESH = () => ({ set: {}, none: false, res: 100, dyn: true, adapt: true, even: false });
const obj = o => o && typeof o === 'object' && !Array.isArray(o);
export function cleanChoice(o) { // whatever was in the save becomes something the game can use
  const f = FRESH(); if (!obj(o)) return f; if (obj(o.set)) for (const k of KEYS) { const v = o.set[k]; if (Number.isInteger(v) && v >= low(k) && v <= top(k)) f.set[k] = v; }
  for (const k of ['none', 'dyn', 'adapt', 'even']) if (typeof o[k] === 'boolean') f[k] = o[k]; if (o.res >= 50 && o.res <= 100) f.res = Math.round(o.res / 5) * 5; return f;
}
export function fromOld(s) { // the choices of versions up to 0.48.0, so that the picture stays as it was until somebody picks something new
  const f = FRESH(), g = obj(s.gfx) ? s.gfx : {}; for (const k of ['fog', 'soft', 'caus', 'fine', 'wild', 'mirror', 'sky', 'film', 'aa']) f.set[k] = g[k] === true ? top(k) : k === 'aa' ? 1 : 0;
  if ([1, 2, 3].includes(g.sh)) f.set.sh = g.sh + 1; if (g.noao === true) f.set.ao = 0; if (s.fx === false) f.set.post = 0; if (s.mb === true) f.set.mb = 1; f.res = g.res === 1 ? 65 : g.res === 2 ? 80 : 100; f.dyn = f.adapt = s.q === 'auto' || !s.q; return f;
}
export const capped = (c, level, k, v) => level === 'perf' && c.adapt ? Math.min(v, PROFILES.perf.set[k]) : v; // where the game has sunk to the fastest profile by itself, no single choice from before keeps it slow
export const valueOf = (c, level, k) => c.none ? low(k) : c.set[k] ?? PROFILES[level].set[k];
export function choose(c, level, k, v) { // one tap. What it needs comes along, so that no switch is on and does nothing
  c.none = false; c.set[k] = v; const n = NEEDS[k]; if (n && v > 0 && valueOf(c, level, n[0]) < n[1]) c.set[n[0]] = n[1];
}
/* ---------- which profile to start with, before anything was measured ---------- */
// Rough strength of graphics chips, put together by hand from their class and year. Only a first guess: "Test my phone" measures.
const ADRENO = [[505, 5], [509, 8], [512, 10], [530, 18], [540, 22], [613, 10], [616, 14], [619, 18], [620, 22], [630, 28], [640, 36], [643, 32], [644, 34], [650, 46], [660, 56], [710, 28], [720, 38], [730, 72], [735, 66], [740, 88], [750, 100], [810, 48], [825, 86], [830, 125], [840, 140]];
const MALI = { G31: 5, G51: 8, G52: 10, G57: 14, G68: 22, G71: 22, G72: 26, G76: 34, G77: 40, G78: 50, G610: 40, G615: 44, G710: 62, G715: 80, G720: 95, G725: 100, G925: 120 };
const XCLIPSE = { 530: 40, 540: 45, 550: 50, 920: 70, 940: 88, 950: 105, 960: 120 }, MALEOON = { 910: 50, 920: 60 };
export function strength(gpu) { // 0 when the chip is unknown
  const s = String(gpu || ''); let m; if ((m = /Adreno\D{0,8}(\d{3})/i.exec(s))) { let best = 5; for (const [n, v] of ADRENO) if (n <= +m[1] && Math.floor(n / 100) === Math.floor(+m[1] / 100)) best = v; return best; }
  if ((m = /(?:Mali|Immortalis)-(G\d+)/i.exec(s))) return MALI[m[1].toUpperCase()] || 25; if (/Mali-T/i.test(s)) return 8; if ((m = /Xclipse\s*(\d+)/i.exec(s))) return XCLIPSE[m[1]] || 60; if ((m = /Maleoon\s*(\d+)/i.exec(s))) return MALEOON[m[1]] || 50; if (/PowerVR/i.test(s)) return 7; return /SwiftShader|llvmpipe/i.test(s) ? 3 : 0;
}
export function guess({ gpu, ram = 0, cores = 0, area = 0 }) { // ram in GB, area: points of the page. A big tablet screen is more work for the same chip
  let s = strength(gpu) || 30; if (area > 6e5) s *= .8; const n = s < 32 ? 0 : s < 45 ? 1 : s < 60 ? 2 : s < 110 ? 3 : 4, most = ram && ram < 2.6 ? 0 : ram && ram < 3.7 ? 1 : cores && cores < 6 ? 2 : 4; return ORDER[Math.min(n, most)];
}
/* ---------- how smooth it runs ---------- */
export function stats(l) { // l: milliseconds of each picture. low1: the slowest hundredth, as FPS. even: how many pictures came on time
  if (!l.length) return { fps: 0, low1: 0, even: 0 }; const s = [...l].sort((a, b) => b - a), sum = s.reduce((a, b) => a + b, 0), n = Math.max(1, Math.round(s.length / 100)), mid = s[s.length >> 1]; let w = 0; for (let i = 0; i < n; i++) w += s[i];
  return { fps: 1000 * s.length / sum, low1: 1000 * n / w, even: Math.round(s.filter(v => v < mid * 1.5).length / s.length * 100) };
}
export class Frames { constructor(n = 600) { this.l = []; this.n = n; this.late = this.all = 0; } add(ms, due) { this.l.push(ms); if (this.l.length > this.n) this.l.shift(); this.all++; if (ms > due * 1.6 + 2) this.late++; } share() { const v = this.all ? this.late / this.all : 0; this.late = this.all = 0; return v; } stats() { return stats(this.l); } }
// Keeps the game smooth by itself: tick() twice a second. First a slightly smaller picture, then single effects, then a much smaller picture, then a lower profile.
// It comes back the same way, but slowly, and after every step down it waits longer, because a warm phone stays slow. Nothing changes more often than every two seconds.
// on: { dyn(), adapt(), resize(), rest() one effect less, false when none is left; wake() one more; lower() a lower profile, false at the lowest }
export const CRAWL = 24; // below this many pictures a second small steps take far too long
export class Adapt {
  constructor(on) { this.on = on; this.reset(); this.wait = 24; }
  reset() { this.scale = 1; this.done = []; this.bad = this.good = 0; this.bound = false; this.first = 0; this.vain = 0; this.soft = true; this.mark = 0; this.stuck = false; this.since = 99; }
  smaller(to) { if (!this.on.dyn() || this.bound || this.scale <= to + .01) return false; if (this.scale === 1) this.first = this.fps; this.scale = Math.max(to, Math.round((this.scale - .1) * 100) / 100); this.done.push('r'); this.on.resize(); return true; }
  effect() { if (!this.on.adapt() || !this.on.rest()) return false; this.done.push('e'); return true; }
  down() { // one step. false: there is nothing left to take away
    if (this.scale <= .7 && !this.bound && this.done.filter(d => d === 'r').length === this.done.length && this.fps < this.first * 1.06) { this.bound = true; this.scale = 1; this.done = []; this.on.resize(); } // three steps did not help: the picture is not what is slow
    if (this.smaller(.7) || this.effect() || this.smaller(.5)) { this.wait = Math.min(600, this.wait * (this.since < 60 ? 2 : 1.4)); this.since = 0; this.stuck = false; return true; }
    if (this.fps < 45 && this.on.adapt() && this.on.lower()) { const w = this.wait; this.reset(); this.wait = w; return true; } this.stuck = true; return false;
  }
  cool() { return this.smaller(.7) || this.effect() || this.smaller(.5); } // less heat, however fast it runs
  up() { const d = this.done.pop(); if (d === 'r') { this.scale = Math.min(1, Math.round((this.scale + .1) * 100) / 100); this.on.resize(); } else if (d === 'e') this.on.wake(); this.since = 0; }
  tick(fps, late = 0, warm = false) { // late: share of pictures that came too late. warm: the phone is hot, so nothing is added
    this.fps = fps; this.since += .5; this.crawl = fps < CRAWL ? (this.crawl || 0) + 1 : 0; if (this.crawl > 5) { this.crawl = 0; if (this.on.floor && this.on.adapt() && this.on.floor()) { const w = this.wait; this.reset(); this.wait = Math.min(600, w * 2); return; } } const near = this.soft && fps >= 52 && fps < 56, slow = fps < 52, jerky = !slow && late > .12; if (slow) { this.bad++; this.good = 0; } else if (near || jerky) { this.bad += .5; this.good = 0; } else { this.bad = Math.max(0, this.bad - 1); this.good++; this.stuck = false; }
    if (near && this.bad > 3 && this.mark && fps < this.mark + 1 && ++this.vain > 1) { this.soft = false; this.bad = 0; return; } // two steps did not help: the screen itself is a little under 60
    if (this.bad > 3) { this.mark = near ? fps : 0; this.bad = 0; this.down(); } else if (this.good > this.wait && fps > 56 && !warm && this.done.length) { this.good = 0; this.up(); }
  }
}
