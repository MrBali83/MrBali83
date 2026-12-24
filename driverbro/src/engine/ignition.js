import { starter, shutdown, beep2, click, flare } from './sound.js';
import { lockArt } from './locks.js';
// Switches the engine on and off. While it is off car.off is true: no drive, no heat, the car rolls out and then holds itself. Brakes and steering keep working.
// kind: 'key' turns it like an old car, 'button' has one start/stop button, 'both' needs the key first (a red light comes on) and then the button, like a big truck.
// lamps: seconds the warning lamps and instruments take to wake up before the starter turns (0: it turns at once). lock: the look of the lock and key, see locks.js.
// Call run() before every car.manual() or car.pilot(), give sound.drive() off: car.off, and use no fuel while car.off is true. reset() is a car with a running engine, reset(false) one that was parked.
export class Ignition {
  constructor(car) { this.car = car; this.kind = 'key'; this.lamps = 0; this.lock = 'plain'; this.reset(); }
  reset(on = true) { this.on = on; this.power = on; this.left = this.t = this.wake = 0; this.car.off = !on; }
  // which: 'key' or 'button'. can: false when there is no fuel, then the starter turns and the engine stays off
  // returns 'on', 'off', 'empty', 'power' (the red light is on, the button comes next), 'dark' (key turned back) or 'locked' (the button does nothing before the key)
  press(which, electric, can = true) {
    if (this.kind === 'both' && which === 'key') { if (this.power) { const was = this.on; this.stop(electric); this.power = false; return was ? 'off' : 'dark'; } this.power = true; beep2(); return 'power'; }
    if (this.kind === 'both' && !this.power) return 'locked'; if (this.on) { this.stop(electric); return 'off'; } if (this.left) return 'on'; return this.start(electric, can) ? 'on' : 'empty';
  }
  start(electric, can = true) {
    this.on = can; this.car.off = true; this.wake = this.power ? 0 : this.lamps; this.power = true; const turn = () => { this.left = starter(this.car.spec.motor, electric, can, this.kind !== 'key'); };
    if (this.wake) { click(); this.next = turn; this.left = this.wake; } else turn(); return can;
  }
  stop(electric) { if (!this.on) return; this.on = false; this.left = this.t = this.wake = 0; if (this.kind !== 'both') this.power = false; this.car.off = true; shutdown(this.car.spec.motor, electric); }
  run(dt) { if (this.wake > 0) { if ((this.left = this.wake -= dt) <= 0) { this.wake = 0; this.next(); } } else if (this.left > 0) { if ((this.left -= dt) <= 0) { this.left = 0; this.car.off = !this.on; this.t = this.on && this.car.spec.motor.cyl ? 1.5 : 0; } } else if (this.t > 0) { this.t -= dt; this.car.rpm = Math.max(this.car.rpm, .15 + .24 * flare(1.5 - this.t)); } } // it catches and revs up once
  // what the driver sees: 'off', 'power' (only the key is on), 'wake' (instruments wake up), 'crank', 'settle' (it just caught) or 'run'
  get stage() { return this.wake > 0 ? 'wake' : this.left > 0 ? 'crank' : !this.on ? this.power ? 'power' : 'off' : this.t > 0 ? 'settle' : 'run'; }
  get turn() { return this.wake > 0 ? .62 : this.left > 0 ? 1 : this.on || this.power ? .62 : 0; } // how far the key is turned, 0 to 1
}
const BUTTON = '<svg viewBox="0 0 60 60" aria-hidden="true"><defs><linearGradient id="ssR" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f1ea"/><stop offset=".5" stop-color="#8d8a84"/><stop offset="1" stop-color="#d8d4cc"/></linearGradient><radialGradient id="ssF" cy=".35"><stop offset="0" stop-color="#4a4642"/><stop offset="1" stop-color="#15120f"/></radialGradient></defs><circle cx="30" cy="30" r="29" fill="url(#ssR)"/><circle cx="30" cy="30" r="25.500" fill="url(#ssF)"/><circle class="ring" cx="30" cy="30" r="23.500"/><text x="30" y="24">START</text><text x="30" y="35">STOP</text><text class="s" x="30" y="44">ENGINE</text></svg>';
// The two buttons on the screen. tap('key' or 'button'). Only the ones this car has are shown, side by side in host.
export class IgnitionButtons {
  constructor(host, tap) { this.el = {}; for (const [k, id, art, label] of [['key', 'kIgn', lockArt(), 'Ignition key'], ['button', 'kSS', BUTTON, 'Engine start stop button']]) { const b = this.el[k] = document.createElement('button'); b.id = id; b.hidden = true; b.innerHTML = art; b.setAttribute('aria-label', label); b.addEventListener('pointerdown', e => e.stopPropagation()); b.onclick = () => tap(k); host.append(b); } }
  show(ign, on) { if (ign.lock !== this.look) { this.look = ign.lock; this.el.key.innerHTML = lockArt(ign.lock); } const v = on + ign.kind + ign.stage + ign.on + ign.power; if (v === this.was) return; this.was = v; const s = ign.left > 0 ? 2 : ign.on ? 1 : 0; this.el.key.hidden = !on || ign.kind === 'button'; this.el.button.hidden = !on || ign.kind === 'key'; for (const k in this.el) { this.el[k].dataset.v = k === 'key' && ign.wake > 0 ? 1 : s; this.el[k].dataset.p = +(ign.kind === 'both' && ign.power); this.el[k].setAttribute('aria-pressed', !!s); } document.body.dataset.ign = on ? ign.kind : ''; }
  call(ign) { const b = this.el[ign.kind === 'key' || ign.kind === 'both' && !ign.power ? 'key' : 'button']; b.classList.remove('call'); void b.offsetWidth; b.classList.add('call'); } // the one to press next flashes
}
