// The shared account inside a game. DriverLand, ZombieLand and ScrapLand all carry this same file. It needs no other library and draws nothing.
// The game goes on as before: save.scrap is the number it shows and spends, with and without an account, with and without internet.
// With an account this file also notes what happened (in save.acct), tells the server when it can, and puts the server's answer into the save:
//
//   save.scrap = what the server confirmed + what was earned since then - what was spent since then
//
// The game brings a "host", described at the constructor. How to build it in is written in docs/INTEGRATION.md.
export const VERSION = '1.0.0';
export const HOME = 'https://cncvzoekquuegkclkbtg.supabase.co/functions/v1/games/v1';
const MIN = 60e3, DAY = 864e5, EVERY = 5 * MIN, CLOUD = 10 * MIN; // while something is waiting the server hears of it this often. The game's own progress goes up less often, and always when the app is put away
const obj = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {}, copy = o => JSON.parse(JSON.stringify(o)), whole = v => Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
const uuid = () => { const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; const h = Array.from(b, v => v.toString(16).padStart(2, '0')).join(''); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`; };
const canon = v => v && typeof v === 'object' ? Array.isArray(v) ? `[${v.map(canon)}]` : `{${Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canon(v[k]))}}` : JSON.stringify(v === undefined ? null : v); // the same text for the same content, whatever the order
const hash = v => { const t = canon(v); let h = 7; for (let i = 0; i < t.length; i++) h = Math.imul(h, 31) + t.charCodeAt(i) | 0; return t.length + '.' + (h >>> 0).toString(36); };
const phoneName = () => { const n = typeof navigator === 'undefined' ? '' : navigator.userAgent || '', m = /Android [\d.]+; ([^;)]+?)(?: Build\/[^;)]*)?[;)]/.exec(n); return m && m[1] !== 'K' ? m[1].trim() : /Android/.test(n) ? 'Android phone' : 'Browser'; }; // as the list of signed-in devices shows it
const costOf = o => o.do === 'sell' ? -o.price : o.price;
const isId = v => typeof v === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
function clean(a) { // save.acct comes out of a file, so nothing in it is trusted: a damaged part must not stop the game
  a = obj(a); if (typeof a.id !== 'string' || !isId(a.book)) return null; if (!isId(a.next)) a.next = null;
  for (const f of ['n', 'ok']) { const q = {}; for (const [k, v] of Object.entries(obj(a[f]))) if (Array.isArray(v) && Number.isFinite(v[0]) && Number.isFinite(v[1])) q[k] = v; a[f] = q; }
  for (const f of ['top', 'km0', 't', 'things', 'sum']) a[f] = obj(a[f]); a.ops = (Array.isArray(a.ops) ? a.ops : []).filter(o => isId(obj(o).id) && Number.isFinite(o.price)); a.known = Array.isArray(a.known) ? a.known : []; a.scrap = whole(a.scrap); a.v = whole(a.v); return a;
}

/* ---------- things: {"atlas": {"gatling": 2}, "*": {"diamond": 1}, "store": [["guns", 1]]} ---------- */
export function put(things, o) { // what one purchase, move or sale does to them. The server does the same in games.trade
  const t = copy(obj(things)), store = t.store = Array.isArray(t.store) ? t.store : [], at = o.at || '*';
  const take = (from, item, lv) => { // -> its level, 0 when it is not there
    if (from === 'store') { const i = store.findIndex(q => q[0] === item && q[1] === lv); return i < 0 ? 0 : store.splice(i, 1)[0][1]; }
    const n = t[from] && t[from][item] || 0; if (n) { delete t[from][item]; if (!Object.keys(t[from]).length) delete t[from]; } return n;
  };
  if (o.do === 'buy') t[at] = { ...t[at], [o.item]: Math.max(o.lv, t[at] && t[at][o.item] || 0) };
  else if (o.do === 'sell') take(at, o.item, o.lv);
  else if (o.do === 'move') { const n = take(o.from, o.item, o.lv); if (n && at === 'store') store.push([o.item, n]); else if (n) { const had = take(at, o.item, 0); if (had) store.push([o.item, had]); t[at] = { ...t[at], [o.item]: n }; } }
  return t;
}
const tidy = t => canon([Object.keys(t).filter(k => k !== 'store' && Object.keys(t[k]).length).sort().map(k => [k, t[k]]), (t.store || []).map(q => q.join(' ')).sort()]);

export class Account {
  /* host, what the game brings:
       game        'driverland', 'zombieland' or 'scrapland'.  device: a name for this phone, if the game knows a better one than the browser
       save        the game's save, the living object, with the fields scrap, acct: null and was: null.  persist() writes it to the disk
       km()        metres driven in this game on this device, by car: {leon: 120500}. A counter that only grows
       top()       records: {best: 22} or {'top:leon': 231}
       claim(save) what is in a save from before the account, this one or a backup: {scrap, stats, km, things}
       totals(o)   {km: {leon: 250000}, own: {leon: 180000}, stats: {kills: 812}}, the sums of all devices, km in all games and own in this one. The game raises its odometers and counters to them, never lowers them
       apply(things, known)  puts the account's things into the save. Only what is in "known" is the account's business
       pack()      the rest of the progress, in pieces: {'look:leon': {...}, level: 12}.  unpack(pieces) takes over the ones that are newer on another device; null means it is gone
       best        for pieces where the better one counts and not the newer one: {level: Math.max}. Also by the word before the colon. It gives undefined when neither is better: then the newer one counts
       swap(save)  replaces the whole progress with another save, or with a fresh start when it is null
       busy()      true while a run or a drive is on: then only the scrap changes.  playing(): true while time counts
       other()     the save of another of our games on this phone, or null; or others(), a list of them, when the app can read more than one.  blind: true when it cannot give the save of every one of them: then the server is asked who comes by ship
       say(text)   a short message.  changed(): something to show has changed */
  constructor(host, { home = HOME, box = window.localStorage, web = (...a) => fetch(...a), now = Date.now } = {}) {
    Object.assign(this, { host, home, web, now, token: '', lost: null, half: null, docking: null, guest: null, late: false, seen: false, busyNet: null, fails: 0, next: 0, told: 0, wake: 0, seconds: 0, error: '', code: '' }); if (host.save.acct) host.save.acct = clean(host.save.acct);
    this.box = { get: k => { try { return JSON.parse(box.getItem('mb.' + k)); } catch (e) { return null; } }, set: (k, v) => { try { if (v === null) box.removeItem('mb.' + k); else box.setItem('mb.' + k, JSON.stringify(v)); } catch (e) {} } }; // the key and the put-aside saves are kept apart from the save, so that no backup file holds them
    const k = this.box.get('key.' + host.game); if (k && k.token) { if (!this.my) this.lost = k; else if (k.id === this.my.id) this.token = k.token; } this.show();
  }
  get my() { const a = this.host.save.acct; return a && a.id && a.book ? a : null; } // null: a guest
  get on() { return !!(this.my && this.token); }
  get state() { return this.my ? this.token ? 'in' : 'out' : this.half ? 'half' : 'guest'; } // out: has to sign in again, nothing is lost. half: signed in, but the server has not seen this game's progress yet
  get waiting() { const a = this.my; return a ? a.ops.length + Object.keys(a.n).filter(k => k !== 'play' && this.open(a, k)).length : 0; } // how many things the server does not know yet
  open(a, k) { return a.n[k][0] > (a.ok[k] ? a.ok[k][0] : 0); }

  /* ================= what the game reports ================= */
  earn(kind, scrap = 0, n = 1) { const s = this.host.save, a = this.my; s.scrap = (s.scrap || 0) + scrap; if (a) { const q = a.n[kind] || (a.n[kind] = [0, 0]); q[0] += n; q[1] += scrap; } }
  buy(item, { lv = 1, at = '*', price }) { return this.pay({ do: 'buy', item, lv, at, price }); } // for good
  spend(item, price) { return this.pay({ do: 'spend', item, price }); }                           // used up at once
  move(item, { lv = 1, from, at, price = 0 }) { return this.pay({ do: 'move', item, lv, from, at, price }); } // onto another car, or into the store
  sell(item, { lv = 1, at, price }) { return this.pay({ do: 'sell', item, lv, at, price }); }
  pay(o) { const s = this.host.save, c = costOf(o); if (c > (s.scrap || 0)) return false; s.scrap = (s.scrap || 0) - c; if (this.my) { this.my.ops.push({ id: uuid(), ...o }); this.soon(4000); } return true; }
  count() { // kilometres and time go into the book just before it is sent
    const a = this.my; for (const [car, m] of Object.entries(obj(this.host.km()))) { const d = whole(m - (a.km0[car] || 0)), k = 'km:' + car; if (d > (a.n[k] ? a.n[k][0] : 0)) a.n[k] = [d, 0]; }
    if (this.seconds >= 1) { const q = a.n.play || (a.n.play = [0, 0]); q[0] += Math.floor(this.seconds); this.seconds %= 1; }
  }
  rebase() { const a = this.my, km = obj(this.host.km()); a.km0 = {}; for (const car in km) a.km0[car] = km[car] - (a.n['km:' + car] ? a.n['km:' + car][0] : 0); } // from here on only what is driven now is new

  /* ================= what the game sees ================= */
  others() { const h = this.host; return (h.others ? h.others() : [h.other && h.other()]).map(s => obj(obj(s).acct)); } // the accounts in the saves of our other games on this phone, as far as the app can read them
  mates() { const a = this.my; return a ? this.others().map(clean).filter(o => o && o.id === a.id) : []; } // those that are signed in to the same account: what they earned without internet counts here too
  purse() {
    const all = [this.my, ...this.mates()], since = q => { let s = 0; for (const k in q.n) s += Math.max(0, q.n[k][1] - (q.ok[k] ? q.ok[k][1] : 0)); for (const x of q.ops) s -= costOf(x); return s; };
    return Math.max(0, Math.floor(all.reduce((b, o) => o.v > b.v ? o : b).scrap + all.reduce((n, o) => n + since(o), 0))); // the newest word of the server, and what it has not heard yet
  }
  things() { return this.my.ops.reduce(put, this.my.things); }
  show() { // puts the account into the save: the scrap at once, the rest when no run is on
    const a = this.my, { host } = this; if (!a) return; host.save.scrap = this.purse(); if (host.busy()) { this.late = true; return; } this.late = false; const known = Object.keys(a.t).length > 0; if (known) this.stamp();
    if (host.totals) { this.count(); host.totals({ km: obj(a.sum.km), own: obj(a.sum.own), stats: obj(a.sum.stats) }); this.rebase(); } const t = this.things(), k = tidy(t); if (k !== a.shown) { a.shown = k; host.apply(t, a.known); }
    if (known) this.stamp(true);
  }
  bare() { const s = this.host.save, a = this.my; return { ...s, acct: undefined, was: a ? { id: a.id, scrap: s.scrap, things: this.things() } : s.was || undefined }; } // the save for a backup file: complete, but without the account
  replace(run, backup = null) { // the game opens a backup, or without one starts from the beginning: it does that inside run(). Scrap, things and sums belong to the account and stay. A backup brings along what the account does not have yet
    const a = this.my, s = this.host.save; if (!a) { const r = run(); s.acct = null; return r; } this.count(); const r = run(); if (backup) a.claim = this.claim(a.id, backup); else a.era = (a.era || 0) + 1; s.acct = a; s.was = null; this.rebase(); a.shown = ''; this.show(); this.host.persist(); this.soon(1000); return r;
  }

  /* ================= talking to the server ================= */
  async call(method, path, body, { free, short } = {}) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), short || 15000), text = body === undefined ? undefined : JSON.stringify(body); let r, a = null;
    try { r = await this.web(this.home + path, { method, signal: stop.signal, keepalive: typeof document !== 'undefined' && document.hidden && (text || '').length < 6e4, headers: { ...text === undefined ? {} : { 'Content-Type': 'application/json' }, ...free ? {} : { Authorization: 'Bearer ' + this.token } }, body: text }); a = await r.json(); }
    catch (e) { const x = new Error('No connection to the server.'); x.code = 'offline'; throw x; } finally { clearTimeout(t); }
    if (r.ok && a) return a; if (r.status === 402 || !a || !a.error) a = null; // not from our server: the place where it runs has closed for a while, for example because its free month is used up
    const x = new Error(a && a.message || 'The server has a problem. Nothing is lost, try again later.'); x.code = a ? a.error : 'server'; x.info = a || {}; if (x.code === 'signed_out' && !free) this.dropped(); throw x;
  }
  dropped() { this.token = ''; this.box.set('key.' + this.host.game, null); this.host.changed(); } // the account stays in the save, with everything that is still waiting
  later(ms, f) { clearTimeout(this.wake); this.wake = setTimeout(f, ms); if (this.wake && this.wake.unref) this.wake.unref(); }
  soon(ms = 0) { if (this.on) this.later(ms, () => this.sync()); }

  async sync({ short } = {}) { // -> true when the server has heard everything
    if (!this.on) return false; if (this.busyNet) return this.busyNet.then(() => this.waiting || short ? this.sync({ short }) : true, () => false); // short = now, with the save: the one under way may have left the save out
    this.busyNet = this.exchange(short); this.host.changed(); try { await this.busyNet; this.fails = 0; this.error = this.code = ''; this.next = this.now() + EVERY; return !this.waiting; }
    catch (e) { this.error = e.message; this.code = e.code || 'bug'; this.next = this.now() + Math.min(10 * MIN, e.info && e.info.wait ? e.info.wait * 1000 : 15e3 * 2 ** this.fails++); return false; } finally { this.busyNet = null; this.host.changed(); }
  }
  async exchange(short, again) {
    const a = this.my, { host } = this, all = !this.seen, n = {}; this.count(); this.stamp(); for (const k in a.n) if (all || this.open(a, k)) n[k] = [...a.n[k]]; // everything the first time, so that an old copy of the save shows at once
    const ops = a.ops.slice(0, 60).map(o => ({ ...o })), top = obj(host.top && host.top()), news = Object.keys(top).some(k => top[k] !== a.top[k]); host.persist(); // first onto the disk, then to the server
    let r; try { r = await this.call('POST', '/sync', { book: a.book, n, ops, ...all ? { all } : {}, ...news ? { top } : {} }, { short }); } catch (e) { if (e.code !== 'unknown_book' || this.my !== a || again) throw e; await this.newBook(true); return this.exchange(short, true); }
    if (this.my !== a) return; /* signed out meanwhile */ this.seen = true; if (news) a.top = copy(top); this.take(r, ops); const old = Object.keys(obj(r.n)).some(k => r.n[k][0] > (a.n[k] ? a.n[k][0] : 0)); // the server knows more than this save: it is an old copy
    if ((old || a.claim) && !again) { await this.newBook(!old); return this.exchange(short, true); } if (a.ops.length && r.done.length) return this.exchange(short, again);
    await this.cloud(short); if (this.my === a) await this.yard(); if (this.my === a) await this.pass();
  }
  take(r, sent = []) { // the server's answer into the save
    const a = this.my, { host } = this, no = new Map((r.no || []).map(x => [x.id, x])), done = new Set(r.done || []), back = a.ops.filter(o => no.has(o.id)); a.ops = a.ops.filter(o => !done.has(o.id) && !no.has(o.id)); for (const k in obj(r.n)) a.ok[k] = r.n[k];
    Object.assign(a, { name: r.name, avatar: r.avatar, since: r.since, v: r.v, scrap: r.scrap, things: r.things, known: r.known, m: r.km, sum: { km: r.cars, own: r.own, stats: r.stats }, goals: r.goals, held: r.held || 0, at: this.now(), skew: (r.now || this.now()) - this.now() }); if (r.save) a.cloud = { ...r.save }; a.there = whole(r.garage); this.show(); host.persist();
    if (back.length) { if (host.back) host.back(back.map(o => ({ ...o, why: no.get(o.id).why }))); host.say(this.sorry(no.get(back[0].id).why, back.length)); } for (const g of (r.new || []).slice(0, 1)) host.say(`Achievement: ${g.title}`); host.changed();
  }
  sorry(why, n) { return ({ short: 'Taken back: the scrap was already spent on another device.', owned: 'You already have this on another device. Your scrap is back.', price: 'The price has changed. Your scrap is back.', not_there: 'This was already done on another device.' }[why] || 'This purchase could not be booked. Your scrap is back.') + (n > 1 ? ` The same for ${n - 1} more.` : ''); }
  async newBook(keep) { // goes on counting in a new book. keep: what is still waiting in the old one moves over
    const a = this.my, book = a.next = a.next || uuid(), claim = a.claim || null; this.host.persist(); const r = await this.call('POST', '/link', { book, claim, ...claim ? { backup: true } : {} }); if (this.my !== a) return; this.count(); const n = {}; if (keep) for (const k in a.n) if (this.open(a, k)) n[k] = a.ok[k] ? [a.n[k][0] - a.ok[k][0], a.n[k][1] - a.ok[k][1]] : a.n[k];
    Object.assign(a, { book, next: null, claim: null, n, ok: {}, top: {} }); this.rebase(); this.take(r); if (r.brought && r.brought.scrap) this.host.say(`The backup brought ${r.brought.scrap} scrap.`);
  }

  /* ---------- the game's own progress in the cloud: pieces, each with the time it last changed, by the server's clock ---------- */
  stamp(ours) { // 0: from before the account. ours: what the account itself has just changed is no news from the player and keeps its time
    const a = this.my, first = !Object.keys(a.t).length, o = obj(this.host.pack()), at = Math.round(this.now() + (a.skew || 0)); for (const k of new Set([...Object.keys(o), ...Object.keys(a.t)])) { const h = hash(o[k]), m = a.t[k]; if (!m || m[0] !== h) a.t[k] = [h, ours ? m ? m[1] : 0 : first ? 0 : at]; } return o;
  }
  parcel() { const a = this.my, o = this.stamp(), data = { era: a.era || 0, d: {} }; for (const k in a.t) data.d[k] = [a.t[k][1], o[k] === undefined ? null : o[k]]; return [data, hash(data)]; } // all pieces as they go up, and a short sign that tells whether anything has changed
  async cloud(short) {
    const a = this.my, { host } = this, c = a.cloud, now = this.now(); let there = null; if (c && c.rev > (a.rev || 0)) {
      if (host.busy()) return; const s = await this.call('GET', '/save'); if (this.my !== a || host.busy()) return; there = obj(s.data); const news = this.merge(there); a.rev = s.rev; a.sent = ''; host.persist(); host.changed(); if (news && s.device && Math.abs(now - this.told) > MIN) { this.told = now; host.say(`Your progress from ${s.device} is here.`); }
    }
    const [data, key] = this.parcel(); if (there && !this.more(data, there)) a.sent = key; if (key === a.sent || JSON.stringify(data).length > 390000 || !short && a.sent && Math.abs(now - (a.sentAt || 0)) < CLOUD) return;
    try { const r = await this.call('PUT', '/save', { base: a.rev || 0, data }, { short }); if (this.my !== a) return; Object.assign(a, { rev: r.rev, sent: key, sentAt: now, cloud: null }); host.persist(); }
    catch (e) { if (e.code !== 'newer_save' || this.my !== a) throw e; a.cloud = e.info.save; if (!short && !host.busy()) return this.cloud(short); } // another device was faster: first take that in, then send both together
  }
  pick(k, at, a, bt, b) { // two versions of a piece, a from the time at and b from bt: which one counts. The better one, else the newer one. At the same time the fuller one, because an older version of the game drops what it does not know; and of two from before the account the one the account has already
    const { best } = this.host, f = best && (best[k] || best[k.split(':')[0]]), x = f && a !== null && b !== null ? f(a, b) : undefined; if (x !== undefined) return x; if (at !== bt) return at > bt ? a : b; if (a === null || b === null || !at) return b === null ? a : b;
    const p = canon(a), q = canon(b); return (p.length - q.length || (p > q ? 1 : -1)) > 0 ? a : b;
  }
  more(ours, there) { // does anything here count more than what the server has? If not, nothing is sent: two devices would answer each other for ever
    const s = obj(there.d); return ours.era > whole(there.era) || Object.entries(ours.d).some(([k, [at, v]]) => { const q = Array.isArray(s[k]) ? s[k] : [-1, null], w = q[1] === undefined ? null : q[1]; return hash(v) !== hash(w) && hash(this.pick(k, at, v, q[0] < 0 ? -1 : whole(q[0]), w)) !== hash(w); });
  }
  merge(s) { // -> true when something was new
    const a = this.my, { host } = this, era = whole(s.era), limit = Math.round(this.now() + (a.skew || 0)); if (era < (a.era || 0)) return false; this.count(); // era counts how often the player started over: that is not undone by an older save
    if (era > (a.era || 0)) { host.swap(null); host.save.acct = a; a.era = era; a.t = {}; } const o = this.stamp(), out = {};
    for (const [k, q] of Object.entries(obj(s.d))) {
      if (!Array.isArray(q)) continue; const at = Math.min(whole(q[0]), limit), v = q[1] === undefined ? null : q[1], h = hash(v), m = a.t[k], mine = o[k] === undefined ? null : o[k]; if (m && m[0] === h) { m[1] = Math.max(m[1], at); continue; }
      const x = this.pick(k, m ? m[1] : -1, mine, at, v); if (m && hash(x) === m[0]) continue; out[k] = x; a.t[k] = [hash(x), hash(x) === h ? at : limit];
    }
    const news = Object.keys(out); if (news.length) { host.unpack(out); const now = obj(host.pack()); for (const k of news) a.t[k][0] = hash(now[k]); } this.rebase(); a.shown = ''; this.show(); return news.length > 0;
  }

  /* ---------- another of our games on this phone ---------- */
  async yard() { // the player's cars stand in DriverLand. Every other game hears with each answer whether something changed there, and fetches it only then. It also stays for the time without internet
    const a = this.my; if (!(a.there > whole(obj(a.garage).rev))) return; const r = await this.call('GET', '/garage'); if (this.my !== a) return; a.garage = { rev: whole(r.rev), d: obj(r.d) }; this.host.persist(); this.host.changed();
  }
  get garage() { const a = this.my; return a && a.garage && Object.keys(obj(a.garage.d)).length ? a.garage.d : null; } // {'gar:leon': [time, 1], 'order:bmw': [time, {from, to}], 'look:leon': [time, {...}], own1: [time, {...}]}, null for what is gone. null: the account knows of no garage
  async pass() { // a ticket in the save: each of the other games finds it there and can sign in once with one tap. A new one after every start, because they may have used the old one. Backups leave it out
    const a = this.my; if (this.passed === a && a.pass && a.pass.until > this.now() + 3 * DAY) return; const r = await this.call('POST', '/sessions/ticket', {}); if (this.my !== a) return; a.pass = { t: r.ticket, until: Date.parse(r.expires) }; this.passed = a; this.host.persist();
  }
  passes() { const a = this.my, l = this.on ? [] : this.others().filter(o => o.pass && o.pass.until > this.now() && (!a || a.id === o.id)); return l.filter(o => o.id === l[0].id); }
  offer() { const o = this.passes()[0]; return o ? { name: o.name, avatar: o.avatar, id: o.id } : null; } // somebody is signed in over there

  /* ---------- by ship to another of our games. The car stays in its garage in DriverLand: the ticket only says that it comes along ---------- */
  async sail(to, car = null, load = {}) { // just before the other game opens -> {ok, car: what it is called over there or null, why}. It never throws and answers within some seconds, because the ship leaves in any case
    const a = this.my, no = why => ({ ok: false, car: null, why }); if (a && a.trip) { a.trip = null; this.host.persist(); } if (!this.on) return no(a ? 'signed_out' : 'guest'); let t;
    const go = async () => {
      const ask = () => this.call('POST', '/journeys', { to, car, load: JSON.stringify(load).length < 3900 ? load : {} }, { short: 6000 }), up = this.sync({ short: 4000 }); let r = await ask(); if (r.why === 'not_yours') { await up; r = await ask(); } // one question is quick, also on a slow line. Only a car that is newer than the save on the server has to wait for the save
      if (this.my === a) { a.trip = { t: r.ticket, from: this.host.game, to, until: Date.parse(r.until) }; this.host.persist(); } return { ok: true, car: r.car || null, why: r.why || '' }; // the other game finds the ticket in this save. Without its own sign-in to the same account it is worth nothing
    };
    try { return await Promise.race([go(), new Promise(f => { t = setTimeout(f, 6000, no('offline')); })]); } catch (e) { return no(e.code || 'server'); } finally { clearTimeout(t); }
  }
  arrive() { return this.docking = this.docking || this.dock().catch(() => {}).then(() => { this.docking = null; }); } // looks for somebody who came by ship. A ticket is short, so this happens as soon as the game is in front, also in the middle of a run. landing() tells the game
  async dock() {
    const { host, box } = this, k = 'trip.' + host.game, done = [].concat(box.get(k) || []); let { t, from, until } = this.others().map(o => obj(o.trip)).find(r => r.to === host.game && r.t && typeof r.t === 'string' && !done.includes(r.t)) || {};
    if (!t) { if (!host.blind || !this.on || Math.abs(this.now() - (this.asked || 0)) < 1e4) return; this.asked = this.now(); t = ''; } // no ticket. Somebody may have come from a game whose save cannot be read from here: the server knows
    if (!this.on) { if (until > this.now() && this.hint !== t) { this.hint = t; this.guest = { from, car: null, load: {}, why: 'guest', at: this.now() }; } return; } // signed in only over there. The ticket waits
    const a = this.my; let r; try { r = await this.call('POST', '/journeys/land', { ticket: t }, { short: 8000 }); } catch (e) { if (['offline', 'server', 'too_many', 'signed_out'].includes(e.code)) return; r = e.code === 'other_player' ? { why: e.code } : null; } // without internet it tries again the next time
    if (t) box.set(k, [t, ...done].slice(0, 4)); if (!r || this.my !== a) return; a.land = { from: r.from || from, car: r.car || null, load: obj(r.load), why: r.why || '', at: this.now() }; host.persist();
  }
  async landing() { // when the game can take somebody in -> null, or once {from, car, load, why}. It may be asked often: without a new ticket nothing is sent
    await this.arrive(); const a = this.my, l = a && a.land || this.guest; this.guest = null; if (a && a.land) { a.land = null; this.host.persist(); } return l && Math.abs(this.now() - l.at) < DAY ? l : null;
  }

  /* ================= signing in and out ================= */
  who(b) { return { ...b, game: this.host.game, device: this.host.device || phoneName() }; }
  async register(name, password, avatar = 0) { const r = await this.call('POST', '/accounts', this.who({ name, password, avatar }), { free: true }); this.recovery = r.recovery; /* shown once, whatever happens next */ return this.enter(r); }
  async login(name, password) { return this.enter(await this.call('POST', '/sessions', this.who({ name, password }), { free: true })); }
  async recover(name, code, password) { const r = await this.call('POST', '/sessions/recover', this.who({ name, code, password }), { free: true }); this.recovery = r.recovery; return this.enter(r); }
  async join() { let x = new Error('Please sign in with your password.'); for (const o of this.passes()) try { return await this.enter(await this.call('POST', '/sessions/redeem', this.who({ ticket: o.pass.t }), { free: true })); } catch (e) { if (e.code !== 'ticket_used') throw e; x = e; } throw x; } // each game lets the others in once. When one ticket is used up, the next game may have another
  async enter(r) {
    const { host, box } = this, s = host.save, g = host.game; box.set('key.' + g, { id: r.id, token: r.token }); Object.assign(this, { token: r.token, lost: null, half: null, fails: 0, next: 0, seen: false });
    if (this.my && this.my.id !== r.id) { box.set(`kept.${g}.${this.my.id}`, copy(s)); host.swap(box.get('guest.' + g)); s.acct = null; } // somebody else was signed in here
    if (!this.my) { const old = box.get(`kept.${g}.${r.id}`), a = old && clean(old.acct); box.set('guest.' + g, { ...copy(s), acct: null }); if (a && a.id === r.id) { host.swap(old); s.acct = a; } } // signed in here before: go on where it stopped, with everything that was still waiting
    if (this.my) { this.my.shown = ''; this.show(); host.persist(); await this.sync(); host.changed(); return r; }
    this.half = clean({ id: r.id, name: r.name, avatar: r.avatar, since: r.since, book: uuid(), rev: 0 }); await this.link(); return r;
  }
  async link() { // the first time on this device. Until the server has answered the game stays a guest's, and it tries again
    const a = this.half, s = this.host.save; if (!a || !this.token) return; const claim = this.claim(a.id), had = s.scrap || 0; let l; a.km0 = copy(obj(this.host.km()));
    try { l = await this.call('POST', '/link', { book: a.book, claim }); } catch (e) { if (this.half !== a) return; this.error = e.message; if (e.code === 'signed_out') this.half = null; else this.later(20e3, () => this.link()); this.host.changed(); return; }
    if (this.half !== a) return; this.half = null; this.error = ''; const more = (s.scrap || 0) - had; s.acct = a; s.was = null; this.stamp(); this.take(l); this.brought = l.brought || null; if (more > 0) this.earn('other', more); /* earned while the server was thinking */ await this.sync(); this.host.changed();
  }
  claim(id, s = this.host.save) { // a save that came out of this same account, by way of a backup, brings only what is new since then: the account has the rest already
    const c = obj(this.host.claim(s)), w = obj(s.was); if (!w.id || w.id !== id) return c; const T = {}, W = obj(w.things), left = (W.store || []).map(String);
    for (const [at, l] of Object.entries(obj(c.things))) if (at === 'store') T.store = l.filter(q => { const i = left.indexOf(String(q)); if (i >= 0) left.splice(i, 1); return i < 0; }); else for (const [k, n] of Object.entries(l)) if (n > (obj(W[at])[k] || 0)) T[at] = { ...T[at], [k]: n };
    return { scrap: Math.max(0, (c.scrap || 0) - (w.scrap || 0)), things: T };
  }
  async leave() { // signs out. The account's progress stays in the cloud and on this device, and the one from before the account comes back
    const { host, box } = this, s = host.save, g = host.game, a = this.my; if (!a) return; if (this.token) { await this.sync({ short: 8000 }); try { await this.call('DELETE', '/sessions/this', undefined, { short: 6000 }); } catch (e) {} }
    clearTimeout(this.wake); a.pass = null; box.set(`kept.${g}.${a.id}`, copy(s)); box.set('key.' + g, null); this.token = ''; s.acct = null; host.swap(box.get('guest.' + g)); s.acct = null; host.persist(); host.changed();
  }
  forget() { const s = this.host.save; if (!this.my) return; s.was = this.bare().was; s.acct = null; clearTimeout(this.wake); this.token = ''; this.box.set('key.' + this.host.game, null); this.host.persist(); this.host.changed(); } // goes on without the account, with everything that is here
  async erase(password) { const a = this.my; await this.call('POST', '/me/delete', { password }); this.box.set(`kept.${this.host.game}.${a.id}`, null); this.forget(); this.host.save.was = null; this.host.persist(); } // the account is gone, the progress on this device stays

  me() { return this.call('GET', '/me'); }
  history(before = 0) { return this.call('GET', `/me/history?limit=30&before=${before}`).then(r => r.history); }
  devices() { return this.call('GET', '/sessions').then(r => r.sessions); }
  end(id) { return this.call('DELETE', '/sessions/' + id); }
  password(password, next) { return this.call('PUT', '/me/password', { password, next }); }
  newCode(password) { return this.call('POST', '/me/recovery', { password }).then(r => r.recovery); }
  profile(b) { return this.call('PATCH', '/me', b).then(r => { if (this.my) { this.my.name = r.name; this.my.avatar = r.avatar; this.host.persist(); this.host.changed(); } return r; }); }

  /* ================= by itself ================= */
  async find() { // signed in, but the save knows nothing of it: the last start ended too early, or the save was replaced. Link it again
    const k = this.lost; if (!k || this.my || this.token) return; this.token = k.token; try { const m = await this.me(); await this.enter({ ...m, token: k.token }); } catch (e) { this.token = ''; if (e.code === 'signed_out') this.lost = null; }
  }
  start() { // once, when the game is up
    let last = this.now(); const D = document, tick = () => {
      const t = this.now(), d = Math.max(0, Math.min(20, (t - last) / 1000)); last = t; if (D.hidden) return; if (this.lost && t >= this.next) { this.next = t + EVERY; this.find(); } if (!this.my) return;
      if (this.host.playing()) this.seconds += d; if (this.late && !this.host.busy()) { this.show(); this.host.persist(); } if (this.next - t > 15 * MIN) this.next = t; /* somebody changed the clock */
      if (this.on && t >= this.next && (this.waiting || this.seconds > 120 || Math.abs(t - (this.my.at || 0)) > 12 * EVERY)) this.sync();
    };
    this.timer = setInterval(tick, 5000); window.addEventListener('online', () => { this.next = 0; this.soon(1000); });
    D.addEventListener('visibilitychange', () => { if (!this.on) return; if (D.hidden) { if (this.waiting || this.seconds > 20 || this.parcel()[1] !== this.my.sent) this.sync({ short: 8000 }); } else { this.show(); this.arrive(); if (Math.abs(this.now() - (this.my.at || 0)) > MIN) this.soon(1500); } });
    if (this.on) { this.soon(2500); this.arrive(); } else tick();
  }
}
