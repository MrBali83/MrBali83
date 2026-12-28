// The two big mutations. Both are giants (kind 'giant') with something on top, so everything that counts for a giant counts for them.
// XXL: the final boss of levels 20, 30 and 44. It stamps on the ground: a red ring shows how far, and there is time to drive out of it. From level 30 on it also charges, at level 44 it calls others.
// EATER: starts smaller than a giant and eats zombies, people and animals. With every meal it gets bigger, tougher and stronger, up to FULL.
import * as THREE from 'three';
export const XXL = 1, EATER = 2, FINAL = [20, 30, 44], FULL = 1.6, STAGES = 5;
export const NAME = { [XXL]: 'XXL giant', [EATER]: 'Growing giant' }, KEY = { [XXL]: 'xxl', [EATER]: 'eater' };
export const eats = L => L > 12 && L % 3 === 1; // the levels with a growing one
const LOOK = { [XXL]: { shirt: [.22, .05, .05], pants: [.07, .06, .07], skin: [.33, .16, .13], glow: 1.9 }, [EATER]: { shirt: [.24, .20, .30], pants: [.12, .10, .14], skin: [.40, .30, .42], glow: 1.4 } };
const SLAM = { wind: 1.35, reach: { 20: 10, 30: 11.5, 44: 13 }, hurt: { 20: 16, 30: 20, 44: 24 }, rest: { 20: 8, 30: 6.5, 44: 5 } }, RUSH = { wind: 1, time: 3, v: 5.2 }, BITE = 1.15, SMELL = 28;
const rank = L => L >= 44 ? 44 : L >= 30 ? 30 : 20;
export const worth = (z, base) => z.boss === XXL ? { 20: 300, 30: 450, 44: 700 }[rank(z.rank)] : z.boss === EATER ? Math.round(90 + 110 * z.fed) : base; // scrap
export const might = z => z.boss === XXL ? 1.5 : z.boss === EATER ? .8 + .9 * z.fed : 1; // how hard it presses and how well it holds on, a normal giant is 1
export const stage = z => 1 + Math.min(STAGES - 1, Math.floor(z.fed * (STAGES - 1) + 1e-6));

// makes one of them out of a fresh giant. crew: how many play together, fed: what a friend's phone says it has eaten
export function crown(z, boss, level, crew = 1, fed = 0) {
  z.boss = boss; z.rank = level; z.fed = 0; z.size0 = z.size; z.r0 = z.col.r; z.v0 = z.v; z.base = z.life; z.raid = null; Object.assign(z, LOOK[boss], { limp: 0, act: '', actT: 0, restT: 4, meal: null, biteT: 0, ate: 0, told: 1, gone: 0 });
  if (boss === XXL) { z.life *= { 20: 1.7, 30: 1.9, 44: 2 }[rank(level)] * (1 + .5 * (crew - 1)); z.size *= 1.5; z.v *= 1.12; z.col.r = z.r0 * 1.5; } else { z.life *= .6; feed(z, fed); } z.max = z.life; return z;
}
export function feed(z, fed) { z.fed = Math.min(1, Math.max(z.fed, fed)); const k = .85 + (FULL - .85) * z.fed; z.size = z.size0 * k; z.col.r = z.r0 * k; z.v = z.v0 * (1.05 + .25 * z.fed); }
const MEAL = { walker: .07, runner: .07, brute: .16 };

