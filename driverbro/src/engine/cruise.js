// Cruise control: holds the speed the car has when it is switched on. Works with both ways of driving.
// Call run() before every car.manual() or car.pilot(); it leaves in car.cruise what the car then does. More gas goes faster and comes back afterwards; the brake ends it.
// onEnd(why) tells when it ended by itself: 'brake', 'crash' or 'slow' (a hill or sand it cannot manage).
export const SLOWEST = 4; // m/s
export class Cruise {
  constructor(car, onEnd) { this.car = car; this.onEnd = onEnd; this.on = false; this.v = 0; }
  along() { const { v, F } = this.car, l = Math.hypot(F.x, F.z) || 1; return (v.x * F.x + v.z * F.z) / l; }
  start() { const v = this.along(); if (this.car.rev || this.car.off || v < SLOWEST) return false; this.on = true; this.v = this.last = v; this.sum = .2; this.late = 0; return true; }
  stop(why) { const was = this.on; this.on = false; this.car.cruise = null; if (was && why && this.onEnd) this.onEnd(why); }
  run(dt, braking) {
    if (!this.on) return; const c = this.car, v = this.along(), e = this.v - v, fell = this.last - v; this.last = v;
    if (braking || c.off) return this.stop('brake'); if (c.rev || c.U.y < .35 || fell > 2.2) return this.stop('crash');
    this.late = v < Math.max(2, this.v * .4) ? this.late + dt : 0; if (this.late > 4) return this.stop('slow');
    this.sum = Math.min(1, Math.max(-.2, this.sum + e * dt * .22)); c.cruise = { thr: Math.min(1, Math.max(0, this.sum + e * .38)), brk: e < -1.2 ? Math.min(.25, (-e - 1.2) * .1) : 0 };
  }
}
