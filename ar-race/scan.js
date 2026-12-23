// Floor map built while scanning, and the search for a race loop that fits it.
export const UNKNOWN = 0, FLOOR = 1, BLOCKED = 2;

// hw = half track widths to try, reach = how far the loop may extend, spot = radius used when placing by hand.
export const SIZES = {
  small: { hw: [0.11, 0.09, 0.07], reach: 0.5, spot: 0.55 },
  medium: { hw: [0.16, 0.13, 0.1, 0.07], reach: 1, spot: 1 },
  large: { hw: [0.21, 0.17, 0.14, 0.11, 0.08], reach: 2.3, spot: 1.5 },
};

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class FloorGrid {
  constructor(cx = 0, cz = 0) {
    this.n = 140;         // 140 x 140 cells of 5 cm = 7 m square
    this.c = 0.05;
    this.cx = cx; this.cz = cz;
    this.floor = new Uint8Array(this.n * this.n);
    this.raised = new Uint8Array(this.n * this.n);
    this.walls = new Uint8Array(this.n * this.n);
    this.planeBlocked = new Uint8Array(this.n * this.n);
    this.cell = new Uint8Array(this.n * this.n);
    this.dist = new Float32Array(this.n * this.n);
  }
  ix(x) { return Math.floor((x - this.cx) / this.c + this.n / 2); }
  iz(z) { return Math.floor((z - this.cz) / this.c + this.n / 2); }
  x(i) { return (i + 0.5 - this.n / 2) * this.c + this.cx; }
  z(j) { return (j + 0.5 - this.n / 2) * this.c + this.cz; }
  idx(x, z) {
    const i = this.ix(x), j = this.iz(z);
    return i < 0 || j < 0 || i >= this.n || j >= this.n ? -1 : j * this.n + i;
  }

  disc(x, z, r, fn) {
    for (let j = this.iz(z - r); j <= this.iz(z + r); j++)
      for (let i = this.ix(x - r); i <= this.ix(x + r); i++) {
        if (i < 0 || j < 0 || i >= this.n || j >= this.n) continue;
        if (Math.hypot(this.x(i) - x, this.z(j) - z) <= r) fn(j * this.n + i);
      }
  }
  // Cells count how often they were seen as floor, so one bad reading cannot block or open a spot.
  paintFloor(x, z, r = 0.14) { this.disc(x, z, r, k => { if (this.floor[k] < 250) this.floor[k]++; }); }
  paintRaised(x, z, r = 0.08) {
    this.disc(x, z, r, k => { if (this.raised[k] < 250) this.raised[k]++; });
  }
  // poly: [[x, z], ...] in the same space as the grid
  fillPoly(poly, target) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const [x, z] of poly) {
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
    }
    const i1 = Math.min(this.n - 1, this.ix(x1)), j1 = Math.min(this.n - 1, this.iz(z1));
    for (let j = Math.max(0, this.iz(z0)); j <= j1; j++)
      for (let i = Math.max(0, this.ix(x0)); i <= i1; i++) {
        const x = this.x(i), z = this.z(j);
        let inside = false;
        for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) {
          const [ax, az] = poly[a], [bx, bz] = poly[b];
          if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
        }
        if (inside) target[j * this.n + i] ||= 1;
      }
  }
  line(ax, az, bx, bz, target) {
    const s = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (this.c / 2)));
    for (let k = 0; k <= s; k++) {
      const id = this.idx(ax + ((bx - ax) * k) / s, az + ((bz - az) * k) / s);
      if (id >= 0) target[id] = 1;
    }
  }

  // Merge the evidence into cells, then measure each cell's distance to the nearest non-floor cell.
  update() {
    const { n, cell, floor, raised, planeBlocked, walls, dist, c } = this, on = k => (floor[k] ? 1 : 0);
    let area = 0;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const k = j * n + i;
        let v = on(k);
        if (!v && i && j && i < n - 1 && j < n - 1) {
          const near = on(k - 1) + on(k + 1) + on(k - n) + on(k + n) + on(k - n - 1) + on(k - n + 1) + on(k + n - 1) + on(k + n + 1);
          if (near >= 5) v = 1; // close pinholes left by a quick scan
        }
        if (planeBlocked[k] || (walls[k] && floor[k] < 8) || (raised[k] > 6 && raised[k] > floor[k])) v = BLOCKED;
        cell[k] = v;
        if (v === FLOOR) area++;
        dist[k] = v === FLOOR ? 99 : 0;
      }
    const D = Math.SQRT2;
    const at = (i, j) => (i < 0 || j < 0 || i >= n || j >= n ? 0 : dist[j * n + i]);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i;
      if (dist[k]) dist[k] = Math.min(dist[k], at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + D, at(i + 1, j - 1) + D);
    }
    for (let j = n - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) {
      const k = j * n + i;
      if (dist[k]) dist[k] = Math.min(dist[k], at(i + 1, j) + 1, at(i, j + 1) + 1, at(i + 1, j + 1) + D, at(i - 1, j + 1) + D);
    }
    for (let k = 0; k < dist.length; k++) dist[k] = Math.max(0, dist[k] - 0.5) * c;
    this.area = area * c * c;
    return this.area;
  }
  clearance(x, z) { const k = this.idx(x, z); return k < 0 ? 0 : this.dist[k]; }
  isBlocked(x, z) { const k = this.idx(x, z); return k >= 0 && this.cell[k] === BLOCKED; }
}

