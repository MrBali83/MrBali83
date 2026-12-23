// How each car drives and sounds. The fields are explained in engine/vehicle.js and engine/motor.js.
export const SETUP = {
  nomad: { m: .85, soft: 1.1, br: .8, rg: 1.08, ff: .60, hc: .52, h: 1.4, sag: .13, z: .34, mu: 1.42, lat: .50, drive: 'f', gears: 4, lock: 0, pk: .62, abs: 0, tc: 0, esc: 0, steer: 5 },
  astra: { m: 1.2, br: 1.05, rg: 1.12, ff: .61, hc: .54, h: 1.46, sag: .12, z: .42, mu: 1.58, lat: .42, drive: 'f', gears: 5, lock: .1, pk: .66, abs: 1, tc: 1, esc: 1, steer: 6 },
  zafira: { m: 1.45, br: .98, rg: 1.14, ff: .58, hc: .64, h: 1.68, sag: .14, z: .40, mu: 1.60, lat: .52, drive: 'f', gears: 5, lock: .1, pk: .6, abs: 1, tc: 1, esc: 1, steer: 5.4 },
  bmw: { m: 1.4, br: 1.12, rg: .99, ff: .50, hc: .50, h: 1.42, sag: .12, z: .44, mu: 1.52, lat: .36, drive: 'r', gears: 5, lock: .35, pk: .68, abs: 1, tc: 0, esc: 0, steer: 7 },
  mazda: { m: 1.18, soft: 1.05, br: 1.2, rg: 1.07, ff: .60, hc: .47, h: 1.36, sag: .09, z: .55, mu: 1.66, lat: .30, drive: 'f', gears: 5, lock: .5, pk: .72, turbo: 1, abs: 1, tc: 0, esc: 0, steer: 7 },
  scorpion: { m: .68, soft: .35, br: .85, rg: 1.0, ff: .42, hc: .50, h: 1.6, sag: .24, z: .36, mu: 1.50, lat: .40, drive: 'r', gears: 4, lock: .8, pk: .75, abs: 0, tc: 0, esc: 0, steer: 7 },
  atlas: { m: 2.45, soft: .55, br: 1.02, rg: 1.05, ff: .52, hc: .78, h: 1.95, sag: .19, z: .40, mu: 1.72, lat: .40, drive: '4', gears: 7, lock: .6, pk: .55, abs: 1, tc: 1, esc: 1, steer: 5 },
  hauler: { m: 11.5, soft: .4, br: .74, rg: 1.1, ff: .35, hc: 1.35, h: 3.4, sag: .20, z: .46, mu: 1.45, lat: .30, drive: '4', gears: 8, lock: .8, pk: .42, abs: 1, tc: 1, esc: 1, steer: 3.4 },
};
export const ENG = {
  nomad: { cyl: 4, idle: 880, red: 6000, res: [118, 310, 900], g: [1, .86, .95, .8], grit: .5, vol: .95 },
  astra: { cyl: 4, idle: 800, red: 6300, res: [92, 240, 640], g: [1, .94, .98, .92], grit: .24, vol: .8 },
  zafira: { cyl: 4, idle: 780, red: 6200, res: [84, 210, 560], g: [1, .92, .97, .9], grit: .28, vol: .8 },
  bmw: { cyl: 6, idle: 720, red: 6700, res: [112, 330, 980], g: [1, .96, .98, 1, .95, .97], grit: .16, vol: .9 },
  mazda: { cyl: 4, idle: 950, red: 7400, res: [74, 190, 520], g: [1, .82, .96, .78], grit: .5, vol: 1.05, turbo: 1 },
  scorpion: { cyl: 4, idle: 920, red: 5600, res: [104, 275, 760], g: [1, .55, .9, .62], grit: .7, vol: 1 },
  atlas: { cyl: 8, idle: 620, red: 6400, res: [66, 165, 430], g: [1, .62, .9, 1.05, .6, 1, .7, .85], grit: .25, vol: 1 },
  hauler: { cyl: 6, idle: 560, red: 2300, res: [58, 140, 390], g: [1, .9, .95, 1, .88, .94], grit: .35, clat: 1, vol: 1.15, turbo: 1, heavy: 1 },
};
