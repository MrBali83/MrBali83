// The saved people in the car shoot along: whoever sits at a window has a Glock and looks after that side. They are no soldiers, so they aim worse and
// slower than the driver, never run out, and never fire when somebody living is in the way.
import * as THREE from 'three';
import { Crowd, survivorGeometry, guardGeometry, gunGeometry } from './people.js';
import * as noise from './noise.js';
export const GLOCK = { hurt: 8, rate: 1.4, reach: 11, spread: .12, clip: 20, reload: 3.2, arc: 1.15 };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), R = Math.random, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), DRIVER = [.03, .17, .38];

export function windowOf(model, i) { // where number i of the people in the car can lean out: { x, y, z, side, pane }, or null in the middle of a row
  if (model.crew && i && i < model.inCab) return null; /* the back row of the cab */ if (model.bench) i = i ? i - model.inCab : -1; /* the one beside the driver has the window of the cab */
  if (model.bench && i >= 0) { const w = model.bench.lean[i]; return w ? { x: w[0], y: 2.52 + model.bench.up, z: 1.16, side: w[1], pane: '' } : null; }
  if (model.tall) return model.perch[i] || null;
  const s = model.lean; if (i <= 0) return { x: s.x, y: s.y, z: s.z, side: 1, pane: model.parts.winDR ? 'winDR' : 'winR' };
  const j = i - 1, side = j % 3 - 1; if (!side) return null; const w = model.slots.find(q => q.name === (side < 0 ? 'rearL' : 'rearR')); return w ? { x: j < 3 ? w.wx : s.x - 1.8, y: s.y, z: s.z, side, pane: j < 3 ? w.pane : '' } : null;
}

