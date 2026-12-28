// Used cars from DriverLand's showroom with the account, on two phones.   GAME=/path/to/source (built) node --test used.test.mjs
import { test, before, after } from 'node:test'; import assert from 'node:assert/strict'; import { start } from './stack.mjs'; import { launch, phone } from './device.mjs';
const DIST = (process.env.GAME || '/tmp/w/dl') + '/dist/index.html'; let S, B, one, two, three, p, q, r, sells; const base = { q: 'low', test: { q: 'low', fps: 60 }, seen: { hint: 1 }, weather: 'clear', time: 'day', hands: 2, v: 3, at: 1 };
const OLD = { ...base, km: { nomad: 900, leon: 460, atlas: 300, bmw: 300, mazda: 300, astra: 200, zafira: 200, hauler: 200 }, scrap: 2000, car: 'nomad', sync: { km: { nomad: 900 }, fuel: {}, seen: {} }, gar: { cars: ['nomad'], orders: [], paid: {}, day: '', places: 5 }, job: { xp: 95, done: 14, people: 15, last: [] } };
const me = (n = 'Bali') => JSON.parse(S.sql(`select row_to_json(x) from (select p.scrap, (select jsonb_object_agg(item || '@' || place, paid) from games.things where player = p.id) things, (select sum(amount) from games.ledger where player = p.id) booked, (select count(*) from games.incidents where player = p.id and what <> 'refused') odd from games.players p where name = '${n}') x`));
const sync = x => x.evaluate(async () => { const a = DB.cloud.account; if (a.busyNet) await a.busyNet.catch(() => {}); return [await a.sync({ short: 9000 }), a.error]; }), G = x => x.evaluate(() => [DB.save.scrap, [...DB.save.gar.cars].sort().join(), DB.save.gar.orders.map(o => o.id + (o.paid || '')).sort().join()]), both = async () => { S.sql('delete from games.gates'); for (const x of [p, q, p]) assert.deepEqual(await sync(x), [true, '']); };
const order = (x, id) => x.evaluate(id => { DB.time.sync = async () => true; DB.time.set(DB.time.now()); DB.save.gar.day = ''; return DB.deals.order(id); }, id), cancel = (x, id) => x.evaluate(id => DB.deals.act('cancel', id), id), scrap = (x, id) => x.evaluate(id => { const D = DB.deals; D.act('ask', id); D.asked = 0; D.act('scrap', id); }, id), later = () => Promise.all([p, q].map(x => x.evaluate(() => { DB.time.sync = async () => true; DB.time.set(DB.time.now() + 700 * 60000); DB.delivery(); })));
const all = async (want, note) => { assert.deepEqual([await G(p), await G(q), me().scrap], [want, want, want[0]], note); }, sold = name => t => { if (!sells) return t.skip('this version of the game sells no used cars'); return name(t); };
before(async () => { S = await start({ scrapland: false }); B = await launch(); one = phone(B, S.api, { files: { driverland: JSON.stringify(OLD) } }); two = phone(B, S.api, { name: 'SM-X810' }); three = phone(B, S.api, { name: 'SM-G991B', files: { driverland: JSON.stringify(OLD) } }); [p, q, r] = await Promise.all([one, two, three].map(x => x.start('driverland', DIST)));
  await order(r, 'leon'); sells = (await G(r))[0] === 1300; await p.evaluate(() => DB.cloud.account.register('Bali', 'desert-road-83', 2)); await q.evaluate(() => DB.cloud.account.login('Bali', 'desert-road-83')); }); after(async () => { if (B) await B.close(); if (S) S.stop(); });

test('ordered on one phone, cancelled on the other: paid back in full', sold(async () => {
  assert.equal(await order(p, 'leon'), true); await both(); await all([1300, 'nomad', 'leon700']); assert.deepEqual(me().things, { 'usedleon@leon': 700 }); await cancel(q, 'leon'); await sync(q); await both(); await all([2000, 'nomad', '']); assert.equal(me().things, null);
}));
test('without internet: cancelled on both, paid back once; ordered on both, paid once', sold(async () => {
  await order(p, 'bmw'); await both(); await all([1500, 'nomad', 'bmw500']); one.online = two.online = false; await cancel(p, 'bmw'); await cancel(q, 'bmw'); one.online = two.online = true; await both(); await all([2000, 'nomad', '']);
  one.online = two.online = false; await order(p, 'leon'); await order(q, 'leon'); one.online = two.online = true; await both(); await all([1300, 'nomad', 'leon700']);
}));
test('the same scrap spent twice without internet: the second car does not come', sold(async () => {
  one.online = two.online = false; assert.deepEqual([await order(p, 'atlas'), await order(q, 'mazda')], [true, true]); one.online = two.online = true; await both(); await both(); await all([300, 'nomad', 'atlas1000,leon700']);
}));
test('delivered, scrapped and bought again', sold(async () => {
  await later(); await both(); await all([300, 'atlas,leon,nomad', '']); await scrap(p, 'leon'); await both(); await all([650, 'atlas,nomad', '']); assert.deepEqual(Object.keys(me().things), ['usedatlas@atlas']); await scrap(q, 'atlas'); await sync(q); await both(); await all([1150, 'nomad', '']); await order(q, 'leon'); await sync(q); await both(); await all([450, 'nomad', 'leon700'], 'the full price again'); await cancel(p, 'leon'); await both(); await all([1150, 'nomad', '']);
}));
test('an order from an older version cost nothing and brings nothing back', sold(async () => {
  await p.evaluate(() => { const n = DB.time.now(); DB.save.gar.orders.push({ id: 'astra', from: n, to: n + 6e5, show: 0 }); }); await both(); await all([1150, 'nomad', 'astra']); await cancel(q, 'astra'); await sync(q); await both(); await all([1150, 'nomad', '']);
}));
test('ordered as a guest, then an account, then cancelled: the full price comes back', sold(async () => {
  await r.evaluate(() => DB.cloud.account.register('Guest', 'desert-road-83', 1)); await sync(r); assert.deepEqual([me('Guest').scrap, me('Guest').things], [1300, { 'usedleon@leon': 700 }]); await cancel(r, 'leon'); assert.deepEqual(await sync(r), [true, '']); assert.deepEqual([me('Guest').scrap, (await G(r))[0]], [2000, 2000]);
}));
test('no errors in the game, and the books are right', () => { assert.deepEqual([...one.errors, ...two.errors, ...three.errors], []); for (const n of ['Bali', 'Guest']) if (sells) { assert.equal(me(n).scrap, me(n).booked); assert.equal(me(n).odd, 0); } assert.equal(S.sql('select count(*) from games.audit()').trim(), '0'); });
