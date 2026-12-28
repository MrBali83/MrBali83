// The server against honest games, clumsy ones and cheats. Real PostgreSQL, real HTTP, nothing is faked.
import { test, before, after } from 'node:test'; import assert from 'node:assert/strict'; import { randomUUID as id } from 'node:crypto'; import { start } from './stack.mjs';
let S, api, n = 0; before(async () => { S = await start(); api = S.api; }); after(() => S && S.stop());
const call = async (method, path, body, token, more = {}) => { const r = await fetch(api + path, { method, headers: { 'Content-Type': 'application/json', ...token ? { Authorization: 'Bearer ' + token } : {}, ...more }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch {} return { status: r.status, ...j, headers: r.headers, text: t }; };
let ip = 1; const own = () => ({ 'x-test-ip': `198.51.${ip >> 8}.${ip++ & 255}` }); // every player of these tests sits somewhere else
async function player(game = 'zombieland', claim, name = `Tester ${++n}`) { const a = await call('POST', '/accounts', { name, password: 'correct horse ' + n, game, device: 'Test phone' }, null, own()); assert.equal(a.status, 201, a.text); const p = { ...a, name, password: 'correct horse ' + n, book: id() }; p.link = await call('POST', '/link', { book: p.book, claim: claim || {} }, p.token); assert.equal(p.link.status, 200, p.link.text); p.sync = (n, ops, top, book = p.book) => call('POST', '/sync', { book, n, ops, top }, p.token); return p; }
const clock = (p, minutes) => { for (const [t, c] of [['budgets', 'at'], ['books', 'created_at']]) S.sql(`update games.${t} set ${c} = ${c} - interval '${minutes} minutes' where player = (select id from games.players where code = '${p.id}')`); }; // lets time go by for one player
const sums = () => assert.equal(S.sql('select * from games.audit()'), '', 'every purse equals the sum of its ledger');
const purse = p => +S.sql(`select scrap from games.players where code = '${p.id}'`), rows = (p, k) => +S.sql(`select count(*) from games.ledger l join games.players p on p.id = l.player where p.code = '${p.id}' and l.kind = '${k}'`);

test('an account: made, signed in to from both games, signed out', async () => {
  const p = await player('zombieland', {}, 'Mr Bali'); assert.match(p.id, /^MB-[0-9A-Z]{4}-[0-9A-Z]{4}$/); assert.match(p.recovery, /^([0-9A-Z]{4}-){4}[0-9A-Z]{4}$/); assert.equal(p.scrap, 0);
  assert.equal((await call('POST', '/accounts', { name: 'mr.BALI', password: 'something else', game: 'zombieland' }, null, own())).error, 'name_taken');
  const d = await call('POST', '/sessions', { name: 'mrbali', password: p.password, game: 'driverland', device: 'Tablet' }, null, own()); assert.equal(d.status, 200, d.text); assert.equal(d.id, p.id, 'the same player ID in the other game');
  const l = (await call('GET', '/sessions', undefined, d.token)).sessions; assert.equal(l.length, 2); assert.deepEqual(l.map(s => s.game).sort(), ['driverland', 'zombieland']); assert.equal(l.filter(s => s.this).length, 1);
  assert.equal((await call('DELETE', '/sessions/this', undefined, d.token)).ended, 1); assert.equal((await call('GET', '/me', undefined, d.token)).error, 'signed_out'); assert.equal((await call('GET', '/me', undefined, p.token)).status, 200, 'the other device stays');
  const e = await call('POST', '/sessions', { name: 'Mr Bali', password: p.password, game: 'driverland' }, null, own()); const other = (await call('GET', '/sessions', undefined, p.token)).sessions.find(s => !s.this); assert.equal((await call('DELETE', '/sessions/' + other.id, undefined, p.token)).ended, 1); assert.equal((await call('GET', '/me', undefined, e.token)).status, 401);
  const q = await player(); assert.equal((await call('DELETE', '/sessions/' + (await call('GET', '/sessions', undefined, p.token)).sessions[0].id, undefined, q.token)).error, 'no_such_session', 'nobody signs out somebody else');
});

test('names and passwords that will not do', async () => {
  for (const name of ['ab', '', '  ', 'x'.repeat(17), '<b>me</b>', '-abc-', 'a b', null, 5, {}]) assert.equal((await call('POST', '/accounts', { name, password: 'correct horse', game: 'zombieland' }, null, own())).error, 'bad_name', JSON.stringify(name));
  for (const password of ['short', '12345678', 'aaaaaaaaaa', 'password1', 'QWERTZUI', '', null, 12345678901, 'x'.repeat(201), 'Good Name']) assert.equal((await call('POST', '/accounts', { name: 'Good Name', password, game: 'zombieland' }, null, own())).error, 'weak_password', JSON.stringify(password));
  for (const name of ['Đorđe', 'Žužana 7', 'Ásványi', 'Дарко']) assert.equal((await call('POST', '/accounts', { name, password: 'correct horse', game: 'zombieland' }, null, own())).status, 201, name);
  assert.equal((await call('POST', '/accounts', { name: 'Somebody', password: 'correct horse', game: 'chess' }, null, own())).error, 'game_not_open');
});

test('secrets are never stored and never sent again', async () => {
  const p = await player(); const dump = S.sql("select string_agg(t::text, ' ') from games.players t") + S.sql("select string_agg(t::text, ' ') from games.sessions t") + S.sql("select string_agg(t::text, ' ') from games.incidents t");
  for (const s of [p.password, p.token, p.recovery, p.recovery.replace(/-/g, '')]) assert.ok(!dump.includes(s)); assert.match(S.sql(`select pass from games.players where code = '${p.id}'`), /^\$2a\$10\$/);
  const me = await call('GET', '/me', undefined, p.token); assert.ok(!/pass|recovery|token/.test(me.text)); assert.ok(!me.text.includes(S.sql("select v from games.meta where k = 'pepper'")));
});

test('nobody gets in without the right token', async () => {
  for (const t of [undefined, 'x', 'A'.repeat(43), "' or 1=1 --", 'null']) for (const [m, u] of [['GET', '/me'], ['POST', '/sync'], ['POST', '/link'], ['GET', '/save'], ['PUT', '/save'], ['GET', '/sessions'], ['POST', '/me/delete'], ['GET', '/me/history']]) assert.equal((await call(m, u, m === 'GET' ? undefined : {}, t)).status, 401, `${m} ${u} with ${t}`);
  const p = await player(), q = await player(); assert.equal((await call('POST', '/sync', { book: p.book, n: { walker: [100, 100] } }, q.token)).error, 'unknown_book', "somebody else's book is not theirs"); assert.equal((await call('POST', '/link', { book: p.book, claim: {} }, q.token)).error, 'book_taken');
  S.sql(`update games.sessions set expires_at = now() - interval '1 second' where player = (select id from games.players where code = '${q.id}')`); assert.equal((await call('GET', '/me', undefined, q.token)).status, 401, 'an old session ends');
});

test('the database itself is closed to the outside', async () => {
  const p = await player(); for (const key of ['sb_publishable_test']) { const h = { apikey: key, 'Content-Type': 'application/json' };
    const r = await fetch(S.at + '/rest/v1/rpc/games_api', { method: 'POST', headers: h, body: JSON.stringify({ action: 'health', args: {} }) }); assert.ok([401, 403, 404].includes(r.status), 'the entry point: ' + r.status);
    for (const t of ['players', 'ledger', 'sessions']) { const a = await fetch(S.at + '/rest/v1/' + t, { headers: { ...h, 'Accept-Profile': 'games' } }); assert.ok(a.status >= 400, t); } }
  for (const role of ['anon', 'authenticated', 'service_role']) { for (const q of ['select * from games.players', 'select games.report()', 'select games.admin_adjust(\'x\', 5, \'x\')', 'update games.players set scrap = 1']) assert.throws(() => S.sql(`set role ${role}; ${q}`), /permission denied/, `${role}: ${q}`); }
  assert.throws(() => S.sql("set role authenticated; select public.games_api('health', '{}')"), /permission denied/); assert.match(S.sql("set role service_role; select public.games_api('health', '{}') ->> 'ok'"), /true/); assert.ok(p);
});

test('guessing a password is slowed down, for one name and for one address', async () => {
  const p = await player(); let last; for (let i = 0; i < 12; i++) last = await call('POST', '/sessions', { name: p.name, password: 'wrong guess ' + i, game: 'zombieland' }, null, own()); assert.equal(last.status, 429); assert.ok(+last.headers.get('retry-after') > 0);
  assert.equal((await call('POST', '/sessions', { name: p.name, password: p.password, game: 'zombieland' }, null, own())).status, 429, 'also the right one has to wait'); S.sql("update games.gates set at = at - interval '2 minutes' where key like 'fail:%'"); assert.equal((await call('POST', '/sessions', { name: p.name, password: p.password, game: 'zombieland' }, null, own())).status, 200);
  const one = own(); let c = {}; for (let i = 0; i < 40; i++) { const r = await call('POST', '/sessions', { name: 'nobody' + i, password: 'wrong guess', game: 'zombieland' }, null, one); c[r.status] = (c[r.status] || 0) + 1; } assert.ok(c[401] <= 32 && c[429] >= 8, JSON.stringify(c));
  const two = own(); let made = 0; for (let i = 0; i < 9; i++) if ((await call('POST', '/accounts', { name: 'Flood ' + i + n, password: 'correct horse', game: 'zombieland' }, null, two)).status === 201) made++; assert.equal(made, 6, 'accounts from one address');
});

test('recovery: the code works once and ends every other session', async () => {
  const p = await player(); assert.equal((await call('POST', '/sessions/recover', { name: p.name, code: 'AAAA-BBBB-CCCC-DDDD-EEEE', password: 'a new password', game: 'zombieland' }, null, own())).error, 'wrong_code');
  const r = await call('POST', '/sessions/recover', { name: p.name, code: p.recovery.toLowerCase().replace(/-/g, ' '), password: 'a new password', game: 'zombieland' }, null, own()); assert.equal(r.status, 200, r.text); assert.equal(r.id, p.id); assert.notEqual(r.recovery, p.recovery);
  assert.equal((await call('GET', '/me', undefined, p.token)).status, 401); assert.equal((await call('POST', '/sessions/recover', { name: p.name, code: p.recovery, password: 'another password', game: 'zombieland' }, null, own())).error, 'wrong_code');
  assert.equal((await call('POST', '/sessions', { name: p.name, password: p.password, game: 'zombieland' }, null, own())).error, 'wrong_login'); assert.equal((await call('POST', '/sessions', { name: p.name, password: 'a new password', game: 'zombieland' }, null, own())).status, 200);
  const byHand = S.sql(`select games.admin_new_code('${p.id}')`); assert.match(byHand, /^([0-9A-Z]{4}-){4}[0-9A-Z]{4}$/); assert.equal((await call('POST', '/sessions/recover', { name: p.name, code: byHand, password: 'third password', game: 'driverland' }, null, own())).status, 200, 'a code from the owner of the game');
});

test('changing the password, the code, the name and the picture', async () => {
  const p = await player(), b = await call('POST', '/sessions', { name: p.name, password: p.password, game: 'driverland' }, null, own()); assert.equal((await call('PUT', '/me/password', { password: 'not it', next: 'the next one' }, p.token)).error, 'wrong_password'); assert.equal((await call('PUT', '/me/password', { password: p.password, next: '12345678' }, p.token)).error, 'weak_password');
  assert.equal((await call('PUT', '/me/password', { password: p.password, next: 'the next one' }, p.token)).changed, true); assert.equal((await call('GET', '/me', undefined, b.token)).status, 401, 'other devices sign in again'); assert.equal((await call('GET', '/me', undefined, p.token)).status, 200);
  const c = await call('POST', '/me/recovery', { password: 'the next one' }, p.token); assert.match(c.recovery, /^([0-9A-Z]{4}-){4}/); assert.equal((await call('POST', '/sessions/recover', { name: p.name, code: p.recovery, password: 'xxxx yyyy', game: 'zombieland' }, null, own())).error, 'wrong_code');
  const q = await player(); assert.equal((await call('PATCH', '/me', { name: p.name.toUpperCase() }, q.token)).error, 'name_taken'); const r = await call('PATCH', '/me', { name: 'Fresh ' + n, avatar: 7 }, q.token); assert.equal(r.name, 'Fresh ' + n); assert.equal(r.avatar, 7); assert.equal((await call('POST', '/sessions', { name: 'fresh' + n, password: q.password, game: 'zombieland' }, null, own())).status, 200);
});

test('the other game on the same phone: one ticket, one use', async () => {
  const p = await player(), t = await call('POST', '/sessions/ticket', {}, p.token); assert.ok(t.ticket); const d = await call('POST', '/sessions/redeem', { ticket: t.ticket, game: 'driverland' }, null, own()); assert.equal(d.status, 200, d.text); assert.equal(d.id, p.id); assert.equal((await call('POST', '/sessions/redeem', { ticket: t.ticket, game: 'driverland' }, null, own())).error, 'ticket_used');
  const u = await call('POST', '/sessions/ticket', {}, p.token); await call('DELETE', '/sessions/this', undefined, p.token); assert.equal((await call('POST', '/sessions/redeem', { ticket: u.ticket, game: 'driverland' }, null, own())).error, 'ticket_used', 'signing out takes it along');
});

test('rewards are worked out here, not believed', async () => {
  const p = await player(); let r = await p.sync({ walker: [10, 999999], runner: [5, 0], brute: [1, 8], giant: [1, 60], saved: [2, 40], level: [1, 20], break: [3, 60] }); assert.equal(r.status, 200, r.text); assert.equal(r.scrap, 10 + 10 + 8 + 60 + 40 + 20 + 60); assert.deepEqual(r.n.walker, [10, 999999]); assert.equal(r.held, 0);
  r = await p.sync({ break: [4, 60 + 5000] }); assert.equal(r.scrap, 208 + 30, 'one broken thing pays 30 at most'); r = await p.sync({ level: [2, 20 + 1e9] }); assert.equal(r.scrap, 238 + 120); r = await p.sync({ km: [5, 500], play: [60, 9999] }); assert.equal(r.scrap, 358, 'driving and time pay nothing'); r = await p.sync({ gold: [1, 1e9] }); assert.equal(r.scrap, 358 + 50, 'something unknown pays little'); sums();
  const me = await call('GET', '/me', undefined, p.token); assert.equal(me.stats.zombieland.kills, 17); assert.equal(me.stats.zombieland.saved, 2);
});

test('the same report twice, late, or out of order pays once', async () => {
  const p = await player(), n = { walker: [100, 100], saved: [3, 60] }; assert.equal((await p.sync(n)).scrap, 160); for (let i = 0; i < 5; i++) assert.equal((await p.sync(n)).scrap, 160); assert.equal((await p.sync({ walker: [40, 40] })).scrap, 160, 'an older report'); const old = await p.sync({ walker: [40, 40] }); assert.deepEqual(old.n.walker, [100, 100], 'the game is told that it is behind');
  const all = await Promise.all(Array.from({ length: 12 }, () => p.sync({ walker: [150, 150], saved: [3, 60] }))); assert.ok(all.every(r => r.status === 200)); assert.equal(purse(p), 210, 'twelve at the same moment'); assert.equal(rows(p, 'earn'), 2); sums();
});

test('fake rewards run into the limits, and honest ones that come late do not', async () => {
  const p = await player(); let r = await p.sync({ walker: [1e9, 1e9] }); assert.ok(r.scrap <= 2000, 'at once: ' + r.scrap); assert.ok(r.held > 0); const first = r.scrap; r = await p.sync({ walker: [1e12, 1e12] }); assert.ok(r.scrap - first < 50, 'asking again does not help'); clock(p, 60); r = await p.sync({ walker: [1e12, 1e12] }); assert.ok(r.scrap <= 2000 + 60 * 150 + 60, 'after an hour: ' + r.scrap);
  for (let i = 0; i < 30; i++) { clock(p, 60 * 24); await p.sync({ walker: [1e12, 1e12], brute: [1e12, 0], giant: [1e12, 0] }); if (i === 0) r = purse(p); } assert.ok(purse(p) - r <= 29 * 60480 + 100, 'a month of cheating pays at most a day\'s limit each day'); assert.ok(+S.sql(`select count(*) from games.incidents where what = 'too_much'`) > 0, 'and it is noticed');
  const h = await player(); clock(h, 60 * 10); const got = await h.sync({ walker: [6000, 6000], runner: [900, 1800], brute: [300, 2400], saved: [120, 2400], level: [25, 900], break: [700, 2100] }); assert.equal(got.scrap, 15600, 'ten hours of good play without internet'); assert.equal(got.held, 0); sums();
});

test('shopping: the right price, the right order, enough scrap', async () => {
  const p = await player(); clock(p, 600); await p.sync({ walker: [2000, 2000] }); const buy = (item, lv, at, price) => ({ id: id(), do: 'buy', item, lv, at, price }); let r = await p.sync({}, [buy('gatling', 1, 'atlas', 300)]); assert.equal(r.scrap, 1700); assert.equal(r.things.atlas.gatling, 1);
  const no = async (op, why) => { const a = await p.sync({}, [op]); assert.equal(a.no[0] && a.no[0].why, why, JSON.stringify(a.no)); assert.equal(a.scrap, r.scrap); }; await no(buy('gatling', 1, 'atlas', 300), 'owned'); await no(buy('gatling', 3, 'atlas', 2400), 'order'); await no(buy('gatling', 2, 'atlas', 1), 'price'); await no(buy('gatling', 2, 'atlas', -900), 'price'); await no(buy('gatling', 9, 'atlas', 1), 'bad'); await no(buy('gatling', 1, "x'; drop table", 300), 'bad'); await no(buy('gatling', 1, 'store', 300), 'bad'); await no(buy('hull', 1, '*', 300), 'bad'); await no(buy('diamond', 1, null, 2500), 'short'); await no({ id: id(), do: 'steal', item: 'gatling', price: 0 }, 'bad');
  r = await p.sync({}, [buy('gatling', 2, 'atlas', 900), buy('smg', 1, 'nonsense', 150), { id: id(), do: 'buy', item: 'belt', price: 63 }]); assert.equal(r.scrap, 1700 - 900 - 150 - 63); assert.equal(r.things.atlas.gatling, 2); assert.equal(r.things['*'].smg, 1, 'the station belongs to the account'); await no({ id: id(), do: 'buy', item: 'belt', price: 101 }, 'price'); assert.equal((await p.sync({}, [buy('laser', 1, 'atlas', 87)])).scrap, r.scrap - 87, 'something new costs what the game says'); assert.equal((await p.sync({}, [])).things.atlas.laser, undefined, 'but it is not shared yet'); sums();
});

test('the same purchase twice is one purchase', async () => {
  const p = await player(); await p.sync({ walker: [2000, 2000] }); const op = { id: id(), do: 'buy', item: 'guns', lv: 1, at: 'bmw', price: 180 }; const all = await Promise.all(Array.from({ length: 10 }, () => p.sync({}, [op]))); assert.ok(all.every(r => r.done[0] === op.id && !r.no.length)); assert.equal(purse(p), 1820); assert.equal(rows(p, 'buy'), 1); sums();
  assert.equal((await p.sync({}, [{ ...op, item: 'diamond', price: 0 }])).things['*'], undefined, 'a used key buys nothing else');
});

test('two devices spend the same scrap: one of them wins', async () => {
  const p = await player(), d = await call('POST', '/sessions', { name: p.name, password: p.password, game: 'zombieland', device: 'Tablet' }, null, own()), book = id(); await call('POST', '/link', { book, claim: {} }, d.token); await p.sync({ walker: [300, 300] });
  const op = (item, at) => ({ id: id(), do: 'buy', item, lv: 1, at, price: 300 }), [a, b] = await Promise.all([p.sync({}, [op('gatling', 'atlas')]), call('POST', '/sync', { book, ops: [op('turrets', 'hxcrane')] }, d.token)]); assert.equal(purse(p), 0); assert.equal(a.done.length + b.done.length, 1); assert.equal([...a.no, ...b.no][0].why, 'short'); const things = (await call('GET', '/me', undefined, p.token)).things; assert.equal(Object.keys(things).filter(k => k !== 'store').length, 1); sums();
  const many = await player(); await many.sync({ walker: [1000, 1000] }); await Promise.all(Array.from({ length: 30 }, (_, i) => many.sync({}, [op('gatling', 'car' + i)]))); assert.equal(purse(many), 100, 'thirty at once, enough for three'); assert.equal(rows(many, 'buy'), 3); sums();
});

test('scrap that is still being checked holds the purchase, it does not refuse it', async () => {
  const p = await player(), op = { id: id(), do: 'buy', item: 'diamond', price: 2500 }; let r = await p.sync({ brute: [300, 2400], giant: [10, 600] }, [op, { id: id(), do: 'buy', item: 'smg', price: 150 }]); assert.ok(r.scrap <= 2000 && r.held >= 1000, `${r.scrap} and ${r.held}`); assert.deepEqual([r.done, r.no], [[], []], 'both wait'); clock(p, 30); r = await p.sync({ brute: [300, 2400], giant: [10, 600] }, [op]); assert.deepEqual(r.done, [op.id]); assert.equal(r.scrap, 500); sums();
});

test('things move and are sold, never doubled and never lost', async () => {
  const p = await player(); clock(p, 600); await p.sync({ brute: [1000, 8000] }); const go = (o) => p.sync({}, [{ id: id(), ...o }]); await go({ do: 'buy', item: 'guns', lv: 1, at: 'bmw', price: 180 }); await go({ do: 'buy', item: 'guns', lv: 2, at: 'bmw', price: 540 }); await go({ do: 'buy', item: 'guns', lv: 1, at: 'leon', price: 180 }); let r = await go({ do: 'move', item: 'guns', from: 'bmw', at: 'store', price: 0 }); assert.deepEqual(r.things.store, [['guns', 2]]); assert.equal(r.things.bmw, undefined); const was = r.scrap;
  r = await go({ do: 'move', item: 'guns', lv: 2, from: 'store', at: 'leon', price: 50 }); assert.equal(r.things.leon.guns, 2); assert.deepEqual(r.things.store, [['guns', 1]], 'what was there goes into the store'); assert.equal(r.scrap, was - 50); for (const [o, why] of [[{ do: 'move', item: 'guns', lv: 2, from: 'store', at: 'bmw', price: 50 }, 'not_there'], [{ do: 'move', item: 'guns', lv: 1, from: 'store', at: 'bmw', price: 0 }, 'price'], [{ do: 'move', item: 'guns', from: 'leon', at: '*', price: 50 }, 'bad'], [{ do: 'sell', item: 'guns', lv: 3, at: 'store', price: 99 }, 'not_there']]) assert.equal((await go(o)).no[0].why, why);
  const mv = { do: 'move', item: 'guns', lv: 1, from: 'store', at: 'bmw', price: 50 }; await Promise.all(Array.from({ length: 6 }, () => go(mv))); assert.equal(+S.sql(`select count(*) from games.things t join games.players p on p.id = t.player where p.code = '${p.id}'`), 2, 'still two'); const s0 = purse(p); r = await go({ do: 'sell', item: 'guns', at: 'leon', price: 1e9 }); assert.equal(r.scrap, s0 + 720, 'sold for what it cost, not for what the game says'); assert.equal((await go({ do: 'sell', item: 'guns', at: 'leon', price: 720 })).no[0].why, 'not_there'); sums();
});

test('kilometres: per game, per car, together, and only possible ones', async () => {
  const p = await player('driverland'); let r = await p.sync({ 'km:leon': [120500, 0], 'km:own1:abcd1234': [3000, 0] }); assert.equal(r.km.all, 123500); const z = await call('POST', '/sessions', { name: p.name, password: p.password, game: 'zombieland' }, null, own()), book = id(); await call('POST', '/link', { book, claim: {} }, z.token); r = await call('POST', '/sync', { book, n: { 'km:leon': [20000, 0], 'km:atlas': [1000, 0] } }, z.token); assert.deepEqual(r.km, { all: 144500, driverland: 123500, zombieland: 21000 });
  const me = await call('GET', '/me', undefined, p.token); assert.deepEqual(me.cars.leon, { driverland: 120500, zombieland: 20000 }); r = await p.sync({ 'km:leon': [9e14, 0] }); assert.ok(r.km.all < 600000, 'a million kilometres in a second: ' + r.km.all); clock(p, 60); r = await p.sync({ 'km:leon': [9e14, 0] }); assert.ok(r.km.all < 600000 + 3.1e6, 'one hour, 3,000 km at most: ' + r.km.all); assert.ok(r.new.some(g => g.key === 'km1000'), 'and the achievement for all games together');
  assert.equal((await p.sync({}, [], { 'top:leon': 231, 'top:nomad': 9999, 'sprint:leon': 610, best: 3 })).status, 200); const m = await call('GET', '/me', undefined, p.token); assert.equal(m.stats.driverland['top:leon'], 231); assert.equal(m.stats.driverland['top:nomad'], undefined, 'nobody drives 9,999 km/h'); await p.sync({}, [], { 'top:leon': 200, 'sprint:leon': 700 }); const o = (await call('GET', '/me', undefined, p.token)).stats.driverland; assert.equal(o['top:leon'], 231); assert.equal(o['sprint:leon'], 610); assert.ok(m.goals.find(g => g.key === 'dtop200').at); assert.ok(!m.goals.find(g => g.key === 'dtop300').at);
});

test('an old save comes along once: scrap, things, kilometres, statistics', async () => {
  const claim = { scrap: 4200, stats: { kills: 12000, saved: 300, runs: 90, best: 27, won: 0 }, km: { atlas: 800000, 'own1:abcd1234': 5000 }, things: { atlas: { gatling: 2, armour: 3, nonsense: 5 }, '*': { smg: 4, diamond: 1 }, store: [['guns', 1], ['guns', 1], ['armour', 1], 'x'], "bad'place": { guns: 1 } } }, p = await player('zombieland', claim), l = p.link;
  assert.equal(l.scrap, 4200); assert.deepEqual(l.things, { atlas: { gatling: 2, armour: 3 }, '*': { smg: 4, diamond: 1 }, store: [['guns', 1], ['guns', 1]] }); assert.equal(l.km.all, 805000); assert.ok(l.new.some(g => g.key === 'z10000')); assert.equal((await call('POST', '/link', { book: p.book, claim }, p.token)).scrap, 4200, 'the same link again'); 
  const book2 = id(), again = await call('POST', '/link', { book: book2, claim }, p.token); assert.equal(again.scrap, 4200, 'the same save on a second phone'); assert.deepEqual(again.things, l.things); assert.equal(again.km.all, 805000); assert.equal(again.brought.scrap, 0);
  const book3 = id(), third = await call('POST', '/link', { book: book3, claim: { scrap: 5000, stats: { kills: 13000 }, km: { atlas: 900000 }, things: { atlas: { gatling: 1, hull: 1 }, leon: { guns: 3 }, store: [['guns', 1]] } } }, p.token); assert.equal(third.scrap, 5000, 'a better one brings the difference'); assert.equal(third.km.all, 905000); assert.deepEqual(third.things.atlas, { gatling: 2, armour: 3, hull: 1 }, 'each car keeps the better of both'); assert.equal(third.things.leon.guns, 3); assert.equal(third.things.store.length, 2); assert.equal((await call('GET', '/me', undefined, p.token)).stats.zombieland.kills, 13000); sums();
  const spent = await p.sync({}, [{ id: id(), do: 'buy', item: 'rap', price: 2000 }]); assert.equal(spent.scrap, 3000); const back = await call('POST', '/link', { book: id(), claim: { ...claim, scrap: 5000 } }, p.token); assert.equal(back.scrap, 3000, 'spent, and the old save again: nothing comes back');
});

test('a scrapped car: the full price once per player, then a tenth, and never more than somebody can scrap', async () => {
  const p = await player('driverland', { scrap: 200, stats: { 'scrapped:zafira': 1 }, km: { leon: 5000 } }); assert.equal(p.link.scrap, 200); assert.equal(p.link.stats['scrapped:zafira'], 1); assert.ok(Math.abs(p.link.now - Date.now()) < 5000); assert.ok(p.link.since);
  let r = await p.sync({ 'scrapcar:leon': [3, 1050], 'scrapcar:zafira': [1, 200], 'scrapcar:spaceship': [1, 9999] }); assert.equal(r.scrap, 200 + 350 + 35 + 35 + 20, 'three times the Leon, the Zafira was scrapped before, and there is no spaceship'); assert.deepEqual(r.n['scrapcar:leon'], [3, 1050], 'settled in the game\'s own numbers');
  const b = id(); await call('POST', '/link', { book: b, claim: null }, p.token); r = await call('POST', '/sync', { book: b, n: { 'scrapcar:leon': [1, 350] } }, p.token); assert.equal(r.scrap, 675, 'on another device it is not the first one either'); r = await p.sync({ 'scrapcar:hxcrane': [500, 50900] }); assert.ok(r.scrap < 675 + 1000 + 100 * 12, String(r.scrap)); assert.ok(r.held > 0); assert.equal(r.cars.leon, 5000); sums();
});

test('after a start a game can ask for everything the server has in its book', async () => {
  const p = await player(); await p.sync({ walker: [5, 5], 'km:leon': [900, 0], best: [1, 1] }, [], { best: 7 }); const r = await call('POST', '/sync', { book: p.book, n: {}, all: true }, p.token); assert.deepEqual(r.n.walker, [5, 5]); assert.deepEqual(r.n['km:leon'], [900, 0]); assert.equal(r.stats.kills, 5); assert.equal(r.stats.best, 7); assert.equal(r.cars.leon, 900); assert.deepEqual((await call('POST', '/sync', { book: p.book, n: {} }, p.token)).n, {}); assert.equal((await call('POST', '/sync', { book: p.book, n: {}, all: 'yes' }, p.token)).status, 200);
});

test('an older save opened while signed in does not bring back what was spent since', async () => {
  const stats = { kills: 3000 }, p = await player('zombieland', { scrap: 200, stats, things: { atlas: { gatling: 1, armour: 2 }, store: [['guns', 1]] } }), open = (claim, backup) => call('POST', '/link', { book: id(), claim, ...backup ? { backup } : {} }, p.token); assert.equal(purse(p), 200);
  let r = await open({ scrap: 620, stats, things: { store: [['guns', 1]] } }, true); assert.deepEqual([r.brought.scrap, r.scrap], [0, 200], 'from before the gatling and the armour were bought'); r = await open({ scrap: 700, stats, things: { store: [['guns', 1]] } }, true); assert.equal(r.brought.scrap, 40, 'somewhat richer than what came first: only the difference');
  r = await open({ scrap: 50, stats, things: { atlas: { gatling: 1, armour: 3 }, store: [['guns', 1]] } }, true); assert.deepEqual([r.brought.scrap, r.things.atlas.armour], [0, 3]); r = await open({ scrap: 400, stats }, false); assert.equal(r.brought.scrap, 160, 'another device never shows less than it had'); sums();
});

test('an old save that cannot be true brings little and is written down', async () => {
  const p = await player('zombieland', { scrap: 1e6, stats: { kills: 10 } }); assert.ok(p.link.scrap <= 5080, String(p.link.scrap)); assert.equal(p.link.brought.claimed, 1e6); assert.ok(+S.sql(`select count(*) from games.incidents i join games.players p on p.id = i.player where p.code = '${p.id}' and what = 'import_high'`) === 1);
  const q = await player('zombieland', { scrap: 1e6, stats: { kills: 10 }, things: { atlas: { gatling: 3, front: 3, turrets: 3, hull: 3 } } }), s = purse(q), r = await q.sync({}, [{ id: id(), do: 'sell', item: 'gatling', at: 'atlas', price: 3600 }]); assert.equal(r.scrap, s, 'and cannot be turned into scrap'); const d = await player('driverland', { scrap: 90000 }); assert.equal(d.link.scrap, 10000); sums();
  for (const claim of [null, [], 'x', 5, { scrap: 'many', km: 5, things: [], stats: 'x' }, { scrap: -5, km: { leon: -3 }, things: { atlas: { gatling: -1, guns: 'x' }, store: {} } }]) assert.equal((await player('zombieland', claim)).link.scrap, 0);
});

test('damaged and hostile requests change nothing and break nothing', async () => {
  const p = await player(); for (const b of ['', 'x', '[]', '5', '{"book":"x"}', '{"book":null}', JSON.stringify({ book: p.book, n: { walker: ['1e999', 1] } }), JSON.stringify({ book: p.book, n: { "x'": [1, 1], __proto__: [1, 1], walker: 'many', runner: [], brute: [null, null], giant: [-5, -5], saved: [1.9, 99] } }), JSON.stringify({ book: p.book, ops: [1, null, 'x', {}, { id: 5 }] }), JSON.stringify({ book: p.book, ops: 'x', top: 'x', n: 'x' })]) { const r = await call('POST', '/sync', b, p.token); assert.ok([200, 400, 409].includes(r.status), `${b}: ${r.status} ${r.text}`); assert.ok(!/games\.|select |relation|syntax/i.test(r.text), r.text); }
  assert.equal(purse(p), 20, 'one saved survivor'); assert.equal((await call('POST', '/sync', JSON.stringify({ book: p.book, x: 'y'.repeat(700000) }), p.token)).status, 413); assert.equal((await call('GET', '/nothing', undefined, p.token)).status, 404); assert.equal((await call('PUT', '/sync', {}, p.token)).status, 404); const o = await fetch(api + '/sync', { method: 'OPTIONS' }); assert.equal(o.status, 204); assert.equal(o.headers.get('access-control-allow-origin'), '*'); sums();
});

test('the cloud save: newer progress is never overwritten', async () => {
  const p = await player(), put = (base, data, t = p.token) => call('PUT', '/save', { base, data, note: { level: data && data.level } }, t); assert.equal((await call('GET', '/save', undefined, p.token)).error, 'no_save'); assert.equal((await put(0, { level: 5 })).rev, 1); assert.equal((await put(1, { level: 6 })).rev, 2); const d = await call('POST', '/sessions', { name: p.name, password: p.password, game: 'zombieland', device: 'Tablet' }, null, own()); const late = await put(1, { level: 3 }, d.token); assert.equal(late.status, 409); assert.equal(late.save.rev, 2); assert.equal(late.save.device, 'Test phone'); assert.equal((await call('GET', '/save', undefined, d.token)).data.level, 6);
  const race = await Promise.all([put(2, { level: 7 }), put(2, { level: 8 }, d.token)]); assert.deepEqual(race.map(r => r.status).sort(), [200, 409], 'two at once: one wins, the other is told'); assert.equal((await call('GET', '/save?rev=2', undefined, p.token)).data.level, 6, 'the one before is still there'); const w = await call('POST', '/sessions', { name: p.name, password: p.password, game: 'driverland' }, null, own()); assert.equal((await call('GET', '/save', undefined, w.token)).error, 'no_save', "a game does not see the other game's progress");
  for (const bad of ['x', null, [], 5]) assert.ok((await put(3, bad)).status >= 400); assert.equal((await put(3, { big: 'x'.repeat(450000) })).error, 'bad_save'); for (let i = 3; i < 14; i++) await put(i, { level: i }); assert.ok(+S.sql(`select count(*) from games.saves s join games.players p on p.id = s.player where p.code = '${p.id}'`) <= 4, 'old ones are cleared');
});

test('history, snapshots and going back', async () => {
  const p = await player('zombieland', { scrap: 500, stats: { kills: 400 }, things: { atlas: { gatling: 1 } } }); await p.sync({ walker: [50, 50] }); await p.sync({}, [{ id: id(), do: 'buy', item: 'armour', lv: 1, at: 'atlas', price: 40 }]); const h = (await call('GET', '/me/history', undefined, p.token)).history; assert.deepEqual(h.map(r => [r.kind, r.amount, r.balance]), [['buy', -40, 510], ['earn', 50, 550], ['import', 500, 500]]); assert.equal((await call('GET', `/me/history?before=${h[0].id}&limit=1`, undefined, p.token)).history[0].kind, 'earn');
  S.sql(`update games.snapshots set day = day - 1 where player = (select id from games.players where code = '${p.id}')`); await p.sync({ walker: [51, 51] }); const v = (await p.sync({}, [])).v; await p.sync({}, [{ id: id(), do: 'buy', item: 'guns', lv: 1, at: 'bmw', price: 180 }]); assert.equal(purse(p), 331); S.sql(`select games.admin_restore('${p.id}', current_date)`); const r = await p.sync({}, []); assert.equal(r.scrap, 510, 'as it was this morning'); assert.equal(r.things.bmw, undefined); assert.deepEqual(r.things.atlas, { gatling: 1, armour: 1 }); assert.ok(r.v > v); sums();
  assert.throws(() => S.sql('update games.ledger set amount = 1000'), /never changed/); assert.throws(() => S.sql('delete from games.ledger'), /never changed/); assert.throws(() => S.sql('truncate games.ledger'), /never changed|foreign key/); assert.equal(+S.sql(`select games.admin_adjust('${p.id}', 90, 'sorry')`), 600); assert.equal(+S.sql(`select games.admin_adjust('${p.id}', -9000, 'too much')`), 0); sums();
});

test('deleting an account removes the person and keeps the sums right', async () => {
  const p = await player('zombieland', { scrap: 100, things: { atlas: { guns: 1 } } }); await call('PUT', '/save', { base: 0, data: { a: 1 } }, p.token); assert.equal((await call('POST', '/me/delete', { password: 'no' }, p.token)).error, 'wrong_password'); assert.equal((await call('POST', '/me/delete', { password: p.password }, p.token)).deleted, true); assert.equal((await call('GET', '/me', undefined, p.token)).status, 401); assert.equal((await call('POST', '/sessions', { name: p.name, password: p.password, game: 'zombieland' }, null, own())).error, 'wrong_login');
  const who = `(select id from games.players where code = '${p.id}')`; for (const t of ['sessions', 'books', 'saves', 'snapshots', 'things', 'km', 'stats', 'reached', 'imports', 'tickets', 'budgets']) assert.equal(S.sql(`select count(*) from games.${t} where player = ${who}`), '0', t); assert.equal(S.sql(`select coalesce(name, '') || coalesce(pass, '') from games.players where code = '${p.id}'`), ''); assert.equal((await call('POST', '/accounts', { name: p.name, password: 'correct horse', game: 'zombieland' }, null, own())).status, 201, 'the name is free again'); sums();
});

test('what the games can look up', async () => {
  const c = await call('GET', '/catalog/zombieland'); assert.equal(c.items.gatling.prices.join(), '300,900,2400'); assert.deepEqual(c.items.gatling.games, ['zombieland']); assert.equal(c.rules.walker.each, 1); const d = await call('GET', '/catalog/driverland'); assert.deepEqual([Object.keys(d.items), d.items.nitro.games], [['nitro'], ['driverland', 'zombieland']], 'nitro is all that DriverLand can use so far, and nobody pretends more'); assert.equal((await call('GET', '/catalog/chess')).status, 404); const p = await player('driverland'); assert.equal((await p.sync({}, [{ id: id(), do: 'buy', item: 'gatling', lv: 1, at: 'atlas', price: 300 }])).no[0].why, 'not_here');
  const r = JSON.parse(S.sql('select games.report()')); assert.equal(r.does_not_add_up, 0); assert.ok(r.players > 20); S.sql('select public.games_api(\'health\', \'{}\')');
});

test('the same moment twice: linking and making an account', async () => {
  const p = await player(), book = id(), claim = { scrap: 900, stats: { kills: 50 }, things: { atlas: { guns: 1 }, store: [['guns', 1]] } }, l = await Promise.all(Array.from({ length: 6 }, () => call('POST', '/link', { book, claim }, p.token))); assert.ok(l.every(r => r.status === 200), l.map(r => r.text).join()); assert.equal(purse(p), 900); assert.equal(+S.sql(`select count(*) from games.things t join games.players p on p.id = t.player where p.code = '${p.id}'`), 2);
  const name = 'Twin ' + ++n, made = await Promise.all(Array.from({ length: 5 }, () => call('POST', '/accounts', { name, password: 'correct horse', game: 'zombieland' }, null, own()))); assert.deepEqual(made.map(r => r.status).sort(), [201, 409, 409, 409, 409]); sums();
});

test('something sold before the list knew it is not lost once the list does', async () => {
  const p = await player('zombieland', { things: { atlas: { ray: 1 }, leon: { ray: 2 } } }), q = await player(); await q.sync({ walker: [2000, 2000] }); let r = await q.sync({}, [{ id: id(), do: 'buy', item: 'ray', lv: 1, at: 'bmw', price: 400 }, { id: id(), do: 'buy', item: 'ray', lv: 2, at: 'bmw', price: 700 }, { id: id(), do: 'move', item: 'ray', lv: 2, from: 'bmw', at: 'atlas', price: 50 }]); assert.equal(r.done.length, 3); assert.equal(r.scrap, 850); assert.ok(!r.known.includes('ray')); assert.equal(r.things.atlas, undefined);
  S.sql(`insert into games.items values ('ray', 'zombieland', 'Ray gun', 'weapon', 'car', '[[400],[700]]', true); select games.adopt('ray'); insert into games.item_games values ('ray', 'zombieland')`); r = await q.sync({}, []); assert.ok(r.known.includes('ray')); assert.deepEqual(r.things.atlas, { ray: 2 }); assert.equal(r.scrap, 850); assert.deepEqual((await p.sync({}, [])).things, { atlas: { ray: 1 }, leon: { ray: 2 }, store: [] }); sums();
});
