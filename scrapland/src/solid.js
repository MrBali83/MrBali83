// What stands in the way: for wheels and bodies, for bullets and rockets, and for the computer's drivers.
// A round one: { x, z, r, h, kind }. A box: { x, z, hx, hz, ca, sa, r, h, kind }, turned by the angle of ca and sa. `y` is its foot, `pr` how round its corners are.
// brk, J: it gives way to a hit of J. A deck is something to drive on: ramps and the tops of containers.
import { height } from './land.js';
const CELL = 8, N = 28, O = -112, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), cell = v => clamp(Math.floor((v - O) / CELL), 0, N - 1);
const grid = Array.from({ length: N * N }, () => []), floors = Array.from({ length: N * N }, () => []); export const all = new Set(), decks = []; let stamp = 0;
const reach = c => { if (!c.hx) return [c.r, c.r]; const a = Math.abs(c.ca), b = Math.abs(c.sa); return [c.hx * a + c.hz * b, c.hx * b + c.hz * a]; };
const each = (c, f, more = 0) => { const [p, q] = reach(c); for (let j = cell(c.z - q - more), J = cell(c.z + q + more); j <= J; j++) for (let i = cell(c.x - p - more), I = cell(c.x + p + more); i <= I; i++) f(j * N + i); };
export const round = (x, z, r, h, kind = 'rock', more) => ({ x, z, r, h, kind, y: height(x, z), ...more });
export const block = (x, z, hx, hz, a, h, kind = 'rock', more) => ({ x, z, hx, hz, ca: Math.cos(a), sa: Math.sin(a), pr: .12, r: Math.sqrt(hx * hx + hz * hz), h, kind, y: height(x, z), ...more });
export function add(c) { if (all.has(c)) return c; all.add(c); each(c, k => grid[k].push(c)); return c; }
export function remove(c) { if (!all.delete(c)) return; each(c, k => { const l = grid[k], i = l.indexOf(c); if (i >= 0) l.splice(i, 1); }); }
export function near(x, z, R, out = []) { // everything whose cells reach into this square
  out.length = 0; const s = ++stamp; for (let j = cell(z - R), J = cell(z + R); j <= J; j++) for (let i = cell(x - R), I = cell(x + R); i <= I; i++) for (const c of grid[j * N + i]) if (c.stamp !== s) { c.stamp = s; if (c.r > 12 || Math.abs(c.x - x) < R + c.r && Math.abs(c.z - z) < R + c.r) out.push(c); } return out;
}
/* ---------- decks ---------- */
export function deck(x, z, hx, hz, a, y0, y1 = y0) { const d = { x, z, hx, hz, ca: Math.cos(a), sa: Math.sin(a), y0, y1, k: (y1 - y0) / (2 * hx) }; decks.push(d); each(d, k => floors[k].push(d), .5); return d; }
const top = (d, x, z) => { const u = (x - d.x) * d.ca + (z - d.z) * d.sa, v = (z - d.z) * d.ca - (x - d.x) * d.sa; return Math.abs(u) > d.hx || Math.abs(v) > d.hz ? -99 : d.y0 + d.k * (u + d.hx); };
export function deckAt(x, z, y) { let best = null, h = -98; for (const d of floors[cell(z) * N + cell(x)]) { const t = top(d, x, z); if (t > h && t <= y + .55) { h = t; best = d; } } deckAt.y = h; return best; } // the highest deck that is not above y
export const over = (x, z) => { let h = height(x, z); for (const d of floors[cell(z) * N + cell(x)]) h = Math.max(h, top(d, x, z)); return h; }; // ground or deck, whatever is higher
/* ---------- a straight line through the yard ---------- */
// t from 0 to 1 where the line from a to b first meets something, or 1. skip(c): what does not count. ray.hit: what it was
const seen = [];
export function ray(ax, ay, az, bx, by, bz, skip) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.sqrt(dx * dx + dz * dz); let best = 1, got = null; near((ax + bx) / 2, (az + bz) / 2, L / 2 + .5, seen);
  for (const c of seen) { if (c.pr < 0 || skip && skip(c)) continue; const t = cut(c, ax, az, dx, dz); if (t < 0 || t >= best) continue; const y = ay + dy * t; if (y > c.y + c.h || y < c.y - 1) { if (dy < 0 && y > c.y + c.h) { const q = (c.y + c.h - ay) / dy; if (q > t && q < best && within(c, ax + dx * q, az + dz * q)) { best = q; got = c; } } continue; } best = t; got = c; }
  for (let i = 1, n = Math.max(1, Math.ceil(L / 3)); i <= n; i++) { const t = i / n; if (t > best) break; const x = ax + dx * t, z = az + dz * t, y = ay + dy * t, h = height(x, z); if (y < h) { const p = (i - 1) / n, y0 = ay + dy * p - height(ax + dx * p, az + dz * p); best = Math.min(best, p + (t - p) * clamp(y0 / Math.max(.001, y0 - (y - h)), 0, 1)); got = null; break; } }
  ray.hit = got; return best;
}
const within = (c, x, z) => { const u = x - c.x, v = z - c.z; return c.hx ? Math.abs(u * c.ca + v * c.sa) < c.hx && Math.abs(v * c.ca - u * c.sa) < c.hz : u * u + v * v < c.r * c.r; };
export function cut(c, ax, az, dx, dz) { // where a line enters this thing seen from above: 0..1, or -1
  const px = ax - c.x, pz = az - c.z; if (!c.hx) { const a = dx * dx + dz * dz, b = px * dx + pz * dz, q = px * px + pz * pz - c.r * c.r; if (q < 0) return 0; const D = b * b - a * q; if (D < 0 || a < 1e-9) return -1; const t = (-b - Math.sqrt(D)) / a; return t >= 0 && t <= 1 ? t : -1; }
  const u = px * c.ca + pz * c.sa, v = pz * c.ca - px * c.sa, du = dx * c.ca + dz * c.sa, dv = dz * c.ca - dx * c.sa; let t0 = 0, t1 = 1;
  for (const [p, d, h] of [[u, du, c.hx], [v, dv, c.hz]]) { if (Math.abs(d) < 1e-9) { if (Math.abs(p) > h) return -1; continue; } let a = (-h - p) / d, b = (h - p) / d; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) return -1; } return t0;
}
/* ---------- free ground ---------- */
const list = [];
export function free(x, z, r, skip) { for (const c of near(x, z, r + 1, list)) { if (c.pr < 0 || skip && skip(c)) continue; const u = x - c.x, v = z - c.z; if (!c.hx) { if (u * u + v * v < (r + c.r) ** 2) return false; continue; } const p = Math.max(0, Math.abs(u * c.ca + v * c.sa) - c.hx), q = Math.max(0, Math.abs(v * c.ca - u * c.sa) - c.hz); if (p * p + q * q < r * r) return false; } return true; } // nothing within r of this place
