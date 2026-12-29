// Battles with friends: up to four phones in one yard. Each phone drives its own car and tells the others where it is. One of them, the lead, also drives the
// computer's cars and the ones without a make, and keeps the points, the flags, the pick-ups and the clock. When the lead is gone, the next one in line does it.
// What happens to a car is settled on the phone that drives it: the others only tell it "I hit you". Points and flags are settled by the lead.
// Everything that arrives comes from somebody else's phone, so it is looked at before it is used.
import { Room, Track, Lobby, commonLobby, newCode } from 'engine';
import { isFlag } from 'zombie/flags.js';
import { pose, knock } from './bodies.js';
import { friendCar, RIVALS } from './fleet.js';
import { KIT } from './guns.js';
import { MODES } from './battle.js';
export const TALK = 1; // phones with another number cannot play with this one
const BEAT = .066, SILENT = 3500, HOWS = ['gun', 'blast', 'ram', 'wall', 'nitro', 'void'], KINDS = ['rocket', 'homing', 'mine'], WHAT = ['taken', 'down', 'back', 'saved', 'won']; // seconds between two positions, milliseconds of silence until somebody counts as gone
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), whole = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, fine = (l, n, most = 1e4) => Array.isArray(l) && l.length >= n && l.every(v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < most), r2 = v => Math.round(v * 100) / 100, r1 = v => Math.round(v * 10) / 10, r3 = v => Math.round(v * 1000) / 1000, ID = /^[A-Z2-9]{8}$/;
export const word = (v, n) => typeof v === 'string' ? v.replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, n) : '';
const settings = p => ({ kind: Array.isArray(p) && Object.hasOwn(MODES, p[0]) ? p[0] : 'scrap', foes: Array.isArray(p) && whole(p[1], 1, 3) ? p[1] : 3, level: Array.isArray(p) && whole(p[2], 0, 2) ? p[2] : 0 });
// who sits where: { no, v, k, lv, sky, run, l: [[phone, seat]...], ai: [[seat, rival]...] }. l is also the order in which they take the lead
function plan(d) {
  if (!d || !whole(d.no, 1, 1e9) || !whole(d.v, 1, 1e6) || !Object.hasOwn(MODES, d.k) || !whole(d.lv, 0, 2) || !Array.isArray(d.l) || !Array.isArray(d.ai) || !d.l.length || d.l.length + d.ai.length > 4) return null; const used = new Set(), ids = new Set();
  for (const q of d.l) { if (!Array.isArray(q) || typeof q[0] !== 'string' || !ID.test(q[0]) || ids.has(q[0]) || !whole(q[1], 0, 3) || used.has(q[1])) return null; ids.add(q[0]); used.add(q[1]); } for (const q of d.ai) { if (!Array.isArray(q) || !whole(q[0], 0, 3) || used.has(q[0]) || !whole(q[1], 0, RIVALS.length - 1)) return null; used.add(q[0]); }
  return { no: d.no, v: d.v, k: d.k, lv: d.lv, sky: d.sky ? 1 : 0, run: d.run ? 1 : 0, l: d.l.map(q => [q[0], q[1]]), ai: d.ai.map(q => [q[0], q[1]]) };
}
export class Party {
  constructor(G, o) { // o: { url, key, all: the four fighters, mine() -> { n, c, f, p }, begin(late), reseat(), back(), over(winner), changed(), say(big, small, seconds), chime(), want() }
    this.G = G; this.o = o; this.go = null; this.on = false; this.out = false; this.last = 0; this.by = ''; this.why = ''; this.made = false; this.open = false; this.hits = new Map(); this.bumps = new Map(); this.felt = new Map(); this.beatT = this.saveT = this.hitT = this.askT = 0; this.half = 0; this.dirty = false; this.done = false; this.lead = ''; this.gates = {}; const net = { url: o.url, key: o.key };
    this.room = new Room({ ...net, prefix: 'scrapland', max: 4, version: TALK, soon: ['go', 'in', 'x', 'b', 'w', 'r', 'f', 'e'], info: () => this.info(), on: { state: (s, why) => this.state(s, why), join: p => this.join(p), info: p => { this.read(p); o.changed(); }, leave: p => { if (this.on || !this.done) this.said(`${p.fr.name} has left`); this.look(); o.changed(); }, data: (p, k, d) => this.data(p, k, d), event: (k, x) => { if (k === 'version') { this.why = x ? 'Your friend has a newer ScrapLand. Update yours.' : 'Your friend has an older ScrapLand and has to update it.'; o.changed(); } else if (k === 'direct') o.changed(); } } });
    const ad = () => this.open && this.room.live ? { code: this.room.code, n: this.room.peers.size + 1, name: this.o.mine().n, ...this.set, run: this.running } : null;
    this.lobby = new Lobby({ ...net, topic: `scrapland-open-${TALK}`, mine: () => { const a = ad(); return a && { code: a.code, n: a.n, name: a.name, k: a.kind, lv: a.level, r: a.run ? 1 : 0 }; }, more: d => Object.hasOwn(MODES, d.k) ? { kind: d.k, level: whole(d.lv, 0, 2) ? d.lv : 0, run: d.r === 1, max: 4 } : null, want: () => o.want() && !this.room.on, changed: () => o.changed() });
    this.common = commonLobby({ ...net, game: 'scrap', mine: () => { const a = ad(); return a && { v: TALK, code: a.code, n: a.n, max: 4, name: a.name, at: MODES[a.kind].n }; }, want: () => o.want() && !this.room.on, changed: () => o.changed() });
  }

