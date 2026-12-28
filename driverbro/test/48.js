// 5.3: every car has its own steering wheel, lock and key, and the start happens in steps
const assert = require('assert'), T = require('./shots.js');
T(async ({ p }) => {
  const r = await p.evaluate(async () => {
    const out = {}, $ = i => document.getElementById(i), go = n => { for (let i = 0; i < Math.round(n * 60); i++) DB.step(1 / 60); };
    for (const id of DB.CARS.map(c => c.id).filter(c => c !== 'own1' && c !== 'own2')) {
      DB.setMode('menu'); DB.pick(id); DB.setMode('drive'); DB.setView(0, true); DB.draw(); const o = out[id] = { art: $('kIgn').innerHTML.length, look: DB.ign.lock, kind: DB.ign.kind, wheel: $('whl').innerHTML.length, parts: 0 };
      DB.car.stop(); const seen = o.seen = [DB.ign.stage]; DB.ign.reset(false); DB.car.rpm = 0; seen.push(DB.ign.stage); DB.hud(); o.dark = !$('w_engine').hasAttribute('hidden');
      DB.ign.start(false); o.lampT = 0; o.fuel = DB.save.fuel[id]; for (let i = 0; i < 300; i++) { DB.step(1 / 60); const s = DB.ign.stage; if (s === 'wake') { o.lampT += 1 / 60; if (!DB.car.off) o.early = true; } if (s === 'crank' && o.fuelC === undefined) { o.fuelC = DB.save.fuel[id]; DB.hud(); o.lit = !$('w_engine').hasAttribute('hidden'); } if (s !== seen[seen.length - 1]) seen.push(s); } DB.hud(); o.end = !$('w_engine').hasAttribute('hidden'); o.off = DB.car.off;
      DB.ign.stop(false); DB.ign.reset(false); DB.ign.start(false); go(.1); DB.ign.stop(false); go(3); o.abort = DB.car.off && DB.ign.stage;
    }
    return out;
  });
  const looks = new Set(); for (const [id, o] of Object.entries(r)) { console.log(id, JSON.stringify(o)); assert.deepEqual(o.seen, ['run', 'off', 'wake', 'crank', 'settle', 'run'], id); assert(o.lampT > .3 && o.lampT < .7 && !o.early && o.lit && !o.dark && !o.end && !o.off && o.fuelC === o.fuel, id + ' starts in steps'); assert(['off', 'power'].includes(o.abort), id + ' can be switched off while the lamps are on ' + o.abort); if (!['atlas', 'sprinter', 'hxcargo'].includes(id)) { assert(!looks.has(o.look), id + ' has a lock of its own'); looks.add(o.look); } assert(o.art > 400 && o.wheel > 1500); }
  assert.equal(r.nomad.look, 'plate'); assert.equal(r.mazda.look, 'collar');
}, { store: { hands: 2, km: { nomad: 5000, scorpion: 600, atlas: 600, hauler: 300 }, q: 'low', test: { q: 'low', fps: 60 }, seen: { hint: 1, low: 1 } } }).then(() => console.log('48 ok')).catch(e => { console.error(e); process.exit(1); });
