// Rubble underfoot: how high the ground is where something lies on it, and how a body gets over it.
import { height } from './land.js';
import { cols } from './town.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), LOW = { bags: .80, jersey: .93, rubble: 0 }, STEP = 1.3; // metres: whatever is higher stands in the way, everything else is climbed
export const canClimb = c => c.over ??= !!(c.brk && c.brk.t in LOW);
const l = []; let count = 0; export const lying = l; // what lies around now: { x, z, r (reach), ca, sa, u, v (half its length and width), top, kind }
function piece(b) { // a loose piece that has come to rest
  const m = b.m, g = height(m.position.x, m.position.z);
  if (b.ax) { if (!b.down) return; const L = Math.min(b.h.y * 2, 9) * .42, fx = -b.ax.z, fz = b.ax.x; l.push({ x: m.position.x + fx * L, z: m.position.z + fz * L, r: L + .6, ca: fx, sa: fz, u: L, v: .28, top: m.position.y - g + .32, kind: 'log' }); return; } // a felled tree: its trunk
  if (!(b.still > .3) || !b.h) return; const e = m.matrixWorld.elements, H = [b.h.x, b.h.y, b.h.z], up = Math.abs(e[1]) * H[0] + Math.abs(e[5]) * H[1] + Math.abs(e[9]) * H[2], high = m.position.y + up - g, top = b.k.t >= 1 ? high : Math.min(high, .8); /* boards and pieces of wall give way under a foot, a container does not */ if (top < .14) return;
  let k = 0; for (const i of [1, 2]) if (Math.abs(e[i * 4 + 1]) > Math.abs(e[k * 4 + 1])) k = i; const s = Math.sign(e[k * 4 + 1]) || 1, flat = Math.abs(e[k * 4 + 1]), [i, j] = [0, 1, 2].filter(q => q !== k), n = Math.hypot(e[i * 4], e[i * 4 + 2]) || 1; l.push({ x: m.position.x, z: m.position.z, r: Math.hypot(H[i], H[j]) + .5, ca: e[i * 4] / n, sa: e[i * 4 + 2] / n, u: H[i] * Math.hypot(e[i * 4], e[i * 4 + 2]), v: H[j] * Math.hypot(e[j * 4], e[j * 4 + 2]), top, kind: 'box', lean: flat > .55 && high > .5 ? [e[k * 4] * s / flat, e[k * 4 + 2] * s / flat, m.position.y - g + H[k] / flat] : null });
}
export function look(breaks) { // a few times a second is enough
  l.length = 0; for (const m of breaks.heaps) if (m.userData.heap) { const [w, d, ry] = m.userData.heap; l.push({ x: m.position.x, z: m.position.z, r: Math.max(w, d) + .3, ca: Math.cos(ry), sa: -Math.sin(ry), u: w, v: d, top: .72, kind: 'heap' }); }
  for (const b of breaks.live) piece(b);
  for (const c of cols) if (canClimb(c)) { const t = c.brk.t; if (t === 'rubble') { const s = c.r / .8; l.push({ x: c.x, z: c.z, r: s + .4, ca: 1, sa: 0, u: s, v: s, top: s * .4 + .28, kind: 'heap' }); } else l.push({ x: c.x, z: c.z, r: c.r + .5, ca: c.ca, sa: c.sa, u: c.hx, v: c.hz, top: LOW[t], kind: 'box' }); }
}
export function footing(x, z) { // metres above the ground
  let y = 0; for (const o of l) { const dx = x - o.x, dz = z - o.z; if (dx * dx + dz * dz > o.r * o.r || o.kind !== 'heap' && o.top > STEP) continue; const u = Math.abs(dx * o.ca + dz * o.sa), v = Math.abs(-dx * o.sa + dz * o.ca); let h;
    if (o.kind === 'heap') { const q = Math.hypot(u / o.u, v / o.v); if (q > 1) continue; h = o.top * Math.min(1, (1 - q) * 4) * (1 - .55 * q) + .07 * Math.sin(x * 4.1 + z * 2.3) * Math.sin(z * 3.7 - x); } // planks and stones, never quite even
    else { const e = Math.hypot(Math.max(0, u - o.u), Math.max(0, v - o.v)); if (e > .3) continue; h = (o.lean ? clamp(o.lean[2] - o.lean[0] * dx - o.lean[1] * dz, 0, 2.2) /* a slab that lies askew is a ramp */ : o.top) * (1 - e / .3); } y = Math.max(y, h); }
  return y;
}
const NONE = []; export const solid = (x, z) => !l.length ? NONE : l.filter(o => o.kind !== 'heap' && o.top > STEP && Math.hypot(x - o.x, z - o.z) < o.r + 1).map(o => ({ x: o.x, z: o.z, ca: o.ca, sa: o.sa, hx: o.u, hz: o.v, r: o.r })); // too big to climb: round it
export function climb(b, dt, v) { // b.rise: how high the feet are. b.clim 0..1: how hard it is just now
  if (!l.length && !b.rise && !b.clim) return; const f = footing(b.x, b.z), a = v > .1 ? footing(b.x + Math.cos(b.dir) * .45, b.z + Math.sin(b.dir) * .45) : f, r = b.rise || 0; b.rise = r + clamp((f - r) * Math.min(1, dt * 8), -dt * 5, dt * 4); if (b.rise < .004 && !f) b.rise = 0;
  const want = v > .1 ? clamp(Math.max(a - b.rise, Math.abs(a - f)) * 2.4 + (f > .15 ? .30 : 0), 0, 1) : 0; b.clim = (b.clim || 0) + (want - (b.clim || 0)) * Math.min(1, dt * 7); if (b.clim < .01 && !want) b.clim = 0;
}
export const slow = b => 1 - .55 * (b.clim || 0);
