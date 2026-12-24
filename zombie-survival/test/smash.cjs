// Scrap from broken things, and which animals live on which island. node test/smash.cjs
const T = require('./page.cjs'); let bad = 0; const ok = (n, v, i = '') => { console.log(v ? 'ok  ' : 'FAIL', n, i); if (!v) bad++; };
T(async ({ p, shot }) => {
  const E = (f, a) => p.evaluate(f, a); await E(() => { const G = GAME; G.bring(G.readGarage('{"km":{"nomad":3000,"scorpion":600,"atlas":600}}')); G.save.maps = 5; });
  for (let m = 0; m < 7; m++) {
    const r = await E(m => { const G = GAME; G.title(); G.save.map = m; G.choose('atlas'); G.save.ride = 'atlas'; G.start(); G.run.toCome = 0; G.dead.length = 0; const kinds = {}; for (const f of G.folk) kinds[f.k] = (kinds[f.k] || 0) + 1; const things = {}; let sum = 0; for (const o of G.brks()) { things[o.t] = (things[o.t] || 0) + 1; sum += G.WORTH[o.t] || 0; }
      for (const t in things) if (!G.WORTH[t]) return { none: t };
      const s0 = G.save.scrap, o = G.brks().find(o => o.t !== 'house'); G.knock(o); const one = G.save.scrap - s0; G.knock(o); const twice = G.save.scrap - s0; const w = G.vans(); return { kinds, things, sum: sum + w.reduce((a, c) => a + (c.van ? 6 : 4), 0), wrecks: w.length, one, twice, worth: G.WORTH[o.t], t: o.t, run: G.run.scrap, want: G.LIVES[m] }; }, m);
    const animals = Object.keys(r.kinds || {}).filter(k => k !== 'man' && k !== 'robe'); ok(`island ${m}: its own animals`, !r.none && animals.length && animals.every(k => r.want.includes(k)), JSON.stringify(r)); ok(`island ${m}: a broken thing pays once`, r.one === r.worth && r.twice === r.one, r.t);
  }
  // driven, not called: a wreck in the town, twice, and a fence
  const d = await E(() => { const G = GAME, out = {}; const ram = (find) => { G.title(); G.save.map = 0; G.choose('atlas'); G.start(); G.run.toCome = 0; G.run.folkT = G.run.crate = 1e9; G.dead.length = G.folk.length = 0; const s0 = G.save.scrap; let best = 0;
      for (const o of find().slice(0, 14)) { for (const a of [0, 1.57, 3.14, 4.71]) { const x = o.x - Math.cos(a) * 9, z = o.z - Math.sin(a) * 9; G.dead.length = 0; G.place(x, z, a); G.me.life = 100; G.car.v.x = Math.cos(a) * 9; G.car.v.z = Math.sin(a) * 9; for (let i = 0; i < 90; i++) { G.dead.length = 0; G.step(1 / 60); } if (o.paid || o.gone) { best = o; break; } } if (best) break; } return { got: G.save.scrap - s0, hit: !!best, loot: document.getElementById('loot').textContent }; };
    out.wreck = ram(() => GAME.vans()); out.fence = ram(() => GAME.brks().filter(o => o.t === 'fence')); return out; });
  ok('ramming an abandoned car pays', d.wreck.hit && d.wreck.got >= 4, JSON.stringify(d.wreck)); ok('driving through a fence pays', d.fence.hit && d.fence.got >= 1, JSON.stringify(d.fence));
  // nobody gets stuck, and everything can be hurt and drawn
  const w = await E(() => { const G = GAME, out = {}; for (const [m, k] of [[2, 'deer'], [2, 'boar'], [3, 'reindeer'], [3, 'fox'], [4, 'dog'], [5, 'dog']]) { G.title(); G.save.map = m; G.start(); G.run.toCome = 0; G.dead.length = 0; const a = G.folk.find(f => f.k === k), x = a.x, z = a.z; let far = 0; for (let i = 0; i < 900; i++) { G.dead.length = 0; a.fear = 3; if (i % 60 === 0) G.spawn('walker', a.x + 5, a.z); G.step(1 / 60); far = Math.max(far, Math.hypot(a.x - x, a.z - z)); } G.draw(1 / 60); out[m + k] = +far.toFixed(1); } return out; });
  ok('frightened animals run', Object.values(w).every(v => v > 3), JSON.stringify(w));
  ok('friends are told about every kind', await E(() => Object.keys(GAME.ANIMALS).every(k => { const e = GAME.coop.entry(GAME.newPerson(k, 0, 0)); return e[1] >= 12; })));
  console.log(bad ? `${bad} FAILED` : 'all ok'); process.exitCode = bad ? 1 : 0;
}).catch(e => { console.log(e); process.exitCode = 1; });
