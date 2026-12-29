// Pictures of every sheet: node test/pages.cjs [width] [height]
const { open } = require('./page.cjs'), { execFileSync } = require('child_process'), [w = 384, h = 832] = process.argv.slice(2);
(async () => {
  const { b, p, errors, shot } = await open({ w: +w, h: +h, dpr: 1, touch: true }); const files = []; const go = async (n, f, a) => { const r = await p.evaluate(f, a); await p.waitForTimeout(250); files.push(await shot('page-' + n)); if (r !== undefined) console.log(n, JSON.stringify(r).slice(0, 600)); };
  await go('title', () => { const g = GAME; for (let i = 0; i < 4; i++) g.step(1 / 60); g.draw(); }); await go('settings', () => { document.getElementById('gear1').click(); });
  for (const id of ['gDrive', 'adv', 'gView', 'gSound', 'gSave', 'gHelp', 'gAbout']) await go(id, id => { document.querySelector(`#${id} summary`).click(); const s = document.getElementById('settings'); return { scroll: Math.round(s.scrollTop), wide: s.scrollWidth, inner: innerWidth }; }, id);
  await go('ver', () => { document.querySelector('#gAbout summary').click(); document.getElementById('verB').click(); document.getElementById('settings').scrollTop = 99999; }); await go('cars', () => { document.getElementById('close').click(); document.getElementById('nameB').click(); return GAME.garage; }); await go('flags', () => { document.getElementById('carsX').click(); document.getElementById('flagB').click(); }); await p.waitForTimeout(700); await go('flags2', () => {}); await go('tally', () => { document.getElementById('flagsX').click(); document.getElementById('tally1').click(); }); await go('help', () => { document.getElementById('tallyX').click(); document.getElementById('how').click(); });
  await go('account', () => { document.getElementById('helpX').click(); GAME.cloud.sheet.open(); }); await go('over', () => { GAME.cloud.sheet.back(); const g = GAME; g.start(); g.G.calm = false; for (let i = 0; i < 240; i++) g.step(1 / 60); g.battle.pay = { car: 6, rival: 2, flag: 0, win: 1 }; g.me.score = 26; g.me.kills = 2; g.me.smashed = 20; g.battle.finish(); g.finish(); g.draw(); return { back: [window.__back(), g.mode] }; }); await go('report', () => { return GAME.report(); });
  console.log('errors', errors.length, errors.slice(0, 4)); await b.close(); for (let i = 0; i < files.length; i += 6) execFileSync('python3', ['-c', `import sys
from PIL import Image
f=sys.argv[2:];i=[Image.open(x) for x in f];w=sum(x.width for x in i);m=Image.new('RGB',(w,i[0].height));a=0
for x in i: m.paste(x,(a,0));a+=x.width
m.save(sys.argv[1],quality=84)`, `${__dirname}/../shots/pages${i / 6}.jpg`, ...files.slice(i, i + 6)]);
})().catch(e => { console.error(e); process.exit(1); });
