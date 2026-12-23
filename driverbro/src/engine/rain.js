// The sound of rain, made once and looped. Measured on a recording, rain is not a bright hiss: it gets about 2 dB quieter with every octave,
// and thousands of single drops stand out of it. `wash` is the rain all around, `drops` the ones that hit close by, `roof` what they do to the roof of a car.
export function rainSound(C) {
  const sr = 24000; let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const make = (sec, fill) => { const n = sr * sec | 0, b = C.createBuffer(2, n, sr), L = b.getChannelData(0), R = b.getChannelData(1); fill(L, R, n); let q = 0; for (let i = 0; i < n; i++) q += L[i] * L[i] + R[i] * R[i]; q = .2 / Math.sqrt(q / n / 2); for (let i = 0; i < n; i++) { L[i] *= q; R[i] *= q; } return b; };
  // a ringing drop that starts at i: f Hz, fading over t seconds, bent upwards like a bubble by `up`, somewhere between left and right
  const drop = (L, R, n, i, f, t, v, up, pan) => { const len = Math.min(n, t * 5 * sr | 0), l = v * Math.sqrt(1 - pan), r = v * Math.sqrt(pan); let ph = 0, e = 1; const fall = Math.exp(-1 / (t * sr)), step = 6.2832 * f / sr; for (let k = 0; k < len; k++) { ph += step * (1 + up * k / len); const s = Math.sin(ph) * e * Math.min(1, k / 6); e *= fall; const j = (i + k) % n; L[j] += s * l; R[j] += s * r; } };
  const click = (L, R, n, i, v, pan) => { let e = v, a = 0; for (let k = 0; k < 70; k++) { const w = rnd() * 2 - 1, s = (w - a) * e; a = w; e *= .93; const j = (i + k) % n; L[j] += s * (1 - pan); R[j] += s * pan; } };
  const wash = make(5, (L, R, n) => { // falling noise, a little different in each ear; the ends are blended into each other
    const x = sr * .4 | 0, run = () => { const o = new Float32Array(n + x); let a = 0, b = 0, c = 0; for (let i = 0; i < n + x; i++) { const w = rnd() * 2 - 1; a = .9957 * a + w * .098; b = .963 * b + w * .296; c = .57 * c + w * .62; o[i] = a + b + c + w * .12; } return o; };
    const m = run(), l = run(), r = run(); for (let i = 0; i < n; i++) { const g = i < x ? Math.sqrt(i / x) : 1, h = i < x ? Math.sqrt(1 - i / x) : 0, at = o => o[i] * g + (h ? o[n + i] * h : 0), k = at(m); L[i] = k + .4 * at(l); R[i] = k + .4 * at(r); } });
  const drops = make(4.3, (L, R, n) => { for (let q = 0; q < 1100; q++) { const v = .12 + rnd() ** 5 * 1.6, i = rnd() * n | 0, pan = rnd(); if (rnd() < .45) drop(L, R, n, i, 420 + rnd() ** 2 * 1700, .003 + rnd() * .008, v, .35, pan); click(L, R, n, i, v * .5, pan); } });
  const roof = make(3.7, (L, R, n) => { for (let q = 0; q < 900; q++) { const v = .15 + rnd() ** 4 * 1.3, i = rnd() * n | 0, pan = .2 + rnd() * .6; drop(L, R, n, i, 230 + rnd() ** 2 * 620, .006 + rnd() * .014, v, -.12, pan); drop(L, R, n, i, 1100 + rnd() * 900, .002, v * .4, 0, pan); } });
  return { wash, drops, roof };
}
