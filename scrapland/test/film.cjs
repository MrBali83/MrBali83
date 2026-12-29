// Pictures from one battle, your car driven by the computer: node test/film.cjs scrap 1 1 "4 9 14:0 20:2" name   (seconds, optional :view)
const { open } = require('./page.cjs'), { execFileSync } = require('child_process'), [kind = 'scrap', level = 1, seed = 1, times = '1 4 9 14 20', name = 'film', w = 384, h = 832, q = 'high'] = process.argv.slice(2);
(async () => {
  const { b, p, errors, shot } = await open({ w: +w, h: +h, dpr: 1, touch: +w < +h, init: `{let s=${seed}*7919;Math.random=()=>{s=(s*16807)%2147483647;return s/2147483647}}` });
  await p.evaluate(([kind, level, q]) => { const g = GAME, G = g.G; if (q) { g.save.q = q; g.stage.graphics && g.stage.graphics(); } g.save.kind = kind; g.save.level = +level; g.start(); const Brain = g.all[1].brain.constructor; g.me.brain = new Brain(G, g.me, { brave: .7, thief: .7 }, 2); }, [kind, level, q]); let t = 0; const files = [];
  for (const s of times.split(' ')) { const [at, v] = s.split(':'); const r = await p.evaluate(([n, v]) => { const g = GAME; if (v !== undefined && v !== null) { if (+v === 4) { g.save.view = 0; g.save.inside = true; } else { g.save.inside = false; g.save.view = +v; } g.view.fly(true); } let ms = 0, k = 0; for (let i = 0; i < n; i++) { const a = performance.now(); g.step(1 / 60); ms += performance.now() - a; k++; } for (let i = 0; i < 40; i++) g.view.step(1 / 60); g.stage.R.info.reset(); g.draw(1 / 60); const f = g.me; return `${g.battle.t.toFixed(1)}s life ${f.life.toFixed(0)} ${f.brain.kind} ${f.x.toFixed(0)},${f.z.toFixed(0)} v ${(f.speed * 5.04).toFixed(0)} calls ${g.stage.R.info.render.calls} tris ${g.stage.R.info.render.triangles} step ${(ms / Math.max(1, k)).toFixed(2)} ms`; }, [Math.round((+at - t) * 60), v]); t = +at; console.log(at, r); await p.waitForTimeout(60); files.push(await shot(`${name}-${at}`)); }
  console.log('errors', errors.length, errors.slice(0, 4)); await b.close(); execFileSync('python3', ['-c', `import sys
from PIL import Image
f=sys.argv[2:];i=[Image.open(x) for x in f];w=sum(x.width for x in i);m=Image.new('RGB',(w,i[0].height));a=0
for x in i: m.paste(x,(a,0));a+=x.width
m.save(sys.argv[1],quality=84)`, __dirname + `/../shots/${name}.jpg`, ...files]);
})().catch(e => { console.error(e); process.exit(1); });
