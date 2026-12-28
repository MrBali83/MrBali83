const { chromium } = require('playwright'); const fs = require('fs');
const out = '/tmp/shots'; fs.mkdirSync(out, { recursive: true });
module.exports = async (fn, { w = 412, h = 892, dpr = 1, manual = true, store, q = 'high', fuel = false, places = false, groups = false } = {}) => {
  if (store && /^hxc/.test(store.car)) store.km = { nomad: 50, leon: 50, ...store.km }; // the 8x8 trucks are earned in these two cars
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: true });
  await p.context().route(/supabase\.co/, r => r.abort()); /* tests never reach the live server: no accounts, no store traffic. A test may put its own route on the page */
  const errs = []; p.on('console', m => { if (['error', 'warning'].includes(m.type())) /supabase|ERR_FAILED/.test(m.text() + m.location().url) || errs.push(m.text().slice(0, 700)); }); p.on('pageerror', e => errs.push('PAGE ' + e.stack.slice(0, 700)));
  await p.addInitScript(([m, s, q, all, gr]) => { if (!gr) { window.DB_FLAT = 1; addEventListener('load', () => { for (const g of document.querySelectorAll('.grp')) g.open = true; }); } /* every group of the settings stands open for the tests */ if (all) window.DB_ALL = 1; if (m) window.DB_MANUAL = 1; if (s !== null && !localStorage.driverbro1) localStorage.driverbro1 = JSON.stringify(s || { q, test: { q: 'high', fps: 60, gpu: 'x' }, seen: { hint: 1 } }); }, [manual, store === undefined ? 0 : store, q, !places, groups]);
  await p.goto('file://' + require('path').resolve(__dirname, '../dist/index.html') + ''); await p.waitForFunction('window.DB', null, { timeout: 60000 }).catch(() => {}); if (!fuel) await p.evaluate(() => { if (window.DB && DB.tank) DB.tank.use = 0; if (window.DB && DB.air) DB.air.use = 0; });
  if (!groups) await p.evaluate(() => { for (const g of document.querySelectorAll('.grp')) g.open = true; });
  const shot = async n => { await p.evaluate(() => DB.draw()); await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 85 }); };
  const run = (s, x, y) => p.evaluate(([s, x, y]) => { DB.input.on = x != null; DB.input.x = x; DB.input.y = y; for (let i = 0; i < s * 60; i++) DB.step(1 / 60); return { x: DB.car.x.toFixed(1), z: DB.car.z.toFixed(1), y: DB.car.y.toFixed(1), v: Math.hypot(DB.car.vx, DB.car.vz).toFixed(1), g: DB.car.ground, km: DB.save.km }; }, [s, x, y]);
  try { await fn({ p, shot, run }); } finally { console.log('ERRS', errs.length, [...new Set(errs)].join('\n')); await b.close(); }
};