  /* ---------- the room ---------- */
  now() { return window.MANUAL ? this.G.t * 1000 : performance.now(); }
  get peers() { return [...this.room.peers.values()]; }
  get me() { return this.room.id; }
  info() { const m = this.o.mine(); return { n: m.n, c: m.c, f: m.f, p: m.p, h: this.made ? 1 : 0, o: this.open ? 1 : 0, a: this.away ? 1 : 0, b: this.on && !this.done ? this.go.no : 0 }; }
  read(p) { const i = p.info && typeof p.info === 'object' ? p.info : {}, f = p.fr ||= { heard: 0, rest: 0, gone: false, quit: 0, key: '' }, k = JSON.stringify(i.c || ''); f.id = p.id; f.name = word(i.n, 14) || 'Friend'; f.flag = isFlag(i.f) ? i.f : '83'; f.host = i.h === 1; f.open = i.o === 1; f.away = i.a === 1; f.busy = whole(i.b, 1, 1e9) ? i.b : 0; f.set = settings(i.p); if (f.key !== k && k.length < 3000) { f.key = k; f.car = friendCar(i.c); } return f; }
  tell() { if (this.room.live) this.room.hello(); } // something about me has changed
  create(open) { this.leave(); this.why = ''; this.came = false; this.made = true; this.open = open; this.last = 0; this.asked = 0; this.room.enter(newCode()); this.o.changed(); }
  enter(code) { this.leave(); this.why = ''; this.made = this.open = false; this.last = 0; this.asked = 0; this.came = true; this.room.enter(code); this.o.changed(); }
  leave() { this.quit(); this.room.leave(); }
  state(s, why) { if (s === 'off') { this.made = this.open = false; this.why = why === 'full' ? 'That battle is full.' : why; this.look(); } this.o.changed(); }
  said(t) { this.o.say('', t, 1.8); }
  join(p) { this.read(p); this.said(`${p.fr.name} is here`); this.o.chime(); if (this.on && this.leads && !this.done) this.room.send('go', { ...this.go, run: 1 }, p); this.o.changed(); }
  host() { // whoever opened it chooses and starts. If that phone is away, the one that is here longest. '' is me
    const l = [{ id: '', h: this.made, s: this.room.since || 0 }, ...this.peers.filter(p => !p.fr.away).map(p => ({ id: p.id, h: p.fr.host, s: p.since }))].sort((a, b) => b.h - a.h || a.s - b.s || (a.id < b.id ? -1 : 1)); return l[0].id; }
  get boss() { const p = this.room.peers.get(this.host()); return p ? p.fr : null; } // the friend who starts, or null when it is me
  get set() { const b = this.boss; return b ? b.set : settings(this.o.mine().p); }
  get running() { if (this.on && !this.done) return this.go.no; for (const p of this.peers) if (p.fr.busy) return p.fr.busy; return 0; } // the battle the others are in
  get others() { return !!this.go && this.go.l.some(([id]) => id !== this.me && this.here(id)); }
  here(id) { const p = this.room.peers.get(id); return !!p && p.fr.quit !== this.go.no; }

