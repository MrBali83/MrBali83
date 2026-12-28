// The player's own flag: it waves on the gas station and sits as a round magnet on both front doors of the car.
// Every flag is drawn here, except the player's two pictures. The car makes only have their colours and a plain car on them, never their emblems.
// decal() needs nothing from this game but a model with parts, so DriverLand can use it as it is.
import * as THREE from 'three';
import LOGO from './art/logo.webp';
import N83 from './art/83.webp';
const W = 512, H = 288, C = W / 2, D = H / 2, TAU = Math.PI * 2;
export const MAGNET = [0, 300, 500], SIZES = [0, .21, .34]; // scrap for each step, and the radius in metres it would like to have

const rows = (...l) => c => l.forEach((q, i) => { c.fillStyle = q; c.fillRect(0, H * i / l.length, W, H / l.length + 1); });
const back = (c, q) => { c.fillStyle = q; c.fillRect(0, 0, W, H); };
const disc = (c, x, y, r, q) => { c.fillStyle = q; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const poly = (c, q, ...l) => { c.fillStyle = q; c.beginPath(); l.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill(); };
const bar = (c, q, x, y, w, h, r = 0) => { c.fillStyle = q; c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); c.fill(); };
const at = (c, x, y, a, s, f) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); f(); c.restore(); };
const word = (c, t, y, size, q) => { c.fillStyle = q; c.font = `700 ${size}px "Saira Condensed",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, C, y); };
const bone = (c, q, L) => { bar(c, q, -L, -9, 2 * L, 18, 9); for (const x of [-L, L]) for (const y of [-11, 11]) disc(c, x, y, 15, q); };
const skull = (c, q, hole) => { disc(c, 0, -14, 62, q); bar(c, q, -36, 24, 72, 48, 12); disc(c, -24, -8, 17, hole); disc(c, 24, -8, 17, hole); poly(c, hole, [0, 10], [-9, 30], [9, 30]); for (const x of [-18, 0, 18]) bar(c, hole, x - 2.5, 48, 5, 24); };
const car = (c, q, glass) => { poly(c, q, [-118, 24], [-118, -4], [-76, -14], [-42, -46], [36, -46], [72, -14], [116, -4], [120, 24]); poly(c, glass, [-60, -14], [-36, -37], [-6, -37], [-6, -14]); poly(c, glass, [4, -14], [4, -37], [30, -37], [54, -14]); for (const x of [-68, 72]) { disc(c, x, 26, 23, q); disc(c, x, 26, 12, glass); } };
const rifle = (c, q) => { bar(c, q, -30, -12, 96, 20, 4); bar(c, q, 60, -8, 74, 7); bar(c, q, 118, -20, 6, 14); poly(c, q, [-26, -10], [-26, 8], [-108, 26], [-112, -2]); poly(c, q, [-14, 6], [4, 6], [-6, 42], [-24, 40]); c.strokeStyle = q; c.lineWidth = 17; c.beginPath(); c.arc(74, 10, 48, Math.PI * .72, Math.PI * .98); c.stroke(); };
const round = (c, q, tip) => { bar(c, q, -13, -20, 26, 74, 3); bar(c, q, -16, 56, 32, 9, 2); c.fillStyle = tip; c.beginPath(); c.moveTo(-12, -22); c.quadraticCurveTo(-11, -56, 0, -74); c.quadraticCurveTo(11, -56, 12, -22); c.fill(); };
const stars = (c, n) => { for (let i = 0; i < n; i++) disc(c, i * 197.3 % W, i * 83.7 % H, .9 + i * 7 % 5 * .4, '#ffffffc8'); };
const fighter = (c, q, glow) => { poly(c, q, [0, -58], [11, -14], [58, 26], [58, 38], [12, 28], [0, 40], [-12, 28], [-58, 38], [-58, 26], [-11, -14]); disc(c, 0, -8, 6, glow); for (const x of [-20, 20]) disc(c, x, 36, 6, glow); };
const make = (name, a, b, q, g) => c => { back(c, a); poly(c, b, [0, H], [0, 196], [W, 150], [W, H]); at(c, C, 104, 0, 1.25, () => car(c, q, g)); word(c, name, 226, 76, q); };
const picture = (k, s) => c => { back(c, '#000'); const i = art[k]; if (i && i.width) c.drawImage(i, C - H * s / 2, D - H * s / 2, H * s, H * s); };

export const FLAGS = [ // whole: the round part of the picture fills the magnet
  { id: 'home', name: 'Orange and green', draw: rows('#d9772b', '#2c3a35') },
  { id: 'logo', name: 'MrBali83', draw: picture('logo', 1), whole: 1 },
  { id: '83', name: '83', draw: picture('83', 1.16), whole: 1 },
  { id: 'pirate', name: 'Pirates', draw: c => { back(c, '#101314'); for (const a of [-.42, .42]) at(c, C, D + 34, a, 1, () => bone(c, '#e9e6da', 118)); at(c, C, D - 14, 0, 1.24, () => skull(c, '#f4f1e6', '#101314')); } },
  { id: 'de', name: 'Germany', draw: rows('#111', '#d0021b', '#f7c600') },
  { id: 'hu', name: 'Hungary', draw: rows('#cd2a3e', '#fff', '#436f4d') },
  { id: 'rs', name: 'Serbia', draw: rows('#c6363c', '#0c4076', '#fff') },
  { id: 'mercedes', name: 'Mercedes', draw: make('MERCEDES', '#15191c', '#39424a', '#dfe5e9', '#15191c') },
  { id: 'bmw', name: 'BMW', draw: make('BMW', '#f3f6f8', '#8fc3ea', '#12365f', '#d5e8f7') },
  { id: 'seat', name: 'SEAT', draw: make('SEAT', '#b3202c', '#7d141d', '#fff4ea', '#7d141d') },
  { id: 'opel', name: 'Opel', draw: make('OPEL', '#f4c613', '#e0a500', '#17191a', '#f8dc6a') },
  { id: 'rifles', name: 'Rifles', draw: c => { back(c, '#4b5533'); for (const s of [1, -1]) { c.save(); c.translate(C, D); c.scale(s, 1); c.rotate(-.55); c.scale(1.45, 1.45); rifle(c, s > 0 ? '#16190f' : '#e8dfbd'); c.restore(); } } },
  { id: 'gatling', name: 'Gatling', draw: c => { back(c, '#23292c'); poly(c, '#d8432a', [0, 0], [120, 0], [0, 120]); poly(c, '#d8432a', [W, H], [W - 120, H], [W, H - 120]); disc(c, C, D, 118, '#c3cacd'); disc(c, C, D, 104, '#3a4347'); for (let i = 0; i < 6; i++) { const x = C + Math.cos(i * TAU / 6) * 64, y = D + Math.sin(i * TAU / 6) * 64; disc(c, x, y, 30, '#c3cacd'); disc(c, x, y, 17, '#0c0f10'); } disc(c, C, D, 16, '#c3cacd'); } },
  { id: 'bullets', name: 'Bullets', draw: c => { back(c, '#7a1b14'); [-2, -1, 0, 1, 2].forEach(i => at(c, C + i * 62, D + 6 + Math.abs(i) * 8, i * .13, 1.5, () => round(c, '#d9a93f', '#f3e3b4'))); } },
  { id: 'wings', name: 'Star squadron', draw: c => { back(c, '#0b1430'); stars(c, 70); at(c, C - 116, D + 40, .3, .8, () => fighter(c, '#9fb3d6', '#62d8ff')); at(c, C + 116, D + 40, .3, .8, () => fighter(c, '#9fb3d6', '#62d8ff')); at(c, C, D - 4, .3, 1.75, () => fighter(c, '#eef3ff', '#ff7a3c')); } },
  { id: 'suns', name: 'Two suns', draw: c => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#3b1d4f'); g.addColorStop(.7, '#e0703a'); g.addColorStop(1, '#f2b45c'); back(c, g); disc(c, C - 44, 118, 60, '#fff1c4'); disc(c, C + 66, 150, 38, '#ffb27a'); c.fillStyle = '#4a2a1d'; c.beginPath(); c.moveTo(0, 226); c.quadraticCurveTo(140, 168, 270, 222); c.quadraticCurveTo(400, 262, W, 200); c.lineTo(W, H); c.lineTo(0, H); c.fill(); } },
  { id: 'planet', name: 'Ringed planet', draw: c => { back(c, '#160f26'); stars(c, 80); const ring = (a, b) => { c.strokeStyle = '#ffd27a'; c.lineWidth = 15; c.beginPath(); c.ellipse(C, D, 168, 42, -.32, a, b); c.stroke(); }; ring(Math.PI, TAU); disc(c, C, D, 88, '#c4452f'); c.save(); c.beginPath(); c.arc(C, D, 88, 0, TAU); c.clip(); c.translate(C, D); c.rotate(-.32); for (const [y, h, q] of [[-54, 20, '#e07a45'], [-10, 26, '#8f2c2a'], [40, 18, '#e07a45']]) { c.fillStyle = q; c.fillRect(-100, y, 200, h); } c.restore(); ring(0, Math.PI); } }];
export const flagOf = id => FLAGS.find(f => f.id === id) || FLAGS[0], isFlag = id => FLAGS.some(f => f.id === id);

const art = {}, waiting = new Set(); let left = 2;
for (const [k, src] of [['logo', LOGO], ['83', N83]]) { const i = new Image(); i.onload = () => { art[k] = i; done(); }; i.onerror = done; i.src = src; }
function done() { if (--left) return; for (const f of waiting) f(); waiting.clear(); }
export const ready = f => left ? waiting.add(f) : f(); // f runs once both pictures are there

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
export function flagCanvas(id, w = W) { const e = canvas(w, w * H / W), c = e.getContext('2d'); c.scale(w / W, w / W); flagOf(id).draw(c); return e; }
export function badge(id, n = 256) { // round, with a rim, cut out of the middle of the flag
  const e = canvas(n, n), c = e.getContext('2d'), s = n / H, f = flagOf(id); c.scale(s, s); disc(c, D, D, D, f.whole ? '#c9a23c' : '#f2efe4'); c.save(); c.beginPath(); c.arc(D, D, D - 7, 0, TAU); c.clip(); c.translate(D - C, 0); if (!f.whole) { c.translate(C, D); c.scale(.98, .98); c.translate(-C, -D); } f.draw(c); c.restore(); return e;
}
const urls = {}; export const thumb = (id, round) => { const k = id + (round ? 1 : 0); if (left) return ''; return urls[k] ||= (round ? badge(id, 144) : flagCanvas(id, 176)).toDataURL('image/png'); };
const texture = e => { const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
export function paint(mat, id) { ready(() => { if (mat.userData.flag === id) return; mat.userData.flag = id; const old = mat.map; mat.map = texture(flagCanvas(id)); if (old) old.dispose(); else mat.needsUpdate = true; }); }
// A flag has two sides, and words must read the right way round on both.
export function twoSided(mat) { mat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP
  { vec2 fu=vMapUv; if(!gl_FrontFacing) fu.x=1.-fu.x; diffuseColor*=texture2D(map,fu); }
#endif`); }; mat.customProgramCacheKey = () => 'flag'; return mat; }

