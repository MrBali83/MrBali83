// Pictures of the parts that depend on the screen: the end table, both ways of steering, a wide screen. node test/looks.cjs
const { open } = require('./page.cjs'), { execFileSync } = require('child_process');
(async () => {
  const one = async (n, w, h, f, wait = 300) => { const { b, p, errors, shot } = await open({ w, h, dpr: 1, touch: true }); const r = await p.evaluate(f); await p.waitForTimeout(wait); const s = await shot('look-' + n); console.log(n, JSON.stringify(r || ''), 'errors', errors.length, errors.slice(0, 2)); await b.close(); return s; };
  const end = () => { const g = GAME; g.start(); for (let i = 0; i < 300; i++) g.step(1 / 60); g.battle.pay = { car: 6, rival: 2, flag: 0, win: 1 }; g.me.score = 26; g.me.kills = 2; g.me.smashed = 20; g.G.fighters[1].score = 12; g.battle.finish(); for (let i = 0; i < 200; i++) g.step(1 / 60); g.draw(); return { mode: g.mode, hidden: document.getElementById('over').hidden }; };
  const hands = () => { const g = GAME; g.forSheet.hands(2); g.start(); for (let i = 0; i < 330; i++) g.step(1 / 60); g.draw(); return { mode: g.mode, view: g.save.view }; };
  const pause = () => { const g = GAME; g.start(); for (let i = 0; i < 330; i++) g.step(1 / 60); g.draw(); document.getElementById('home').click(); return { mode: g.mode }; };
  const drive = () => { const g = GAME; g.start(); for (let i = 0; i < 330; i++) g.step(1 / 60); g.draw(); return { mode: g.mode }; };
  const title = () => { const g = GAME; for (let i = 0; i < 4; i++) g.step(1 / 60); g.draw(); };
  const a = await Promise.all([one('end', 384, 832, end), one('hands', 384, 832, hands), one('pause', 384, 832, pause)]), c = await Promise.all([one('wide', 832, 384, drive), one('widehands', 832, 384, hands), one('wideend', 832, 384, end), one('widetitle', 832, 384, title)]);
  const join = (o, f, cols) => execFileSync('python3', ['-c', `import sys
from PIL import Image
c=int(sys.argv[2]);i=[Image.open(x) for x in sys.argv[3:]];w=i[0].width;h=i[0].height;m=Image.new('RGB',(w*c,h*((len(i)+c-1)//c)))
for k,x in enumerate(i): m.paste(x,((k%c)*w,(k//c)*h))
m.save(sys.argv[1],quality=86)`, `${__dirname}/../shots/${o}.jpg`, String(cols), ...f]); join('looks0', a, 3); join('looks1', c, 2);
})().catch(e => { console.error(e); process.exit(1); });
