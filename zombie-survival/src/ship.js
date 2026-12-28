// The ship between our games: the picture while a car crosses, and the card when somebody lands. The ticket itself is the account's (cloud.sail, cloud.landing).
const ART = '<svg viewBox="0 0 320 130" aria-hidden="true"><g class="hull"><path fill="#e9e2d0" d="M54 38h150v26H54z"/><path fill="#c9c1ab" d="M66 22h46v16H66z"/><path fill="#d8432a" d="M84 6h16v16H84z"/><path fill="#1b2529" d="M72 27h34v5H72zM62 46h12v8H62zM82 46h12v8H82zM102 46h12v8h-12zM122 46h12v8h-12zM142 46h12v8h-12zM162 46h12v8h-12zM182 46h12v8h-12z"/><path fill="#b3301d" d="M30 64h262l-30 44H50z"/><path fill="#7c2013" d="M44 94h228l-10 14H50z"/><path fill="none" stroke="#e9e2d0" stroke-width="3" d="M250 64V40M250 44l24 20"/></g><path class="sea" fill="none" stroke="#5fb6c4" stroke-width="7" d="M-80 112q20-14 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0"/></svg>';
export const NAMES = { driverland: 'DriverLand', scrapland: 'ScrapLand' };

export class Ship {
  constructor(el) {
    this.el = el; el.innerHTML = `${ART}<h2></h2><p role="status"></p><button class="go2"></button>`; [, this.h, this.p, this.b] = el.children;
    this.b.onclick = () => { const f = this.then; this.close(); if (f) f(); };
  }
  get on() { return !this.el.hidden; }
  sea(title, text) { Object.assign(this, { then: null, card: false }); this.h.textContent = title; this.p.textContent = text; this.b.hidden = true; this.el.hidden = false; } // on the way: nothing to tap
  land(title, text, button, then) { this.sea(title, text); this.card = true; this.then = then; this.b.textContent = button; this.b.hidden = false; }
  close() { this.el.hidden = true; this.then = null; }
  back() { if (!this.on) return false; if (this.card) this.close(); return true; } // the phone's back button closes the card. On the way it does nothing
}

// what the card says. l: from cloud.landing(); car: {name, here, left} of the car that came, left = zombies missing until it opens
export function greeting(l, car) {
  const from = NAMES[l.from] || 'the other game', title = 'Welcome to ZombieLand';
  if (l.why === 'guest') return [title, `You came from ${from}, but you are not signed in here yet. Sign in with the same account and your car comes along.`, 'Sign in'];
  if (l.why === 'other_player') return [title, `${from} and ZombieLand use two different accounts on this phone, so your car stayed at home.`, 'OK'];
  if (l.why === 'not_yours') return [title, `That car is no longer in your garage in ${from}.`, 'OK'];
  if (!l.car) return [title, l.why ? `Your car stayed in ${from}: there is no place for it here.` : 'Take one of your cars and drive.', 'OK'];
  if (!car || !car.here) return [title, `Your car stayed in ${from} this time.`, 'OK'];
  if (car.left > 0) return [title, `Your ${car.name} is not open here yet: ${car.left.toLocaleString('en')} more ${car.left === 1 ? 'zombie' : 'zombies'} to go. It stays safe in ${from}.`, 'OK'];
  return [title, `Your ${car.name} is off the ship and ready to drive.`, 'Let\'s go'];
}