const ANGLES = 18;

function radii(grid, x, z, need, reach, min) {
  const r = new Float32Array(ANGLES);
  for (let a = 0; a < ANGLES; a++) {
    const t = (a / ANGLES) * Math.PI * 2, s = Math.sin(t), c = Math.cos(t);
    let best = 0;
    for (let d = reach; d >= min; d -= 0.03)
      if (grid.clearance(x + s * d, z + c * d) >= need) { best = d; break; }
    if (!best) return null;
    r[a] = best;
  }
  return relax(r);
}
function relax(r) {
  for (let pass = 0; pass < 6; pass++)
    for (let a = 0; a < ANGLES; a++) {
      const lim = Math.min(r[(a + 1) % ANGLES], r[(a + ANGLES - 1) % ANGLES]) * 1.22;
      if (r[a] > lim) r[a] = lim;
    }
  // Round off corners, only ever inwards so the loop stays on scanned floor.
  for (let pass = 0; pass < 3; pass++) {
    const q = r.slice();
    for (let a = 0; a < ANGLES; a++)
      r[a] = Math.min(q[a], (q[(a + 1) % ANGLES] + 2 * q[a] + q[(a + ANGLES - 1) % ANGLES]) / 4);
  }
  return r;
}
function polyPoints(x, z, r) {
  const p = [];
  for (let a = 0; a < ANGLES; a++) {
    const t = (a / ANGLES) * Math.PI * 2;
    p.push([x + Math.sin(t) * r[a], z + Math.cos(t) * r[a]]);
  }
  return p;
}
function polyClear(grid, p, need) {
  for (let a = 0; a < p.length; a++) {
    const [ax, az] = p[a], [bx, bz] = p[(a + 1) % p.length];
    const s = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.08);
    for (let k = 0; k < s; k++)
      if (grid.clearance(ax + ((bx - ax) * k) / s, az + ((bz - az) * k) / s) < need) return false;
  }
  return true;
}

