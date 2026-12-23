import * as THREE from 'three';
import { freshMech } from './engine/vehicle.js';
// What a crash does to the car: dents where it was hit, parts that crack, hang or fall off, and mechanical faults.
export const fresh = () => ({ hits: [], z: {}, off: [], mech: freshMech() });
const cl = v => Math.min(1, Math.max(0, v)), r3 = v => Math.round(v * 1000) / 1000;
export const PARTS = { bumperF: 'Front bumper', bumperR: 'Rear bumper', hood: 'Hood', boot: 'Boot lid', doorL: 'Left door', doorR: 'Right door', doorBL: 'Rear left door', doorBR: 'Rear right door', mirrorL: 'Left mirror', mirrorR: 'Right mirror', winF: 'Windshield', winB: 'Rear window', winL: 'Left windows', winR: 'Right windows', lampL: 'Left headlight', lampR: 'Right headlight', tailL: 'Left tail light', tailR: 'Right tail light', fendFL: 'Front left fender', fendFR: 'Front right fender', fendRL: 'Rear left panel', fendRR: 'Rear right panel', roof: 'Roof' };
export const WINS = ['winDL', 'winDR', 'winBL', 'winBR']; // panes that are not listed by name
export const MECH = { engine: 'Engine', rad: 'Radiator', trans: 'Gearbox', brake: 'Brakes', steer: 'Steering', align: 'Wheel alignment', susp: 'Suspension', tyre: 'Tyres' };
const LIMIT = { bumperF: .85, bumperR: .85, mirrorL: .3, mirrorR: .3, hood: 1.5, boot: 1.5, doorL: 1.5, doorR: 1.5, doorBL: 1.5, doorBR: 1.5, winF: 1, winB: .8, winL: .6, winR: .6, winDL: .6, winDR: .6, winBL: .6, winBR: .6 }; // damage at which a part comes off
const DARK = { lampL: .35, lampR: .35, tailL: .35, tailR: .35 };

