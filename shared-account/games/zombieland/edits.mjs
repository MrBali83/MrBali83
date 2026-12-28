// The edits that put the account into ZombieLand, [file, the text that stands there now, the new text]. Made against 0.67.1. apply.mjs makes them all, or none.
export const edits = [
  ['src/index.html', `<h3>Driving</h3><div class="seg" data-pick="h">`, `<h3>Account</h3><p id="acT" role="status"></p><button class="sec" id="acB"></button><h3>Driving</h3><div class="seg" data-pick="h">`, /id="acB"/],
  ['src/index.html', `<p id="tallyP"></p></div>`, `<p id="tallyP"></p><button class="sec" id="acL"></button></div>`],
  ['src/settings.js', `text = JSON.stringify({ zombiedrive: G.version, save });`, `text = JSON.stringify({ zombiedrive: G.version, save: G.account.bare() });`],
  ['src/settings.js', `if (undo) { G.restore(undo); undo = null;`, `if (undo) { G.account.replace(() => G.restore(undo), undo); undo = null;`],
  ['src/settings.js', `undo = JSON.parse(JSON.stringify(save)); G.restore(incoming); incoming = null;`, `undo = JSON.parse(JSON.stringify(G.account.bare())); G.account.replace(() => G.restore(incoming), incoming); incoming = null;`],
  ['src/settings.js', `b.textContent = 'Tap again to delete levels and records'; return; } G.reset(); write(); };`, `b.textContent = G.account.my ? 'Tap again to start at level 1. Scrap, kills and equipment stay in your account' : 'Tap again to delete levels and records'; return; } G.account.replace(() => G.reset()); write(); };`],
  ['src/main.js', `import { Depot, PRICE,`, `import { connect } from './cloud.js';\nimport { Depot, PRICE,`],
  ['src/main.js', `auto: false, top: 0, ...LIKE }, store.load() || {});`, `auto: false, top: 0, acct: null, was: null, ...LIKE }, store.load() || {});`],
  ['src/main.js', `let coop = null; const slot =`, `let cloud = null, coop = null; const slot =`], // cloud: the account of our three games, made at the end of this file
  ['src/main.js', `if (run.on) { save.scrap += n; run.scrap = (run.scrap || 0) + n; } };`, `if (run.on) { cloud.earn(why, n); run.scrap = (run.scrap || 0) + n; } };`],
  ['src/main.js', `earn(EARN.saved * n, 'saved'); persist();`, `earn(EARN.saved * n, 'helped'); persist();`], // saved by a friend: it pays the same, but it is not in this player's own number
  ['src/main.js', `save.runs++; engine(true); if (st) { join(st);`, `save.runs++; cloud.earn('runs', 0); engine(true); if (st) { join(st);`],
  ['src/main.js', `save.runs++; engine(true); if (st) join(st);`, `save.runs++; cloud.earn('runs', 0); engine(true); if (st) join(st);`],
  ['src/main.js', `function buy(o) { const g = bought(); if (`, `function buy(o) { const g = bought(), had = { ...g }; if (`],
  ['src/main.js', `return; save.scrap -= o.cost; if (o.move) {`, `return; cloud.pay(o, ride.id, had); if (o.move) {`],
  ['src/main.js', `function charge(name, price) { save.scrap -= price; } // what is used up at once. The shared account of the three games replaces the inside of this`, `function charge(name, price) { cloud.charge(name, price); } // what is used up at once`], // fuel
  ['src/main.js', `\${Math.round(kmOf(ride.id)).toLocaleString('en')} km\``, `\${Math.round(cloud ? cloud.km(ride.id, kmOf(ride.id)) : kmOf(ride.id)).toLocaleString('en')} km\``],
  ['src/main.js', `scrapped: null, auto: false }); adopt(save,`, `scrapped: null, auto: false, was: null }); adopt(save,`],
  ['src/main.js', `scrapped: null, auto: false }); redo(); } };`, `scrapped: null, auto: false, was: null }); redo(); } };`],
  ['src/main.js', `const forSheet = { edges:`, `const forSheet = { get account() { return cloud.account; }, edges:`],
  ['src/main.js', `hasNos = () => !!lookFor(ride.id).x;`, `hasNos = () => !!lookFor(ride.id).x || !!cloud && petrol(ride.id) && cloud.has(ride.id, 'nitro');`], // also when DriverLand is on another phone
  ['src/main.js', `earn(scrapFor(z, 0), SORT[z.boss]);`, `earn(scrapFor(z, 0), SORT[z.boss] + 'too');`], // a friend's last shot: the same scrap, but not this player's kill
  ['src/main.js', `window.GAME = {`, `/* ================= the account of our three games: account.js, sheet.js (the same in every game) and cloud.js (what is ZombieLand's own) ================= */
let acctShown = ''; // what the garage shows of it now
function acctGear() { sane(); guard(); if (mode !== 'title') return; if (!$('shop').hidden) { outfit(); workshop(true); } else { choose(ride.id); show(); } } // it changed something in the garage
function acctText() {
  const [a, b] = cloud.label(); $('acB').textContent = $('acL').textContent = a; $('acT').textContent = b; const k = [save.scrap, save.kills, save.best].join(); if (k === acctShown || !parked() || !$('tally').hidden || !$('cars').hidden) return; acctShown = k; if ($('shop').hidden) show(); else workshop(true);
}
cloud = connect({ save, persist, busy: () => run.on || hoist.on, playing: () => mode === 'play', other: () => { try { return JSON.parse(window.PhoneApp.garage()); } catch (e) { return null; } }, again: acctGear, aside: () => { if (run.on) title(); }, restore: s => forSheet.restore(s), wipe: () => forSheet.reset(), toast: s => mode === 'play' ? say('', s, 3) : cloud.sheet.say(s), changed: () => acctText() });
acctText(); $('acB').onclick = $('acL').onclick = () => cloud.sheet.open(); cloud.account.start();
window.GAME = {`],
  ['src/main.js', `text = app.garage() || ''; g = readGarage(`, `text = cloud ? cloud.garage() : app.garage() || ''; g = readGarage(`, /cloud\.garage\(\)/], // the cars of the account, also when DriverLand is not on this device
  ['src/main.js', `window.GAME = {`, `window.GAME = { cloud,`, /window\.GAME = \{[^\n]*\bcloud\b/],
  ['src/main.js', `window.__back = () => { if (!$('co').hidden)`, `window.__back = () => { if (cloud.sheet.back()) return true; if (!$('co').hidden)`, /window\.__back = [^\n]*\bcloud\.sheet\.back\(\)/],
];
