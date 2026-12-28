// The screens around the garage: "My garage" with its five places, orders and scrapping, the showroom, and the one-time choice of five cars for players who had more.
// The rules are in garage.js; this only shows them. h: { $, save, cars, now(), real() true with a server time, look(id) show it in the garage, bring() import a car, changed(gone) after every change, click(), chime(), toast() }
import { PLACES, SHOW, KIND, offer, order, cancel, scrap, worth, ordered, inGarage, loan, unlocked, free } from './garage.js';
const esc = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), f0 = n => Math.floor(n).toLocaleString('en-US');
export const span = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, q = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${q}` : `${m}:${q}`; };
export const wait = ms => ms >= 36e5 ? `${Math.round(ms / 36e5)} hours` : `${Math.round(ms / 6e4)} minutes`;
export const priceOf = n => n ? `${f0(n)} Scrap Metal` : 'Free';
export const WHY = { full: 'Your garage is full. Scrap a car first', day: 'One showroom order a day. Come back tomorrow', price: 'Not enough Scrap Metal', here: 'In your garage', ordered: 'On its way', locked: 'Locked' };
export class Deals {
  constructor(h) { this.h = h; this.tab = 0; this.sure = ''; this.keep = null; const { $ } = h; $('gL').onclick = e => { const b = e.target.closest('button'); if (b) this.act(b.dataset.a, b.dataset.id); }; for (const b of $('gTabs').children) b.onclick = () => { h.click(); this.tab = +b.dataset.v; this.sure = ''; this.show(); $('gar').scrollTop = 0; }; }
  get on() { return this.h.$('gar').classList.contains('on'); }
  name(id) { return esc(this.h.cars.find(c => c.id === id).name); }
  open(tab = 0) { this.tab = tab; this.shown = -1; this.sure = ''; this.h.$('gar').classList.add('on'); this.h.$('gar').scrollTop = 0; this.show(); }
  act(a, id) {
    const { h } = this, S = h.save; h.click();
    if (a === 'keep') { const i = this.keep.indexOf(id); i < 0 ? this.keep.push(id) : this.keep.splice(i, 1); this.sure = ''; }
    else if (a === 'five') { if (this.sure !== 'five') this.sure = 'five'; else { const gone = S.gar.cars.filter(c => !this.keep.includes(c)); let n = 0; for (const c of gone) n += scrap(S, c); delete S.gar.pick; this.sure = ''; this.keep = null; h.chime(); h.toast(`${f0(n)} Scrap Metal added`); h.changed(gone); } }
    else if (a === 'look') { h.look(id); return; } else if (a === 'bring') { h.bring(); return; } else if (a === 'ask') this.sure = id; else if (a === 'no') this.sure = '';
    else if (a === 'scrap') { if (this.sure === id) { this.sure = ''; const n = scrap(S, id); if (n) { h.chime(); h.toast(`${f0(n)} Scrap Metal added`); h.changed([id]); } } }
    else if (a === 'order') this.order(id); else if (a === 'cancel') { if (cancel(S, id)) h.changed([]); }
    this.show();
  }
  order(id) { const { h } = this, o = offer(h.save, id, h.now()); if (!order(h.save, id, h.now())) { h.toast(WHY[o.why]); return false; } h.toast(`Ordered. It arrives in ${wait(o.wait)}`); h.changed([]); return true; }
  row(head, sub, btns, cls = '') { return `<div class="gc ${cls}"><div><b>${head}</b><small>${sub}</small></div>${btns}</div>`; }
  btn(a, id, t, cls = '', off = false) { return `<button data-a="${a}" data-id="${id}" class="${cls}"${off ? ' disabled' : ''}>${t}</button>`; }
  way(o, now) { return `Arrives in ${span(o.to - now)}`; }
  about(id) { const S = this.h.save; return `${KIND[id][0]}, ${f0(S.km[id] || 0)} km, condition ${Math.round(S.hp[id] ?? 100)}%`; }
  show() {
    const { h } = this, { $, save: S } = h, G = S.gar, now = h.now(), lic = this.tab === 2 && !G.pick; $('gP').hidden = !lic; $('gL').hidden = $('gScrap').hidden = $('gNote').hidden = lic; $('gTabs').hidden = !!G.pick; for (const b of $('gTabs').children) b.classList.toggle('on', +b.dataset.v === this.tab); $('gScrap').innerHTML = `Scrap Metal <b>${f0(S.scrap)}</b>`; $('gNote').textContent = G.pick || h.real() ? '' : 'No internet right now. Deliveries only move on while the game is open, and catch up when you are online again.'; let t = '';
    if (lic) { $('gT').textContent = 'Licence'; if (this.shown !== 2) h.licence.show(); this.shown = 2; return; } this.shown = this.tab;
    if (G.pick) {
      if (!this.keep) this.keep = [...G.cars].sort((a, b) => (S.km[b] || 0) - (S.km[a] || 0)).slice(0, PLACES); const gone = G.cars.filter(c => !this.keep.includes(c)), sum = gone.reduce((a, c) => a + worth(S, c), 0), ok = this.keep.length <= PLACES && this.keep.length > 0;
      $('gT').textContent = 'Choose five cars'; t = `<p>New: your garage has ${PLACES} places, and you have ${G.cars.length} cars. Choose the ones you keep. The others are turned into Scrap Metal. Their km, paint and upgrades stay saved, and you can order them again later.</p>`;
      t += G.cars.map(c => { const k = this.keep.includes(c); return this.row(this.name(c), this.about(c), this.btn('keep', c, k ? 'Keep' : `Scrap +${f0(worth(S, c))}`, k ? 'yes' : 'bad'), k ? '' : 'dim'); }).join('');
      t += `<p>${this.keep.length} of ${PLACES} chosen.${ok ? '' : this.keep.length ? ` Take ${this.keep.length - PLACES} more away.` : ' Keep at least one.'}</p>` + this.btn('five', '', this.sure === 'five' ? `Yes, scrap ${gone.length} cars` : `Scrap ${gone.length} cars for ${f0(sum)}`, 'big', !ok); if (this.sure === 'five') t += `<p>Tap again to scrap: ${gone.map(c => this.name(c)).join(', ')}.</p>`;
    } else if (this.tab) {
      $('gT').textContent = 'Showroom'; t = '<p>One order a day, delivered in 10 minutes to a free place in your garage.</p>';
      for (const id in SHOW) { const o = offer(S, id, now), w = ordered(S, id); t += `<div class="gs"><b>${this.name(id)}</b><small>${esc(h.cars.find(c => c.id === id).tag)}</small><dl><dt>Category</dt><dd>${KIND[id][0]}</dd><dt>Price</dt><dd>${priceOf(SHOW[id])}</dd><dt>Delivery</dt><dd>${w ? this.way(w, now) : wait(o.wait)}</dd><dt>Availability</dt><dd>${o.ok ? 'Ready to order' : WHY[o.why]}</dd></dl><div class="two">${this.btn('look', id, 'See it in 3D', 'sec')}${w ? this.btn('cancel', id, 'Cancel order', 'sec pl') : this.btn('order', id, o.why === 'here' ? 'Yours' : 'Order', 'big', !o.ok)}</div></div>`; }
    } else {
      $('gT').textContent = 'My garage'; let n = 0;
      for (const id of G.cars) { n++; t += this.sure === id ? this.row(`Scrap ${this.name(id)}?`, `You get ${f0(worth(S, id))} Scrap Metal. Its km, paint and upgrades stay saved for the day you order it again.`, this.btn('scrap', id, 'Scrap it', 'bad') + this.btn('no', id, 'Keep it', 'yes'), 'ask') : this.row(`${n}. ${this.name(id)}`, this.about(id), this.btn('look', id, 'Look') + this.btn('ask', id, 'Scrap', 'bad')); }
      for (const o of G.orders) { n++; t += this.row(`${n}. ${this.name(o.id)}`, this.way(o, now), this.btn('cancel', o.id, 'Cancel'), 'way2'); } const next = offer(S, h.cars[0].id, now).wait;
      for (; n < PLACES; ) { n++; t += `<div class="gc none"><div><b>${n}. Free place</b><small>${n === G.cars.length + G.orders.length + 1 ? `Next delivery: ${wait(next)}` : ''}</small></div></div>`; }
      if (!G.cars.length) t += '<p>While your garage is empty, you drive a Yugo on loan.</p>';
      const l = h.cars.filter(c => KIND[c.id] && !(c.id in SHOW) && unlocked(S, c.id) && offer(S, c.id, now).why !== 'locked' && !inGarage(S, c.id) && !ordered(S, c.id)); t += `<h3>You can order</h3>` + (l.length ? (free(S) ? '' : '<p>All five places are taken. Scrap a car to make room.</p>') + l.map(c => { const o = offer(S, c.id, now); return this.row(this.name(c.id), `${KIND[c.id][0]}, ${wait(o.wait)}`, this.btn('look', c.id, 'Look') + this.btn('order', c.id, 'Order', 'yes', !o.ok)); }).join('') : '<p>Nothing else right now. More km unlock more cars.</p>'); if (!S.own.own1) t += this.btn('bring', '', 'Import your own car', 'sec');
    }
    if (t !== this.was) { this.was = t; $('gL').innerHTML = t; }
  }
}
export { loan };
