// the living world: a = people and animals are never touched, b = traffic, crashes and solid buildings
const T = require('./shots.js'), assert = require('assert'), part = process.argv[2] || 'a';
const store = { km: { nomad: 5000, scorpion: 600, atlas: 600 }, q: 'low', test: { q: 'low', fps: 60 }, seen: { hint: 1 }, car: 'bmw' };
T(async ({ p }) => {
  await p.evaluate(() => { DB.setMode('drive'); DB.save.weather = 'clear'; window.put = (x, side, da = 0) => { const c = DB.car, q = DB.onRoad(x, side); c.stop(); c.x = q.x; c.z = q.z; c.a = q.a + da; c.y = DB.h(q.x, q.z) + .1; for (let i = 0; i < 20; i++) DB.step(1 / 60); }; });
  if (part === 'a') {
    const r = await p.evaluate(() => {
      const L = DB.life, c = DB.car, out = { inside: 0, bad: 0, seen: {}, ran: 0, max: 0, steps: 0 }, R = { man: .45, robe: .45, camel: 1.5, goat: .7 };
      const look = () => { const fl = Math.hypot(c.F.x, c.F.z) || 1, fx = c.F.x / fl, fz = c.F.z / fl, mx = (c.x1 + c.x0) / 2, hx = (c.x1 - c.x0) / 2; out.steps++; out.max = Math.max(out.max, L.herd.length);
        for (const h of L.herd) { out.seen[h.k] = 1; if (!Number.isFinite(h.x + h.z + h.v + h.a)) out.bad++; if (h.fear > 0) out.ran++; const dx = h.x - c.p.x, dz = h.z - c.p.z; if (Math.abs(dx * fx + dz * fz - mx) < hx + R[h.k] * .6 && Math.abs(-dx * fz + dz * fx) < c.geo.hw + R[h.k] * .6) out.inside++; } };
      const go = v => { const fl = Math.hypot(c.F.x, c.F.z) || 1; c.vx = c.F.x / fl * v; c.vz = c.F.z / fl * v; };
      // chase the nearest living thing at speed, in town, on the beach and in the desert
      for (const [x, side] of [[DB.townX(0) - 40, 7], [DB.townX(0) + 20, -7], [DB.townX(1), 7]]) { put(x, side); for (let i = 0; i < 700; i++) { if (i % 90 === 0) { const h = L.herd.filter(h => Math.hypot(h.x - c.x, h.z - c.z) > 6).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0]; if (h) { c.a = Math.atan2(h.z - c.z, h.x - c.x); go(8 + (i / 90 % 4) * 8); } DB.save.hp.bmw = 100; } DB.step(1 / 60); look(); } }
      // find camels and goats
      let found = 0; for (let s = 0; s < 60 && found < 6; s++) { c.stop(); c.x = 100 + s * 75; c.z = DB.onRoad(c.x, 0).z + 45 + (s % 3) * 60; c.y = DB.h(c.x, c.z) + .1; L.wait = 0; for (let i = 0; i < 12; i++) DB.step(1 / 60); const h = L.herd.find(h => (h.k === 'camel' || h.k === 'goat') && Math.hypot(h.x - c.x, h.z - c.z) > 8 && Math.hypot(h.x - c.x, h.z - c.z) < 90); if (!h) continue; found++; for (let i = 0; i < 260; i++) { if (i % 60 === 0) { c.a = Math.atan2(h.z - c.z, h.x - c.x); go(22); DB.save.hp.bmw = 100; } DB.step(1 / 60); look(); } }
      out.found = found; return out; });
    console.log(JSON.stringify(r)); assert.equal(r.bad, 0, 'NaN'); assert.equal(r.inside, 0, 'somebody was touched'); assert(r.ran > 50, 'they run'); for (const k of ['man', 'robe', 'camel', 'goat']) assert(r.seen[k], 'no ' + k); assert(r.max < 75);
  } else {
    const r = await p.evaluate(() => {
      const L = DB.life, c = DB.car, o = {}; const quiet = () => { L.clear(); L.wait = 1e9; };
      // traffic comes by itself and keeps to its lane
      put(700, 9); L.wait = 0; let lane = 0, n = 0, over = 0; for (let i = 0; i < 1500; i++) { DB.step(1 / 60); n = Math.max(n, L.cars.length); for (const a of L.cars) if (!a.hit) lane = Math.max(lane, Math.abs(DB.roadD(a.x, a.z) - 2 * a.dir)); for (const a of L.cars) for (const b of L.cars) if (a !== b && Math.hypot(a.x - b.x, a.z - b.z) < 2.2) over++; } Object.assign(o, { n, lane, over });
      // it brakes for a car standing in its lane
      quiet(); put(700, 2); const a = L.addCar(660, 1), way = L.addCar(716, -1); way.hit = .01; way.v = way.vx = way.vz = 0; /* the other lane is blocked too, or it would drive round the player */ L.wait = 1e9; const x0 = c.x; DB.save.hp.bmw = 100; for (let i = 0; i < 480; i++) DB.step(1 / 60); o.stop = { gap: Math.hypot(a.x - c.x, a.z - c.z), v: a.v, hit: a.hit, hp: DB.save.hp.bmw };
      // it brakes for somebody in the road
      quiet(); put(760, 14); const q = DB.onRoad(700, 2), b = L.addCar(660, 1); L.herd.push({ k: 'man', x: q.x, z: q.z, hx: q.x, hz: q.z, tx: q.x, tz: q.z, a: 0, v: 0, ph: 0, amp: 0, wait: 1e9, fear: 0, cell: 'x', tint: [1, 1, 1], s: 1, roam: 1 }); for (let i = 0; i < 500; i++) DB.step(1 / 60); o.ped = { v: b.v, gap: Math.hypot(b.x - q.x, b.z - q.z) };
      // hard crashes: light and heavy car into a parked one
      o.crash = {}; for (const id of ['nomad', 'bmw', 'hauler']) { quiet(); DB.save.hp[id] = 100; DB.pick(id); DB.setMode('drive'); const c = DB.car; put(700, 2); const p0 = DB.onRoad(710, 2), t = L.addCar(710, 1); t.v = t.vx = t.vz = 0; t.hit = .01; const fl = Math.hypot(c.F.x, c.F.z); c.vx = c.F.x / fl * 17; c.vz = c.F.z / fl * 17; let bad = 0; for (let i = 0; i < 170; i++) { DB.step(1 / 60); if (!Number.isFinite(t.x + t.z + t.a + c.x)) bad++; } o.crash[id] = { moved: +Math.hypot(t.x - p0.x, t.z - p0.z).toFixed(1), bend: +t.bend.toFixed(2), hp: +DB.save.hp[id].toFixed(3), bad, wreck: t.hit > 0 }; }
      // buildings are solid at speed
      quiet(); DB.pick('bmw'); DB.setMode('drive'); const boxes = () => DB.world.cols.filter(k => k.hx && !k.car && !k.brk && k.hx > 2); o.walls = []; put(DB.townX(0), 2); for (let k = 0; k < 6; k++) { const c = DB.car, w = boxes()[k * 2]; if (!w) break; DB.save.hp.bmw = 100; const q = DB.onRoad(w.x, 0), A = Math.atan2(w.z - q.z, w.x - q.x); c.stop(); c.x = q.x; c.z = q.z; c.y = DB.h(q.x, q.z) + .1; c.a = A; c.vx = Math.cos(A) * 20; c.vz = Math.sin(A) * 20; let min = 9; for (let i = 0; i < 150; i++) { DB.step(1 / 60); const dx = c.p.x - w.x, dz = c.p.z - w.z, u = Math.abs(dx * w.ca + dz * w.sa) - w.hx, v = Math.abs(-dx * w.sa + dz * w.ca) - w.hz; min = Math.min(min, Math.max(u, v)); } o.walls.push(+min.toFixed(2)); }
      return o; });
    console.log(JSON.stringify(r)); assert(r.n >= 2, 'traffic'); assert(r.lane < .5, 'lane'); assert.equal(r.over, 0, 'cars overlap'); assert(r.stop.gap > 5.5 && r.stop.v < .5 && !r.stop.hit && r.stop.hp > 99, 'brakes for the player'); assert(r.ped.v < .5 && r.ped.gap > 2.4, 'brakes for people');
    for (const k in r.crash) { const c = r.crash[k]; assert(!c.bad && c.moved > 1 && c.bend > .1 && c.hp < 100, 'crash ' + k); } assert(r.crash.hauler.moved > r.crash.nomad.moved && r.crash.hauler.moved < 60, 'weight matters'); assert(r.walls.length > 3 && r.walls.every(v => v > .4), 'drove into a building');
  }
}, { store }).catch(e => { console.error(e); process.exit(1); });