  /* ---------- who sits where ---------- */
  launch() { // I start a battle for everybody in the room
    const s = this.set, ids = [this.me, ...this.peers.filter(p => !p.fr.away).map(p => p.id)], n = Math.max(1 + s.foes, ids.length), riv = RIVALS.map((_, i) => i); for (let i = riv.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [riv[i], riv[j]] = [riv[j], riv[i]]; }
    this.go = { no: Math.max(this.last, ...this.peers.map(p => p.fr.busy)) + 1, v: 1, k: s.kind, lv: s.level, sky: Math.random() < .75 ? 0 : 1, run: 0, l: ids.map((id, i) => [id, i]), ai: riv.slice(0, n - ids.length).map((r, i) => [ids.length + i, r]) }; this.by = this.me; this.room.send('go', this.go); this.enterBattle(false); }
  enterBattle(late) { const t = this.now(); this.last = this.go.no; this.on = true; this.done = this.out = false; this.asked = this.endN = 0; this.hits.clear(); this.bumps.clear(); this.felt.clear(); this.gates = {}; this.beatT = this.hitT = 0; this.saveT = 0; this.lead = ''; for (const p of this.peers) { p.fr.heard = t + 5000; p.fr.gone = false; p.fr.quit = 0; } this.o.begin(late); this.dirty = true; this.tell(); this.o.changed(); } // 5 seconds: building the cars takes a phone a moment
  heardGo(p, d) {
    const g = plan(d), c = this.go; if (!g) return; if (c && c.no >= g.no && (c.no > g.no || c.v > g.v || c.v === g.v && this.by <= p.id)) return; const mine = g.l.some(q => q[0] === this.me);
    if (!mine) { p.fr.busy = g.no; if (this.on && c.no === g.no) this.ask(); this.o.changed(); return; } // they went on without me: ask to be let in again
    const same = this.on && c.no === g.no && !this.done; if (g.run && !same && this.asked !== g.no) return; /* a battle I have left */ const was = this.out; this.go = g; this.by = p.id; this.last = g.no; p.fr.heard = Math.max(p.fr.heard, this.now()); if (same) { this.out = false; this.gates = {}; this.o.reseat(); if (was) this.o.back(); this.o.changed(); } else this.enterBattle(g.run === 1); }
  ask() { const no = this.running; if (!no) return; this.asked = no; this.room.send('in', [no]); } // let me in, or: I am back
  admit(p) { // the lead gives somebody a seat: the old one, one of the computer's, or a free one
    const g = this.go, i = g.l.findIndex(q => q[0] === p.id); p.fr.quit = 0; p.fr.gone = false; p.fr.heard = this.now() + 5000; if (i >= 0) g.l.push(g.l.splice(i, 1)[0]); else { let s = -1; if (g.ai.length) { const q = [...g.ai].sort((a, b) => this.o.all[a[0]].score - this.o.all[b[0]].score)[0]; g.ai.splice(g.ai.indexOf(q), 1); s = q[0]; } else s = [0, 1, 2, 3].find(k => !g.l.some(q => q[1] === k)) ?? -1; if (s < 0) return; g.l.push([p.id, s]); } this.spread(p); }
  spread(p) { const g = this.go; g.v++; g.run = 1; this.by = this.me; this.gates = {}; this.room.send('go', g); this.o.reseat(); this.dirty = true; this.saveT = 0; if (p) for (const m of this.G.guns.mines) this.room.send('w', this.shot(m), p); this.o.changed(); } // everybody hears who sits where now, p also which mines lie about
  look() { // the lead: whoever has gone is replaced by the computer
    if (!this.on || this.done || !this.leads) return; const g = this.go, l = g.l.filter(([id]) => id !== this.me && !this.here(id)); if (!l.length) return; for (const q of l) { g.l.splice(g.l.indexOf(q), 1); const free = RIVALS.map((_, i) => i).filter(i => !g.ai.some(a => a[1] === i)); g.ai.push([q[1], free[Math.random() * free.length | 0]]); } this.spread(); }
  quit() { if (!this.go) return; if (this.on) this.room.send('quit', [this.go.no]); this.on = this.out = false; this.asked = 0; this.go = null; this.G.net = null; for (const f of this.o.all) f.far = null; for (const r of this.G.traffic.l) r.far = null; for (const b of this.G.bases) b.far = null; this.tell(); }
  hide(on) { // this app goes to the background, or comes back
    if (this.away === on) return; this.away = on; if (!this.room.on) return; if (this.on && !this.done && this.others) { if (on) { this.out = true; this.room.send('out', [this.go.no]); this.room.flush(); } else { const t = this.now(); for (const p of this.peers) if (!p.fr.gone) p.fr.heard = t + 1500; this.ask(); } } this.tell(); }

