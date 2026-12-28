// Supplies on the ground: crates that come with the daylight, and what the dead leave behind.
import * as THREE from 'three';
import { geo } from 'engine';
import { crateGeometry } from './rocket.js';
const { box, cyl, merge } = geo;
const SHAPES = {
  crate: [box(.95, .8, .95, '#7d5a34', 0, .42, 0), ...[-1, 1].flatMap(s => [box(1.02, .13, 1.02, '#5c3f22', 0, .42 + s * .35, 0), box(.13, .8, 1.02, '#5c3f22', s * .44, .42, 0), box(1.02, .8, .13, '#5c3f22', 0, .42, s * .44)]), box(.5, .02, .5, '#e0b23a', 0, .84, 0)],
  can: [box(.62, .80, .30, '#c23a1c', 0, .42, 0), box(.64, .07, .32, '#7d2411', 0, .30, 0), box(.64, .07, .32, '#7d2411', 0, .62, 0), box(.34, .05, .06, '#7d2411', -.04, .93, 0), box(.05, .12, .06, '#7d2411', -.19, .87, 0), box(.05, .12, .06, '#7d2411', .11, .87, 0), cyl(.055, .055, .16, '#e0b23a', .24, .88, 0, 0, 0, -.5, 8), box(.26, .22, .31, '#efe6cf', 0, .46, 0)],
  ak: [box(.62, .34, .32, '#4d5a34', 0, .27, 0), box(.64, .06, .34, '#363f25', 0, .43, 0), box(.26, .03, .07, '#23261c', 0, .48, 0), box(.3, .1, .33, '#c9b24a', 0, .25, 0)],
};
export function makeThings(scene) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: .0 }), shapes = Object.fromEntries([...Object.entries(SHAPES).map(([k, l]) => [k, merge(l)]), ['rpg', crateGeometry()]]), rg = new THREE.RingGeometry(.86, 1, 36).rotateX(-Math.PI / 2), ring = new THREE.MeshBasicMaterial({ color: '#ffc04a', transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=diffuseColor.rgb;'); }; mat.customProgramCacheKey = () => 'things';
  const pool = Array.from({ length: 16 }, () => { const m = new THREE.Mesh(shapes.ak, mat), r = new THREE.Mesh(rg, ring); m.castShadow = true; m.visible = r.visible = false; scene.add(m, r); return { m, r, used: false }; });
  return {
    list: [],
    add(kind, crate, x, y, z) { let s = pool.find(p => !p.used); if (!s) { const i = this.list.findIndex(o => !o.crate); if (i < 0) return; s = this.list[i].s; this.list.splice(i, 1); } s.used = true; s.m.geometry = shapes[crate && kind === 'ak' ? 'crate' : kind]; s.m.visible = s.r.visible = true; const o = { kind, crate, x, y, z, s, t: 0 }; this.list.push(o); return o; },
    drop(o) { const i = this.list.indexOf(o); if (i >= 0) { this.list.splice(i, 1); this.gone(o); } },
    gone(o) { o.s.used = o.s.m.visible = o.s.r.visible = false; }, clear() { for (const o of this.list) this.gone(o); this.list.length = 0; },
    near(p, r, take) { for (let i = this.list.length - 1; i >= 0; i--) { const o = this.list[i]; if (Math.hypot(o.x - p.x, o.z - p.z) < r + (o.crate ? .4 : 0)) { this.list.splice(i, 1); this.gone(o); take(o); } } },
    update(dt, t, dark) { mat.emissiveIntensity = .22 + dark * .35; for (let i = this.list.length - 1; i >= 0; i--) { const o = this.list[i]; o.t += dt; if (!o.crate && o.t > 45) { this.list.splice(i, 1); this.gone(o); continue; } const k = Math.min(1, o.t * 4); o.s.m.position.set(o.x, o.y + (o.crate ? 0 : .12 + .08 * Math.sin(t * 3 + o.x)), o.z); o.s.m.rotation.y = o.crate ? o.x : t * 1.2; o.s.m.scale.setScalar((o.crate ? 1.1 : 1.15) * k * (o.t > 40 && !o.crate && Math.sin(t * 14) < 0 ? .01 : 1)); o.s.r.position.set(o.x, o.y + .05, o.z); o.s.r.scale.setScalar((o.crate ? 1.35 : .8) + .10 * Math.sin(t * 4)); } },
  };
}
