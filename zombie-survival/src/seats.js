// Where the dead can hold on to a car, and where people sit in it. Read off the car itself, so every car DriverBro has works, and so will the next one.
import * as THREE from 'three';
export function slotsOf(m, id) {
  const g = m.geo, W = g.hw, T = m.top, has = n => m.parts[n], c = n => has(n) ? m.parts[n].c : null, l = [], box = n => { const p = m.parts[n]; p.mesh.geometry.computeBoundingBox(); return p.mesh.geometry.boundingBox; }, tall = T > 2.6;
  for (const s of [-1, 1]) {
    const q = s < 0 ? 'L' : 'R', side = s < 0 ? 'Left' : 'Right', add = (pane, door, name, label) => { const w = c(pane) || c(door); l.push({ name, label, pane, door, x: (c(door) || w).x, z: s * (W + .34), y: tall ? .55 : 0, dir: -s * Math.PI / 2, side: s, end: 0, lean: .12, wx: w.x, wy: w.y, wz: w.z }); };
    if (has('winD' + q)) add('winD' + q, 'door' + q, 'front' + q, side + ' window'); else if (has('win' + q)) add('win' + q, 'door' + q, 'front' + q, side + ' window');
    const back = has('winB' + q) ? 'winB' + q : has('winD' + q) && has('win' + q) ? 'win' + q : null; if (back && !tall) add(back, has('doorB' + q) ? 'doorB' + q : back, 'rear' + q, side + ' rear window');
  }
  if (has('winF')) l.push({ name: 'front', label: 'Windshield', pane: 'winF', door: '', x: tall ? g.x1 + .35 : g.x1 - .30, z: 0, y: tall ? .5 : .52, dir: Math.PI, side: 0, end: 1, lean: tall ? .1 : .78, wx: c('winF').x, wy: c('winF').y, wz: 0 });
  if (has('winB') && !tall) l.push({ name: 'back', label: 'Rear window', pane: 'winB', door: 'boot', x: g.x0 - .22, z: 0, y: .22, dir: 0, side: 0, end: -1, lean: .45, wx: c('winB').x, wy: c('winB').y, wz: 0 });
  const w = c('winDR') || c('winR') || new THREE.Vector3(0, T * .8, W * .8); let half = W * .8; if (has('winDR')) half = box('winDR').max.z + m.parts.winDR.pv[2]; const pane = has('winDR') ? box('winDR') : has('winR') ? box('winR') : null, roof = w.y + (pane ? (pane.max.y - pane.min.y) / 2 : .2); m.lean = { x: w.x - .08, y: w.y + .04, z: half + .10, seat: Math.min(w.y - 1.42 * .92, roof - 1.86 * .92) }; m.lean.duck = Math.max(0, m.lean.y + .59 - roof); /* heads stay under the roof */ return l;
}
