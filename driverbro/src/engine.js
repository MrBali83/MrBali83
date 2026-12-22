// Engine sound without recordings: every cylinder fires a pulse that rings through the exhaust. One full cycle set is drawn into two short loops
// (calm at low revs, hard at high revs) and played at the speed of the crankshaft, so pitch and beat are those of a real engine with that many cylinders.
export const ENG = { // cyl, idle and red line in rpm, exhaust resonances in Hz, g = how strongly each cylinder is heard, grit = noise, clat = diesel knock
  nomad: { cyl: 4, idle: 880, red: 6000, res: [118, 310, 900], g: [1, .86, .95, .8], grit: .5, vol: .95 },
  astra: { cyl: 4, idle: 800, red: 6300, res: [92, 240, 640], g: [1, .94, .98, .92], grit: .24, vol: .8 },
  zafira: { cyl: 4, idle: 780, red: 6200, res: [84, 210, 560], g: [1, .92, .97, .9], grit: .28, vol: .8 },
  bmw: { cyl: 6, idle: 720, red: 6700, res: [112, 330, 980], g: [1, .96, .98, 1, .95, .97], grit: .16, vol: .9 },
  mazda: { cyl: 4, idle: 950, red: 7400, res: [74, 190, 520], g: [1, .82, .96, .78], grit: .5, vol: 1.05, turbo: 1 },
  scorpion: { cyl: 4, idle: 920, red: 5600, res: [104, 275, 760], g: [1, .55, .9, .62], grit: .7, vol: 1 },
  atlas: { cyl: 8, idle: 620, red: 6400, res: [66, 165, 430], g: [1, .62, .9, 1.05, .6, 1, .7, .85], grit: .25, vol: 1 },
  hauler: { cyl: 6, idle: 560, red: 2300, res: [58, 140, 390], g: [1, .9, .95, 1, .88, .94], grit: .35, clat: 1, vol: 1.15, turbo: 1 },
};
export const rpmOf = (e, r) => e.idle + Math.min(1.05, Math.max(0, (r - .16) / .84)) * (e.red - e.idle);
export function loop(C, e, ref, hard) {
  const sr = C.sampleRate, cyc = 120 / ref, turns = Math.max(4, Math.round(.42 / cyc)), n = Math.round(cyc * turns * sr), b = C.createBuffer(1, n, sr), d = b.getChannelData(0); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - .5;
  for (let c = 0; c < turns; c++) for (let k = 0; k < e.cyl; k++) {
    const at = Math.round((c + (k + rnd() * .035) / e.cyl) * cyc * sr), v = e.g[k] * (1 + rnd() * .12), len = Math.min(n, Math.round(sr * (hard ? .035 : .06))); let lp = 0;
    for (let i = 0; i < len; i++) { const t = i / sr; let s = 0; e.res.forEach((f, j) => { s += Math.sin(6.2832 * f * t) * Math.exp(-t * (55 + 62 * j)) * [1, .85, hard ? .75 : .42][j]; }); lp += (rnd() * 2 - lp) * .45; s += lp * e.grit * (hard ? 1.5 : .8) * Math.exp(-t * 170); if (e.clat) s += Math.sin(6.2832 * 1850 * t) * Math.exp(-t * 420) * .8 + rnd() * Math.exp(-t * 700); d[(at + i + n) % n] += s * v; }
  }
  let m = 0; for (const x of d) m += x; m /= n; let q = 0; for (let i = 0; i < n; i++) { const x = d[i] - m; d[i] = hard ? Math.tanh(x * 1.5) : Math.tanh(x * .8); q += d[i] * d[i]; } q = .22 / Math.sqrt(q / n); for (let i = 0; i < n; i++) d[i] *= q; return b;
}
export class Engine {
  constructor(C, out) {
    this.C = C; this.lp = C.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = .8; this.g = C.createGain(); this.g.gain.value = 0; this.lp.connect(this.g).connect(out); this.lay = [0, 1].map(() => { const g = C.createGain(); g.gain.value = 0; g.connect(this.lp); return { g }; });
    this.tur = C.createOscillator(); this.tg = C.createGain(); this.tg.gain.value = 0; this.tur.connect(this.tg).connect(out); this.tur.start(); this.made = {}; this.boost = 0; this.id = '';
  }
  load(id) {
    if (this.id === id) return; this.id = id; const e = this.e = ENG[id], m = this.made[id] || (this.made[id] = [loop(this.C, e, e.idle * 1.7, false), loop(this.C, e, e.red * .72, true)]);
    this.lay.forEach((l, i) => { if (l.s) l.s.stop(); const s = l.s = this.C.createBufferSource(); s.buffer = m[i]; s.loop = true; s.connect(l.g); s.start(); l.ref = i ? e.red * .72 : e.idle * 1.7; });
  }
  // r = 0..1 on the rev counter, thr = 0..1, cut = 0..1 while the clutch is open
  run(on, r, thr, cut, inside, sick, dt) {
    const n = this.C.currentTime, e = this.e, rpm = rpmOf(e, r), x = Math.min(1, Math.max(0, (rpm - e.idle) / (e.red - e.idle))), k = Math.min(1, Math.max(0, x * 1.7 - .25)); this.rpm = rpm;
    this.lay.forEach((l, i) => { l.s.playbackRate.setTargetAtTime(rpm / l.ref, n, .035); l.g.gain.setTargetAtTime(i ? Math.sin(k * 1.571) : Math.cos(k * 1.571), n, .05); });
    const load = thr * (1 - cut * .85), miss = sick > .3 && Math.random() < sick * .3 ? .25 : 1; this.lp.frequency.setTargetAtTime((420 + load * 2300 + x * 1900) * (inside ? .55 : 1), n, .05); this.g.gain.setTargetAtTime(on ? (.13 + load * .17 + x * .07) * e.vol * miss * (inside ? .85 : 1) : 0, n, miss < 1 ? .012 : .06);
    const was = this.boost; if (e.turbo) this.boost += (load * Math.min(1, x * 2.2) - this.boost) * Math.min(1, dt * (load ? 1.8 : 7)); else this.boost = 0; this.tur.frequency.setTargetAtTime(1500 + this.boost * 4200 + x * 900, n, .08); this.tg.gain.setTargetAtTime(on ? this.boost * this.boost * .016 : 0, n, .06); return was > .45 && load < .15 && !this.blown ? (this.blown = 1, was) : (load > .4 && (this.blown = 0), 0);
  }
}
