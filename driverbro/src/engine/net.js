// A small private room for a few players. Phones talk straight to each other (WebRTC); a Supabase Realtime channel introduces them and
// carries a thin stream for pairs that cannot connect directly. Nothing is stored on the server.
//   const room = new Room({ url, key, prefix: 'mygame', max: 4, info: () => ({ name }), on: { state, join, info, leave, data, event } });
//   room.enter(code);  room.fast([...numbers]);  room.send('kind', data);  room.leave();      soon: ['kind'] for what cannot wait a third of a second
// Everything that arrives comes from other people's phones: check it before use.
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no I, L, O, 0 or 1
export const LEN = 6;
const pick = n => Array.from(crypto.getRandomValues(new Uint32Array(n)), v => ABC[v % ABC.length]).join('');
export const newCode = () => pick(LEN);
export const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, LEN);
export const goodCode = s => s.length === LEN && [...s].every(c => ABC.includes(c));
const HELLO = 6000, GONE = 20000, GATHER = 1800, WAITS = [1000, 2000, 4000, 8000, 15000], BIG = 16000, BAG = 9000, QUICK = 200;

export class Room {
  constructor(o) {
    this.o = { max: 4, version: 1, relayHz: 3, relayMonth: 150000, soon: [], rtc: true, ice: [{ urls: 'stun:stun.l.google.com:19302' }], ...o };
    this.peers = new Map(); this.state = 'off'; this.id = ''; this.code = ''; this.tries = 0; this.lastRelay = 0; this.empty();
  }
  get on() { return this.state !== 'off'; }
  get live() { return this.state === 'on'; }
  say(name, ...a) { const f = this.o.on[name]; if (f) try { f(...a); } catch (e) { console.warn('room ' + name + ': ' + e.message); } }
  set(state, why = '') { if (this.state !== state || why) { this.state = state; this.say('state', state, why); } }