  /* ---------- who drives what ---------- */
  owner(seat) { const q = this.go.l.find(q => q[1] === seat); return q ? q[0] : this.lead; }
  front() { /* the first in line that answers */ const t = this.now(); for (const [id] of this.go.l) { if (id === this.me) { if (!this.out) return id; } else { const p = this.room.peers.get(id); if (p && this.here(id) && !p.fr.gone && t - p.fr.heard < SILENT) return id; } } return this.me; }
  get leads() { return this.lead === this.me; }
  target(c) { const G = this.G; return c < 10 ? G.fighters.find(f => f.i === c) : c < 20 ? G.traffic.l[c - 10] : null; }
  code(o) { return o ? o.soft ? 10 + o.i : o.i : -1; }
  phone(c) { return c < 10 ? this.owner(c) : c < 20 ? this.lead : this.owner(c - 20 >> 1); } // that looks after it
  roles(all) { // one look at every car and garage: mine or somebody else's
    const L = this.front(); if (L === this.lead && !all) return; if (L === this.me && this.out) this.out = false; const was = this.lead; this.lead = L; const G = this.G, far = (o, c) => { const no = this.phone(c) === this.me; if (no === !o.far) return; o.track = no ? null : new Track(); o.far = no ? null : { hurt: (n, by, how) => this.harm(c, n, by, how), bump: (x, z, rx, rz, v, by) => this.bump(c, x, z, rx, rz, v, by) }; if (o.car) { o.car.om.set(0, 0, 0); o.car.power = 1; } if (o.brain) o.brain.back = 0; if (o.soft) { o.goal = null; o.hand.back = 0; if (no && !o.on) o.wait = 1 + Math.random() * 4; } };
    for (const f of G.fighters) far(f, f.i); for (const r of G.traffic.l) far(r, 10 + r.i); G.bases.forEach((b, i) => { const no = this.owner(i) === this.me; b.far = no ? null : { hurt: (k, n) => this.harm(20 + 2 * i + k, n, null, 'gun') }; }); if (was && was !== L && L === this.me) { this.dirty = true; this.look(); } }
  harm(c, n, by, how) { const k = `${c}|${by && by.score !== undefined ? by.i : -1}|${Math.max(0, HOWS.indexOf(how))}`; this.hits.set(k, (this.hits.get(k) || 0) + n); }
  bump(c, x, z, rx, rz, v, by) { if (!(v > 1.2) || !by) return; const k = `${c}|${this.code(by)}`, b = this.bumps.get(k); if (!b) this.bumps.set(k, [x, z, rx, rz, v]); else { b[0] += x; b[1] += z; if (v > b[4]) { b[2] = rx; b[3] = rz; b[4] = v; } } }
  first(o, by, v) { // two phones see one crash: whoever is told of it first counts, the other only when it was much harder
    if (!by || !by.far && !o.far) return true; const k = `${this.code(o)}|${this.code(by)}`, t = this.now(), f = this.felt.get(k); if (f && t - f[0] < 600 && v < f[1] * 1.6) return false; this.felt.set(k, [t, v]); return true; }

