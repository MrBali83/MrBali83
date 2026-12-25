// Fuel and heat. The rules are DriverBro's: gas makes the engine drink, a damaged one drinks more, and a holed radiator overheats. Only the pace differs, because a level here lasts five minutes.
import { LOW } from 'driverbro/fuel.js';
export { LOW };
export const CAN = .35, HOT = 1; // share of the tank in one can; the temperature at which the engine suffers
const IDLE = 1 / 1500, GAS = 1 / 260, CRAWL = 3; // share of a tank per second standing still, and more with full gas; m/s on the last fumes
const THIRST = { nomad: .85, astra: .9, zafira: 1, leon: 1, bmw: 1.05, mazda: 1.05, atlas: 1.15, hauler: 1.2, hxcrane: 1.25, hxcargo: 1.2 };
export const isEV = ride => !!ride.own && ride.own.f === 'electric';
export const burn = (ride, thr, dt, hurt = 0) => (IDLE + GAS * Math.min(1, Math.abs(thr))) * (THIRST[ride.id] || 1) * (ride.thirst || 1) * (1 + .4 * hurt) * dt;
export const fill = (ride, dt) => dt * (isEV(ride) ? .12 : .22); // DriverBro's pump; its charger, a little faster
export const starved = (fuel, v) => fuel <= 0 && v > CRAWL; // an empty car still creeps, so it is in danger but never helpless
