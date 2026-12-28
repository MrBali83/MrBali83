// The common list of open rooms: what arrives from strangers is checked, and links only carry good codes. Runs without a browser.
const { buildSync } = require('esbuild'), path = require('path'), out = '/tmp/lobby63.cjs';
buildSync({ entryPoints: [path.join(__dirname, '../src/engine/lobby.js')], bundle: true, format: 'cjs', platform: 'node', outfile: out });
const sent = []; global.WebSocket = class { constructor() { this.readyState = 1; setTimeout(() => { this.onopen(); this.onmessage({ data: JSON.stringify({ topic: 'realtime:mrbali-open-1', event: 'phx_reply', ref: '1', payload: { status: 'ok' } }) }); }, 5); global.sock = this; } send(s) { sent.push(JSON.parse(s)); } close() {} };
const { commonLobby, joinLink, linkCode } = require(out), { randomCode } = (() => { const f = '/tmp/net63.cjs'; buildSync({ entryPoints: [path.join(__dirname, '../src/engine/net.js')], bundle: true, format: 'cjs', platform: 'node', outfile: f }); const n = require(f); return { randomCode: n.newCode || n.makeCode }; })();
const bad = []; const ok = (c, t) => { if (!c) bad.push(t); };
(async () => {
  const A = randomCode(), B = randomCode(), C = randomCode(); let mine = { v: 1, code: A, n: 1, max: 4, name: 'Me', at: 'Desert' };
  const l = commonLobby({ url: 'https://x', key: 'k', game: 'driver', want: () => true, mine: () => mine, changed: () => {} });
  await new Promise(r => setTimeout(r, 1300)); const got = (event, payload) => global.sock.onmessage({ data: JSON.stringify({ topic: 'realtime:mrbali-open-1', event: 'broadcast', payload: { event, payload } }) });
  const ad = sent.filter(s => s.payload.event === 'game').map(s => s.payload.payload)[0]; ok(ad && ad.g === 'driver' && ad.code === A && ad.at === 'Desert', 'own room is not announced: ' + JSON.stringify(ad)); ok(sent.some(s => s.payload.event === 'ask'), 'does not ask');
  const z = { g: 'zombie', v: 26, code: B, n: 2, max: 4, name: 'Zed', at: 'Desert, level 12' };
  got('game', z); ok(l.list.length === 1 && l.list[0].game === 'zombie' && l.list[0].place === 'Desert, level 12' && l.list[0].max === 4, 'zombie room missing: ' + JSON.stringify(l.list));
  for (const [k, v] of [['g', 'driver'], ['g', 'constructor'], ['g', 7], ['v', '1'], ['n', 5], ['n', 0], ['max', 99], ['code', '../x'], ['code', null]]) got('game', { ...z, code: C, [k]: v }); ok(l.list.length === 1, 'accepts wrong data: ' + JSON.stringify(l.list));
  got('game', { ...z, code: C, g: 'scrap', at: 'x\u0000\n' + 'y'.repeat(90), name: {} }); const s = l.list.find(x => x.code === C); ok(s && s.place.length <= 32 && !/[\u0000\n]/.test(s.place), 'text not cleaned');
  got('gone', { code: B }); ok(!l.list.some(x => x.code === B), 'closed room stays');
  mine = null; await new Promise(r => setTimeout(r, 1200)); ok(sent.some(s => s.payload.event === 'gone' && s.payload.payload.code === A), 'own closed room is not withdrawn');
  ok(joinLink('zombie', B) === 'zombieland://join/' + B, 'link'); ok(joinLink('zombie', 'a/b') === '' && joinLink('toString', B) === '', 'bad link made');
  ok(linkCode('driver', 'driverland://join/' + A) === A, 'link not read'); for (const u of ['zombieland://join/' + A, 'driverland://join/' + A + '/x', 'driverland://join/', null]) ok(linkCode('driver', u) === '', 'reads ' + u);
  console.log(bad.length ? 'FAILED\n' + bad.join('\n') : 'ok'); process.exit(bad.length ? 1 : 0);
})();
