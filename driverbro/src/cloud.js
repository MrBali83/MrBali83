// DriverLand and the account that our three games share: what goes up, what comes down, and where it stands in the progress file.
// account.js and sheet.js are the same two files in every game and are not changed here. What this file needs of the game comes in as h, see main.js.
import { Account } from './account.js';
import { Sheet } from './sheet.js';
import { SLOTS, valid } from './own.js';
import { nameOf, goodKey, newKey } from './sync.js';
import { KIND, PLACES, useDesk, inGarage, readGar, cancel } from './garage.js';
import { readPro } from './licence.js';
import { readJobs, takeJobs } from './jobs.js';
import { readChest, count } from './chest.js';
const LOOK = { bg: '#1c140d', ink: '#fff6e3', dim: '#d9c4a0', hot: '#d8432a', on: '#fff6e3', plain: '#33271b', field: '#33271b', line: '#6b563d', round: '14px', font: '600 18px/1.3 "Saira Condensed",sans-serif' };
const num = v => Number.isFinite(v) && v > 0 ? v : 0, metres = v => Math.floor(num(v) * 1000), slot = name => name.split(':')[0], dayNo = d => String(d).split('-').reduce((a, b) => a * 100 + (+b || 0), 0), higher = f => (a, b) => { const x = f(a), y = f(b); return x === y ? undefined : y > x ? b : a; }, further = k => higher(o => num(o && o[k])); // undefined: neither is better, so the newer one counts
const lot = id => id === 'sprinter' ? 'carorder' : 'used' + id; // a car from the showroom, as the account calls it: every used car has a price of its own there

