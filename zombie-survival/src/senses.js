// What the dead notice. They see the car when nothing stands between, they hear the engine, shots, the horn and falling walls, and they tell the ones beside them.
// Whoever notices nothing strolls about, on the whole towards the noise of the player: so every wave still arrives, only later.
export const EYES = 30, KEEP = { eyes: 7, ears: 4, din: 8 }, CROWD = 7, DULL = .55; // metres; seconds it goes on looking for you; how far a neighbour is told; speed of the ones that know nothing
export const loud = (v, off, nitro) => off ? 3 : 14 + v * 1.7 + (nitro ? 12 : 0); // metres: how far the car is heard, standing and at speed
export const SHOT = 48, CRASH = 55;
const dins = [], MOST = 12;
export function din(x, z, r, t) { dins.push({ x, z, r, t }); if (dins.length > MOST) dins.shift(); }
export const hush = () => { dins.length = 0; };
export function notice(z, d, dt, t, ears) { // true while it knows where to go for the car. z.dinX: a noise somewhere else that it goes to look at
  z.mem = Math.max(0, z.mem - dt); if (z.look && d < EYES) z.mem = Math.max(z.mem, KEEP.eyes); else if (d < ears) z.mem = Math.max(z.mem, KEEP.ears);
  for (const n of dins) if (n.t > z.dinAt && Math.hypot(n.x - z.x, n.z - z.z) < n.r) { z.dinAt = n.t; z.dinT = KEEP.din; z.dinX = n.x; z.dinZ = n.z; }
  z.dinT = Math.max(0, z.dinT - dt); return z.mem > 0;
}
export function tell(z, dead) { if (z.mem < 3) return; for (const o of dead) if (o !== z && o.life > 0 && o.mem < 2 && !o.far && Math.abs(o.x - z.x) < CROWD && Math.abs(o.z - z.z) < CROWD) o.mem = 2.5; } // told is less than seen: the news dies out after a few
