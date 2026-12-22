const T = require('./shots.js');
Promise.all([T(async ({ p, run }) => {
  await p.evaluate(() => { DB.setMode('drive'); DB.applyLevel('ultra'); }); await run(2); await run(2.6, 500, 330);
  await p.evaluate(() => { DB.input.on = false; document.querySelectorAll('.scr,#toast').forEach(e => e.remove()); const c = DB.cam, m = DB.car, x = m.x - DB.world.ox, z = m.z - DB.world.oz; DB.scene.traverse(o => { if (o.geometry && o.geometry.type === 'RingGeometry') o.visible = false; }); c.position.set(x + 7, 17, z + 17); c.fov = 27; c.updateProjectionMatrix(); c.lookAt(x + .2, m.y + .2, z - .6); DB.draw(); });
  await p.screenshot({ path: '/tmp/shots/icon.png' });
}, { w: 512, h: 512, q: 'ultra', dpr: 1 }),
T(async ({ p, shot, run }) => { await p.evaluate(() => DB.setMode('drive')); await run(2); await run(3, 270, 460); await shot('low'); }, { w: 412, h: 512, store: { q: 'low', km: { nomad: 0 }, test: { q: 'low' }, seen: { hint: 1 } } })]);
