// ZombieLand and the account that our three games share: what goes up, what comes down, and where it stands in the progress file.
// account.js and sheet.js are the same two files in every game and are not changed here. What this file needs of the game comes in as h, see main.js.
import { Account } from './account.js';
import { Sheet } from './sheet.js';
import { EARN, EMPTY, gearOf } from './arms.js';
import { cleanRounds, cleanTips, special, kinds } from './rounds.js';
import { nameOf } from './garage.js';
import { CARS } from 'driverbro/cars.js';
const LOOK = { bg: '#0b1215', ink: '#f1ead9', dim: '#a9ae9f', hot: '#ff7b2e', on: '#1a0d04', plain: '#26343a', field: '#1b2529', line: '#3a4a50', round: '0px', cut: 'polygon(0 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%)', font: '600 18px/1.3 "Saira Condensed",sans-serif', head: '"Saira Stencil One",sans-serif' };
const EACH = { ...EARN, helped: EARN.saved, level: 0, xxl: 0, eater: 0, spare: 100, wave: 10, won: 500 }; // scrap for one of each kind, the same as in the server's list; 0: it differs each time. A new amount here needs one there first, or the account pays the old one
const ROOF = { lamp: 'blamp', bags: 'bbags', mg: 'smg', gat: 'sgat' }, ONCE = ['ak', 'belt', 'rbig', 'pumps', 'rockets'], ROCKETS = 12, TIPS = kinds.filter(special), SUMS = ['kills', 'saved', 'runs', 'won', 'best'], CAR = /^[a-z0-9]{2,20}$/;
const num = v => Number.isFinite(+v) && v > 0 ? Math.floor(v) : 0, obj = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {}, higher = (a, b) => { const x = num(a && a.level), y = num(b && b.level); return x === y ? undefined : y > x ? b : a; }; // undefined: neither is better, so the newer one counts

