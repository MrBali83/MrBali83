// opens the built game in a phone-sized page with its own clock stopped; the test steps it by hand
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
module.exports = async (fn, { w = 412, h = 892, dpr = 1, ride = false } = {}) => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: true, isMobile: true }), p = await c.newPage(), errors = [];
  p.on('pageerror', e => errors.push(String(e))); p.on('console', m => { if (m.type() === 'error' || /THREE|shader/i.test(m.text())) errors.push(m.text().slice(0, 1500)); });
  await p.addInitScript(() => { window.MANUAL = true; }); await p.goto('file://' + path.resolve(__dirname, '../dist/index.html')); await p.waitForFunction('window.GAME', null, { timeout: 60000 }).catch(() => {}); await p.evaluate(() => { if (GAME.air) GAME.air.use = 0; }); /* full air brakes, except in trucks.cjs */ if (!ride) await p.evaluate(() => { const r = GAME.hangar.ride, go = r.start.bind(r); r.start = (...a) => { go(...a); r.skip(); }; }); /* only the hangar's own test waits for the way in */ fs.mkdirSync(path.resolve(__dirname, '../shots'), { recursive: true });
  const shot = async n => { await p.evaluate(() => { GAME.draw(); GAME.draw(); }); await p.screenshot({ path: path.resolve(__dirname, '../shots', n + '.jpg'), type: 'jpeg', quality: 88 }); };
  try { await fn({ p, shot, errors, run: s => p.evaluate(n => { for (let i = 0; i < n; i++) GAME.step(1 / 60); }, Math.round(s * 60)) }); } finally { if (errors.length) console.log('PAGE ERRORS', [...new Set(errors)].slice(0, 5).join('\n')); await b.close(); }
};
