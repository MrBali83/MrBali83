// The garage screen: one button, everything from there. node test/screen.cjs
const T = require('./page.cjs'); let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n, v ? '' : x ?? ''); };
T(async ({ p, run, shot, errors }) => {
  const E = (f, a) => p.evaluate(f, a), nap = n => p.waitForTimeout(n);
  const clash = () => E(() => { const v = [...document.querySelectorAll('#title button, #title h1, #ride, #ridet, #stats, #best')].filter(e => e.getClientRects().length && e.textContent.trim() + e.innerHTML).map(e => [e.id || e.tagName, e.getBoundingClientRect()]).filter(([, r]) => r.width && r.height), o = [];
    v.forEach(([a, r], i) => { if (r.left < 0 || r.top < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) o.push(a + ' off screen'); v.slice(i + 1).forEach(([b, s]) => { if (r.left < s.right - 1 && s.left < r.right - 1 && r.top < s.bottom - 1 && s.top < r.bottom - 1) o.push(a + '/' + b); }); }); return o.join(' '); });
  const drag = (x, y, X, Y) => E(async ([x, y, X, Y]) => { const t = document.elementFromPoint(x, y), s = (n, x, y) => t.dispatchEvent(new PointerEvent(n, { bubbles: true, pointerId: 5, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y })); s('pointerdown', x, y); for (let i = 1; i < 9; i++) s('pointermove', x + (X - x) * i / 8, y + (Y - y) * i / 8); s('pointerup', X, Y); }, [x, y, X, Y]);
  for (const [w, h] of [[384, 832], [832, 384], [360, 640], [740, 360]]) {
    await p.setViewportSize({ width: w, height: h }); await nap(80);
    await E(() => { GAME.bring(GAME.readGarage('{"km":{"nomad":3000,"scorpion":600,"atlas":600}}')); GAME.save.scrap = 12345; GAME.save.run = null; GAME.choose('hauler'); GAME.title(); }); await run(.2); ok(w + 'x' + h + ' garage', !await clash(), await clash());
    await E(() => { GAME.start(); if (GAME.mode === 'pick') GAME.perkUp('power'); }); await run(.4);
    const a = await E(() => JSON.stringify([GAME.car.x, GAME.car.z, GAME.run.got, GAME.run.kills, GAME.dead.length])); await p.click('#home'); await run(.2); ok(w + 'x' + h + ' paused garage', !await clash(), await clash());
    const y0 = await E(() => GAME.orbit.yaw); await drag(w * .2, h * .42, w * .2 + 90, h * .42); ok('  a drag turns the car', Math.abs(await E(() => GAME.orbit.yaw) - y0) > .2);
    for (const [b, s, x] of [['#gear1', '#settings', '#close'], ['#how', '#help', '#helpX'], ['#shop1', '#shop', '#shopX']]) { await p.click(b); const up = await p.isVisible(s); await p.click(x); ok('  ' + s + ' opens and returns', up && !await p.isVisible(s) && await p.isVisible('#resume')); }
    await p.click('#resume'); ok('  the run goes on unchanged', a === await E(() => JSON.stringify([GAME.car.x, GAME.car.z, GAME.run.got, GAME.run.kills, GAME.dead.length])) && await E(() => GAME.mode) === 'play'); await run(.3); await shot('g_' + w); 
    await p.click('#home'); await p.click('#garage'); ok('  change car leaves the run', await E(() => GAME.mode) === 'title' && await p.isVisible('#play')); await run(.2); ok('  with a saved run', !await clash(), await clash());
  }
  ok('no errors', !errors.length, errors[0]); if (bad) process.exitCode = 1;
}, { w: 384, h: 832 }).catch(e => { console.error(e); process.exit(1); });
