// Physics in equal steps, whatever the picture rate is, so a car drives the same at 30 and at 120 pictures a second.
// run(dt, fn) calls fn(h) as often as whole steps fit; `left` is the time not used yet. Draw moving things `left` seconds ahead to keep them smooth.
export class Steps {
  constructor(rate = 180) { this.h = 1 / rate; this.left = 0; }
  run(dt, fn) { this.left += dt; let n = 0; while (this.left > this.h - 1e-7) { this.left -= this.h; fn(this.h); n++; } if (this.left < 1e-7) this.left = 0; return n; }
}
