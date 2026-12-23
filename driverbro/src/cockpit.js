import * as THREE from 'three';
import { box, cyl, merge, rod } from './engine/geo.js';
import { wheelParts } from './wheels.js';
// The dashboard, live gauges and turning steering wheel for the view from inside, plus the sky and haze the low cameras need.
export const EYES = { scorpion: { eye: [-.08, 1.36, -.25], dash: [.52, .90], half: .42 } }; // cars without doors
export function cockpit(model, spec) {
  const o = EYES[spec.id], k = model.k, HW = model.halfW, d = model.door, big = spec.id === 'hauler';
  const eye = o ? o.eye : [d[0] + (big ? .34 : .24), d[3] + (big ? .42 : Math.min(.29, spec.top - d[3] - .13)), -HW * .42], [dx, dy] = o ? o.dash : [d[1] - .02, d[3] - .07], half = o ? o.half : HW * .80, z = eye[2];
  const g = new THREE.Group(), D = '#3a3c42', P = '#4a4d54', C = '#1b1c20';
  const solid = [box(.30, .09, half * 2, P, dx + .01, dy - .02, 0), box(.20, .34, half * 2, D, dx + .02, dy - .20, 0), box(.02, .05, half * 1.1, '#3a3d44', dx - .125, dy - .12, half * .38), box(.17, .022, .33, P, dx - .08, dy + .135, z), box(.04, .12, .33, P, dx - .10, dy + .07, z), box(.03, .12, .20, C, dx - .13, dy - .07, 0), box(.035, .035, .09, '#4a4d55', dx - .14, dy - .05, 0), box(.07, .13, .12, C, dx - .36, dy - .42, 0), rod([dx - .36, dy - .38, 0], [dx - .40, dy - .22, 0], .012, '#8d9096'), cyl(.028, .028, .05, C, dx - .40, dy - .20, 0)];
  for (const s of [-.8, -.12, .12, .8]) solid.push(box(.01, .05, .13, '#0a0b0d', dx - .172, dy + .0, s * half));
  if (model.box) { const y = eye[1] + .50, a = [dx + .22, dy - .05], b = [spec.lean ? dx - .22 : dx + .18, y]; for (const s of [-1, 1]) solid.push(rod([...a, s * half], [...b, s * half], .045, C, 8), rod([...b, s * half], [eye[0] - .5, y, s * half], .05, C, 8), rod([eye[0] - .5, y, s * half], [eye[0] - .5, dy - .5, s * half], .05, C, 8), box(a[0] - eye[0] + .5, .42, .05, D, (a[0] + eye[0] - .5) / 2, dy - .24, s * (half + .02))); solid.push(rod([...b, -half], [...b, half], .06, C, 8), box(b[0] - eye[0] + .5, .03, half * 2, '#8b8a86', (b[0] + eye[0] - .5) / 2, y + .03, 0)); } // a cab frame for bodies whose cab is not hollow
  const dash = new THREE.Mesh(merge(solid), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78 })); dash.receiveShadow = true; g.add(dash);
  const cv = document.createElement('canvas'); cv.width = 320; cv.height = 128; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; const face = new THREE.Mesh(new THREE.PlaneGeometry(.29, .116), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false })); face.position.set(dx - .145, dy + .068, z); face.rotation.set(0, -Math.PI / 2, 0); face.rotateX(-.16); g.add(face);
  const R = big ? .23 : .185, wheel = new THREE.Mesh(merge(wheelParts(spec.id, R)), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55 })), tilt = new THREE.Group(); const wx = dx - .31, top = eye[1] + (dy + .14 - eye[1]) * (wx - eye[0]) / (dx - .15 - eye[0]); tilt.position.set(wx, top - R * .93, z); // the driver sees the gauges through the wheel
  tilt.rotation.set(0, -Math.PI / 2, 0); tilt.rotateX(big ? -.75 : -.42); tilt.add(wheel);
  g.scale.setScalar(k); const holder = new THREE.Group(); holder.scale.setScalar(k); holder.add(tilt); model.body.add(holder, g); g.visible = false;
  let last = '';
  return { eye: new THREE.Vector3(...eye).multiplyScalar(k), show(v) { g.visible = v; }, turn(a) { wheel.rotation.z = a; },
    gauges(kmh, rpm, gear, hp, night) { // redrawn only when a value changed
      const key = [kmh | 0, rpm * 40 | 0, gear, hp / 5 | 0, night > .4].join(); if (key === last) return; last = key; const c = cv.getContext('2d'), ink = night > .4 ? '#ffb35c' : '#f4efe2'; c.fillStyle = '#08090b'; c.fillRect(0, 0, 320, 128); c.lineWidth = 9; c.lineCap = 'butt';
      const arc = (x, v, red) => { c.strokeStyle = '#2b2e35'; c.beginPath(); c.arc(x, 74, 46, Math.PI * .8, Math.PI * 2.2); c.stroke(); c.strokeStyle = red && v > .88 ? '#ff4a2e' : ink; c.beginPath(); c.arc(x, 74, 46, Math.PI * .8, Math.PI * (.8 + 1.4 * Math.min(1, Math.max(.001, v)))); c.stroke(); };
      arc(68, kmh / (spec.dial || 200)); arc(252, rpm, true); c.fillStyle = ink; c.textAlign = 'center'; c.font = '700 40px sans-serif'; c.fillText(kmh | 0, 68, 86); c.fillText(gear, 252, 88); c.font = '600 15px sans-serif'; c.fillText('km/h', 68, 108); c.fillText('gear', 252, 108); c.fillStyle = hp < 30 ? '#ff4a2e' : hp < 55 ? '#ffb648' : '#59c27a'; c.fillRect(134, 104, 52 * hp / 100, 8); if (hp < 55) { c.font = '700 26px sans-serif'; c.fillText('!', 160, 92); } tex.needsUpdate = true; } };
}