  /* ---------- what I tell ---------- */
  say(k, d, to) { if (!this.on || !this.room.on) return; if (to && to === this.me) return; const p = to && this.room.peers.get(to); if (to && !p) return; this.room.send(k, [this.go.no, ...d], p || undefined); }
  shot(o) { return [this.go.no, KINDS.indexOf(o.k || 'mine'), o.id, r2(o.x), r2(o.y || 0), r2(o.z), r3(o.a || 0), r3(o.up || 0), r1(o.v || 0), o.by.i, this.code(o.to), r1(o.t || 0)]; }
  fired(o) { this.say('w', this.shot(o).slice(1)); }
  burst(o, x, y, z, to) { this.say('b', [KINDS.indexOf(o.k || 'mine'), o.id, r2(x), r2(y), r2(z), o.by.i, this.code(to)]); }
  died(o, by, how) { this.say('x', [this.code(o), by && by.score !== undefined ? by.i : -1, Math.max(0, HOWS.indexOf(how)), o.soft ? o.gen : o.lives]); this.beatT = 0; }
  toy(q, vx, vz, v, by) { this.say('t', [q.i, r1(clamp(vx, -40, 40)), r1(clamp(vz, -40, 40)), r1(clamp(v, 0, 40)), by && by.score !== undefined ? by.i : -1]); }
  took(p, f, k) { this.say('p', [p.i, f.i]); }
  flag(what, q, f) { if (this.leads) { this.say('f', [WHAT.indexOf(what), q.i, f && f.i !== undefined && f.car ? f.i : -1, r1(q.x), r1(q.z)]); this.dirty = true; } }
  ended(w) { this.say('e', [w ? w.i : -1, this.scores()]); this.done = true; this.tell(); this.o.changed(); }
  scores() { return this.o.all.map(f => this.G.fighters.includes(f) ? [f.score, f.kills, f.smashed, f.flags, f.deaths] : 0); }
  flags() { const F = this.G.battle.flags; return F ? F.map(q => q ? [q.state === 'home' ? 0 : q.state === 'taken' ? 1 : 2, q.by ? q.by.i : -1, r1(q.x), r1(q.z)] : 0) : 0; }
  packet() {
    const G = this.G, c = [], r = [], at = v => [r2(v.p.x), r2(v.p.y), r2(v.p.z), r1(v.v.x), r1(v.v.y), r1(v.v.z), r3(v.q.x), r3(v.q.y), r3(v.q.z), r3(v.q.w), r2(v.steer)];
    for (const f of G.fighters) if (!f.far) { const v = f.car, a = f.aim; c.push([f.i, (f.alive ? 1 : 0) | (f.on ? 2 : 0) | (G.guns.t - (f.firedAt ?? -9) < .16 ? 4 : 0) | (v.brake > .1 ? 8 : 0) | (v.rev || v.thr < -.05 ? 16 : 0), f.lives, Math.ceil(f.life), ...at(v), a ? r2(a.yaw) : 0, a ? r2(a.up) : 0, r1(f.shield)]); }
    if (this.leads) { this.half ^= 1; for (const q of G.traffic.l) if (q.i % 2 === this.half && q.i < G.traffic.most) r.push([q.i, q.gen, q.k, q.hue || 0, (q.alive ? 1 : 0) | (q.on ? 2 : 0) | (q.car.brake > .1 ? 8 : 0), Math.ceil(Math.max(0, q.life)), ...at(q.car)]); } return { n: this.go.no, t: Math.round(this.now()), c, r };
  }