export class Guests {
  constructor(scene, mat, gunMat, g) { this.g = g; const r = this.rifles = new THREE.InstancedMesh(gunGeometry.rifle(), gunMat, 16); r.count = 0; r.frustumCulled = false; r.castShadow = true; scene.add(r); this.l = []; this.crowd = new Crowd(scene, survivorGeometry('#ffffff', true), 36, mat); this.roof = new Crowd(scene, guardGeometry(), 12, mat); const o = this.guns = new THREE.InstancedMesh(gunGeometry.pistol(), gunMat, 24); o.count = 0; o.frustumCulled = false; o.castShadow = true; scene.add(o); }
  clear() { this.l.length = 0; }
  out(i) { const s = this.l[i]; return !!s && s.out > .3; } // leaning out: not in the seat
  outAt(pane) { return this.l.some(s => s.out > .3 && s.w && s.w.pane === pane); }
  pick(s, w, x, z) { // the nearest one on this side that can be seen, with nobody living in front
    const { car, dead, sight, blocked, wild } = this.g, to = car.a + w.side * Math.PI / 2; let best = GLOCK.reach, got = null; for (const q of dead) { if (q.life <= 0) continue; const dx = q.x - x, dz = q.z - z, d = Math.hypot(dx, dz) || 1; if (Math.abs(wrap(Math.atan2(dz, dx) - to)) > GLOCK.arc) continue; const v = d + (q.slot ? 3 : 0) + (q === s.aim ? -1 : 0) + (this.l.some(o => o !== s && o.aim === q) ? 2 : 0); /* two do not shoot at the same one if there is another */ if (v < best && (q.slot || sight(x, z, q.x, q.z))) { const e = !q.slot && blocked(x, z, dx / d, dz / d, d, .6) ? wild() ? 3 : 99 : 0; if (e < 99 && v + e < best) { best = v + e; got = q; } } } return got;
  }
  update(dt, model, people, on) {
    const { car, local } = this.g; this.l.length = people.length;
    for (let i = 0; i < people.length; i++) {
      const s = this.l[i] || (this.l[i] = { out: 0, dir: car.a, cool: R(), look: R() * .3, clip: GLOCK.clip, load: 0, kick: 0, aim: null, x: 0, y: 0, z: 0, w: null }), w = s.w = windowOf(model, i); if (!w) { s.out = 0; s.aim = null; continue; }
      local(w.x, w.y, w.side * (w.z + (s.out - 1) * .42), P); s.x = P.x; s.y = P.y; s.z = P.z; s.cool -= dt; s.kick *= Math.exp(-dt * 14); if (s.load > 0 && (s.load -= dt) <= 0) s.clip = GLOCK.clip;
      if (!on) s.aim = null; else if ((s.look -= dt) < 0 || s.aim && s.aim.life <= 0) { s.look = .28; s.aim = this.pick(s, w, P.x, P.z); }
      s.rest = s.aim ? .8 : (s.rest || 0) - dt; s.out += ((s.rest > 0 ? 1 : 0) - s.out) * Math.min(1, dt * 8); const face = s.aim ? Math.atan2(s.aim.z - P.z, s.aim.x - P.x) : car.a + w.side * 1.2; s.dir += wrap(face - s.dir) * Math.min(1, dt * 11);
      if (s.aim && s.out > .8 && s.cool <= 0 && s.load <= 0 && Math.abs(wrap(face - s.dir)) < .2) this.fire(s);
    }
  }
  fire(s) {
    const { car, dead, shots, debris, flash, sight, blocked, hit, stray, dares } = this.g, a = s.dir + (R() + R() - 1) * GLOCK.spread, dx = Math.cos(a), dz = Math.sin(a), bx = s.x + dx * .7, by = s.y + .06, bz = s.z + dz * .7; let best = GLOCK.reach + 3, got = s.aim.slot ? s.aim : null, victim = null;
    if (got) best = Math.hypot(got.x - bx, got.z - bz); else { if (blocked(s.x, s.z, dx, dz, Math.hypot(s.aim.x - s.x, s.aim.z - s.z), .6) && !dares(s)) { s.cool = .2; return; } for (const z of dead) { if (z.life <= 0 || z.slot) continue; const ex = z.x - bx, ez = z.z - bz, u = ex * dx + ez * dz; if (u > -.6 && u < best && Math.abs(-ex * dz + ez * dx) < .42 * z.size) { best = u; got = z; } } if (got && !sight(bx, bz, got.x, got.z)) got = null; const p = blocked(bx, bz, dx, dz, best, .3, true); if (p && sight(bx, bz, p.x, p.z)) { victim = p; got = null; best = Math.max(.4, (p.x - bx) * dx + (p.z - bz) * dz); } }
    s.cool = (.8 + R() * .4) / GLOCK.rate; s.kick = 1; noise.shot('pistol', .5); flash.position.set(bx, by + .2, bz); flash.userData.v = Math.max(flash.userData.v || 0, .6); debris.shard('metal', s.x, by, s.z, car.vx - dz * 2, 2.2, car.vz + dx * 2, .24, [.85, .6, .2]);
    if (victim) stray(victim, GLOCK.hurt, 'A passenger'); else if (got) hit(got, GLOCK.hurt * (got.slot ? .12 : 1), dx, dz, .7); shots.push({ x: bx, y: by, z: bz, a, u: 0, far: Math.max(.4, best), w: 0 }); if (shots.length > 48) shots.shift(); if (--s.clip <= 0) s.load = GLOCK.reload;
  }
  get told() { return this.l.map((s, i) => s && s.w && s.out > .3 ? [i, Math.round(wrap(s.dir) * 100) / 100] : null).filter(Boolean).slice(0, 6); } // for the friends
  draw(people, calm, others = [], guards = [], alike = () => ({})) { // those who lean out, with their pistols, and those on the roof of the gas station with rifles
    this.crowd.begin(); let n = 0; for (let i = 0; i < this.l.length && n < 6; i++) { const s = this.l[i]; if (!s || !s.w || s.out <= .3 || !people[i]) continue; const c = Math.cos(s.dir), q = Math.sin(s.dir), u = .37 - s.kick * .05; this.crowd.put({ ...calm, x: s.x, y: s.y - 1.27, z: s.z, dir: s.dir, size: 1, lean: .06 - s.kick * .05, shirt: people[i] }); this.guns.setMatrixAt(n++, M.compose(P.set(s.x + c * u - q * .08, s.y - .02, s.z + q * u + c * .08), Q.setFromEuler(E.set(0, -s.dir, s.kick * .1 - (s.load > 0 ? .7 : 0))), ONE)); }
    let r = 0; for (const { f, shirts } of others) for (const o of f.leans) { // and those in the cars of friends. 98, 99: the driver with the pistol or the AK-47
      if (o.i === 97) continue; /* the launcher: see shoulder() */ const D = o.i > 90, m = f.model, s = m.lean, w = D ? { x: s.x, y: s.y, z: s.z, side: o.side } : windowOf(m, o.i); if (!w || !D && !shirts[o.i]) continue; o.now = o.now === undefined ? o.dir : o.now + wrap(o.dir - o.now) * .3; o.kick = (o.kick || 0) * .8; P.set(w.x, w.y, w.side * w.z).applyQuaternion(m.root.quaternion).add(m.root.position); const { x, y, z } = P, c = Math.cos(o.now), q = Math.sin(o.now), u = .37 - o.kick * .05;
      this.crowd.put({ ...calm, x, y: y - 1.27, z, dir: o.now, size: 1, lean: .06 - o.kick * .05, shirt: D ? DRIVER : shirts[o.i] }); const g = o.i === 99 ? this.rifles : this.guns; M.compose(P.set(x + c * u - q * .08, y - .02, z + q * u + c * .08), Q.setFromEuler(E.set(0, -o.now, o.kick * .1)), ONE); if (o.i === 99) { if (r < 4) g.setMatrixAt(r++, M); } else if (n < 24) g.setMatrixAt(n++, M);
    }
    this.roof.begin(); for (const o of guards) { const c = Math.cos(o.dir), q = Math.sin(o.dir), u = .37 - o.kick * .05; this.roof.put({ ...calm, ...alike(o.tint, 0), yaw: 0, sway: 0, skin: calm.skin, phase: .4, stride: .62, /* both feet down, one in front */ x: o.x, y: o.y - .03, z: o.z, dir: o.dir, size: 1, lean: .06 - o.kick * .05, shirt: o.tint }); if (r < 16) this.rifles.setMatrixAt(r++, M.compose(P.set(o.x + c * u - q * .08, o.y + 1.22, o.z + q * u + c * .08), Q.setFromEuler(E.set(0, -o.dir, o.kick * .1 + o.tilt)), ONE)); }
    this.rifles.count = r; this.rifles.instanceMatrix.needsUpdate = true; this.crowd.end(); this.roof.end(); this.guns.count = n; this.guns.instanceMatrix.needsUpdate = true;
  }
}
