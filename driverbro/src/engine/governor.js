// Keeps the picture smooth by itself. Call tick(fps) twice a second. It first asks the game to drop its extra light effects, then draws a
// slightly smaller picture, then asks for a lower graphics level. A bigger picture and the light effects come back when there is room again.
// on: { effects() drop one step of effects, false when none are left; resize(); lower() go one level down, false when at the lowest; more() bring one step of effects back, false when all are on (optional) }
export class Governor {
  constructor(on) { this.on = on; this.scale = 1; this.good = this.bad = 0; this.calm = 20; this.before = 0; this.bound = false; this.wait = 40; this.since = 1e9; }
  reset() { this.scale = 1; this.bound = false; }
  tick(fps) {
    this.since++; if (fps < 52) { this.bad++; this.good = 0; } else { this.bad = 0; this.good++; }
    if (this.bad > 3 && this.on.effects()) { this.bad = 0; if (this.since < 90) this.wait = Math.min(1200, this.wait * 3); this.since = 1e9; } // they were too much again: try later
    else if (this.bad > 3 && this.scale > .66 && !this.bound) { if (this.scale === 1) this.before = fps; this.bad = 0; this.scale = Math.max(.64, this.scale - .12); this.calm = Math.min(240, this.calm * 2); if (this.scale < .66 && fps < this.before * 1.1) { this.bound = true; this.scale = 1; } this.on.resize(); } // a smaller picture did not help: something else is the limit
    else if (this.bad > 7 && fps < 38) { const s = this.scale, b = this.bound; this.reset(); if (this.on.lower()) this.bad = 0; else { this.scale = s; this.bound = b; } }
    else if (this.good > this.calm && this.scale < 1) { this.good = 0; this.scale = Math.min(1, this.scale + .12); this.on.resize(); }
    else if (this.good > this.wait && fps > 56 && this.scale === 1 && this.on.more && this.on.more()) { this.good = 0; this.since = 0; }
  }
}
