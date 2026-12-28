// The nitro light stands free: it touches neither the fuel gauge nor the one for the heat, on any screen, on either side
const T = require('./page.cjs'); let bad = 0;
(async () => {
  for (const [w, h] of [[832, 384], [780, 360], [715, 338], [915, 412], [1138, 711], [1280, 800], [384, 832], [360, 780], [711, 1138]]) await T(async ({ p, errors }) => {
    const l = await p.evaluate(() => { const G = GAME, out = []; G.garage.look.atlas = { ...(G.garage.look.atlas || {}), x: true }; G.save.ride = 'atlas'; G.choose('atlas'); for (const hands of [1, 2]) for (const side of [false, true]) for (const tank of [0, 1]) { G.save.gear = { atlas: { armour: 0, guns: 0, tank, ram: 0, shock: 0, gatling: 0, turrets: 0, hull: 0, front: 0 } }; G.save.side = side; G.save.hands = hands; G.outfit(); G.setHands(hands); if (!G.run.on) document.getElementById('cont').click(); G.step(1 / 60); G.draw();
      const n = document.getElementById('nl'), R = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, a = R(n), gap = (a, b) => Math.max(b[0] - a[2], a[0] - b[2], b[1] - a[3], a[1] - b[3]), seen = [...document.querySelectorAll('.gg u,.gg svg')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height; }).map(e => Math.round(gap(a, R(e)) * 10) / 10); out.push({ hands, side, tank, hidden: n.hidden, w: a[2] - a[0], least: Math.min(...seen) }); } return out; });
    const no = l.filter(o => o.hidden || !(o.w > 5) || o.least < 1); if (no.length || errors.length) bad++; console.log(no.length || errors.length ? 'FAIL' : 'ok  ', `${w}x${h}: the light touches no gauge`, no.length ? JSON.stringify(no) : Math.min(...l.map(o => o.least)) + ' px free', errors.slice(0, 1).join());
    if (process.env.PIC && [832, 384, 1138].includes(w)) await p.screenshot({ path: `/home/user/MrBali83/zombie-survival/shots/nl_${w}.jpg`, type: 'jpeg' });
  }, { w, h, dpr: 2 });
  if (bad) process.exitCode = 1;
})();
