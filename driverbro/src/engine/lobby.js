// The list of open games. Every phone with the list open asks once in a while, and one phone of each open room answers with what the game wants to show and how many play.
// Nothing is stored anywhere: a game whose phone no longer answers drops off the list. What arrives comes from strangers, so it is checked before use.
import { goodCode } from './net.js';
// Give each game its own topic, so nobody joins the wrong one.
const ASK = 12000, OLD = 30000, REST = 2500, MOST = 40, WAITS = [2000, 4000, 8000, 15000, 30000], whole = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

export class Lobby {
  // o: { url, key, topic, mine: () => the ad { code, n, name, ... } of my own room or null, more: d => the checked extras of an ad or null if they are wrong, want: () => is the list on the screen (or call look()), changed: () => {}, max }
  constructor(o) { this.o = o; this.max = o.max || 4; this.games = new Map(); this.looking = false; this.ws = null; this.joined = false; this.tries = 0; this.told = ''; this.toldAt = 0; this.owed = false; setInterval(() => this.tick(), 1000); }
  look(on) { if (this.looking === on) return; this.looking = on; this.games.clear(); this.askAt = 0; this.tries = 0; this.tick(); this.o.changed(); }
  get list() { return [...this.games.values()].sort((a, b) => (a.n >= this.max) - (b.n >= this.max) || b.n - a.n || (a.code < b.code ? -1 : 1)); }
  tick() {
    if (this.o.want) { const w = !!this.o.want(); if (w !== this.looking) { this.look(w); return; } }
    const now = Date.now(), ad = this.o.mine(), wanted = this.looking || !!ad; let less = false; for (const [c, g] of this.games) if (now - g.at > OLD) { this.games.delete(c); less = true; } if (less) this.o.changed();
    if (this.ad && (!ad || ad.code !== this.ad.code)) this.cast('gone', { code: this.ad.code }); this.ad = ad; if (!wanted) { this.hang(); this.told = ''; return; }
    if (!this.ws) { if (now >= (this.dialAt || 0)) this.dial(); return; } if (now - this.pulse > 20000) { this.pulse = now; this.push('heartbeat', {}, 'phoenix'); } if (now - this.heard > 50000) { this.lost(); return; } if (!this.joined) return;
    if (this.looking && now - (this.askAt || 0) > ASK) { this.askAt = now; this.cast('ask', {}); }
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
    if (event === 'ask') { this.owed = true; return; } if (!this.looking || !d || typeof d !== 'object' || typeof d.code !== 'string' || !goodCode(d.code)) return;
    if (event === 'gone') { if (this.games.delete(d.code)) this.o.changed(); return; }
    if (event !== 'game' || !whole(d.n, 1, this.max) || !this.games.has(d.code) && this.games.size >= MOST) return; const x = this.o.more ? this.o.more(d) : {}; if (!x) return; this.games.set(d.code, { ...x, code: d.code, n: d.n, name: String(d.name ?? '').slice(0, 40), at: Date.now() }); this.o.changed();
  }
  close() { if (this.ad) this.cast('gone', { code: this.ad.code }); this.ad = null; this.hang(); }
}

// The common list: open rooms of all three games on one topic, so that each game can show the rooms of the other two.
export const GAMES = { driver: { name: 'DriverLand', link: 'driverland' }, zombie: { name: 'ZombieLand', link: 'zombieland' }, scrap: { name: 'ScrapLand', link: 'scrapland' } };
export const joinLink = (g, code) => Object.hasOwn(GAMES, g) && goodCode(code) ? `${GAMES[g].link}://join/${code}` : '';
// The code in a link that opened the game, or '' if it is not a good one for this game.
export const linkCode = (g, url) => { const head = `${GAMES[g].link}://join/`, code = typeof url === 'string' && url.startsWith(head) ? url.slice(head.length) : ''; return goodCode(code) ? code : ''; };
const words = (v, n) => typeof v === 'string' ? v.replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, n) : '';
// o: { url, key, game: 'driver', mine: () => { v, code, n, max, name, at } of my own open room or null, want, changed }
// Entries of the list: { game, v, code, n, max, name, place }. Rooms of my own game are left out: they stand in the game's own list.
export const commonLobby = o => new Lobby({ url: o.url, key: o.key, topic: 'mrbali-open-1', want: o.want, changed: o.changed, max: 8,
  mine: () => { const a = o.mine(); return a && { g: o.game, v: a.v, code: a.code, n: a.n, max: a.max, name: words(a.name, 40), at: words(a.at, 32) }; },
  more: d => typeof d.g === 'string' && Object.hasOwn(GAMES, d.g) && d.g !== o.game && whole(d.v, 0, 9999) && whole(d.max, 1, 8) && d.n <= d.max ? { game: d.g, v: d.v, max: d.max, place: words(d.at, 32) } : null });