export function crash(D, h, model, armor) { // h from Vehicle.hitAt. Returns { loss, off, glass }
  const g = model.geo, e = h.e * h.soft, loss = Math.min(75, .10 * e * armor), s = Math.min(.5, .0215 * Math.sqrt(e * armor)), S = s / .42; if (loss < .25) return null;
  const p = h.p, d = h.d, front = p.x > g.x1 * .62, rear = p.x < g.x0 * .62, L = p.z < -.15, R = p.z > .15, top = p.y > model.top * .72, z = D.z, off = [], add = (n, v) => { if (model.parts[n] || n.startsWith('fend') || n === 'roof') z[n] = r3((z[n] || 0) + v); };
  const q = { p: [r3(p.x), r3(Math.max(p.y, .3)), r3(p.z)], d: [r3(d.x), r3(d.y * .6), r3(d.z)], s: r3(s) }; D.hits.push(q); if (D.hits.length > 40) D.hits.splice(D.hits.indexOf(D.hits.reduce((a, b) => b.s < a.s ? b : a)), 1); model.dent(q);
  const lengthwise = Math.abs(d.x) > .5, m = D.mech, sg = p.z >= 0 ? 1 : -1;
  if (top) { add('roof', S); for (const n of ['winF', 'winB', 'winL', 'winR', 'winDL', 'winDR', 'winBL', 'winBR']) add(n, S * .7); }
  else if (front && lengthwise) { add('bumperF', S * .8); add('hood', S * .62); add('winF', S * .32); if (!R) add('lampL', S * (L ? 1 : .6)); if (!L) add('lampR', S * (R ? 1 : .6)); add(L ? 'fendFL' : 'fendFR', S * (L || R ? .8 : .4)); m.rad = cl(m.rad + S * .34); m.engine = cl(m.engine + S * .17); m.align = Math.max(-1, Math.min(1, m.align + S * .22 * (L ? -1 : R ? 1 : (z.hood || 0) % .2 > .1 ? .6 : -.6))); m.steer = cl(m.steer + S * .12); }
  else if (rear && lengthwise) { add('bumperR', S * .8); add('boot', S * .7); add('winB', S * .4); if (!R) add('tailL', S); if (!L) add('tailR', S); add(L ? 'fendRL' : 'fendRR', S * .7); m.trans = cl(m.trans + S * .22); m.brake = cl(m.brake + S * .12); }
  else { const c = sg < 0 ? 'L' : 'R'; if (front) { add('fendF' + c, S); add('lamp' + c, S * .5); add('mirror' + c, S * .3); m.steer = cl(m.steer + S * .2); m.align = Math.max(-1, Math.min(1, m.align - sg * S * .3)); } else if (rear) { add('fendR' + c, S); add('tail' + c, S * .5); add('win' + c, S * .4); m.trans = cl(m.trans + S * .12); } else { const B = model.parts['doorB' + c], back = B && (model.cab ? Math.abs(p.x - B.c.x) < .9 : p.x < B.pv[0]); if (back) { add('doorB' + c, S); add('winB' + c, S * .7); } else { add('door' + c, S); add('mirror' + c, S * .5); add('winD' + c, S * .7); } add('win' + c, S * .4); add('winF', S * .15); m.brake = cl(m.brake + S * .08); } }
  // the nearest wheel takes some of it
  let bi = -1, bd = 1.0; g.wheels.forEach((w, i) => [-1, 1].forEach((k, j) => { const dd = Math.hypot(w[0] - p.x, k * w[2] - p.z); if (dd < bd) { bd = dd; bi = i * 2 + j; } })); if (bi >= 0 && !top) { m.susp[bi] = cl(m.susp[bi] + S * .34 * (1.2 - bd)); if (S > .55) m.tyre[bi] = cl(m.tyre[bi] + S * .5 * (1.2 - bd)); }
  let glass = false; for (const n in z) { if (D.off.includes(n)) continue; if (LIMIT[n] && z[n] >= LIMIT[n]) { D.off.push(n); off.push(n); if (n.startsWith('win')) glass = true; if (n === 'doorL') D.off.push('mirrorL', 'winDL'); if (n === 'doorR') D.off.push('mirrorR', 'winDR'); if (n === 'doorBL' || n === 'doorBR') D.off.push('winB' + n[5]); } else if (DARK[n] && z[n] >= DARK[n]) { D.off.push(n); glass = true; } }
  return { loss, off, glass, S, bare: q };
}
export function landing(D, v) { const k = (v - 13) * .02; if (k <= 0) return 0; for (let i = 0; i < 6; i++) D.mech.susp[i] = cl(D.mech.susp[i] + k * (.6 + Math.random() * .8)); return k * 30; }
// show what has cracked, hangs open or is missing
export function dress(model, D, clean) {
  for (const n in model.parts) { const p = model.parts[n], gone = !clean && D.off.includes(n.replace(/^(tail|blink)B/, '$1')); if (p.kind === 'lamp') { p.mesh.material = gone ? model.dead : p.mat; } else if (p.kind !== 'inner' && n !== 'lid') p.mesh.visible = !gone && !(n === 'winB' && model.hatch && !clean && D.off.includes('boot')); }
  const h = n => clean || D.off.includes(n) ? 0 : D.z[n] || 0; model.bent = { hood: Math.max(0, h('hood') - .55) * .55, boot: Math.max(0, h('boot') - .5) * .6, doorL: Math.max(0, h('doorL') - .7) * .5, doorR: Math.max(0, h('doorR') - .7) * .5, doorBL: Math.max(0, h('doorBL') - .7) * .5, doorBR: Math.max(0, h('doorBR') - .7) * .5 };
}
const ease = t => t * t * (3 - 2 * t);
export function swing(model, dt, quick, done) { // hinges follow model.open (tapped open, slowly) and model.bent (bent open)
  const o = model.open, b = model.bent || {}, g = model.groups, w = model.sw, to = (n, ax, sg, full) => { if (!g[n]) return; const was = w[n] || 0, v = w[n] = o[n] > was ? Math.min(o[n], was + dt / 1.6) : Math.max(o[n], was - dt / (quick ? .35 : 1.4)); if (was > 0 && v === 0 && done) done(n); const t = sg * Math.max(ease(v) * full, b[n] || 0), r = g[n].rotation; r[ax] = was !== v ? t : r[ax] + (t - r[ax]) * Math.min(1, dt * 6); }; to('hood', 'z', 1, .95); to('boot', 'z', -1, model.hatch ? 1.25 : .9); to('doorL', 'y', -1, 1.05); to('doorR', 'y', 1, 1.05); to('doorBL', 'y', -1, 1.0); to('doorBR', 'y', model.cab ? -1 : 1, model.cab ? 1.7 : 1.0); // the cabin door of the truck hangs at its rear edge
  if (g.stairs) { const v = ease(Math.min(1, Math.max(0, (w.doorBR || 0) * 1.8 - .8))); g.stairs.scale.set(1, .1 + .9 * v, .06 + .94 * v); } // its steps fold out once the door has swung clear, and in before it shuts
}
export const mechList = m => ({ engine: m.engine, rad: m.rad, trans: m.trans, brake: m.brake, steer: m.steer, align: Math.abs(m.align), susp: Math.max(...m.susp), tyre: Math.max(...m.tyre) });
