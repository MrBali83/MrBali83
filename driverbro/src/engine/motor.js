// Engine sound without recordings: every cylinder fires a pulse that rings through the exhaust. One full cycle set is drawn into two short loops
// (calm at low revs, hard at high revs) and played at the speed of the crankshaft, so pitch and beat are those of a real engine with that many cylinders.
// A motor: { cyl, idle and red line in rpm, res exhaust resonances in Hz, g how strongly each cylinder is heard, grit noise, clat diesel knock, vol,
// ring how long a pulse rings (1 = a car), off how late each cylinder fires (parts of a firing gap: the burble of a V8), sat how hard the sound is driven, open the lowest cut-off in Hz, body [Hz, dB] what the car itself adds, pop crackling when the gas is let go, turbo, heavy (slow clutch, air brakes) }
export const rpmOf = (e, r) => e.idle + Math.min(1.05, Math.max(0, (r - .16) / .84)) * (e.red - e.idle);
export function loop(C, e, ref, hard) {
  const sr = C.sampleRate, cyc = 120 / ref, turns = Math.max(4, Math.round(.42 / cyc)), n = Math.round(cyc * turns * sr), b = C.createBuffer(1, n, sr), d = b.getChannelData(0); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - .5;
  for (let c = 0; c < turns; c++) for (let k = 0; k < e.cyl; k++) {
    const at = Math.round((c + (k + (e.off ? e.off[k] : 0) + rnd() * .035) / e.cyl) * cyc * sr), v = e.g[k] * (1 + rnd() * .12), ring = e.ring || 1, len = Math.min(n, Math.round(sr * (hard ? .035 : .06) * Math.max(1, ring))); let lp = 0;
    for (let i = 0; i < len; i++) { const t = i / sr; let s = 0; e.res.forEach((f, j) => { s += Math.sin(6.2832 * f * t) * Math.exp(-t * (55 + 62 * j) / ring) * [1, .85, hard ? .75 : .42][j]; }); lp += (rnd() * 2 - lp) * .45; s += lp * e.grit * (hard ? 1.5 : .8) * Math.exp(-t * 170); if (e.clat) s += e.clat * ((Math.sin(6.2832 * 1180 * t) * .9 + Math.sin(6.2832 * 2050 * t + k) * .7) * Math.exp(-t * 260) + rnd() * 1.6 * Math.exp(-t * 420)) * (k % 2 ? .8 : 1); d[(at + i + n) % n] += s * v; }
  }
  let m = 0; for (const x of d) m += x; m /= n; let q = 0, hp = 0, z = 0, u = 0; const w = Math.exp(-6.2832 * 220 / sr); for (let i = 0; i < n; i++) { const x = d[i] - m; d[i] = Math.tanh(x * (hard ? 1.5 : .8) * (e.sat || 1)); q += d[i] * d[i]; z = w * (z + d[i] - u); u = d[i]; hp += z * z; } q = Math.sqrt(q / n); hp = Math.sqrt(hp / n); q = Math.min(.34 / q, .13 / hp); /* as loud as a phone speaker plays it, which hardly gives anything below 200 Hz */ for (let i = 0; i < n; i++) d[i] *= q; return b;
}
export class Engine {
  constructor(C, out) {
    this.C = C; this.lp = C.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = .8; this.g = C.createGain(); this.g.gain.value = 0; this.eq = C.createBiquadFilter(); this.eq.type = 'peaking'; this.eq.Q.value = .9; const hp = C.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 48; hp.Q.value = .6; this.lp.connect(hp).connect(this.eq).connect(this.g).connect(out); this.lay = [0, 1].map(() => { const g = C.createGain(); g.gain.value = 0; g.connect(this.lp); return { g }; });
    this.tur = C.createOscillator(); this.tg = C.createGain(); this.tg.gain.value = 0; this.tur.connect(this.tg).connect(out); this.tur.start(); this.made = {}; this.boost = 0; this.id = '';
  }
  load(id, motor) {
    if (this.id === id) return; this.id = id; const e = this.e = motor, m = this.made[id] || (this.made[id] = [loop(this.C, e, e.idle * 1.7, false), loop(this.C, e, e.red * .72, true)]);
    { const [f, db] = e.body || [200, 0]; this.eq.frequency.value = f; this.eq.gain.value = db; } this.was = 0; this.lay.forEach((l, i) => { if (l.s) l.s.stop(); const s = l.s = this.C.createBufferSource(); s.buffer = m[i]; s.loop = true; s.connect(l.g); s.start(); l.ref = i ? e.red * .72 : e.idle * 1.7; });
  }
  // r = 0..1 on the rev counter, thr = 0..1, cut = 0..1 while the clutch is open
  run(on, r, thr, cut, inside, sick, dt) {
    const n = this.C.currentTime, e = this.e, rpm = rpmOf(e, r), x = Math.min(1, Math.max(0, (rpm - e.idle) / (e.red - e.idle))), k = Math.min(1, Math.max(0, x * 1.7 - .25)); this.rpm = rpm;
    this.lay.forEach((l, i) => { l.s.playbackRate.setTargetAtTime(rpm / l.ref, n, .035); l.g.gain.setTargetAtTime(i ? Math.sin(k * 1.571) : Math.cos(k * 1.571), n, .05); });
    const load = thr * (1 - cut * .85), miss = sick > .3 && Math.random() < sick * .3 ? .25 : 1; this.lp.frequency.setTargetAtTime(((e.open || 420) + load * 2300 + x * 1900) * (inside ? .55 : 1), n, .05); this.g.gain.setTargetAtTime(on ? (.13 + load * .17 + x * .07) * e.vol * miss * (inside ? .85 : 1) : 0, n, miss < 1 ? .012 : .06);
    this.pops = e.pop && on && x > .4 && load < .1 && this.was > .45 ? e.pop * x : 0; this.was = load > this.was ? load : Math.max(load, this.was - dt * 2.5); if (this.pops) this.was = 0; const was = this.boost; if (e.turbo) this.boost += (load * Math.min(1, x * 2.2) - this.boost) * Math.min(1, dt * (load ? 1.8 : 7)); else this.boost = 0; this.tur.frequency.setTargetAtTime(1500 + this.boost * 4200 + x * 900, n, .08); this.tg.gain.setTargetAtTime(on ? this.boost * this.boost * .016 : 0, n, .06); return was > .45 && load < .15 && !this.blown ? (this.blown = 1, was) : (load > .4 && (this.blown = 0), 0);
  }
}
