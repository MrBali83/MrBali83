// 5.18: extras rest one at a time, without a pause for new shaders; the richest picture adds plants; birds keep apart
const assert = require('assert'), T = require('./shots.js'), all = { fog: true, soft: true, caus: true, fine: true, mirror: true, sky: true, film: true, aa: true };
T(async ({ p }) => {
  const r = await p.evaluate(() => {
    const o = {}, on = () => ['aa', 'soft', 'mirror', 'fog'].filter(k => DB.gx(k)).length, R = DB.R; DB.setMode('drive'); DB.step(1 / 60); DB.draw(); DB.warmUp(); DB.plainToo(); DB.draw(); DB.draw();
    const seen = new Set(R.info.programs.map(q => q.cacheKey)); o.late = []; o.steps = []; let k = 0;
    for (; k < 12; k++) { DB.save.rung = k; DB.gfx(); DB.step(1 / 60); DB.draw(); DB.draw(); for (const q of R.info.programs) if (!seen.has(q.cacheKey)) { seen.add(q.cacheKey); o.late.push(k + ' ' + q.name + q.cacheKey.slice(0, 60)); } o.steps.push([on(), DB.post.on]); }
    DB.save.rung = 2; DB.gfx(); o.rep = DB.report(); DB.save.rung = 0; DB.gfx(); DB.draw();
    const W = DB.world; o.rich = W.types.herb.n; W.rich = false; W.refill(...W.cc); o.plain = W.types.herb.n; o.shrub = W.types.shrub.n; o.near = [];
    const g = DB.gulls; for (const b of g.b) b.g.visible = true; for (let i = 0; i < 1200; i++) { DB.step(1 / 60); for (let a = 0; a < 7; a++) for (let b = a + 1; b < 7; b++) if (g.b[a].fl === g.b[b].fl && g.b[a].g.visible && g.b[b].g.visible) o.near.push(g.b[a].g.position.distanceTo(g.b[b].g.position)); } o.near = o.near.length ? Math.min(...o.near) : 99; return o;
  });
  console.log(JSON.stringify(r).slice(0, 900)); assert.deepEqual(r.late, [], 'nothing is built while driving');
  for (let i = 1; i < r.steps.length; i++) assert(r.steps[i - 1][0] - r.steps[i][0] <= 1 || r.steps[i][1] === 0, 'one at a time ' + i); assert.equal(r.steps[0][0], 4); assert.equal(r.steps[11][1], 0);
  assert(/soft resting/.test(r.rep)); assert(r.rich > 50 && r.plain === 0 && r.shrub > 10); assert(r.near > 3.4, 'wings do not touch: ' + r.near);
}, { w: 416, h: 192, store: { car: 'atlas', km: { nomad: 5000, scorpion: 600, atlas: 600 }, gfx: all, weather: 'cloudy', q: 'ultra', test: { q: 'ultra', fps: 60 }, seen: { hint: 1 } } }).then(() => console.log('56 ok')).catch(e => { console.error(e); process.exit(1); });