export function connect(h) { // h: { save, persist(), busy(), playing(), other() DriverLand's save, again() draw the garage new, aside() leave a paused run, restore(s), wipe(), toast(t), changed() }
  const { save } = h;
  const host = {
    game: 'zombieland', save, persist: h.persist, busy: h.busy, playing: h.playing, other: h.other, say: t => h.toast(t),
    km() { const o = {}; for (const [n, km] of Object.entries(save.sync.km)) if (CAR.test(n.replace(/:[a-z0-9]{4,12}$/, ''))) o[n] = Math.floor(km * 1000); return o; },
    top: () => save.best > 0 ? { best: save.best } : {},
    claim(s) { // also from a save of long ago, which has none of the newer fields
      const c = { scrap: s.scrap >= 0 ? s.scrap : Math.min(300, num(s.kills) + num(s.saved) * EARN.saved), stats: {}, km: {}, things: {} }, all = {}, b = obj(s.base); for (const k of SUMS) if (num(s[k])) c.stats[k] = num(s[k]); for (const [n, km] of Object.entries(obj(obj(s.sync).km))) if (num(km * 1000)) c.km[n] = num(km * 1000);
      for (const id of Object.keys(obj(s.gear))) { const g = gearOf(s, id), l = Object.entries(g).filter(q => q[1] > 0); if (CAR.test(id) && l.length) c.things[id] = Object.fromEntries(l); }
      if (s.diamond) all.diamond = 1; if (num(s.magnet)) all.magnet = Math.min(2, num(s.magnet)); if (obj(s.rocket).own) all.rpg = 1; for (const k in cleanTips(s.tips, cleanRounds(s.rounds), s.load)) all['r' + k] = 1; for (const k in ROOF) if (num(+b[k])) all[ROOF[k]] = Math.min(k === 'mg' || k === 'gat' ? 4 : 1, num(+b[k])); if (Object.keys(all).length) c.things['*'] = all;
      const store = (Array.isArray(s.store) ? s.store : []).filter(o => o && o.k in EMPTY).map(o => [o.k, num(o.n) || 1]); if (store.length) c.things.store = store; return c;
    },
    totals({ stats }) { for (const k of SUMS) if (stats[k] > save[k]) save[k] = stats[k]; }, // the sums of all devices. Vehicles open with them. Kilometres are only shown, see km() below: DriverLand counts them on its own odometer
    apply(things, known) {
      const mine = k => known.includes(k), now = () => JSON.stringify([save.gear, save.store, save.diamond, save.magnet, save.tips, save.base, !!obj(save.rocket).own]), was = now(), all = obj(things['*']), gear = {}, tips = {}, store = [], want = (things.store || []).map(q => [...q]), fuel = { ...save.fuel2 };
      for (const id of new Set([...Object.keys(save.gear), ...Object.keys(things)])) { if (!CAR.test(id) || id === 'store') continue; const g = gearOf(save, id), t = obj(things[id]); let any = id in save.gear; for (const k in g) if (mine(k)) { const n = t[k] || 0; if (k === 'tank' && n && !g[k]) fuel[id] = 1; g[k] = n; if (n) any = true; } if (any) gear[id] = g; }
      for (const o of save.store) { const i = mine(o.k) ? want.findIndex(q => q[0] === o.k && q[1] === o.n) : -1; if (i >= 0) want.splice(i, 1); if (i >= 0 || !mine(o.k)) store.push(o); } for (const [k, n] of want) store.push({ k, n, f: k === 'tank' ? 1 : 0 }); // what lies there keeps its fuel
      for (const k of TIPS) if (mine('r' + k) ? all['r' + k] : save.tips[k]) tips[k] = 1; if (mine('diamond')) save.diamond = !!all.diamond; if (mine('magnet')) save.magnet = all.magnet || 0; if (mine('rpg') && !!all.rpg !== !!obj(save.rocket).own) save.rocket = { n: 0, auto: false, ...obj(save.rocket), own: !!all.rpg }; const base = { ...save.base }; for (const k in ROOF) if (mine(ROOF[k])) base[k] = all[ROOF[k]] || 0;
      Object.assign(save, { gear, store, tips, base, fuel2: fuel }); if (save.load && !tips[save.load]) save.load = ''; if (now() !== was) h.again();
    },
    pack() { // settings, the chosen car and map, fuel and damage stay on the phone
      const o = { maps: save.maps || undefined, run: save.run || undefined, runCo: save.runCo || undefined, peak: save.peak || undefined, load: save.load || undefined, flag: save.flag || undefined, magOff: save.magOff || undefined, rounds: save.rounds && Object.values(save.rounds).some(n => n > 0) ? save.rounds : undefined, rocket: num(obj(save.rocket).n) || obj(save.rocket).auto ? { n: num(save.rocket.n), auto: !!save.rocket.auto } : undefined, mgOff: save.base.mgOff || undefined, gatOff: save.base.gatOff || undefined };
      for (const k of ['rush', 'rushCo', 'first']) for (const i in save[k]) if (save[k][i]) o[`${k}:${i}`] = save[k][i]; return o;
    },
    best: { maps: Math.max, peak: higher, rush: Math.max, rushCo: Math.max },
    unpack(p) {
      for (const k in p) {
        const [what, at] = k.split(':'), v = p[k]; if (what === 'maps') save.maps = num(v); else if (['run', 'runCo', 'peak', 'rounds'].includes(k)) save[k] = v; else if (k === 'load' || k === 'flag') save[k] = v || ''; else if (k === 'magOff') save.magOff = !!v; else if (k === 'rocket') save.rocket = { own: false, ...obj(save.rocket), n: Math.min(ROCKETS, num(obj(v).n)), auto: !!obj(v).auto }; else if (k === 'mgOff' || k === 'gatOff') save.base = { ...save.base, [k]: !!v };
        else if (at && ['rush', 'rushCo', 'first'].includes(what)) { const o = { ...save[what] }; if (v) o[at] = v; else delete o[at]; save[what] = o; }
      }
      h.again(); // checks all of it, as after every start
    },
    swap(s) { h.aside(); if (s) h.restore(s); else h.wipe(); }, changed() { if (!ready) return; const a = account.my; if (a && !save.nick) save.nick = a.name.slice(0, 14).trim(); sheet.refresh(); h.changed(); },
  };
  let ready = false, had = {}, seen = {}; const account = new Account(host), sheet = new Sheet(account, { theme: LOOK, cars: id => (CARS.find(c => c.id === id) || {}).name, closed: h.changed }); ready = true;
  const far = () => { const o = {}; for (const [n, m] of Object.entries(obj(account.my.sum.km))) { const id = n.split(':')[0]; o[id] = (o[id] || 0) + Math.max(0, Math.floor(m / 1000 - (save.sync.km[n] || 0))); } return o; }; // the kilometres of all other devices and games, which open the cars in DriverLand's showroom. The game itself adds those from here
  return { account, sheet, host, label: () => sheet.label(),
    sail(to, id) { return account.sail(to, id === 'van' ? 'sprinter' : id ? nameOf(id) : null); }, // home by ship with this car, or without one: call it before the other game opens. Its van is DriverLand's Sprinter. -> {ok, car, why}, within six seconds in any case
    async landing() { const l = await account.landing(), id = l && l.car ? l.car.split(':')[0] : null; return l && { ...l, car: id && (id === l.car || nameOf(id) === l.car) ? id : null }; }, // did somebody come by ship? -> null, or once {from, car, load: {look}, why}. An imported car has to be known here as well
    garage() { // what window.PhoneApp.garage() says, DriverLand's save as text, with everything in it that the account knows better: cars, orders, their looks and the imported ones. So they are also here when DriverLand is not on this device, or was not opened on it since. A guest gets the phone's text as it is
      let text = ''; try { text = window.PhoneApp.garage() || ''; } catch (e) {} const d = account.garage; if (!d) return text; if (seen.text === text && seen.d === d) return seen.out;
      let s = null; try { s = JSON.parse(text); } catch (e) { if (text) return text; /* DriverLand is saving just now */ } const who = obj(obj(s).acct), theirs = !!who.id && who.id !== account.my.id, t = theirs ? {} : obj(who.t); if (!obj(s).km || theirs) s = { km: far() }; // the cars of another player are not these
      const g = obj(s.gar), o = { ...s, look: { ...s.look }, own: { ...s.own }, gar: { ...g, cars: [...g.cars || []], orders: [...g.orders || []] } }, is = { gar: id => o.gar.cars.includes(id), order: id => o.gar.orders.some(q => q.id === id), look: id => id in o.look };
      for (const [k, q] of Object.entries(d)) { // for each piece the newer one counts, by the server's clock
        const [what, id] = k.split(':'), [at, v] = Array.isArray(q) ? q : []; if (!(at > (t[k] ? t[k][1] : (is[what] ? is[what](id) : k in o.own) ? 0 : -1))) continue;
        if (what === 'gar') { o.gar.cars = o.gar.cars.filter(c => c !== id); if (v) o.gar.cars.push(id); } else if (what === 'order') { o.gar.orders = o.gar.orders.filter(c => c.id !== id); if (v) o.gar.orders.push({ ...v, id }); }
        else if (what === 'look') { const x = obj(o.look[id]).x; o.look[id] = { ...v, ...x ? { x } : {} }; } else if (v) o.own[k] = v; else delete o.own[k];
      }
      seen = { text, d, out: JSON.stringify(o) }; return seen.out;
    },
    earn(why, n) { account.earn(why || 'other', n, EACH[why] ? Math.max(1, Math.round(n / EACH[why])) : 1); }, // 'saved' with 40 scrap: two people
    pay(o, id, had) { // the workshop has sold something: o as in offers(), had: what the car had before
      const k = o.move || o.k, price = o.cost; if (o.move) return o.n ? account.move(k, { lv: o.n, from: 'store', at: id, price }) : account.move(k, { lv: had[k], from: id, at: 'store' });
      if (k in EMPTY) return account.buy(k, { lv: had[k] + 1, at: id, price }); if (k === 'magnet') return account.buy(k, { lv: (save.magnet || 0) + 1, price }); if (k === 'smg' || k === 'sgat') return account.buy(k, { lv: save.base[k.slice(1)] + 1, price }); if (ONCE.includes(k)) return account.spend(k, price); return !price || account.buy(k, { price });
    },
    charge(k, price) { return account.spend(k, price); }, // used up at once and not from the workshop: fuel
    found(k) { return !account.my || !!obj(account.things()['*'])[k] || account.buy(k, { price: 0 }); }, // for good and without scrap, like the rocket launcher from a red crate. The server's list needs the price 0 for it
    km(id, here) { const a = account.my, all = a ? obj(a.sum.km) : {}; let m = 0; for (const n in all) if (n.split(':')[0] === id) m += all[n]; return Math.max(here, m / 1000); }, // with those from the other devices, when DriverLand is not on this one
    has(id, k) { // something that is fitted in another game and works here too: nitro. Asked in every picture, so it only looks again after a change
      const a = account.my; if (!a) return false; if (a.things !== had.things || a.ops.length !== had.ops) had = { things: a.things, ops: a.ops.length, all: account.things() }; const t = had.all[nameOf(id)]; return !!(t && t[k]);
    },
  };
}
