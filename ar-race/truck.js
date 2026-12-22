// Monster truck: model, arcade physics, and the computer drivers.
import * as THREE from 'three';
import { part, build, box, cyl } from './world.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const GRAV = 2.6, TOP = 0.95, BOOST = 1.5;
const WHEELS = [[-1, 1], [1, 1], [-1, -1], [1, -1]];

function bodyMesh(c, trim) {
  const flame = [-1, 1].flatMap(s => [0, 1, 2].map(q =>
    part(box(0.002, 0.012 - q * 0.003, 0.05), trim, s * 0.0375, 0.071 - q * 0.007, 0.035 - q * 0.02, 0, 0, 0)));
  return build([
    part(box(0.03, 0.014, 0.17), '#2b2724', 0, 0.045, 0),                      // chassis
    ...[-1, 1].map(s => part(box(0.1, 0.007, 0.012), '#8b8f92', 0, 0.036, s * 0.062)), // axles
    ...[-1, 1].flatMap(s => [-1, 1].map(e => part(cyl(0.0035, 0.0035, 0.032, 6), '#ffcf3a', s * 0.03, 0.05, e * 0.062, 0, 0, s * 0.45))), // shocks
    part(box(0.074, 0.026, 0.185), c, 0, 0.069, 0),                             // lower body
    part(box(0.07, 0.01, 0.062), c, 0, 0.086, 0.058, 0.06),                     // hood
    part(box(0.03, 0.014, 0.024), '#c8ccd0', 0, 0.096, 0.056),                  // engine
    ...[-1, 1].flatMap(s => [0, 1].map(q => part(cyl(0.003, 0.003, 0.018, 6), '#e8ecef', s * 0.009, 0.108, 0.05 + q * 0.012, 0, 0, -s * 0.3))),
    part(new THREE.CylinderGeometry(0.041, 0.052, 0.032, 4, 1).rotateY(Math.PI / 4), '#1f2b33', 0, 0.098, -0.004), // glass
    part(box(0.056, 0.006, 0.054), c, 0, 0.116, -0.004),                        // roof
    ...[-1, 1].flatMap(s => [-1, 1].map(e => part(box(0.005, 0.034, 0.005), c, s * 0.031, 0.098, -0.004 + e * 0.031, -e * 0.13, 0, s * 0.13))),
    ...[-1, 1].map(s => part(box(0.004, 0.016, 0.07), c, s * 0.035, 0.09, -0.056)), // bed sides
    part(box(0.066, 0.016, 0.004), c, 0, 0.09, -0.091),
    part(box(0.064, 0.002, 0.064), '#2b2724', 0, 0.083, -0.058),
    ...[-1, 1].map(s => part(cyl(0.0025, 0.0025, 0.044, 6), '#d9dde0', s * 0.028, 0.104, -0.036)), // roll bar
    part(box(0.06, 0.005, 0.005), '#d9dde0', 0, 0.126, -0.036),
    ...[-1, 0, 1].map(s => part(box(0.011, 0.008, 0.005), '#fff3b8', s * 0.019, 0.131, -0.033)),
    ...[-1, 1].map(s => part(box(0.016, 0.009, 0.004), '#fff7d0', s * 0.024, 0.073, 0.0935)),
    ...[-1, 1].map(s => part(box(0.012, 0.007, 0.004), '#ff3b2a', s * 0.027, 0.073, -0.0935)),
    part(box(0.03, 0.01, 0.003), '#22262a', 0, 0.072, 0.0935),
    part(box(0.078, 0.007, 0.008), '#c8ccd0', 0, 0.057, 0.096),
    part(box(0.024, 0.0022, 0.186), trim, 0, 0.0828, 0), part(box(0.02, 0.002, 0.055), trim, 0, 0.1196, -0.004),
    ...flame,
  ]);
}
let wheelGeo;
function wheelMesh(rim) {
  const R = 0.036, W = 0.034, p = [part(cyl(R * 0.94, R * 0.94, W, 16), '#211e1c', 0, 0, 0, 0, 0, Math.PI / 2)];
  for (let i = 0; i < 14; i++) for (const s of [-1, 1]) {
    const a = ((i + (s > 0 ? 0.5 : 0)) / 14) * Math.PI * 2;
    p.push(part(box(W * 0.52, 0.005, 0.007), '#15120f', s * W * 0.25, Math.cos(a) * R * 0.95, Math.sin(a) * R * 0.95, a));
  }
  p.push(part(cyl(R * 0.52, R * 0.52, W * 1.04, 8), rim, 0, 0, 0, 0, 0, Math.PI / 2));
  p.push(part(cyl(R * 0.2, R * 0.2, W * 1.12, 6), '#f4f1ea', 0, 0, 0, 0, 0, Math.PI / 2));
  return build(p);
}

