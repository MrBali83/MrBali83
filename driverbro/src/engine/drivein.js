import * as THREE from 'three';
import { rollIn, shutter } from './sound.js';
// Driving into a building as one shot: the car rolls up outside, the doors open, it drives in, the camera goes in behind it and ends where the game's own camera is.
// Only times and paths are in here. The building, its doors and what is around it belong to the game. Everything is in the building's own space: the car ends at 0,0,0 and faces +x, the gate is at x = -hx.
const mid = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); }, slow = u => 1 - (1 - u) * (1 - u);
export const TIMES = { stop: 1.3, open: [.5, 1.6], go: [1.4, 3.7], shut: [3.7, 4.4], end: 4.5 }; // seconds
const LOOK = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), T = new THREE.Vector3(), P2 = new THREE.Vector3(), Q = new THREE.Quaternion();
export class DriveIn {
  constructor() { this.t = 99; this.done = null; this.hx = 8; this.half = 2; }
  // hx: how far the gate is from where the car ends, half: half the length of the car
  start(hx, half) { this.hx = hx; this.half = half; this.t = 0; rollIn(TIMES.stop); }
  get on() { return this.t < TIMES.end; }
  skip() { if (this.on) { this.t = 99; if (this.done) this.done(); } }
  tick(dt) { if (!this.on) return; const a = this.t, b = this.t += dt, at = s => a < s && b >= s; if (at(TIMES.open[0])) shutter(TIMES.open[1] - TIMES.open[0]); if (at(TIMES.go[0])) rollIn(TIMES.go[1] - TIMES.go[0]); if (at(TIMES.shut[0])) shutter(TIMES.shut[1] - TIMES.shut[0]); if (b >= TIMES.end && this.done) this.done(); }
  get x() { if (!this.on) return 0; const wait = -this.hx - this.half - 3.2, up = 7 * (1 - slow(Math.min(1, this.t / TIMES.stop))); return wait * (1 - mid(...TIMES.go, this.t)) - up; } // where the car is
  get door() { return this.on ? mid(...TIMES.open, this.t) * (1 - mid(...TIMES.shut, this.t)) : 0; } // 1 open, 0 shut
  get outside() { return this.on ? 1 - mid(2, 3.3, this.t) : 0; } // for the light
  // moves the camera, which is given in the building's space and stands where the shot shall end
  view(pos, quat, tall) { if (!this.on) return; const t = this.t, x = this.x, s = pos.z < 0 ? -1 : 1, far = tall ? 1.55 : 1, a = mid(.9, 2.3, t), b = mid(3, TIMES.end, t);
    P.set(-this.hx - (this.half * 2 + 13.5 - t * 1.6) * far, 3 * (tall ? 1.15 : 1), s * (8 - t * .9)); T.set(tall ? x + this.half * 1.5 : -this.hx - 4.5 + t, 1.9, 0); P2.set(x - this.half - (tall ? 7 : 4.4), 2.5, s * (tall ? .5 : 1.1)); P.lerp(P2, a); P2.set(x + this.half * .6, 1.35, 0); T.lerp(P2, a);
    P.lerp(pos, b); P.z += s * Math.sin(b * Math.PI) * 1.6; LOOK.lookAt(P, T, UP); Q.setFromRotationMatrix(LOOK); quat.copy(Q.slerp(quat, b)); pos.copy(P); }
}
