// Cars the player imports. A short record of real figures becomes a shape, a way of driving and a sound:
// { n name, y year, b body, f fuel, hp, kg, top km/h, acc 0 to 100 in s, cyl, d driven wheels, g gears, l w h wb in mm, c colour, e list of what is only estimated }
import * as THREE from 'three';
import { box, cyl, rod, skin, shell, prism } from './engine/geo.js';
import { pod, tag } from './house.js';
import { CARS, BUILD, STOCK, KEYS, TIPS, onEnd, onSide, plateNo } from './cars.js';
import { CUT, SILL } from './body.js';
import { SETUP, ENG, HORN } from './setup.js';
import { TANK } from './fuel.js';
import { INNER } from './inside.js';
import { sameWheel } from './wheels.js';
import { EYES } from './cockpit.js';
import { Vehicle } from './engine/vehicle.js';

export const SLOTS = ['own1', 'own2'], KMH = 3.6 * 1.4;
// name, usual length, width, height, wheelbase in mm, weight, wheel radius in m, steering wheel, air drag
export const BODIES = {
  hatch: ['Hatchback', 4150, 1740, 1460, 2560, 1200, .312, 'astra', .66], saloon: ['Saloon', 4600, 1790, 1440, 2700, 1450, .322, 'bmw', .64], estate: ['Estate', 4680, 1780, 1470, 2710, 1520, .322, 'zafira', .67], coupe: ['Coupe', 4450, 1800, 1350, 2620, 1400, .330, 'mazda', .60],
  suv: ['SUV', 4600, 1870, 1690, 2700, 1800, .365, 'atlas', .85], mpv: ['Minivan', 4500, 1800, 1660, 2720, 1550, .322, 'zafira', .78], pickup: ['Pickup', 5250, 1850, 1800, 3080, 2000, .380, 'atlas', 1.0], van: ['Van', 5500, 1990, 2400, 3300, 2100, .345, 'hauler', 1.5],
  bus: ['Bus', 12000, 2550, 3100, 6000, 11500, .50, 'hauler', 4.5], digger: ['Excavator', 6200, 2500, 3100, 2700, 15000, .55, 'hauler', 6],
};
export const FUELS = { petrol: 'Petrol', diesel: 'Diesel', hybrid: 'Hybrid', electric: 'Electric' };
const LIM = { hp: [15, 1600], kg: [450, 40000], top: [15, 420], acc: [1.9, 99], cyl: [0, 16], g: [1, 12], l: [2300, 15000], w: [1300, 2600], h: [1000, 4000], wb: [1500, 8000], y: [1930, 2035] };
const EST = ['kg', 'top', 'acc', 'cyl', 'd', 'g', 'l', 'w', 'h', 'wb', 'hp'];
// what is missing is estimated from the body, the power and the weight, and noted in `e`
export function complete(o) {
  const b = BODIES[o.b] ? o.b : 'saloon', B = BODIES[b], d = { ...o, b, f: FUELS[o.f] ? o.f : 'petrol' }, big = b === 'bus' || b === 'digger', e = new Set((o.e || []).filter(k => EST.includes(k))), set = (k, v) => { if (!Number.isFinite(+d[k]) || !+d[k] && k !== 'cyl' || d[k] === '' || d[k] == null) { d[k] = v; e.add(k); } d[k] = Math.min(LIM[k][1], Math.max(LIM[k][0], +d[k])); };
  set('y', 2010); e.delete('y'); set('l', B[1]); set('w', B[2]); set('h', B[3]); set('wb', d.l * B[4] / B[1]); set('kg', B[5] * (d.l / B[1]) ** 1.5); set('hp', big ? 280 : d.kg / 12.5); set('cyl', d.f === 'electric' ? 0 : big || d.hp > 230 ? 6 : 4); set('g', d.f === 'electric' ? 1 : big ? 6 : 5); d.wb = Math.min(d.wb, d.l - 900);
  if (!['f', 'r', '4'].includes(d.d)) { d.d = big || b === 'van' ? 'r' : b === 'suv' || b === 'pickup' ? '4' : b === 'coupe' && d.hp > 220 ? 'r' : 'f'; e.add('d'); }
  set('top', b === 'digger' ? 35 : b === 'bus' ? 105 : Math.min(d.f === 'electric' ? 210 : 330, .925 * 3.6 * Math.cbrt(d.hp * 735 * .85 / (.6 * B[8] * (d.w * d.h) / (B[2] * B[3])))));
  set('acc', d.top < 108 ? 60 : (d.kg / d.hp) ** .96 * (d.f === 'electric' ? .8 : 1));
  for (const k of ['hp', 'kg', 'top', 'cyl', 'g', 'l', 'w', 'h', 'wb', 'y']) d[k] = Math.round(d[k]); d.acc = Math.round(d.acc * 10) / 10;
  d.n = String(o.n || 'My car').replace(/[^\p{L}\p{N} .,'()\/+-]/gu, '').trim().slice(0, 28) || 'My car'; d.c = /^#[0-9a-f]{6}$/i.test(o.c) ? o.c.toLowerCase() : '#8d949a'; d.e = [...e];
  const r = {}; for (const k of ['n', 'y', 'b', 'f', 'hp', 'kg', 'top', 'acc', 'cyl', 'd', 'g', 'l', 'w', 'h', 'wb', 'c', 'e']) r[k] = d[k]; return r;
}
export const valid = o => o && typeof o === 'object' && typeof o.n === 'string' && BODIES[o.b] && Number.isFinite(o.hp) ? complete(o) : null;
export const hashOf = o => { let h = 5381; for (const c of JSON.stringify(o)) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };

/* ---------- shapes ---------- */
// The five road cars of the game are the patterns. Each is stretched to the real size, but round the wheels both ways alike, so they stay round.
const FRONT = { deck: [[.85, .96], [1.02, .94], [1.6, .875], [1.98, .80], [2.16, .725], [2.24, .62]], front: [[.635, .97], [.475, 1.375]], head: [[.345, .632], [.345, .735], [1, .825], [1, .665], [.66, .618]], headX: 1.80, cornerX: 1.90, headTop: .765 };
const LONG = { rub: 1, wide: 1, nose: 2.24, tail: -2.22, hw: .855, wx: [1.45, -1.27], wr: .325, lampY: .60, fog: 1, spokes: [7, .62], ...FRONT, deck: [[-2.22, .62], [-2.21, .88], [-2.17, .95], [-2.08, .985], [-1.6, .99], ...FRONT.deck],
  house: { top: [[-2.17, .955], [-2.10, 1.10], [-1.95, 1.32], [-1.84, 1.385], [-1.4, 1.43], [-.42, 1.45], [0, 1.44], [.20, 1.39], [1.04, .935]], wide: [[-2.17, .66], [-1.9, .745], [-1.4, .775], [.5, .775], [1.04, .69]], lid: [[-2.17, .55], [-1.7, .585], [0, .59], [1.04, .55]], H: 1.45, r: .065, bow: .05, front: FRONT.front, back: [[.585, 1.04], [.49, 1.335]], gate: [-1.93, .60, .97],
    side: [[[[.79, 1.0], [.17, 1.345], [-.195, 1.375], [-.17, 1.0]], 1], [[[-.275, 1.0], [-.295, 1.378], [-.86, 1.37], [-1.02, 1.10], [-.95, 1.0]], 2], [[[-1.12, 1.02], [-1.00, 1.362], [-1.60, 1.335], [-1.80, 1.21], [-1.86, 1.06], [-1.80, 1.02]]]], dark: [[[-.165, .985], [-.19, 1.385], [-.30, 1.385], [-.28, .985]]] },
  tailSide: [[-2.6, .70], [-2.6, 1.0], [-2.12, 1.0], [-2.02, .93], [-1.98, .70]], tailIn: .56, revY: [.775, .83], ambY: [.865, .925], doors: [[[.84, .93], [.80, .75], [.80, .30], [-.90, .30]], [[-.22, .98], [-.22, .30]], [[-1.04, .99], [-1.02, .78], [-.90, .50], [-.90, .30]]], handles: [-.08, -.88], mirror: .74, gap: [.66, .60, .97], plateY: .76, badgeY: .9, wiper: [[-2.17, 1.02, 0], [-2.13, 1.06, -.34]], aerial: -1.2, rack: [-1.62, .10, .54] };
const BED = { ...LONG, deck: [[-2.22, .62], [-2.21, .90], [-2.18, .985], [-1.6, 1.0], [-1.1, 1.0], ...FRONT.deck], house: { ...LONG.house, top: [[-1.22, .985], [-1.17, 1.20], [-1.10, 1.36], [-.98, 1.42], [-.42, 1.45], [0, 1.44], [.20, 1.39], [1.04, .935]], wide: [[-1.22, .74], [-.9, .775], [.5, .775], [1.04, .69]], lid: [[-1.22, .60], [0, .60], [1.04, .55]], back: [[.60, 1.07], [.50, 1.33]], gate: null, side: [LONG.house.side[0], [[[-.275, 1.0], [-.295, 1.378], [-.88, 1.365], [-1.0, 1.24], [-1.04, 1.0]], 2]] }, tailSide: [[-2.6, .66], [-2.6, .96], [-2.10, .96], [-2.10, .66]], tailIn: .66, revY: [.73, .785], ambY: [.86, .92], wiper: null, gap: [.66, .64, .97], plateY: .56, rack: [-.95, .10, .54] };
const CUTS = {
  estate: { door: [-.22, .80, .30, .965], back: [-1.03, -.22, .30, .965, -.90, .50, .78], hood: [1.04, 1.93, .72, 1.02], boot: [-9, -2.02, .56, 1.0], bf: [1.86, .50], br: [-1.90, .52], hatch: 1 },
  pickup: { door: [-.22, .80, .30, .965], back: [-1.06, -.22, .30, .965, -.90, .50, .78], hood: [1.04, 1.93, .72, 1.02], boot: [-9, -2.05, .64, 1.0], bf: [1.86, .50], br: [-1.90, .52] },
};
const PAT = { // pattern: builder, its options, whose panels, nose, tail, axles, wheel, half width, height, sill, exhaust
  hatch: { of: 'astra', N: 2.05, R: -2.03, wx: [1.31, -1.28], wr: .315, hw: .84, H: 1.43 }, saloon: { of: 'bmw', o: { trim: 0, wide: 1 }, N: 2.24, R: -2.22, wx: [1.45, -1.27], wr: .325, hw: .855, H: 1.412 }, coupe: { of: 'mazda', o: { gt: 0, skirt: 0, tailBar: 1, spokes: [5, .70] }, N: 2.24, R: -2.2, wx: [1.36, -1.22], wr: .335, hw: .86, H: 1.335 }, mpv: { of: 'zafira', o: { black: 0, rub: 1, rails: 0 }, N: 2.15, R: -2.17, wx: [1.40, -1.30], wr: .32, hw: .865, H: 1.675 },
  estate: { of: 'bmw', cut: CUTS.estate, sill: 1.0, o: LONG, N: 2.24, R: -2.22, wx: [1.45, -1.27], wr: .325, hw: .855, H: 1.45 }, suv: { of: 'bmw', cut: CUTS.estate, sill: 1.0, o: { ...LONG, black: 1, arch: .085, spokes: [5, .66] }, N: 2.24, R: -2.22, wx: [1.45, -1.27], wr: .325, hw: .855, H: 1.45 }, pickup: { of: 'bmw', cut: CUTS.pickup, sill: 1.0, o: { ...BED, black: 1, arch: .085, spokes: [6, .64], bed: 1 }, N: 2.24, R: -2.22, wx: [1.45, -1.27], wr: .325, hw: .855, H: 1.45 },
};
const ramp = K => v => { let i = 0; while (i < K.length - 2 && v > K[i + 1][0]) i++; const [a, A] = K[i], [b, B] = K[i + 1]; return A + (v - a) * (B - A) / (b - a); };
function stretch(d) { // maps from the pattern to the real car
  const p = PAT[d.b], s = BODIES[d.b][6] * Math.min(1.12, Math.max(.88, (d.l / BODIES[d.b][1]) ** .5)) / p.wr, L = d.l / 1000, WB = d.wb / 1000, fo = p.N - p.wx[0], ro = p.wx[1] - p.R, over = L - WB, q = p.wr + .10, f = Math.max(q * s + .10, Math.min(over - q * s - .10, over * fo / (fo + ro))), a = WB / 2 + .06, b = a - WB;
  const X = ramp([[p.R, b - (over - f)], [p.wx[1] - q, b - q * s], [p.wx[1] + q, b + q * s], [p.wx[0] - q, a - q * s], [p.wx[0] + q, a + q * s], [p.N, a + f]]), Y = ramp([[0, 0], [.74, .74 * s], [p.H, Math.max(d.h / 1000 - .01, .74 * s + .35)]].map(([a, v]) => [a, v + ({ suv: .05, pickup: .07 }[d.b] || 0) * (a < 1)])), k = d.w / 2000 / (p.hw + .02);
  return { p, s, X, Y, k };
}
function warp(g, { X, Y, k }) {
  const p = g.attributes.position, n = g.attributes.normal, e = .004; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), sx = (X(x + e) - X(x - e)) / (2 * e), sy = (Y(y + e) - Y(y - e)) / (2 * e), a = n.getX(i) / sx, b = n.getY(i) / sy, c = n.getZ(i) / k, l = Math.hypot(a, b, c) || 1; p.setXYZ(i, X(x), Y(y), p.getZ(i) * k); n.setXYZ(i, a / l, b / l, c / l); } g.boundingBox = null; return g;
}
const cutOf = (c, { X, Y }) => { const o = { hatch: c.hatch, lid: c.lid && Y(c.lid) }; for (const n of ['door', 'hood', 'boot']) if (c[n]) o[n] = [n === 'boot' ? -9 : X(c[n][0]), X(c[n][1]), Y(c[n][2]), Y(c[n][3])]; if (c.back) { const b = c.back; o.back = [X(b[0]), X(b[1]), Y(b[2]), Y(b[3]), X(b[4]), Y(b[5]), Y(b[6])]; } for (const n of ['bf', 'br']) if (c[n]) o[n] = [X(c[n][0]), Y(c[n][1])]; return o; };
const DARK = '#0e1215', RUBBER = '#1b1c1f', AMB = '#e79a2c', F = x => [1, 0, 0, x], B = x => [-1, 0, 0, -x], quad = (z0, y0, z1, y1) => [[z0, y0], [z0, y1], [z1, y1], [z1, y0]];
function tall(L, d) { // van and bus: one tall body
  const bus = d.b === 'bus', C = L.c, N = d.l / 2000, R = -N, H = d.h / 1000, hw = d.w / 2000 - .03, wr = BODIES[d.b][6], WB = Math.min(d.wb / 1000, d.l / 1000 - 1.5), wx = bus ? [N - Math.min(2.7, (N * 2 - WB) * .45), 0] : [N - .90, 0], b = [], lamp = [], tail = [], back = [], SEAM = '#' + new THREE.Color(C).multiplyScalar(.45).getHexString(); wx[1] = wx[0] - WB;
  const deck = bus ? [[R, .7], [R + .02, H - .30], [R + .12, H - .06], [R + .5, H], [N - .55, H], [N - .20, H - .10], [N - .07, H - .75], [N - .01, 1.05], [N, .5]] : [[R, .7], [R + .02, H - .28], [R + .10, H - .07], [R + .4, H], [N - 1.95, H], [N - 1.62, H - .10], [N - .86, 1.24], [N - .76, 1.17], [N - .16, .96], [N - .03, .82], [N, .55]];
  const body = shell({ deck, width: [[R, hw * .93], [R + .15, hw], [N - .9, hw], [N - .25, hw * .95], [N, hw * (bus ? .88 : .74)]], sill: [[R, .42], [R + .3, bus ? .36 : .32], [N - .3, bus ? .34 : .28], [N, .34]], arches: wx.map(x => [x, wr + .01, wr + .06]), bulge: .02, crown: .05, belt: .4, soft: .8 }, C); b.push(body);
  const y0 = bus ? 1.35 : 1.30, y1 = bus ? H - .55 : Math.min(H - .32, 2.02);
  for (const s of [-1, 1]) {
    const side = (poly, c, q = .006) => b.push(onSide(body, c, q, poly, s)), end = (poly, c, q, ...m) => onEnd(body, c, q, poly, s, ...m), pane = (x0, x1) => { side([[x0 - .03, y0 - .03], [x0 - .03, y1 + .03], [x1 + .03, y1 + .03], [x1 + .03, y0 - .03]], RUBBER, .004); side([[x0, y0], [x0, y1], [x1, y1], [x1, y0]], DARK, .008); };
    if (bus) { const n = Math.round((N * 2 - 1.6) / 1.45), w = (N * 2 - 1.6) / n; for (let i = 0; i < n; i++) pane(R + .5 + i * w + .04, R + .5 + (i + 1) * w - .04); pane(N - .98, N - .42); if (s > 0) for (const x of [N - .98, (wx[0] + wx[1]) / 2 - .6]) { side([[x, .42], [x, y1 + .04], [x + 1.15, y1 + .04], [x + 1.15, .42]].map(([a, q]) => [Math.min(a, N - .22), q]), RUBBER, .010); for (const k of [.05, .60]) side([[x + k, .52], [x + k, y1], [x + k + .50, y1], [x + k + .50, .52]].map(([a, q]) => [Math.min(a, N - .26), q]), '#1a2126', .013); } side([[R + .2, .98], [R + .2, 1.10], [N - .2, 1.10], [N - .2, .98]], SEAM, .005); }
    else { const p = [[N - 1.02, y0 - .02], [N - 1.50, y1], [N - 2.02, y1], [N - 2.02, y0 - .02]]; side(p, DARK, .008); for (const x of [N - 2.10, N - 1.0]) side([[x, .42], [x, Math.min(y1 + .08, H)], [x + .010, Math.min(y1 + .08, H)], [x + .010, .42]], SEAM, .005); if (s > 0) for (const x of [N - 3.2]) side([[x, .42], [x, H - .18], [x + .010, H - .18], [x + .010, .42]], SEAM, .005); side([[R + .3, .62], [R + .3, .74], [N - .3, .74], [N - .3, .62]], '#26282b', .014); b.push(pod(N - 1.92, 1.08, s * (hw + .035), .085, .022, .016, '#1c1d20', .5)); }
    const mx = bus ? N + .12 : N - 1.02, my = bus ? H - .72 : 1.42; b.push(...tag(s < 0 ? 'mirrorL' : 'mirrorR', pod(mx, my, s * (hw + .16), .07, bus ? .22 : .15, .10, RUBBER, .5), pod(mx - .062, my, s * (hw + .16), .012, bus ? .19 : .125, .08, '#9fb0b8', .5), rod([mx - (bus ? .25 : 0), my + (bus ? .3 : -.12), s * (hw - .06)], [mx, my, s * (hw + .12)], .022, RUBBER)));
    const ly = bus ? .72 : .80, lz = bus ? [hw * .50, hw * .92] : [hw * .52, hw * 1.02]; b.push(end(quad(lz[0] - .02, ly - .10, lz[1] + .05, ly + .13), '#0e1013', .004, F(N - .7))); lamp.push(end(quad(lz[0], ly - .08, lz[1] - .10, ly + .11), '#fff', .010, F(N - .7))); b.push(end(quad(lz[1] - .09, ly - .08, lz[1] + .05, ly + .11), AMB, .010, F(N - .7)));
    const tz = hw * .80; tail.push(end(quad(tz, 1.06, hw * 1.05, 1.40), '#fff', .010, B(R + .2))); b.push(end(quad(tz, .93, hw * 1.05, 1.05), AMB, .010, B(R + .2))); back.push(end(quad(tz, .82, hw * 1.05, .92), '#fff', .011, B(R + .2)));
  }
  const mid = (z, a, c, q, x, y2) => b.push(onEnd(body, c, q, [[-z, a], [-z, y2], [z, y2], [z, a]], 1, x)); mid(hw * .90, bus ? 1.22 : 1.24, RUBBER, .005, F(N - 1.9), bus ? H - .42 : H - .14); mid(hw * .86, bus ? 1.27 : 1.28, DARK, .009, F(N - 1.9), bus ? H - .50 : H - .20); if (bus) mid(hw * .62, H - .33, '#ffb23e', .010, F(N - .6), H - .19); mid(hw * .80, bus ? 1.75 : 1.5, DARK, .009, B(R + .3), bus ? H - .55 : Math.min(H - .35, 2.0)); if (!bus) mid(.006, .5, SEAM, .010, B(R + .3), H - .12);
  mid(hw * .42, bus ? .62 : .68, '#101114', .006, F(N - .7), bus ? .82 : .92); for (const y of [.68, .74, .80]) mid(hw * .40, y + (bus ? 0 : .04), '#8f959b', .011, F(N - .7), y + .012 + (bus ? 0 : .04)); for (const q of [F(N - .5), B(R + .4)]) mid(hw * 1.1, .36, '#26282b', .014, q, .56); b.push(...plateNo(N + .03, .46, 0), ...plateNo(R - .03, .66, 0, -1), cyl(.04, .04, .18, '#8b8d92', R + .02, .32, .5, 0, 0, Math.PI / 2, 12));
  return { b, lamp, tail, back, wide: 1, scale: bus ? 1 : 1.05, wheels: wx.map(x => [x, wr + .005, hw - (bus ? .16 : .13), wr, bus ? .30 : .24]), rim: '#b9bec3', style: bus ? 'steel' : 'road', spokes: [8, .55] };
}
function digger(L, d) { // an excavator on wheels
  const C = L.c, k = d.l / 6200, b = [], lamp = [], tail = [], back = [], G = '#2a2c30', S = '#a9afb5', W = d.w / 2000, wr = .55 * Math.min(1.1, Math.max(.7, k)), a = d.wb / 2000, T = 2 * wr;
  b.push(prism([[-a - .75, wr * .9], [-a - .75, T * .98], [a + .75, T * .98], [a + .85, wr * .9]], W * 1.1, G, .04), cyl(.62 * k, .72 * k, .22, G, -.1, T + .10, 0, 0, 0, 0, 24)); for (const x of [-a, a]) b.push(rod([x, wr, -W * .8], [x, wr, W * .8], .13, G, 10));
  const y = T + .20, up = (h) => y + h * k; b.push(prism([[-2.15 * k, y], [-2.20 * k, up(.55)], [-1.95 * k, up(1.05)], [-.55 * k, up(1.10)], [-.50 * k, up(.30)], [1.05 * k, up(.28)], [1.05 * k, y]], W * 1.86, C, .06)); b.push(prism([[-2.30 * k, y + .02], [-2.36 * k, up(.45)], [-2.0 * k, up(.85)], [-1.9 * k, y + .02]], W * 1.90, G, .08)); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) b.push(box(.50 * k, .035, .02, G, -1.35 * k, up(.42 + i * .11), s * W * .945)); b.push(cyl(.05, .05, .5 * k, G, -1.5 * k, up(1.32), W * .5, 0, 0, 0, 12));
  // cab on the left, with glass all round
  const cz = -W * .52, cw = W * .84, x0 = -.42 * k, x1 = 1.0 * k, h = 1.62 * k; b.push(prism([[x0, up(.28)], [x0, up(.28) + h], [x1 - .18 * k, up(.28) + h], [x1, up(.95)], [x1, up(.28)]], cw, C, .04).translate(0, 0, cz)); for (const s of [-1, 1]) b.push(prism([[x0 + .10, up(.95)], [x0 + .10, up(.18) + h], [x1 - .27 * k, up(.18) + h], [x1 - .10, up(.95)]], .02, DARK, 0).translate(0, 0, cz + s * (cw / 2 + .012))); b.push(prism([[x1 - .02, up(.62)], [x1 - .19 * k, up(.18) + h], [x1 - .165 * k, up(.18) + h], [x1 + .022, up(.96)], [x1 + .022, up(.62)]], cw * .82, DARK, 0).translate(0, 0, cz)); b.push(box(1.3 * k, .05, cw * 1.05, C, (x0 + x1) / 2 - .05, up(.30) + h, cz), cyl(.07, .07, .10, AMB, x0 + .2, up(.37) + h, cz, 0, 0, 0, 12));
  // boom, arm and bucket, folded for the road
  const P = [[.85 * k, up(.45)], [2.05 * k, up(2.15)], [3.05 * k, up(1.75)], [2.75 * k, up(-.05)]], bz = W * .20, bar = (p, q, w, t) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); b.push(box(l, t, w, C, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, bz, 0, 0, Math.atan2(q[1] - p[1], q[0] - p[0]))); b.push(cyl(t * .62, t * .62, w * 1.12, G, p[0], p[1], bz, Math.PI / 2, 0, 0, 14)); }; bar(P[0], P[1], .30 * k, .34 * k); bar(P[1], P[2], .28 * k, .30 * k); bar(P[2], P[3], .24 * k, .26 * k);
  for (const s of [-1, 1]) b.push(rod([1.05 * k, up(.25), bz + s * .22 * k], [1.62 * k, up(1.25), bz + s * .22 * k], .055 * k, G, 10), rod([1.62 * k, up(1.25), bz + s * .22 * k], [1.95 * k, up(1.82), bz + s * .22 * k], .032 * k, S, 10)); b.push(rod([2.15 * k, up(2.42), bz], [2.85 * k, up(2.12), bz], .055 * k, G, 10), rod([2.8 * k, up(2.14), bz], [3.16 * k, up(1.95), bz], .032 * k, S, 10));
  b.push(prism([[2.62 * k, up(.02)], [2.95 * k, up(.02)], [2.98 * k, up(-.32)], [2.72 * k, up(-.62)], [2.30 * k, up(-.58)], [2.22 * k, up(-.42)], [2.5 * k, up(-.36)]], .72 * k, G, .02).translate(0, 0, bz)); for (let i = 0; i < 4; i++) b.push(box(.16 * k, .05, .06 * k, S, 2.18 * k, up(-.50), bz + (-.27 + i * .18) * k, 0, 0, .3));
  b.push(box(.12, .32 * k, W * 1.9, C, -a - .95, wr * .85, 0)); for (const s of [-1, 1]) { const z = s * W * .78; lamp.push(box(.03, .13, .20, '#fff', a + .87, T * .84, z)); b.push(box(.10, .20, .30, G, a + .82, T * .84, z), box(.03, .13, .09, AMB, a + .875, T * .84, z + s * .16), box(.03, .10, .10, AMB, -a - .81, T * .86, z + s * .12)); tail.push(box(.03, .10, .16, '#fff', -a - .81, T * .86, z - s * .02)); back.push(box(.03, .10, .08, '#fff', -a - .81, T * .86, z - s * .15)); }
  return { b, lamp, tail, back, scale: 1, wheels: [[a, wr, W - .22, wr, .42], [-a, wr, W - .22, wr, .42]], rim: C, style: 'steel', spokes: [8, .55] };
}
function builder(d) {
  if (d.b === 'van' || d.b === 'bus') return L => tall(L, d); if (d.b === 'digger') return L => digger(L, d);
  const S = stretch(d), { p, s, X, k } = S; return L => {
    const m = BUILD[p.of]({ c: L.c, g: L.g, o: { grille: 'plain', cap: null, ...p.o } }); if (p.o && p.o.bed) m.b.push(pod(-1.68, 1.005, 0, .47, .030, .70, '#1c1d20', .25));
    for (const n of ['b', 'lamp', 'tail', 'back']) m[n] = m[n].map(g => { const q = g.index ? g.toNonIndexed() : g; q.userData = g.userData; return warp(q, S); }); m.wheels = m.wheels.map(([x, , z, r, w]) => [X(x), r * s + .005, z * k, r * s, w * Math.min(1.25, s)]); m.scale = 1.08; return m;
  };
}
/* ---------- driving and sound ---------- */
function drive(d) {
  const t = d.kg / 1000, h = d.h / 1000, big = d.b === 'bus' || d.b === 'digger', suv = d.b === 'suv' || d.b === 'pickup', S = d.b === 'coupe', hv = Math.min(1, Math.max(0, (t - 1) / 2)), abs = d.y > 1998 ? 1 : 0;
  return { m: t, soft: big ? .4 : suv ? .6 : 1, br: big ? .78 : S ? 1.15 : 1.05, rg: d.d === 'r' ? 1.0 : 1.09, ff: d.d === 'f' ? .60 : big ? .40 : .52, hc: big ? Math.min(1.3, h * .40) : h * (suv ? .40 : .37), h: Math.max(1.3, h * .98), sag: big ? .16 : suv ? .17 : .12, z: S ? .5 : .42, mu: big ? 1.35 : S ? 1.64 : d.b === 'van' ? 1.45 : 1.56 + .1 * hv, lat: S ? .32 : .42, drive: d.d, gears: Math.min(8, Math.max(3, d.g)), lock: d.d === '4' ? .5 : .1, pk: d.f === 'diesel' ? .46 : d.f === 'electric' ? .3 : .66, turbo: d.f === 'diesel' ? 1 : 0, abs, tc: abs, esc: d.y > 2004 ? 1 : 0, steer: big ? 3.6 : S ? 7 : 6 };
}
const EVEN = { 3: [1, .9, .96], 4: [1, .92, .97, .9], 5: [1, .9, .97, .92, .95], 6: [1, .97, .98, 1, .96, .98], 8: [1.05, .7, .85, 1.1, .65, 1, .7, .88] };
function engine(d) {
  const big = d.kg > 6000, n = d.cyl >= 8 ? 8 : d.cyl >= 6 ? 6 : d.cyl === 5 ? 5 : d.cyl === 3 ? 3 : 4, sport = Math.min(1, d.hp / d.kg * 5); if (d.f === 'electric') return { cyl: 6, squeal: 1, idle: 700, red: 7600, res: [240, 620, 1500], g: EVEN[6], grit: .02, vol: .16, ring: 1.8 };
  if (d.f === 'diesel') return { cyl: n, squeal: big ? .74 : 1, idle: big ? 580 : 800, red: big ? 2400 : 4600, res: big ? [80, 195, 540] : [88, 235, 720], g: EVEN[n], grit: big ? 1.4 : .5, clat: big ? 2.2 : 1.1, vol: big ? 1.25 : .9, turbo: .7, open: big ? 2200 : 700, body: [big ? 800 : 620, 5], ...(big ? { heavy: 1 } : {}) };
  return { cyl: n, squeal: 1, idle: 780, red: n === 8 ? 6500 : 6500 + 900 * sport, res: n >= 6 ? [104, 300, 900] : [92, 250, 700], g: EVEN[n], grit: .15 + .4 * sport, vol: .8 + .3 * sport, ring: 1 + .25 * sport, open: 420 + 500 * sport, body: [n >= 6 ? 640 : 420, 4], ...(sport > .75 ? { pop: .6 } : {}) };
}
const FLAT = { ground: (x, z, y, o) => { o.y = 0; o.nx = o.nz = 0; o.ny = 1; o.s = 'road'; return o; }, wall: () => null, cols: () => [], height: () => 0, open: () => true, smash() {} };
const sixty = (spec, geo, goal, max) => { const c = new Vehicle(FLAT); c.setup(spec, geo); c.x = c.z = 0; c.a = 0; c.y = 0; c.stop(); for (let i = 0; i < 30; i++) { c.manual(1 / 60, { gas: 0, brake: 1, steer: 0 }); c.step(1 / 60, false); } for (let i = 0; i < max * 60; i++) { c.manual(1 / 60, { gas: 1, brake: 0, steer: 0 }); c.step(1 / 60, false); if (Math.hypot(c.vx, c.vz) > goal) return i / 60; } return max; };
const tuneCache = new Map();
function pull(d, phys, geo) { // finds the engine force that gives the real 0 to 100 time, by driving the car on a flat road
  const vmax = d.top / KMH, slow = d.top < 108, first = d.top < 60 ? .3 : .09, goal = (slow ? d.top * .7 : 100) / KMH, want = slow ? Math.min(28, 9 + d.kg / d.hp * .15) : d.acc, key = [d.top, d.acc, d.kg, d.hp, d.d, d.g, d.b, d.l, d.y].join(), old = tuneCache.get(key); if (old) return old;
  let lo = 2, hi = 60; for (let i = 0; i < 9; i++) { const m = Math.sqrt(lo * hi); sixty({ vmax, acc: m, first, turn: 2.8, phys }, geo, goal, want + 6) > want ? lo = m : hi = m; } const r = { vmax, first, acc: Math.sqrt(lo * hi) }; tuneCache.set(key, r); return r;
}
/* ---------- making it known to the game ---------- */
export function register(id, d, empty) { // returns the entry for CARS
  const S = PAT[d.b] && stretch(d), of = BODIES[d.b][7], hw = d.w / 2000; KEYS[id] = hashOf(d); BUILD[id] = builder(d); STOCK[id] = [d.c, 0]; SETUP[id] = drive(d); ENG[id] = engine(d); HORN[id] = HORN[d.kg > 6000 ? 'hauler' : of === 'hauler' ? 'atlas' : of]; sameWheel(id, of); INNER[id] = INNER[of === 'hauler' ? 'zafira' : of];
  const tank = d.b === 'bus' || d.b === 'digger' ? 300 : 50 + d.kg / 80; TANK[id] = [Math.round(tank), 190 + (d.f === 'diesel' ? 40 : 0)]; if (S) { CUT[id] = cutOf(S.p.cut || { ...CUT[S.p.of], hatch: ['astra', 'zafira'].includes(S.p.of) ? 1 : 0, lid: { bmw: .97, mazda: .94 }[S.p.of] }, S); SILL[id] = S.Y(S.p.sill || SILL[S.p.of]); delete EYES[id]; } else { delete CUT[id]; const h = d.h / 1000, N = d.l / 2000; CUT[id] = d.b === 'digger' ? {} : { bf: [N - .30, .60], br: [-N + .30, .60] }; EYES[id] = d.b === 'digger' ? { eye: [.05 * N, 1.32 + h * .40, -hw * .52], dash: [.42, 1.18 + h * .34], half: hw * .38 } : d.b === 'bus' ? { eye: [N - 1.25, 2.05, -hw * .52], dash: [N - .55, 1.70], half: hw * .84 } : { eye: [N - 2.0, 1.78, -hw * .46], dash: [N - 1.28, 1.34], half: hw * .84 }; }
  TIPS[id] = S ? [S.X(S.p.R) - .03, .27 * S.s, [.42]] : d.b === 'digger' ? null : [-d.l / 2000 - .03, .32, [.5]];
  const m = 1.08, WB = d.wb / 1000, wr = BODIES[d.b][6], geo = { wheels: [[WB / 2 * m, wr, hw * .85, wr], [-WB / 2 * m, wr, hw * .85, wr]], x0: -d.l / 2000 * m, x1: d.l / 2000 * m, hw: hw * m }, big = d.kg > 6000, P = empty ? { vmax: 30, first: .08, acc: 12 } : pull(d, SETUP[id], geo), up = v => Math.min(1, Math.max(.05, v));
  return { id, own: d, name: d.n, tag: `${d.hp} hp ${FUELS[d.f].toLowerCase()} ${BODIES[d.b][0].toLowerCase()} from ${d.y}`, hp: d.hp, ...P, grip: 3, turn: big ? 2.1 : d.b === 'coupe' ? 3 : 2.7, len: d.l / 2000 * m, armor: big ? .5 : d.b === 'suv' || d.b === 'pickup' ? .8 : .95, stats: [up(d.top / 260), up(1.15 - d.acc / 17), up(.62 + (d.b === 'coupe' ? .1 : 0) + (d.d === '4' ? .12 : 0))], phys: SETUP[id], motor: ENG[id], kmh: d.top };
}
const BLANK = { own1: complete({ n: 'Your own car', b: 'saloon', c: '#6d6a64' }), own2: complete({ n: 'Dream car', b: 'coupe', c: '#4c4a47', hp: 300 }) };
export function setOwn(id, d) { const i = CARS.findIndex(c => c.id === id), e = register(id, d || BLANK[id], !d); if (!d) Object.assign(e, { empty: true, own: null, tag: id === 'own1' ? 'Import a real car. It is free from the start' : 'Import a second real car, any car you dream of' }); if (i < 0) CARS.push(e); else CARS[i] = e; return e; }
const guests = new Map(); // cars of friends, by what they are
export function guest(d) { const id = 'x' + hashOf(d); let e = guests.get(id); if (!e) { if (guests.size > 60) return null; e = register(id, d); guests.set(id, e); } return e; }
export const guestOf = id => guests.get(id);
for (const id of SLOTS) setOwn(id, null);
