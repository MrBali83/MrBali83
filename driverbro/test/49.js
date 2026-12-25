// 5.4: rear-wheel drive slides, the handbrake, tyres, wet ground and landings, on a flat test field without the game
const assert = require('assert'), path = require('path'), { buildSync } = require('esbuild'), fs = require('fs'), os = require('os');
const src = n => JSON.stringify(path.join(__dirname, '..', 'src', n)), out = path.join(os.tmpdir(), 'phys49.cjs');
buildSync({ stdin: { contents: `export { Vehicle } from ${src('engine/vehicle.js')}; export { SETUP } from ${src('setup.js')};`, resolveDir: path.join(__dirname, '..') }, bundle: true, platform: 'node', format: 'cjs', outfile: out, logLevel: 'error' });
const { Vehicle, SETUP } = require(out); fs.unlinkSync(out);
const H = 1 / 120, deg = 180 / Math.PI, speed = c => Math.hypot(c.vx, c.vz), beta = c => Math.atan2(c.v.dot(c.R), Math.max(.5, c.v.dot(c.F))) * deg;
const make = (id, s, v0 = 0) => { const big = SETUP[id].m > 5, c = new Vehicle({ ground: (x, z, y, o) => Object.assign(o, { y: 0, nx: 0, ny: 1, nz: 0, s }), height: () => 0, wall: () => null, cols: () => [], smash() {} }); c.setup({ vmax: 40, acc: big ? 7 : 12, first: .08, turn: 2.8, phys: SETUP[id] }, { wheels: big ? [[3, .6, 1.1, .6], [-1.2, .6, 1.1, .6], [-2.6, .6, 1.1, .6]] : [[1.35, .35, .8, .35], [-1.35, .35, .8, .35]], x0: big ? -4 : -2.2, x1: big ? 4 : 2.2, hw: big ? 1.3 : .92 }); c.y = .05; run(c, 1, {}); c.v.set(v0, 0, 0); for (const w of c.wheels) w.u = v0; return c; };
function run(c, t, f, each) { for (let i = 0; i < t / H; i++) { const q = typeof f === 'function' ? f(i * H) : f; c.manual(H, { gas: 0, brake: 0, steer: 0, ...q }); c.step(H); if (each) each(i * H); } }
// the tail comes round step by step, not at once, stays below a spin, the front wheels steer against it, and it is caught quickly
for (const s of ['road', 'wroad', 'sand']) {
  const c = make('bmw', s, 24), b = []; let counter = 0; run(c, 2, { gas: 1, steer: 1 }, () => { b.push(-beta(c)); if (c.steer < -.03) counter += H; }); const most = Math.max(...b), at = v => b.findIndex(x => x > v) * H; console.log('bmw', s, most.toFixed(0), 'deg, 5 to 20 deg in', (at(20) - at(5)).toFixed(2), 's, steers against it', counter.toFixed(1), 's');
  assert(most > 20 && most < 60 && at(20) - at(5) > .1 && counter > .4, 'a drift on ' + s); let t = 0; const d = make('bmw', s, 24); run(d, 1.2, { gas: 1, steer: 1 }); while (Math.abs(beta(d)) > 5 && t < 3) { run(d, H, {}); t += H; } assert(t < 1.2, 'caught in ' + t.toFixed(2));
  const a = make('astra', s, 24); let m = 0; run(a, 2, { gas: 1, steer: 1 }, () => { m = Math.max(m, -beta(a)); }); assert(m < most * .5, 'front-wheel drive keeps its tail ' + m);
  const e = make('bmw', s, 24); run(e, 1.5, { gas: .4, steer: .5 }); assert(-beta(e) < 12, 'little gas: no slide'); const g = make('bmw', s); run(g, 3, { gas: 1 }); assert(Math.abs(beta(g)) < 2 && Math.abs(g.a) < .05, 'straight start stays straight');
}
// the handbrake brings the tail round in every car
for (const id of ['nomad', 'astra', 'zafira', 'leon', 'bmw', 'mazda', 'scorpion']) { const q = [0, 1].map(lever => { const c = make(id, 'road', 18); let m = 0; run(c, .8, { lever, steer: .8 }, () => { m = Math.max(m, -beta(c)); }); return m; }); console.log('handbrake', id, q.map(x => x.toFixed(0)).join(' to ')); assert(q[1] > q[0] + 4, id); }
// stopping from the same speed: dry, wet, mud, snow, each longer than the last
const stop = (id, s) => { const c = make(id, s, 20), x = c.x; let t = 0; while (speed(c) > .9 && t < 8) { run(c, H, { brake: 1 }); t += H; } return c.x - x; };
for (const id of ['nomad', 'bmw', 'atlas', 'hauler']) { const d = ['road', 'wroad', 'snow'].map(s => stop(id, s)); console.log('stop', id, d.map(x => x.toFixed(1)).join()); assert(d[1] > d[0] * 1.05 && d[2] > d[1] * 1.05, id); }
assert(stop('bmw', 'snow') / stop('bmw', 'road') > stop('atlas', 'snow') / stop('atlas', 'road') * 1.1, 'sports tyres are lost on snow, off-road tyres are not');
// a hard landing: down, up a little, still. It must not throw the car back up
for (const id of Object.keys(SETUP)) { const c = make(id, 'road'), y0 = c.y; c.y = y0 + 1.5; let low = false, up = 0; run(c, 2.5, {}, () => { if (c.y < y0) low = true; if (low) up = Math.max(up, c.y - y0); }); assert(low && up < .25 && Math.abs(c.y - y0) < .05, id + ' jumps back ' + up.toFixed(2)); }
// a game may pass its pads as they are: the id of the finger on the wheel (pads.hand) is no handbrake, and no lever goes past its end
for (const x of [{ hand: 300 }, { lever: 300 }, { lever: -5 }]) for (const id of ['hauler', 'atlas', 'bmw']) { const c = make(id, 'sand', 6); let top = 0, v = 0; run(c, 6, { gas: 1, steer: .4, ...x }, () => { top = Math.max(top, c.y); v = Math.max(v, Math.hypot(c.vx, c.vz)); }); assert(top < .5 && v < 16 && c.slide <= 1, id + ' flies ' + JSON.stringify(x) + ' ' + top + ' ' + v); }
console.log('49 ok');
