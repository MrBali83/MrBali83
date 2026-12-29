// How the computer's drivers find their way: the yard as a grid of squares, the shortest way through it, and the furthest point on it that can be seen from here.
import { free, all } from './solid.js';
import { height, HALF } from './land.js';
const C = 2.2, N = 78, O = -N * C / 2, idx = (i, j) => j * N + i, cell = v => Math.min(N - 1, Math.max(0, Math.floor((v - O) / C))), mid = i => O + (i + .5) * C;
const open = new Uint8Array(N * N), cost = new Float32Array(N * N); let made = false;
export const rooms = []; // squares with space all round, for whoever just drives about
const passes = c => !!c.brk || c.door !== undefined;
export function survey() { // once, when everything stands
  if (made) return; made = true; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = mid(i), z = mid(j), k = idx(i, j); if (Math.abs(x) > HALF - 2.5 || Math.abs(z) > HALF - 2.5) continue; open[k] = free(x, z, 1.35, passes) ? 1 : 0; if (!open[k]) continue; const wide = free(x, z, 2.7, passes), steep = Math.abs(height(x + 1, z) - height(x - 1, z)) + Math.abs(height(x, z + 1) - height(x, z - 1)); cost[k] = (wide ? free(x, z, 3.8, passes) ? 1 : 1.35 : 3) + Math.min(3, Math.max(0, steep - .25) * 2.4); if (wide && steep < .3 && free(x, z, 4, passes) && !(Math.abs(Math.abs(x) - 60) < 9 && Math.abs(Math.abs(z) - 60) < 9)) rooms.push([x, z]); }
}
export const passable = (x, z) => !!open[idx(cell(x), cell(z))];
export function clear(ax, az, bx, bz, most = 99) { // may a car drive straight from a to b? most: how narrow it may get on the way
  const dx = bx - ax, dz = bz - az, L = Math.sqrt(dx * dx + dz * dz), n = Math.ceil(L / 1.0); for (let i = 1; i <= n; i++) { const k = idx(cell(ax + dx * i / n), cell(az + dz * i / n)); if (!open[k] || cost[k] > most) return false; } return true;
}
const G = new Float32Array(N * N), F = new Float32Array(N * N), from = new Int32Array(N * N), seen = new Int32Array(N * N), done = new Int32Array(N * N); let run = 0; const heap = [];
const up = i => { const v = heap[i], f = F[v]; while (i > 0) { const p = (i - 1) >> 1; if (F[heap[p]] <= f) break; heap[i] = heap[p]; i = p; } heap[i] = v; }, down = () => { const n = heap.length, v = heap[0], f = F[v]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && F[heap[c + 1]] < F[heap[c]]) c++; if (F[heap[c]] >= f) break; heap[i] = heap[c]; i = c; } heap[i] = v; };
const near = (x, z) => { const i0 = cell(x), j0 = cell(z); if (open[idx(i0, j0)]) return idx(i0, j0); for (let r = 1; r < 7; r++) { let b = -1, w = 1e9; for (let j = Math.max(0, j0 - r); j <= Math.min(N - 1, j0 + r); j++) for (let i = Math.max(0, i0 - r); i <= Math.min(N - 1, i0 + r); i++) if (open[idx(i, j)]) { const d = (mid(i) - x) ** 2 + (mid(j) - z) ** 2; if (d < w) { w = d; b = idx(i, j); } } if (b >= 0) return b; } return -1; };
const C1 = p => cost[idx(cell(p[0]), cell(p[1]))] + .01; // how narrow it is there
const DIR = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
// the way as a list of corners [x, z], the last one is the goal. null when there is none
export function way(ax, az, bx, bz) {
  if (clear(ax, az, bx, bz, 2.2) || (bx - ax) ** 2 + (bz - az) ** 2 < 40 && clear(ax, az, bx, bz)) return [[bx, bz]]; const s = near(ax, az), e = near(bx, bz); if (s < 0 || e < 0) return null; run++; heap.length = 0; const ei = e % N, ej = (e / N) | 0, h = k => { const a = Math.abs(k % N - ei), b = Math.abs(((k / N) | 0) - ej); return Math.max(a, b) + .414 * Math.min(a, b); }; G[s] = 0; F[s] = h(s); from[s] = -1; seen[s] = run; heap.push(s); let ok = false;
  while (heap.length) { const k = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; down(); } if (done[k] === run) continue; done[k] = run; if (k === e) { ok = true; break; } const i = k % N, j = (k / N) | 0; for (const [a, b, d] of DIR) { const x = i + a, z = j + b; if (x < 0 || z < 0 || x >= N || z >= N) continue; const q = idx(x, z); if (!open[q] || done[q] === run || a && b && (!open[idx(x, j)] || !open[idx(i, z)])) continue; const g = G[k] + d * cost[q]; if (seen[q] !== run || g < G[q]) { seen[q] = run; G[q] = g; F[q] = g + h(q); from[q] = k; heap.push(q); up(heap.length - 1); } } }
  if (!ok) return null; const l = []; for (let k = e; k >= 0; k = from[k]) l.push([mid(k % N), mid((k / N) | 0)]); l.reverse(); l[l.length - 1] = [bx, bz]; const out = []; let x = ax, z = az, i = 0; if (!open[idx(cell(x), cell(z))]) { [x, z] = l[0]; out.push(l[0]); } while (i < l.length - 1) { let j = Math.min(l.length - 1, i + 1), t = Math.max(1.6, C1(l[j])); for (let q = j + 1, m = Math.min(l.length - 1, i + 26); q <= m; q++) { t = Math.max(t, C1(l[q])); if (clear(x, z, l[q][0], l[q][1], t)) j = q; } out.push(l[j]); [x, z] = l[j]; i = j; } return out.length ? out : [[bx, bz]];
}
/* one driver on the way somewhere */
export class Path {
  constructor(every = .6) { this.l = null; this.t = Math.random() * every; this.every = every; this.i = 0; this.gx = this.gz = 1e9; this.lost = 0; }
  // where to steer now, relative to the car, and how fast it may be there. o: { x, z, v }
  go(o, x, z, gx, gz, dt) {
    if ((this.t -= dt) < 0 || !this.l || (gx - this.gx) ** 2 + (gz - this.gz) ** 2 > 36) { this.t = this.every * (.8 + Math.random() * .4); this.gx = gx; this.gz = gz; const l = way(x, z, gx, gz); this.lost = l ? 0 : this.lost + 1; if (l) { this.l = l; this.i = 0; } } const l = this.l; if (!l) { o.x = gx - x; o.z = gz - z; o.v = 9; return o; }
    while (this.i < l.length - 1 && (l[this.i][0] - x) ** 2 + (l[this.i][1] - z) ** 2 < 12) this.i++; const p = l[this.i], q = l[this.i + 1], dx = p[0] - x, dz = p[1] - z, d = Math.sqrt(dx * dx + dz * dz); o.v = 99; if (q) { const e = Math.abs(Math.atan2(Math.sin(Math.atan2(q[1] - p[1], q[0] - p[0]) - Math.atan2(dz, dx)), Math.cos(Math.atan2(q[1] - p[1], q[0] - p[0]) - Math.atan2(dz, dx)))), v = 20 - 9.5 * Math.min(1.5, e); o.v = Math.sqrt(v * v + 2 * 7.5 * Math.max(0, d - 2)); } o.last = !q; const k = d < 9 && q ? 1 + (9 - d) / 14 : 1; o.x = dx * k; o.z = dz * k; if (d < 9 && !o.last) { o.x += (q[0] - p[0]) * .12; o.z += (q[1] - p[1]) * .12; } o.d = d; return o;
  }
}
