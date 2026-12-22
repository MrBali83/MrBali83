// garage: spin, pinch, double tap, swipe between cars; damage panel; rollover and wedged-car rescue
const T = require('./shots.js'), assert = require('assert');
T(async ({ p, shot, run }) => {
  const st = () => p.evaluate(() => { DB.step(1 / 60); return { yaw: DB.orbit.yaw, zoom: DB.orbit.zoom, open: JSON.stringify(DB.model.open), show: JSON.stringify(DB.show) }; });
  const cdp = await p.context().newCDPSession(p), touch = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const a = await st(); await touch('touchStart', [120, 330]); for (let i = 1; i <= 10; i++) await touch('touchMove', [120 + i * 18, 330]); await touch('touchEnd');
  const b = await st(); console.log('spin', a.yaw.toFixed(2), '->', b.yaw.toFixed(2)); assert(Math.abs(b.yaw - a.yaw) > 1.2);
  await touch('touchStart', [180, 330], [230, 330]); for (let i = 1; i <= 8; i++) await touch('touchMove', [180 - i * 8, 330], [230 + i * 8, 330]); await touch('touchEnd');
  const c = await st(); console.log('pinch', b.zoom.toFixed(2), '->', c.zoom.toFixed(2)); assert(c.zoom < b.zoom - .1); await shot('k_zoom');
  const seen = new Set(); let prev = c; for (let i = 0; i < 6; i++) { for (let k = 0; k < 2; k++) { await touch('touchStart', [206, 340]); await touch('touchEnd'); } await p.waitForTimeout(450); const n = await st(); seen.add(n.open + n.show); assert(n.open + n.show !== prev.open + prev.show, 'double tap ' + i + ' did nothing'); prev = n; } console.log('double tap states', seen.size); await run(1); await shot('k_tap');
  // damage, then the panel
  await p.click('#go'); await run(1);
  for (let i = 0; i < 4; i++) await p.evaluate(() => { const c = DB.car, x = 20, z = 70; let k; c.x = x; c.z = z; DB.step(1 / 60); k = { x: c.x + 9, z: c.z, r: 1, h: 3 }; c.a = 0; c.y = DB.h(x, z) + .05; c.stop(); c.vx = 21; for (let i = 0; i < 45; i++) { DB.world.cols.length = 0; DB.world.cols.push(k); DB.step(1 / 60); } });
  console.log('hits', await p.evaluate(() => [DB.dmgOf('nomad').hits.length, DB.save.hp.nomad])); await p.evaluate(() => { DB.setMode('menu'); DB.step(1 / 60); }); await p.waitForTimeout(400);
  assert(await p.isVisible('#insp')); await p.click('#insp'); await p.waitForTimeout(500); await run(1); await shot('k_panel'); console.log((await p.innerText('#iPan')).replace(/\n+/g, ' | '));
  await p.click('#iList button'); await run(1.5); await shot('k_part'); await p.click('#iBA'); await run(.2); assert.equal(await p.getAttribute('#iBA', 'aria-pressed'), 'true'); await shot('k_before'); await p.click('#iBA'); await p.click('#iClose'); await p.waitForTimeout(400); assert(await p.isVisible('#go'));
  // on its roof: comes back on its wheels
  const r = await p.evaluate(() => { DB.save.hp.nomad = 100; delete DB.save.fix.nomad; DB.setMode('drive'); const c = DB.car; c.x = 20; c.z = 70; c.y = DB.h(20, 70) + 1.6; c.q.set(1, 0, 0, 0); DB.input.on = false; const u0 = c.q.x; for (let i = 0; i < 420; i++) DB.step(1 / 60); return [u0, c.U.y, c.ground]; }); console.log('rollover', r); assert(r[1] > .8 && r[2]);
  // boxed in by four boulders: pulled free
  const f = await p.evaluate(() => { const c = DB.car, x = 20, z = 90; c.x = x; c.z = z; c.a = 0; c.y = DB.h(x, z) + .05; c.stop(); DB.step(1 / 60); const w = [[3.4, 0], [-3.4, 0], [0, 2.4], [0, -2.4]].map(([a, b]) => ({ x: x + a, z: z + b, r: 1.5, h: 4 })); DB.input.on = true; DB.input.x = 380; DB.input.y = 300; let t = 0; for (; t < 1500 && Math.hypot(c.x - x, c.z - z) < 4; t++) { DB.world.cols.length = 0; DB.world.cols.push(...w); DB.step(1 / 60); } return [t / 60, c.x - x, c.z - z]; }); console.log('freed after s', f); assert(f[0] < 12);
}, { store: { km: { nomad: 5000 }, q: 'high', test: { q: 'high', fps: 60 }, seen: { hint: 1 } } }).catch(e => { console.error(e); process.exit(1); });
