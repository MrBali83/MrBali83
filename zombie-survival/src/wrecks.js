// Abandoned cars that give way: weight and speed decide how far. One is cut out of the map the first time it is touched, and from then on it slides on its flat tyres until it stops.
import { KINDS } from './breaks.js';
import * as THREE from 'three';
import { height } from './land.js';
import * as ways from './ways.js';
const GRIP = 5.2, IN = 1.9, q = { x: 0, z: 0 }; // how hard the flat tyres hold, turning inertia per tonne
const RIM = [[1, 1], [1, 0], [1, -1], [.4, 1], [.4, -1], [-.4, 1], [-.4, -1], [-1, 1], [-1, 0], [-1, -1]];
export class Wrecks {
  constructor(scene, breaks, on) { this.scene = scene; this.breaks = breaks; this.on = on; this.live = []; } // on: { bump(x, y, z, v), knock(thing), hit(wreck) }
  ready(list) { for (const c of list) if (c.van !== undefined && !c.push) { c.m = c.van ? 1.7 : 1.15; c.vx = c.vz = c.w = 0; c.push = (jx, jz, px, pz, vn) => this.push(c, jx, jz, px, pz, vn); } }
  push(c, jx, jz, px, pz, vn) {
    c.to = null; c.byMe = 1;    c.vx += jx / c.m; c.vz += jz / c.m; c.w += ((pz - c.z) * jx - (px - c.x) * jz) / (c.m * IN); c.still = 0; if (!c.mesh && Math.hypot(c.vx, c.vz) > .05) this.free(c); if (vn > 1.5 && c.mesh) { this.dent(c, px, pz, jx, jz, vn); this.on.bump(px, c.y + .7, pz, vn); this.on.crashed(c, vn); }
  }
  free(c) { const o = c.wreck, m = c.mesh = this.breaks.lift(o, this.map, c.x, height(c.x, c.z), c.z, c.a0); c.home = { x: c.x, z: c.z, ca: c.ca, sa: c.sa }; c.a = c.a0; m.rotation.y = c.a; this.live.push(c); }
  put(c, x, z, a, now) { if (Math.hypot(x - c.x, z - c.z) < .03 && Math.abs(a - (c.a ?? c.a0)) < .03) return; if (!c.mesh) this.free(c); c.byMe = 0; c.vx = c.vz = c.w = 0; c.to = { x, z, a }; c.still = 0; if (now) { const w = { x: c.x, z: c.z, r: c.r }; Object.assign(c, c.to); this.lay(c); c.to = null; c.still = 1; ways.opened(w); ways.opened(c); } } // a friend pushed it there
  lay(c) { c.ca = Math.cos(c.a); c.sa = -Math.sin(c.a); c.y = height(c.x, c.z); c.mesh.position.set(c.x, c.y, c.z); c.mesh.rotation.y = c.a; }
  dent(c, px, pz, jx, jz, vn) { // the bodywork gives where it was hit
    const p = c.mesh.geometry.attributes.position, l = Math.hypot(jx, jz) || 1, C = Math.cos(c.a), S = Math.sin(c.a), dx = px - c.x, dz = pz - c.z, x = dx * C - dz * S, z = dx * S + dz * C, nx = (jx * C - jz * S) / l, nz = (jx * S + jz * C) / l, deep = Math.min(.16, vn * .02); if ((c.bent = (c.bent || 0) + deep) > 1.1) return;
    for (let i = 0; i < p.count; i++) { const d = Math.hypot(p.getX(i) - x, p.getZ(i) - z, (p.getY(i) - .7) * .6); if (d > .8) continue; const k = deep * (1 - d / .8) * (1 + .4 * Math.sin(p.getX(i) * 9 + p.getY(i) * 13)); p.setX(i, p.getX(i) + nx * k); p.setZ(i, p.getZ(i) + nz * k); } p.needsUpdate = true;
  }
  update(dt) {
    for (const c of this.live) {
      if (c.to) { const k = Math.min(1, dt * 9), o = c.to; c.was = c.was || { x: c.x, z: c.z }; c.x += (o.x - c.x) * k; c.z += (o.z - c.z) * k; c.a += (o.a - c.a) * k; this.lay(c); if (Math.hypot(o.x - c.x, o.z - c.z) + Math.abs(o.a - c.a) < .01) { c.to = null; c.still = 0; } continue; }
      const v = Math.hypot(c.vx, c.vz); if (v < .02 && Math.abs(c.w) < .02) { c.vx = c.vz = c.w = 0; if (!c.still) { c.still = 1; if (c.was) ways.opened({ x: c.was.x, z: c.was.z, r: c.r }); ways.opened(c); } continue; } if (!c.was) c.was = { x: c.x, z: c.z };
      const k = Math.max(0, 1 - GRIP * dt / Math.max(v, 1e-3)); c.vx *= k; c.vz *= k; c.w = Math.max(-3, Math.min(3, c.w)); c.w -= Math.sign(c.w) * Math.min(Math.abs(c.w), GRIP * .55 * dt); c.x += c.vx * dt; c.z += c.vz * dt; c.a += c.w * dt; c.ca = Math.cos(c.a); c.sa = -Math.sin(c.a);
      const list = ways.around(c.x, c.z).filter(o => o !== c); for (const [a, b] of RIM) { const u = a * c.hx, w = b * c.hz, x = c.x + u * c.ca - w * c.sa, z = c.z + u * c.sa + w * c.ca; for (const o of list) { if (Math.hypot(o.x - x, o.z - z) > o.r + .1) continue; q.x = x; q.z = z; if (!ways.pushOut(q, .06, [o])) continue; if (o.brk && o.brk.t && v > (o.brk.house || KINDS[o.brk.t].J > 4 ? 99 : 1.2)) { this.on.knock(o.brk); continue; } const ex = q.x - x, ez = q.z - z, d = Math.hypot(ex, ez) || 1, nx = ex / d, nz = ez / d, vn = c.vx * nx + c.vz * nz; if (d > 1.2) continue; c.x += ex * .6; c.z += ez * .6; if (vn < 0) { if (o.push && vn < -.3) { o.push(nx * vn * c.m * .5, nz * vn * c.m * .5, x, z, -vn); c.vx -= nx * vn * .6; c.vz -= nz * vn * .6; } else { c.vx -= nx * vn * 1.1; c.vz -= nz * vn * 1.1; } c.w *= .7; } } }
      { q.x = c.x; q.z = c.z; ways.pushOut(q, .1, [], -6); c.x = q.x; c.z = q.z; } c.y = height(c.x, c.z); c.mesh.position.set(c.x, c.y, c.z); c.mesh.rotation.y = c.a; if (v > 1) this.on.hit(c, v); if (Math.hypot(c.x - c.was.x, c.z - c.was.z) > .7) { ways.opened({ x: c.was.x, z: c.was.z, r: c.r }); ways.opened(c); c.was = { x: c.x, z: c.z }; }
    }
  }
  mend() { for (const c of this.live) { this.scene.remove(c.mesh); c.mesh.geometry.dispose(); Object.assign(c, c.home, { mesh: null, to: null, byMe: 0, a: undefined, vx: 0, vz: 0, w: 0, was: null, still: 0, bent: 0, paid: 0, y: undefined }); } this.live.length = 0; }
}
