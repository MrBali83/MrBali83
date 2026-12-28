// unlock rules and deep water
const T = require('./shots.js'), assert = require('assert'), st = (km, car = 'nomad') => ({ q: 'low', km, car, test: { q: 'low', fps: 60, gpu: 'x' }, seen: { hint: 1 } });
const locked = p => p.evaluate(() => ['nomad', 'astra', 'zafira', 'leon', 'mazda', 'bmw', 'scorpion', 'sprinter', 'atlas', 'hauler'].filter(c => { DB.pick(c); return document.getElementById('go').disabled; }).join());
const rule = (km, want) => T(async ({ p }) => assert.equal(await locked(p), want), { store: st(km) });
(async () => {
  await Promise.all([rule({ nomad: 99 }, 'mazda,bmw,atlas,hauler'), rule({ nomad: 60, astra: 41 }, 'bmw,atlas,hauler'), rule({ nomad: 200 }, 'atlas,hauler'), rule({ nomad: 499 }, 'atlas,hauler'), rule({ nomad: 300, zafira: 200 }, 'atlas,hauler'), rule({ nomad: 999 }, 'atlas,hauler'), rule({ nomad: 1000 }, 'hauler'), rule({ nomad: 1000, scorpion: 500, atlas: 499 }, 'hauler'), rule({ nomad: 1000, scorpion: 500, atlas: 500 }, '')]);
  await T(async ({ p, shot, run }) => {
    await p.evaluate(() => DB.setMode('drive')); let r = await p.evaluate(() => { const c = DB.car; for (let i = 0; i < 900 && c.z > -999; i++) { DB.input.on = false; DB.step(1 / 60); } const z0 = c.z; c.a = -Math.PI / 2; const o = []; let w = 0; for (let i = 0; i < 60 * 9; i++) { c.vz = Math.min(c.vz, -5); c.a = -Math.PI / 2; DB.step(1 / 60); if (!w && document.getElementById('toast').classList.contains('on')) { w = 1; o.push(['warn', DB.save.hp.nomad]); } if (DB.save.hp.nomad <= 0) { o.push(['flood', document.querySelector('#wreck b').textContent, document.getElementById('wreck').className, DB.save.fix.nomad - Date.now()]); break; } } return o; });
    console.log(r); assert.equal(r[0][0], 'warn'); assert(r[0][1] === 100); assert.equal(r[1][1], 'Flooded'); assert(r[1][3] > 295000); await run(.7); await shot('r0'); await run(3); await p.evaluate(() => DB.towWreck()); await run(16); assert.equal(await p.evaluate(() => document.body.dataset.mode), 'menu'); await run(1.5); await p.waitForTimeout(500); await shot('r1');
    await p.evaluate(() => DB.pick('hauler')); await run(.6); await shot('r2'); await p.evaluate(() => DB.pick('mazda')); await run(.6); await shot('r3');
  }, { store: { ...st({ nomad: 36 }), q: 'high' } });
  await T(async ({ p, run }) => { await p.evaluate(() => DB.setMode('drive')); for (let i = 0; i < 12; i++) await run(1, 330, 480); assert.equal(await p.textContent('#uName'), 'Mazda 626'); console.log(await p.textContent('#uSub')); }, { store: st({ nomad: 99.8 }) });
  console.log('rules ok');
})().catch(e => { console.error(e); process.exit(1); });
