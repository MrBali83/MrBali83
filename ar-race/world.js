// The desert laid over the scanned floor: sand, ramps, crates and scenery, plus its height map.
import * as THREE from 'three';
import { rng } from './scan.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const propMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });

// Give a geometry one colour and strip it down so parts can be merged into a single mesh.
export function part(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
export function build(parts, mat = propMat) {
  const m = new THREE.Mesh(THREE.mergeGeometries(parts), mat);
  m.castShadow = m.receiveShadow = true;
  return m;
}
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n);

function noise2(seed) {
  const r = rng(seed), p = Array.from({ length: 256 }, () => r());
  const v = (i, j) => p[(((i * 73) ^ (j * 151)) & 255)];
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), w = smooth(0, 1, y - j);
    return (v(i, j) * (1 - u) + v(i + 1, j) * u) * (1 - w) + (v(i, j + 1) * (1 - u) + v(i + 1, j + 1) * u) * w;
  };
}

function sandTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), im = g.createImageData(256, 256), n = noise2(5);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const ripple = Math.sin((y + 5 * Math.sin((x / 256) * Math.PI * 4)) * (Math.PI * 2 / 16)) * 6;
    const v = 238 + ripple + (Math.random() - 0.5) * 22 + (n(x / 9, y / 9) - 0.5) * 8;
    im.data.set([v, v, v, 255], (y * 256 + x) * 4);
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
let sandTex;

export class World {
  constructor(grid, circuit) {
    this.grid = grid; this.loop = circuit.loop; this.hw = circuit.hw;
    this.k = circuit.hw / 0.21;           // everything scales with the track
    this.rand = rng(circuit.seed * 7 + 3);
    this.group = new THREE.Group();
    this.bumps = []; this.pads = []; this.solids = []; this.crates = [];
    this.makeTerrain(circuit.seed);
    this.makeObstacles();
    this.makeFlags();
    this.makeScenery();
    this.makeStart();
  }

