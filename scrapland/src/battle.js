// The rules of a battle: points, flags, wrecks that come back, and when it is over.
import * as THREE from 'three';
import { geo } from 'engine';
import { BASES, TEAM } from './land.js';
import { over } from './solid.js';
import { rooms } from './ways.js';
import { flagGeo, flagMat } from './bases.js';
import * as noise from 'zombie/noise.js';
import { sound } from 'engine';
const { cyl, merge } = geo, R01 = Math.random, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), P = new THREE.Vector3();
export const POINTS = { rival: 3, car: 1 }, MODES = {
  scrap: { n: 'Scrap battle', time: 300, goal: 25, unit: 'points', text: `Destroy the others and the cars without a make. A rival gives 3 points, a car 1. The first with 25 points wins, or the best after 5 minutes.` },
  flag: { n: 'Capture the flag', time: 360, goal: 3, unit: 'flags', text: 'Drive into another garage, take the flag and bring it to your own garage. The first with 3 flags wins, or the best after 6 minutes.' },
};
export const PAY = { car: 5, rival: 20, flag: 40, win: 100 }; // scrap for you. The server has the last word on it
const HOME = 2.6, BACK = 15; // metres to touch a flag, seconds until one that was dropped goes home
export class Battle {
  constructor(G) { this.G = G; this.on = false; this.flags = null; this.poles = [0, 1, 2, 3].map(i => { const g = new THREE.Group(), pole = new THREE.Mesh(merge([cyl(.035, .045, 2.6, '#b9bdc0', 0, 1.3, 0, 0, 0, 0, 8), cyl(.075, .075, .10, '#d8b23a', 0, 2.62, 0, 0, 0, 0, 8), cyl(.42, .50, .10, '#33302c', 0, .05, 0, 0, 0, 0, 16), cyl(.30, .32, .08, TEAM[i], 0, .13, 0, 0, 0, 0, 16)]), new THREE.MeshLambertMaterial({ vertexColors: true })), cloth = new THREE.Mesh(flagGeo([1.55, .90, 2.52]), flagMat(1.5)); pole.castShadow = cloth.castShadow = true; g.add(pole, cloth); g.cloth = cloth; g.visible = false; G.scene.add(g); return g; });
    const ring = this.ring = new THREE.Mesh(new THREE.RingGeometry(2.1, 2.45, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); ring.visible = false; G.scene.add(ring); }
  start(kind) { this.kind = kind; const M = this.M = MODES[kind]; this.on = true; this.left = M.time; this.goal = M.goal; this.t = 0; this.done = false; this.lead = null; this.first = false; this.log = []; this.pay = { car: 0, rival: 0, flag: 0, win: 0 };
    this.flags = kind === 'flag' ? BASES.map((b, i) => this.G.fighters.some(f => f.i === i) ? { i, home: b, x: b.x, z: b.z, y: over(b.x, b.z), state: 'home', by: null, t: 0, turn: 0 } : null) : null; for (let i = 0; i < 4; i++) { const g = this.poles[i], q = this.flags && this.flags[i]; g.visible = !!q; if (q) this.G.dressFlag(g.cloth, i); } for (const f of this.G.fighters) { f.score = f.kills = f.smashed = f.flags = f.deaths = 0; f.carry = null; } }
  get leads() { return !this.G.net || this.G.net.leads; } // with friends one phone keeps the points, the flags and the clock
  stop() { this.on = false; for (const g of this.poles) g.visible = false; this.ring.visible = false; this.flags = null; for (const f of this.G.fighters) f.carry = null; }
  add(f, n) { f.score += n; this.ahead(); if (f.score >= this.goal && !this.done) this.finish(); }
  ahead() { const l = this.table(); if (l[0].score > 0 && (l.length < 2 || l[1].score < l[0].score) && this.lead !== l[0]) { const was = this.lead; this.lead = l[0]; if (was || l[0].human) this.G.led(l[0]); } }
  table() { return [...this.G.fighters].sort((a, b) => b.score - a.score || (this.kind === 'flag' ? b.kills * 3 + b.smashed - a.kills * 3 - a.smashed : b.kills - a.kills) || a.deaths - b.deaths || a.i - b.i); }
  fell(f, by, how) { // one of the four is a wreck
    if (!this.on) return; const k = by && by.score !== undefined && by !== f ? by : null; if (k && k.human) this.pay.rival++; if (!this.leads) return; if (f.carry !== null) this.drop(f); if (k) { k.kills++; if (this.kind === 'scrap') this.add(k, POINTS.rival); } else if (this.kind === 'scrap' && f.score > 0) f.score--; }
  smashed(by) { if (!this.on || !by) return; if (by.human) this.pay.car++; if (!this.leads) return; by.smashed++; if (this.kind === 'scrap') this.add(by, POINTS.car); }
  join(i) { const b = BASES[i], g = this.poles[i]; if (!this.flags) return; this.flags[i] ||= { i, home: b, x: b.x, z: b.z, y: over(b.x, b.z), state: 'home', by: null, t: 0, turn: 0 }; g.visible = true; this.G.dressFlag(g.cloth, i); } // somebody new sits here

  /* ---- flags ---- */
  take(q, f) { q.state = 'taken'; q.by = f; f.carry = q.i; f.shield = Math.min(f.shield, .2); }
  lay(q, f, x, z) { if (f) f.carry = null; q.state = 'down'; q.by = null; q.t = BACK; q.x = x; q.z = z; q.y = over(x, z); }
  won(q, f) { f.carry = null; this.home(q); if (f.human) this.pay.flag++; }
  drop(f) { const q = this.flags && this.flags[f.carry]; f.carry = null; if (!q) return; let x = f.x, z = f.z, n = 196; for (const r of rooms) { const d = (r[0] - f.x) ** 2 + (r[1] - f.z) ** 2; if (d > 10 && d < n) { n = d; x = r[0]; z = r[1]; } } this.lay(q, f, x, z); this.G.flagSaid('down', q, f); } // on open ground beside the wreck, where a car gets to it
  home(q) { q.state = 'home'; q.by = null; q.x = q.home.x; q.z = q.home.z; q.y = over(q.x, q.z); }
  touch(f, q) { const c = f.car.col, dx = q.x - c.x, dz = q.z - c.z; return Math.abs(dx * c.ca + dz * c.sa) < c.hx + .7 && Math.abs(dz * c.ca - dx * c.sa) < c.hz + .9 && Math.abs(f.y - q.y) < 2.2; }
  capture(dt) {
    const G = this.G; for (const q of this.flags) { if (!q) continue; if (q.state === 'down' && (q.t -= dt) < 0) { this.home(q); G.flagSaid('back', q, null); continue; } if (q.state === 'taken') { q.x = q.by.x; q.z = q.by.z; q.y = q.by.y; continue; }
      for (const f of G.fighters) { if (!f.alive || !this.touch(f, q)) continue; if (f.i === q.i) { if (q.state === 'down') { this.home(q); G.flagSaid('saved', q, f); } } else if (f.carry === null) { this.take(q, f); G.flagSaid('taken', q, f); } break; } }
    for (const f of G.fighters) { if (!f.alive || f.carry === null) continue; const b = BASES[f.i]; if ((f.x - b.x) ** 2 + (f.z - b.z) ** 2 < HOME * HOME * 1.6 && f.home.inside(f.x, f.z)) { const q = this.flags[f.carry]; f.flags++; this.won(q, f); G.flagSaid('won', q, f); this.add(f, 1); if (this.done) return; } }
  }
  finish() { const l = this.table(), a = l[0], b = l[1]; this.close(!b || a.score > b.score || a.kills !== b.kills || a.smashed !== b.smashed ? a : null); }
  close(w) { if (this.done) return; this.done = true; this.winner = w; if (w && w.human) this.pay.win = 1; if (this.G.net && this.G.net.leads) this.G.net.ended(w); this.G.over(w); }
  step(dt) {
    if (!this.on || this.done) return; const G = this.G; this.t += dt; const was = this.left; this.left = Math.max(0, this.left - dt); if (was > 60 && this.left <= 60) G.said('One minute left', '', 2.2); if (this.left < 10.05 && Math.ceil(was) !== Math.ceil(this.left) && this.left > .01) noise.tap(.7); const leads = this.leads; if (this.flags) if (leads) this.capture(dt); else for (const q of this.flags) if (q && q.state === 'taken') { q.x = q.by.x; q.z = q.by.z; q.y = q.by.y; } if (this.done) return; if (this.left <= 0 && leads) { this.finish(); return; }
    for (const f of G.fighters) if (f.on && !f.alive && !f.far && (f.back -= dt) <= 0) G.again(f);
  }
  show(dt, t) { // the flags as they stand, ride and lie
    if (!this.flags) return; let mark = null; for (const q of this.flags) { if (!q) continue; const g = this.poles[q.i]; if (q.state === 'taken') { const f = q.by, c = f.car; g.position.set(c.geo.x0 * .74, c.s.h * .40, -c.geo.hw * .80).applyQuaternion(c.q).add(c.ref(P)); g.quaternion.copy(c.q); g.scale.setScalar(.92); } else { q.turn += dt * .7; g.position.set(q.x, q.y + (q.state === 'down' ? .1 + .08 * Math.sin(t * 4) : .02), q.z); g.rotation.set(q.state === 'down' ? .16 : 0, q.turn, 0); g.scale.setScalar(1.15); } if (q.state === 'down') mark = q; }
    const me = this.G.me(), r = this.ring; if (me && me.carry !== null && me.alive) { r.visible = true; r.position.set(BASES[me.i].x, over(BASES[me.i].x, BASES[me.i].z) + .06, BASES[me.i].z); r.material.color.set(TEAM[me.i]); r.scale.setScalar(1 + .08 * Math.sin(t * 5)); } else if (mark) { r.visible = true; r.position.set(mark.x, mark.y + .06, mark.z); r.material.color.set(TEAM[mark.i]); r.scale.setScalar(.7 + .08 * Math.sin(t * 5)); } else r.visible = false;
  }
}
