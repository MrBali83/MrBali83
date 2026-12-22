let C, eng, sand, sea, master, on = true;
export function initAudio() {
  if (C) { C.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; C = new A();
  master = C.createGain(); master.gain.value = on ? .8 : 0; const cmp = C.createDynamicsCompressor(); master.connect(cmp); cmp.connect(C.destination);
  const nb = C.createBuffer(1, C.sampleRate * 2, C.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const noise = (type, f, q) => { const s = C.createBufferSource(), b = C.createBiquadFilter(), g = C.createGain(); s.buffer = nb; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(master); s.start(); return { b, g }; };
  const lp = C.createBiquadFilter(), g = C.createGain(); lp.type = 'lowpass'; lp.frequency.value = 300; lp.Q.value = 2; g.gain.value = 0; lp.connect(g); g.connect(master);
  const os = [['sawtooth', 1, .5], ['square', .5, .35], ['sawtooth', 1.51, .18]].map(([t, m, v]) => { const o = C.createOscillator(), k = C.createGain(); o.type = t; k.gain.value = v; o.connect(k); k.connect(lp); o.start(); return { o, m }; });
  eng = { os, lp, g }; sand = noise('bandpass', 900, .6); sea = noise('lowpass', 520, .3); initAudio.nb = nb;
}
export function setSound(v) { on = v; if (C) master.gain.setTargetAtTime(v ? .8 : 0, C.currentTime, .05); }
export function pauseAudio(p) { if (C) p ? C.suspend() : C.resume(); }
export function drive(sp, thr, slip, air, seaD, t, truck, active) {
  if (!C) return; const n = C.currentTime, gear = (sp * 3.2) % 1, rpm = active ? 38 + Math.min(sp, 1) * 62 + gear * 34 * (sp > .08 ? 1 : 0) + (air ? 26 : 0) : 34, k = truck ? .68 : 1;
  for (const { o, m } of eng.os) o.frequency.setTargetAtTime(rpm * m * k, n, .06);
  eng.lp.frequency.setTargetAtTime(170 + thr * 480 + sp * 520, n, .08); eng.g.gain.setTargetAtTime(active ? .07 + thr * .10 : 0, n, .1);
  sand.g.gain.setTargetAtTime(air ? 0 : Math.min(.22, sp * .10 + slip * .14), n, .08); sand.b.frequency.setTargetAtTime(600 + sp * 900, n, .1);
  sea.g.gain.setTargetAtTime(Math.exp(-Math.max(0, seaD) / 45) * (.10 + .07 * Math.sin(t * .7)), n, .3);
}
export function thud(v) { if (!C) return; const n = C.currentTime, o = C.createOscillator(), g = C.createGain(); o.frequency.setValueAtTime(130, n); o.frequency.exponentialRampToValueAtTime(38, n + .18); g.gain.setValueAtTime(Math.min(.6, v), n); g.gain.exponentialRampToValueAtTime(.001, n + .25); o.connect(g); g.connect(master); o.start(); o.stop(n + .3); }
export function crack() { if (!C) return; const n = C.currentTime, s = C.createBufferSource(), b = C.createBiquadFilter(), g = C.createGain(); s.buffer = initAudio.nb; b.type = 'bandpass'; b.frequency.value = 1400 + Math.random() * 900; g.gain.setValueAtTime(.4, n); g.gain.exponentialRampToValueAtTime(.001, n + .14); s.connect(b); b.connect(g); g.connect(master); s.start(n, Math.random()); s.stop(n + .2); }
export function chime() { if (!C) return; [523, 659, 784, 1047].forEach((f, i) => { const n = C.currentTime + i * .13, o = C.createOscillator(), g = C.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(.28, n + .02); g.gain.exponentialRampToValueAtTime(.001, n + .7); o.connect(g); g.connect(master); o.start(n); o.stop(n + .8); }); }

export function boom() { if (!C) return; const n = C.currentTime, s = C.createBufferSource(), b = C.createBiquadFilter(), g = C.createGain(); s.buffer = initAudio.nb; b.type = 'lowpass'; b.frequency.setValueAtTime(2600, n); b.frequency.exponentialRampToValueAtTime(70, n + 1.5); g.gain.setValueAtTime(1, n); g.gain.exponentialRampToValueAtTime(.001, n + 1.8); s.connect(b); b.connect(g); g.connect(master); s.start(n); s.stop(n + 1.9); thud(.6); }
export function splash() { if (!C) return; const n = C.currentTime, s = C.createBufferSource(), b = C.createBiquadFilter(), g = C.createGain(); s.buffer = initAudio.nb; b.type = 'lowpass'; b.frequency.setValueAtTime(3200, n); b.frequency.exponentialRampToValueAtTime(260, n + 1.1); g.gain.setValueAtTime(.7, n); g.gain.exponentialRampToValueAtTime(.001, n + 1.3); s.connect(b); b.connect(g); g.connect(master); s.start(n); s.stop(n + 1.4); }
