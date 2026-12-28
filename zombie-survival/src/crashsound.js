// What breaks, by what it is made of: stone, wood and metal, big and small, computed when the game starts. No recording is in here.
// A crash is one heavy blow and then many small ones, each later one weaker. How loud each band is, how long it lasts, how many pieces follow in a
// second and which tones ring were measured on real crashes, and the numbers below are set so that ours measures the same.
import { bed, level, rng } from './gunsound.js';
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
export function creak(sr, seed) { // beams that give way before a building comes down: a slow stick and slip, faster towards the end
  const len = 1.6, n = Math.round(len * sr), x = new Float32Array(n), R = rng(seed * 733 + 3), B = bed(sr), U = () => (R() + 1) / 2; let t = 0;
  while (t < len - .1) { const u = t / len, s = Math.round(t * sr), a = (.25 + .75 * u) * (.5 + U() * .5), m = Math.min(n - s, .05 * sr | 0), f = 210 + 190 * u + 60 * Math.sin(t * 5); for (let i = 0; i < m; i++) { const e = Math.exp(-i / (.010 * sr)); x[s + i] += a * e * (.6 * Math.sin(2 * Math.PI * f * i / sr) + .35 * Math.sin(2 * Math.PI * f * 2.3 * i / sr) + (B[3][(s + i) % sr] + B[4][(s + i) % sr]) * .5); } t += (.045 - .030 * u) * (.6 + U() * .8); if (U() < .05) t += .12; }
  for (let i = 0; i < n; i++) x[i] = Math.tanh(x[i]) * Math.min(1, (n - i) / (.05 * sr)); return level(x, .8);
}
