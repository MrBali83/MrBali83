// The way down: a steel hatch behind the gas station. It opens for the people who get out, they climb down one after the other, and it shuts behind the last one.
import * as THREE from 'three';
import { geo } from 'engine';
const { box, cyl, merge } = geo, C = '#8b877c', D = '#5d5b55', S = '#4b5a4a', Y = '#c9a03a', K = '#1b1d1c';
export const DOWN = 2.3; // seconds on the stairs
export class Bunker {
  constructor(scene, home) {
    const x = this.x = home.x, z = this.z = home.z - 7.4; this.open = 0; this.wait = 0; this.front = [x, z + 2.3]; const g = this.g = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const l = [box(.30, .50, 2.9, C, -1.0, .21, 0), box(.30, .50, 2.9, C, 1.0, .21, 0), box(2.3, .50, .30, C, 0, .21, -1.45), box(2.3, .10, .5, D, 0, .02, 1.55)]; for (const s of [-1, 1]) for (let i = 0; i < 5; i++) l.push(box(.31, .11, .28, i % 2 ? K : Y, s * 1.0, .41, -1.2 + i * .56)); // striped kerb
    l.push(cyl(.045, .045, 1.1, D, -1.0, .95, 1.3, 0, 0, 0, 8), cyl(.045, .045, 1.1, D, 1.0, .95, 1.3, 0, 0, 0, 8), box(.05, .05, 2.6, D, -1.0, 1.48, 0), box(.05, .05, 2.6, D, 1.0, 1.48, 0), cyl(.045, .045, 1.1, D, -1.0, .95, -1.3, 0, 0, 0, 8), cyl(.045, .045, 1.1, D, 1.0, .95, -1.3, 0, 0, 0, 8)); const base = new THREE.Mesh(merge(l), mat); base.castShadow = base.receiveShadow = true; g.add(base);
    // the shaft: steps that sink into a lit room, drawn on the floor of the opening
    const c = document.createElement('canvas'); c.width = 64; c.height = 128; const k = c.getContext('2d'); for (let i = 0; i < 9; i++) { const v = 1 - i / 9; k.fillStyle = `rgb(${150 * v + 26 | 0},${112 * v + 16 | 0},${62 * v + 8 | 0})`; k.fillRect(0, 128 - (i + 1) * 14.3, 64, 14.3); k.fillStyle = '#0009'; k.fillRect(0, 128 - (i + 1) * 14.3, 64, 4); } const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
    this.pit = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 2.75).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tx })); this.pit.position.set(0, .09, -.02); g.add(this.pit);
    this.doors = [-1, 1].map(s => { const p = new THREE.Group(), m = new THREE.Mesh(merge([box(.86, .07, 2.75, S, -s * .43, 0, 0), box(.70, .03, .10, D, -s * .43, .05, -.9), box(.70, .03, .10, D, -s * .43, .05, 0), box(.70, .03, .10, D, -s * .43, .05, .9), box(.06, .10, .45, Y, -s * .74, .07, .45), cyl(.05, .05, 2.6, K, 0, 0, 0, Math.PI / 2, 0, 0, 8)]), mat); m.castShadow = m.receiveShadow = true; p.add(m); p.position.set(s * .87, .44, 0); g.add(p); return [p, s]; });
    scene.add(g);
  }
  place(height) { this.y = height(this.x, this.z); this.g.position.set(this.x, this.y, this.z); }
  update(dt, busy, sound) { // busy: somebody is on the way
    this.wait = busy ? .7 : this.wait - dt; const to = this.wait > 0 ? 1 : 0, was = this.open; this.open += Math.max(-dt * .9, Math.min(dt * 1.7, to - this.open)); if (was <= 0 && this.open > 0) sound('open'); if (was > 0 && this.open <= 0) sound('shut'); const e = this.open * this.open * (3 - 2 * this.open); for (const [p, s] of this.doors) p.rotation.z = -s * e * 1.95; this.pit.visible = this.open > .01;
  }
  step(p, dt, i) { // moves one person: to the front of the hatch, wait until it is open, down the stairs. True when gone
    if (p.stage) { p.t += dt / DOWN; p.x += (this.x + p.side * .5 - p.x) * Math.min(1, dt * 8); p.z = this.front[1] - .75 - 2.6 * Math.min(1, p.t); p.sink = -2.15 * Math.max(0, p.t - .06) ** 1.05; p.dir = -Math.PI / 2; p.v = 1.1; return p.t >= 1; }
    const dx = this.front[0] - p.x, dz = this.front[1] - .4 + i * .75 - p.z, d = Math.hypot(dx, dz); p.v = Math.min(3.1, d * 5); if (d > .12) { const a = Math.atan2(dz, dx); p.dir += Math.atan2(Math.sin(a - p.dir), Math.cos(a - p.dir)) * Math.min(1, dt * 9); p.x += dx / d * p.v * dt; p.z += dz / d * p.v * dt; } else p.v = 0; p.t += dt; if (i === 0 && this.open > .85 && (d < .35 || p.t > 7)) { p.stage = 1; p.t = 0; } return false;
  }
}
