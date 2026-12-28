// Walking around things: pushing round bodies out of walls, seeing past them, and the way to the survivor for a whole crowd at once.
import { DEEP, inland, map } from './land.js';
import { cols, flow } from './town.js';
import { canClimb } from './climb.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const CELL = 8, HALF = 144, W = HALF * 2 / CELL, bins = Array.from({ length: W * W }, () => []); // what stands near a place
export function index() { for (const b of bins) b.length = 0; walls.length = 0; for (const c of cols) { const r = c.r + 1.5, x0 = clamp((c.x - r + HALF) / CELL | 0, 0, W - 1), x1 = clamp((c.x + r + HALF) / CELL | 0, 0, W - 1), z0 = clamp((c.z - r + HALF) / CELL | 0, 0, W - 1), z1 = clamp((c.z + r + HALF) / CELL | 0, 0, W - 1); for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) bins[z * W + x].push(c); } }
const near = (x, z) => bins[clamp((z + HALF) / CELL | 0, 0, W - 1) * W + clamp((x + HALF) / CELL | 0, 0, W - 1)];
export const around = (x, z) => { const s = new Set(); for (const a of [-3, 0, 3]) for (const b of [-3, 0, 3]) for (const c of near(x + a, z + b)) s.add(c); return [...s]; }; // everything within a car's length
export const gap = (c, x, z) => { const dx = x - c.x, dz = z - c.z; if (!c.hx) return Math.hypot(dx, dz) - c.r; return Math.hypot(Math.max(0, Math.abs(dx * c.ca + dz * c.sa) - c.hx), Math.max(0, Math.abs(-dx * c.sa + dz * c.ca) - c.hz)); };
export const free = (x, z, r, dry = 3, feet = false) => inland(x, z) > dry && !(map === 2 && flow(x, z) < r + .5) && near(x, z).every(c => feet && canClimb(c) || gap(c, x, z) > r); // feet: somebody who climbs over low things
export function face(c, x, z) { // where on a wall somebody at (x, z) stands, and which way that wall looks
  const X = x - c.x, Z = z - c.z; if (!c.hx) { const d = Math.hypot(X, Z) || 1; return [c.x + X / d * c.r, c.z + Z / d * c.r, X / d, Z / d]; } const u = X * c.ca + Z * c.sa, v = -X * c.sa + Z * c.ca, side = Math.abs(u) - c.hx > Math.abs(v) - c.hz, a = side ? Math.sign(u) * c.hx : clamp(u, -c.hx, c.hx), b = side ? clamp(v, -c.hz, c.hz) : Math.sign(v) * c.hz, n = side ? Math.sign(u) : 0, m = side ? 0 : Math.sign(v); return [c.x + a * c.ca - b * c.sa, c.z + a * c.sa + b * c.ca, n * c.ca - m * c.sa, n * c.sa + m * c.ca];
}
export function firstWall(x, z, dx, dz, far) { // what a big body walking straight on runs into first: [wall, metres]
  for (let s = 0; s < far; s += .5) for (const c of near(x + dx * s, z + dz * s)) if (!canClimb(c) && gap(c, x + dx * s, z + dz * s) < .6) return [c, s]; return null;
}
export const apart = (c, x, z) => gap(c, x, z);
export function pushOut(p, r, list = near(p.x, p.z), dry = 2, feet = false) { // moves p, true when something was in the way
  let hit = false; for (const c of list) { if (feet && canClimb(c)) continue;
    const dx = p.x - c.x, dz = p.z - c.z; if (!c.hx) { const d = Math.hypot(dx, dz) || .01, o = c.r + r - d; if (o > 0) { p.x += dx / d * o; p.z += dz / d * o; hit = true; } continue; }
    const u = dx * c.ca + dz * c.sa, v = -dx * c.sa + dz * c.ca, qu = clamp(u, -c.hx, c.hx), qv = clamp(v, -c.hz, c.hz); let eu = u - qu, ev = v - qv, d = Math.hypot(eu, ev), o; if (d >= r) continue;
    if (d < 1e-4) { if (c.hx - Math.abs(u) < c.hz - Math.abs(v)) { eu = Math.sign(u) || 1; ev = 0; o = c.hx - Math.abs(u) + r; } else { eu = 0; ev = Math.sign(v) || 1; o = c.hz - Math.abs(v) + r; } } else { eu /= d; ev /= d; o = r - d; } p.x += (eu * c.ca - ev * c.sa) * o; p.z += (eu * c.sa + ev * c.ca) * o; hit = true; }
  const d = inland(p.x, p.z); if (d < dry) { let gx = inland(p.x + .5, p.z) - inland(p.x - .5, p.z), gz = inland(p.x, p.z + .5) - inland(p.x, p.z - .5), g = Math.hypot(gx, gz); if (g < .2) { gx = -p.x; gz = -p.z; g = Math.hypot(gx, gz) || 1; } p.x += gx / g * (dry - d); p.z += gz / g * (dry - d); } return hit;
}
const walls = []; export function sight(ax, az, bx, bz, low = false) { // a straight line without a wall in it. low: things you can shoot over count too
  if (!walls.length) for (const c of cols) if (!c.thin) walls.push(c); const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1;
  for (let k = 0; k < walls.length; k++) { const c = walls[k];
    if (c.low && !low) continue; const fx = c.x - ax, fz = c.z - az; let t = (fx * dx + fz * dz) / L; t = t < 0 ? 0 : t > L ? L : t; const ex = fx - dx / L * t, ez = fz - dz / L * t; if (ex * ex + ez * ez > c.r * c.r) continue; if (!c.hx) return false;
    let t0 = 0, t1 = 1; for (let i = 0; i < 2; i++) { const p = i ? fx * c.sa - fz * c.ca : -(fx * c.ca + fz * c.sa), d = i ? -dx * c.sa + dz * c.ca : dx * c.ca + dz * c.sa, h = i ? c.hz : c.hx; if (Math.abs(d) < 1e-6) { if (Math.abs(p) > h) t0 = 2; continue; } const a = (-h - p) / d, b = (h - p) / d; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); } if (t0 < t1) return false; }
  return true;
}
/* ---------- one map of steps towards the survivor, shared by all the dead ---------- */
const S = 1.5, N = 188, O = -N * S / 2, STEPS = [-1, 1, -N, N], shut = new Uint8Array(N * N), toBase = new Uint16Array(N * N).fill(65535), queue = new Int32Array(N * N), FAR = 65535; let toCar = new Uint16Array(N * N);
const cell = (x, z) => clamp((z - O) / S | 0, 0, N - 1) * N + clamp((x - O) / S | 0, 0, N - 1);
const open_ = (x, z) => inland(x, z) > DEEP && !(map === 2 && flow(x, z) < .5) && near(x, z).every(c => canClimb(c) || gap(c, x, z) > (c.hx && Math.min(c.hx, c.hz) < .3 && Math.max(c.hx, c.hz) > 1 ? .70 : .42)); // a thin wall can lie just between two places, so it needs more room, or the way leads straight through it
export function mapWays() { stale = true; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) shut[j * N + i] = i && j && i < N - 1 && j < N - 1 && open_(O + (i + .5) * S, O + (j + .5) * S) ? 0 : 1; }
export function opened(c) { index(); const q = Math.ceil((c.r + 2) / S), i0 = (c.x - O) / S | 0, j0 = (c.z - O) / S | 0; for (let j = Math.max(1, j0 - q); j <= Math.min(N - 2, j0 + q); j++) for (let i = Math.max(1, i0 - q); i <= Math.min(N - 2, i0 + q); i++) shut[j * N + i] = open_(O + (i + .5) * S, O + (j + .5) * S) ? 0 : 1; } // something was knocked down: there is a way through now
let siege = null; export const besiege = o => { siege = o; }; // a shut house: { inside(x, z), l: places in front of it }. Every way to somebody inside ends there
export const leadHome = (x, z) => leadTo(x, z, toBase); // the second map: to the gas station
let spare = new Uint16Array(N * N), a0 = 0, b0 = 0, busy = false, fromX = 1e9, fromZ = 1e9, stale = true; const line = new Int32Array(N * N); // the next map is worked out a piece at a time beside the one in use: all at once it took several pictures' time on an old phone
export function follow(x, z) { // called for every picture. A fresh map or a jump is done at once, everything else in small steps
  if (stale || Math.hypot(x - fromX, z - fromZ) > 9) { stale = busy = false; fromX = x; fromZ = z; leadTo(x, z); return; }
  if (!busy) { fromX = x; fromZ = z; busy = true; spare.fill(FAR); a0 = b0 = 0; const s = cell(x, z); spare[s] = 0; line[b0++] = s; if (siege && siege.inside(x, z)) for (const [u, v] of siege.l) { const n = cell(u, v); if (!shut[n] && spare[n] === FAR) { spare[n] = 0; line[b0++] = n; } } return; }
  const D = spare, end = Math.min(N * N, a0 + 2200); let a = a0, b = b0; while (a < b && a < end) { const c = line[a++], d = D[c] + 1; let n = c - 1; if (n >= 0 && !shut[n] && D[n] === FAR) { D[n] = d; line[b++] = n; } n = c + 1; if (n < N * N && !shut[n] && D[n] === FAR) { D[n] = d; line[b++] = n; } n = c - N; if (n >= 0 && !shut[n] && D[n] === FAR) { D[n] = d; line[b++] = n; } n = c + N; if (n < N * N && !shut[n] && D[n] === FAR) { D[n] = d; line[b++] = n; } }
  a0 = a; b0 = b; if (a >= b) { spare = toCar; toCar = D; busy = false; }
}
export function leadTo(x, z, dist = toCar) { dist.fill(FAR); let a = 0, b = 0; const s = cell(x, z); dist[s] = 0; queue[b++] = s; if (siege && siege.inside(x, z)) for (const [u, v] of siege.l) { const n = cell(u, v); if (!shut[n] && dist[n] === FAR) { dist[n] = 0; queue[b++] = n; } } while (a < b) { const c = queue[a++], d = dist[c] + 1; for (let q = 0; q < 4; q++) { const n = c + STEPS[q]; if (n >= 0 && n < N * N && !shut[n] && dist[n] === FAR) { dist[n] = d; queue[b++] = n; } } } }
export const steps = (x, z) => toCar[cell(x, z)];
export function wayFrom(x, z, o, home = false) { const dist = home ? toBase : toCar; // the direction downhill, looking two cells far so that paths come out round
  const c = cell(x, z), i = c % N, j = c / N | 0; let best = dist[c], bx = 0, bz = 0; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { if (!u && !v || i + u < 0 || i + u >= N || j + v < 0 || j + v >= N) continue; const n = c + v * N + u; if (dist[n] === FAR) continue; if ((Math.abs(u) > 1 || Math.abs(v) > 1) && shut[c + Math.sign(v) * N + Math.sign(u)]) continue; if (u && v && (shut[c + Math.sign(u)] || shut[c + Math.sign(v) * N])) continue; const d = dist[n] + Math.hypot(u, v) * .3; if (d < best) { best = d; bx = O + (i + u + .5) * S - x; bz = O + (j + v + .5) * S - z; } }
  const l = Math.hypot(bx, bz) || 1; o.x = bx / l; o.z = bz / l; return best < FAR;
}