  /* ---------- once a picture ---------- */
  step(dt) { // before the physics: everybody else's cars are put where they are now
    if (!this.on) return; const G = this.G, t = this.now(); for (const p of this.peers) if (!p.fr.gone && t - p.fr.heard > SILENT + 500 && this.go.l.some(q => q[0] === p.id)) this.lost(p); this.roles(); if ((this.askT -= dt) < 0) { this.askT = 1; this.look(); const l = !this.done && !this.leads && this.room.peers.get(this.lead); this.endN = l && !l.fr.busy && !l.fr.away ? this.endN + 1 : 0; if (this.endN > 2) { this.done = true; G.battle.finish(); this.tell(); this.o.changed(); return; } } /* the lead says that no battle is on, but its last word got lost: it is over */
    for (const f of G.fighters) if (f.far && f.on) this.place(f, dt); for (const r of G.traffic.l) if (r.far && r.on) this.place(r, dt);
  }
  place(o, dt) { const s = this.o_ ||= { p: [0, 0, 0], v: [0, 0, 0], q: [0, 0, 0, 1], steer: 0 }, k = o.track.at(this.now(), s); if (!k) return; s.steer = k.steer; pose(o.car, s, dt); }
  lost(p) { p.fr.gone = true; for (const f of this.G.fighters) if (this.owner(f.i) === p.id && f.on && this.go.l.some(q => q[0] === p.id && q[1] === f.i)) f.gone(); } // silent: the car leaves the yard, the seat is kept
  send(dt) { // after the physics
    if (!this.on || !this.room.on || this.out) return; const G = this.G, B = G.battle; if ((this.hitT -= dt) < 0 && (this.hits.size || this.bumps.size)) { this.hitT = .11; const h = new Map(), r = new Map(), put = (m, c, v) => { const id = this.phone(c); if (id === this.me) return; m.has(id) ? m.get(id).push(v) : m.set(id, [v]); }; for (const [k, n] of this.hits) { const [c, by, how] = k.split('|').map(Number); put(h, c, [c, r1(n), by, how]); } for (const [k, b] of this.bumps) { const [c, by] = k.split('|').map(Number); put(r, c, [c, by, ...b.map(r2)]); } this.hits.clear(); this.bumps.clear(); for (const [id, l] of h) this.say('h', [l], id); for (const [id, l] of r) this.say('r', [l], id); }
    for (const b of G.bases) if (!b.far) { const g = b.told, k = g.slice(0, 4).join(); if (this.gates[b.i] !== k) { this.gates[b.i] = k; this.say('g', g); } }
    if (this.leads && !this.done && ((this.saveT -= dt) < 0 || this.dirty && this.saveT < .85)) { this.saveT = 1; this.dirty = false; this.say('s', [Math.round(B.left * 10), this.scores(), this.flags(), G.pickups.told]); }
    if ((this.beatT -= dt) < 0) { this.beatT = Math.max(0, this.beatT + BEAT); let near = 999, m = this.G.me(); for (const f of G.fighters) if (f.far && f.on) near = Math.min(near, Math.sqrt((f.x - m.x) ** 2 + (f.z - m.z) ** 2)); this.room.fast(this.packet(), this.done && !G.fighters.some(f => !f.far && f.speed > .3), near, 60); }
  }

