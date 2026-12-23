// reverse gear and the look-ahead camera
const T = require('./shots.js'), assert = require('assert'); const st = { km: { nomad: 5000, scorpion: 900, atlas: 900 }, q: 'high', time: 'day', test: { q: 'high', fps: 60 }, seen: { hint: 1 } };
const rev = (car, w, h) => T(async ({ p, shot }) => {
  const r = await p.evaluate(car => { DB.pick(car); DB.setMode('drive'); const c = DB.car, O = {}, go = (rel, sec, d = 26) => { const L = []; for (let i = 0; i < sec * 60; i++) { DB.world.cols.length = 0; const a = c.a + rel; c.pilot(1 / 60, Math.cos(a) * d, Math.sin(a) * d, true); c.step(1 / 60); L.push([c.v.dot(c.F), c.rev]); } return L; }, put = () => { c.x = 20; c.z = 70; c.a = 0; c.y = DB.h(20, 70) + .05; c.stop(); };
    put(); let L = go(Math.PI, 2.5); O.straight = [L.at(-1)[0], L.every(q => q[1]), Math.abs(c.a)];
    // the finger moves to the front while still rolling back: brakes, never drives forward before the stop
    L = go(0, 3); const flip = L.findIndex(q => !q[1]); O.flip = [flip / 60, L[flip][0], L.slice(0, flip).every(q => q[0] < .9), L.at(-1)[0]];
    // moving forward with the finger behind turns the car around instead of reversing
    L = go(Math.PI * .8, .5); O.uturn = L.every(q => !q[1]);
    // behind to the left and right: the tail swings to the finger's side
    O.side = [1, -1].map(s => { put(); const a0 = c.a, t = Math.PI - s * .7, tx = Math.cos(t) * 40, tz = Math.sin(t) * 40, X = c.p.x + tx, Z = c.p.z + tz, d0 = Math.hypot(tx, tz); for (let i = 0; i < (car === 'hauler' ? 270 : 150); i++) { DB.world.cols.length = 0; c.pilot(1 / 60, X - c.p.x, Z - c.p.z, true); c.step(1 / 60); } const e = Math.atan2(Z - c.p.z, X - c.p.x) - c.a - Math.PI; return [Math.abs(Math.atan2(Math.sin(e), Math.cos(e))), d0 - Math.hypot(X - c.p.x, Z - c.p.z), c.rev]; });
    return O; }, car); console.log(car, JSON.stringify(r, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v));
  assert(r.straight[0] < -3 && r.straight[1] && r.straight[2] < .5); assert(r.flip[0] > .1 && Math.abs(r.flip[1]) < 1 && r.flip[2] && r.flip[3] > 2, 'flip'); assert(r.uturn); for (const s of r.side) assert(s[0] < .45 && s[1] > 1.5 && s[2], 'side');
}, { store: st, w, h });
const cam = (w, h, tag) => T(async ({ p, shot, run }) => { await p.evaluate(() => DB.setMode('drive')); const where = () => p.evaluate(() => { const c = DB.car, v = DB.cam.position.clone().set(c.x - DB.world.ox, c.y, c.z - DB.world.oz).project(DB.cam); return [v.x, v.y, c.v.length(), c.rev].map(q => typeof q === 'number' ? +q.toFixed(2) : q); });
  for (const [n, a] of [['up', -Math.PI / 2], ['right', 0], ['down', Math.PI / 2], ['left', Math.PI]]) { await p.evaluate(a => { const c = DB.car; DB.save.hp.nomad = 100; c.x = 20; c.z = 260; c.a = a; c.y = DB.h(20, 260) + .05; c.stop(); DB.input.on = false; for (let i = 0; i < 90; i++) DB.step(1 / 60); }, a); const slow = await where(); await p.evaluate(() => { DB.car.x = 20; DB.car.z = 260; });
    await p.evaluate(a => { const c = DB.car; for (let i = 0; i < 200; i++) { DB.world.cols.length = 0; DB.save.hp.nomad = 100; c.vx = Math.cos(a) * 27; c.vz = Math.sin(a) * 27; DB.step(1 / 60); } if (DB.save.hp.nomad < 60) throw Error('test car was wrecked'); }, a); const fast = await where(); console.log(tag, n, 'slow', slow.join(' '), 'fast', fast.join(' ')); if (n === 'up') await shot('q_' + tag); assert(Math.hypot(slow[0], slow[1]) < .2, 'centred when slow'); const back = -(fast[0] * Math.cos(a)) + fast[1] * Math.sin(a); assert(back > .3 && Math.abs(fast[0]) < .8 && Math.abs(fast[1]) < .8, 'ahead at speed'); }
}, { store: st, w, h });
// bottom edge in the behind view: brakes, then reverses in one gear (fresh page: the drive above wears the car out)
const edge = () => T(async ({ p }) => {
  const z = await p.evaluate(() => { DB.setMode('drive'); DB.setView(1, false); const c = DB.car; c.x = 20; c.z = 70; c.a = 0; c.y = DB.h(20, 70) + .05; c.stop(); c.vx = 12; DB.input.on = true; DB.input.x = innerWidth / 2; DB.input.y = innerHeight * .95; const L = []; for (let i = 0; i < 300; i++) { DB.world.cols.length = 0; DB.input.on = true; DB.step(1 / 60); L.push(c.v.dot(c.F)); } return [L[0], L.at(-1), c.rev, c.gear]; }); console.log('bottom edge', z); assert(z[0] > 8 && z[1] < -4 && z[2] && z[3] === 1);
}, { store: st });
Promise.all([rev('nomad'), rev('hauler'), rev('bmw'), cam(412, 892, 'port'), cam(892, 412, 'land'), edge()]).catch(e => { console.error(e); process.exit(1); });
