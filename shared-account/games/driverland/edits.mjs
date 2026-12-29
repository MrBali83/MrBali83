// The edits that put the account into DriverLand, [file, the text that stands there now, the new text]. Made against 5.50.0. apply.mjs makes them all, or none.
export const edits = [
  ['src/garage.js', `export function earn(save, kind, amount, carId = '') { const n = readScrap(amount); save.scrap = Math.min(1e9, readScrap(save.scrap) + n); return n; }`,
    `let desk = null; export const useDesk = d => { desk = d; }; // cloud.js: with it every change is also noted for the account
export function earn(save, kind, amount, carId = '') { const n = readScrap(amount); if (desk) desk.earn(kind, n, carId); else save.scrap = Math.min(1e9, readScrap(save.scrap) + n); return n; }`],
  ['src/garage.js', `{ if (readScrap(save.scrap) < price) return false; save.scrap =`, `{ if (readScrap(save.scrap) < price) return false; if (desk) return desk.spend(item, Math.round(price), carId); save.scrap =`],
  ['src/backup.js', `import { valid, SLOTS } from './own.js';`, `import { valid, SLOTS } from './own.js';\nimport { readSync, goodKey, newKey } from './sync.js';`],
  ['src/backup.js', `if (d) o.own[id] = d;`, `if (d) { d.key = goodKey(s.own[id].key) ? s.own[id].key : newKey(); o.own[id] = d; }`], // without its key an imported car's kilometres were not counted until the next start
  ['src/backup.js', `if (s.gar && typeof s.gar === 'object') o.gar = s.gar;`, `if (s.gar && typeof s.gar === 'object') o.gar = s.gar; o.sync = readSync(s.sync, Date.now()); if (s.was && typeof s.was === 'object') o.was = s.was;`], // sync: only for the account, the phone keeps its own
  ['src/licence.js', `row('Licence no.', p.id)`, `row('Licence no.', esc(save.acct ? save.acct.id : p.id))`],
  ['src/licence.js', `row('Registered', day(p.since))`, `row('Registered', day(save.acct && save.acct.since || p.since))`],
  ['src/index.html', `<h3>Driving</h3><div class="seg"><button data-h="1">`, `<h3>Account</h3><p id="acT" role="status"></p><button class="sec" id="acB"></button>\n<h3>Driving</h3><div class="seg"><button data-h="1">`, /id="acB"/],
  ['src/index.html', `<p>Tap the card to turn it over.</p>`, `<p>Tap the card to turn it over.</p><button class="sec" id="acL"></button>`],
  ['src/main.js', `import { Deals, WHY,`, `import { connect } from './cloud.js';\nimport { Deals, WHY,`],
  ['src/main.js', `own: {}, sync: readSync(), air: {}, airAt: {} };`, `own: {}, sync: readSync(), air: {}, airAt: {}, acct: null, was: null };`],
  ['src/main.js', `let want = null, bench = null;`, `let want = null, bench = null, cloud = null; // cloud: the account of our three games, made at the end of this file\n`],
  ['src/main.js', `if (e[0] === 'x') delete save.nos[id]; }`, `if (e[0] === 'x') { delete save.nos[id]; if (cloud) cloud.nitro(id, e[1]); } }`],
  ['src/main.js', `text = JSON.stringify({ driverbro: VERSION, save });`, `text = JSON.stringify({ driverbro: VERSION, save: cloud.account.bare() });`],
  ['src/main.js', `save.scrap = readScrap(s.scrap); save.pro = readPro(s.pro`, `save.scrap = readScrap(s.scrap); save.was = s.was || null; save.pro = readPro(s.pro`],
  ['src/main.js', `undo = JSON.parse(JSON.stringify(save)); adopt(incoming); incoming = null;`, `undo = JSON.parse(JSON.stringify(cloud.account.bare())); cloud.account.replace(() => adopt(incoming), incoming); incoming = null;`],
  ['src/main.js', `else if (undo) { adopt(undo); undo = null;`, `else if (undo) { cloud.account.replace(() => adopt(undo), undo); undo = null;`],
  ['src/main.js', `$('reset').onclick = e => { const b = e.currentTarget; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to erase all km'; return; } for`, `const wipe = () => { for`],
  ['src/main.js', `save.car = 'nomad'; persist(); closeSheets(); setMode('menu'); };`, `save.car = 'nomad'; };
$('reset').onclick = e => { const b = e.currentTarget; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = cloud.account.my ? 'Tap again to empty your garage. Km and scrap stay in your account' : 'Tap again to erase all km'; return; } cloud.account.replace(wipe); persist(); closeSheets(); setMode('menu'); };`],
  ['src/main.js', `fetchOther(); // and twice when we come back`, `/* ---------- the account of our three games: account.js, sheet.js (the same in every game) and cloud.js (what is DriverLand's own) ---------- */
function raise(run) { const before = CARS.map(c => unlocked(c.id)); run(); CARS.forEach((c, i) => { if (!before[i] && unlocked(c.id)) unlockQ.push(c); }); if (mode === 'menu') { garage(true); if (unlockQ.length && !$('unlock').classList.contains('on')) showUnlock(); } }
function again() { job = null; for (const id in models) models[id].shown = null; if (!mine(save.car)) save.car = home(); idx = CARS.findIndex(c => c.id === save.car); setCar(save.car, false); garage(); if (deals.on) deals.show(); }
function acctText() { const [a, b] = cloud.label(); $('acB').textContent = $('acL').textContent = a; $('acT').textContent = b; if (deals.on) deals.show(); }
cloud = connect({ save, cars: CARS, persist, now: () => time.now(), busy: () => mode === 'drive' || testing || tuning || inspecting || imp.on || shop.ride.on || !!doorT, driving: () => mode === 'drive' && !testing && !rep.on, fetch: fetchOther, other: () => app && app.zombieSave ? parse(app.zombieSave()) : null, raise, own: id => putOwn(id, save.own[id] || null), again, restore: adopt, wipe, toast: t => toast(t, 3000), changed: () => acctText() });
acctText(); $('acB').onclick = $('acL').onclick = () => { A.initAudio(); A.click(); cloud.sheet.open(); }; cloud.account.start();
fetchOther(); // and twice when we come back`],
  ['src/main.js', `window.__back = () => { if (testing) return true;`, `window.__back = () => { if (testing || cloud.sheet.back()) return true;`, /window\.__back = [^\n]*\bcloud\.sheet\.back\(\)/],
  ['src/main.js', `window.DB = {`, `window.DB = { cloud,`, /window\.DB = \{[^\n]*\bcloud\b/],
];
