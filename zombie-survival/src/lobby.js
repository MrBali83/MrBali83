// The list of open games. Every phone with the list open asks once in a while, and one phone of each open room answers with the map and how many play.
// Nothing is stored anywhere: a game whose phone no longer answers drops off the list. What arrives comes from strangers, so it is checked before use.
import { goodCode } from 'engine';
import { LAND } from './land.js';
import { LIMITS } from './rooms.js';
import { nice } from './coop.js';
const ASK = 12000, OLD = 30000, REST = 2500, MOST = 40, WAITS = [2000, 4000, 8000, 15000, 30000], whole = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

export class Lobby {
  // o: { url, key, topic, mine: () => the ad of my own room or null, changed: () => {} }
  constructor(o) { this.o = o; this.games = new Map(); this.pings = new Map(); this.looking = false; this.ws = null; this.joined = false; this.tries = 0; this.told = ''; this.toldAt = 0; this.owed = false; setInterval(() => this.tick(), 1000); }
  look(on) { if (this.looking === on) return; this.looking = on; this.games.clear(); this.askAt = 0; this.tries = 0; this.tick(); this.o.changed(); }
  get list() { return [...this.games.values()].map(g => ({ ...g, ping: this.pings.get(g.code) ?? null })).sort((a, b) => (a.n >= a.max) - (b.n >= b.max) || b.n - a.n || (a.code < b.code ? -1 : 1)); }
  tick() {
    const now = Date.now(), ad = this.o.mine(), wanted = this.looking || !!ad; let less = false; for (const [c, g] of this.games) if (now - g.at > OLD) { this.games.delete(c); less = true; } if (less) this.o.changed();
    if (this.ad && (!ad || ad.code !== this.ad.code)) this.cast('gone', { code: this.ad.code }); this.ad = ad; if (!wanted) { this.hang(); this.told = ''; return; }
    if (!this.ws) { if (now >= (this.dialAt || 0)) this.dial(); return; } if (now - this.pulse > 20000) { this.pulse = now; this.push('heartbeat', {}, 'phoenix'); } if (now - this.heard > 50000) { this.lost(); return; } if (!this.joined) return;
    if (this.looking && now - (this.askAt || 0) > ASK) { this.askAt = now; this.askQ = Math.random().toString(36).slice(2, 10); this.askedAt = performance.now(); this.cast('ask', { q: this.askQ }); }
    if (ad) { const s = JSON.stringify(ad); if ((s !== this.told || this.owed) && now - this.toldAt > REST) { this.told = s; this.toldAt = now; this.owed = false; this.cast('game', ad); } }
  }
  dial() {
    const w = this.ws = new WebSocket(`${this.o.url.replace(/^http/, 'ws')}/realtime/v1/websocket?vsn=1.0.0&apikey=${encodeURIComponent(this.o.key)}`); this.topic = 'realtime:' + this.o.topic; this.ref = 1; this.joined = false; this.pulse = this.heard = Date.now();
    w.onopen = () => this.push('phx_join', { config: { broadcast: { ack: false, self: false }, presence: { enabled: false }, private: false } }); w.onclose = w.onerror = () => { if (this.ws === w) this.lost(); };
    w.onmessage = e => { if (this.ws !== w) return; this.heard = Date.now(); if (typeof e.data !== 'string' || e.data.length > 4000) return; let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (!m || m.topic !== this.topic) return;
      if (m.event === 'phx_reply' && m.ref === '1') { if (m.payload && m.payload.status === 'ok') { this.joined = true; this.tries = 0; this.askAt = 0; this.told = ''; this.tick(); this.o.changed(); } else this.lost(); } else if (m.event === 'phx_close' || m.event === 'phx_error') this.lost(); else if (m.event === 'broadcast' && m.payload) this.got(m.payload.event, m.payload.payload); };
  }
  hang() { const w = this.ws; this.ws = null; this.joined = false; if (w) { w.onopen = w.onmessage = w.onclose = w.onerror = null; try { w.close(); } catch (e) {} } }
  lost() { this.hang(); this.dialAt = Date.now() + WAITS[Math.min(this.tries++, WAITS.length - 1)]; this.o.changed(); }
  push(event, payload, topic = this.topic) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify({ topic, event, payload, ref: String(this.ref++), join_ref: '1' })); }
  cast(event, payload) { if (this.joined) this.push('broadcast', { type: 'broadcast', event, payload }); }
  got(event, d) {
    if (event === 'ask') { this.owed = true; if (this.ad && d && typeof d.q === 'string' && d.q.length < 12) this.cast('pong', { code: this.ad.code, q: d.q }); return; } if (!this.looking || !d || typeof d !== 'object' || typeof d.code !== 'string' || !goodCode(d.code)) return;
    if (event === 'pong') { if (d.q === this.askQ) { const ms = Math.round(performance.now() - this.askedAt); if (ms < 9000 && this.asked !== d.q + d.code && (this.pings.has(d.code) || this.pings.size < MOST * 2)) { this.pings.set(d.code, ms); this.asked = d.q + d.code; this.o.changed(); } } return; } // there and back over the server: the ping to the phone that answers
    if (event === 'gone') { if (this.games.delete(d.code)) this.o.changed(); return; }
    if (event !== 'game' || !whole(d.n, 1, 4) || !whole(d.m, 0, LAND) || !whole(d.l, 0, 999) || !whole(d.x, 2, 4) || d.n > d.x || !this.games.has(d.code) && this.games.size >= MOST) return; const name = nice(d.name); this.games.set(d.code, { code: d.code, n: d.n, max: d.x, m: d.m, l: d.l, r: d.r === 1, t: LIMITS.includes(d.t) ? d.t : 0, k: d.k === 1, name, who: [name, ...(Array.isArray(d.who) ? d.who.slice(0, 3).map(nice) : [])], at: Date.now() }); this.o.changed();
  }
  close() { if (this.ad) this.cast('gone', { code: this.ad.code }); this.ad = null; this.hang(); }
}