export class Truck {
  constructor(name, color, trim, k, ai = null) {
    Object.assign(this, { name, color, k, ai });
    this.root = new THREE.Group(); this.root.scale.setScalar(k); this.root.rotation.order = 'YXZ';
    this.body = new THREE.Group(); this.body.add(bodyMesh(color, trim)); this.root.add(this.body);
    this.wheels = WHEELS.map(([x, z]) => {
      const steer = new THREE.Group(), w = wheelMesh(trim); steer.add(w);
      steer.position.set(x * 0.057, 0.036, z * 0.062); steer.userData = { w, x: x * 0.057, z: z * 0.062 };
      this.root.add(steer); return steer;
    });
    this.reset(0, 0, 0, 0);
    this.total = 0; this.idx = 0; this.lap = 0;
  }
  reset(x, y, z, yaw) {
    Object.assign(this, { x, y, z, yaw, vx: 0, vz: 0, vy: 0, v: 0, ground: y, air: false, pitch: 0, roll: 0, steer: 0, spin: 0,
      bob: 0, bobV: 0, stuck: 0, backing: 0, lost: 0, jumpWait: 0, padTime: 0, slip: 0, boosting: false });
    this.fuel = 1; this.pose();
  }
  place(world, i, lane) {
    const p = world.at(i, lane), m = world.loop.m;
    this.reset(p.x, world.height(p.x, p.z), p.z, p.yaw);
    this.idx = ((Math.round(i) % m) + m) % m;
  }