export class Giants { // g: { scene, me, car, dead, folk, run, hit, maul, lose, height, sight, dust, noise, haptics, say, shake(v), plate(), span, call(n), mine: z => this phone moves it }
  constructor(g) {
    this.g = g; const ring = (a, b) => new THREE.RingGeometry(a, b, 56).rotateX(-Math.PI / 2), mat = o => new THREE.MeshBasicMaterial({ color: '#ff3a22', transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, fog: false });
    this.edge = new THREE.Mesh(ring(.95, 1), mat(.85)); this.fill = new THREE.Mesh(ring(0, 1), mat(.22)); for (const m of [this.edge, this.fill]) { m.visible = false; m.renderOrder = 3; g.scene.add(m); } this.wave = 0; this.at = { x: 0, z: 0, R: 1 };
  }
  boss(k) { return this.g.dead.find(z => z.boss === k && z.life > 0); }
  /* every step for each of them, also for one that a friend's phone moves: the stamp is worked out on every phone for its own car. Returns what it wants to do: still, v (speed), to (somebody to eat) */
  think(z, dt, d) {
    const w = this.want ||= { still: false, v: 0, to: null }; w.still = false; w.v = 0; w.to = null; z.wetT = 0; if (z.boss === XXL) this.fight(z, dt, d, w); else this.hunt(z, dt, d, w); return w;
  }
  fight(z, dt, d, w) {
    const g = this.g, R = rank(z.rank); z.actT -= dt; z.restT -= dt;
    if (z.act === 'slam') { w.still = true; const u = 1 - Math.max(0, z.actT) / SLAM.wind; z.arms = 1.2 + 1.7 * Math.min(1, u * 1.25); z.elbow = .2; z.lean = -.12 * u; this.mark(z, SLAM.reach[R], u); if (z.actT <= 0) { this.slam(z, d, R); z.act = 'down'; z.actT = .7; } return; }
    if (z.act === 'down') { w.still = true; z.arms = .5; z.lean = .5; if (z.actT <= 0) z.act = ''; return; }
    if (z.act === 'roar') { w.still = true; z.arms = 2.2 + .3 * Math.sin(z.t * 22); z.lean = -.15; if (z.actT <= 0) { z.act = z.next; z.actT = RUSH.time; if (z.next !== 'charge') z.act = ''; } return; }
    if (z.act === 'charge') { w.v = RUSH.v; z.lean = .3; if (z.actT <= 0) z.act = ''; return; }
    if (z.far || z.slot || z.wait > 0 || g.me.down > 0 || g.me.shield > 0 || z.restT > 0) return;
    if (d < SLAM.reach[R] * .8 && d > 3) { z.act = 'slam'; z.actT = SLAM.wind; z.restT = SLAM.wind + SLAM.rest[R]; g.noise.groan(1, 0, true); return; }
    if (R === 44 && !(z.callT > z.t)) { z.callT = z.t + 40; z.act = 'roar'; z.next = 'call'; z.actT = RUSH.wind; z.restT = 3; g.noise.groan(1, 0, true); g.noise.alarm(); g.call(10); g.say('It calls the others', 'More of them are coming.', 2.5); return; }
    if (R >= 30 && d > 14 && d < 42 && g.sight(z.x, z.z, g.me.x, g.me.z, true)) { z.act = 'roar'; z.next = 'charge'; z.actT = RUSH.wind; z.restT = RUSH.wind + RUSH.time + SLAM.rest[R] * .6; g.noise.groan(1, 0, true); g.haptics.buzz(60); g.say('It charges', 'Turn away from it!', 1.8); }
  }
  slam(z, d, R) { // everything in the ring is shaken: near the middle most
    const g = this.g, { car, me } = g, r = SLAM.reach[R], y = g.height(z.x, z.z); g.noise.stomp(Math.min(1, 1.4 / (1 + (d / 22) ** 2))); g.noise.thump(1.5 * Math.max(.1, 1 - d / 60)); if (d < 50) g.shake(.9 * (1 - d / 55)); this.wave = .5; Object.assign(this.at, { x: z.x, z: z.z, R: r });
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, c = Math.cos(a), s = Math.sin(a), k = g.span(.35, .95) * r; g.dust.emit(z.x + c * k, y + .2, z.z + s * k, c * 5, g.span(1, 3), s * 5, .7, 1.5, 1.3, .5, 2.5, .1); }
    for (const o of g.dead) if (!o.far && !o.boss && o.life > 0 && !o.slot && Math.hypot(o.x - z.x, o.z - z.z) < r) { o.wait = Math.max(o.wait, 1.6); }
    if (d < r && !(me.down > 0) && !(me.shield > 0) && !(g.run.over > 0)) { const k = 1 - .5 * d / r, ex = (me.x - z.x) / (d || 1), ez = (me.z - z.z) / (d || 1), push = Math.min(7, 9 / Math.max(1, car.s.m)) * k; car.v.x += ex * push; car.v.z += ez * push; car.v.y += 1.6 * k; g.haptics.buzz(180); g.lose(SLAM.hurt[R] * k * (.5 + .5 * g.plate().crash)); }
  }
  hunt(z, dt, d, w) {
    const g = this.g; if (z.far || z.slot) return; z.smellT = (z.smellT || 0) - dt; if (z.wait > 0) { z.meal = null; return; }
    if (d > 70 && !z.meal && z.fed < 1 && (z.aloneT = (z.aloneT || 0) + dt) > 6) { z.aloneT = 0; this.meal(z, .04); } /* nobody looks: it finds something to eat all the same */
    const ok = o => o && o.life > 0 && !o.gone && !o.slot && !(o.getIn > 0) && !o.boss && o.kind !== 'giant'; if (z.meal && !ok(z.meal)) { z.meal = null; z.biteT = 0; }
    if (!z.meal && z.smellT < 0 && z.fed < 1 && d > 7) { z.smellT = .5; let best = SMELL; for (const l of [g.dead, g.folk]) for (const o of l) { if (!ok(o) || o === z) continue; const e = Math.hypot(o.x - z.x, o.z - z.z) * (l === g.folk ? .8 : 1); if (e < best && g.sight(z.x, z.z, o.x, o.z, true)) { best = e; z.meal = o; } } z.chase = 0; }
    const m = z.meal; if (!m) return; z.chase += dt; if (z.chase > 14 || z.jam > .6) { z.meal = null; z.smellT = 1; return; } w.to = m; w.v = m.k ? 4.6 : 2.8; const e = Math.hypot(m.x - z.x, m.z - z.z); if (e > .75 * z.size + (z.biteT > 0 ? 1.8 : 1)) { z.biteT = 0; return; }
    w.still = true; z.biteT += dt; if (!m.k) { m.wait = Math.max(m.wait || 0, .3); m.arms = 2.6; } else { m.fear = 3; m.x += (z.x - m.x) * Math.min(1, dt * 3); m.z += (z.z - m.z) * Math.min(1, dt * 3); } z.arms = 1.5 - 1.1 * Math.min(1, z.biteT / BITE) + .3 * Math.sin(z.t * 16); z.lean = .5; z.elbow = 1.2; if (z.biteT < BITE) return;
    z.biteT = 0; z.meal = null; z.smellT = .8; if (m.k) g.maul(m, 1e6, 'eater'); else g.hit(m, 1e6, (m.x - z.x) / (e || 1), (m.z - z.z) / (e || 1), 0, 'eater'); this.meal(z, m.k ? .13 : MEAL[m.kind] || .07); if (d < 45) g.noise.groan(.9 * (1 - d / 50), 0, true);
  }
  meal(z, n) { const was = stage(z), had = z.fed; feed(z, z.fed + n); const up = z.base * 1.5 * (z.fed - had); z.max += up; z.life += up; z.ate++; if (stage(z) > was) this.grown(z); }
  grown(z) { const n = stage(z); z.flash = 1; this.g.haptics.buzz(50); this.g.say(n === STAGES ? 'It is full-grown' : 'It has grown', n === STAGES ? 'Stronger than any giant. Keep away or bring everything you have.' : `Size ${n} of ${STAGES}. Kill it before it eats more.`, 3.2); }
  mark(z, R, u) { const y = this.g.height(z.x, z.z) + .25; this.edge.visible = this.fill.visible = true; this.edge.position.set(z.x, y, z.z); this.fill.position.copy(this.edge.position); this.edge.scale.setScalar(R); this.fill.scale.setScalar(Math.max(.05, R * u)); this.marked = true; }
  after(dt) { if (this.wave > 0) { this.wave -= dt; const u = 1 - Math.max(0, this.wave) / .5; this.edge.visible = true; this.fill.visible = false; this.edge.position.set(this.at.x, this.g.height(this.at.x, this.at.z) + .3, this.at.z); this.edge.scale.setScalar(this.at.R * (.4 + .7 * u)); } else if (!this.marked) this.edge.visible = this.fill.visible = false; this.marked = false; }
}
