// One shot of nitro for a petrol car: two seconds of extra power, then the bottle is empty until it is filled again. The game keeps "full or empty" itself.
// The first press may last `tap` seconds, the pause `twice`, and from the first press to the second `both`. Slower presses are ordinary driving.
// feel(dt, on, hold): call it every step with "is the gas pressed". True once when the gas is pressed twice quickly; a long press before does not count, so nobody fires it by accident.
//   hold: how long the second press has to last before it counts, for games where two short taps already mean something else.
// fire() starts the shot. run(dt) goes before car.step(): it sets car.nos (a factor on the engine's force) and heats the engine. It returns 'hot' once when the engine gets too hot and 'blown' when it gives up.
// One shot from a normal temperature (0.45 to 0.7) stays below 1. Shot after shot, or a shot with an engine that is already hot, ends at BLOW.
export const NITRO = { tap: .18, twice: .16, both: .3, time: 2, boost: .85, heat: .28, blow: 1.2, calm: 45 };
export class Nitro {
  constructor(car) { this.car = car; this.t = 0; this.rest(); }
  get on() { return this.left > 0; }
  rest() { this.left = this.push = this.strain = 0; this.up = this.down = -9; this.was = this.short = this.arm = this.said = false; this.car.nos = 1; }
  feel(dt, on, hold = 0) {
    this.t += dt; if (on && !this.was) { this.arm = this.short && this.t - this.up < NITRO.twice && this.t - this.down < NITRO.both; this.down = this.t; } if (!on && this.was) { this.short = this.t - this.down < NITRO.tap; this.up = this.t; this.arm = false; }
    this.was = on; if (!this.arm || this.t - this.down < hold) return false; this.arm = this.short = false; return true;
  }
  fire() { this.left = NITRO.time; this.strain = 1; }
  run(dt) {
    const c = this.car, N = NITRO; this.strain = Math.max(0, this.strain - dt / N.calm); if (this.left > 0) { this.left -= dt; c.temp += N.heat / N.time * dt; }
    const want = this.left > 0 && c.thr > .2 ? 1 : 0; this.push += (want - this.push) * Math.min(1, dt * (want > this.push ? 14 : 5)); if (this.push < .002) this.push = 0;
    const hot = this.strain > 0 ? Math.min(1, Math.max(0, (c.temp - 1) / (N.blow - 1))) : 0; c.nos = (1 + N.boost * this.push) * (1 - .4 * hot);
    if (this.strain > 0 && c.temp >= N.blow) { this.rest(); return 'blown'; } if (!hot) this.said = false; else if (!this.said) { this.said = true; return 'hot'; } return '';
  }
}
