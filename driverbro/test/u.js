const T = require('./shots.js'), assert = require('assert');
const st = { q: 'low', km: { nomad: 42 }, test: { q: 'low', fps: 60, gpu: 'x' }, seen: { hint: 1 } };
const one = (name, reply, btn, msg) => T(async ({ p }) => {
  let nav = null; if (reply) await p.route('**/rest/v1/**', r => reply === 'off' ? r.abort() : r.fulfill({ json: reply, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } }));
  await p.route('**/storage/**', r => { nav = r.request().url(); r.abort(); });
  await p.click('#gear'); await p.click('#upd'); await p.waitForFunction(() => !document.getElementById('upd').disabled); const t = await p.evaluate(() => ['upd', 'updMsg', 'ver', 'bld', 'tot'].map(i => document.getElementById(i).textContent)); console.log(name, t); assert.equal(t[0], btn); assert(t[1].includes(msg)); 
  await p.evaluate(() => { document.getElementById('settings').scrollTop = 9999; }); await p.waitForTimeout(500); await p.screenshot({ path: `/tmp/shots/u_${name}.jpg`, type: 'jpeg' });
  if (btn.startsWith('Download')) { await p.click('#upd'); await p.waitForTimeout(500); assert(nav.endsWith('/apks/New%20v.apk'), nav); }
}, { store: st });
Promise.all([one('new', [{ version: '1.10.0', file_path: 'New v.apk' }], 'Download 1.10.0', 'New version'), one('same', [{ version: '1.1.0', file_path: 'x.apk' }], 'Check for update', 'newest'), one('offline', 'off', 'Check for update', 'Could not reach'), one('live', null, 'Check for update', 'newest')]).catch(e => { console.error(e); process.exit(1); });