export function connect(h) { // h: { save, cars, persist(), now(), busy(), driving(), fetch() take in the other game's kilometres, other() its save, raise(run) for changes that may unlock cars, own(id) an import came or went, again() draw the garage new, restore(s), wipe(), toast(t), changed() }
  const { save } = h, ids = h.cars.map(c => c.id), each = (s, f) => { for (const id of ids) { const n = nameOf({ own: {}, ...s }, id); if (n) f(id, n); } }, idOf = name => ids.find(id => nameOf(save, id) === name); let asking = false; // claim() only wants to know what the old ride money is worth
  const records = s => { const o = {}; each(s, (id, n) => { if (s.top && s.top[id] >= 1) o['top:' + n] = Math.floor(s.top[id]); if (s.best && s.best[id] > 0) o['sprint:' + n] = Math.round(s.best[id] * 100); }); return o; };
  const host = {
    game: 'driverland', save, persist: h.persist, busy: h.busy, playing: h.driving, other: h.other, blind: true /* the app reads ZombieLand's save, not ScrapLand's */, say: t => h.toast(t),
    km() { const o = {}; each(save, (id, n) => { o[n] = metres(save.sync.km[n]); }); return o; },
    top: () => records(save),
    claim(s) { // kilometres driven in ZombieLand are its own to claim, and after a reset only those count that the player still has. A backup from before 5.34 still has its ride money in euros
      asking = true; const euros = takeJobs({ job: s.job }); asking = false; const c = { scrap: num(s.scrap) + euros, stats: { ...records(s), trips: Math.floor(num(s.job && s.job.done)) }, km: {}, things: {} }, y = { km: {}, seen: {}, ...s.sync }; each(s, (id, n) => { const all = num(s.km[id]); c.km[n] = metres(Math.min(all, Math.max(num(y.km[n]), all - num(y.seen[n])))); if (s.look && s.look[id] && s.look[id].x) c.things[n] = { nitro: 1 }; });
      const g = s.gar || {}; for (const id in g.paid) if (KIND[id]) c.stats['scrapped:' + id] = 1; if (g.places > PLACES) c.things['*'] = { garageslot: Math.floor(g.places) - PLACES }; for (const o of g.orders || []) if (o && KIND[o.id] && (o.paid > 0 || o.show && o.id === 'sprinter')) c.things[o.id] = { ...c.things[o.id], [lot(o.id)]: 1 }; return c;
    },
    totals({ km, own, stats }) { // the sums of all devices. What ZombieLand drove counts as the account knows it or as this phone knows it, whichever is more, so it never counts twice
      h.fetch(); h.raise(() => { const sum = {}; for (const n in km) sum[slot(n)] = (sum[slot(n)] || 0) + num(own[n]) / 1000 + Math.max((num(km[n]) - num(own[n])) / 1000, num(save.sync.seen[n])); for (const id of ids) if (sum[id] > save.km[id]) save.km[id] = Math.min(1e7, sum[id]); });
      for (const k in stats) { const [what, ...r] = k.split(':'), n = r.join(':'), v = num(stats[k]), id = idOf(n); if (what === 'scrapped' && KIND[n]) save.gar.paid[n] = 1; else if (what === 'top' && id && v > num(save.top[id])) save.top[id] = v; else if (what === 'sprint' && id && v && !(save.best[id] <= v / 100)) save.best[id] = v / 100; }
    },
    apply(things, known) { // nitro is the only equipment so far that DriverLand shares. More places in the garage since 5.37
      let any = false; const places = PLACES + num((things['*'] || {}).garageslot); if (known.includes('garageslot') && places !== (save.gar.places || PLACES)) { save.gar.places = places; any = true; }
      if (known.includes('nitro')) each(save, (id, n) => { const on = !!(things[n] && things[n].nitro), l = save.look[id]; if (on === !!(l && l.x)) return; save.look[id] = { ...l, x: on }; delete save.nos[id]; any = true; }); if (any) h.again();
    },
    pack() { // damage, repairs, fuel and settings stay on the phone
      const { lvl, ...job } = save.job, o = { pro: save.pro, job, lvl: lvl === 1 ? undefined : lvl, day: save.gar.day || undefined, chests: save.chests || undefined, chest: save.chest || undefined }, plain = l => { const q = { ...l }; delete q.x; return q; };
      for (const id of save.gar.cars) o['gar:' + id] = 1; for (const { id, from, to, show, paid } of save.gar.orders) o['order:' + id] = { from, to, show, paid }; for (const id in save.look) o['look:' + id] = plain(save.look[id]); for (const id of SLOTS) if (save.own[id]) o[id] = save.own[id]; return o;
    },
    best: { pro: further('km'), job: further('xp'), chests: Math.max, day: higher(dayNo) },
    unpack(p) {
      for (const id of SLOTS) if (id in p) { const d = valid(p[id]); if (d) { d.key = goodKey(p[id].key) ? p[id].key : newKey(); save.own[id] = d; } else delete save.own[id]; h.own(id); }
      const g = save.gar, gone = id => { g.orders = g.orders.filter(o => o.id !== id); };
      for (const k in p) {
        const [what, id] = k.split(':'), v = p[k];
        if (what === 'gar' && KIND[id]) { if (!v) g.cars = g.cars.filter(c => c !== id); else { gone(id); if (!inGarage(save, id)) g.cars.push(id); } }
        else if (what === 'order' && KIND[id]) { gone(id); if (v && !inGarage(save, id)) g.orders.push({ ...v, id }); }
        else if (what === 'look' && ids.includes(id)) { const x = !!(save.look[id] && save.look[id].x); if (v) save.look[id] = { ...v, x }; else if (x) save.look[id] = { x }; else delete save.look[id]; }
        else if (k === 'day') g.day = v || ''; else if (k === 'pro') save.pro = readPro(v, h.now()); else if (k === 'job') { const { lvl } = save.job; save.job = readJobs(v); if (lvl !== undefined) save.job.lvl = lvl; } else if (k === 'lvl') save.job.lvl = [0, 2].includes(v) ? v : 1; /* how hard the trips are, a piece of its own: a choice and no progress, and versions before 5.42 don't know it */ else if (k === 'chests') save.chests = count(v); else if (k === 'chest') save.chest = readChest(v);
      }
      if (!g.places) { while (g.cars.length <= PLACES && g.cars.length + g.orders.length > PLACES) cancel(save, g.orders[g.orders.length - 1].id); if (g.cars.length > PLACES) g.pick = 1; } // more than five after two devices came together: the player chooses, as after 5.23. Since 5.37 everybody keeps all of them
      save.gar = readGar(g, save, h.now()) || g; h.again();
    },
    back(ops) { for (const o of ops) if (o.do === 'buy' && o.item === lot(o.at) && o.why !== 'owned') save.gar.orders = save.gar.orders.filter(q => nameOf(save, q.id) !== o.at); h.again(); }, // refused, because the scrap was spent on another device: that car does not come
    swap(s) { if (s) h.restore(s); else h.wipe(); }, changed() { if (!ready) return; const a = account.my; if (a && !save.nick) save.nick = a.name.slice(0, 14).trim(); sheet.refresh(); h.changed(); },
  };
  let ready = false; const account = new Account(host), sheet = new Sheet(account, { theme: LOOK, cars: id => (h.cars.find(c => c.id === id) || {}).name, closed: h.changed });
  const bought = at => !!account.my && !!(account.things()[at] || {})[lot(at)], end = at => { if (bought(at)) account.sell(lot(at), { at, price: 0 }); }; // a car from the showroom that is gone: it was paid, so nothing comes back
  useDesk({
    earn(kind, n, id) {
      if (asking || kind === 'euros' && account.my) return; const at = id && nameOf(save, id); if (kind === 'ordercancel') { if (n) account.sell(lot(at), { at, price: n }); return; } // the server knows what was paid for it and pays that back once
      if (kind === 'scrapcar') end(at); if (n) account.earn(id ? `${kind}:${id}` : kind, n);
    },
    spend(item, price, id) {
      if (!price) return true; if (item === 'garageslot') return account.buy(item, { lv: (account.my ? num((account.things()['*'] || {}).garageslot) : 0) + 1, price });
      if (item === 'carorder') { const at = nameOf(save, id); end(at); return account.buy(lot(at), { at, price }); } return account.spend(item, price);
    },
  }); ready = true;
  return { account, sheet, host,
    nitro(id, on) { const at = nameOf(save, id); if (at) on ? account.buy('nitro', { at, price: 0 }) : account.sell('nitro', { at, price: 0 }); }, // the workshop has put it in or taken it out
    label: () => sheet.label(),
    sail(to, id) { return account.sail(to, id ? nameOf(save, id) : null, { look: save.look[id] }); }, // a ship leaves with this car on board, or without one: call it before the other game opens. -> {ok, car, why}, within six seconds in any case
    async landing() { const l = await account.landing(), id = l && l.car ? idOf(l.car) : null; return l && { ...l, car: id || null }; }, // did somebody come home by ship? -> null, or once {from, car, why}
  };
}
