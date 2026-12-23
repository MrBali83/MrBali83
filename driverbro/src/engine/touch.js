// One finger, two fingers, taps. The game says what a touch means right now with mode():
//   'steer' hold and drag: input.on, input.x, input.y follow the first finger. Short taps are reported and never steer. Two fingers turn the view: on.turn, and turning is true meanwhile.
//   'look'  turn and zoom: one finger drags, two fingers pinch.
//   'off'   nothing is reported.
// on: { block() true swallows a new touch, press() a finger goes down in steer mode, tap(x, y) , double(x, y), lookTap(x, y, time) true when it used the tap up,
//       lookDouble(x, y), drag(dx, dy, travelled), pinch(ratio), turn(angle in radians, clockwise positive, dx, dy), zoom(ratio) the same two fingers pinching in steer mode }
export class Touch {
  constructor(el, mode, on, input = { on: false, x: 0, y: 0 }) {
    this.mode = mode; this.on = on; this.input = input; this.id = null; this.pts = new Map(); this.downs = new Map(); this.moved = 0; this.gap = 0; this.hold = 0; this.tapT = this.tapX = this.tapY = 0;
    el.addEventListener('pointerdown', e => this.down(e)); addEventListener('pointermove', e => this.move(e)); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => this.up(e)); addEventListener('contextmenu', e => e.preventDefault());
  }
  get turning() { return this.pts.size === 2 && this.mode() === 'steer'; }
  angle() { const [a, b] = [...this.pts.values()]; return Math.atan2(b[1] - a[1], b[0] - a[0]); }
  clear() { this.input.on = false; this.id = null; this.pts.clear(); this.downs.clear(); clearTimeout(this.hold); }
  spread() { const [a, b] = [...this.pts.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }
  down(e) {
    if (this.on.block && this.on.block()) return; const steer = this.mode() === 'steer'; this.pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (this.pts.size === 2) { this.gap = this.spread(); this.moved = 99; } if (steer && this.pts.size > 1) { this.downs.clear(); this.tapT = 0; clearTimeout(this.hold); } else if (steer) this.downs.set(e.pointerId, [e.timeStamp, e.clientX, e.clientY]);
    if (this.id !== null) return; this.id = e.pointerId; this.moved = 0; this.input.x = e.clientX; this.input.y = e.clientY; if (!steer) return;
    if (this.on.press) this.on.press(); clearTimeout(this.hold); this.hold = setTimeout(() => { if (this.id === e.pointerId && this.mode() === 'steer') this.input.on = true; }, e.timeStamp - this.tapT < 340 ? 240 : 90); // the wait keeps taps from jerking the wheel
  }
  move(e) {
    const q = this.pts.get(e.pointerId);
    if (q && this.mode() === 'look') {
      const dx = e.clientX - q[0], dy = e.clientY - q[1]; this.pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (this.pts.size === 1) { this.moved += Math.abs(dx) + Math.abs(dy); if (this.on.drag) this.on.drag(dx, dy, this.moved); } else if (this.pts.size === 2) { const d = this.spread(); if (this.on.pinch) this.on.pinch(this.gap / Math.max(20, d)); this.gap = d; }
    }
    if (q && this.mode() === 'steer') {
      if (this.pts.size !== 2) this.pts.set(e.pointerId, [e.clientX, e.clientY]); else { const a = this.angle(), g = this.spread(); this.pts.set(e.pointerId, [e.clientX, e.clientY]); const d = this.angle() - a; if (this.on.turn && this.spread() > 30) this.on.turn(Math.atan2(Math.sin(d), Math.cos(d)), (e.clientX - q[0]) / 2, (e.clientY - q[1]) / 2); if (this.on.zoom && this.spread() > 30 && g > 30) this.on.zoom(g / this.spread()); }
    }
    if (e.pointerId === this.id) { this.input.x = e.clientX; this.input.y = e.clientY; }
  }
  twice(e, ms, px, yes) { const { timeStamp: t, clientX: x, clientY: y } = e; if (t - this.tapT < ms && Math.hypot(x - this.tapX, y - this.tapY) < px) { this.tapT = 0; if (yes) yes(x, y); return true; } this.tapT = t; this.tapX = x; this.tapY = y; return false; }
  up(e) {
    this.pts.delete(e.pointerId); const D = this.downs.get(e.pointerId), m = this.mode(), real = e.type === 'pointerup'; this.downs.delete(e.pointerId);
    if (D && m === 'steer' && real && e.timeStamp - D[0] < 230 && Math.hypot(e.clientX - D[1], e.clientY - D[2]) < 14 && !this.twice(e, 380, 60, this.on.double) && this.on.tap) this.on.tap(e.clientX, e.clientY);
    if (e.pointerId !== this.id) return; this.id = null; this.input.on = false;
    if (m === 'look' && real && this.moved < 9 && !(this.on.lookTap && this.on.lookTap(e.clientX, e.clientY, e.timeStamp))) this.twice(e, 340, 50, this.on.lookDouble);
  }
}
// Browsers only send a click for a finger that is alone on the screen. With a thumb on a pedal every other button would be dead, so a tap that
// overlaps another finger is turned into a click here. Call it once.
export function manyFingers() {
  const down = new Map(); let last = null, lastT = 0;
  addEventListener('pointerdown', e => { last = null; if (e.pointerType !== 'touch') return; if (e.isPrimary) down.clear(); /* the first finger: nothing else can still be down */ for (const d of down.values()) d.shared = true; down.set(e.pointerId, { b: e.target.closest && e.target.closest('button'), x: e.clientX, y: e.clientY, shared: down.size > 0 }); }, true);
  addEventListener('pointerup', e => { const d = down.get(e.pointerId); down.delete(e.pointerId); if (!d || !d.b || !d.shared || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 16 || !d.b.isConnected) return; d.b.click(); last = d.b; lastT = e.timeStamp; }, true);
  addEventListener('pointercancel', e => down.delete(e.pointerId), true);
  addEventListener('click', e => { if (e.isTrusted && last && e.timeStamp - lastT < 500) { e.stopPropagation(); e.preventDefault(); } }, true); // should a browser send its own click as well
}
