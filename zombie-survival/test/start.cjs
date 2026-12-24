// Locks, keys, steering wheels and the starting sequence. node test/start.cjs
require('./page.cjs')(async ({ p, shot, errors }) => { let bad = 0; const ok = (n, v, x = '') => { console.log((v ? 'ok   ' : 'FAIL ') + n, x); if (!v) bad++; }, E = (f, a) => p.evaluate(f, a);
  await E(() => { GAME.bring(GAME.readGarage('{"km":{"nomad":3000,"scorpion":600,"atlas":600}}')); GAME.sound && 0; });
  const looks = new Set(), arts = new Set();
  for (const id of ['nomad', 'astra', 'zafira', 'bmw', 'mazda', 'scorpion', 'atlas', 'hauler', 'hxcrane']) {
    const r = await E(id => { const G = GAME, I = G.ign, o = {}; G.save.view = 3; G.title(); G.choose(id); G.start(); G.run.folkT = 1e9; G.dead.length = 0; for (let i = 0; i < 20; i++) G.step(1 / 60); G.draw(); o.kind = I.kind; o.lock = I.lock; o.runs = I.stage;
      const seen = []; let left = 0; I.press(I.kind === 'button' ? 'button' : 'key'); o.off = I.stage; for (let i = 0; i < 30; i++) G.step(1 / 60); o.moved = G.car.off; if (I.kind === 'both') { I.press('key'); o.red = I.stage; I.press('button'); } else I.press(I.kind); for (let i = 0; i < 400; i++) { if (I.stage !== seen.at(-1)) seen.push(I.stage); if (G.car.off) left++; G.step(1 / 60); if (i === 12) { G.draw(); } } o.seen = seen.join(); o.s = +(left / 60).toFixed(2); o.art = document.getElementById(I.kind === 'button' ? 'kSS' : 'kIgn').innerHTML.length; return o; }, id);
    looks.add(r.lock); arts.add(r.art); const want = r.kind === 'both' ? 'crank,settle,run' : 'wake,crank,settle,run';
    ok(`${id}: off means off, then lamps, starter, running, quickly enough`, r.runs === 'run' && r.off === (r.kind === 'both' ? 'off' : 'off') && r.moved && r.seen === want && r.s < 2.6, JSON.stringify(r)); if (r.kind === 'both') ok(`${id}: the key alone lights the red lamp`, r.red === 'power');
    await E(() => { const G = GAME; G.save.inside = true; G.night = 0; G.save.time = 'day'; for (let i = 0; i < 60; i++) G.step(1 / 60); G.draw(); }); await shot('s_' + id); await E(() => { const G = GAME, I = G.ign; I.press(I.kind === 'button' ? 'button' : 'key'); G.step(.05); if (I.kind === 'both') I.press('key'); I.press(I.kind === 'both' ? 'button' : I.kind); for (let i = 0; i < 20; i++) G.step(1 / 60); G.draw(); }); await shot('w_' + id);
  }
  ok('the cars do not all share one lock', looks.size > 3 && arts.size > 3, [...looks].join());
  ok('no errors', !errors.length, errors[0] || ''); if (bad) process.exitCode = 1;
}, { w: 832, h: 384 }).catch(e => { console.error(e); process.exit(1); });
