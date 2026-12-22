const assert = require('assert'), st = { q: 'high', km: { nomad: 1100 }, test: { q: 'high', fps: 60, gpu: 'x' }, seen: { hint: 1 } };
require('./shots.js')(async ({ p, shot, run }) => {
  await p.click('#go'); await run(2); await run(4, 360, 470); await shot('w0');
  // find a cactus and ram it
  const ram = () => p.evaluate(() => { const c = DB.car; let t = null; for (let i = 0; i < 60 && !t; i++) for (let j = 2; j < 9 && !t; j++) t = DB.world.gen(i, j).cols.find(k => k.brk && k.brk.t === 'cactus' && !DB.world.hit.has(k.brk.id) && !(window.TR ||= new Set()).has(k.brk.id) && [-12, -8, -4].every(u => Math.abs(DB.h(k.x + u, k.z) - k.brk.y) < 1.2)); TR.add(t.brk.id); Object.assign(c, { x: t.x - 12, z: t.z, a: 0, vx: 26, vz: 0, vy: 0, gy: undefined, y: DB.h(t.x - 12, t.z) + .05, vx: 26 }); for (let i = 0; i < 28; i++) DB.step(1 / 60); return DB.save.hp.nomad; });
  console.log('hp after cactus', await ram()); await shot('w1'); let h = 100, n = 1; while ((h = await ram()) > 0 && n < 20) { console.log('hp', h.toFixed(1), await p.evaluate(() => [DB.car.x.toFixed(0), DB.car.vx.toFixed(1), DB.car.air.toFixed(1), DB.dmgOf('nomad').hits.length].join())); n++; if (h < 40 && h > 15) { await run(1.2, 330, 440); await shot('w2'); } }
  console.log('hits to total', n + 1); assert(n < 12); await shot('w3'); await run(1.2); await shot('w4'); await run(4); assert.equal(await p.evaluate(() => document.body.dataset.mode), 'menu'); await run(1.5); await p.waitForTimeout(700); await shot('w5');
  const s = await p.evaluate(() => [document.getElementById('go').textContent, document.getElementById('go').disabled]); console.log(s); assert(s[1] && /Repairing [45]:/.test(s[0]));
  await p.evaluate(() => document.getElementById('go').click()); assert.equal(await p.evaluate(() => document.body.dataset.mode), 'menu');
  await p.evaluate(() => { DB.save.fix.nomad = Date.now() - 1; }); await p.waitForTimeout(700); assert.deepEqual(await p.evaluate(() => [document.getElementById('go').textContent, DB.save.hp.nomad]), ['Drive', 100]);
  await p.evaluate(() => { DB.save.hp.nomad = 60; DB.garage(); }); assert.equal(await p.textContent('#fix'), 'Repair (2:00)'); await shot('w6');
  // pull down closes Settings, small pull does not
  const c = await p.context().newCDPSession(p), T = (type, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 200, y }] }), open = () => p.evaluate(() => document.getElementById('settings').classList.contains('on'));
  await p.click('#gear'); await p.waitForTimeout(450); await T('touchStart', 150); for (let y = 160; y < 200; y += 10) { await T('touchMove', y); await p.waitForTimeout(50); } await T('touchEnd'); assert(await open(), 'small pull keeps it open');
  await T('touchStart', 150); for (let y = 160; y <= 420; y += 20) await T('touchMove', y); await T('touchEnd'); await p.waitForTimeout(100); assert(!(await open()), 'pull closes'); console.log('pull ok');
}, { store: st });