// Closed Catmull-Rom through p, resampled to even spacing, with tangent and signed curvature.
export function sampleLoop(p, step = 0.03) {
  const dense = [];
  const n = p.length, SUB = 24;
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [p[(i + n - 1) % n], p[i], p[(i + 1) % n], p[(i + 2) % n]];
    for (let k = 0; k < SUB; k++) {
      const t = k / SUB, t2 = t * t, t3 = t2 * t;
      dense.push([0, 1].map(q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t +
        (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3)));
    }
  }
  dense.push(dense[0]);
  const cum = [0];
  for (let i = 1; i < dense.length; i++)
    cum.push(cum[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
  const length = cum[cum.length - 1], m = Math.max(24, Math.round(length / step));
  const x = new Float32Array(m), z = new Float32Array(m), tx = new Float32Array(m), tz = new Float32Array(m), k = new Float32Array(m);
  for (let i = 0, j = 0; i < m; i++) {
    const s = (i / m) * length;
    while (cum[j + 1] < s) j++;
    const f = (s - cum[j]) / (cum[j + 1] - cum[j] || 1);
    x[i] = dense[j][0] + (dense[j + 1][0] - dense[j][0]) * f;
    z[i] = dense[j][1] + (dense[j + 1][1] - dense[j][1]) * f;
  }
  for (let i = 0; i < m; i++) {
    const a = (i + 1) % m, b = (i + m - 1) % m;
    const dx = x[a] - x[b], dz = z[a] - z[b], l = Math.hypot(dx, dz) || 1;
    tx[i] = dx / l; tz[i] = dz / l;
  }
  const ds = length / m, W = 3;
  for (let i = 0; i < m; i++) {
    const a = (i + W) % m, b = (i + m - W) % m;
    k[i] = Math.atan2(tz[b] * tx[a] - tx[b] * tz[a], tx[b] * tx[a] + tz[b] * tz[a]) / (2 * W * ds);
  }
  return { m, ds, length, x, z, tx, tz, k };
}

// Largest loop the scanned floor can hold, before any extra bends. Null when there is no room yet.
export function findRoom(grid, size = SIZES.large) {
  for (const hw of size.hw) {
    const need = hw + 0.015;
    let best = null;
    for (let j = 1; j < grid.n; j += 3) for (let i = 1; i < grid.n; i += 3) {
      const x = grid.x(i), z = grid.z(j), r = radii(grid, x, z, need, size.reach, hw * 1.45);
      if (!r) continue;
      let area = 0;
      for (let a = 0; a < ANGLES; a++) area += r[a] * r[(a + 1) % ANGLES];
      if (best && area <= best.area) continue;
      if (polyClear(grid, polyPoints(x, z, r), need)) best = { area, x, z, r, hw, need };
    }
    if (best) {
      const loop = sampleLoop(polyPoints(best.x, best.z, best.r), hw * 0.15);
      if (loop.length > hw * 11) return { ...best, loop };
    }
  }
  return null;
}

// Turn the available room into a circuit with bends. The same seed gives the same circuit.
export function makeCircuit(grid, room, seed) {
  const rand = rng(seed);
  let best = null, bestScore = -1;
  for (let tries = 0; tries < 60; tries++) {
    const depth = 0.55 * (1 - tries / 59);
    const bumps = 2 + Math.floor(rand() * 3), phase = rand() * 6.28, phase2 = rand() * 6.28;
    const r = room.r.map((v, a) => {
      const t = (a / ANGLES) * Math.PI * 2;
      const w = 0.5 + 0.5 * (0.7 * Math.sin(bumps * t + phase) + 0.3 * Math.sin((bumps + 1) * t + phase2));
      return Math.max(room.hw * 1.5, v * (1 - depth * w));
    });
    const loop = sampleLoop(polyPoints(room.x, room.z, r), room.hw * 0.15);
    let ok = true, bend = 0;
    for (let i = 0; i < loop.m && ok; i += 2) {
      if (Math.abs(loop.k[i]) * room.hw > 0.95) ok = false;
      if (grid.clearance(loop.x[i], loop.z[i]) < room.hw) ok = false;
      bend += Math.abs(loop.k[i]) * loop.ds * 2;
    }
    if (!ok) continue;
    const score = loop.length * (0.6 + 0.4 * rand()) + bend * 0.45;
    if (score > bestScore) { bestScore = score; best = loop; }
  }
  let loop = best || room.loop;
  if (rand() < 0.5) loop = reverseLoop(loop);
  return { loop: startOnStraight(loop, room.hw), hw: room.hw, seed };
}
function reverseLoop(l) {
  const flip = (a, s = 1) => Float32Array.from(a, (_, i) => s * a[l.m - 1 - i]);
  return { ...l, x: flip(l.x), z: flip(l.z), tx: flip(l.tx, -1), tz: flip(l.tz, -1), k: flip(l.k, -1) };
}
function startOnStraight(l, hw) {
  const span = Math.round((hw * 5) / l.ds);
  let at = 0, low = 1e9;
  for (let i = 0; i < l.m; i++) {
    let s = 0;
    for (let q = -span; q <= span / 3; q++) s += Math.abs(l.k[(i + q + l.m * 2) % l.m]);
    if (s < low) { low = s; at = i; }
  }
  const rot = a => Float32Array.from(a, (_, i) => a[(i + at) % l.m]);
  return { ...l, x: rot(l.x), z: rot(l.z), tx: rot(l.tx), tz: rot(l.tz), k: rot(l.k) };
}

// The room used when there is no AR: an odd-shaped floor with a table in it.
export function practiceGrid() {
  const g = new FloorGrid();
  g.fillPoly([[-1.9, -1.5], [1.5, -1.5], [1.9, -0.9], [1.9, 1.5], [-1.3, 1.5], [-1.9, 1.0]], g.floor);
  g.fillPoly([[-0.35, -0.2], [0.35, -0.2], [0.35, 0.2], [-0.35, 0.2]], g.planeBlocked);
  g.update();
  return g;
}
