// What the hands feel, for phones that can vibrate. Short knocks only: gears, bumps, landings, tyres at their limit, anti-lock brakes. Never a constant hum.
// buzz(ms) for one event, and every frame run(dt, { on, slip 0..1, abs, bump, sp 0..1 }) for the road.
export class Haptics {
  constructor() { this.on = true; this.wait = 0; this.busy = 0; this.can = typeof navigator !== 'undefined' && !!navigator.vibrate; }
  buzz(ms) { if (!this.on || !this.can || this.busy > 0 && ms <= this.last) return false; this.last = ms = Math.round(Math.min(140, ms)); this.busy = ms / 1000 + .03; navigator.vibrate(ms); return true; }
  run(dt, o) {
    this.busy -= dt; this.wait -= dt; if (!o.on || this.wait > 0) return;
    if (o.abs) { this.buzz(9); this.wait = .065; } else if (o.slip > .5) { this.buzz(5 + o.slip * 8); this.wait = .13 - o.slip * .05; } else if (o.bump > 1.1 && o.sp > .1) { this.buzz(5 + Math.min(16, o.bump * 3)); this.wait = .11; }
  }
}
