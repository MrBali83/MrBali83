// What breaks, by what it is made of: stone, wood and metal, big and small, computed when the game starts. No recording is in here.
// A crash is one heavy blow and then many small ones, each later one weaker. How loud each band is, how long it lasts, how many pieces follow in a
// second and which tones ring were measured on real crashes, and the numbers below are set so that ours measures the same.
const BANDS = [[20, 80], [80, 200], [200, 500], [500, 1200], [1200, 3000], [3000, 7000], [7000, 15000]];
const rng = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2147483648 - 1; };
function band(x, sr, lo, hi) { // keeps lo..hi, two poles on each side
  const f = Math.sqrt(lo * hi), Q = f / (hi - lo), out = Float32Array.from(x); for (let pass = 0; pass < 2; pass++) { const w = 2 * Math.PI * Math.min(f, sr * .45) / sr, al = Math.sin(w) / (2 * Q * 1.3), a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < out.length; i++) { const q = out[i], y = b0 * (q - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = q; y2 = y1; y1 = y; out[i] = y; } } return out;
}
const beds = new Map(); // one second of noise for each band, all of them equally loud
function bed(sr) { if (!beds.has(sr)) { const r = rng(7), n = Float32Array.from({ length: sr }, r); beds.set(sr, BANDS.map(([lo, hi]) => { const b = band(n, sr, lo, hi); let s = 0; for (const v of b) s += v * v; const k = .30 / Math.sqrt(s / b.length); for (let i = 0; i < b.length; i++) b[i] *= k; return b; })); } return beds.get(sr); }
const level = (x, peak) => { let m = 1e-6; for (const v of x) m = Math.max(m, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] *= peak / m; return x; };
export const STUFF = {
  // v: loudness of each band, see BANDS. dec: seconds one blow needs to fall to a third in it. rate: pieces a second. fade: seconds the crumbling needs to fall to a third. small: how loud they are at first. ring: tones [hertz, loudness], hum: how long they ring. rumble: the ground under it
  stone: { v: [1.6, .85, .80, .52, .48, .52, .44], dec: [.14, .11, .065, .042, .034, .030, .022], rate: 24, small: .95, fade: .95, len: 2.8, ring: [], hum: 0, rumble: 1 },
  wood: { v: [.62, .80, .50, .62, .74, 1.30, .60], dec: [.060, .050, .032, .026, .020, .022, .016], rate: 19, small: .72, fade: .42, len: 1.7, ring: [[172, .26], [251, .20], [479, .15], [811, .11]], hum: .045, rumble: 0 },
  metal: { v: [1.1, .72, .48, .50, .50, .62, .44], dec: [.17, .15, .12, .11, .09, .07, .06], rate: 17, small: .60, fade: .34, len: 1.9, ring: [[112, .15], [184, .13], [277, .11], [454, .11], [675, .10], [858, .09], [1420, .06], [2230, .05]], hum: .30, rumble: 0 },
};
export function crash(kind, sr, seed, big) { // big: a building or something heavy. Otherwise a short one, for fences, posts and walls that hold
  const S = STUFF[kind], len = big ? S.len : S.len * .42, n = Math.round(len * sr), x = new Float32Array(n), R = rng(seed * 1571 + kind.length * 91), B = bed(sr), U = () => (R() + 1) / 2, fade = big ? S.fade : S.fade * .30;
  const blow = (t0, a, tune) => { // tune: smaller pieces sound higher and die sooner
    const s = Math.round(t0 * sr); B.forEach((b, j) => { const v = S.v[j] * a * (tune > 1 ? (j < 2 ? .35 / tune : 1) : 1) * (1 + R() * .3), d = S.dec[j] / tune * sr, at = Math.floor(U() * sr), m = Math.min(n - s, Math.round(d * (tune > 1.2 ? 3 : 5))); for (let i = 0; i < m; i++) x[s + i] += b[(at + i) % sr] * v * Math.min(1, i / (.0012 * sr)) * Math.exp(-i / d); });
    for (const [f, v] of tune > 1.2 ? S.ring.slice(1, 5) : S.ring) { const w = 2 * Math.PI * f * tune * (1 + R() * .05) / sr, d = S.hum / Math.sqrt(tune) * (180 / f) ** .3 * sr, m = Math.min(n - s, Math.round(d * (tune > 1.2 ? 2.5 : 5))); let p = R() * 3; for (let i = 0; i < m; i++) { p += w; x[s + i] += Math.sin(p) * v * a * Math.exp(-i / d) * Math.min(1, i / 40); } }
  };
  blow(.004, 1, 1); if (big) { blow(.05 + U() * .05, .7, 1.1); blow(.17 + U() * .12, .75, 1.05); }
  for (let t = .03; t < len - .12;) { t += -Math.log(1 - U() * .98) / S.rate; if (t < len - .1) blow(t, S.small * Math.exp(-t / fade / 1.1) * (.35 + U()), 1.3 + U() * 1.7); }
  if (S.rumble) { const d = (big ? .5 : .16) * sr; let p = 0; for (let i = 0; i < n; i++) { p += 2 * Math.PI * (46 + 34 * Math.exp(-i / (.1 * sr))) / sr; x[i] += Math.sin(p + .8 * Math.sin(i / sr * 23)) * .34 * Math.exp(-i / d) * Math.min(1, i / (.01 * sr)); } }
  for (let i = 0; i < n; i++) x[i] = Math.tanh(x[i] * 1.3) * Math.min(1, (n - i) / (.12 * sr)); return level(x, .9);
}
