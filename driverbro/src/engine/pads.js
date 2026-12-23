// Two-hand controls: pedals under the left thumb, a wheel under the right one. Reads gas 0..1, brake 0..1 and steer -1..1.
// pedals: an element whose left half brakes and right half gives gas (flip = true swaps them), so the thumb can roll from one to the other. wheel: the element to turn.
// The wheel turns with the sideways travel of the thumb, from wherever it lands, and centres itself when it is let go.
export class Pads {
  constructor(pedals, wheel, press, reach = 74) {
    this.gas = this.brake = this.steer = 0; this.want = 0; this.flip = false; this.feet = new Map(); this.hand = null; this.x0 = 0; this.el = pedals; this.wheel = wheel; const stop = e => { if (e.cancelable) e.preventDefault(); };
    const foot = e => { const r = pedals.getBoundingClientRect(); this.feet.set(e.pointerId, e.clientX > r.left + r.width / 2 !== this.flip); this.pedal(); };
    pedals.addEventListener('pointerdown', e => { stop(e); if (press) press(); pedals.setPointerCapture(e.pointerId); foot(e); }); pedals.addEventListener('pointermove', e => { if (this.feet.has(e.pointerId)) foot(e); });
    wheel.addEventListener('pointerdown', e => { stop(e); if (press) press(); if (this.hand !== null) return; wheel.setPointerCapture(e.pointerId); this.hand = e.pointerId; this.x0 = e.clientX - this.want * reach; wheel.classList.add('held'); });
    wheel.addEventListener('pointermove', e => { if (e.pointerId !== this.hand) return; const d = (e.clientX - this.x0) / reach; if (Math.abs(d) > 1) this.x0 = e.clientX - Math.sign(d) * reach; this.want = Math.max(-1, Math.min(1, d)); }); // past the end the wheel follows, so turning back answers at once
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) { pedals.addEventListener(t, e => { if (this.feet.delete(e.pointerId)) this.pedal(); }); wheel.addEventListener(t, e => { if (e.pointerId === this.hand) { this.hand = null; this.want = 0; wheel.classList.remove('held'); } }); }
  }
  pedal() { let g = 0, b = 0; for (const gas of this.feet.values()) gas ? g = 1 : b = 1; this.gas = b ? 0 : g; this.brake = b; this.el.classList.toggle('gas', !!g); this.el.classList.toggle('brake', !!b); }
  clear() { this.feet.clear(); this.hand = null; this.want = this.steer = 0; this.wheel.classList.remove('held'); this.pedal(); this.shown = ''; this.wheel.style.setProperty('--turn', '0deg'); this.wheel.style.setProperty('--steer', 0); }
  update(dt) { this.steer += (this.want - this.steer) * Math.min(1, dt * (this.hand === null ? 9 : 22)); if (Math.abs(this.steer) < .004) this.steer = 0; const t = (this.steer * 110).toFixed(1); if (t !== this.shown) { this.shown = t; this.wheel.style.setProperty('--turn', t + 'deg'); this.wheel.style.setProperty('--steer', this.steer.toFixed(3)); } }
}