/* ---------- the magnet on the doors ---------- */
const mats = new Map(); // one per flag, shared by all cars that wear it
function badgeMat(id) { let m = mats.get(id); if (!m) { mats.set(id, m = new THREE.MeshStandardMaterial({ roughness: .5, metalness: 0, transparent: true, alphaTest: .4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); ready(() => { m.map = texture(badge(id)); m.needsUpdate = true; }); } return m; }
function outmost(tri, x, y, s) { // how far out the triangles reach at this point of the door
  let best = null; for (const p of tri) for (let i = 0; i < p.length; i += 9) { const ax = p[i], ay = p[i + 1], bx = p[i + 3], by = p[i + 4], cx = p[i + 6], cy = p[i + 7], d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(d) < 1e-9) continue; const u = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d, v = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d; if (u < -.001 || v < -.001 || u + v > 1.001) continue; const z = p[i + 2] * u + p[i + 5] * v + p[i + 8] * (1 - u - v); if (best === null || z * s > best * s) best = z; } return best;
}
const flat = g => (g.index ? g.toNonIndexed() : g).attributes.position.array;
export function decal(model, size, id) { // size: 0 none, 1 small, 2 big. Sits in the door's own space, so it opens with the door and is lost with it
  const gear = model.gear ? model.gear.key : '', key = size ? size + id + gear : ''; if ((model.magnet ? model.magnet.key : '') === key) return; if (model.magnet) for (const m of model.magnet.all) { m.removeFromParent(); m.geometry.dispose(); }
  model.magnet = null; if (!size) return; const all = [];
  for (const [n, s] of [['doorL', -1], ['doorR', 1]]) {
    const door = model.parts[n], pane = !door && model.panes && model.panes.find(q => q.pane === 'winFront' + n[4]), p = door || pane && model.parts.shell; if (!p) continue; /* vans and buses have their doors in one piece with the body */ const a = p.base, N = p.baseN, face = []; let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (let i = 0; i < a.length; i += 9) { if ((N[i + 2] + N[i + 5] + N[i + 8]) * s < 1.5) continue; if (pane) { if (Math.min(a[i], a[i + 3], a[i + 6]) + p.pv[0] > pane.x + .5 || Math.max(a[i], a[i + 3], a[i + 6]) + p.pv[0] < pane.x - .5) continue; } for (let j = 0; j < 9; j++) face.push(a[i + j]); for (let j = 0; j < 9; j += 3) { x0 = Math.min(x0, a[i + j]); x1 = Math.max(x1, a[i + j]); y0 = Math.min(y0, a[i + j + 1]); y1 = Math.max(y1, a[i + j + 1]); } } if (!face.length) continue;
    const w = model.parts['winD' + n[4]] || model.parts['win' + n[4]]; if (w) { let b = 9; for (let i = 1; i < w.base.length; i += 3) b = Math.min(b, w.base[i] + w.pv[1] - p.pv[1]); y1 = Math.min(y1, b); } // below the window
    if (pane) { x0 = pane.x - pane.w / 2 - p.pv[0]; x1 = pane.x + pane.w / 2 - p.pv[0]; y1 = pane.y - pane.h / 2 - .04 - p.pv[1]; y0 = Math.max(y0, y1 - .75); }
    const r = Math.min(SIZES[size], (x1 - x0) / 2 - .04, (y1 - y0) / 2 - .03); if (r < .08) continue; let cx = 0, cy = 0, low = 1e9; const free = [(x1 - x0) / 2 - .02 - r, (y1 - y0) / 2 - .02 - r];
    const skin = [face], over = p.mesh.children.filter(m => m.isMesh && m.geometry && !m.userData.magnet).map(m => flat(m.geometry)).concat(pane && model.gear ? model.gear.all.filter(m => m.parent === model.body && m.position.lengthSq() < 1e-6).map(m => flat(m.geometry).map((v, i) => v - p.pv[i % 3])) : []), pts = [[0, 0]], RING = 4, SEG = 28; for (let i = 1; i <= RING; i++) for (let k = 0; k < SEG; k++) pts.push([Math.cos(k / SEG * TAU) * i / RING, Math.sin(k / SEG * TAU) * i / RING]);
    for (const i of [0, -.5, .5, -1, 1]) for (const j of [0, -.5, .5, -1, 1]) { // the smoothest place: not over the handle, not over the wheel arch
      const x = (x0 + x1) / 2 + i * Math.min(.18, free[0]), y = (y0 + y1) / 2 + j * free[1]; let miss = 0, m = 0; const l = []; for (let k = 0; k < pts.length; k += 3) { const q = outmost(skin, x + pts[k][0] * r, y + pts[k][1] * r, s); if (q === null) miss++; else l.push([pts[k][1], q * s]); }
      for (const [v, q] of l) for (const [w, o] of l) if (Math.abs(v - w) < .12) m = Math.max(m, Math.abs(q - o)); /* at the same height the door is even, unless something sticks out */ const bad = miss * .05 + m + (Math.abs(i) + Math.abs(j)) * .004; if (bad < low) { low = bad; cx = x; cy = y; } }
    const z = pts.map(([u, v]) => outmost(skin, cx + u * r, cy + v * r, s)), known = z.filter(q => q !== null); if (!known.length) continue; const mean = known.reduce((q, v) => q + v, 0) / known.length; let lift = .006; if (over.length) pts.forEach(([u, v], i) => { const o = outmost(over, cx + u * r, cy + v * r, s); if (o !== null) lift = Math.max(lift, (o - (z[i] ?? mean)) * s + .004); }); // on top of the plates, if there are any
    const P = [], U = [], I = []; pts.forEach(([u, v], i) => { P.push(cx + u * r, cy + v * r, (z[i] ?? mean) + s * lift); U.push(.5 + u * s * .5, .5 + v * .5); }); for (let k = 0; k < SEG; k++) { const q = (i, k) => 1 + (i - 1) * SEG + k % SEG, t = (a, b, c) => s > 0 ? I.push(a, b, c) : I.push(a, c, b); t(0, q(1, k), q(1, k + 1)); for (let i = 1; i < RING; i++) { t(q(i, k), q(i + 1, k), q(i + 1, k + 1)); t(q(i, k), q(i + 1, k + 1), q(i, k + 1)); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, badgeMat(id)); m.userData.magnet = true; m.receiveShadow = true; m.frustumCulled = false; p.mesh.add(m); all.push(m);
  }
  model.magnet = { key, all, size, id };
}
