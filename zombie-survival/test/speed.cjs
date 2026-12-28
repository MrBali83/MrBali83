// what keeps the game light: plain shapes far away, nothing drawn that is out of the picture, the way map in small steps, two maps in memory at most
const T = require('./page.cjs'); let bad = 0; const ok = (n, v, x = '') => { console.log(v ? 'ok  ' : 'FAIL', n, x); if (!v) bad++; };
T(async ({ p, errors }) => {
  const E = (f, a) => p.evaluate(f, a);
  await E(() => { const G = GAME; G.save.view = 1; G.save.time = 'day'; G.save.weather = 'clear'; G.title(); G.choose('astra'); G.start(); for (let i = 0; i < 60; i++) G.step(1 / 60); });
  const put = (d, side) => E(([d, side]) => { const G = GAME; G.dead.length = 0; G.folk.length = 0; const a = G.car.a + side; G.spawn('walker', G.car.x + Math.cos(a) * d, G.car.z + Math.sin(a) * d, 'speed'); G.dead[0].broad = false; G.step(1 / 60); G.draw(); return [G.thin.o.count, G.thin.far.o.count, G.thin.o.geometry.attributes.position.count / 3, G.thin.far.o.geometry.attributes.position.count / 3]; }, [d, side]);
  const a = await put(5, 0), b = await put(48, 0), c = await put(30, Math.PI);
  ok('close by the whole shape', a[0] === 1 && a[1] === 0, a.join()); ok('far away the plain one', b[0] === 0 && b[1] === 1, b.join()); ok('  with less than a third of the triangles', b[3] < b[2] / 3); ok('behind the camera nothing', c[0] + c[1] === 0, c.join());
  ok('it lives on where nobody sees it', await E(() => { const G = GAME, z = G.dead[0], d = Math.hypot(z.x - G.car.x, z.z - G.car.z); z.mem = 9; for (let i = 0; i < 90; i++) G.step(1 / 60); return Math.hypot(z.x - G.car.x, z.z - G.car.z) < d - .5; }));
  const way = await E(() => { const G = GAME; for (let i = 0; i < 60; i++) { G.ways.follow(G.me.x, G.me.z); } const s = () => { const l = []; for (let x = -100; x < 100; x += 7) for (let z = -100; z < 100; z += 7) l.push(G.ways.steps(x, z)); return l.join(); }, a = s(); G.ways.leadTo(G.me.x, G.me.z); return [a === s(), a.split(',').filter(n => n < 60000).length]; });
  ok('the way map in small steps is the same as the one made at once', way[0] && way[1] > 200, way.join());
  const mem = await E(() => { const G = GAME, l = [], key = () => G.stage.cols.map(c => `${c.x.toFixed(3)},${c.z.toFixed(3)},${c.r.toFixed(3)}`).join(); G.save.maps = 6; G.save.best = 44; let first = ''; for (const m of [0, 1, 2, 3, 4, 5, 6, 0]) { G.save.map = m; G.save.run = null; G.title(); G.start(); G.step(1 / 60); G.draw(); if (!m) { if (first) l.push(first === key()); else first = key(); } l.push(G.R.info.memory.geometries); } return l; });
  ok('at most two maps stay in memory', mem[6] < mem[1] + 45, mem.join()); ok('and a map that is built again is the same', mem[7] === true);
  ok('no errors', !errors.length, errors[0] || ''); if (bad) process.exitCode = 1;
}, { w: 832, h: 384, dpr: 2 }).catch(e => { console.error(e); process.exit(1); });
