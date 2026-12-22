const T = require('./shots.js'), assert = require('assert');
const st = { q: 'low', km: { nomad: 42 }, test: { q: 'low', fps: 60, gpu: 'x' }, seen: { hint: 1 } };
const one = (name, reply, btn, msg) => T(async ({ p }) => {
  let nav = null; if (reply) await p.route('**/rest/v1/**', r => reply === 'off' ? r.abort() : r.fulfill({ json: reply, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } }));
  await p.route('**/storage/**', r => { nav = r.request().url(); r.abort(); });
  await p.click('#gear'); await p.click('#upd'); await p.waitForFunction(() => !document.getElementById('upd').disabled); const t = await p.evaluate(() => ['upd', 'updMsg', 'ver', 'bld', 'tot'].map(i => document.getElementById(i).textContent)); console.log(name, t); assert.equal(t[0], btn); assert(t[1].includes(msg)); 
  await p.evaluate(() => { document.getElementById('settings').scrollTop = 9999; }); await p.waitForTimeout(500); await p.screenshot({ path: `/tmp/shots/u_${name}.jpg`, type: 'jpeg' });
  if (btn.startsWith('Download')) { await p.click('#upd'); await p.waitForTimeout(500); assert(nav.endsWith('/apks/New%20v.apk'), nav); }
}, { store: st });
// inside the app: the update downloads by itself or after one tap, and never interrupts a drive
const inApp = (name, end, during) => T(async ({ p }) => {
  await p.route('**/rest/v1/**', r => r.fulfill({ json: [{ version: '1.10.0', file_path: 'N.apk' }], headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } }));
  await p.addInitScript(() => { window.C = []; window.PhoneApp = { update: (f, i) => C.push('update ' + f + ' ' + i), restart: () => C.push('restart'), started: () => {} }; }); await p.reload(); await p.waitForFunction('window.DB'); const calls = () => p.evaluate(() => C.join(' | '));
  if (during) { await p.click('#go'); await p.waitForTimeout(600); await p.click('#hud #gear2, #gear').catch(() => {}); await p.evaluate(() => { document.getElementById('settings').classList.add('on'); }); }
  else { await p.click('#gear'); }
  await p.evaluate(() => document.getElementById('upd').click()); await p.waitForFunction(() => C.length); await p.evaluate(() => { __upd('progress', '40'); }); assert.equal(await calls(), 'update N.apk false');
  await p.evaluate(e => __upd(e, '1.10.0'), end); await p.waitForTimeout(1500); const after = await calls(), t = await p.evaluate(() => [document.getElementById('upd').textContent, document.getElementById('updMsg').textContent, document.getElementById('toast').textContent, document.body.dataset.mode]); console.log(name, after, t);
  const want = end === 'ready' ? 'restart' : 'update N.apk true'; if (!during) { assert(after.endsWith(want)); return; }
  assert.equal(after, 'update N.apk false'); assert.equal(t[3], 'drive'); assert(t[1].includes('back in the garage')); await p.evaluate(() => { document.getElementById('settings').classList.remove('on'); DB.setMode('menu'); }); await p.waitForTimeout(1500); console.log(name, 'garage:', await calls()); assert((await calls()).endsWith(want)); assert.equal((await calls()).split(want).length, 2, 'only once');
}, { store: st });
Promise.all([inApp('swap in garage', 'ready', false), inApp('swap while driving', 'ready', true), inApp('install in garage', 'install', false), inApp('install while driving', 'install', true)]).then(() => Promise.all([one('new', [{ version: '1.10.0', file_path: 'New v.apk' }], 'Download 1.10.0', 'New version'), one('same', [{ version: '1.4.2', file_path: 'x.apk' }], 'Check for update', 'newest'), one('offline', 'off', 'Check for update', 'Could not reach'), one('live', null, 'Check for update', 'newest')])).catch(e => { console.error(e); process.exit(1); });
