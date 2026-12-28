// the industrial area: level ground, free gates and lanes, solid buildings, no clash with the gas station or the towns, and the navigation leads into it
const assert = require('node:assert/strict'), T = require('./shots.js');
T(async ({ p, shot }) => {
  const a = await p.evaluate(() => { const o = { bad: [], n: 0, flat: 0 }; for (let k = -12; k < 13; k += 2) { const P = DB.worksPlan(k), X = P.X, hit = (x, z, r) => P.B.find(b => { const u = x - b.x, v = z - b.z; return Math.abs(u * b.ca + v * b.sa) < b.hx + r && Math.abs(-u * b.sa + v * b.ca) < b.hz + r; }); o.n += P.B.length;
    for (const g of [-14, 58]) for (let v = 5; v < 52; v++) if (hit(X + g, 340 + v, 2.6)) o.bad.push(['gate', k, g, v]); for (let u = -66; u < 67; u++) if (hit(X + u, 392, 2.6)) o.bad.push(['lane', k, u]);
    for (let u = -72; u < 73; u += 6) for (let v = 6; v < 96; v += 6) o.flat = Math.max(o.flat, Math.abs(DB.h(X + u, 340 + v) - 1.62)); for (const t of [k, k + 1]) if (Math.abs(DB.townX(t) - X) < 215) o.bad.push(['town', k, Math.round(DB.townX(t) - X)]); } return o; });
  console.log(JSON.stringify(a)); assert(!a.bad.length && a.flat < .02);
  const r = await p.evaluate(() => { DB.setMode('drive'); DB.save.view = 1; const L = DB.life, X = DB.worksX(0), run = n => { for (let i = 0; i < n; i++) DB.step(1 / 60); }, o = {}; L.max = 0; L.wait = 1e9; L.clear(); DB.jobs.wait = 1e9; DB.putCar(X - 90, 340 + 2, 0); run(20); document.getElementById('nav').click(); document.querySelector('.nvl [data-go=works]').click(); run(30); o.to = DB.jobs.goal.name; o.m = DB.jobs.m; const q = DB.jobs.goal; DB.putCar(q.x, q.z - 6, Math.PI / 2); run(30); o.end = DB.jobs.st; const c = DB.car; c.x = X - 30; c.z = 340 + 52; c.a = Math.PI / 2; c.vx = 0; c.vz = 15; run(90); o.wall = c.z - 340; o.calls = DB.R.info.render.calls; return o; });
  console.log(JSON.stringify(r)); assert(r.to === 'the industrial area' && r.m > 60 && r.m < 260 && r.end === '' && r.wall < 62, 'the wall holds'); await shot('88');
  console.log('88 ok');
}, { w: 832, h: 384, store: { car: 'bmw', hands: 2, tut: true, q: 'high', test: { q: 'high', fps: 60 } } }).catch(e => { console.error(e); process.exit(1); });
