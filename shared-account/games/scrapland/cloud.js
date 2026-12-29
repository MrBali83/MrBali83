// ScrapLand and the account that our three games share: what goes up, what comes down, and where it stands in the progress file.
// account.js and sheet.js are the same two files in every game and are not changed here. What this file needs of the game comes in as h, see main.js.
import { Account } from './account.js';
import { Sheet } from './sheet.js';
import { PAY } from './battle.js';
import { nameOf } from './fleet.js';
import { CARS } from 'driverbro/cars.js';
const LOOK = { bg: '#17110c', ink: '#f8ecd2', dim: '#c4b292', hot: '#ffc21f', on: '#17110c', plain: '#4a3322', field: '#35271c', line: '#5b3a22', round: '10px', font: '600 18px/1.3 "Saira Condensed",sans-serif', head: '"Black Ops One",sans-serif' };
const SUMS = { runs: 'runs', won: 'won', kills: 'rivals', smashed: 'smashed', flags: 'flags' }, CAR = /^[a-z0-9]{2,20}$/; // the save's name for it, and the account's
const num = v => Number.isFinite(+v) && v > 0 ? Math.floor(v) : 0, obj = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {};
export function connect(h, options) { // h: { save, persist(), busy(), playing(), others() the saves of DriverLand and ZombieLand, again() the garage has changed, restore(s), wipe(), toast(t), changed() }
  const { save } = h; let ready = false, had = {}, seen = {};
  const host = {
    game: 'scrapland', save, persist: h.persist, busy: h.busy, playing: h.playing, others: h.others, say: t => h.toast(t),
    km() { const o = {}; for (const [n, km] of Object.entries(obj(save.kms))) if (CAR.test(n.replace(/:[a-z0-9]{4,12}$/, ''))) o[n] = Math.floor(km * 1000); return o; },
    top: () => save.best > 0 ? { best: save.best } : {},
    claim(s) { const c = { scrap: num(s.scrap), stats: {}, km: {}, things: {} }; for (const k in SUMS) if (num(s[k])) c.stats[SUMS[k]] = num(s[k]); if (num(s.best)) c.stats.best = num(s.best); for (const [n, km] of Object.entries(obj(s.kms))) if (num(km * 1000)) c.km[n] = num(km * 1000); return c; },
    totals({ stats }) { for (const k in SUMS) if (stats[SUMS[k]] > save[k]) save[k] = stats[SUMS[k]]; if (stats.best > save.best) save.best = stats.best; }, // the sums of all devices: raised, never lowered
    apply(things) { const s = JSON.stringify(things); if (s === host.was) return; host.was = s; if (ready) h.again(); }, // nothing is sold here. What is fitted in the other games is asked for with has()
    pack() { return { flag: save.flag && save.flag !== '83' ? save.flag : undefined }; }, // which car, how many rivals and all settings stay on the phone
    best: {}, unpack(p) { if ('flag' in p) save.flag = p.flag || '83'; h.again(); },
    swap(s) { if (s) h.restore(s); else h.wipe(); }, changed() { if (!ready) return; const a = account.my; if (a && !save.nick) save.nick = a.name.slice(0, 14).trim(); sheet.refresh(); h.changed(); },
  };
  const account = new Account(host, options), sheet = new Sheet(account, { theme: LOOK, cars: id => (CARS.find(c => c.id === id) || {}).name, closed: h.changed }); ready = true;
  const far = () => { const o = {}; for (const [n, m] of Object.entries(obj(account.my.sum.km))) { const id = n.split(':')[0]; o[id] = (o[id] || 0) + Math.max(0, Math.floor(m / 1000 - (obj(save.kms)[n] || 0))); } return o; };
  return { account, sheet, host, label: () => sheet.label(),
    earn(kind, n = 1) { account.earn(kind, n * (PAY[kind === 'won' ? 'win' : kind] || 0), n); }, // car, rival, flag, won, runs: the server knows what each of them is worth
    sail(to, id) { return account.sail(to, id ? nameOf(id) : null); }, // home by ship with this car: call it before the other game opens -> {ok, car, why}, within six seconds in any case
    async landing() { const l = await account.landing(), id = l && l.car ? l.car.split(':')[0] : null; return l && { ...l, car: id && (id === l.car || nameOf(id) === l.car) ? id : null }; }, // did somebody come by ship? -> null, or once {from, car, load: {look}, why}
    has(id, k) { const a = account.my; if (!a) return false; if (a.things !== had.things || a.ops.length !== had.ops) had = { things: a.things, ops: a.ops.length, all: account.things() }; const t = had.all[nameOf(id)]; return !!(t && t[k]); }, // something fitted in another game that works here too: nitro
    garage() { // DriverLand's save as text, with everything in it that the account knows better: cars, orders, their looks and the imported ones. The same as in ZombieLand's cloud.js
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
  };
}
