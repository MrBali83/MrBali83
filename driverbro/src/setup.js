// How each car drives and sounds. The fields are explained in engine/vehicle.js and engine/motor.js.
// Tyres: what each kind is good at, against a normal touring tyre
const SPORT = { road: 1.03, deck: 1.03, wroad: .97, sand: .94, wet: .95, mud: .86, snow: .80 }, KNOBBY = { road: .96, deck: .97, wroad: .97, sand: 1.05, gravel: 1.06, mud: 1.22, damp: 1.10, snow: 1.24 }, LORRY = { road: .98, wroad: .97, sand: 1.04, gravel: 1.05, mud: 1.20, damp: 1.10, snow: 1.18 }, OLD = { wroad: .92, mud: .96, snow: .94 };
export const SETUP = {
  nomad: { m: .85, soft: 1.1, br: .8, rg: 1.08, ff: .60, hc: .52, h: 1.4, sag: .13, z: .34, mu: 1.42, lat: .62, drive: 'f', gears: 4, lock: 0, pk: .62, abs: 0, tc: 0, esc: 0, steer: 5, on: OLD },
  astra: { m: 1.2, br: 1.05, rg: 1.12, ff: .61, hc: .54, h: 1.46, sag: .12, z: .42, mu: 1.58, lat: .42, drive: 'f', gears: 5, lock: .1, pk: .66, abs: 1, tc: 1, esc: 1, steer: 6 },
  zafira: { m: 1.45, br: .98, rg: 1.14, ff: .58, hc: .64, h: 1.68, sag: .14, z: .40, mu: 1.60, lat: .62, drive: 'f', gears: 5, lock: .1, pk: .6, abs: 1, tc: 1, esc: 1, steer: 5.4 },
  leon: { m: 1.3, br: 1.28, rg: 1.02, ff: .61, hc: .48, h: 1.42, sag: .095, z: .52, mu: 1.70, lat: .30, drive: 'f', gears: 7, lock: .5, pk: .70, turbo: 1, abs: 1, tc: 1, esc: 1, steer: 7.2, on: SPORT },
  bmw: { m: 1.4, br: 1.12, rg: .99, ff: .50, hc: .50, h: 1.42, sag: .12, z: .44, mu: 1.52, lat: .36, drive: 'r', gears: 5, lock: .35, pk: .68, abs: 1, tc: 0, esc: 0, steer: 7, drift: 1, on: SPORT },
  mazda: { m: 1.18, soft: 1.05, br: 1.2, rg: 1.07, ff: .60, hc: .47, h: 1.36, sag: .09, z: .55, mu: 1.66, lat: .30, drive: 'f', gears: 5, lock: .5, pk: .72, turbo: 1, abs: 1, tc: 0, esc: 0, steer: 7, on: SPORT },
  scorpion: { m: .68, soft: .35, br: .85, rg: 1.0, ff: .42, hc: .50, h: 1.6, sag: .24, z: .36, mu: 1.50, lat: .40, drive: 'r', gears: 4, lock: .8, pk: .75, abs: 0, tc: 0, esc: 0, steer: 7, drift: .5, on: KNOBBY },
  sprinter: { m: 3.1, soft: .5, br: .92, rg: 1.08, ff: .50, hc: .74, h: 3.0, sag: .19, z: .42, mu: 1.52, lat: .36, drive: '4', gears: 7, lock: .5, pk: .55, abs: 1, tc: 1, esc: 1, steer: 4.4, on: KNOBBY },
  atlas: { m: 2.45, soft: .55, br: 1.02, rg: 1.05, ff: .52, hc: .78, h: 1.95, sag: .19, z: .40, mu: 1.72, lat: .40, drive: '4', gears: 7, lock: .6, pk: .55, abs: 1, tc: 1, esc: 1, steer: 5, on: KNOBBY },
  hauler: { m: 11.5, soft: .4, br: .74, rg: 1.1, ff: .35, hc: 1.35, h: 3.4, sag: .20, z: .46, mu: 1.45, lat: .30, drive: '4', gears: 8, lock: .8, pk: .42, abs: 1, tc: 1, esc: 1, steer: 3.4, on: LORRY },
  // the HX2 on four driven axles, the first two steer: heavier, slower, and nothing holds it up off the road
  hxcrane: { m: 17, soft: .32, br: .74, rg: 1.1, ff: .5, hc: 1.38, h: 3.5, sag: .21, z: .48, mu: 1.48, lat: .30, drive: '4', gears: 8, lock: .9, pk: .42, abs: 1, tc: 1, esc: 1, steer: 3.2, on: LORRY },
  hxcargo: { m: 14, soft: .32, br: .76, rg: 1.1, ff: .5, hc: 1.34, h: 3.5, sag: .21, z: .47, mu: 1.48, lat: .30, drive: '4', gears: 8, lock: .9, pk: .42, abs: 1, tc: 1, esc: 1, steer: 3.3, on: LORRY },
};
// other tyres from the workshop (look.y): the grip on every surface and how much loose ground slows the car down. 0 = what the car comes with
const SHOES = [null, [{ ...SPORT, road: 1.04, deck: 1.04, wroad: 1.02 }, 1.12], [{ road: .99, wroad: 1, sand: 1.03, gravel: 1.04, mud: 1.10, damp: 1.06, snow: 1.14 }, .78], [{ ...KNOBBY, road: .93, deck: .94, wroad: .94, sand: 1.08, mud: 1.30, snow: 1.30 }, .55]];
export const shod = (spec, y) => { const s = SHOES[y]; return s ? { ...spec, phys: { ...spec.phys, on: s[0], soft: (spec.phys.soft > .6 || !spec.phys.soft ? 1 : .8) * s[1] } } : spec; };
export const DIESEL = ['astra', 'zafira', 'sprinter']; // small cars with a diesel engine: no nitro
export const isTruck = id => id === 'hauler' || id === 'hxcrane' || id === 'hxcargo'; // big trucks: air brakes, a high cab, the reversing beep
export const ENG = {
  // small worn four, thin and raspy: a real one sends most of its full throttle sound out between 1 and 3 kHz
  nomad: { cyl: 4, squeal: 1.12, idle: 880, red: 6000, res: [118, 400, 1350], g: [1, .86, .95, .8], grit: .8, vol: .8, body: [1700, 7], open: 900, air: 1.6, tone: [-3, 1, -5, -1, -1, 5, 5] },
  // the two Opels have the 2.0 DTI: low revs, a dull knock at idle, hardly any whistle
  astra: { cyl: 4, squeal: 1.04, idle: 800, red: 4700, res: [84, 205, 560], g: [1, .92, .97, .9], grit: .36, clat: .85, knock: 900, vol: .82, open: 700, body: [480, 5], tone: [-5, -1, -1, 0, 1, 2, 3] },
  zafira: { cyl: 4, idle: 780, red: 4600, res: [80, 196, 530], g: [1, .9, .97, .88], grit: .38, clat: .9, knock: 860, vol: .80, open: 640, body: [430, 5], tone: [-4, 0, -1, 0, 1, 1, 2] },
  // two litre turbo with a sports exhaust, matched to a recording by measurement: full between 300 and 900 Hz, little above, so it growls and does not hiss
  leon: { cyl: 4, squeal: 1.0, idle: 850, red: 6500, res: [76, 325, 620], g: [1, .93, .98, .9], grit: .45, vol: .78, sat: 1.6, open: 800, body: [540, 4], pop: .7, tone: [2, -2, 5, 3, 2, 0, -3] },
  // four-cylinder van diesel: deeper than the Opels, a soft knock behind a long bonnet
  sprinter: { cyl: 4, squeal: .9, idle: 740, red: 4400, res: [72, 170, 430], g: [1.05, .9, .98, .86], grit: .36, clat: .95, knock: 760, vol: .82, open: 620, body: [360, 5], tone: [-4, 1, 1, 1, 1, 0, 0] },
  // straight six: even, silky, singing towards the red line
  bmw: { cyl: 6, squeal: .97, idle: 720, red: 6700, res: [112, 330, 980], g: [1, .97, .98, 1, .96, .98], grit: .34, vol: .92, ring: 1.0, body: [680, 4], tone: [2, 0, -2, 0, -1, 1, 2] },
  // tuned four with a sports exhaust and a turbo: hard, bright, crackles when the gas is let go
  mazda: { cyl: 4, squeal: 1.08, idle: 950, red: 7400, res: [96, 290, 860], g: [1, .8, .97, .76], grit: .8, vol: .92, turbo: .6, ring: 1.15, sat: 1.9, open: 1000, body: [1150, 6], air: 1.6, odd: .6, pop: 1, tone: [-4, 4, 1, -3, 0, 3, 1] },
  scorpion: { cyl: 4, squeal: .92, idle: 920, red: 5600, res: [104, 275, 760], g: [1, .55, .9, .62], off: [0, .12, 0, .16], grit: .7, vol: 1, open: 650, pop: .5 },
  // big petrol V8 with the uneven beat of its two banks, like an American muscle car
  atlas: { cyl: 8, squeal: .86, idle: 620, red: 6400, res: [74, 158, 345], g: [1.1, .5, .8, 1.15, .45, 1, .5, .85], off: [0, .3, 0, -.12, .32, 0, .26, -.1], grit: .22, vol: 1.05, ring: 1.5, sat: 2.2, open: 650, body: [260, 6], pop: .6 },
  // big slow V8 diesel like a Mercedes Actros: slow uneven beat of the whole engine about ten times a second, a heavy low knock, and overtones between 140 and 500 Hz that make it deep on a phone speaker too
  hauler: { cyl: 8, squeal: .72, idle: 560, red: 2000, res: [68, 142, 300], g: [1.1, .62, .86, 1.12, .55, 1, .66, .9], off: [0, .16, 0, -.08, .18, 0, .14, -.06], grit: .9, clat: 1.5, knock: 460, vol: .72, turbo: .3, heavy: 1, ring: 1.9, sat: 2.4, open: 1500, body: [190, 7], air: 1, odd: .6, tone: [-6, 2, 4, 5, 6, 3, 0] },
};
// The HX2 has a big straight six diesel: the same heavy voice, but an even beat and a harder knock
for (const [id, vol] of [['hxcrane', .74], ['hxcargo', .72]]) ENG[id] = { ...ENG.hauler, cyl: 6, idle: 580, red: 2100, res: [76, 156, 320], g: [1.08, .74, .92, 1.05, .78, .95], off: [0, .05, 0, -.03, .06, 0], odd: .35, knock: 520, vol };
// The horn of each car, see honk() in engine/sound.js
export const CRUISE = ['sprinter', 'atlas', 'hauler', 'hxcrane', 'hxcargo']; // cars with cruise control
// how a car is started: 'key', 'button' (start/stop button) or 'both' (key first, then the button). Imported cars go by their year
const START = { leon: 'button', sprinter: 'button', atlas: 'button', hauler: 'both', hxcrane: 'both', hxcargo: 'both' }, BUTTONS = 2010;
// the look of each car's ignition lock and key, see engine/locks.js. An imported car has a plain one
const LOCK = { nomad: 'plate', mazda: 'collar', bmw: 'diamond', astra: 'twin', zafira: 'slim', scorpion: 'bare', hauler: 'truck', hxcrane: 'lever', hxcargo: 'lever' };
export const lockOf = c => LOCK[c.id] || 'plain';
export const startOf = c => START[c.id] || (c.own && c.own.b !== 'digger' && (c.own.f === 'electric' || c.own.y >= BUTTONS) ? 'button' : 'key');
export const HORN = {
  nomad: { f: [420], vol: .10, cut: 2600 }, astra: { f: [400, 500], vol: .13, cut: 3000 }, zafira: { f: [370, 466], vol: .13, cut: 2800 }, leon: { f: [405, 505], vol: .13, cut: 3200 }, bmw: { f: [415, 520], vol: .14, cut: 3400 }, mazda: { f: [440, 554], vol: .14, cut: 3800 },
  sprinter: { f: [345, 430], vol: .15, cut: 2600 }, scorpion: { f: [310, 330], vol: .13, cut: 2400 }, atlas: { f: [330, 415], vol: .16, cut: 2600 }, hauler: { f: [139, 175, 208], vol: .34, cut: 1500, air: 1 },
};
HORN.hxcrane = HORN.hxcargo = { f: [123, 156, 185], vol: .34, cut: 1500, air: 1 };
// Tuning parts: name, bit, what they add to the power, and what you notice. They come on top of the real figures.
export const TUNE = [['Air intake', 1, .05, 'Breathes and hisses'], ['Muffler delete', 2, .06, 'Loud, open exhaust'], ['ECU tuning', 4, .12, 'Sharper engine'], ['Turbo', 8, .25, 'Whistles and pushes'], ['Bigger injectors', 16, .15, 'A stronger pump, much more fuel'], ['Built engine', 32, .20, 'Forged pistons and rods, for the full power']];
// The parts make up five stages: 1 = intake and muffler, 2 = with the ECU, 3 = with the turbo, 4 = with the injectors, 5 = with the built engine. A full stage also changes how the car drives.
export const STAGES = [['Stock', 0, 'As it left the factory'], ['Stage 1', 3, 'Breathes freely: more power, quicker steering'], ['Stage 2', 7, 'Lower and stiffer, stronger brakes, sports tyres'], ['Stage 3', 15, 'Race brakes and tyres, limited slip, no traction control: the wheels spin and the tail comes round'], ['Stage 4', 31, 'More fuel, more power, bigger brakes. Hard to hold on sand'], ['Stage 5', 63, 'Everything there is. Twice the power, and it drinks like it']];
export const stageOf = t => STAGES.reduce((a, [, b], i) => (t & b) === b ? i : a, 0);
// wild: how easily full gas breaks the driven wheels loose
const KIT = [null, { steer: 1.10 }, { steer: 1.18, br: 1.16, sag: .90, z: 1.10, lat: .85, mu: 1.04, soft: .95, wild: .35 }, { steer: 1.28, br: 1.32, sag: .82, z: 1.18, lat: .72, mu: 1.08, soft: .92, rg: .95, wild: 1 }, { steer: 1.32, br: 1.42, sag: .80, z: 1.20, lat: .68, mu: 1.11, soft: .91, rg: .94, wild: 1.12 }, { steer: 1.36, br: 1.52, sag: .78, z: 1.22, lat: .64, mu: 1.14, soft: .90, rg: .93, wild: 1.22 }];
function kit(phys, t) { const s = stageOf(t), k = KIT[s], p = { ...phys }; if (k) for (const n in k) p[n] = (p[n] ?? 1) * k[n]; if (s >= 3) { p.lock = Math.max(p.lock, .6); p.tc = p.esc = 0; p.aero = Math.max(p.aero || 0, .15 + .06 * (s - 3)); } return p; }
const plus = t => TUNE.reduce((a, [, b, p]) => a * (t & b ? 1 + p : 1), 1);
export function tuned(spec, t) { // the same car with its parts: more pull, a higher top speed and another sound
  if (!t) return spec; const k = plus(t), v = Math.cbrt(k), e = { ...spec.motor }; if (t & 1) { e.grit = Math.min(.8, e.grit * 1.35); e.open = (e.open || 420) + 180; } if (t & 2) { e.vol *= 1.3; e.sat = (e.sat || 1) * 1.6; e.ring = (e.ring || 1) * 1.15; e.open = (e.open || 420) + 450; e.pop = Math.max(e.pop || 0, e.clat ? 0 : .8); if (e.cyl === 4 && !e.clat && !e.turbo) { const q = e.tone || []; e.vol *= .64; e.open -= 250; e.tone = [5, 5, 6, 0, -4, -5, -5].map((v, i) => v + (q[i] || 0) * .5); } } /* an open four-cylinder drones low, it does not get sharper */ if (t & 4) { e.pop = e.clat ? 0 : Math.min(1.2, (e.pop || 0) + .35); } if (t & 8) e.turbo = (e.turbo || 0) + 1; if (t & 32) e.sat = (e.sat || 1) * 1.2; // fuller, not louder
  return { ...spec, thirst: 1 + .85 * (k - 1), phys: kit(spec.phys, t), stage: stageOf(t), vmax: spec.vmax * v, acc: spec.acc * k, hp: Math.round(spec.hp * k), motor: e, sound: spec.id + t, stats: [Math.min(1, spec.stats[0] * v), Math.min(1, spec.stats[1] * k), Math.min(1, spec.stats[2] * (1 + .05 * Math.max(0, stageOf(t) - 1)))] };
}
