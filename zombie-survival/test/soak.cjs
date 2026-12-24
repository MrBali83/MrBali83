// Plays by itself for a long time, badly and at random, on every map: nothing may throw, become NaN, pile up or get slow. node test/soak.cjs [first map] [last map] [minutes each]
const T = require('./page.cjs'); let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n, x); };
const [A = 0, B = 6, MIN = 12] = process.argv.slice(2).map(Number);
T(async ({ p, errors }) => {
  await p.evaluate(() => { const G = GAME; G.bring(G.readGarage('{"km":{"nomad":3000,"scorpion":600,"atlas":600}}')); G.save.maps = 6; G.save.won = 1; G.save.fuel = {}; let s = 7; window.rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    window.finite = () => { const G = GAME, l = []; const c = (n, v) => { if (!Number.isFinite(v)) l.push(n); }; for (const k of ['x', 'y', 'z', 'a', 'vx', 'vz', 'temp', 'rpm']) c('car.' + k, G.car[k]); for (const k of ['life', 'fuel', 'x', 'z']) c('me.' + k, G.me[k]); for (const z of G.dead) for (const k of ['x', 'y', 'z', 'life', 'dir']) c('dead.' + z.kind + '.' + k, z[k]); for (const q of G.folk) for (const k of ['x', 'z', 'dir', 'life']) c('folk.' + q.k + '.' + k, q[k]); for (const v of [G.cam.position.x, G.cam.position.y, G.cam.position.z]) c('cam', v); c('scrap', G.save.scrap); for (const k of ['clock', 'got', 'goal', 'next', 'toCome']) c('run.' + k, G.run[k] || 0); return [...new Set(l)]; }; });
  for (let m = A; m <= B; m++) {
    await p.evaluate(m => { const G = GAME, l = G.rides().filter(id => id); window.car0 = l[(m * 5 + 2) % l.length]; G.save.map = m; G.save.scrap = 99999; G.title(); G.choose(car0); G.save.ride = car0; G.save.gear = {}; G.start(); G.setHands(m % 2 + 1); window.st = { worst: 0, slow: 0, n: 0, sum: 0, steps: {}, bad: [], lv: 0, ends: 0, stuck: 0, cars: new Set([car0]) }; }, m);
    const mem = []; for (let k = 0; k < MIN; k++) {
      const r = await p.evaluate(([m, k]) => { const G = GAME, S = st, hold = { t: 0, x: 0, y: 0, g: 0, b: 0, s: 0 }; const kinds = ['guns', 'gatling', 'turrets', 'front', 'shock'];
        for (let i = 0; i < 3600; i++) {
          if ((hold.t -= 1 / 60) < 0) { hold.t = .4 + rnd() * 3; hold.x = innerWidth * rnd(); hold.y = innerHeight * rnd() * (rnd() < .7 ? .6 : 1); hold.g = rnd() < .75 ? rnd() : 0; hold.b = rnd() < .2 ? 1 : 0; hold.s = rnd() < .4 ? 0 : rnd() * 2 - 1; }
          G.input.on = G.save.hands === 1 && hold.b === 0; G.input.x = hold.x; G.input.y = hold.y; G.pads.gas = hold.g; G.pads.brake = hold.b; G.pads.steer = hold.s;
          if (i % 97 === 0) { const c = rnd(); if (c < .15) G.nextView(); else if (c < .3) G.work(['lights', 'hazard', 'aux'][rnd() * 3 | 0]); else if (c < .45) G.pressRemote(); else if (c < .5) G.steerDrone(rnd() * 2 - 1, rnd() - .5, .5 + rnd()); else if (c < .6) G.honk(rnd() < .5); else if (c < .63) { G.rest(); G.step(1 / 60); G.workshop(true); const o = G.offers().filter(o => !o.done); if (o.length) G.buy(o[rnd() * o.length | 0]); G.workshop(false); document.getElementById('cont') ; G.mode = 'play'; } else if (c < .66) G.place(G.HOME.x, G.HOME.z, -1.57); else if (c < .7) { const f = G.folk.find(q => !q.gone && !G.ANIMALS[q.k]); if (f) G.place(f.x + 3, f.z + 3, rnd() * 6); } else if (c < .74) G.spawn(['walker', 'runner', 'brute', 'giant'][rnd() * 4 | 0]); }
          if (i % 1200 === 0 && rnd() < .5) { G.me.life = Math.max(G.me.life, 60); G.me.fuel = 1; }
          if (G.mode === 'pick') { const b = document.querySelector('#pick button, #cards button'); if (b) b.click(); if (G.mode === 'pick') G.perkUp('power'); }
          if (G.mode === 'over' || G.mode === 'title' || !G.run.on) { S.ends++; G.title(); const l = G.rides(), id = l[rnd() * l.length | 0]; G.choose(id); G.save.ride = id; S.cars.add(id); G.start(); }
          if (i === 1800) { G.run.got = G.run.goal; }
          const t0 = performance.now(); try { G.step(1 / 60); } catch (e) { S.bad.push(String(e.stack).slice(0, 500)); if (S.bad.length > 3) return S.bad; } const t = performance.now() - t0; S.n++; S.sum += t; if (t > 40) S.slow++; S.worst = Math.max(S.worst, t);
          if (i % 60 === 0) { const f = finite(); if (f.length) { S.bad.push('NaN ' + f.join()); return S.bad; } S.lv = Math.max(S.lv, G.run.level); }
        } G.draw(); return S.bad; }, [m, k]);
      mem.push(await p.evaluate(() => { const G = GAME, i = G.R.info || G.R.renderer && G.R.renderer.info || { memory: {} }; return [i.memory.geometries, i.memory.textures, i.programs ? i.programs.length : 0, G.dead.length, G.folk.length, G.things.list.length, G.cols.length, G.shots.length]; })); if (r.length) { ok(`map ${m} minute ${k}`, false, r.join('\n')); break; } }
    const s = await p.evaluate(() => ({ mean: +(st.sum / st.n).toFixed(2), worst: Math.round(st.worst), slow: st.slow, lv: st.lv, ends: st.ends, cars: [...st.cars].join() })); ok(`map ${m}`, true, JSON.stringify(s)); console.log('     geometries, textures, programs, dead, living, things, walls, shots:', mem.filter((_, i) => i % 3 === 2 || i === 0).map(q => q.join('/')).join('  '));
  }
  ok('no errors', !errors.length, errors.slice(0, 3).join('\n')); if (bad) process.exitCode = 1;
}, { w: 832, h: 384 }).catch(e => { console.error(e); process.exit(1); });
