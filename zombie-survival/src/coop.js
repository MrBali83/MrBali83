// Playing together: up to four phones in one room, in the same run against the same dead. There is no server that runs the game. Every zombie and every
// person is moved by the phone whose car is nearest to them, and the others only show it. When another car comes closer, that phone takes over.
// The one who has played longest runs the clock and the levels. Everything that arrives comes from other people's phones, so it is checked before use.
import { decal, isFlag } from './flags.js';
import * as THREE from 'three';
import { LAND } from './land.js';
import { ANIMALS, LIVES } from './animals.js';
import { LIMITS } from './rooms.js';
import { Room, Track, newCode, cleanCode, goodCode, CODE, dress, swing, fresh as undamaged } from 'engine';
import { CARS, HORN, buildCar, lookOf, lookKey } from 'driverbro/cars.js';
import { SLOTS, valid, guest, guestOf } from 'driverbro/own.js';
import { dressGear } from './gear.js';
import { EMPTY, gearOf } from './arms.js';
import { slotsOf, holes } from './seats.js';
import { fitCab } from './benches.js';

// A number out of a text, 53 bits (cyrb53, public domain)
const mix53 = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909); b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); };
export const VERSION = 29; // of what the phones tell each other: only the same number plays together
const SICK = 20; // an infected animal: this and its place in FOLK
const KINDS = ['walker', 'runner', 'brute', 'giant', 'giant', 'giant'] /* 4 the XXL giant, 5 the growing one */, FOLK = ['man', 'robe', 'camel', 'deer', 'boar', 'reindeer', 'fox', 'dog', 'horse', 'bear', 'zebra', 'tiger', 'elephant'], F = { play: 1, menu: 2, down: 4, away: 8, lights: 16, high: 32, brake: 64, hazard: 128, back: 256, left: 512, right: 1024, horn: 2048, zap: 4096, aux: 524288, remote: 1048576, gate: 2097152, work: 4194304 }, OPEN = ['hood', 'boot', 'doorL', 'doorR', 'doorBL', 'doorBR']; // what stands open follows the flags
const num = (v, lo, hi) => typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null, r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), goodId = i => typeof i === 'string' && /^[A-Z2-9]{3}[0-9a-z]{1,8}$/.test(i);
const nice = s => String(s ?? '').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 14) || 'Friend';
const known = (id, own) => { if (!SLOTS.includes(id)) return CARS.some(c => c.id === id) ? id : null; const d = valid(own), g = d && guest(d); return g ? g.id : null; }; // an imported car comes with its figures
const list = (d, n) => Array.isArray(d) ? d.slice(0, n) : [];
export const seeded = id => { let a = 5381; for (const c of id) a = (a * 33 ^ c.charCodeAt(0)) >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }; // the same looks on every phone

