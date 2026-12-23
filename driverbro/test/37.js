// 4.5: the sea cools the engine, and the garage button saves first and then opens the zombie game
const T = require('./shots.js'), assert = require('assert');
T(async ({ p }) => {
  const r = await p.evaluate(() => { DB.life.update = () => {}; DB.setMode('drive'); const c = DB.car, w = c.world, old = w.ground, run = (s, rad, from, n) => { w.ground = function (x, z, y, o) { old.call(this, x, z, y, o); if (s) o.s = s; }; c.mech.rad = rad; c.temp = from; for (let i = 0; i < n * 60; i++) { c.stop(); c.x = 0; c.z = 60; c.step(1 / 60); } return c.temp; };
    const out = { sand: run('sand', 0, 1, 10), sea: run('water', 0, 1, 10), hurt: run('sand', 1, 1, 10), hurtSea: run('water', 1, 1, 10), rest: run('water', 0, .5, 60) }; w.ground = old; c.mech.rad = 0; return out; });
  console.log(r); assert(r.sea < r.sand - .2 && r.hurtSea < r.hurt - .2 && r.hurtSea < .7); assert(r.rest > .3 && r.rest < .5);
  await p.evaluate(() => { DB.setMode('menu'); }); await p.waitForTimeout(300);
}, { store: { car: 'atlas', km: { nomad: 2000 }, q: 'low', test: { q: 'low', fps: 60 }, seen: { hint: 1 } } }).then(() => T(async ({ p }) => {
  await p.route('https://www.mrbali83.eu/**', r => { globalThis.went = r.request().url(); r.fulfill({ body: 'store' }); });
  for (const there of [true, false]) {
    await p.addInitScript(t => { window.LOG = []; window.PhoneStore = { save: s => { LOG.push('save ' + ((JSON.parse(s).look || {}).nomad || {}).c); return true; }, load: () => localStorage.driverbro1 || '', oldRecords: () => '[]' }; window.PhoneApp = { started() {}, zombie() { LOG.push('open'); return t; } }; }, there);
    await p.reload(); await p.waitForFunction('window.DB'); await p.waitForTimeout(500);
    const log = await p.evaluate(() => { DB.save.look.nomad = { ...(DB.save.look.nomad || {}), c: 3 }; LOG.length = 0; document.getElementById('zom').click(); return LOG.slice(); }); console.log(there, log); assert.deepEqual(log, ['save 3', 'open']);
    await p.waitForTimeout(1500); assert.equal(globalThis.went, there ? undefined : 'https://www.mrbali83.eu/store/');
  }
}, { store: { km: { nomad: 2000 }, q: 'low', test: { q: 'low', fps: 60 }, seen: { hint: 1 } } })).catch(e => { console.error(e); process.exit(1); });
