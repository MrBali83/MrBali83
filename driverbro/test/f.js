const T = require('./shots.js');
const st = { q: 'high', km: { nomad: 1300 }, test: { q: 'high', fps: 60, gpu: 'x' }, seen: {} };
(async () => { await Promise.all([
  T(async ({ p, shot, run }) => { await run(1); await shot('g0'); await p.click('#go'); await run(2); await run(3, 700, 260); await shot('g1'); }, { store: st, w: 892, h: 412 }),
  // real loop, first launch, real quality test, real touch
  T(async ({ p }) => { await p.waitForSelector('#test.on', { timeout: 30000 }); await p.waitForTimeout(500); await p.screenshot({ path: '/tmp/shots/h0.jpg', type: 'jpeg' }); await p.waitForSelector('#tDone:not([hidden])', { timeout: 90000 }); await p.waitForTimeout(400); await p.screenshot({ path: '/tmp/shots/h1.jpg', type: 'jpeg' }); console.log(await p.evaluate(() => [localStorage.driverbro1, DB.level]));
    await p.click('#tOk'); await p.waitForTimeout(900); console.log('mode', await p.evaluate(() => document.body.dataset.mode), 'nomad km', await p.evaluate(() => DB.save.km.nomad)); await p.click('#go'); await p.waitForTimeout(1500); await p.screenshot({ path: '/tmp/shots/h2.jpg', type: 'jpeg' });
    const c = await p.context().newCDPSession(p); await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 250, y: 330 }] }); await p.waitForTimeout(2500); await p.screenshot({ path: '/tmp/shots/h3.jpg', type: 'jpeg' }); console.log('touch', await p.evaluate(() => [DB.input.on, DB.save.km.nomad, document.getElementById('spd').textContent, document.getElementById('hint').className]));
    await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(300); console.log('released', await p.evaluate(() => DB.input.on));
  }, { store: null, manual: false, w: 300, h: 640 }) ]); })();
