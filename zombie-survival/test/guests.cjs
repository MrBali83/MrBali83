// The saved people shoot from the windows. node test/guests.cjs
const T = require('./page.cjs'); let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n, x); };
T(async ({ p, shot, errors }) => {
  const E = (f, a) => p.evaluate(f, a); await E(() => { GAME.bring(GAME.readGarage('{"km":{"nomad":3000,"scorpion":600,"atlas":600}}')); GAME.save.time = 'day'; });
  const go = (id, n, dead, s, folk = [], down = 0) => E(([id, n, dead, s, folk, down]) => { const G = GAME; G.title(); G.choose(id); G.save.ride = id; G.start(); G.run.folkT = G.run.crate = 1e9; const one = G.folk.find(p => !GAME.ANIMALS[p.k]); G.folk.length = G.dead.length = 0; G.run.toCome = 0; G.place(2.1, 0, -Math.PI / 2); G.me.in = Array.from({ length: n }, () => [.9, .3, .2]); for (const [x, z] of dead) { const q = G.spawn('walker', x, z); q.v = 0; q.life = 1000; } for (const [x, z] of folk) G.folk.push({ ...one, x, z, v: 0, fear: 0 }); if (down) G.down(); if (down) G.me.in = [[1, 1, 1]]; const S = G.folk.map(p => p.life); let out = 0; for (let i = 0; i < 60 * s; i++) { G.me.cool = 9; for (const q of G.dead) q.wait = 99; G.folk.forEach((p, k) => { p.x = folk[k][0]; p.z = folk[k][1]; }); G.step(1 / 60); out = Math.max(out, G.guests.l.filter(s => s.out > .5).length); } return { hurt: G.dead.map(q => 1000 - Math.round(q.life)), out, folk: G.folk.every((p, k) => p.life === S[k]), kills: G.run.kills }; }, [id, n, dead, s, folk, down]);
  let r = await go('astra', 0, [[9, 0]], 4); ok('an empty car: only the driver', r.hurt[0] === 0 && r.out === 0);
  r = await go('astra', 1, [[9, 0], [-5, 0]], 6); ok('the one in front covers the right side only', r.hurt[0] > 20 && r.hurt[1] === 0 && r.out === 1, JSON.stringify(r));
  r = await go('astra', 4, [[9, 0], [-5, 0]], 6); ok('four people: both sides, the middle one has no window', r.hurt.every(h => h > 20) && r.out === 3, JSON.stringify(r));
  const rate = r.hurt[0] / 6; r = await go('astra', 1, [[9, 0]], 30); ok('they reload and go on', r.hurt[0] > 120 && r.hurt[0] < 30 * 12, r.hurt + ' in 30 s');
  r = await go('hauler', 11, [[10, 0], [-6, 0], [2, 14]], 6); ok('the truck fires from its five windows and the cab', r.out === 6 && r.hurt[0] > 20 && r.hurt[1] > 20 && r.hurt[2] === 0, JSON.stringify(r));
  r = await go('astra', 4, [[10, 0]], 8, [[6, 0]]); ok('nobody living is shot at or through', r.folk && r.hurt[0] === 0, JSON.stringify(r));
  r = await go('astra', 1, [[9, 0]], 3, [], 1); ok('no shots from a car that is out', r.hurt[0] === 0 && r.out === 0);
  r = await go('astra', 4, [[2.1, -40]], 2); ok('they sit down when nobody is near', r.out === 0);
  ok('no errors', !errors.length, errors[0] || ''); if (bad) process.exitCode = 1;
}).catch(e => { console.error(e); process.exit(1); });
