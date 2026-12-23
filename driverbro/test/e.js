// a repair that ends while the garage is open: the button must come back (real clock, real frame loop)
const T = require('./shots.js'), assert = require('assert');
const st = fix => ({ km: { nomad: 50 }, car: 'zafira', q: 'low', test: { q: 'low', fps: 60 }, seen: { hint: 1 }, hp: { zafira: 0 }, fix });
const text = p => p.evaluate(() => [document.getElementById('go').textContent, document.getElementById('go').disabled, DB.save.hp.zafira]);
(async () => { await Promise.all([
  T(async ({ p }) => { await p.waitForTimeout(6000); /* everything is drawn once first, slow without a graphics chip */ await p.evaluate(() => { DB.save.hp.zafira = 0; DB.save.fix.zafira = Date.now() + 4000; }); await p.waitForTimeout(1200); const a = await text(p); await p.waitForTimeout(5000); const b = await text(p); console.log(a, '->', b); assert(a[0].startsWith('Repairing') && a[1]); assert.deepEqual(b, ['Drive', false, 100]); await p.click('#go'); await p.waitForTimeout(500); assert.equal(await p.evaluate(() => document.body.dataset.mode), 'drive'); }, { store: st({}), manual: false, w: 300, h: 640 }),
  // finished while the game was closed, and a clock that was moved back
  T(async ({ p }) => { await p.waitForTimeout(1500); console.log('after restart', await text(p)); assert.equal((await text(p))[0], 'Drive'); }, { store: st({ zafira: 1000 }), manual: false, w: 300, h: 640 }),
]); })().catch(e => { console.error(e); process.exit(1); });
