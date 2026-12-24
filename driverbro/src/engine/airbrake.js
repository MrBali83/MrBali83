import { airSound } from './sound.js';
// Air brakes of a big truck. A pump on the engine fills the tanks, every push on the brake pedal uses some of the air. Springs hold the wheels
// and only air pushes them open: below LOW bar the parking brake comes on by itself, and it stays on until there are GO bar and the driver wants to move.
// With the engine off each push on the pedal costs air and a little leaks away all the time, also while the game is closed: see rest().
// Call run() before car.manual() or car.pilot(). It sets car.park (0 to 1), which the wheels obey.
export const FULL = 10, GO = 5.5, LOW = 4.8, LEAK = .010; // bar, bar a second
export const rest = (bar, seconds) => Math.max(0, bar - Math.max(0, seconds) * LEAK); // what is left after a while with the engine off
export class AirBrake {
  constructor(car) { this.car = car; this.use = 1; this.off(); } // use = 0: always full, for tests
  off() { this.has = false; this.bar = FULL; this.parked = false; this.car.park = 0; } // a car without air brakes
  start(bar) { this.has = true; this.bar = this.use ? Math.min(FULL, Math.max(0, bar)) : FULL; this.parked = true; this.car.park = 1; this.foot = 0; this.pump = true; } // a truck, parked, with this much air
  // o: { on: the engine runs, rpm 0 to 1, foot: how far the brake pedal is pressed 0 to 1, want: the driver wants to move }. Returns 'wait' when they want to and there is not enough air yet
  run(dt, o) {
    if (!this.has) return ''; const c = this.car, v = c.v.length();
    if (this.use) { this.bar -= Math.max(0, o.foot - this.foot) * .55; if (o.on) { if (this.pump) this.bar += dt * (.50 + 1.15 * o.rpm); if (this.bar >= FULL && this.pump) { this.pump = false; airSound('purge'); } else if (this.bar < FULL - 1.6) this.pump = true; } else { this.pump = true; this.bar -= dt * LEAK; } } this.bar = Math.min(FULL, Math.max(0, this.bar)); this.foot = o.foot;
    const lock = this.bar < LOW || !o.on && v < .5; // too little air, or parked with the engine off
    if (!this.parked && lock) { this.parked = true; airSound('park'); } else if (this.parked && !lock && o.on && o.want && this.bar >= GO) { this.parked = false; airSound('release'); }
    c.park += ((this.parked ? 1 : 0) - c.park) * Math.min(1, dt * (this.parked ? 4 : 9)); if (!this.parked && c.park < .02) c.park = 0;
    return this.parked && o.on && o.want ? 'wait' : '';
  }
}