const NX = 9, NZ = 5; let cone = null; // the light in front of a friend's car lies on the ground
function pool(scene) {
  if (!cone) { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'), d = g.createImageData(128, 64); for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) { const u = (x + .5) / 128, v = Math.abs((y + .5) / 32 - 1), k = Math.exp(-((v / (.16 + .74 * u)) ** 2) * 3) * Math.min(1, u * 9) * (1 - u) ** 1.5 * (v < .97 ? 1 : 0), i = (y * 128 + x) * 4; d.data.set([255 * k, 226 * k, 176 * k, 255], i); } g.putImageData(d, 0, 0); cone = new THREE.CanvasTexture(c); cone.colorSpace = THREE.SRGBColorSpace; }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, NX - 1, NZ - 1), new THREE.MeshBasicMaterial({ map: cone, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.frustumCulled = false; m.renderOrder = 2; m.visible = false; scene.add(m); return m;
}

export class Coop {
  // g: what the game offers: { scene, car, me, run, dead, folk, shots, env, height, ... } and the calls used below
  constructor(g, net) {
    this.g = g; this.all = new Map(); this.killed = new Map(); this.hurts = new Map(); this.deaths = []; this.broken = []; this.gone = new Set(); this.had = new Map(); this.wants = new Map(); this.base = 0; this.mine = 0; this.total = 0; this.no = 0; this.j = 0; this.n = 0; this.told = ''; this.why = ''; this.V = new THREE.Vector3(); this.Q = new THREE.Quaternion(); this.handT = 0; this.spare = {}; this.lim = 0; this.prefix = net.prefix;
    this.room = new Room({ max: 4, version: VERSION, soon: ['h', 'r'], ...net, info: () => ({ c: this.badge(), name: g.name(), open: this.public, rush: this.rush, max: this.room.o.max, lim: this.lim, top: g.top() }), on: {
      state: (s, why) => { this.why = why; if (s === 'off') this.public = false; if (s === 'again' && this.was === 'on') g.say('', 'Connection lost. Trying again', 2); this.was = s; g.changed(); },
      join: p => { this.heed(p); this.add(p); g.say('', `${p.pal.name} is here`, 2); }, info: p => { this.heed(p); if (!p.pal) return; if (p.info.top !== p.pal.top) { p.pal.top = p.info.top; g.changed(); } const n = nice(p.info.name); if (n !== p.pal.name) { p.pal.name = n; g.changed(); } },
      leave: p => { if (!p.pal) return; if (this.room.on) g.say('', `${p.pal.name} left`, 2); this.remove(p); }, data: (p, k, d) => { if (p.pal) this.data(p.pal, k, d); },
      event: (k, x) => { if (k === 'dry') g.say('', 'Backup connection used up for this month', 3); if (k === 'version') this.why = x ? 'Your friend has a newer version. Update your game first.' : 'Your friend has an older version and needs to update.'; g.changed(); } } });
    setInterval(() => this.send(), 100);
  }
  get on() { return this.room.on; }
  get list() { return [...this.all.values()]; }
  get playing() { return this.list.filter(f => f.play); }
  get live() { return this.on && this.g.run.on && this.playing.some(f => f.st && f.st.no === this.no); } // somebody else is in my run
  get up() { return this.playing.filter(f => !(f.flags & (F.down | F.away))); }
  get awake() { const now = performance.now(); return this.playing.filter(f => !(f.flags & F.away) && now - f.last < 3500); } // they answer, so they can lead
  get boss() { return !this.live || !this.awake.some(f => f.st && f.st.no === this.no && (f.j < this.j || f.j === this.j && f.peer.id < this.room.id)); }
  get size() { return this.live ? 1 + this.playing.length : 1; }
  get riding() { return this.live ? this.playing.reduce((n, f) => n + f.in.length, 0) : 0; }
  world() { const a = this.awake.filter(f => f.st), l = (a.length ? a : this.playing.filter(f => f.st)).sort((a, b) => a.j - b.j || (a.peer.id < b.peer.id ? -1 : 1)); return l.length ? { ...l[0].st, from: l[0] } : null; } // the run the others are in
  seat() { const ids = [this.room.id, ...this.room.peers.keys()].sort(); return Math.max(0, ids.indexOf(this.room.id)); }
  id() { return this.room.on ? this.room.id.slice(0, 3) + (this.n++).toString(36) : 'AAA' + (this.n++).toString(36); }
  open(all = false, rush = false, o = {}) { this.ownSet = o; this.enter(this.own = newCode()); this.made = true; this.public = all; this.rush = this.ownRush = rush; } // all: everybody sees it in the list. o: { max players, lim minutes of a time attack, pw, level to start at }
  enter(code, pw = '') { this.kept = null; this.why = ''; this.told = ''; const o = code === this.own && this.ownSet || {}; pw = pw || o.pw || ''; this.locked = !!pw; this.room.o.prefix = this.prefix + (pw ? '-' + mix53(code + pw) : ''); /* with a password the room itself has another address: who has it wrong stands in an empty one */ this.room.o.max = o.max || 4; this.lim = o.lim || 0; this.given = code === this.own; this.saw = false; this.pre = o.level ? { level: o.level } : null; this.room.enter(code); this.made = this.public = false; this.rush = code === this.own && !!this.ownRush; } // rush: this room plays the time attack
  get creator() { return this.on && (this.made || this.room.code === this.own); } // also after coming back with the code
  get top() { return this.public ? 0 : Math.max(0, ...[...this.room.peers.values()].map(p => Math.min(44, Math.floor(+(p.info && p.info.top)) || 0))); } // the highest level a friend in my private game has reached. Strangers do not count
  get host() { return this.list.find(f => f.host) || null; }
  get station() { // the guns on the gas station belong to whoever created the game. They stay when that player leaves
    if (this.creator) return this.kept = this.g.mine().base; const h = this.host; if (h && h.base) this.kept = h.base; return this.kept || { mg: 0, gat: 0, lamp: 0, bags: 0 };
  }
  heed(p) { if (!this.made && p.info.open === true) this.public = true; if (!this.made && p.info.rush === true) this.rush = true; if (!this.made && !this.given) { this.given = true; const { max, lim } = p.info; if ([2, 3, 4].includes(max)) this.room.o.max = max; if (LIMITS.includes(lim)) this.lim = lim; } } // whoever joins an open room keeps it open when the others leave. My own private room stays private, whatever arrives
  get waits() { if (this.on && this.world()) this.saw = true; const h = this.on && !this.creator && !this.saw && this.host; return h && !(h.flags & F.away) ? h.name : ''; } // whoever created the game starts it the first time. After that anybody can try again
  close() { if (!this.on) return; this.room.send('end', 1); setTimeout(() => this.leave(), 350); } // for everybody
  get ad() { // what the list says about this room. One phone speaks for all
    if (!this.on || !this.room.live || !this.public || this.away || document.hidden) return null; const now = performance.now(); if (this.list.some(f => !(f.flags & F.away) && now - f.last < 4000 && f.peer.id < this.room.id)) return null;
    const g = this.g, st = !g.run.on && this.world(); return { code: this.room.code, n: Math.min(this.room.o.max, 1 + this.all.size), x: this.room.o.max, who: this.list.map(f => f.name), k: this.locked ? 1 : 0, t: this.rush ? this.lim : 0, m: st ? st.m : g.map(), l: g.run.on ? Math.min(999, g.run.rush || g.run.level) : st ? st.r || st.l : 0, r: this.rush ? 1 : 0, name: nice(g.name()) };
  }
  leave() { this.stop(); this.room.leave(); }

  /* ---------- a run ---------- */
  begin(st) { this.saw = true; // st: join this run, null: a new one
    this.no = st ? st.no : 1 + Math.floor(Math.random() * 1e9); this.j = Date.now(); this.killed.clear(); this.hurts.clear(); this.deaths.length = this.broken.length = 0; this.gone.clear(); this.had.clear(); this.wants.clear(); this.mine = this.total = this.base = 0; this.level = st ? st.l : 0; for (const f of this.all.values()) { f.sum = f.st && f.st.no === this.no && f.st.l === this.level ? f.st.n : 0; f.tot = f.st ? f.st.tot : 0; }
    if (st) { this.base = Math.max(0, st.got - this.counted()); this.room.send('ask', 1, st.from.peer); }
  }
  counted() { let n = this.mine; for (const f of this.all.values()) n += f.sum || 0; return n; }
  next(level) { this.level = level; this.mine = this.base = 0; for (const f of this.all.values()) f.sum = f.st && f.st.no === this.no && f.st.l === level ? f.st.n : 0; }
  saved() { this.mine++; this.total++; }
  got() { return this.base + this.counted(); }
  stop() { if (!this.on || !this.g.run.on) return; this.handAll(); this.g.run.on = false; this.send(true); }
  hide() { if (!this.live) return; this.away = true; this.handAll(); this.send(true); }
  back() { if (!this.away) return; this.away = false; this.j = Date.now(); this.told = ''; }

  /* ---------- the others ---------- */
  add(p) { const f = p.pal = { peer: p, name: nice(p.info.name), id: '', model: null, gear: null, D: undamaged(), in: [], flags: 0, play: false, j: 0, st: null, sum: 0, tot: 0, last: 0, life: 100, track: new Track(), out: { p: [0, 0, 0], v: [0, 0, 0], q: [0, 0, 0, 1] }, x: 0, y: 0, z: 0, a: 0, sp: 0, spin: 0, steer: 0, dv: [0, 0], felt: [0, 0], bump: null, pins: [], leans: [] };
    f.col = { x: 0, z: 0, hx: 2, hz: .9, pr: .7, ca: 1, sa: 0, r: 2.3, h: 1.4, y: 0, m: 1, vx: 0, vz: 0, kind: 'car', push: (jx, jz, px, pz, vn) => { const m = f.col.m, b = (this.touchAt = performance.now(), f.bump) || (f.bump = [0, 0, 0, 0, 0]); b[0] += jx; b[1] += jz; if (vn >= b[4]) { b[2] = px - f.x; b[3] = pz - f.z; b[4] = vn; } f.felt[0] -= jx; f.felt[1] -= jz; f.dv[0] += jx / m; f.dv[1] += jz / m; f.col.vx += jx / m; f.col.vz += jz / m; } }; // felt here at once, the news from the other phone follows
    this.all.set(p.id, f); { const c = p.info.c; this.wear(f, Array.isArray(c) && known(c[0]) || 'nomad'); } this.room.send('car', this.look(), p); this.g.changed(); }
  remove(p) { const f = p.pal; p.pal = null; this.base += f.st && f.st.l === this.level ? f.sum || 0 : 0; this.all.delete(p.id); this.g.honk(null, f, 0); this.park(f); if (f.pool) this.g.scene.remove(f.pool); this.orphans(f.peer.id); this.g.changed(); }
  park(f) { if (!f.model) return; this.g.scene.remove(f.model.root); (this.spare[f.model.look] || (this.spare[f.model.look] = [])).push(f.model); f.model = null; }
  wear(f, id, look, gear, D) {
    if (look || f.id !== id) f.look = lookOf(id, look); const L = lookKey(id, f.look), g = JSON.stringify(gear || EMPTY);
    if (!f.model || f.model.look !== L) { this.park(f); f.id = id; f.spec = CARS.find(c => c.id === id) || guestOf(id); const M = f.model = (this.spare[L] || []).pop() || buildCar(id, this.g.env, f.look); if (!M.slots) { M.slots = slotsOf(M, id); M.glassMat.transparent = true; M.glassMat.depthWrite = false; if (M.cab) fitCab(M, id); } M.root.visible = false; this.g.scene.add(M.root); f.worn = ''; const q = M.geo, c = f.col; c.hx = (q.x1 - q.x0) / 2; f.mx = (q.x1 + q.x0) / 2; c.hz = q.hw; c.r = Math.hypot(c.hx, c.hz); c.h = f.spec.phys.h; c.m = f.spec.phys.m; f.D = undamaged(); M.rebuild([]); dress(M, f.D); }
    if (f.worn !== g) { f.worn = g; f.gear = dressGear(f.model, gear || EMPTY, this.g.env); } if (D) { f.D = D; f.model.rebuild(D.hits); dress(f.model, D); } if (f.mag) decal(f.model, ...f.mag); this.g.layer(f.model.root);
  }
  /* Each state of this car has a number, and every hello says the newest one. Whoever knows an older one asks for it: a phone that was asleep forgets the others, and they do not notice */
  mark() { const m = this.g.mine(), key = JSON.stringify([m.car, lookKey(m.car, m.look), m.gear, m.mag, m.base, this.g.me.in, m.D.hits.length, m.D.off]); if (key !== this.seen) { this.seen = key; this.rev = Math.max((this.rev || 0) + 1, Math.floor(Date.now() / 1000)); } return this.rev; }
  badge() { try { return [this.g.mine().car, this.mark()]; } catch (e) { return null; } } // before the first car is there
  missing(now) { for (const f of this.all.values()) { const c = f.peer.info && f.peer.info.c; if (!Array.isArray(c) || !(num(c[1], 0, 1e12) > (f.mark || 0))) f.askT = 0; else if (!f.askT) f.askT = now + 1200; else if (now > f.askT) { f.askT = now + 2500; this.room.send('look', 1, f.peer); } } }
  look() { const m = this.g.mine(), D = m.D; return { c: this.mark(), car: m.car, own: m.own, look: m.look, gear: m.gear, mag: m.mag, base: m.base, host: this.creator ? 1 : 0, in: this.g.me.in.map(c => this.g.cloth(c)), hits: D.hits.slice(-20), off: D.off }; }

  /* ---------- what arrives ---------- */
  data(f, k, d) {
    const g = this.g, same = g.run.on && f.play && f.st && f.st.no === this.no;
    if (k === 'fast') { this.fast(f, d); return; }
    if (k === 'look') { const now = performance.now(); if (now - (f.gaveT || -9e9) > 1000) { f.gaveT = now; this.room.send('car', this.look(), f.peer); } return; }
    if (k === 'end') { if (f.host) g.closed(f.name); return; }
    if (k === 'car') { const id = d && typeof d === 'object' && known(d.car, d.own); if (!id) return; const D = undamaged(), v3 = (a, m) => list(a, 3).map(v => num(v, -m, m)); for (const h of list(d.hits, 20)) { const p = v3(h && h.p, 8), q = v3(h && h.d, 1.5), s = num(h && h.s, 0, .5); if (p.length === 3 && q.length === 3 && !p.includes(null) && !q.includes(null) && s !== null) D.hits.push({ p, d: q, s }); } for (const n of list(d.off, 40)) if (typeof n === 'string' && g.isPart(n)) D.off.push(n); f.in = list(d.in, 16).map(i => num(i, 0, 99) | 0); { const b = d.base && typeof d.base === 'object' ? d.base : {}; f.mark = num(d.c, 0, 1e12) || 0; f.base = { mg: num(b.mg, 0, 4) | 0, gat: num(b.gat, 0, 4) | 0, lamp: num(b.lamp, 0, 1) | 0, bags: num(b.bags, 0, 1) | 0, flag: isFlag(b.flag) ? b.flag : '' }; f.mag = Array.isArray(d.mag) ? [num(d.mag[0], 0, 2) | 0, isFlag(d.mag[1]) ? d.mag[1] : ''] : [0, '']; f.host = d.host === 1 && !this.creator; } this.wear(f, id, d.look, gearOf({ gear: { x: d.gear } }, 'x'), D); g.changed(); return; }
    if (k === 'ask') { if (g.run.on) this.room.send('world', { no: this.no, m: g.map(), x: [...this.gone].slice(0, 400), c: g.wrecks().map(([i, c]) => [i, r2(c.x), r2(c.z), r2(c.a)]), t: g.things().filter(o => o.id).map(o => this.tell(o)) }, f.peer); return; }
    if (!d || typeof d !== 'object') return;
    if (k === 'world') { if (g.run.on && d.no === this.no && d.m === g.map()) { for (const i of list(d.x, 400)) this.smash([i, 0, 0, 0, 0], f, true); for (const c of list(d.c, 60)) this.shove(c, true); this.lie(d.t); } return; }
    if (!same) return;
    if (k === 'r') this.bumped(f, d);
    else if (k === 'k') for (const e of list(d, 60)) { if (!Array.isArray(e) || !goodId(e[0])) continue; this.fell(e[0], num(e[1], -1, 1) || 0, num(e[2], -1, 1) || 0, typeof e[3] === 'string' ? e[3] : ''); }
    else if (k === 'h') for (const e of list(d, 60)) { if (!Array.isArray(e) || !goodId(e[0])) continue; const n = num(e[1], 0, 1e6), o = this.find(e[0]); if (n === null || !o || o.life <= 0) continue; if (o.k) g.maul(o, n, f.peer.id, e[2] === 1); else g.hit(o, n, num(e[2], -1, 1) || 0, num(e[3], -1, 1) || 0, num(e[4], 0, 10) || 0, f.peer.id); }
    else if (k === 'o') for (const e of list(d, 60)) this.takeOver(e, f);
    else if (k === 'b') { if (goodId(d.id)) { this.killed.set(d.id, performance.now()); const i = g.folk.findIndex(p => p.id === d.id); if (i >= 0) g.folk.splice(i, 1); } }
    else if (k === 'd') { if (d.m === g.map()) this.lie(d.l); }
    else if (k === 'p') { if (goodId(d.id)) this.wanted(d, f); }
    else if (k === 'x') { if (d.m === g.map()) for (const e of list(d.l, 40)) if (Array.isArray(e)) this.smash(e, f); }
    else if (k === 't') { if (same && this.boss && (d.a === 1 || d.a === 2)) g.coilAsked(f, d.a); } /* somebody asks for the coil: only the leader answers, so it can't be given away twice */
    else if (k === 'l') { const v = list(d && d.v, 4), o = d && d.m === g.map() && goodId(v[0]) && this.find(v[0]), n = num(v[1], 1, 8191); if (o && !o.k && n !== null) g.tornHeard(o, n | 0, num(v[2], -1, 1) || 0, num(v[3], -1, 1) || 0); }
    else if (k === 'q' || k === 'Q') { if (d.m !== g.map()) return; const v = list(d.v, 5), n = v.slice(0, k === 'q' ? 5 : 4).map(x => num(x, -400, 400)); if (n.length < (k === 'q' ? 5 : 4) || n.includes(null)) return; g.rocketHeard(k, k === 'q' ? n : [...n, list(v[4], 40).filter(goodId)]); } /* a rocket starts, a rocket goes off */
    else if (k === 'c') { if (d.m === g.map()) for (const e of list(d.l, 20)) this.shove(e); }
  }
  get touching() { return performance.now() - (this.touchAt || -1e4) < 300; }
  get pushed() { return performance.now() - (this.pushAt || -1e4) < 450; }
  bumped(f, d) { // a friend's phone saw our cars touch: the push counts here too, less what this phone has already felt of the same crash
    const v = list(d, 5).map(x => num(x, -500, 500)); if (v.length < 5 || v.includes(null) || !f.shown) return; const { car } = this.g, m = car.s.m; let jx = v[0], jz = v[1]; const l0 = Math.hypot(jx, jz); if (l0 < 1e-3 || Math.hypot(f.x - car.p.x, f.z - car.p.z) > 16) return; this.pushAt = performance.now();
    const nx = jx / l0, nz = jz / l0, had = Math.max(0, f.felt[0] * nx + f.felt[1] * nz), j = Math.min(l0, m * 25) - had; f.felt[0] -= nx * Math.min(had, l0); f.felt[1] -= nz * Math.min(had, l0); if (j <= 0) return;
    const far = Math.hypot(v[2], v[3]), k = far > car.x1 ? car.x1 / far : 1; car.hitAt(this.V.set(v[2] * k, 0, v[3] * k), new THREE.Vector3(nx, 0, nz), j, Math.max(0, v[4]) * j / l0, 1, 'car', 0);
  }
  /* what lies on the ground. Whoever drives over it says so and waits a moment: did two want the same thing, the lower room number has it */
  tell(o) { return [o.id, o.kind === 'can' ? 1 : o.kind === 'rpg' ? 2 : 0, o.crate ? 1 : 0, r1(o.x), r1(o.z), r1(o.t)]; }
  dropped(o) { if (this.live) this.room.send('d', { m: this.g.map(), l: [this.tell(o)] }); }
  torn(id, m, dx, dz) { if (this.live && this.on) this.room.send('l', { m: this.g.map(), v: [id, m, r2(dx), r2(dz)] }); } // limbs that came off
  rocket(k, v) { if (this.live) this.room.send(k, { m: this.g.map(), v }); }
  askCoil(a) { const w = this.world(); if (w) this.room.send('t', { a }, w.from.peer); }
  shed(id) { if (id && this.live) { this.had.set(id, ''); this.room.send('p', { id, w: 1 }); } }
  lie(l) { for (const e of list(l, 16)) { if (!Array.isArray(e) || !goodId(e[0]) || this.had.has(e[0]) || this.wants.has(e[0])) continue; const v = e.slice(1, 6).map(x => num(x, -300, 300)); if (v.length === 5 && !v.includes(null)) this.g.shared(v[0] === 1 ? 'can' : v[0] === 2 ? 'rpg' : 'ak', !!v[1], v[2], v[3], e[0], Math.max(0, v[4])); } }
  claim(id, get) { if (!id || !this.live) { get(); return; } if (this.had.has(id) || this.wants.has(id)) return; this.wants.set(id, { at: performance.now(), get }); this.room.send('p', { id }); }
  wanted(d, f) { const { id } = d, w = this.wants.get(id); if (w && d.w !== 1 && this.room.id < f.peer.id || this.had.get(id) === 'me') { this.room.send('p', { id, w: 1 }, f.peer); return; } this.wants.delete(id); this.had.set(id, f.peer.id); this.g.lostThing(id, w ? f.name : ''); }
  settle() { for (const [id, w] of this.wants) if (performance.now() - w.at > 350) { this.wants.delete(id); this.had.set(id, 'me'); w.get(); } }
  smash(e, f, quiet) { const v = e.slice(0, 5).map(x => num(x, -500, 500)); if (v.length < 5 || v.includes(null)) return; const i = v[0]; if (this.gone.has(i)) return; this.gone.add(i); this.g.knockOut(i, { vx: v[1], vz: v[2], x: v[3] || f.x, z: v[4] || f.z, quiet }); }
  shove(e, now) { const v = list(e, 4).map(x => num(x, -500, 500)); if (v.length === 4 && !v.includes(null)) this.g.putWreck(v[0], v[1], v[2], v[3], now); }
  find(id) { return this.g.dead.find(z => z.id === id) || this.g.folk.find(p => p.id === id); }
  fell(id, dx, dz, by) { if (this.killed.has(id)) return; const o = this.find(id); this.killed.set(id, performance.now()); if (!o || o.life <= 0) return; if (o.k && ANIMALS[o.k]) o.bit = dz === 1 ? 1 : 0; if (o.k) this.g.maul(o, 1e9, by || 'x', dx === 1); else this.g.hit(o, 1e9, dx, dz, 3, by || 'x', true); }
  takeOver(e, f) { // somebody hands one of theirs over to me
    if (!Array.isArray(e) || !goodId(e[0]) || this.killed.has(e[0])) return; const o = this.put(e, f); if (!o) return; o.far = null; o.since = performance.now(); o.keep = e[7] === 1 ? performance.now() + 7000 : 0; o.raid = !o.k && e[7] > 1 ? e[7] === 3 ? 1 : 0 : null; if (e[7] === 1 && !o.k) o.heard = 6;
  }
  put(e, f) { // [id, kind, x, z, dir, life, state, ...]: shows it, new or known
    const g = this.g, person = e[1] >= 10, kind = person ? FOLK[e[1] - 10] : KINDS[e[1]], here = !ANIMALS[kind] || LIVES[g.map()].includes(kind) /* a friend who is still on the last island must not send its camels to this one */, v = e.slice(2, 7).map(x => num(x, -400, 1e5)); if (!kind || !here || v.length < 5 || v.includes(null) || Math.abs(v[0]) > 300 || Math.abs(v[1]) > 300) return null; const [x, z, dir, life, state] = v, now = performance.now();
    let o = this.find(e[0]); if (o && !!o.k !== person) return null; if (o && o.life <= 0) return null;
    if (!o) { if (person ? g.folk.length > 60 : g.dead.length > 110) return null; o = person ? g.newPerson(kind, x, z, e[0], num(e[8], -1, 20)) : g.spawn(kind, x, z, e[0]); if (!person && e[1] > 3) g.mutate(o, e[1] - 3, num(e[8], 0, 1) || 0); if (!person && e[1] === 1 && e[8] >= SICK) { const b = FOLK[e[8] - SICK]; if (b && ANIMALS[b] && LIVES[g.map()].includes(b)) g.infect(o, b); } o.nx = o.lx = x; o.nz = o.lz = z; o.nvx = o.nvz = 0; o.dir = dir; o.life = life; o.far = f.peer.id; }
    else if (!o.far) o.nvx = o.nvz = 0; // mine until now
    else { const s = Math.max(.05, (now - (o.seen || now)) / 1000), far = Math.hypot(x - o.nx, z - o.nz) > 6; o.nvx = far || s > 1 ? 0 : (x - o.nx) / s; o.nvz = far || s > 1 ? 0 : (z - o.nz) / s; const c = Math.hypot(o.nvx, o.nvz); if (c > 9) { o.nvx *= 9 / c; o.nvz *= 9 / c; } if (far) { o.x = x; o.z = z; } }
    o.nx = x; o.nz = z; o.nd = dir; if (o.boss === 2) { g.feed(o, num(e[8], 0, 1) || 0); o.life = life; } /* it eats, so it can gain */ else o.life = Math.min(o.life, life); if (o.boss) o.max = Math.max(o.max, life); o.state = state; o.seen = now; if (person) { o.sinkTo = num(e[7], -4, 0) || 0; o.home = state === 1; o.hid = state === 3; o.gone = o.home || o.hid; if (o.hid) { o.x = o.nx; o.z = o.nz; } } else o.raider = e[7] === 1; return o;
  }
  fast(f, d) {
    if (!d || typeof d !== 'object' || !Array.isArray(d.c) || d.c.length !== 14 || !Array.isArray(d.s) || d.s.length !== 34) return; const a = d.c.map(v => num(v, -1e13, 1e13)), s = d.s.map(v => num(v, -1e13, 1e13)); if (a.includes(null) || s.includes(null) || Math.abs(a[1]) > 400 || Math.abs(a[3]) > 400 || Math.abs(a[2]) > 100) return; const q = a.slice(7, 11), l = Math.hypot(...q); if (l < .5) return; const now = performance.now(), g = this.g;
    if (!f.track.add(a[0], now, { p: a.slice(1, 4), v: a.slice(4, 7).map(x => Math.min(60, Math.max(-60, x))), q: q.map(x => x / l), steer: Math.min(1, Math.max(-1, a[11])) })) return;
    const flags = a[12] & 8388607, was = f.flags; f.flags = flags; f.waves = a[12] >> 23 & 3; /* how many waves this phone still has to deal with; versions before 0.50.0 say 0 */ f.play = !!(flags & F.play); f.last = now; f.workT = flags & F.work ? f.workT || now : 0; /* since when the station works on that car */ f.life = Math.min(100, Math.max(0, a[13])); f.j = s[1]; if (f.play !== !!(was & F.play)) g.changed();
    const st = { no: s[0], l: Math.min(999, Math.max(1, s[2] | 0)), e: Math.min(99, Math.max(0, s[3] | 0)), clock: Math.min(300, Math.max(0, s[4])), goal: Math.min(40, Math.max(1, s[5] | 0)), m: Math.min(LAND, Math.max(0, s[6] | 0)), n: Math.min(60, Math.max(0, s[7] | 0)), tot: Math.max(0, s[8] | 0), got: Math.min(60, Math.max(0, s[9] | 0)), kills: Math.min(1e6, Math.max(0, s[10] | 0)), base: [Math.min(999, Math.max(0, s[11] | 0)), Math.min(100, Math.max(0, s[12])), ...s.slice(13, 17).map(v => Math.min(100, Math.max(0, v)))], have: { mg: Math.min(4, Math.max(0, s[17] | 0)), gat: Math.min(4, Math.max(0, s[18] | 0)), lamp: s[19] ? 1 : 0, bags: s[20] ? 1 : 0 }, r: Math.min(999, Math.max(0, s[29] | 0)), t: Math.min(36e3, Math.max(0, s[30])), coil: [Math.min(3, Math.max(0, s[31] | 0)), Math.min(60, Math.max(0, s[32])), Math.min(2e6, Math.max(0, s[33] | 0))], worn: s.slice(21, 29).map(v => Math.min(1e5, Math.max(0, Math.floor(v)))) }; if (!this.kept && !this.creator && !this.host && st.have.mg + st.have.gat + st.have.lamp + st.have.bags) this.kept = st.have; f.st = st; if (f.play !== !!(was & F.play)) g.changed(); /* the buttons in the garage say it */
    if (!g.run.on || !f.play || this.away) { f.tot = st.tot; return; }
    if (st.no !== this.no) { f.tot = st.tot; const w = this.world(); if (w && w.from === f && (f.j < this.j || f.j === this.j && f.peer.id < this.room.id)) g.join(w); return; } // two started at the same moment: the earlier one counts
    const boss = this.world(), rules = boss && boss.from === f && !this.boss; if (st.l > this.level) g.levelTo(st); if (st.l === this.level) { if (st.m === g.map()) g.pumps(st); if (boss && boss.from === f && !this.boss) { g.coilHeard(st.coil, this.coilOf !== f); this.coilOf = f; } /* the leader says what the Tesla coil does. The first word of a new leader is only taken over */ if (st.n < f.sum) this.base += f.sum - st.n; /* came back into the run: starts counting again */ f.sum = st.n; if (rules && st.r) { if (st.r > g.run.rush) g.floodTo({ ...st, from: f }); if (Math.abs(st.t - g.run.time) > 1.2) g.run.time = st.t; if (Math.abs(st.clock - g.run.clock) > 1.2) g.run.clock = st.clock; } else if (rules) { if (st.got > this.got()) this.base += st.got - this.got(); if (st.goal !== g.run.goal) g.run.goal = st.goal; if (st.e > g.run.extra) g.waveTo({ ...st, from: f }); if (Math.abs(st.clock - g.run.clock) > 1.2) g.run.clock = st.clock; } }
    if (st.tot < f.tot) f.tot = st.tot; if (st.tot > f.tot) { const n = Math.min(10, st.tot - f.tot); f.tot = st.tot; g.paid(n, f.name); }
    if (st.m === g.map()) for (const e of list(d.z, 110)) if (Array.isArray(e) && goodId(e[0]) && !this.killed.has(e[0])) { const o = this.find(e[0]); if (o && !o.far && (now - (o.since || 0) < 1500 || f.peer.id > this.room.id)) continue; /* mine */ const p = this.put(e, f); if (p) p.far = f.peer.id; }
    const V = this.V; for (const e of list(d.b, 12)) { const v = list(e, 6).map(x => num(x, -400, 400)); if (v.length === 6 && !v.includes(null)) { g.shots.push({ x: v[0], y: v[1], z: v[2], a: v[3], u: 0, far: Math.max(.4, v[4]), s: v[5], far0: 1 }); if (g.shots.length > 48) g.shots.shift(); const w = num(e[6], 0, 3) | 0; if (w > 1) f.aim = v[3]; /* a pistol out of a window does not turn the big guns */ else for (const o of f.leans) if (Math.abs(wrap(o.dir - v[3])) < .25) o.kick = 1; g.bang(f, v[0], v[2], w); } }
    f.leans = list(d.w, 7).filter(e => Array.isArray(e) && num(e[0], 0, 99) !== null && num(e[1], -4, 4) !== null).map(e => { const i = num(e[0], 0, 99) | 0, o = f.leans.find(q => q.i === i) || { i }; o.dir = num(e[1], -4, 4); o.side = e[2] === 1 ? 1 : -1; return o; });
    f.pins = list(d.p, 9).filter(e => Array.isArray(e) && goodId(e[0]) && e.slice(1, 6).length === 5 && e.slice(1, 6).every(v => num(v, -9, 9) !== null)); for (const [id, x, z, dir, lean, arms] of f.pins) { const o = g.dead.find(q => q.id === id); if (o && o.life <= 0 && !o.stuck) o.pin = { f, x, z, a: dir, lean, arms, t: now }; }
    if (flags & F.horn && !(was & F.horn)) this.lure(f); if (flags & F.zap && !(was & F.zap)) g.zapped(f);
  }

  /* ---------- who moves what ---------- */
  entry(o) { const p = !!o.k, st = p ? o.home ? 1 : o.hid ? 3 : 0 : o.slot ? 1 + this.g.slot(o) : o.act === 'slam' ? -2 : o.wait > .3 && o.wait < 50 ? -1 : 0, e = [o.id, p ? 10 + FOLK.indexOf(o.k) : KINDS.indexOf(o.kind) + (o.boss || 0), r1(o.x * 2) / 2, r1(o.z * 2) / 2, r2(wrap(o.dir)), Math.ceil(Math.max(1, Math.min(9e4, o.life))), st]; if (p) e.push(r2(o.sink || 0), this.g.cloth(o.tint)); else if (o.boss) e.push(0, r2(o.fed)); else if (o.beast) e.push(0, SICK + FOLK.indexOf(o.beast)); /* versions before 0.59.0 see a fast one */ else if (o.raid !== undefined && o.raid !== null) e.push(1); return e; }
  give(l, f, called) { if (!l.length) return; const now = performance.now(); this.room.send('o', l.map(o => { const e = this.entry(o); if (e[6] !== 3 || !o.k) e[6] = 0; /* who hides goes on hiding */ e[7] = called ? 1 : !o.k && o.raid !== undefined && o.raid !== null ? 2 + o.raid : 0; if (o.k) e[8] = this.g.cloth(o.tint); return e; }), f.peer); for (const o of l) { if (!o.k) { o.raider = o.raid !== undefined && o.raid !== null && !called; o.raid = null; } o.far = f.peer.id; o.nx = o.x; o.nz = o.z; o.nd = o.dir; o.nvx = o.nvz = 0; o.state = 0; o.seen = now + 900; } }
  handAll() { const l = this.up; if (!l.length) return; for (const o of this.g.dead) if (o.slot && o.life > 0) this.g.letGo(o, 1); const to = new Map(); for (const o of [...this.g.dead, ...this.g.folk]) { if (o.far || o.life <= 0 || o.home || !o.id) continue; let b = null, bd = 1e9; for (const f of l) { const d = Math.hypot(f.x - o.x, f.z - o.z); if (d < bd) { bd = d; b = f; } } if (!to.has(b)) to.set(b, []); to.get(b).push(o); } for (const [f, q] of to) if (f) for (let i = 0; i < q.length; i += 50) this.give(q.slice(i, i + 50), f); }
  hand() { // whoever is clearly nearer takes it
    const { me, dead, folk } = this.g, l = this.up.filter(f => performance.now() - f.last < 700 && f.st && f.st.no === this.no), now = performance.now(), idle = this.g.idle(); if (!l.length) return; const to = new Map();
    for (const o of [...dead, ...folk]) { if (o.far || o.life <= 0 || o.home || o.slot || o.rip || !o.id || o.getIn > 0 || o.keep > now || now - (o.since || 0) < 1200) continue; const full = o.k && !this.g.free(), mine = idle ? 1e6 : Math.hypot(me.x - o.x, me.z - o.z) + (full ? 40 : 0); let b = null, bd = mine * .75 - 1.5; for (const f of l) { if (f.flags & F.menu) continue; const d = Math.hypot(f.x - o.x, f.z - o.z) + (o.k && f.in.length >= f.seats ? 40 : 0); if (d < bd) { bd = d; b = f; } } if (b) { if (!to.has(b)) to.set(b, []); to.get(b).push(o); } }
    for (const [f, q] of to) this.give(q.slice(0, 40), f);
  }
  lure(f) { const { me, dead, folk } = this.g, now = performance.now(); this.give([...dead, ...folk].filter(o => !o.far && o.life > 0 && !o.home && !o.slot && !(o.getIn > 0) && o.id && !(o.keep > now) && Math.hypot(o.x - f.x, o.z - f.z) < (o.k ? 45 : f.flags & (F.lights | F.high) && this.g.night() > .35 ? 90 : 60) && Math.hypot(o.x - me.x, o.z - me.z) > 8).slice(0, 50), f, true); } // a friend's horn: they all run there
  orphans(pid) { for (const o of [...this.g.dead, ...this.g.folk]) if (o.far === pid) o.seen = 0; }
  ghost(o, dt) { // false when it is gone
    const now = performance.now(); if (now - o.seen > 1300) { const f = this.all.get(o.far); if (f && f.play && !(f.flags & F.away) && now - f.last < 1000) return false; if (!f || !f.play || f.flags & F.away || now - f.last > 2500) { if (this.boss) { o.far = null; o.since = now; o.slot = null; o.state = 0; if (o.home) return false; return true; } if (now - o.seen > 7000 && o.seen > 0) return false; if (o.seen <= 0) o.seen = now - 1300; } }
    const age = Math.max(0, Math.min(.3, (now - o.seen) / 1000)), k = 1 - Math.exp(-dt * 9), x = o.nx + o.nvx * age, z = o.nz + o.nvz * age; o.gx = (x - o.x) * k; o.gz = (z - o.z) * k; o.x += o.gx; o.z += o.gz; o.dir += wrap(o.nd - o.dir) * Math.min(1, dt * 9); return true;
  }

  /* ---------- what is told ---------- */
  hurt(o, n, dx = 0, dz = 0, push = 0) { const h = this.hurts.get(o.id); if (h) { h[1] += n; h[4] = Math.min(10, h[4] + push); } else this.hurts.set(o.id, [o.id, n, r2(dx), r2(dz), r2(push), o.far]); }
  died(o, dx, dz, by) { if (!o.id || !this.on) return; this.killed.set(o.id, performance.now()); this.hurts.delete(o.id); if (this.live) this.deaths.push([o.id, r2(dx || 0), r2(dz || 0), by || this.room.id]); }
  board(p) { if (!p.id || !this.on) return; this.killed.set(p.id, performance.now()); if (this.live) this.room.send('b', { id: p.id }); }
  broke(i, vx, vz, x, z) { if (!this.on || i < 0 || this.gone.has(i)) return; this.gone.add(i); this.broken.push([i, r1(vx), r1(vz), r1(x), r1(z)]); }
  flags() { const g = this.g, m = g.mine(); return (g.run.on ? F.play : 0) | (g.idle() ? F.menu : 0) | (g.me.down > 0 ? F.down : 0) | (this.away ? F.away : 0) | m.flags | Math.min(3, m.waves) << 23 | OPEN.reduce((v, n, i) => v | (m.open[n] > 0 ? 8192 << i : 0), 0); }
  send(now0) {
    if (!this.on || !this.all.size) return; const g = this.g, now = performance.now(), { car, run, me } = g; if (this.away && !now0 && now - (this.sentAt || 0) < 900) return; this.sentAt = now; const P = car.ref(this.V), q = car.q, on = run.on;
    const s = [this.no, this.j, run.rush ? 1 : run.level || 1, run.extra || 0, r1(Math.max(0, run.clock || 0)), run.goal || 1, g.map(), this.mine, this.total, on ? this.got() : 0, run.kills || 0, ...g.base(), ...(h => [h.mg, h.gat, h.lamp || 0, h.bags || 0])(this.station), ...g.worn(), run.rush || 0, r1(run.rush ? Math.max(0, run.time) : 0), ...g.coil()], out = { c: [Math.round(now), r2(P.x), r2(P.y), r2(P.z), r2(car.vx), r2(car.v.y), r2(car.vz), r3(q.x), r3(q.y), r3(q.z), r3(q.w), r2(car.steer), this.flags(), Math.round(me.life)], s };
    const with0 = this.live; if (with0) { out.z = []; for (const o of g.dead) if (!o.far && o.life > 0 && o.id) out.z.push(this.entry(o)); for (const p of g.folk) if (!p.far && p.life > 0 && p.id) out.z.push(this.entry(p)); const b = []; for (const h of g.shots) if (!h.far0 && !h.told) { h.told = 1; if (b.length < 10) b.push([r1(h.x), r1(h.y), r1(h.z), r2(h.a), r1(h.far), r2(h.s || 0), h.w | 0]); } if (b.length) out.b = b; const w = g.leans(); if (w.length) out.w = w; const pins = g.dead.filter(z => z.stuck && z.id).slice(0, 9); if (pins.length) out.p = pins.map(z => [z.id, r2(z.stuck.x), r2(z.stuck.z), r2(z.stuck.a), r2(z.stuck.lean), r2(z.stuck.arms)]); }
    this.room.fast(out, !on || !with0, Math.min(...this.playing.map(f => f.peer.direct ? 1e9 : Math.hypot(f.x - me.x, f.z - me.z))), 110);
    if (with0) for (const f of this.playing) if (f.bump) { const b = f.bump; f.bump = null; if (Math.hypot(b[0], b[1]) > .01) this.room.send('r', b.map(r3), f.peer); }
    if (with0) { if (this.hurts.size) { const by = new Map(); for (const h of this.hurts.values()) { if (!by.has(h[5])) by.set(h[5], []); by.get(h[5]).push([h[0], r1(h[1]), h[2], h[3], h[4]]); } this.hurts.clear(); for (const [id, l] of by) { const f = this.all.get(id); if (f) this.room.send('h', l, f.peer); } } if (this.deaths.length) this.room.send('k', this.deaths.splice(0, 60)); if (this.broken.length) this.room.send('x', { m: g.map(), l: this.broken.splice(0, 40) }); const w = g.pushed(); if (w.length) this.room.send('c', { m: g.map(), l: w.map(([i, c]) => [i, r2(c.x), r2(c.z), r2(c.a)]) }); }
    else { this.hurts.clear(); this.deaths.length = this.broken.length = 0; }
    if (now - (this.slowT || 0) < 700) return; this.slowT = now; { const key = this.mark(); if (key !== this.told) { this.told = key; this.room.send('car', this.look()); } } this.missing(now); for (const [i, at] of this.killed) if (now - at > 30000) this.killed.delete(i);
  }

  /* ---------- every frame ---------- */
  update(dt, t) { this.settle();
    if (!this.all.size) return; const g = this.g, now = performance.now(), n = g.night(); if (this.live && (this.handT -= dt) < 0) { this.handT = .3; if (!this.away) this.hand(); }
    for (const f of this.all.values()) {
      const M = f.model, s = f.track.at(now, f.out), show = !!s && f.play && g.run.on && f.st.no === this.no; M.root.visible = show; if (f.pool) f.pool.visible = false; f.shown = show; const hoot = show && !!(f.flags & F.horn); if (hoot !== !!f.hoots) { f.hoots = hoot; g.honk(hoot ? HORN[f.id] || HORN.astra : null, f, 1 / (1 + (Math.hypot(f.x - g.me.x, f.z - g.me.z) / 22) ** 2)); } if (!s) continue;
      const { p, v, q } = f.out, c = f.col, X = this.V, dead = f.flags & F.down || f.life <= 0; M.root.position.set(...p); M.root.quaternion.set(...q); X.set(1, 0, 0).applyQuaternion(M.root.quaternion); const l = Math.hypot(X.x, X.z) || 1, fx = X.x / l, fz = X.z / l, k = Math.exp(-dt * 12) /* longer, and a car that is pushed would seem to run away from the push */; f.dv[0] *= k; f.dv[1] *= k; const k2 = Math.exp(-dt * 2.5); f.felt[0] *= k2; f.felt[1] *= k2; [f.x, f.y, f.z] = p; f.a = Math.atan2(fz, fx); f.sp = v[0] * fx + v[2] * fz; f.vx = v[0]; f.vz = v[2]; f.fx = fx; f.fz = fz; f.seats = M.seats || g.seats(f.id, f.look); holes(M, f.D); if (!show) continue;
      c.x = p[0] + fx * f.mx; c.z = p[2] + fz * f.mx; c.y = p[1]; c.ca = fx; c.sa = fz; c.vx = v[0] + f.dv[0]; c.vz = v[2] + f.dv[1];
      f.steer += (s.steer - f.steer) * Math.min(1, dt * 10); f.spin += f.sp / M.geo.wheels[0][3] * dt; for (const w of M.wheels) { w.steer.rotation.y = -f.steer * (w.turn || 0); w.spin.rotation.z = -f.spin; } OPEN.forEach((n, i) => { if (n in M.open) M.open[n] = f.flags & 8192 << i && !f.D.off.includes(n) ? 1 : 0; }); swing(M, dt, true);
      const on = !dead && f.flags & F.lights, high = on && f.flags & F.high, L = on ? Math.max(.75, n) * (high ? 1.6 : 1) : 0, br = f.flags & F.brake ? .8 : 0, b = t * 1.5 % 1 < .5; M.lampMat.color.setRGB(.62 + L * 1.2, .60 + L * 1.1, .52 + L * .8); if (M.auxMat) M.auxMat.color.setScalar(!dead && f.flags & F.aux ? 1.9 : .5); M.tailMat.color.setRGB(.35 + L * .6 + br, .03, .03); for (const [m, w] of [[M.blinkL, F.left], [M.blinkR, F.right]]) { const y = b && f.flags & (F.hazard | w); m.color.setRGB(y ? 2.3 : .42, y ? 1 : .2, y ? .07 : .04); } M.backMat.color.setScalar(f.flags & F.back ? 1.6 : .55); for (const m of M.mats) { if (m.userData.env) m.envMapIntensity = m.userData.env * (.95 - .65 * n); } if (f.burnt !== !!dead) { f.burnt = !!dead; M.mats.forEach(m => m.color.setScalar(dead ? .10 : 1)); }
      if (f.aim !== undefined && f.gear) { const y = -wrap(f.aim - f.a); if (f.gear.gat) f.gear.gat.o.rotation.y = y; if (f.gear.fro) f.gear.fro.o.rotation.y = Math.max(-1.45, Math.min(1.45, y)); for (const o of f.gear.turrets) o.o && (o.o.rotation.y = y); }
      if (on && n > .1) this.shine(f, fx, fz, high, n); if (dead) g.smoke(p[0] + fx * M.geo.x1 * .65, p[1] + 1.2, p[2] + fz * M.geo.x1 * .65, dt); else if (Math.abs(f.sp) > 4) g.dusty(f, dt);
    }
  }
  shine(f, fx, fz, high, n) { const m = f.pool || (f.pool = pool(this.g.scene)), P = m.geometry.attributes.position, U = m.geometry.attributes.uv, far = high ? 44 : 26, wide = high ? 8.5 : 6.5, x1 = f.model.geo.x1 + .4; m.visible = true; for (let i = 0, j = 0; j < NZ; j++) for (let q = 0; q < NX; q++, i++) { const u = (q / (NX - 1)) ** 1.6, a = x1 + u * far, b = (j / (NZ - 1) * 2 - 1) * wide, x = fx * a - fz * b, z = fz * a + fx * b; P.setXYZ(i, x, this.g.height(f.x + x, f.z + z) + .12 + u * .2 - f.y, z); U.setXY(i, u, j / (NZ - 1)); } P.needsUpdate = U.needsUpdate = true; m.position.set(f.x, f.y, f.z); m.material.color.setScalar(n * (high ? .55 : .36)); }
  report() { return this.on ? `${this.room.state}, ${this.all.size} friends (${this.list.map(f => `${f.peer.direct ? 'direct' : 'relay'}${f.play ? ', playing' : ''}`).join('; ')}), ${this.live ? this.boss ? 'leading' : 'following' : 'not in a run together'}, ${this.g.dead.filter(z => z.far).length} zombies moved by others` : 'off'; }
}
export { nice, cleanCode, goodCode, CODE, F as FLAG };
