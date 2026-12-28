// the ship from DriverLand and back: who is greeted, when, and with which car. The tickets themselves are tested with the account
const T = require('./page.cjs'); let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n} ${c ? '' : JSON.stringify(x)}`); };
T(async ({ p, shot, errors }) => {
  await p.evaluate(() => {
    const own = { n: 'VW Passat', y: 2012, b: 'estate', f: 'diesel', hp: 140, kg: 1500, top: 205, acc: 9.8, cyl: 4, d: 'f', g: 6, l: 4770, w: 1820, h: 1480, wb: 2710, c: '#335577', e: [] };
    GAME.garage.all = 0; window.OPEN = 0; window.PhoneApp = { garage: () => JSON.stringify({ at: 5, km: { leon: 10 }, gar: { cars: ['leon', 'sprinter', 'bmw', 'own1'], orders: [] }, look: { sprinter: { c: '#1748a8' } }, own: { own1: own } }), openDriverBro: () => { OPEN++; return true; } };
    window.ON = true; Object.defineProperty(GAME.cloud.account, 'on', { get: () => ON, configurable: true }); window.ASKED = 0; window.SENT = []; window.NEXT = null; GAME.cloud.landing = async () => { ASKED++; const l = NEXT; NEXT = null; return l; }; GAME.cloud.sail = async (to, id) => { SENT.push([to, id]); await new Promise(f => { window.CROSS = f; }); return { ok: true, car: id, why: '' }; };
    window.come = async (l, kills = 20000) => { GAME.save.kills = kills; NEXT = l; GAME.look4(1); await GAME.dock(); return see(); }; window.see = () => ({ on: GAME.ship.on, text: document.querySelector('#ship p').textContent, ride: GAME.save.ride, b: document.querySelector('#ship button').textContent });
    window.tap = () => document.querySelector('#ship button').click();
  });
  const E = f => p.evaluate(f); let r;
  r = await E(() => come(null)); ok('without a ship nothing shows', !r.on && await E(() => ASKED) === 1, r);
  r = await E(() => come({ from: 'driverland', car: 'leon', load: {}, why: '' })); ok('the car that came is chosen', r.on && r.ride === 'leon' && /off the ship/.test(r.text), r); await shot('ship_in');
  ok('it is the car in the garage', await E(() => { tap(); return !GAME.ship.on && !document.getElementById('play').hidden; }));
  r = await E(() => come({ from: 'driverland', car: 'van', load: {}, why: '' })); ok('the Sprinter comes in its own paint', r.ride === 'van' && await E(() => (GAME.save.garage.look.van || {}).c === '#1748a8'), r); await E(() => tap());
  r = await E(() => come({ from: 'driverland', car: 'own1', load: {}, why: '' })); ok('an imported car comes too', r.ride === 'own1' && /VW Passat/.test(r.text), r); await E(() => tap());
  r = await E(() => { GAME.save.ride = 'nomad'; return come({ from: 'driverland', car: 'atlas', load: {}, why: '' }, 0); }); ok('the ticket is the proof that the car is yours, whatever the kills say', r.ride === 'atlas' && /off the ship/.test(r.text), r); await E(() => { GAME.save.ride = 'nomad'; }); await E(() => tap());
  r = await E(() => come({ from: 'driverland', car: 'own2', load: {}, why: '' })); ok('an import that is not here stays at home', r.ride === 'nomad' && /stayed/.test(r.text), r); await E(() => tap());
  for (const [why, re] of [['other_player', /two different/], ['not_yours', /no longer/], ['no_place', /no place/], ['', /Take one/]]) { r = await E(w => 0) || await p.evaluate(w => come({ from: 'driverland', car: null, load: {}, why: w }), why); ok(`card for "${why}"`, r.on && re.test(r.text), r); await E(() => tap()); }
  r = await E(() => come({ from: 'driverland', car: null, load: {}, why: 'guest' })); ok('a guest is asked to sign in', r.b === 'Sign in' && await E(() => { tap(); return GAME.cloud.sheet.on; }), r);
  ok('while the account is open nobody is greeted', !(await E(() => come({ from: 'driverland', car: 'leon', load: {}, why: '' }))).on);
  r = await E(async () => { while (GAME.cloud.sheet.on) __back(); await GAME.dock(); return see(); }); ok('and after it the car is there', r.on && r.ride === 'leon', r);
  ok('the back button closes the card and not the game', await E(() => __back() === true && !GAME.ship.on));
  r = await E(async () => { document.getElementById('play').click(); for (let i = 0; i < 30; i++) GAME.step(1 / 60); const n = ASKED, a = await come({ from: 'driverland', car: 'bmw', load: {}, why: '' }); GAME.rest(); const b = await (GAME.dock(), see()); return { a: a.on, b: b.on, asked: ASKED - n, ride: GAME.save.ride }; }); ok('a run and a paused run are left alone, the ticket is not touched', !r.a && !r.b && r.asked === 0 && r.ride === 'leon', r);
  r = await E(async () => { document.getElementById('bro').click(); return [OPEN, SENT.length, GAME.ship.on]; }); ok('from a paused run DriverLand opens at once and without a ship', r[0] === 1 && r[1] === 0 && !r[2], r);
  r = await E(async () => { document.getElementById('garage').click(); await GAME.dock(); return see(); }); ok('back in the garage the car lands', r.on && r.ride === 'bmw', r); await E(() => tap());
  await p.click('#bro'); await p.waitForTimeout(300); await shot('ship_out'); r = await E(() => [GAME.ship.on, OPEN, JSON.stringify(SENT)]); ok('home by ship, with the car', r[0] && r[1] === 1 && r[2] === '[["driverland","bmw"]]', r);
  await E(() => { document.getElementById('bro').click(); CROSS(); }); await p.waitForFunction(() => !GAME.ship.on, null, { timeout: 30000 }); r = await E(() => [GAME.ship.on, OPEN, SENT.length]); ok('then DriverLand opens, once', !r[0] && r[1] === 2 && r[2] === 1, r);
  r = await E(async () => { ON = false; document.getElementById('bro').click(); return [OPEN, SENT.length, GAME.ship.on]; }); ok('without an account it opens at once, as before', r[0] === 3 && r[1] === 1 && !r[2], r);
  await E(() => { ON = true; window.__back; GAME.ship.close(); }); await shot('ship_title'); ok('no errors', !errors.length, errors); if (bad) process.exitCode = 1;
}, { w: 832, h: 384 }).catch(e => { console.error(e); process.exit(1); });
