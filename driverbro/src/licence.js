// The driver licence: a card with two sides that turns over. It shows only what the game has really saved.
//   save.pro = { id: the licence number, since: day it was issued, face: which avatar, km / sec / hits / wrecks: driven, seconds at the wheel, hard hits and total losses since that day, clean / best: km without a hard hit, now and record }
import { KIND, PLACES, placesOf, total, unlocked } from './garage.js';
import LOGO from './art/mrbali83.webp';
const ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ', f0 = n => Math.floor(n).toLocaleString('en-US'), num = (v, hi) => typeof v === 'number' && v >= 0 && v <= hi ? v : 0;
export const FACES = 6, HARD_HIT = .3; // a hit from this strength on counts against the driver
const NEED = 20, WORTH = .35, LOST = 5;  // stars need this many km; every hard hit per 100 km costs a third of a star; a total loss counts like five hits
const newId = () => { const r = crypto.getRandomValues(new Uint8Array(8)), s = [...r].map(v => ABC[v & 31]).join(''); return `DL-${s.slice(0, 4)}-${s.slice(4)}`; };
export function readPro(p, now) { // from a file, so nothing in it is trusted
  const q = p && typeof p === 'object' ? p : {}, o = { id: /^DL-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/.test(q.id) ? q.id : newId(), since: num(q.since, now + 864e5) || now, face: Math.min(FACES - 1, Math.floor(num(q.face, 99))) };
  for (const k of ['km', 'sec', 'hits', 'wrecks', 'clean', 'best']) o[k] = num(q[k], 1e9); return o;
}
// save.pic = { d: the player's own picture as a small JPEG, on: is it on the card }. It stays on this device and in the backup file: friends and the account never get it
export const readPic = p => p && typeof p === 'object' && typeof p.d === 'string' && p.d.length < 60000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(p.d) ? { d: p.d, on: p.on !== false } : null;
export const level = km => { const n = 1 + Math.floor(Math.sqrt(km / 5)), a = 5 * (n - 1) ** 2, b = 5 * n * n; return { n, part: (km - a) / (b - a), next: b }; };
export const classes = save => ['hauler', 'hxcrane', 'hxcargo'].some(id => unlocked(save, id)) ? 'B, C' : 'B'; // C is the class for trucks
export const stars = p => p.km < NEED ? null : Math.round(Math.min(5, Math.max(1, 5 - (p.hits + p.wrecks * LOST) / p.km * 100 * WORTH)) * 2) / 2;
const top = save => Math.max(0, ...Object.values(save.top || {}));
export const MEDALS = [['100 km driven', s => total(s) >= 100], ['1,000 km driven', s => total(s) >= 1000], ['5,000 km driven', s => total(s) >= 5000], ['200 km/h reached', s => top(s) >= 200], ['250 km/h reached', s => top(s) >= 250], ['50 km without a hard hit', s => s.pro.best >= 50], ['200 km without a hard hit', s => s.pro.best >= 200], ['Garage full', s => s.gar.cars.length >= PLACES], ['Truck class', s => classes(s) !== 'B'], ['First transfer', s => s.job.done >= 1], ['100 passengers', s => s.job.people >= 100], ['10 hours at the wheel', s => s.pro.sec >= 36000]];
export const drive = (p, km) => { p.km += km; p.clean += km; if (p.clean > p.best) p.best = p.clean; };
export const hit = p => { p.hits++; p.clean = 0; };
export const wrecked = p => { p.wrecks++; p.clean = 0; };
const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }), hours = s => s < 3600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.floor(s % 3600 / 60)} min`;
const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const LOOK = [['#2f8f8a', '#e2b48c'], ['#c4532f', '#8d5a3a'], ['#40597a', '#f0c9a4'], ['#8a6a2f', '#b98256'], ['#5a4a7a', '#6b432b'], ['#3f6b35', '#e8bd96']];
const GEAR = [
  '<path d="M27 47a23 25 0 0 1 46 0v14h-8V46H35v15h-8z" fill="#d8432a"/><path d="M46 22h8v23h-8z" fill="#fff6e3"/>',
  '<path d="M28 42a22 20 0 0 1 44 0z" fill="#1c140d"/><path d="M48 38h34q2 5-3 6H48z" fill="#1c140d"/>',
  '<path d="M29 40q21-28 42 0-20-9-42 0z" fill="#3a2517"/><path d="M31 46h16v6q-1 5-8 5t-8-5zM53 46h16v6q-1 5-8 5t-8-5zM47 47h6v3h-6z" fill="#1c140d"/>',
  '<path d="M29 41q21-30 42 0-21-8-42 0z" fill="#111"/><path d="M27 41h46v19H27z" fill="#222"/><path d="M31 45h38v11H31z" fill="#c9962e"/><path d="M47 28h6v13h-6z" fill="#222"/>',
  '<path d="M27 58V42q23-36 46 0v16q8 14 0 20H63q8-16 6-33-19-9-38 0-2 17 6 33H27q-8-6 0-20z" fill="#24160e"/>',
  '<path d="M26 44q24-38 48 0l-4 2q-20-8-40 0z" fill="#f3dcae"/><path d="M29 44h42v5H29z" fill="#8c3a24"/><path d="M29 49q-6 20 2 32l7-3q-6-13-3-29zM71 49q6 20-2 32l-7-3q6-13 3-29z" fill="#f3dcae"/>',
];
export const face = i => `<svg viewBox="0 0 100 110" aria-hidden="true"><path d="M0 0h100v110H0z" fill="${LOOK[i][0]}"/><path d="M10 110q2-28 40-28t40 28z" fill="#1c140d"/><path d="M42 68h16v18q-8 7-16 0z" fill="${LOOK[i][1]}"/><ellipse cx="50" cy="53" rx="20" ry="24" fill="${LOOK[i][1]}"/><path d="M41 52h4M55 52h4" stroke="#1c140d" stroke-width="3.500" stroke-linecap="round"/><path d="M43 66q7 5 14 0" fill="none" stroke="#5d2c1c" stroke-width="2.500" stroke-linecap="round"/>${GEAR[i]}</svg>`;
const star = v => { let t = ''; for (let i = 1; i <= 5; i++) t += `<i style="--f:${Math.min(1, Math.max(0, v - i + 1)) * 100}%"></i>`; return t; };
const row = (a, b) => `<dt>${a}</dt><dd>${b}</dd>`;
export function front(save, game) {
  const p = save.pro, km = total(save), l = level(km + save.job.xp), s = stars(p);
  return `<header><b>Driver licence</b><span>${game}</span></header><div class="dlF">${save.pic && save.pic.on ? `<img class="me" src="${save.pic.d}" alt="Your photo">` : face(p.face)}<div><strong>${esc(save.nick || 'Driver')}</strong><dl>${row('Licence no.', esc(save.acct ? save.acct.id : p.id))}${row('Class', classes(save))}${row('Level', l.n)}${row('Driven', f0(km) + ' km')}${row('Rating', s ? `<span class="dlS" role="img" aria-label="${s} of 5 stars">${star(s)}</span>` : `After ${NEED} km`)}</dl></div><img src="${LOGO}" alt="MrBali83.eu"></div><u><i style="transform:scaleX(${l.part.toFixed(3)})"></i></u>`;
}
export function back(save) {
  const p = save.pro, won = MEDALS.filter(m => m[1](save)).length, own = save.gar.cars.filter(id => KIND[id]).length;
  return `<div class="dlM"></div><dl>${row('Cars in the garage', `${own}, ${placesOf(save)} places`)}${row('Transfers done', f0(save.job.done))}${row('Passengers', f0(save.job.people))}${row('Scrap earned', f0(save.job.won))}${row('Time at the wheel', hours(p.sec))}${row('Hard hits, total losses', `${f0(p.hits)}, ${f0(p.wrecks)}`)}${row('Best run without a hit', f0(p.best) + ' km')}${row('Achievements', `${won} of ${MEDALS.length}`)}${row('Registered', day(save.acct && save.acct.since || p.since))}</dl>`;
}
export class Licence {
  constructor(h) { // h: { $, save, game, click(), changed(), pick: opens the phone's picker, or null }
    this.h = h; this.turned = false; const { $, save } = h;
    $('dl').onclick = () => { h.click(); this.turned = !this.turned; $('dl').classList.toggle('turn', this.turned); $('dl').setAttribute('aria-label', this.turned ? 'Driver licence, back. Tap to turn' : 'Driver licence, front. Tap to turn'); };
    $('dlName').onchange = $('dlName').oninput = () => { save.nick = $('dlName').value.replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 14); h.changed(); this.draw(); };
    $('dlW').onclick = e => { const b = e.target.closest('button'); if (b && b.dataset.v === 'me') { h.click(); if (save.pic && !save.pic.on) { save.pic.on = true; h.changed(); this.show(); } else h.pick(); } else if (b) { h.click(); if (save.pic) save.pic.on = false; save.pro.face = +b.dataset.v; h.changed(); this.show(); } };
    $('dlX').onclick = () => { h.click(); save.pic = null; h.changed(); this.show(); };
  }
  own(d) { const p = readPic({ d }); if (!p) return false; this.h.save.pic = p; this.h.changed(); this.show(); return true; }
  show() { const { $, save, pick } = this.h, pic = save.pic, mine = !!pic && pic.on; $('dlName').value = save.nick; $('dlW').innerHTML = Array.from({ length: FACES }, (_, i) => `<button data-v="${i}" class="${i === save.pro.face && !mine ? 'on' : ''}" aria-label="Avatar ${i + 1}" aria-pressed="${i === save.pro.face && !mine}">${face(i)}</button>`).join('') + (pick || pic ? `<button data-v="me" class="me${mine ? ' on' : ''}" aria-pressed="${mine}">${pic ? `<img src="${pic.d}" alt="">` : ''}<span>${mine ? 'Change photo' : pic ? 'Use my photo' : 'Your photo'}</span></button>` : ''); $('dlX').hidden = !pic; $('dlA').innerHTML = MEDALS.map(m => `<li class="${m[1](save) ? 'on' : ''}">${m[0]}</li>`).join(''); $('dlN').textContent = `Time, hits and rating count from ${day(save.pro.since)}, the day your licence was issued.`; this.draw(); }
  draw() { const { $, save, game } = this.h; $('dl').style.fontSize = $('dl').clientWidth / 27 + 'px'; $('dlf').innerHTML = front(save, game); $('dlb').innerHTML = back(save); }
}
