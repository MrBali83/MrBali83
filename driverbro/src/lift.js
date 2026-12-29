import * as THREE from 'three';
import { box, cyl, rod, merge, at, paint } from './engine/geo.js';
import { RIMS } from './cars.js';
// The small crane of the workshop: in the first 10 seconds of a change it lifts the new part from its pallet and sets it down on the car, and in the last 10 seconds
// of taking something off it lifts that out again. Where everything is follows from the clock alone, so it is right also after the game was closed in between. It only shows: what is fitted is decided in fitting.js.
export const FILM = 10; // seconds
const BEAM = 6.3, HIGH = 5.6, HALF = 5.2, REST = [3.6, HIGH, -3.4], HOT = '#e2a02c', DARK = '#1f2226', STEEL = '#a9afb6', clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = u => u * u * (3 - 2 * u), H = Math.PI / 2;
const tyre = (x, z, rim) => [paint(at(new THREE.TorusGeometry(.27, .10, 8, 20), x, 0, z), '#17181a'), cyl(.21, .21, .11, rim, x, 0, z, H, 0, 0, 18), cyl(.07, .07, .14, DARK, x, 0, z, H, 0, 0, 8)];
// what hangs on the hook: [pieces round the middle, half its height]. Tuning parts by their bit, see TUNE
const PARTS = {
  b1: () => [[cyl(.13, .20, .34, '#c23a2c', -.22, 0, 0, 0, 0, H, 16), cyl(.09, .09, .12, STEEL, .02, 0, 0, 0, 0, H, 14), rod([.06, 0, 0], [.40, -.08, .10], .07, DARK, 12)], .20], // air filter
  b2: () => [[rod([-.8, 0, 0], [.5, 0, 0], .05, STEEL, 10), cyl(.12, .12, .55, STEEL, .1, 0, 0, 0, 0, H, 14), cyl(.075, .075, .2, '#dfe3e6', -.85, 0, 0, 0, 0, H, 14)], .13], // exhaust
  b4: () => [[box(.42, .10, .30, '#30343a', 0, 0, 0), box(.36, .03, .24, STEEL, 0, .06, 0), box(.10, .08, .22, '#1748a8', .24, 0, 0)], .09], // control unit
  b8: () => [[paint(at(new THREE.TorusGeometry(.15, .085, 10, 18), 0, 0, 0), STEEL), cyl(.10, .10, .22, '#6e737a', 0, 0, -.12, H, 0, 0, 14), paint(at(new THREE.TorusGeometry(.13, .075, 10, 18), 0, 0, -.28), '#8a5a3c'), rod([.16, .06, 0], [.42, .10, 0], .07, STEEL, 12)], .24], // turbo
  b16: () => [[rod([-.4, .06, 0], [.4, .06, 0], .035, '#c23a2c', 10), ...[-.3, -.1, .1, .3].flatMap(x => [cyl(.03, .03, .16, STEEL, x, -.05, 0), cyl(.04, .04, .06, '#2e7d46', x, 0, 0)])], .14], // injectors
  b32: () => [[box(.72, .42, .44, '#6e737a', 0, -.05, 0), box(.66, .12, .18, '#b3261e', 0, .22, -.12), box(.66, .12, .18, '#b3261e', 0, .22, .12), cyl(.13, .13, .07, DARK, .40, -.1, 0, 0, 0, H, 14), cyl(.08, .08, .07, STEEL, .40, .12, .06, 0, 0, H, 12), ...[-.24, -.08, .08, .24].map(x => rod([x, .05, .22], [x, -.12, .34], .03, '#b8a27c', 6))], .30], // engine
  x: () => [[cyl(.13, .13, .62, '#1f58c4', 0, 0, 0, 0, 0, H, 18), paint(at(new THREE.SphereGeometry(.13, 14, 8), .31, 0, 0), '#1f58c4'), cyl(.04, .05, .12, STEEL, .47, 0, 0, 0, 0, H, 10), box(.05, .28, .28, DARK, -.18, 0, 0), box(.05, .28, .28, DARK, .16, 0, 0)], .15], // nitro bottle
  n: () => [[rod([0, -.45, 0], [-.18, .32, 0], .045, DARK, 10), box(.16, .16, .12, DARK, -.18, .40, 0)], .48], // snorkel
  a: () => [[-.32, .32].flatMap(x => [box(.56, .12, .10, DARK, x, 0, 0), box(.50, .07, .02, '#fff6dc', x, 0, .06)]), .08], // LED lamps
  g: () => [[...[-.5, .5].map(z => rod([-.75, -.2, z], [.75, -.2, z], .03, DARK, 8)), ...[-.7, 0, .7].map(x => rod([x, -.2, -.5], [x, -.2, .5], .025, DARK, 8)), box(.7, .28, .8, '#c98b3e', -.36, 0, 0), box(.5, .22, .42, '#2f6f78', .32, -.04, -.2), box(.46, .26, .36, '#7a7f45', .32, -.02, .24)], .24], // roof rack with luggage
  home: () => [[box(3.6, 1.7, 2.3, '#d8d3bd', 0, 0, 0), box(.9, .6, .04, '#2c4552', -.7, .2, 1.17), box(.9, .6, .04, '#2c4552', .9, .2, 1.17), box(3.62, .12, 2.32, '#8a7a55', 0, -.6, 0)], .87], // the living box
};
export const lifts = k => Object.hasOwn(PARTS, k) || k === 'w'; // paint, plates and the logo need no crane
export const under = k => ['b1', 'b4', 'b8', 'b16', 'b32', 'x'].includes(k); // goes under the hood
// the place of the hook at the time t (0..10) of the film: over the pallet at P, or the car at M. low, on: how high the hook is when the part stands there
export function hookAt(t, P, M, low, on, top, o = new THREE.Vector3()) {
  const K = [[0, REST], [1.4, [P[0], Math.min(HIGH, low + 1.2), P[1]]], [2.3, [P[0], low, P[1]]], [2.8, [P[0], low, P[1]]], [4.2, [P[0], top, P[1]]], [6.2, [M[0], top, M[2]]], [8.3, [M[0], on, M[2]]], [8.8, [M[0], on, M[2]]], [FILM, REST]]; if (t >= FILM) return o.set(...REST);
  let i = 0; while (t >= K[i + 1][0]) i++; const [a, A] = K[i], [b, B] = K[i + 1], u = ease(clamp((t - a) / (b - a), 0, 1)); return o.set(...A.map((v, j) => v + (B[j] - v) * u));
}
export class Lift {
  constructor(hall, solid) { this.hall = hall; this.solid = solid; this.g = new THREE.Group(); this.g.visible = false; this.key = ''; this.p = new THREE.Vector3(); this.v = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0); this.stage = ''; hall.add(this.g); this.build(); }
  mesh(l, to = this.g) { const m = new THREE.Mesh(merge(l), this.solid); m.castShadow = m.receiveShadow = true; to.add(m); return m; }
  build() {
    this.mesh([-1, 1].map(s => box(.14, .20, 11, HOT, s * HALF, BEAM - .1, 0))).castShadow = false; // rails
    this.bridge = this.mesh([box(HALF * 2, .24, .14, HOT, 0, 0, -.2), box(HALF * 2, .24, .14, HOT, 0, 0, .2), ...[-1, 1].map(s => box(.36, .26, .8, DARK, s * HALF, .02, 0)), ...Array.from({ length: 7 }, (_, i) => box(.42, .25, .15, DARK, -4.2 + i * 1.4, 0, .205))]); this.bridge.position.y = BEAM - .16;
    this.trolley = this.mesh([box(.7, .20, .62, DARK, 0, -.16, 0), box(.44, .26, .44, '#5b5f66', 0, .20, 0)], this.bridge); const rope = (r, c) => { const m = this.mesh([cyl(r, r, 1, c, 0, 0, 0, 0, 0, 0, 6)]); m.castShadow = false; return m; }; this.cables = [rope(.016, STEEL), rope(.016, STEEL)]; this.slings = [rope(.014, '#e08a2c'), rope(.014, '#e08a2c')];
    this.hook = this.mesh([box(.24, .28, .18, HOT, 0, .30, 0), cyl(.09, .09, .20, DARK, 0, .34, 0, H, 0, 0, 12), paint(at(new THREE.TorusGeometry(.10, .03, 8, 16, 4.6), 0, .06, 0, 0, 0, -2.4), STEEL)]);
    this.pallet = this.mesh([...[-.5, -.25, 0, .25, .5].map(z => box(1.5, .04, .18, '#8a6a44', 0, .14, z)), ...[-.65, 0, .65].map(x => box(.10, .12, 1.15, '#6b5033', x, .06, 0))]);
  }
  load(id, k, v, o) { // the part of this step, made once
    const key = id + k + JSON.stringify(v); if (this.key === key) return; this.key = key; if (this.part) { this.part.removeFromParent(); this.part.geometry.dispose(); } const home = k === 'g' && id.startsWith('hx'), name = home ? 'home' : k, [l, h] = k === 'w' ? [[...tyre(-.38, 0, v[2] || RIMS[v[0]][1] || STEEL), ...tyre(.38, 0, v[2] || RIMS[v[0]][1] || STEEL)], .37] : PARTS[name](); this.part = this.mesh(l); this.h = h; this.big = home;
    const g = o.geo, mid = (g.x0 + g.x1) / 2, rear = id === 'scorpion', truck = o.truck, nose = truck ? g.x1 - 1.9 : rear ? g.x0 + .7 : g.x1 - .75;
    this.at = home ? [g.x0 + 3.2, 1.75 + h, 0] : k === 'g' ? [mid - .2, o.top + h - .02, 0] : k === 'a' ? [truck ? g.x1 - .9 : mid, o.top + .1, 0] : k === 'n' ? [g.x1 * .32, Math.max(1.2, o.top - .25), g.hw + .04] : k === 'b2' ? [g.x0 - .15, .32, 0] : k === 'w' ? [mid + .1, .37, g.hw + .55] : [nose, truck ? o.top * .62 : .82 + h * .4, truck ? g.hw + .35 : 0]; // where it goes on the car
  }
  // o: { id, k, v, s: seconds since this step began, len: its length, geo, top, truck }. null: nothing to do
  pose(o) {
    const off = !!o && !o.v && o.k !== 'w', t = !o ? FILM : off ? o.len - o.s : o.s, on = !!o && lifts(o.k); this.g.visible = on; this.stage = ''; if (!on) return; this.load(o.id, o.k, o.v || 0, o); const P = this.big ? [.2, o.geo.hw + 3] : [.5, o.geo.hw + 1.9], sling = this.big ? .8 : .45, M = this.at, low = .16 + 2 * this.h + sling, sit = M[1] + this.h + sling, top = Math.min(HIGH, Math.max(sit, o.top + 2 * this.h + sling) + .4), p = hookAt(clamp(t, 0, FILM), P, M, low, sit, top, this.p), held = t > 2.4 && t < 8.6;
    this.stage = t >= FILM || t < 0 ? '' : t < 2.3 || t > 8.6 ? 'go' : t < 2.8 ? 'hook' : t < 8.3 ? 'carry' : 'set'; const swing = t > 4.2 && t < 7.4 ? Math.sin((t - 4.2) * 3.4) * .05 * Math.exp(-(t - 4.2) * .5) : 0;
    const q = this.part; q.visible = t < FILM || !under(o.k); /* once the hook is away an engine part has gone into the engine bay */ q.rotation.set(0, t < 4.2 ? .5 : .5 * (1 - ease(clamp((t - 4.2) / 1.8, 0, 1))), swing); if (t <= 2.4) q.position.set(P[0], .16 + this.h, P[1]); else if (held) q.position.set(p.x, p.y - sling - this.h, p.z); else q.position.set(...M);
    this.pallet.visible = t < FILM; this.pallet.position.set(P[0], 0, P[1]); this.pallet.scale.setScalar(this.big ? 2 : 1); this.pallet.scale.y = 1; this.bridge.position.z = p.z; this.trolley.position.x = p.x; this.hook.position.copy(p); this.cables.forEach((c, i) => this.line(c, p.x + (i ? .09 : -.09), BEAM - .4, p.z, p.x + (i ? .05 : -.05), p.y + .4, p.z)); q.geometry.boundingBox || q.geometry.computeBoundingBox(); const w = q.geometry.boundingBox.max.x * .8;
    this.slings.forEach((c, i) => { c.visible = held; if (held) { const s = i ? w : -w, a = q.rotation.y; this.line(c, p.x, p.y, p.z, q.position.x + Math.cos(a) * s, q.position.y + this.h * .7, q.position.z - Math.sin(a) * s); } });
  }
  line(m, x0, y0, z0, x1, y1, z1) { const v = this.v.set(x1 - x0, y1 - y0, z1 - z0), l = v.length() || .001; m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(this.up, v.divideScalar(l)); }
}
