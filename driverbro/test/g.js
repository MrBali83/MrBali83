const assert = require('assert');
require('./shots.js')(async ({ p, shot, run }) => {
  await p.context().grantPermissions(['clipboard-read']).catch(() => {}); await run(1); await p.evaluate(() => { setTimeout(() => { throw new Error('test crash'); }, 0); }); await p.waitForTimeout(100);
  await p.click('#gear'); await p.waitForTimeout(500); await p.click('#diag'); await p.waitForTimeout(200); const r = await p.inputValue('#diagTx'); console.log(r); console.log(await p.textContent('#diagMsg'));
  const c = await p.evaluate(() => navigator.clipboard.readText()).catch(e => 'n/a ' + e.message); assert(c.replace(/\r/g, '') === r, 'clipboard: ' + c.slice(0, 80)); assert(/test crash/.test(r)); assert(/black top\/mid\/bottom 0\.0%/.test(r)); await p.evaluate(() => document.getElementById('diag').scrollIntoView({ block: 'center' })); await shot('g');
}, { store: { q: 'high', km: { nomad: 12.34 }, test: { q: 'high', fps: 60, gpu: 'x', res: '1 x 1', date: '2026-12-22' }, seen: { hint: 1 } } }).catch(e => { console.error(e); process.exit(1); });
