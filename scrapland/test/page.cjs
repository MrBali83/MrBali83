// Opens the built game in a browser without a graphics card and steps it by hand. The live server is never reached.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
exports.open = async ({ w = 412, h = 892, dpr = 1, touch = true, init = '', url = 'file://' + path.join(__dirname, '../dist/index.html') } = {}) => {
  const b = await chromium.launch({ args: ['--host-resolver-rules=MAP *.supabase.co ~NOTFOUND', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] });
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: touch, isMobile: touch }), p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push('page: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n'))); p.on('console', m => { if (m.type() === 'error' || /THREE\.WebGLProgram|shader/i.test(m.text())) errors.push(m.text().slice(0, 1500)); });
  await p.addInitScript('window.MANUAL=true;' + init); await p.goto(url); await p.waitForFunction('window.GAME', null, { timeout: 60000 }).catch(e => { console.log(errors.join('\n')); throw e; });
  const dir = path.join(__dirname, '../shots'); fs.mkdirSync(dir, { recursive: true }); return { b, c, p, errors, shot: async (n, o) => { await p.screenshot({ path: path.join(dir, n + '.jpg'), type: 'jpeg', quality: 82, ...o }); return path.join(dir, n + '.jpg'); } };
};
