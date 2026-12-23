// 1.8.0: map view on the home screen, lamps that work, wake on the water. node test/z.js
const T = require('./shots.js'), assert = require('assert');
T(async ({ p }) => { // a normal start opens on the map, a tap flies down, Drive works from both
  await p.waitForFunction(() => DB.vista.on && DB.world.far, null, { timeout: 60000 }); assert(await p.evaluate(() => DB.orbit.zoom > 15 && document.body.classList.contains('far')));
}, { manual: false, w: 300, h: 560, store: { km: { nomad: 40 }, q: 'low', test: { q: 'low', fps: 60 }, seen: { hint: 1 } } }).then(() => T(async ({ p }) => {
  const st = () => p.evaluate(() => ({ z: DB.orbit.zoom, on: DB.vista.on, far: DB.world.far ? DB.world.far.length : 0, near: DB.cam.near, f: DB.cam.far, tris: (DB.info.reset(), DB.draw(), DB.info.render.triangles), geo: DB.info.memory.geometries })), run = s => p.evaluate(s => { for (let i = 0; i < s * 60; i++) DB.step(1 / 60); }, s);
  let a = await st(), g1; assert(!a.on && a.near === 1 && a.f === 420); 
  await p.click('#map'); await run(4); a = await st(); console.log('map', a); assert(a.on && a.z === 20 && a.far > 20 && a.f > 2500 && a.tris < 1.4e6);
  await p.mouse.click(200, 300); await run(4); a = await st(); console.log('tap', a); assert(!a.on && a.z === 1 && !a.far && a.near === 1 && a.f === 420 , 'back at the car, map memory freed'); g1 = a.geo; // geometry of town types stays loaded after its first use
  // pinch out to the map, but never past the limit; not at all while driving
  const pinch = n => p.evaluate(n => { const c = document.querySelector('canvas'), e = (t, id, x, y) => (t === 'pointermove' ? window : c).dispatchEvent(new PointerEvent(t, { pointerId: id, clientX: x, clientY: y, bubbles: true })); e('pointerdown', 11, 60, 300); e('pointerdown', 12, 340, 300); for (let i = 0; i < n; i++) { e('pointermove', 12, 340 - i * 6, 300); DB.step(1 / 60); } e('pointerup', 11, 60, 300); e('pointerup', 12, 340 - n * 6, 300); }, n);
  for (let i = 0; i < 4; i++) await pinch(42); await run(1); a = await st(); console.log('pinch', a); assert(a.on && a.z > 20 && a.z <= 26);
  await p.click('#go'); await run(4); a = await st(); console.log('drive', a); assert(!a.on && a.near === 1 && !a.far && await p.evaluate(() => DB.mode === 'drive')); await pinch(42); a = await st(); assert(!a.on && a.z === 1);
  await p.evaluate(() => DB.setMode('menu')); await run(1); await p.click('#map'); await run(3); await p.click('#next'); await run(4); a = await st(); assert(!a.on && a.z === 1, 'changing the car flies down');
  // open and close many times: nothing may pile up
  for (let i = 0; i < 5; i++) { await p.click('#map'); await run(1.5); await p.click('#map'); await run(3); if (!i) g1 = (await st()).geo; } const b = await st(); console.log('again', b); assert(b.geo <= g1 + 2);
  const w = await p.evaluate(() => { DB.setMode('drive'); DB.save.weather = 'clear'; const c = DB.car; c.x = DB.townX(0) + 330; for (let i = 0; i < 80; i++) { c.z = DB.shore(c.x) - 2; c.a = 0; c.vx = 10; c.vz = 0; DB.step(1 / 60); } const n = DB.U.uWakeN.value; for (let i = 0; i < 260; i++) { c.stop(); c.z = DB.shore(c.x) + 9; DB.step(1 / 60); } return [n, DB.U.uWakeN.value]; }); console.log('wake', w); assert(w[0] >= 4 && w[1] === 0);
}, { store: { km: { nomad: 5000 }, q: 'high', test: { q: 'high', fps: 60 }, seen: { hint: 1 } } })).catch(e => { console.error(e); process.exit(1); });
