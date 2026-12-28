import { FLAGS, GROUPS, findFlags, flagOf, groupOf, thumb } from './logos.js';
// Choosing the logo for the doors: what is chosen now, and behind "Change" all of them, in groups and with a search.
const el = (t, o = {}, ...l) => { const e = Object.assign(document.createElement(t), o); e.append(...l); return e; };
export class LogoPick {
  constructor($, take) {
    this.box = $('cuPick'); this.take = take; this.now = null; this.tab = 'mine'; this.drawn = '';
    this.pic = el('img', { alt: '' }); this.name = el('span'); this.more = el('button', { id: 'cuMore', onclick: () => this.open(this.all.hidden) }); this.count = `Find one of ${FLAGS.length}`;
    this.find = el('input', { id: 'cuFind', maxLength: 30, autocomplete: 'off', spellcheck: false, placeholder: this.count, enterKeyHint: 'search', oninput: () => this.list(), onkeydown: e => { if (e.key === 'Enter') e.target.blur(); } }); this.find.setAttribute('aria-label', 'Find a logo');
    this.tabs = el('div', { className: 'tabs' }, ...GROUPS.map(([k, n]) => el('button', { textContent: n, onclick: () => { this.tab = k; this.find.value = ''; this.list(); } }))); this.grid = el('div', { className: 'grid', onclick: e => { const b = e.target.closest('button'); if (b && b.dataset.f !== this.now) this.take(b.dataset.f); } });
    this.all = el('div', { hidden: true }, this.find, this.tabs, this.grid); this.box.replaceChildren(el('div', { className: 'now' }, this.pic, this.name, this.more), this.all); this.open(false);
  }
  open(on) { this.all.hidden = !on; this.more.textContent = on ? 'Done' : 'Change'; if (on) { this.tab = groupOf(this.now); this.find.value = ''; this.drawn = ''; this.list(); } }
  show(id) { // null: no logo on the car, so nothing to choose
    this.box.hidden = !id; if (!id || id === this.now) return; this.now = id; this.name.textContent = flagOf(id).name; thumb(id, u => { if (this.now === id) this.pic.src = u; }); for (const b of this.grid.children) b.ariaPressed = b.dataset.f === id;
  }
  list() {
    const t = this.find.value.trim(), key = t || '/' + this.tab; GROUPS.forEach(([k], i) => { this.tabs.children[i].ariaPressed = !t && k === this.tab; }); if (key === this.drawn) return; this.drawn = key; const l = t ? findFlags(t) : GROUPS.find(g => g[0] === this.tab)[2];
    this.grid.replaceChildren(...l.map(id => { const i = el('img', { alt: '', loading: 'lazy', decoding: 'async' }), b = el('button', { ariaPressed: id === this.now }, i, el('span', { textContent: flagOf(id).name })); b.dataset.f = id; thumb(id, u => { i.src = u; }); return b; })); if (!l.length) this.grid.append(el('p', { textContent: 'Nothing found. Try the English name.' })); this.grid.scrollTop = 0;
  }
}
