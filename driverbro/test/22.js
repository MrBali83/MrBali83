// Driving through the sea: drops and spray only from wheels in the water, no sand dust there, a wake that fades, a hull wave only near the water
const T = require('./shots.js'), assert = require('assert');
T(async ({ p }) => {
  const go = (id, dep, sp, n) => p.evaluate(([id, dep, sp, n]) => { DB.pick(id); DB.setMode('drive'); const c = DB.car, at = (x, z) => DB.inland(x, z); c.stop(); c.x = 600; c.a = 0; const seen = { drops: 0, mist: 0, dust: 0, high: 0 };
    let z = DB.shore(600); for (let i = 0; i < n; i++) { for (let k = 0; k < 12; k++) z += (at(c.x, z) + dep) * -.3; c.z = z; c.a = 0; c.vx = sp; c.vz = 0; DB.step(1 / 60); if (i === (n / 2 | 0)) for (const q of DB.dust.p) q.t = q.life; /* the car dropped in from above */ if (i > n / 2) for (const q of DB.dust.p) if (q.t < q.life) { q.wet === 1 ? seen.drops++ : q.wet === 1.25 ? seen.mist++ : q.wet === 0 && seen.dust++; seen.high = Math.max(seen.high, q.y); } }
    for (const k of ['drops', 'mist', 'dust']) seen[k] = Math.round(seen[k] / (n / 2)); return { ...seen, wake: DB.U.uWakeN.value, hull: DB.U.uHullP.value.w, push: +DB.U.uHullP.value.z.toFixed(2), inl: +at(c.x, c.z).toFixed(1) }; }, [id, dep, sp, n]);
  for (const id of ['mazda', 'hauler']) {
    const slow = await go(id, 3, 4, 120), fast = await go(id, 3, 18, 150), land = await go(id, -14, 12, 300); console.log(id, slow, fast, land);
    assert(slow.drops > 2 && fast.drops > slow.drops * 1.5 && fast.mist > 10 && fast.drops + fast.mist < 700); assert(fast.dust === 0 && slow.dust === 0, 'no sand dust in the water');
    assert(fast.wake >= 6 && fast.hull === 1 && fast.push === 1 && fast.high < 6); assert(land.wake === 0 && land.hull === 0 && land.dust > 5 && land.drops === 0);
  }
}, { store: { km: { nomad: 5000, scorpion: 600, atlas: 600 }, q: 'high', weather: 'clear', time: 'day', test: { q: 'high', fps: 60 }, seen: { hint: 1 } } }).then(() => console.log('water ok')).catch(e => { console.error(e); process.exit(1); });
