// The way down: a steel hatch in the back corner of the gas station. It opens for the people who get out, they climb down one after the other, and it shuts behind the last one. Shut, it lies flat in the ground and cars roll over it. Open, it is a hole with a railing round it, and stops them.
import * as THREE from 'three';
import { geo } from 'engine';
const { box, cyl, merge } = geo, C = '#8b877c', D = '#5d5b55', S = '#4b5a4a', Y = '#c9a03a', K = '#1b1d1c';
export const HATCH = [-6.6, -4.8]; // seen from the middle of the station
export const DOWN = 2.3; // seconds on the stairs
const HX = 1.12, HZ = 1.62, RISE = .16, RAMP = .75, clamp = (v, a, b) => Math.min(b, Math.max(a, v)); // the raised part, how high it is, and how long the slopes round it are
export function overlaps(x, z, a, geo, cx, cz, HX, HZ, room = 0) { // the outline of a car, with some room to spare, against a box that lies along the axes
  const c = Math.cos(a), s = Math.sin(a), m = (geo.x0 + geo.x1) / 2, L = (geo.x1 - geo.x0) / 2 + room, W = geo.hw + room, dx = cx - x - m * c, dz = cz - z - m * s, C = Math.abs(c), S = Math.abs(s); return Math.abs(dx) < C * L + S * W + HX && Math.abs(dz) < S * L + C * W + HZ && Math.abs(dx * c + dz * s) < L + C * HX + S * HZ && Math.abs(-dx * s + dz * c) < W + S * HX + C * HZ;
}
export class Bunker {
  constructor(scene, home) {
    const x = this.x = home.x + HATCH[0], z = this.z = home.z + HATCH[1]; this.held = false; this.open = 0; this.wait = 0; this.front = [x, z + 2.3]; const g = this.g = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const l = [box(.28, .30, 3.2, C, -1.0, RISE - .15, 0), box(.28, .30, 3.2, C, 1.0, RISE - .15, 0), box(2.2, .30, .22, C, 0, RISE - .15, -1.5), box(2.2, .30, .22, D, 0, RISE - .15, 1.5)]; for (const s of [-1, 1]) for (let i = 0; i < 6; i++) l.push(box(.29, .02, .27, i % 2 ? K : Y, s * 1.0, RISE + .001, -1.35 + i * .54)); // striped kerb, level with the doors
    { const P = [], a = HX + .02, b = HZ, A = a + RAMP, B = b + RAMP, y = RISE - .01, q = (...v) => { for (const n of [0, 1, 2, 0, 2, 3]) P.push(...v[n]); }; q([-a, y, b], [-A, -.06, B], [A, -.06, B], [a, y, b]); q([a, y, -b], [A, -.06, -B], [-A, -.06, -B], [-a, y, -b]); q([a, y, b], [A, -.06, B], [A, -.06, -B], [a, y, -b]); q([-a, y, -b], [-A, -.06, -B], [-A, -.06, B], [-a, y, b]); const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); s.computeVertexNormals(); const m = new THREE.Mesh(s, new THREE.MeshLambertMaterial({ color: '#b3ada0' })); m.receiveShadow = true; g.add(m); } // concrete slopes
    const rail = [box(.05, .05, 2.6, D, -1.0, 1.28, 0), box(.05, .05, 2.6, D, 1.0, 1.28, 0), box(.05, .05, 2.6, D, -1.0, .75, 0), box(.05, .05, 2.6, D, 1.0, .75, 0)]; for (const s of [-1, 1]) for (const u of [-1.3, 1.3]) rail.push(cyl(.045, .045, 1.25, D, s, .66, u, 0, 0, 0, 8)); this.rail = new THREE.Mesh(merge(rail), mat); this.rail.castShadow = true; g.add(this.rail); // comes up out of the kerb while the hatch is open
    const base = new THREE.Mesh(merge(l), mat); base.castShadow = base.receiveShadow = true; g.add(base);
    // the shaft: steps that sink into a lit room, drawn on the floor of the opening
    const c = document.createElement('canvas'); c.width = 64; c.height = 128; const k = c.getContext('2d'); for (let i = 0; i < 9; i++) { const v = 1 - i / 9; k.fillStyle = `rgb(${150 * v + 26 | 0},${112 * v + 16 | 0},${62 * v + 8 | 0})`; k.fillRect(0, 128 - (i + 1) * 14.3, 64, 14.3); k.fillStyle = '#0009'; k.fillRect(0, 128 - (i + 1) * 14.3, 64, 4); } const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
    this.pit = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 2.75).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tx })); this.pit.position.set(0, .09, -.02); g.add(this.pit);
    this.doors = [-1, 1].map(s => { const p = new THREE.Group(), m = new THREE.Mesh(merge([box(.86, .07, 2.75, S, -s * .43, 0, 0), box(.70, .03, .10, D, -s * .43, .05, -.9), box(.70, .03, .10, D, -s * .43, .05, 0), box(.70, .03, .10, D, -s * .43, .05, .9), box(.06, .10, .45, Y, -s * .74, .07, .45), cyl(.05, .05, 2.6, K, 0, 0, 0, Math.PI / 2, 0, 0, 8)]), mat); m.castShadow = m.receiveShadow = true; p.add(m); p.position.set(s * .87, RISE - .04, 0); g.add(p); return [p, s]; });
    scene.add(g);
  }
  place(height) { this.y = height(this.x, this.z); this.g.position.set(this.x, this.y, this.z); }
  get shut() { return this.open <= 0; }
  bump(x, z) { const d = Math.max(Math.abs(x - this.x) - HX, Math.abs(z - this.z) - HZ); return d >= RAMP ? 0 : RISE * (1 - clamp(d / RAMP, 0, 1)); } // what the slopes add to the ground
  under(x, z, a, geo) { return overlaps(x, z, a, geo, this.x, this.z, HX, HZ, .25); } // does a car stand on it?
  update(dt, busy, sound, held = false) { // busy: somebody is on the way. held: a car stands on it, so it stays shut until the car is gone
    this.held = held && this.shut && busy; if (this.held) { this.wait = 0; busy = false; } this.wait = busy ? .7 : this.wait - dt; const to = this.wait > 0 ? 1 : 0, was = this.open; this.open += Math.max(-dt * .9, Math.min(dt * 1.7, to - this.open)); if (was <= 0 && this.open > 0) sound('open'); if (was > 0 && this.open <= 0) sound('shut'); const e = this.open * this.open * (3 - 2 * this.open); for (const [p, s] of this.doors) p.rotation.z = -s * e * 1.95; this.pit.visible = this.rail.visible = this.open > .01; this.rail.position.y = -1.2 * (1 - e);
  }
  step(p, dt, i) { // moves one person: to the front of the hatch, wait until it is open, down the stairs. True when gone
    if (p.stage) { p.t += dt / DOWN; p.x += (this.x + p.side * .5 - p.x) * Math.min(1, dt * 8); p.z = this.front[1] - .75 - 2.6 * Math.min(1, p.t); p.sink = this.bump(p.x, p.z) * Math.max(0, 1 - p.t * 4) - 2.15 * Math.max(0, p.t - .06) ** 1.05; p.dir = -Math.PI / 2; p.v = 1.1; return p.t >= 1; }
    p.sink = this.bump(p.x, p.z); const dx = this.front[0] - p.x, dz = this.front[1] - .4 + i * .75 - p.z, d = Math.hypot(dx, dz); p.v = Math.min(3.1, d * 5); if (d > .12) { const a = Math.atan2(dz, dx); p.dir += Math.atan2(Math.sin(a - p.dir), Math.cos(a - p.dir)) * Math.min(1, dt * 9); p.x += dx / d * p.v * dt; p.z += dz / d * p.v * dt; } else p.v = 0; p.t += dt; if (i === 0 && this.open > .85 && (d < .35 || p.t > 7)) { p.stage = 1; p.t = 0; } return false;
  }
}
