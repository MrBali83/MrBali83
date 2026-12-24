// 5.10: the snorkel. Deeper water, a cooler engine, seen on the car, fitted in the workshop, kept in the save
const T = require('./shots.js'), assert = require('assert');
const st = (car, look, x = {}) => ({ q: 'low', km: { nomad: 5000, scorpion: 600, atlas: 600, hauler: 900 }, car, look: look ? { [car]: look } : {}, time: 'day', weather: 'clear', test: { q: 'low', fps: 60, gpu: 'x' }, seen: { hint: 1, low: 1 }, ...x });
const sea = p => p.evaluate(() => { DB.life.update = () => {}; DB.setMode('drive'); const c = DB.car; let far = 0, hot = null, cool = 0; c.temp = 1.1; for (let i = 0; i < 60 * 22; i++) { c.vz = Math.min(c.vz, -4); c.a = -Math.PI / 2; DB.step(1 / 60); const d = DB.inland(c.x, c.z); far = Math.min(far, d); if (d < 0 && !hot) hot = [i, c.temp]; if (hot && i === hot[0] + 300) cool = c.temp; if (d < -24) return { far, cool, wet: false, dip: c.dip }; if (DB.save.hp[c.spec.id] <= 0) return { far, cool, wet: true }; } return { far, cool, wet: false, y: c.y }; });
(async () => {
  const run = async (car, look) => { let r; await T(async ({ p }) => { r = await sea(p); }, { store: st(car, look) }); console.log(car, JSON.stringify(look || {}), JSON.stringify(r)); return r; };
  const [a, b, c, d, e] = [await run('nomad'), await run('nomad', { n: true }), await run('atlas', { g: false }), await run('atlas', { g: true }), await run('hauler', { n: true })];
  assert(a.wet && a.far > -9.6 && a.far < -8.9, 'without it as before'); assert(b.wet && b.far < -11.5, 'the Yugo gets further with it'); assert(c.wet && c.far > -9.6); assert(d.far < -16, 'overland gear counts as a snorkel'); assert(!e.wet && e.far < -20, 'a truck with a snorkel never drowns');
  await T(async ({ p }) => { // workshop: the switch, the work, the model
    const r = await p.evaluate(() => { DB.setMode('menu'); DB.pick('bmw'); document.getElementById('cuSno').click(); const seen = DB.model.look, on = document.getElementById('cuSno').getAttribute('aria-checked'); document.getElementById('cuFit').click(); const q = JSON.stringify(DB.save.fit.bmw && DB.save.fit.bmw.q); DB.save.fit.bmw.at = Date.now() - 1; for (let i = 0; i < 40; i++) DB.step(1 / 20); const kept = DB.save.look.bmw; DB.pick('atlas'); return { seen, on, q, kept, own: [document.getElementById('cuSno').disabled, document.getElementById('cuSno').textContent] }; });
    console.log(JSON.stringify(r)); assert(r.seen.includes('n')); assert.equal(r.on, 'true'); assert.equal(r.q, '[["n",true]]'); assert.equal(r.kept && r.kept.n, true);
  }, { store: st('bmw') });
  console.log('53 ok');
})().catch(e => { console.error(e); process.exit(1); });
