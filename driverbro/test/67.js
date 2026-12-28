// how far you see: near, far, saved, a wrong value in the file
const assert = require('assert'), T = require('./shots.js'); (async () => {
  await T(async ({ p, shot }) => {
    const see = () => p.evaluate(() => { DB.setMode('drive'); if (DB.save.view !== 1) DB.save.view = 1; DB.life.max = 0; for (let i = 0; i < 240; i++) DB.step(1 / 60); const o = [DB.world.reach, Math.round(DB.fog().far), DB.save.sight]; DB.setMode('menu'); return o; }), set = async v => { await p.waitForTimeout(400); await p.click('#gear'); await p.waitForTimeout(400); await p.click(`[data-s="${v}"]`); assert.equal(await p.getAttribute(`[data-s="${v}"]`, 'class'), 'on'); await p.click('#close'); await p.waitForTimeout(400); };
    const a = await see(); await set(2); const b = await see(); await set(1); const c = await see(); await set(2); console.log(a, b, c); assert(a[0] === 3 && b[0] === 4 && c[0] === 3 && b[1] > a[1] + 15); assert.equal(await p.evaluate(() => JSON.parse(localStorage.driverbro1).sight), 2);
    }, { store: { q: 'medium', test: { q: 'medium', fps: 60 }, seen: { hint: 1 }, weather: 'clear', time: 'day', hands: 2, km: { nomad: 100 } } });
  for (const [v, r, q = 'high'] of [[2, 4, 'medium'], [1, 3], ['x', 4], [99, 4], [null, 4]]) await T(async ({ p }) => { assert.equal(await p.evaluate(() => { for (let i = 0; i < 5; i++) DB.step(1 / 60); return DB.world.reach; }), r, 'value ' + v); }, { store: { q, sight: v, test: { q, fps: 60 }, seen: { hint: 1 }, weather: 'clear', time: 'day' } });
  console.log('67 ok'); })().catch(e => { console.error(e); process.exit(1); });