  // ---- sand -------------------------------------------------------------
  makeTerrain(seed) {
    const { loop, grid, hw, k } = this, R = Math.max(0.02, 0.05 * k), pad = hw + 0.75 * k;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < loop.m; i++) {
      x0 = Math.min(x0, loop.x[i]); x1 = Math.max(x1, loop.x[i]);
      z0 = Math.min(z0, loop.z[i]); z1 = Math.max(z1, loop.z[i]);
    }
    x0 -= pad; z0 -= pad;
    const nx = Math.ceil((x1 + pad - x0) / R) + 1, nz = Math.ceil((z1 + pad - z0) / R) + 1;
    Object.assign(this, { R, x0, z0, nx, nz, cx: x0 + nx * R / 2, cz: z0 + nz * R / 2, size: Math.max(nx, nz) * R });
    this.h = new Float32Array(nx * nz); this.td = new Float32Array(nx * nz);
    const n = noise2(seed), pos = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 4), uv = new Float32Array(nx * nz * 2);
    const track = new THREE.Color('#f3d6a0'), dune = new THREE.Color('#d99a55'), low = new THREE.Color('#b9783f'), c = new THREE.Color();
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = x0 + i * R, z = z0 + j * R, q = j * nx + i;
      let d = 1e9;
      for (let a = 0; a < loop.m; a += 2) d = Math.min(d, (loop.x[a] - x) ** 2 + (loop.z[a] - z) ** 2);
      d = Math.sqrt(d); this.td[q] = d;
      const room = grid.clearance(x, z);
      const off = smooth(hw * 0.85, hw + 0.25 * k, d);
      const big = n(x * 2.6 / k + 40, z * 2.6 / k + 40), small = n(x * 9 / k + 90, z * 9 / k + 10);
      const edge = smooth(0, 0.22 * k, room);
      this.h[q] = (0.004 * small + off * (0.012 + 0.075 * big * big) * edge) * this.k;
      // Ragged outer edge, so the sand looks spilled on the floor. Always solid under the track.
      const spill = Math.min(smooth(0, 0.09 * k, room + (small - 0.5) * 0.05 * k), 1 - smooth(hw + 0.42 * k, hw + 0.7 * k, d + (small - 0.5) * 0.25 * k));
      const alpha = d < hw ? 1 : spill;
      pos.set([x, this.h[q] + 0.002, z], q * 3);
      uv.set([x * 1.6 / k, z * 1.6 / k], q * 2);
      c.copy(dune).lerp(low, smooth(0.35, 0.9, small) * 0.45).lerp(track, 1 - smooth(hw * 0.75, hw * 1.1, d + (small - 0.5) * 0.06 * k));
      col.set([c.r, c.g, c.b, alpha], q * 4);
    }
    const idx = [];
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i;
      if (Math.max(col[a * 4 + 3], col[a * 4 + 7], col[(a + nx) * 4 + 3], col[(a + nx) * 4 + 7]) < 0.02) continue;
      idx.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 4));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    sandTex ||= sandTexture();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: sandTex, vertexColors: true, transparent: true }));
    m.receiveShadow = true; m.renderOrder = 1;
    this.group.add(m);
    // Shadows that fall past the sand land on the real floor.
    const s = new THREE.Mesh(new THREE.PlaneGeometry(this.size + 1, this.size + 1).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.35 }));
    s.position.set(this.cx, 0.0005, this.cz); s.receiveShadow = true;
    this.group.add(s);
  }
  sandHeight(x, z) {
    const u = (x - this.x0) / this.R, v = (z - this.z0) / this.R, i = Math.floor(u), j = Math.floor(v);
    if (i < 0 || j < 0 || i >= this.nx - 1 || j >= this.nz - 1) return 0;
    const a = u - i, b = v - j, q = j * this.nx + i, h = this.h;
    return (h[q] * (1 - a) + h[q + 1] * a) * (1 - b) + (h[q + this.nx] * (1 - a) + h[q + this.nx + 1] * a) * b;
  }
  trackDist(x, z) {
    const i = Math.round((x - this.x0) / this.R), j = Math.round((z - this.z0) / this.R);
    return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? 9 : this.td[j * this.nx + i];
  }
  height(x, z) {
    let h = this.sandHeight(x, z);
    for (const b of this.bumps) {
      const dx = x - b.x, dz = z - b.z, u = dx * b.s + dz * b.c, v = dx * b.c - dz * b.s;
      if (Math.abs(u) > b.l / 2 || Math.abs(v) > b.w / 2) continue;
      h = Math.max(h, b.base + b.shape(u / b.l + 0.5, v / b.w + 0.5) * b.h * b.squash);
    }
    return h;
  }
  // Point on the loop: i = sample index, lane = metres to the left of the direction of travel.
  at(i, lane = 0) {
    const l = this.loop; i = ((Math.round(i) % l.m) + l.m) % l.m;
    return { x: l.x[i] + l.tz[i] * lane, z: l.z[i] - l.tx[i] * lane, yaw: Math.atan2(l.tx[i], l.tz[i]) };
  }

  // ---- things on the track ----------------------------------------------
  bump(p, l, w, h, shape, mesh) {
    const b = { x: p.x, z: p.z, s: Math.sin(p.yaw), c: Math.cos(p.yaw), l, w, h, shape, squash: 1, mesh, base: this.sandHeight(p.x, p.z) };
    mesh.position.set(p.x, b.base, p.z); mesh.rotation.y = p.yaw;
    this.group.add(mesh); this.bumps.push(b);
    return b;
  }
  makeObstacles() {
    const { loop, hw, k, rand } = this, gap = 0.62 * k;
    const bend = i => { let s = 0; const w = Math.round(0.22 * k / loop.ds); for (let q = -w; q <= w; q++) s = Math.max(s, Math.abs(loop.k[(i + q + loop.m) % loop.m])); return s * hw; };
    const order = ['ramp', 'crateStack', 'cars', 'boost'];
    let n = Math.floor(rand() * 2), last = '';
    for (let s = 0.6 * k; s < loop.length - 0.95 * k; ) {
      const i = Math.round(s / loop.ds), b = bend(i);
      let type = order[n % order.length];
      if (b > 0.42 && type !== 'crateStack') type = 'crateStack';
      if (type === 'crateStack' && last === 'crateStack') { s += 0.1 * k; if (b <= 0.42) n++; continue; }
      this[type](i); last = type; n++;
      s += gap * (0.9 + rand() * 0.4);
    }
  }
  ramp(i) {
    const { k, hw } = this, l = 0.32 * k, w = hw * 1.25, h = 0.058 * k, lip = 0.86;
    const g = new THREE.BufferGeometry(), a = -l / 2, b = l / 2, m = a + l * lip, x = w / 2;
    // Wedge: long slope, short flat top, then a drop.
    const P = [[-x, 0, a], [x, 0, a], [-x, h, m], [x, h, m], [-x, h, b], [x, h, b], [-x, 0, b], [x, 0, b]];
    const T = [0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5, 4, 6, 5, 5, 6, 7, 0, 6, 2, 2, 6, 4, 1, 3, 7, 3, 5, 7];
    g.setAttribute('position', new THREE.Float32BufferAttribute(T.flatMap(t => P[t]), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(T.length * 2), 2));
    g.computeVertexNormals();
    const stripe = z => part(box(w * 0.98, 0.002 * k, 0.012 * k), '#d8432b', 0, h * (z - a) / (m - a) + 0.001, z, -Math.atan2(h, m - a));
    const mesh = build([part(g, '#efe6da'), stripe(a + l * 0.25), stripe(a + l * 0.5), stripe(a + l * 0.74)]);
    this.bump(this.at(i), l, w, h, u => Math.min(1, u / lip), mesh);
  }
  cars(i) {
    const { k, hw } = this, w = 0.085 * k, l = 0.15 * k;
    [-1, 1].forEach((side, q) => {
      const p = this.at(i, side * hw * 0.42), c = ['#7f9aa6', '#b5563c', '#c9b458'][(i + q) % 3];
      p.yaw += Math.PI / 2; // parked across the track, ready to be crushed
      const m = build([
        part(box(w, 0.026 * k, l), c, 0, 0.022 * k, 0), part(box(w * 0.86, 0.022 * k, l * 0.46), c, 0, 0.045 * k, -0.004 * k),
        part(box(w * 0.88, 0.014 * k, l * 0.42), '#26323a', 0, 0.045 * k, -0.004 * k),
        ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => part(cyl(0.013 * k, 0.013 * k, 0.012 * k, 8), '#2a2522', a * w * 0.46, 0.012 * k, b * l * 0.3, 0, 0, Math.PI / 2)),
      ]);
      const dome = t => smooth(0, 0.3, Math.min(t, 1 - t));
      this.bump(p, l * 1.1, w * 1.25, 0.05 * k, (u, v) => dome(u) * dome(v), m).car = true;
    });
  }
  boost(i) {
    const { k } = this, p = this.at(i), arrow = [];
    for (let q = 0; q < 3; q++) for (const s of [-1, 1])
      arrow.push(part(box(0.075 * k, 0.003, 0.018 * k), '#39d4ff', s * 0.025 * k, 0, (q - 1) * 0.05 * k, 0, s * 0.7, 0));
    const m = new THREE.Mesh(THREE.mergeGeometries(arrow), new THREE.MeshBasicMaterial({ vertexColors: true }));
    m.position.set(p.x, this.sandHeight(p.x, p.z) + 0.007, p.z); m.rotation.y = p.yaw;
    this.group.add(m); this.pads.push({ x: p.x, z: p.z, r: 0.1 * k });
  }
  crateStack(i) {
    const { k, hw, rand } = this, side = rand() < 0.5 ? -1 : 1, s = 0.036 * k;
    for (let q = 0; q < 3; q++) {
      const p = this.at(i + (q * s * 1.25) / this.loop.ds, side * hw * (0.5 + 0.12 * (q % 2)));
      this.addCrate(p.x, p.z, s);
      if (q === 1) this.addCrate(p.x, p.z, s, s * 1.02);
    }
  }
  addCrate(x, z, size, y = 0) {
    const s = size, m = build([
      part(box(s, s, s), '#b98a58'),
      ...[-1, 1].flatMap(a => [part(box(s * 1.05, s * 0.16, s * 1.05), '#8a5f38', 0, a * s * 0.45, 0)]),
      part(box(s * 0.16, s, s * 1.05), '#8a5f38'),
    ]);
    m.position.set(x, this.sandHeight(x, z) + s / 2 + y, z); m.rotation.y = this.rand() * 0.8;
    this.group.add(m);
    this.crates.push({ m, s, vx: 0, vy: 0, vz: 0, wx: 0, wz: 0, awake: false });
  }

  // ---- things beside the track ------------------------------------------
  instanced(geo, list, mat = propMat) {
    const im = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
    list.forEach((p, i) => {
      o.position.set(p.x, p.y ?? this.sandHeight(p.x, p.z), p.z); o.rotation.set(0, p.yaw || 0, p.tilt || 0);
      o.scale.setScalar(p.s || 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    });
    im.castShadow = true; im.receiveShadow = true;
    this.group.add(im);
    return im;
  }
  makeFlags() {
    const { k, loop, hw, rand } = this, list = [], n = Math.round(loop.length / (0.2 * k));
    for (let q = 0; q < n; q++) for (const s of [-1, 1]) {
      const p = this.at((q / n) * loop.m, s * hw * 1.02);
      if (this.trackDist(p.x, p.z) < hw * 0.88) continue; // inside of a tight bend
      list.push({ ...p, yaw: p.yaw + (rand() - 0.5), tilt: (rand() - 0.5) * 0.3 });
    }
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.05, 0, 0, 0.03, 0, 0, 0.04, 0.026].map(v => v * k), 3));
    tri.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(6), 2)); tri.computeVertexNormals();
    this.instanced(THREE.mergeGeometries([part(cyl(0.0012 * k, 0.0012 * k, 0.05 * k, 4), '#5b4632', 0, 0.025 * k, 0), part(tri, '#e2402a')]), list);
  }
  makeScenery() {
    const { k, rand, hw } = this, bush = [], rocks = [], spots = [];
    for (let t = 0; t < 1400; t++) {
      const x = this.x0 + rand() * this.nx * this.R, z = this.z0 + rand() * this.nz * this.R;
      const d = this.trackDist(x, z), room = this.grid.clearance(x, z);
      if (d < hw + 0.035 * k || d > hw + 0.5 * k || room < 0.04 * k) continue;
      if (spots.length < 40) spots.push({ x, z, d, room });
      if (bush.length < 90 && rand() < 0.6) bush.push({ x, z, yaw: rand() * 6, s: (0.5 + rand() * 0.8) * k });
      else if (rocks.length < 14 && d > hw + 0.07 * k && room > 0.08 * k) {
        const s = (0.02 + rand() * 0.035) * k;
        if (rocks.some(r => Math.hypot(r.x - x, r.z - z) < 0.16 * k)) continue;
        rocks.push({ x, z, yaw: rand() * 6, s, y: this.sandHeight(x, z) + s * 0.25 });
        this.solids.push({ x, z, r: s * 0.95 });
      }
    }
    const blades = [];
    for (let q = 0; q < 9; q++) {
      const a = q * 2.4, lean = 0.25 + (q % 3) * 0.28, g = new THREE.ConeGeometry(0.0022, 0.05, 3).translate(0, 0.025, 0);
      blades.push(part(g, ['#7a5a33', '#94713f', '#5f4629'][q % 3], 0, 0, 0, Math.cos(a) * lean, 0, Math.sin(a) * lean));
    }
    this.instanced(THREE.mergeGeometries(blades), bush);
    const rock = new THREE.IcosahedronGeometry(1, 1), p = rock.attributes.position, n = noise2(9);
    for (let i = 0; i < p.count; i++) {
      const s = 0.72 + 0.5 * n(p.getX(i) * 2 + 9, p.getZ(i) * 2 + p.getY(i) * 3 + 9);
      p.setXYZ(i, p.getX(i) * s * 1.15, p.getY(i) * s * 0.75, p.getZ(i) * s);
    }
    rock.computeVertexNormals();
    this.instanced(part(rock, '#a5765a'), rocks);

    // One windmill and one trailer, where there is room for them.
    const place = (r) => {
      const s = spots.filter(q => q.d > hw + r + 0.02 * k && q.room > r && !this.solids.some(o => Math.hypot(o.x - q.x, o.z - q.z) < r + o.r));
      if (!s.length) return null;
      const q = s.sort((a, b) => b.room - a.room)[0];
      this.solids.push({ x: q.x, z: q.z, r: r * 0.8 });
      return q;
    };
    const w = place(0.075 * k);
    if (w) {
      const H = 0.34 * k, legs = [];
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]])
        legs.push(part(cyl(0.0025 * k, 0.0035 * k, H, 4), '#7b5a43', a * 0.022 * k, H / 2, b * 0.022 * k, -b * 0.08, 0, a * 0.08));
      for (let q = 1; q < 5; q++) legs.push(part(box((0.085 - q * 0.013) * k, 0.003 * k, (0.085 - q * 0.013) * k), '#6b4c38', 0, H * q * 0.19, 0));
      const tower = build(legs); tower.position.set(w.x, this.sandHeight(w.x, w.z), w.z);
      const fan = []; for (let q = 0; q < 12; q++) fan.push(part(box(0.014 * k, 0.05 * k, 0.002).translate(0, 0.04 * k, 0).rotateY(0.5), '#c9cfd2', 0, 0, 0, 0, 0, q * Math.PI / 6));
      this.fan = build(fan); this.fan.position.set(0, H, 0.03 * k); tower.add(this.fan);
      tower.rotation.y = rand() * 6; this.group.add(tower);
    }
    const t = place(0.1 * k);
    if (t) {
      const L = 0.2 * k, W = 0.07 * k, m = build([
        part(box(W, 0.045 * k, L), '#e59a4e', 0, 0.04 * k, 0),
        part(new THREE.CylinderGeometry(W / 2, W / 2, L, 10, 1, false, 0, Math.PI), '#dfe3e2', 0, 0.062 * k, 0, Math.PI / 2, 0, Math.PI / 2),
        ...[-1, 0, 1].map(q => part(box(W * 1.02, 0.016 * k, 0.026 * k), '#2d3b42', 0, 0.047 * k, q * 0.055 * k)),
        part(cyl(0.012 * k, 0.012 * k, W, 8), '#2a2522', 0, 0.012 * k, 0, 0, 0, Math.PI / 2),
      ]);
      m.position.set(t.x, this.sandHeight(t.x, t.z), t.z); m.rotation.y = rand() * 6; this.group.add(m);
    }
  }
  makeStart() {
    const { k, hw } = this, p = this.at(0), y = this.sandHeight(p.x, p.z), H = 0.27 * k, W = hw * 2.1;
    const parts = [-1, 1].map(s => part(cyl(0.007 * k, 0.009 * k, H, 6), '#3a2f28', s * W / 2, H / 2, 0));
    const N = 14;
    for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++)
      parts.push(part(box(W / N, 0.02 * k, 0.008 * k), (i + j) % 2 ? '#1d1a18' : '#fbf4e6', (i + 0.5 - N / 2) * W / N, H - j * 0.02 * k, 0));
    for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++)
      parts.push(part(box(hw * 1.9 / 12, 0.002, 0.02 * k), (i + j) % 2 ? '#1d1a18' : '#fbf4e6', (i - 5.5) * hw * 1.9 / 12, 0.007, (j - 0.5) * 0.02 * k));
    const m = build(parts); m.position.set(p.x, y, p.z); m.rotation.y = p.yaw;
    this.group.add(m);
  }

  // ---- every step ---------------------------------------------------------
  step(dt) {
    if (this.fan) this.fan.rotation.z += dt * 1.6;
    for (const b of this.bumps) if (b.car && b.mesh.scale.y !== b.squash) b.mesh.scale.y += (b.squash - b.mesh.scale.y) * Math.min(1, dt * 18);
    for (const c of this.crates) {
      if (!c.awake) continue;
      const p = c.m.position; c.vy -= 2.6 * dt;
      p.x += c.vx * dt; p.y += c.vy * dt; p.z += c.vz * dt;
      c.m.rotation.x += c.wx * dt; c.m.rotation.z += c.wz * dt;
      const g = this.height(p.x, p.z) + c.s / 2;
      if (this.grid.isBlocked(p.x, p.z)) { c.vx *= -0.5; c.vz *= -0.5; p.x += c.vx * dt * 3; p.z += c.vz * dt * 3; }
      if (p.y < g) {
        p.y = g; c.vy = c.vy < -0.25 ? -c.vy * 0.3 : 0;
        const f = Math.exp(-dt * 5); c.vx *= f; c.vz *= f; c.wx *= f; c.wz *= f;
        // Settle flat on the nearest face.
        const q = Math.PI / 2, e = Math.min(1, dt * 9);
        c.m.rotation.x += (Math.round(c.m.rotation.x / q) * q - c.m.rotation.x) * e;
        c.m.rotation.z += (Math.round(c.m.rotation.z / q) * q - c.m.rotation.z) * e;
      }
    }
  }
  dispose() {
    this.group.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.material && o.material !== propMat) o.material.dispose(); });
    this.group.removeFromParent();
  }
}
