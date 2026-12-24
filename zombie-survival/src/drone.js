// The free camera while the car stands in the shut gas station: fingers turn it, it stays where it was put, and it goes from close up to high above.
export const NEAR = 5, FAR = 85, LOW = .06, HIGH = 1.5;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export class Drone {
  constructor() { this.on = false; this.yaw = this.toYaw = this.pitch = this.toPitch = this.toDist = this.dist = this.floor = 0; }
  begin(cam, x, y, z) { // from exactly where the camera is now, so nothing jumps
    const a = cam.x - x, b = cam.y - y, c = cam.z - z; this.on = true; this.floor = -1e3; this.dist = this.toDist = clamp(Math.hypot(a, b, c), NEAR, FAR); this.yaw = this.toYaw = Math.atan2(c, a); this.pitch = this.toPitch = clamp(Math.atan2(b, Math.hypot(a, c)), LOW, HIGH);
  }
  turn(yaw, pitch) { this.toYaw += yaw; this.toPitch = clamp(this.toPitch + pitch, LOW, HIGH); }
  zoom(r) { this.toDist = clamp(this.toDist * r, NEAR, FAR); }
  place(eye, x, y, z, dt, under) { // under(x, z): the lowest the camera may be there, over ground and roofs
    const k = 1 - Math.exp(-dt * 14); this.yaw += (this.toYaw - this.yaw) * k; this.pitch += (this.toPitch - this.pitch) * k; this.dist += (this.toDist - this.dist) * k;
    const c = Math.cos(this.pitch) * this.dist; eye.set(x + Math.cos(this.yaw) * c, y + Math.sin(this.pitch) * this.dist, z + Math.sin(this.yaw) * c);
    const f = under(eye.x, eye.z); this.floor = this.floor < -900 ? Math.min(f, eye.y) : this.floor + (f - this.floor) * (1 - Math.exp(-dt * 6)); eye.y = Math.max(eye.y, this.floor);
  }
}