  enter(code) {
    this.leave(); this.code = code; this.id = pick(8); this.since = Date.now(); this.tries = 0; this.set('joining'); this.dial();
    this.beat = setInterval(() => this.tick(), 1000);
  }
  leave(why = '') {
    if (this.state === 'off') return; this.flush(); this.cast('bye', {}); clearInterval(this.beat); clearTimeout(this.retry); for (const p of [...this.peers.values()]) this.drop(p); this.hang(); this.set('off', why);
  }
  /* ---------- the server channel ---------- */
  dial() {
    this.hang(); const w = this.ws = new WebSocket(`${this.o.url.replace(/^http/, 'ws')}/realtime/v1/websocket?vsn=1.0.0&apikey=${encodeURIComponent(this.o.key)}`); this.topic = `realtime:${this.o.prefix}-${this.code}`; this.ref = 1; this.joined = false; this.heard = this.pulse = Date.now();
    w.onopen = () => this.push('phx_join', { config: { broadcast: { ack: false, self: false }, presence: { enabled: false }, private: false } });
    w.onmessage = e => { if (this.ws !== w) return; this.heard = Date.now(); let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (!m || typeof m !== 'object') return;
      if (m.event === 'phx_reply' && m.ref === '1' && m.topic === this.topic) { if (m.payload && m.payload.status === 'ok') { this.joined = true; this.tries = 0; this.set('on'); this.hello(); } else this.lost(w); }
      else if (m.topic === this.topic && (m.event === 'phx_close' || m.event === 'phx_error')) this.lost(w);
      else if (m.topic === this.topic && m.event === 'broadcast' && m.payload && e.data.length < BIG) this.got(m.payload.event, m.payload.payload); };
    w.onclose = w.onerror = () => this.lost(w);
  }
  hang() { const w = this.ws; this.ws = null; this.joined = false; if (w) { w.onopen = w.onmessage = w.onclose = w.onerror = null; try { w.close(); } catch (e) {} } }
  lost(w) { // direct links between phones go on while the server is away
    if (this.ws !== w || !this.on) return; this.hang(); this.set('again'); clearTimeout(this.retry); this.retry = setTimeout(() => this.on && this.dial(), WAITS[Math.min(this.tries++, WAITS.length - 1)]);
  }
  push(event, payload, topic = this.topic) { const w = this.ws; if (w && w.readyState === 1) w.send(JSON.stringify({ topic, event, payload, ref: String(this.ref++), join_ref: '1' })); }
  cast(event, data, to) { if (this.joined) this.push('broadcast', { type: 'broadcast', event, payload: { ...data, id: this.id, to } }); }
  hello(to) { this.said = Date.now(); this.cast('hi', { v: this.o.version, since: this.since, info: this.o.info(), b: 1 }, to); } // b: this version can read a bag
  tick() {
    const now = Date.now(); if (this.ws && now - this.pulse > 20000) { this.pulse = now; this.push('heartbeat', {}, 'phoenix'); } if (this.ws && now - this.heard > 50000) this.lost(this.ws);
    if (this.joined && now - (this.said || 0) > HELLO) this.hello(); for (const p of [...this.peers.values()]) { if (now - p.seen > GONE) this.drop(p); else if (this.o.rtc && p.redial && now > p.redial) { p.redial = 0; this.link(p); } }
  }
  /* ---------- who is here ---------- */
  got(event, m) {
    if (!m || typeof m !== 'object' || typeof m.id !== 'string' || !/^[A-Z2-9]{8}$/.test(m.id) || m.id === this.id || m.to && m.to !== this.id) return; let p = this.peers.get(m.id);
    if (event === 'full') { if (m.to && (!this.peers.size || Date.now() - this.since < 10000)) this.leave('full'); return; }
    if (event === 'hi') {
      if (m.v !== this.o.version) { if (!this.warned) { this.warned = true; this.say('event', 'version', m.v > this.o.version); } return; }
      if (!p) { if (this.peers.size >= this.o.max - 1) { this.cast('full', {}, m.id); return; } p = { id: m.id, since: +m.since || 0, info: m.info || {}, seen: Date.now(), bad: 0, redial: 0, direct: false, bag: m.b === 1 }; this.peers.set(m.id, p); this.hello(m.id); this.say('join', p); if (this.o.rtc && this.id < p.id) this.link(p); }
      else { p.info = m.info || {}; p.bag = m.b === 1; this.say('info', p); } p.seen = Date.now(); return;
    }
    if (!p) return; p.seen = Date.now(); if (event === 'bye') this.drop(p); else if (event === 'sdp') this.answer(p, m); else if (event === 'f' || event === 'b') { // what waited in the bag happened before the position that comes with it
      for (const e of Array.isArray(m.r) ? m.r.slice(0, 400) : []) if (this.peers.get(p.id) === p && Array.isArray(e) && typeof e[1] === 'string' && (!e[0] || Array.isArray(e[0]) && e[0].includes(this.id))) this.data(p, e[1], e[2], 'relay');
      if (event === 'f' && this.peers.get(p.id) === p) this.data(p, 'fast', m.d, 'relay');
    } else if (event === 'r' && typeof m.k === 'string') this.data(p, m.k, m.d, 'relay');
  }
  data(p, kind, d, way) { p.seen = Date.now(); p.way = way; this.say('data', p, kind, d, way); }
  drop(p) { this.peers.delete(p.id); this.cut(p); this.say('leave', p); }
  /* ---------- phone to phone ---------- */
  cut(p) { p.direct = false; const c = p.pc; p.pc = p.f = p.r = null; if (c) { c.onconnectionstatechange = null; try { c.close(); } catch (e) {} } }
  pc(p) {
    this.cut(p); const c = p.pc = new RTCPeerConnection({ iceServers: this.o.ice }); p.f = c.createDataChannel('f', { negotiated: true, id: 0, ordered: false, maxRetransmits: 0 }); p.r = c.createDataChannel('r', { negotiated: true, id: 1 });
    const open = () => { if (p.pc === c && p.f.readyState === 'open' && p.r.readyState === 'open') { this.flush(); p.direct = true; p.bad = 0; this.say('event', 'direct', p); } }; p.f.onopen = p.r.onopen = open;
    const read = f => e => { if (p.pc !== c || typeof e.data !== 'string' || e.data.length > BIG) return; let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (f) this.data(p, 'fast', m, 'direct'); else if (m && typeof m.k === 'string') this.data(p, m.k, m.d, 'direct'); }; p.f.onmessage = read(true); p.r.onmessage = read(false);
    const over = () => { if (p.pc !== c) return; this.cut(p); if (this.id < p.id) p.redial = Date.now() + (++p.bad < 4 ? 5000 * p.bad : 120000); }; // and every two minutes after that: somebody may have joined the same Wi-Fi
    c.onconnectionstatechange = () => { if (c.connectionState === 'failed' || c.connectionState === 'closed') over(); }; p.f.onclose = p.r.onclose = over; setTimeout(() => { if (p.pc === c && !p.direct) over(); }, 15000); return c;
  }
  async sdp(p, c) { // wait for the addresses, then send everything in one message
    if (c.iceGatheringState !== 'complete') await new Promise(r => { const t = setTimeout(r, GATHER); c.addEventListener('icegatheringstatechange', () => { if (c.iceGatheringState === 'complete') { clearTimeout(t); r(); } }); }); if (p.pc === c) this.cast('sdp', { t: c.localDescription.type, s: c.localDescription.sdp }, p.id);
  }
  async link(p) { try { const c = this.pc(p); await c.setLocalDescription(await c.createOffer()); await this.sdp(p, c); } catch (e) { this.cut(p); } }
  async answer(p, m) {
    if (!this.o.rtc || typeof m.s !== 'string') return; try {
      if (m.t === 'offer') { if (this.id < p.id) return; const c = this.pc(p); await c.setRemoteDescription({ type: 'offer', sdp: m.s }); await c.setLocalDescription(await c.createAnswer()); await this.sdp(p, c); }
      else if (m.t === 'answer' && p.pc && p.pc.signalingState === 'have-local-offer') await p.pc.setRemoteDescription({ type: 'answer', sdp: m.s });
    } catch (e) { this.cut(p); }
  }
  /* ---------- sending ---------- */
  spend() { // the server's free messages are shared by every player, so one phone may only use so many a month. It counts one for the phone that sends and one for each that hears it, and its month begins on the 24th
    const k = 'room-relay', m = new Date(Date.now() - 23 * 864e5).toISOString().slice(0, 7); let u; try { u = JSON.parse(localStorage.getItem(k)); } catch (e) {} if (!u || u.m !== m) u = { m, n: 0 }; if (u.n >= this.o.relayMonth) { if (!this.dry) { this.dry = true; this.say('event', 'dry'); } return false; } u.n += 1 + this.peers.size; try { localStorage.setItem(k, JSON.stringify(u)); } catch (e) {} return true;
  }
  fast(d, still, m, near) { // many times a second; a lost one does not matter. still: nothing moved, so the relay may rest. m: metres to the nearest friend without a direct link. Up to `near` the relay gets as many as ever, then bit by bit fewer, down to one a second, so that nothing jumps
    let far = false, s = ''; for (const p of this.peers.values()) { if (p.direct && p.f.readyState === 'open') { if (p.f.bufferedAmount < 20000) p.f.send(s || (s = JSON.stringify(d))); } else far = true; }
    const often = 1000 / this.o.relayHz, wait = this.hurry ? QUICK : this.bag.length ? often : still ? 3000 : m > near ? Math.min(1000, often + (1000 - often) * (m / near - 1) / .8) : often; if (far && this.joined && Date.now() - this.lastRelay >= wait - 15) this.flush(d);
  }
  send(k, d, to) { // must arrive
    const l = []; for (const p of this.peers.values()) { if (to && p !== to) continue; if (p.direct && p.r.readyState === 'open') p.r.send(JSON.stringify({ k, d })); else if (p.bag) l.push(p.id); else if (this.spend()) this.cast('r', { k, d }, p.id); }
    if (!l.length || !this.joined) return; const e = [l.length < this.peers.size ? l : 0, k, d], n = JSON.stringify(e).length; if (this.size + n > BAG) this.flush(); this.bag.push(e); this.size += n; if (this.o.soon.includes(k)) this.hurry = true; if (n > BAG) this.flush(); else if (!this.bell) this.bell = setTimeout(() => this.flush(), 400);
  }
  empty() { clearTimeout(this.bell); this.bell = 0; this.bag = []; this.size = 0; this.hurry = false; }
  flush(d) { // the server counts messages and not their size, so everything for the friends without a direct link waits a moment and goes in one, together with the position
    if (d && this.size && this.size + JSON.stringify(d).length > BIG - 1000) this.flush(); const r = this.bag; this.empty(); if (!d && !r.length || !this.joined || !this.spend()) return;
    this.lastRelay = Date.now(); this.cast(d ? 'f' : 'b', { d, r: r.length ? r : undefined });
  }
}

