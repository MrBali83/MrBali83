const T = require('./shots.js'), assert = require('assert');
const st = (km, x = {}) => ({ q: 'high', km: { nomad: 0, scorpion: 0, atlas: 0, hauler: 0, ...km }, test: { q: 'high', fps: 60, gpu: 'Adreno 740' }, seen: { hint: 1 }, ...x });
(async () => {
  await T(async ({ p, shot, run }) => {
    await p.evaluate(() => DB.pick('scorpion')); await run(1); await shot('e0'); assert(await p.isDisabled('#go'), 'locked car must not start');
    await p.evaluate(() => DB.pick('hauler')); await run(.5); await shot('e1'); await p.evaluate(() => DB.pick('nomad')); await p.click('#go'); await run(2);
    await p.evaluate(() => { const c = DB.car; c.x = 40; c.z = 90; c.y = 12; }); await run(4, 330, 380); await run(1.2, 200, 700); await shot('e2');
    const r = await run(0); console.log('km', r.km); await p.waitForTimeout(300); await shot('e3');
    const u = await p.evaluate(() => [document.getElementById('unlock').className, document.getElementById('uName').textContent]); console.log(u); assert.equal(u[0], 'on');
    assert.equal(await p.evaluate(() => JSON.parse(localStorage.driverbro1).km.nomad >= 1000), true);
    await p.evaluate(() => { document.getElementById('unlock').click(); document.getElementById('gear2').click(); }); await p.waitForTimeout(500); await shot('e4'); await p.evaluate(() => { document.getElementById('settings').scrollTop = 9999; }); await shot('e5');
    assert.equal(await p.evaluate(() => __back()), true); assert.equal(await p.evaluate(() => __back()), true); assert.equal(await p.evaluate(() => __back()), false);
  }, { store: st({ nomad: 999.7 }) });
  // truck needs 500 km in EACH car
  await T(async ({ p, run }) => {
    await p.evaluate(() => DB.setMode('drive')); await run(2); await run(1, 330, 480); assert.equal(await p.evaluate(() => document.getElementById('unlock').className), ''); 
    for (let i = 0; i < 6; i++) await run(1, 330, 480); const u = await p.evaluate(() => [document.getElementById('unlock').className, document.getElementById('uName').textContent, DB.save.km.atlas]); console.log(u); assert.equal(u[1], 'Mercedes Explorer');
  }, { store: st({ nomad: 1000, scorpion: 500, atlas: 498.8 }, { car: 'atlas' }), q: 'low' });
  await T(async ({ p }) => { const d = await p.evaluate(() => { DB.pick('hauler'); return document.getElementById('go').disabled; }); assert(d, 'combined 1000 must not unlock truck'); }, { store: st({ nomad: 1000, scorpion: 999, atlas: 1 }) });
  // soak: 25 simulated minutes of random fingers per car
  await T(async ({ p }) => {
    for (const car of ['nomad', 'astra', 'zafira', 'bmw', 'mazda', 'scorpion', 'atlas', 'hauler']) { const r = await p.evaluate(car => { DB.setCar(car); DB.setMode('drive'); const c = DB.car; let floods = 0, mx = 0, minD = 1e9, stuck = 0, maxStuck = 0, air = 0, maxY = 0, k0 = DB.save.km[car], sp = 0, n = 0; DB.input.on = true; for (let i = 0; i < 60 * 1500; i++) { if (i % 80 === 0) { DB.input.x = Math.random() * innerWidth; DB.input.y = Math.random() * innerHeight * .9; } DB.save.hp[car] = 100; if (document.getElementById('wreck').classList.contains('on')) { floods++; delete DB.save.fix[car]; DB.setMode('menu'); DB.setMode('drive'); c.z += 40; c.y = 14; c.gy = undefined; DB.input.on = true; } DB.step(1 / 60); const v = Math.hypot(c.vx, c.vz); sp += v; n++; mx = Math.max(mx, v); if (![c.x, c.y, c.z, c.a, v].every(Number.isFinite)) return 'NaN at ' + i; if (v < .5) { stuck++; maxStuck = Math.max(maxStuck, stuck); } else stuck = 0; air += !c.ground; maxY = Math.max(maxY, c.y); } return { floods, max: mx.toFixed(1), avg: (sp / n).toFixed(1), stuckSec: (maxStuck / 60).toFixed(1), airPct: (air / n * 100).toFixed(1), maxY: maxY.toFixed(1), kmIn25min: (DB.save.km[car] - k0).toFixed(0), x: c.x | 0, z: c.z | 0, cache: DB.world.cache.size, geo: DB.info.memory.geometries }; }, car); console.log(car, JSON.stringify(r)); }
  }, { store: st({ nomad: 5000, scorpion: 5000, atlas: 5000 }), q: 'low', w: 300, h: 600 });
})().catch(e => { console.error(e); process.exit(1); });