  /* ---------- what I hear ---------- */
  data(p, k, d) {
    if (!p.fr) return; if (k === 'go') { this.heardGo(p, d); return; } if (k === 'fast') { this.fast(p, d); return; } if (!Array.isArray(d) || !this.go || d[0] !== this.go.no) return; const a = d.slice(1), G = this.G, seat = this.go.l.find(q => q[0] === p.id), seats = [...seat ? [seat[1]] : [], ...p.id === this.lead ? this.go.ai.map(q => q[0]) : []], from = i => seats.includes(i) ? G.fighters.find(f => f.i === i) || null : null;
    if (k === 'in') { if (this.on && !this.done && (this.leads || p.id === this.lead)) { const was = this.lead; if (was === p.id) { p.fr.gone = true; this.roles(); } if (this.leads) this.admit(p); } return; } if (k === 'out') { this.lost(p); p.fr.rest = this.now() + 800; this.roles(); return; } if (k === 'quit') { p.fr.quit = d[0]; p.fr.busy = 0; if (this.on && !this.done) this.said(`${p.fr.name} has left the battle`); this.lost(p); this.roles(); this.look(); this.o.changed(); return; } if (!this.on || !seat) return;
    if (k === 'h') { for (const h of Array.isArray(a[0]) ? a[0].slice(0, 20) : []) if (fine(h, 4)) this.hurt(h, from(h[2])); }
    else if (k === 'r') { for (const h of Array.isArray(a[0]) ? a[0].slice(0, 12) : []) if (fine(h, 7)) this.rammed(h, h[1] < 10 ? from(h[1]) : p.id === this.lead ? this.target(h[1]) : null); }
    else if (k === 'x') { if (fine(a, 4)) this.fell(p, a); }
    else if (k === 'w') { if (fine(a, 11, 1e6) && whole(a[0], 0, 2)) { const by = from(a[8]), l = a[0] === 2 ? G.guns.mines : G.guns.list; if (by && !l.some(o => o.id === a[1])) { const o = { k: KINDS[a[0]], by, id: a[1], x: a[2], y: a[3], z: a[4], a: a[5], up: a[6], v: clamp(a[7], 0, 80), to: this.target(a[9]) || null, t: clamp(a[10], 0, 99) }; a[0] === 2 ? G.guns.lay(o) : G.guns.launch(o); } } }
    else if (k === 'b') { if (fine(a, 7, 1e6) && whole(a[0], 0, 2)) { const by = G.fighters.find(f => f.i === a[5]); if (by && Math.abs(a[2]) < 120 && Math.abs(a[4]) < 120) G.guns.burst(a[1], KINDS[a[0]], a[2], a[3], a[4], by, this.target(a[6])); } }
    else if (k === 't') { const q = fine(a, 5) && G.toys.l[a[0]]; if (q) { if (q.kind === 'boom' && !a[3]) G.toys.bang(q, from(a[4])); else G.toys.fly(q, clamp(a[1], -40, 40), clamp(a[2], -40, 40), clamp(a[3], 0, 40), from(a[4])); } }
    else if (k === 'p') { const q = fine(a, 2) && G.pickups.pads[a[0]]; if (q) { q.kind = ''; q.wait = (q.best ? 26 : 15) + Math.random() * 12; q.mute = G.pickups.t + 1.5; } }
    else if (k === 'g') { if (fine(a, 6) && whole(a[0], 0, 3) && this.owner(a[0]) === p.id) G.bases[a[0]].tell([a[0], a[1], clamp(a[2], 0, 500), clamp(a[3], 0, 500), clamp(a[4], 0, 60), clamp(a[5], 0, 60)]); }
    else if (p.id === this.lead) { if (k === 's') this.world(a); else if (k === 'f') this.flagged(a); else if (k === 'e' && !this.done) { this.count(a[1]); this.finish(this.o.all[a[0]]); } }
  }
  hurt([c, n, , how], by) { // somebody hit what I look after
    n = clamp(n, 0, 90); if (c >= 20) { const b = this.G.bases[c - 20 >> 1]; if (b && !b.far) b.hurt(c & 1, n); return; } const o = this.target(c); if (o && !o.far) o.hurt(n, by, HOWS[how] || 'gun'); }
  rammed([c, , x, z, rx, rz, v], by) { const o = this.target(c); if (!o || !by || o.far || !o.on || !this.first(o, by, v)) return; const m = o.car.m * 16, l = Math.sqrt(x * x + z * z) || 1, k = Math.min(1, m / l); this.felt.delete(`${this.code(o)}|${this.code(by)}`); knock(o.car, x * k, z * k, clamp(rx, -4, 4), clamp(rz, -4, 4), clamp(v, 0, 40), by.car); }
  fell(p, [c, by, how, n]) { const o = this.target(c); if (!o || !o.far || this.phone(c) !== p.id) return; const k = this.G.fighters.find(f => f.i === by) || null; if (o.soft) { if (o.gen === n && o.alive) o.explode(k, HOWS[how]); return; } if (o.alive && n > o.lives) { o.lives = n - 1; o.explode(k, HOWS[how]); } else if (o.quiet || o.alive) this.G.fell(o, k, HOWS[how]); o.quiet = false; } // its new car may be here before the news of the old one
  fast(p, d) {
    if (!this.on || !d || d.n !== this.go.no || typeof d.t !== 'number' || !this.go.l.some(q => q[0] === p.id)) return; const t = this.now(); if (p.fr.heard < t) p.fr.heard = t; if (p.fr.gone) { if (t < p.fr.rest) return; p.fr.gone = false; }
    for (const q of Array.isArray(d.c) ? d.c.slice(0, 4) : []) if (fine(q, 18) && whole(q[0], 0, 3) && this.owner(q[0]) === p.id) { const f = this.target(q[0]); if (f && f.far) this.fighter(f, q, d.t, t); }
    if (p.id === this.lead) for (const q of Array.isArray(d.r) ? d.r.slice(0, 8) : []) if (fine(q, 17, 1e6) && whole(q[0], 0, this.G.traffic.l.length - 1)) { const r = this.G.traffic.l[q[0]]; if (r.far) this.runner(r, q, d.t, t); }
  }
  at(q, i, f = {}) { return { p: q.slice(i, i + 3), v: q.slice(i + 3, i + 6).map(v => clamp(v, -60, 60)), q: q.slice(i + 6, i + 10), steer: q[i + 10], ...f }; }
  fighter(f, q, dt, t) { const [, bits, lives, life] = q; if (!(bits & 2)) { if (f.on) f.gone(); return; } const s = this.at(q, 4); if (Math.abs(s.p[0]) > 150 || Math.abs(s.p[2]) > 150) return;
    if (bits & 1) { if (lives < f.lives) return; if (!f.on || !f.alive || lives > f.lives) { f.lives = lives; f.quiet = false; f.enter(s.p[0], s.p[2], 0); f.track.clear(); pose(f.car, s, .02); } f.deadT = 0; f.life = clamp(life, 1, f.most); } else if (f.alive) { f.deadT ||= t; if (t - f.deadT > 3000) { f.lives = lives - 1; f.quiet = true; f.explode(null, 'gun'); } } else if (!f.on) return;
    f.track.add(dt, t, s); f.firing = !!(bits & 4); f.car.brake = bits & 8 ? 1 : 0; f.car.rev = !!(bits & 16); f.aim = { o: null, yaw: q[15], up: q[16], t: 1 }; f.shield = clamp(q[17], 0, 20); }
  runner(r, q, dt, t) { const [, gen, k, hue, bits, life] = q; if (!(bits & 2)) { if (r.on) r.leave(); return; } if (!whole(k, 0, 2) || !whole(hue, 0, 8)) return; const s = this.at(q, 6); if (Math.abs(s.p[0]) > 150 || Math.abs(s.p[2]) > 150) return;
    if (!r.on || r.gen !== gen) { if (r.on) r.leave(); if (!(bits & 1)) return; r.enter(s.p[0], s.p[2], 0, k, hue); r.gen = gen; r.track.clear(); pose(r.car, s, .02); r.deadT = 0; } if (bits & 1) { r.life = clamp(life, 1, r.most); r.deadT = 0; } else if (r.alive) { r.deadT ||= t; if (t - r.deadT > 3000) r.explode(null, 'gun'); } r.car.brake = bits & 8 ? 1 : 0; r.track.add(dt, t, s); }

