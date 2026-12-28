// Nitro: a fast double press on the gas, 2 seconds, filled at the gas station. Fitted in DriverLand's workshop only. node test/nitro.cjs
const T = require('./page.cjs'); let bad = 0; const J = JSON.stringify, ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n, x); };
T(async ({ p, run, shot, errors }) => {
  const E = (f, a) => p.evaluate(f, a);
  await E(() => { const G = GAME; G.save.time = 'day'; window.look = (id, x) => { G.garage.look[id] = { ...G.garage.look[id], x }; };
    window.arena = (id, x = true) => { look(id, x); G.save.auto = G.save.autoG = false; G.setHands(2); G.choose(id); G.title(); G.begin(); if (G.mode === 'pick') G.perkUp('power'); G.folk.length = G.dead.length = 0; G.place(2.1, 60, -1.57); G.me.shield = 0; G.run.raidT = 1e9; };
    window.go = (s, f) => { let i = 0; const g = G.pads.gas; for (; i < s * 60; i++) { G.run.toCome = G.run.giants = 0; G.run.folkT = 99; G.run.clock = 200; G.me.fuel = 1; G.pads.gas = g; G.step(1 / 60); if (f && !f()) break; } return i / 60; };
    window.tap = (on, off, on2 = .06) => { G.pads.gas = 1; go(on); G.pads.gas = 0; go(off); G.pads.gas = 1; go(on2); }; });
  const r = await E(() => { const G = GAME, o = {}; for (const x of [false, true]) { arena('bmw', x); G.pads.gas = 1; go(1.2); G.pads.gas = 0; go(.4); tap(.1, .08); const on = !!G.nitro.on; let s = 0; go(4, () => { if (G.nitro.on) s += 1 / 60; return true; }); o[x] = { on, s: +s.toFixed(2), v: +Math.hypot(G.car.vx, G.car.vz).toFixed(1), nos: G.me.nos }; G.pads.gas = 0; } return o; });
  ok('a car without it has none', !r.false.on && r.false.nos === 1, J(r.false)); ok('a very fast double press fires it for 2 seconds', r.true.on && r.true.s > 1.7 && r.true.s < 2.2 && r.true.nos === 0, J(r.true));
  ok('a slow double press does not', await E(() => { const G = GAME; arena('bmw'); tap(.1, .5); const a = !!G.nitro.on; G.pads.gas = 0; return !a && G.me.nos === 1; }));
  ok('diesel cars never have it', await E(() => ['astra', 'zafira', 'hauler'].every(id => { GAME.garage.look[id] = { x: true }; GAME.choose(id); return !GAME.hasNos(); })));
  const e = await E(() => { const G = GAME; arena('bmw'); G.me.nos = 0; tap(.1, .08); const on = !!G.nitro.on; G.pads.gas = 0; go(1); const led = document.getElementById('nl'), l0 = [led.hidden, led.dataset.v]; G.place(G.HOME.x, G.HOME.z, -1.57); G.car.vx = G.car.vz = 0; let s = go(6, () => G.me.nos < 1); return { on, l0, s, nos: G.me.nos, led: led.dataset.v }; }); ok('empty means empty, and the gas station fills it', !e.on && !e.l0[0] && e.l0[1] === '0' && e.nos === 1 && e.s < 5, J(e));
  const b = await E(() => { const G = GAME; arena('bmw'); G.blown(); const o = [G.me.life, G.damage ? 1 : 0]; go(1); return [...o, G.mode]; }); ok('a blown engine costs life but does not end the run', b[0] > 0 && b[0] < 80 && b[2] === 'play', J(b));
  const kept = await E(() => { const G = GAME; arena('bmw'); G.me.nos = 0; G.wave(); const s = G.save.run && G.save.run.nos; return s; }); ok('an empty bottle stays empty in a saved run', kept === 0, String(kept));
  await E(() => { const G = GAME; arena('bmw'); G.pads.gas = 1; go(.8); G.pads.gas = 0; go(.3); tap(.1, .08, .7); }); await run(.05); await shot('ni_on'); await E(() => { GAME.pads.gas = 0; });
  ok('no errors', !errors.length, errors[0]); if (bad) process.exitCode = 1;
}, { w: 832, h: 384 }).catch(e => { console.error(e); process.exit(1); });
