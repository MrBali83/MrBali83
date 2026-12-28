// The time for deliveries. It comes from the store's server and runs on with the page's own stopwatch, so changing the phone's clock does nothing.
// Without internet it goes on from the last known time, but only while the game is open; the rest is made up for at the next contact.
export class ServerClock {
  constructor(url, headers, last, get = (u, o) => fetch(u, o), tick = () => performance.now()) { this.url = url; this.headers = headers; this.get = get; this.tick = tick; this.t = last || Date.now(); this.p = tick(); this.real = false; this.at = -1e9; }
  now() { return Math.round(this.t + (this.tick() - this.p)); }
  set(t) { this.t = t; this.p = this.tick(); this.real = true; }
  async sync() { // at most every 20 seconds. The answer is taken at the middle of the round trip
    const a = this.tick(); if (this.busy || a - this.at < 20000) return this.real; this.at = a; this.busy = true;
    try { const r = await this.get(this.url, { headers: this.headers, cache: 'no-store' }), d = Date.parse(r.headers.get('date')), b = this.tick(); if (d > 1.7e12 && b - a < 15000) this.set(d + 500 + (b - a) / 2); else this.real = false; } catch (e) { this.real = false; } finally { this.busy = false; }
    return this.real;
  }
}