// Where another player's car is now. Packets arrive late and unevenly, so it is drawn a moment in the past, between two known places.
export class Track {
  constructor() { this.b = []; this.off = null; this.gap = 80; this.late = 0; }
  clear() { this.b.length = 0; this.off = null; }
  add(t, now, s) { // t: the sender's clock in ms, s: { p: [x, y, z], v: [x, y, z], q: [x, y, z, w], ... }
    const l = this.b[this.b.length - 1]; if (l && t <= l.t) { if (l.t - t < 5000) return false; this.clear(); } if (l && this.b.length) this.gap += Math.max(-20, (Math.min(1000, t - l.t) - this.gap) * .15); const o = now - t; if (this.off === null || o < this.off || o - this.off > 3000) this.off = o; else this.off += Math.min(1, (o - this.off) * .01); this.late += (o - this.off - this.late) * .1;
    this.b.push({ ...s, t }); if (this.b.length > 24) this.b.shift(); return true;
  }
  at(now, out) { // out: { p, v, q } arrays to fill. Returns the newest packet used, or null
    const B = this.b; if (!B.length) return null; const t = now - this.off - Math.min(900, this.gap * 1.25 + this.late * 2 + 25); let i = B.length - 1; while (i > 0 && B[i].t > t) i--; const a = B[i], b = B[i + 1];
    if (!b || t <= a.t) { const k = Math.max(0, Math.min(.35, (t - a.t) / 1000)); for (let j = 0; j < 3; j++) { out.p[j] = a.p[j] + a.v[j] * k * (1 - k); out.v[j] = t - a.t > 1500 ? 0 : a.v[j]; } for (let j = 0; j < 4; j++) out.q[j] = a.q[j]; return a; }
    const h = (b.t - a.t) / 1000, u = (t - a.t) / 1000 / h; if (Math.hypot(b.p[0] - a.p[0], b.p[2] - a.p[2]) > 12 + 60 * h) { for (let j = 0; j < 3; j++) { out.p[j] = b.p[j]; out.v[j] = b.v[j]; } for (let j = 0; j < 4; j++) out.q[j] = b.q[j]; return b; } // was moved, not driven
    const u2 = u * u, u3 = u2 * u, h0 = 2 * u3 - 3 * u2 + 1, h1 = u3 - 2 * u2 + u, h2 = 3 * u2 - 2 * u3, h3 = u3 - u2; for (let j = 0; j < 3; j++) { out.p[j] = h0 * a.p[j] + h1 * h * a.v[j] + h2 * b.p[j] + h3 * h * b.v[j]; out.v[j] = a.v[j] + (b.v[j] - a.v[j]) * u; }
    const s = a.q[0] * b.q[0] + a.q[1] * b.q[1] + a.q[2] * b.q[2] + a.q[3] * b.q[3] < 0 ? -1 : 1; let n = 0; for (let j = 0; j < 4; j++) { out.q[j] = a.q[j] + (b.q[j] * s - a.q[j]) * u; n += out.q[j] ** 2; } n = Math.sqrt(n) || 1; for (let j = 0; j < 4; j++) out.q[j] /= n; return u > .5 ? b : a;
  }
}
