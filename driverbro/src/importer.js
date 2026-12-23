// The import screens: find the car, choose body, engine and colour, look at it in 3D, correct the figures, take it.
import { complete, BODIES, FUELS } from './own.js';
import { PAINTS } from './cars.js';
import { find } from './models.js';
import { search, read } from './lookup.js';
const $ = id => document.getElementById(id), COLOURS = [['Gray', '#7d8286'], ...PAINTS], DRIVES = { f: 'Front', r: 'Rear', 4: 'All four' };
const ROWS = [['hp', 'Power', 'hp', v => v < 200 ? 5 : v < 600 ? 10 : 50], ['top', 'Top speed', 'km/h', () => 5], ['acc', '0 to 100', 's', v => v < 10 ? .2 : v < 30 ? .5 : 5], ['kg', 'Weight', 'kg', v => v < 4000 ? 25 : 250], ['l', 'Length', 'mm', v => v < 7000 ? 50 : 250], ['h', 'Height', 'mm', () => 25], ['d', 'Driven wheels', '']];
const el = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
// h: show(id, record) builds the car in the garage, take(id, record), undo(id), click()
export function importer(h) {
  let id = '', car = null, src = null, late = 0, run = 0; const I = { on: false };
  const step = n => { $('m1').hidden = n !== 1; $('m2').hidden = n !== 2; $('imp').classList.toggle('on', n === 1 || n === 2); $('imp').scrollTop = 0; I.on = n === 3; document.body.classList.toggle('own', n === 3); };
  const say = t => { $('mMsg').textContent = t; };
  I.open = slot => { id = slot; car = src = null; run++; $('mQ').value = ''; $('mRes').textContent = ''; say(''); $('mWeb').disabled = true; step(1); };
  I.close = () => { run++; clearTimeout(late); const was = I.on; $('mQ').blur(); step(0); if (was) h.undo(id); }; // leaves without taking the car
  I.back = () => { if (I.on) { clearTimeout(late); step(2); h.undo(id); return true; } if ($('imp').classList.contains('on')) { if ($('m1').hidden) step(1); else I.close(); return true; } return false; };
  /* ---------- 1: which car ---------- */
  const list = (items, pick) => { const L = $('mRes'); L.textContent = ''; for (const q of items) { const b = el('button', ''); b.append(el('b', q.title), el('span', q.about)); b.onclick = () => { h.click(); $('mQ').blur(); pick(q); }; L.append(b); } };
  const typed = () => { run++; const t = $('mQ').value.trim(), r = find(t); $('mWeb').disabled = t.length < 2; $('mWeb').textContent = 'Search Wikipedia'; list(r.list.map(m => ({ title: m.brand + ' ' + m.name, about: `${m.from} to ${m.to}`, m })), q => choose({ ...q.m, n: q.title, y: r.year ? Math.min(q.m.to, Math.max(q.m.from, r.year)) : Math.round((q.m.from + q.m.to) / 2) })); say(t.length > 1 && !r.list.length ? 'Not in the built-in list. Search Wikipedia, or fill it in by hand.' : ''); };
  $('mQ').oninput = typed; $('mQ').onkeydown = e => { if (e.key !== 'Enter') return; const b = $('mRes').querySelector('button'); if (b) b.click(); else if (!$('mWeb').disabled) $('mWeb').click(); };
  $('mWeb').onclick = async () => {
    const t = $('mQ').value.trim(), my = ++run, year = +(t.match(/\b(19[3-9]\d|20[0-3]\d)\b/) || [])[0] || 0; if (t.length < 2) return; h.click(); $('mQ').blur(); $('mWeb').disabled = true; say('Searching Wikipedia...');
    try {
      const r = await search(t); if (my !== run) return; $('mWeb').disabled = false; say(r.length ? 'Found on Wikipedia. Choose your car:' : 'Wikipedia has no vehicle with this name. Try only the brand and model, or fill it in by hand.');
      list(r, async q => { const mine = ++run; say('Reading the figures...'); try { const o = await read(q.title); if (mine !== run) return; const n = q.title.replace(/\s*\([^)]*\)/g, ''); say(''); choose({ n, y: year || o.from || 2010, w: o.w, wb: o.wb, kg: o.kg, d: o.d, h: o.h, bodies: (o.bodies || Object.keys(BODIES)).map(b => ({ b, l: o.l, h: o.h })), engines: o.engines || [], wiki: true }); } catch (e) { if (mine === run) say('The figures could not be loaded. Check the internet and tap the car again.'); } });
    } catch (e) { if (my === run) { $('mWeb').disabled = false; say('Wikipedia cannot be reached. Check the internet, or fill it in by hand.'); } }
  };
  $('mHand').onclick = () => { h.click(); const t = $('mQ').value.replace(/\b(19|20)\d\d\b/, '').trim(), y = +($('mQ').value.match(/\b(19[3-9]\d|20[0-3]\d)\b/) || [])[0]; choose({ n: t || 'My car', y: y || 2010, bodies: Object.keys(BODIES).map(b => ({ b })), engines: [] }); };
  /* ---------- 2: body, engine, colour ---------- */
  const group = (box, items, now, pick) => { box.textContent = ''; items.forEach((t, i) => { const b = el('button', t, i === now ? 'on' : ''); b.onclick = () => { h.click(); pick(i); }; box.append(b); }); };
  function choose(c) { const eng = c.engines.length ? c.engines : Object.entries(FUELS).map(([f, n]) => ({ n, f })), t = $('mQ').value, body = c.bodies.findIndex(b => new RegExp(({ estate: 'estate|tourer|touring|variant|avant|kombi|karavan|break|wagon', saloon: 'saloon|sedan|limousine', coupe: 'coup', cabrio: 'cabrio|convertible|roadster|spyder|spider' })[b.b] || '^$', 'i').test(t)), fuel = /diesel|tdi|cdi|cdti|hdi|dci/i.test(t) ? eng.findIndex(e => e.f === 'diesel') : -1, col = COLOURS.findIndex(q => new RegExp('\\b' + q[0].replace('Gray', 'gr[ae]y') + '\\b', 'i').test(t)); car = { ...c, eng, i: Math.max(0, body), j: Math.max(0, fuel), c: Math.max(0, col) }; draw(); step(2); }
  function draw() {
    $('mName').textContent = `${car.n}, ${car.y}`; group($('mBody'), car.bodies.map(b => BODIES[b.b][0]), car.i, i => { car.i = i; draw(); });
    group($('mEng'), car.eng.map(e => e.n + (e.hp ? `, ${e.guess ? 'about ' : ''}${e.hp} hp` : '')), car.j, j => { car.j = j; draw(); }); $('mEngT').textContent = car.engines.length ? 'Engine' : 'Fuel'; group($('mCol'), COLOURS.map(q => q[0]), car.c, c => { car.c = c; draw(); }); [...$('mCol').children].forEach((b, i) => { b.style.background = COLOURS[i][1]; b.setAttribute('aria-label', COLOURS[i][0]); b.setAttribute('aria-pressed', i === car.c); b.textContent = ''; });
  }
  $('mBack').onclick = () => { h.click(); step(1); };
  $('mShow').onclick = () => { h.click(); const b = car.bodies[car.i], e = car.eng[car.j], big = ['bus', 'digger', 'van'].includes(b.b); src = { n: car.n, y: car.y, b: b.b, l: b.l, h: b.h || car.h, w: b.w || car.w, wb: b.wb || car.wb, kg: b.kg || car.kg && car.kg + (b.b === 'estate' && car.bodies[0].b !== 'estate' ? 75 : 0), d: car.d, f: e.f, hp: e.hp, top: e.top, acc: e.acc, cyl: e.cyl, c: COLOURS[car.c][1], e: e.guess ? ['hp'] : [] }; if (big && !e.hp) src.f = 'diesel'; step(3); show(); };
  /* ---------- 3: the car itself ---------- */
  function show() { clearTimeout(late); figures(); h.show(id, complete(src)); }
  function figures() {
    const r = complete(src), L = $('oL'); $('oName').textContent = r.n; $('oTag').textContent = `${BODIES[r.b][0]}, ${r.y}, ${FUELS[r.f].toLowerCase()}`; $('oNote').textContent = ROWS.some(q => r.e.includes(q[0])) ? 'Figures with ≈ are estimates. Correct them if you know better.' : 'Rounded catalogue figures. Correct them if yours differ.';
    if (!L.children.length) for (const [k, n] of ROWS) { const d = el('div', ''), v = el('b', ''), less = el('button', '−'), more = el('button', '+'); less.setAttribute('aria-label', 'Less: ' + n); more.setAttribute('aria-label', 'More: ' + n); less.onclick = () => change(k, -1); more.onclick = () => change(k, 1); d.append(el('span', n), less, v, more); L.append(d); }
    ROWS.forEach(([k, , u], i) => { L.children[i].querySelector('b').textContent = (r.e.includes(k) ? '≈ ' : '') + (k === 'd' ? DRIVES[r.d] : `${k === 'kg' ? r[k].toLocaleString('en-US') : k === 'acc' ? r[k].toFixed(1) : r[k]} ${u}`); });
  }
  function change(k, s) { const r = complete(src); h.click(); src.e = src.e.filter(q => q !== k); if (k === 'd') { const o = ['f', 'r', '4']; src.d = o[(o.indexOf(r.d) + s + 3) % 3]; } else { const st = ROWS.find(q => q[0] === k)[3](r[k]); src[k] = Math.round((Math.round(r[k] / st) * st + s * st) * 10) / 10; src[k] = complete(src)[k]; } figures(); clearTimeout(late); late = setTimeout(show, 350); }
  $('oBack').onclick = () => { h.click(); I.back(); }; $('oClose').onclick = $('mClose').onclick = () => I.close(); $('oTake').onclick = () => { clearTimeout(late); const r = complete(src); step(0); h.take(id, r); };
  I.show = show; return I;
}
