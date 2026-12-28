// The old flip phone on the right side: calls for trips, what to do next, and how a trip went. It is drawn small, opens when there is something to read and shuts by itself.
//   call(o): a trip is offered, green key takes it, red key says no. note(title, text, more, s): something to read for s seconds. shut(): away with it
const $ = id => document.getElementById(id), f0 = n => n.toLocaleString('en-US'), big = t => t.replace('the ', '').replace(/^./, c => c.toUpperCase());
export const stars5 = n => '★'.repeat(Math.floor(n)) + (n % 1 ? '½' : '');
export const clock = d => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
export class Phone {
  constructor(h) { this.h = h; this.t = 0; this.mode = ''; $('cYes').onclick = () => { h.click(); if (this.mode === 'call') h.yes(); else this.shut(); }; $('cNo').onclick = () => { h.click(); if (this.mode === 'call') h.no(); else this.shut(); }; } // h: { yes(), no(), click(), ring(), names: KINDS }
  open(mode, a, b, c, d) { const p = $('call'); clearTimeout(this.t); this.mode = mode; p.dataset.v = mode; $('cT').textContent = a; $('cW').textContent = b; $('cD').textContent = c; $('cP').textContent = d; $('cC').textContent = clock(new Date()); p.classList.add('on'); p.setAttribute('aria-hidden', 'false'); $('cYes').disabled = $('cNo').disabled = false; $('cYes').setAttribute('aria-label', mode === 'call' ? 'Accept' : 'OK'); $('cNo').setAttribute('aria-label', mode === 'call' ? 'Not now' : 'Close'); }
  call(o) { if (!o) { if (this.mode === 'call') this.shut(); return; } $('call').classList.toggle('sos', o.kind === 'sos'); this.h.ring(); this.open('call', this.h.names[o.kind][0], `${big(o.from.at || o.from.name)} ▸ ${o.via ? big(o.via.name) + ' ▸ ' : ''}${big(o.to.name)}`, `${o.kind === 'car' || o.kind === 'rent' ? 'Load it with the crane' : `${o.n} ${o.n > 1 ? 'people' : 'person'}`}, ${o.km.toFixed(1)} km, ${this.h.mmss(o.time * 1000)}`, `${f0(o.pay)} scrap`); }
  note(a, b, c = '', d = '', s = 5) { this.open('note', a, b, c, d); this.t = setTimeout(() => this.shut(), s * 1000); }
  shut() { clearTimeout(this.t); this.mode = ''; const p = $('call'); p.classList.remove('on'); p.setAttribute('aria-hidden', 'true'); $('cYes').disabled = $('cNo').disabled = true; }
}
