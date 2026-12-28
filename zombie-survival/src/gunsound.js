// The guns, computed sample by sample when the game starts: no recording is in here. How long the crack is, how the echo dies away, how loud each band
// is and how fast a minigun turns were measured on real recordings, and the numbers below (GUN) are set so that ours measures the same.
export const BANDS = [[20, 80], [80, 200], [200, 500], [500, 1200], [1200, 3000], [3000, 7000], [7000, 15000]];
// v: loudness of each band. dec: seconds a band needs to fall to a third. tail: the echo, its length and loudness. bolt: the metal that follows, [seconds after, loudness, pitch]
export const GUN = {
  ak: { v: [.18, .26, 1.22, 1.37, 1.52, .81, .57], dec: [.050, .042, .030, .022, .015, .010, .006], tail: [.30, .20], bolt: [.052, .20, 2300], len: .62 },
  mg: { v: [.42, .49, 1.07, 1.38, 1.20, 1.12, .77], dec: [.034, .030, .022, .016, .013, .010, .007], tail: [.10, .10], bolt: [.036, .34, 2900], len: .40 },
  pistol: { v: [.16, .57, 1.12, 1.40, 1.51, .70, .65], dec: [.030, .026, .020, .015, .011, .008, .005], tail: [.12, .10], bolt: [.045, .16, 3600], len: .38 },
};
export const MINI = { rate: 68.5, v: [.08, .61, 1.12, 1.33, 1.07, 1.16, .94], whine: [[34, .10], [146, .10], [294, .16], [588, .55], [939, .75], [1215, .14], [1878, .16], [2273, .10]] };

export const rng = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2147483648 - 1; };
function band(x, sr, lo, hi) { // keeps lo..hi, two poles on each side
  const f = Math.sqrt(lo * hi), Q = f / (hi - lo), out = Float32Array.from(x); for (let pass = 0; pass < 2; pass++) { const w = 2 * Math.PI * Math.min(f, sr * .45) / sr, al = Math.sin(w) / (2 * Q * 1.3), a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < out.length; i++) { const q = out[i], y = b0 * (q - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = q; y2 = y1; y1 = y; out[i] = y; } } return out;
}
const beds = new Map(); // one second of noise for each band, all of them equally loud
export function bed(sr) { if (!beds.has(sr)) { const r = rng(7), n = Float32Array.from({ length: sr }, r); beds.set(sr, BANDS.map(([lo, hi]) => { const b = band(n, sr, lo, hi); let s = 0; for (const v of b) s += v * v; const k = .30 / Math.sqrt(s / b.length); for (let i = 0; i < b.length; i++) b[i] *= k; return b; })); } return beds.get(sr); }
export const level = (x, peak) => { let m = 1e-6; for (const v of x) m = Math.max(m, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] *= peak / m; return x; };

export function shot(kind, sr, seed) { // one shot with its echo
  const G = GUN[kind], n = Math.round(G.len * sr), x = new Float32Array(n), R = rng(seed * 977 + 5), B = bed(sr), rise = .0004 * sr;
  B.forEach((b, j) => { const at = Math.floor((R() + 1) * .5 * sr), v = G.v[j] * (1 + R() * .12), d = G.dec[j] * sr, T = G.tail[0] * (1.25 - j * .13) * sr, e = G.tail[1] * (j ? 1 - j * .09 : .4); for (let i = 0; i < n; i++) x[i] += b[(at + i) % sr] * v * (Math.min(1, i / rise) * Math.exp(-i / d) + e * Math.min(1, i / (.012 * sr)) * Math.exp(-i / T)); });
  let ph = 0; const boom = G.v[0] * .55; for (let i = 0; i < n; i++) { const t = i / sr; ph += 2 * Math.PI * (52 + 110 * Math.exp(-t / .012)) / sr; x[i] += Math.sin(ph) * boom * Math.exp(-t / .040) * Math.min(1, t / .001); } // the push of the air
  { const [w, v, f] = G.bolt, s = Math.round((w + R() * .002) * sr); for (const [q, k] of [[1, 1], [1.62, .6], [2.37, .35]]) for (let i = 0; i < .03 * sr && s + i < n; i++) x[s + i] += Math.sin(2 * Math.PI * f * q * i / sr) * v * k * Math.exp(-i / (.006 * sr)); }
  for (let i = 0; i < n; i++) x[i] = Math.tanh(x[i] * 1.5) * Math.min(1, (n - i) / (.05 * sr)); return level(x, .9);
}
export function roar(sr) { // a minigun firing, one second that repeats without a seam
  const x = new Float32Array(sr), R = rng(31), B = bed(sr), N = Math.round(MINI.rate); for (let k = 0; k < N; k++) { const s = Math.round((k + R() * .06) * sr / N), at = Math.floor((R() + 1) * .5 * sr), v = 1 + R() * .18; B.forEach((b, j) => { const d = [.020, .014, .0085, .0060, .0050, .0040, .0032][j] * sr, w = MINI.v[j] * v; for (let i = 0; i < d * 5; i++) x[(s + i + sr) % sr] += b[(at + i) % sr] * w * Math.exp(-i / d) * Math.min(1, i / 12); }); }
  for (let i = 0; i < sr; i++) { const t = i / sr * 2 * Math.PI; x[i] = Math.tanh((x[i] + .34 * Math.sin(t * N) + .22 * Math.sin(t * N * 1.5 + 1)) * 1.4); } return level(x, .9);
}
export function whine(sr) { // the motor and the barrels at full speed, also one second round
  const x = new Float32Array(sr), B = bed(sr); for (const [f, v] of MINI.whine) for (let i = 0; i < sr; i++) { const t = i / sr * 2 * Math.PI; x[i] += v * Math.sin(t * f + .5 * Math.sin(t * 34)) * (1 + .25 * Math.sin(t * 17)); }
  for (let i = 0; i < sr; i++) { const m = Math.min(1, Math.min(i, sr - i) / (.02 * sr)); x[i] += (B[3][i] * .45 + B[4][i] * .55 + B[5][i] * .30) * m; } return level(x, .9);
}
