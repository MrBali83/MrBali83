// saving: phone file, newest copy wins, recovery of lost km
const { chromium } = require('playwright'), assert = require('assert'), path = require('path');
const go = async (local, file, old) => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 412, height: 892 } });
  await p.addInitScript(([l, f, o]) => { window.DB_MANUAL = 1; if (l) localStorage.driverbro1 = l; window.F = f || ''; window.PhoneStore = { save: t => { window.F = t; return true; }, load: () => window.F, oldRecords: () => o || '[]' }; }, [local && JSON.stringify(local), file && JSON.stringify(file), old && JSON.stringify(old)]);
  await p.goto('file://' + path.resolve(__dirname, '../dist/index.html')); await p.waitForFunction('window.DB'); const r = await p.evaluate(() => { const d = DB.save.km.nomad, f0 = JSON.parse(F).km.nomad; DB.setMode('drive'); DB.input.on = true; DB.input.x = 360; DB.input.y = 520; for (let i = 0; i < 600; i++) DB.step(1 / 60); return { d, f0, drove: DB.save.km.nomad, file: JSON.parse(F).km.nomad, toast: document.getElementById('toast').textContent }; }); await b.close(); return r;
};
const base = (n, at) => ({ km: { nomad: n }, at, q: 'low', test: { q: 'low', fps: 60, gpu: 'x' }, seen: { hint: 1 } });
(async () => {
  let r = await go(null, base(77, 5)); console.log(r); assert.equal(r.d, 77); assert(r.drove > 77.3 && r.drove - r.file < .6);
  r = await go(base(50, 9), base(77, 5)); assert.equal(r.d, 50); r = await go(base(50), null); assert.equal(r.d, 50); assert.equal(r.f0, 50);
  r = await go(base(3), null, ['{"nomad":12,"astra":0}', '{"nomad":140.5,"astra":2}', '{broken']); console.log(r); assert.equal(r.d, 140.5); assert.equal(r.toast.includes('143'), true);
  console.log('save ok');
})().catch(e => { console.error(e); process.exit(1); });
