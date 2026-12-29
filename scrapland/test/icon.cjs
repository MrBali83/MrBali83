// The app's picture, taken in the game itself: node test/icon.cjs [car] [write] -> shots/icon.jpg with a few tries, or android/res/drawable-nodpi/icon_bg.png
const { open } = require('./page.cjs'), { execFileSync } = require('child_process'), [car = 'atlas', write = ''] = process.argv.slice(2);
const TRIES = [ // [camera: ahead, aside, up, aim ahead, aim aside, aim up, angle], where the other car blows up (ahead of ours is +), seconds after the blast
  [[6.6, 2.3, 1.7, 0, -.1, 1.45, 44], [-7, -1.6], .2], [[6.6, -2.3, 1.7, 0, .1, 1.45, 44], [-7, 1.6], .28], [[7.6, 1.8, 2.0, -.4, 0, 1.45, 41], [-7.5, -.6], .3], [[7.2, -1.9, 2.0, -.4, .2, 1.5, 42], [-7.5, .8], .34]];
(async () => {
  const { b, p, errors, shot } = await open({ w: 432, h: 432, dpr: 2, touch: false, init: `localStorage.setItem('x','1');` }); const files = [];
  await p.evaluate(() => { const g = GAME; g.save.q = 'ultra'; g.stage.graphics(); for (const e of ['hud', 'title', 'red']) document.getElementById(e).style.display = 'none'; });
  for (const [i, [c, o, t]] of (write ? [TRIES[+write]] : TRIES).entries()) {
    await p.evaluate(([car, c, o, t]) => {
      const g = GAME, { me, G, cam } = g; g.garage.all = 1; g.ride(car); g.start(); for (let i = 0; i < 230; i++) g.step(1 / 60); const x = -30, z = -30, a = -Math.PI * .75, F = [Math.cos(a), Math.sin(a)], R = [-F[1], F[0]]; for (const f of G.fighters) if (f !== me) { f.place(70, 70 - f.i * 6, 0); f.wheel = () => {}; } me.place(x, z, a); for (let i = 0; i < 40; i++) { me.car.v.set(0, me.car.v.y, 0); g.step(1 / 60); }
      for (const q of g.traffic.l) if (q.on && Math.hypot(q.car.x - x, q.car.z - z) < 40) q.car.p.set(60, 2, 60); const r = g.traffic.l.find(r => r.on && r.alive), at = [x + F[0] * o[0] + R[0] * o[1], z + F[1] * o[0] + R[1] * o[1]]; r.car.stop && r.car.stop(); r.car.p.set(at[0], r.car.p.y * 0 + 1.2, at[1]); r.hurt(1e5, null, 'rocket'); for (const [u, v, h] of [[-10, 3.4, 2.4], [-9, -4, 1.8], [-12, 0, 3.6], [-11, 1.6, 5]]) for (let k = 0; k < 2; k++) G.blast(x + F[0] * u + R[0] * v, 1 + h, z + F[1] * u + R[1] * v, { power: 0, R: 5, by: me, big: 1 }); const real = g.view.step; g.view.step = () => {};
      const n = Math.round(t * 60); for (let i = 0; i < n; i++) { me.car.v.set(0, me.car.v.y, 0); g.step(1 / 60); } g.view.fly && g.view.fly(false); const y = me.car.p.y - .5; cam.position.set(x + F[0] * c[0] + R[0] * c[1], y + c[2], z + F[1] * c[0] + R[1] * c[1]); cam.near = .1; cam.fov = c[6]; cam.updateProjectionMatrix(); cam.lookAt(x + F[0] * c[3] + R[0] * c[4], y + c[5], z + F[1] * c[3] + R[1] * c[4]); cam.updateMatrixWorld(); g.draw(); g.view.step = real;
    }, [car, c, o, t]); files.push(await shot('icon-' + i, { type: 'png', quality: undefined, path: `${__dirname}/../shots/icon-${i}.png` }).then(() => `${__dirname}/../shots/icon-${i}.png`));
  }
  console.log(errors.slice(0, 3)); await b.close(); execFileSync('python3', ['-c', `import sys
from PIL import Image
f=sys.argv[2:];i=[Image.open(x).convert('RGB').resize((432,432),Image.LANCZOS) for x in f]
if len(i)==1: i[0].save(sys.argv[1])
else:
  m=Image.new('RGB',(432*len(i),432))
  for k,x in enumerate(i): m.paste(x,(k*432,0))
  m.save(sys.argv[1],quality=88)`, write ? `${__dirname}/../android/res/drawable-nodpi/icon_bg.png` : `${__dirname}/../shots/icon.jpg`, ...files]);
})().catch(e => { console.error(e); process.exit(1); });