  // input: { steer: -1..1 (right is positive), gas, jump, boost }
  step(dt, input, world, ev) {
    const { k } = this, s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    let fwd = this.vx * s + this.vz * c, side = this.vx * c - this.vz * s;
    this.jumpWait -= dt; this.padTime -= dt; this.backing -= dt;

    if (input.jump && !this.air && this.jumpWait <= 0) {
      this.vy = 0.62 * k; this.y += 0.002; this.jumpWait = 0.7; this.bobV = 0.2; ev?.('jump', this);
    }
    this.boosting = this.padTime > 0 || (input.boost && this.fuel > 0.02);
    if (input.boost && this.fuel > 0) this.fuel = Math.max(0, this.fuel - dt * 0.7);
    else this.fuel = Math.min(1, this.fuel + dt * 0.12);

    const offTrack = world.trackDist(this.x, this.z) > world.hw * 1.15;
    let top = TOP * k * (this.ai ? this.ai.pace : 1) * (this.boosting ? BOOST : 1) * (offTrack ? 0.62 : 1) * (input.pace ?? 1);
    let steer = clamp(input.steer, -1, 1), want = input.gas ? top : 0;
    if (this.backing > 0) { want = -0.4 * k; steer = -steer; }
    this.steer += (steer - this.steer) * Math.min(1, dt * 12);

    if (!this.air) {
      const rate = want > fwd ? (this.boosting ? 3.6 : 1.9) * k : (input.gas ? 1.6 : 1.3) * k;
      fwd += clamp(want - fwd, -rate * dt, rate * dt);
      side *= Math.exp(-dt * (this.boosting ? 5 : 7));
      this.yaw -= this.steer * 4.3 * dt * clamp(fwd / (0.45 * k), -1, 1);
    } else this.yaw -= this.steer * 1.6 * dt;
    this.slip = Math.abs(side);
    // Grip follows the new heading, so what was forward speed becomes a little slide.
    this.vx = fwd * s + side * c; this.vz = fwd * c - side * s; this.v = fwd;

    const ox = this.x, oz = this.z;
    this.x += this.vx * dt; this.z += this.vz * dt;
    let h = world.height(this.x, this.z);
    if (h - this.y > 0.024 * k) { // the tall end of a ramp
      this.x = ox; this.z = oz; this.vx *= -0.3; this.vz *= -0.3; h = world.height(ox, oz);
    }
    this.collide(world, ev);
    h = world.height(this.x, this.z);

    this.vy -= GRAV * k * dt; this.y += this.vy * dt;
    const was = this.air;
    if (this.y <= h) {
      const hit = -this.vy, rise = clamp((h - this.ground) / dt, -1, 0.45 * k);
      this.y = h; this.vy = Math.max(0, rise); this.air = false;
      if (was && hit > 0.22 * k) { this.bobV = -hit * 0.5; ev?.('land', this, hit / k); }
      for (const b of world.bumps) if (b.car && b.squash > 0.4 && Math.hypot(b.x - this.x, b.z - this.z) < 0.09 * k) {
        b.squash = was ? 0.35 : Math.max(0.35, b.squash - dt * 5); if (was || !b.hit) ev?.('crush', this); b.hit = true;
      }
    } else if (this.y - h > 0.004 * k) this.air = true;
    this.ground = h;

    for (const p of world.pads) if (!this.air && Math.hypot(p.x - this.x, p.z - this.z) < p.r && this.padTime <= 0) { this.padTime = 0.7; ev?.('boost', this); }

    // Wedged against something: back out by itself.
    if (input.gas && this.backing <= 0 && Math.abs(fwd) < 0.09 * k && !this.air) this.stuck += dt; else if (this.backing <= 0) this.stuck = 0;
    if (this.stuck > 0.6) { this.backing = 0.65; this.stuck = 0; }

    // Attitude
    const L = 0.062 * k, W = 0.057 * k, S = Math.sin(this.yaw), C = Math.cos(this.yaw);
    let pitch, roll;
    if (this.air) { pitch = clamp(-this.vy / (Math.abs(this.v) + 0.4 * k), -0.5, 0.5) * 0.7; roll = 0; }
    else {
      pitch = -Math.atan2(world.height(this.x + S * L, this.z + C * L) - world.height(this.x - S * L, this.z - C * L), 2 * L);
      roll = Math.atan2(world.height(this.x + C * W, this.z - S * W) - world.height(this.x - C * W, this.z + S * W), 2 * W);
    }
    const e = Math.min(1, dt * (this.air ? 5 : 16));
    this.pitch += (clamp(pitch, -0.6, 0.6) - this.pitch) * e; this.roll += (clamp(roll, -0.5, 0.5) - this.roll) * e;
    this.bobV += (-this.bob * 420 - this.bobV * 14) * dt; this.bob = clamp(this.bob + this.bobV * dt, -0.016, 0.02);
    this.spin += (this.air ? this.v * 1.4 : this.v) * dt / (0.036 * k);
    this.track(world, dt);
  }

