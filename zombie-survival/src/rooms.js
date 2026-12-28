// The cards of the lobby: open games of this game and of the other two, filtered and in order.
export const LIMITS = [0, 5, 10, 15, 20]; // minutes of a time attack, 0: no end
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
export const full = g => g.n >= g.max;
export function choose(list, f) { // f: { mode: '' | 'level' | 'rush', free, map: -1 or number, sort: 'ping' | 'players' }
  const far = g => g.ping ?? 1e9; return list.filter(g => (!f.mode || (f.mode === 'rush') === g.r) && (!f.free || !full(g)) && (f.map < 0 || g.m === f.map))
    .sort((a, b) => full(a) - full(b) || (f.sort === 'players' ? b.n - a.n || far(a) - far(b) : far(a) - far(b) || b.n - a.n) || (a.code < b.code ? -1 : 1));
}
export const doing = g => g.r ? `Time attack${g.t ? `, ${g.t} min` : ''}${g.l ? `, wave ${g.l}` : ''}` : g.l ? `Level ${g.l}` : 'Levels';
export function card(g, MAPS, join) { // join(password)
  const d = el('div', '', 'lob'), pic = el('span', '', 'mp'), a = el('div'), top = el('div', '', 'lt'), b = el('button', full(g) ? 'Full' : 'Join', 'jn'); pic.style.setProperty('--m', g.m); d.dataset.code = g.code;
  top.append(el('b', MAPS[g.m]), el('span', g.ping === null || g.ping === undefined ? 'Ping –' : `Ping ${g.ping} ms`, 'pg')); a.append(top, el('p', `${doing(g)}${g.l ? '' : ', not started yet'}`), el('p', `${g.n} of ${g.max}: ${g.who.join(', ')}`, 'who')); b.disabled = full(g); b.dataset.code = g.code; d.append(pic, a, b);
  if (g.k) { b.textContent = full(g) ? 'Full' : 'Locked'; b.onclick = () => { if (d.querySelector('input')) return; const row = el('div', '', 'pw'), i = el('input'), ok = el('button', 'Join', 'jn'); i.placeholder = 'Password'; i.maxLength = 16; i.autocomplete = 'off'; i.setAttribute('aria-label', 'Password'); ok.onclick = () => { if (i.value.trim()) join(i.value.trim()); }; i.onkeydown = e => { if (e.key === 'Enter') ok.click(); }; row.append(i, ok); d.append(row); b.hidden = true; i.focus(); }; }
  else b.onclick = () => join(''); return d;
}
export function guest(g, name, go) { // a room of one of the other games
  const d = el('div', '', 'lob other'), a = el('div'), top = el('div', '', 'lt'), b = el('button', full(g) ? 'Full' : 'Open', 'jn'); top.append(el('b', name)); a.append(top, el('p', g.place || 'Open game'), el('p', `${g.n} of ${g.max}: ${g.name}`, 'who')); b.disabled = full(g); b.onclick = go; d.append(a, b); return d;
}
