// With every upgrade at its best there is nothing left to choose, and the game goes on by itself. node test/perks.cjs
const T = require('./page.cjs'); let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n, x); };
T(async ({ p, errors }) => {
  const r = await p.evaluate(() => { const G = GAME, R = [], hid = () => document.getElementById('pick').hidden, top = { power: 4, rate: 4, hands: 4, glass: 4, shake: 4, fix: 1 }; G.start(); G.run.level = 30;
    Object.assign(G.run.perk, top); const s = G.save.scrap; G.wave(); R.push([G.mode, hid(), G.run.level, G.save.scrap - s >= 100]); const x = G.run.time; for (let i = 0; i < 60; i++) G.step(1 / 60); R.push([G.run.time > x]);
    Object.assign(G.run.perk, top, { rate: 3 }); G.run.owed = 2; G.wave(); R.push([G.mode, document.querySelectorAll('#cards .card').length]); document.querySelector('#cards .card').click(); R.push([G.mode, hid(), G.run.owed, G.run.perk.rate]);
    const k = G.save.run; k.perk = { ...top }; k.co = undefined; G.save.run = k; G.title(); G.save.run = k; G.mode = 'title'; document.getElementById('cont').click(); R.push([G.mode, G.run.level]); return R; });
  ok('all full: no empty screen, 100 scrap, the level runs', r[0].join() === 'play,true,31,true' && r[1][0], JSON.stringify(r[0])); ok('one left: it can be chosen, and what is owed beyond it does not block', r[2].join() === 'pick,1' && r[3].join() === 'play,true,0,4', JSON.stringify(r.slice(2, 4))); ok('a saved run with everything full goes on', r[4][0] === 'play' && r[4][1] > 30, JSON.stringify(r[4]));
  ok('no errors', !errors.length, errors[0] || ''); if (bad) process.exitCode = 1;
}).catch(e => { console.error(e); process.exit(1); });
