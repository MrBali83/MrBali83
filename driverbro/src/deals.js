// The screens around the garage. "My garage" shows only what the player owns: places, orders, one more place, exchanging, scrapping. "Showroom" shows only what he can still get.
// The rules are in garage.js; this only shows them. h: { $, save, cars, now(), real() true with a server time, look(id) show it in the garage, bring() import a car, changed(gone) after every change, click(), chime(), toast() }
import { MOST, SLOT, SHOW, KIND, offer, order, cancel, scrap, worth, ordered, inGarage, loan, unlocked, free, placesOf, taken, slots, buySlot, trade, exchange, priceFor } from './garage.js';
import { petrol } from './cars.js';
const esc = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), f0 = n => Math.floor(n).toLocaleString('en-US');
export const span = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, q = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${q}` : `${m}:${q}`; };
export const wait = ms => ms >= 36e5 ? `${Math.round(ms / 36e5)} hours` : `${Math.round(ms / 6e4)} minutes`;
export const priceOf = n => n ? `${f0(n)} Scrap Metal` : 'Free';
export const WHY = { full: 'Your garage is full. Exchange a car or add a place', day: 'One showroom order a day. Come back tomorrow', price: 'Not enough Scrap Metal', here: 'In your garage', ordered: 'On its way', locked: 'Locked' };
const SURE = 450; // ms that a question stands there before its answer counts, so a double tap never answers it
export class Deals {
  constructor(h) { this.h = h; this.tab = 0; this.reset(); const { $ } = h; $('gL').onclick = e => { const b = e.target.closest('button'); if (b) this.act(b.dataset.a, b.dataset.id); }; for (const b of $('gTabs').children) b.onclick = () => { h.click(); this.go(+b.dataset.v); }; }
  // sure: the car or 'slot' that is being asked about. swap: { old, id } the two cars of an exchange, either may still be open
  reset() { this.sure = ''; this.swap = null; this.asked = 0; }
  go(tab, swap = null) { this.reset(); this.fresh = 0; this.tab = tab; this.swap = swap; this.asked = performance.now(); this.show(); this.h.$('gar').scrollTop = 0; }
  get on() { return this.h.$('gar').classList.contains('on'); }
  car(id) { return this.h.cars.find(c => c.id === id); }
  name(id) { return esc(this.car(id).name); }
  open(tab = 0, swap = null, one = '') { this.one = one; /* the car he stands next to comes first */ this.shown = -1; this.h.$('gar').classList.add('on'); this.go(tab, swap); }
  want(id) { this.open(1, { old: '', id }); } // the garage is full: which car goes for this one?
  ask(k) { this.sure = k; this.asked = performance.now(); }
  act(a, id) {
    const { h } = this, S = h.save, calm = performance.now() - this.asked > SURE; h.click();
    if (a === 'look') { h.look(id); return; } if (a === 'bring') { h.bring(); return; }
    if (a === 'ask') this.ask(id); else if (a === 'no') this.reset(); else if (a === 'tab') { this.go(+id); return; }
    else if (a === 'scrap') { if (this.sure === id && calm) { this.reset(); const n = scrap(S, id); if (n) { h.chime(); h.toast(`${f0(n)} Scrap Metal added`); h.changed([id]); } } }
    else if (a === 'slot') { if (this.sure === 'slot' && calm) { this.reset(); if (buySlot(S)) { this.fresh = placesOf(S); h.chime(); h.toast(`Place ${this.fresh} is yours`); h.changed([]); } } }
    else if (a === 'from') { this.go(1, { old: id, id: '' }); return; } else if (a === 'old' || a === 'new') { this.go(1, { ...this.swap, [a === 'old' ? 'old' : 'id']: id }); return; }
    else if (a === 'swap') { const w = this.swap; if (w && w.old && w.id && calm) { const t = exchange(S, w.old, w.id, h.now()); if (t) { h.chime(); h.toast(`Exchanged. It arrives in ${wait(t.wait)}`); h.changed([w.old]); this.go(0); return; } h.toast(WHY[trade(S, w.old, w.id, h.now()).why] || 'That did not work'); } }
    else if (a === 'order') { if (this.sure !== 'o:' + id) this.ask('o:' + id); else if (calm) { this.reset(); if (this.order(id)) h.chime(); } } else if (a === 'cancel') { if (cancel(S, id)) h.changed([]); }
    this.show();
  }
  order(id) { const { h } = this, o = offer(h.save, id, h.now()); if (!order(h.save, id, h.now())) { h.toast(WHY[o.why]); return false; } h.toast(`Ordered. It arrives in ${wait(o.wait)}`); h.changed([]); return true; }
  row(head, sub, btns, cls = '') { return `<div class="gc ${cls}"><div><b>${head}</b><small>${sub}</small></div>${btns}</div>`; }
  btn(a, id, t, cls = '', off = false) { return `<button data-a="${a}" data-id="${id}" class="${cls}"${off ? ' disabled' : ''}>${t}</button>`; }
  way(o, now) { return `Arrives in ${span(o.to - now)}`; }
  about(id) { const S = this.h.save; return `${KIND[id][0]}, ${this.car(id).hp} hp, ${f0(S.km[id] || 0)} km, condition ${Math.round(S.hp[id] ?? 100)}%`; }
  show() {
    const { h } = this, { $, save: S } = h, now = h.now(), lic = this.tab === 2; $('gP').hidden = !lic; $('gL').hidden = $('gScrap').hidden = $('gNote').hidden = lic; for (const b of $('gTabs').children) b.classList.toggle('on', +b.dataset.v === this.tab); $('gScrap').innerHTML = `Scrap Metal <b>${f0(S.scrap)}</b>`; $('gNote').textContent = h.real() ? '' : 'No internet right now. Deliveries only move on while the game is open, and catch up when you are online again.';
    if (lic) { $('gT').textContent = 'Licence'; if (this.shown !== 2) h.licence.show(); this.shown = 2; return; } this.shown = this.tab;
    $('gT').textContent = !this.tab ? 'My garage' : this.swap ? 'Exchange' : 'Showroom'; const t = !this.tab ? this.garage(S, now) : this.swap ? this.change(S, now) : this.showroom(S, now); if (t !== this.was) { this.was = t; $('gL').innerHTML = t; }
  }
  garage(S, now) {
    const G = S.gar, l = slots(S), n = placesOf(S), over = taken(S) - n; let t = `<div class="gn"><div><b>${G.cars.length}/${n}</b><small>cars and places</small></div><div><b>${free(S)}</b><small>free</small></div>${G.orders.length ? `<div><b>${G.orders.length}</b><small>on the way</small></div>` : ''}</div>`;
    if (over > 0) t += `<p>You have more cars than places. All of them stay yours. For a new car, exchange one, scrap one or add places.</p>`;
    l.forEach((id, i) => {
      const at = i + 1, o = id && ordered(S, id);
      if (!id) { t += `<div class="gc none${at === this.fresh ? ' new' : ''}"><div><b>${at}. Free place</b>${at === this.fresh ? '<small>New, ready for a car</small>' : ''}</div></div>`; return; }
      if (o) t += this.row(`${at}. ${this.name(id)}`, this.way(o, now), this.btn('cancel', id, 'Cancel'), 'way2');
      else if (this.sure === id) t += this.row(`Scrap ${this.name(id)}?`, `You get ${f0(worth(S, id))} Scrap Metal. Its km, paint and upgrades stay saved for the day you order it again.`, this.btn('scrap', id, 'Scrap it', 'bad') + this.btn('no', id, 'Keep it', 'yes'), 'ask');
      else t += this.row(`${at}. ${this.name(id)}`, this.about(id), this.btn('look', id, 'Select', 'yes') + this.btn('from', id, 'Exchange') + this.btn('ask', id, 'Scrap', 'bad'), S.car === id ? 'sel' : '');
    });
    if (!G.cars.length) t += '<p>While your garage is empty, you drive a Yugo on loan.</p>';
    if (n >= MOST) t += `<p>Your garage has all ${MOST} places.</p>`;
    else if (this.sure === 'slot') t += this.row(`Add place ${n + 1}?`, `It costs ${f0(SLOT)} Scrap Metal and is yours for good.`, this.btn('slot', '', 'Buy it', 'yes') + this.btn('no', '', 'Not now'), 'ask');
    else { const miss = SLOT - S.scrap; t += this.btn('ask', 'slot', `Add place ${n + 1} for ${f0(SLOT)} Scrap Metal`, 'big', miss > 0) + `<p>${miss > 0 ? `You need ${f0(miss)} more. ` : ''}Up to ${MOST} places.</p>`; }
    return t + `<div class="two">${this.btn('tab', 1, 'To the showroom', 'sec')}${S.own.own1 ? '' : this.btn('bring', '', 'Import your own car', 'sec')}</div>`;
  }
  sale(S) { return this.h.cars.filter(c => KIND[c.id] && !c.id.startsWith('own') && !inGarage(S, c.id)).map(c => c.id).sort((a, b) => (b in SHOW) - (a in SHOW) || unlocked(S, b) - unlocked(S, a)); } // everything that is not his yet
  card(id, S, now) {
    const c = this.car(id), o = offer(S, id, now), w = ordered(S, id), price = priceFor(id); if (o.why === 'locked') return this.row(this.name(id), `${KIND[id][0]}, ${c.hp} hp. Locked, more km unlock it`, this.btn('look', id, 'See how'), 'dim');
    const km = S.km[id] || 0; return `<div class="gs"><b>${this.name(id)}</b><small>${esc(c.tag)}</small><dl><dt>Category</dt><dd>${KIND[id][0]}, ${id in SHOW ? 'new' : 'used'}</dd>${km >= 1 ? `<dt>Driven by you</dt><dd>${f0(km)} km</dd>` : ''}<dt>Condition</dt><dd>${id in SHOW ? 'New' : 'Checked, ready to drive'}</dd><dt>Power, top speed</dt><dd>${c.hp} hp, ${Math.round(c.vmax * 5.04)} km/h</dd><dt>Nitro</dt><dd>${petrol(id) ? 'Possible' : 'No'}</dd><dt>Price</dt><dd>${priceOf(price)}</dd><dt>Delivery</dt><dd>${w ? this.way(w, now) : wait(o.wait)}</dd><dt>Availability</dt><dd>${o.ok ? 'Ready to order' : WHY[o.why]}</dd></dl>${this.sure === 'o:' + id && o.ok ? `<p>Order it? ${price ? `You pay ${f0(price)} Scrap Metal.` : 'It is free.'} It arrives in ${wait(o.wait)}.</p><div class="two">${this.btn('no', id, 'Not now', 'sec')}${this.btn('order', id, 'Yes, order it', 'big')}</div></div>` : `<div class="two">${this.btn('look', id, 'See it in 3D', 'sec')}${w ? this.btn('cancel', id, 'Cancel order', 'sec pl') : o.why === 'full' ? this.btn('new', id, 'Exchange', 'big') : this.btn('order', id, 'Order', 'big', !o.ok)}</div></div>`}`;
  }
  brief(id) { const c = this.car(id); return `${KIND[id][0]}, ${id in SHOW ? 'new' : 'used'}, ${c.hp} hp, ${Math.round(c.vmax * 5.04)} km/h. ${priceOf(priceFor(id))}`; }
  showroom(S, now) { const l = this.sale(S), one = this.one && l.includes(this.one) ? this.one : ''; if (one) { l.splice(l.indexOf(one), 1); l.unshift(one); } return `<p>${l.length ? `New and used cars you do not own. ${free(S) ? `${free(S)} free place${free(S) > 1 ? 's' : ''} in your garage.` : 'Your garage is full: exchange a car or add a place.'}` : 'You own every car there is.'}</p>` + l.map(id => this.card(id, S, now)).join('') + `<div class="two">${this.btn('tab', 0, 'To my garage', 'sec')}</div>`; }
  change(S, now) { // an exchange in three steps: the old car, the new one, the last question
    const { old, id } = this.swap, back = `<div class="two">${this.btn('tab', old && !id ? 0 : 1, 'Back', 'sec')}</div>`;
    if (!old) return `<p>Which car goes for the ${this.name(id)}? Its place becomes free, and its Scrap Metal goes toward the new car.</p>` + slots(S).filter(c => c && inGarage(S, c)).map(c => this.row(this.name(c), `${this.about(c)}. Worth ${f0(worth(S, c))}`, this.btn('old', c, 'Exchange', 'yes'))).join('') + back;
    if (!id) return `<p>What do you want for your ${this.name(old)}? It is worth ${f0(worth(S, old))} Scrap Metal.</p>` + (this.sale(S).filter(c => unlocked(S, c) && !ordered(S, c)).map(c => { const t = trade(S, old, c, now); return this.row(this.name(c), `${KIND[c][0]}, ${this.car(c).hp} hp. ${priceOf(priceFor(c))}${t.ok ? '' : `. ${WHY[t.why]}`}`, this.btn('new', c, 'Take it', 'yes', !t.ok)); }).join('') || '<p>Nothing else right now. More km unlock more cars.</p>') + back;
    const t = trade(S, old, id, now), d = t.value - t.price; return `<div class="gs"><b>${this.name(old)} for ${this.name(id)}</b><dl><dt>You give</dt><dd>${this.name(old)}</dd><dt>It is worth</dt><dd>${f0(t.value)}</dd><dt>New car</dt><dd>${this.name(id)}</dd><dt>Price</dt><dd>${priceOf(t.price)}</dd><dt>${d < 0 ? 'You pay' : 'You get'}</dt><dd>${f0(Math.abs(d))} Scrap Metal</dd><dt>Delivery</dt><dd>${wait(t.wait)}</dd></dl><p>${t.ok ? `The ${this.name(old)} leaves your garage right away. Its km, paint and upgrades stay saved for the day you order it again.` : `${WHY[t.why] || 'This is not possible'}. Nothing has changed.`}</p><div class="two">${this.btn('tab', 0, 'Keep my car', 'sec')}${this.btn('swap', '', 'Exchange', 'big', !t.ok)}</div></div>`;
  }
}
export { loan };