  collide(world, ev) {
    const r = 0.066 * this.k;
    for (const o of world.solids) {
      const dx = this.x - o.x, dz = this.z - o.z, d = Math.hypot(dx, dz), m = o.r + r;
      if (d < m && d > 1e-5) this.bounce(dx / d, dz / d, m - d, ev);
    }
    // Real furniture and walls found during the scan.
    if (world.grid.isBlocked(this.x + Math.sign(this.vx) * r, this.z) || world.grid.isBlocked(this.x, this.z + Math.sign(this.vz) * r) || world.grid.isBlocked(this.x, this.z)) {
      const g = world.grid, e = g.c, blockedAt = (a, b) => (g.isBlocked(this.x + a, this.z + b) ? 1 : 0);
      let nx = 0, nz = 0;
      for (let q = 0; q < 12; q++) { const a = q * Math.PI / 6, X = Math.cos(a), Z = Math.sin(a); const b = blockedAt(X * e, Z * e) + blockedAt(X * r, Z * r); nx -= X * b; nz -= Z * b; }
      const l = Math.hypot(nx, nz); if (l > 0.01) this.bounce(nx / l, nz / l, 0.004, ev);
    }
    for (const c of world.crates) {
      const p = c.m.position, dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz), m = r + c.s * 0.55;
      if (d < m && p.y - this.y < 0.12 * this.k && this.y - p.y < c.s * 0.6 && d > 1e-5) {
        const sp = Math.hypot(this.vx, this.vz) + 0.1;
        c.vx = dx / d * sp * 0.9 + this.vx * 0.5; c.vz = dz / d * sp * 0.9 + this.vz * 0.5; c.vy = 0.25 + sp * 0.35;
        c.wx = c.vz * 14; c.wz = -c.vx * 14; p.x += dx / d * (m - d); p.z += dz / d * (m - d);
        for (const o of world.crates) if (Math.hypot(o.m.position.x - p.x, o.m.position.z - p.z) < c.s * 2) o.awake = true;
        c.awake = true; this.vx *= 0.93; this.vz *= 0.93; ev?.('crate', this);
      }
    }
  }
  bounce(nx, nz, depth, ev) {
    this.x += nx * depth; this.z += nz * depth;
    const v = this.vx * nx + this.vz * nz;
    if (v < 0) { this.vx -= nx * v * 1.35; this.vz -= nz * v * 1.35; if (v < -0.2 * this.k) ev?.('bump', this); }
  }

  // Lap position: follow the nearest point of the loop, but only near the last one, so cutting across does not count.
  track(world, dt) {
    const l = world.loop, W = Math.round(0.3 * this.k / l.ds); let best = 1e9, bi = this.idx;
    for (let q = -W; q <= W; q++) {
      const i = (this.idx + q + l.m) % l.m, d = (l.x[i] - this.x) ** 2 + (l.z[i] - this.z) ** 2;
      if (d < best) { best = d; bi = i; }
    }
    const step = bi - this.idx;
    if (step < -l.m / 2) this.lap++; else if (step > l.m / 2) this.lap--;
    this.idx = bi; this.total = this.lap * l.m + bi; this.away = Math.sqrt(best);
    this.lost = this.away > world.hw + 0.3 * this.k ? this.lost + dt : 0;
  }

  drive(world, player, dt) {
    const l = world.loop, a = this.ai;
    a.t = (a.t || 0) + dt;
    const lead = (player.total - this.total) * l.ds;
    a.pace = a.skill * (1 + clamp(lead * 0.09, -0.14, 0.12));
    const look = Math.round((0.17 * this.k + Math.max(0, this.v) * 0.17) / l.ds);
    const p = world.at(this.idx + look, (a.lane + Math.sin(a.t * 0.5 + a.phase) * 0.25) * world.hw * 0.55);
    const off = wrap(Math.atan2(p.x - this.x, p.z - this.z) - this.yaw);
    return { steer: clamp(-off * 2.6, -1, 1), gas: Math.abs(off) < 1 || this.v < 0.4 * this.k, jump: false, boost: false };
  }

  pose() {
    this.root.position.set(this.x, this.y + 0.002, this.z);
    this.root.rotation.set(this.pitch, this.yaw, this.roll);
    this.body.position.y = this.bob;
    this.body.rotation.z = -this.steer * clamp(this.v / this.k, 0, 1) * 0.11;
    this.body.rotation.x = this.boosting ? -0.06 : 0;
    this.wheels.forEach((w, i) => {
      w.rotation.y = i < 2 ? -this.steer * 0.5 : this.steer * 0.22;
      w.userData.w.rotation.x = this.spin;
      w.position.y = 0.036 + (this.air ? -0.007 : 0);
    });
  }
}

export function truckContacts(trucks, ev) {
  for (let i = 0; i < trucks.length; i++) for (let j = i + 1; j < trucks.length; j++) {
    const a = trucks[i], b = trucks[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), m = 0.125 * a.k;
    if (d >= m || d < 1e-5 || Math.abs(a.y - b.y) > 0.07 * a.k) continue;
    const nx = dx / d, nz = dz / d, p = (m - d) / 2, v = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
    a.x -= nx * p; a.z -= nz * p; b.x += nx * p; b.z += nz * p;
    if (v < 0) { const q = v * 0.65; a.vx += nx * q; a.vz += nz * q; b.vx -= nx * q; b.vz -= nz * q; if (v < -0.15) ev?.('bump', a); }
  }
}