  /* ---------- the lead's word on the battle ---------- */
  count(l) { if (!Array.isArray(l)) return; this.o.all.forEach((f, i) => { const s = l[i]; if (fine(s, 5) && this.G.fighters.includes(f)) [f.score, f.kills, f.smashed, f.flags, f.deaths] = s.map(v => clamp(Math.round(v), 0, 999)); }); this.G.battle.ahead(); }
  world([left, sc, fl, pads]) {
    const B = this.G.battle, L = left / 10; if (!B.on || !(L >= 0 && L < 1000)) return; if (Math.abs(B.left - L) > .35) { B.left = L; B.t = B.M.time - L; } this.count(sc); this.G.pickups.tell(pads);
    if (B.flags && Array.isArray(fl)) B.flags.forEach((q, i) => { const s = fl[i]; if (!q || !fine(s, 4)) return; const by = this.G.fighters.find(f => f.i === s[1]) || null, st = ['home', 'taken', 'down'][s[0]]; if (st === q.state && (st !== 'taken' || by === q.by)) return; if (q.by && q.by.carry === i) q.by.carry = null; if (st === 'taken' && by) { q.state = 'taken'; q.by = by; by.carry = i; } else if (st === 'down') B.lay(q, null, clamp(s[2], -90, 90), clamp(s[3], -90, 90)); else if (st === 'home') B.home(q); });
  }
  flagged(a) { const B = this.G.battle; if (!fine(a, 5) || !B.flags) return; const what = WHAT[a[0]], q = B.flags[a[1]], f = this.G.fighters.find(o => o.i === a[2]) || null; if (!what || !q || !f && what !== 'back') return; if (what === 'taken') B.take(q, f); else if (what === 'down') B.lay(q, f, clamp(a[3], -90, 90), clamp(a[4], -90, 90)); else if (what === 'won') { f.flags++; B.won(q, f); } else B.home(q); this.G.flagSaid(what, q, f, true); }
  finish(w) { const B = this.G.battle; this.done = true; B.close(w && this.G.fighters.includes(w) ? w : null); this.tell(); this.o.changed(); }
}
