// How good the internet is right now, really measured: the ping to the server the rooms use, and how fast a piece of the game file comes down and a piece of nothing goes up.
// Costs at most about 2 MB, so it runs by itself once in a while on Wi-Fi only. What could not be measured stays null and is shown as a line.
const median = l => [...l].sort((a, b) => a - b)[l.length >> 1], wait = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Error('slow')), ms))]);
export const grade = s => !s.online ? 'off' : s.ping === null ? 'none' : s.ping < 90 && (s.down === null || s.down >= 4) ? 'good' : s.ping < 200 && (s.down === null || s.down >= 1) ? 'fair' : 'poor';
export const STATUS = { off: 'Offline', none: 'Not measured', good: 'Good', fair: 'Moderate', poor: 'Poor' };

export class Speed {
  constructor({ url, key, file, changed }) { Object.assign(this, { url, key, file, changed, down: null, up: null, ping: null, at: 0, busy: false }); }
  get online() { return navigator.onLine !== false; }
  get text() { const n = v => v === null ? '–' : v < 10 ? v.toFixed(1) : String(Math.round(v)); return { speed: `↓ ${n(this.down)} ↑ ${n(this.up)} Mbps`, ping: this.ping === null ? 'Ping –' : `Ping ${this.ping} ms`, status: this.busy ? 'Measuring' : STATUS[grade(this)], grade: this.busy ? 'none' : grade(this) }; }
  async run(full) {
    if (this.busy) return; if (!this.online) { this.changed(); return; } this.busy = true; this.changed(); let s = null;
    try {
      s = await this.dial(); const l = []; for (let i = 0; i < 5; i++) l.push(await s.trip('')); this.ping = Math.max(1, Math.round(median(l))); this.changed();
      if (full) { this.down = this.up = null; try { this.down = await this.fetchSome(); } catch (e) {} this.changed(); try { this.up = await this.sendSome(s, median(l)); } catch (e) {} this.at = Date.now(); }
    } catch (e) { this.ping = null; } finally { if (s) s.close(); this.busy = false; this.changed(); }
  }
  dial() { // a channel of its own, so nobody else receives what is sent here
    return wait(new Promise((yes, no) => {
      const w = new WebSocket(`${this.url.replace(/^http/, 'ws')}/realtime/v1/websocket?vsn=1.0.0&apikey=${encodeURIComponent(this.key)}`), topic = `realtime:speed-${Math.random().toString(36).slice(2, 12)}`, open = new Map(); let ref = 1;
      const push = (event, payload) => { const r = String(ref++); w.send(JSON.stringify({ topic, event, payload, ref: r, join_ref: '1' })); return new Promise(done => open.set(r, done)); }, close = () => { w.onmessage = w.onclose = w.onerror = null; try { w.close(); } catch (e) {} };
      w.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (m && m.event === 'phx_reply' && open.has(m.ref)) { open.get(m.ref)(m.payload && m.payload.status === 'ok'); open.delete(m.ref); } }; w.onclose = w.onerror = () => { close(); no(Error('no server')); };
      w.onopen = async () => { if (!await push('phx_join', { config: { broadcast: { ack: true, self: false }, presence: { enabled: false }, private: false } })) { close(); no(Error('refused')); return; }
        yes({ close, trip: async d => { const t = performance.now(), ok = await wait(push('broadcast', { type: 'broadcast', event: 'x', payload: { d } }), 8000); if (!ok) throw Error('refused'); return performance.now() - t; } }); };
    }), 8000);
  }
  async fetchSome() { // a part of the newest game file. The clock starts with the first bytes, so the way there does not count
    const file = await this.file(); if (!file) return null; let out = null;
    for (const n of [3e5, 11e5]) { // the big piece only for who is fast
      const stop = new AbortController(), late = setTimeout(() => stop.abort(), 9000); try { const r = await fetch(`${this.url}/storage/v1/object/public/apks/${encodeURIComponent(file)}?s=${Date.now()}`, { headers: { Range: `bytes=0-${n - 1}` }, cache: 'no-store', signal: stop.signal }); if (!r.ok || !r.body) return out; const from = r.body.getReader(); let got = 0, t0 = 0, first = 0, t = 0;
        for (;;) { const { done, value } = await from.read(); if (done) break; t = performance.now(); if (!t0) { t0 = t; first = value.length; } got += value.length; if (got >= n) { stop.abort(); break; } }
        if (got - first > 2e4 && t > t0) out = (got - first) * 8 / (t - t0) / 1000; if (t - t0 > 250) break; } catch (e) { if (out === null) throw e; } finally { clearTimeout(late); }
    } return out;
  }
  async sendSome(s, ping) { const n = 60000, d = 'x'.repeat(n), t = await s.trip(d), one = n * 8 / Math.max(4, t - ping) / 1000; if (t - ping > 200) return one; const t0 = performance.now(); await Promise.all([1, 2, 3, 4].map(() => s.trip(d + d))); return Math.max(one, n * 64 / Math.max(4, performance.now() - t0 - ping) / 1000); }
}
