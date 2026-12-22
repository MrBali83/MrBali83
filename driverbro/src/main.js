import * as THREE from 'three';
import { U, height, inland, shore, setOrigin, makeGround, groundGeometry } from './terrain.js';
import { CARS, buildCar } from './cars.js';
import { World, CH } from './world.js';
import { Dust, Tracks, Gulls } from './fx.js';
import * as A from './audio.js';

const VERSION = __VERSION__, BUILD = __BUILD__; // both come from android/AndroidManifest.xml
const KM_SCALE = 8;         // odometer runs 8x so 1000 km is roughly an hour of driving, not eight
const NEED_FIRST = 1000;    // total km -> Scorpion + Atlas
const REPAIR_MS = 5 * 60000; // a totaled car; lighter damage takes its share of this
const NEED_EACH = 500;      // km in EACH of those two -> Hauler
const AT = { mazda: 100, bmw: 200, scorpion: NEED_FIRST, atlas: NEED_FIRST }; // total km that unlocks each car
const DEEP = -9, WARN = -4.5; // metres out from the waterline: the engine drowns / a warning shows
const $ = id => document.getElementById(id);

/* ---------- save ---------- */
const SAVE = 'driverbro1';
const each = v => Object.fromEntries(CARS.map(c => [c.id, v])), FREE = ['nomad', 'astra', 'zafira']; // cars you own from the start
const save = { km: each(0), car: 'nomad', q: 'auto', autoQ: null, test: null, sound: true, fps: false, time: 'cycle', seen: {}, hp: each(100), fix: {}, wet: {} };
const phone = window.PhoneStore; // app only: a file written at once, because localStorage reaches the disk late and lost km
const parse = t => { try { return JSON.parse(t) || null; } catch (e) { return null; } }, sum = s => s && s.km ? Object.values(s.km).reduce((a, b) => a + (+b || 0), 0) : -1;
{ let a = null, b = null; try { a = parse(localStorage.getItem(SAVE)); } catch (e) {} if (phone) b = parse(phone.load());
  const s = a && b ? ((a.at || 0) > (b.at || 0) ? a : b) : a || b; // the newest copy wins
  if (s) { Object.assign(save, s); save.km = { ...each(0), ...s.km }; save.hp = { ...each(100), ...s.hp }; save.fix = { ...s.fix }; }
  if (phone) { const l = parse(phone.oldRecords()) || []; let best = sum(save), hit = null; for (const t of l) { const km = parse(t), n = sum({ km }); if (km && n > best + .5) { best = n; hit = km; } } if (hit) { for (const k in save.km) save.km[k] = Math.max(save.km[k], +hit[k] || 0); save.back = Math.round(best); } } }
const persist = () => { save.at = Date.now(); const t = JSON.stringify(save); try { localStorage.setItem(SAVE, t); } catch (e) {} if (phone) phone.save(t); };
const total = () => Object.values(save.km).reduce((a, b) => a + b, 0);
const unlocked = id => FREE.includes(id) ? true : id === 'hauler' ? unlocked('atlas') && save.km.scorpion >= NEED_EACH && save.km.atlas >= NEED_EACH : total() >= AT[id];
if (!unlocked(save.car)) save.car = 'nomad';

/* ---------- damage ---------- */
// save.fix[id] is the time the workshop finishes. It is a clock time, so repairs go on while the game is closed.
const fixLeft = id => { const f = save.fix[id]; if (!f) return 0; const l = Math.min(f - Date.now(), REPAIR_MS); if (l > 0) return l; delete save.fix[id]; save.hp[id] = 100; persist(); return 0; };
const fixTime = id => Math.max(5000, REPAIR_MS * (1 - save.hp[id] / 100));
const mmss = ms => { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const startFix = id => { save.fix[id] = Date.now() + fixTime(id); persist(); };
let wreck = 0; // seconds since the explosion, 0 = fine
function hurt(v, soft = 1) {
  if (testing || mode !== 'drive' || wreck || v < 5) return; const id = car.spec.id; save.hp[id] = Math.max(0, save.hp[id] - (v - 3) * .8 * car.spec.armor * soft); $('hurt').classList.remove('on'); void $('hurt').offsetWidth; $('hurt').classList.add('on');
  if (save.hp[id] <= 0) explode(); else if (save.hp[id] < 30 && !hurt.w) { hurt.w = 1; toast('Badly damaged. Repair it in the garage.', 2600); } persist(); hud();
}
function explode() {
  $('wreck').firstElementChild.textContent = 'Totaled'; delete save.wet[car.spec.id];
  wreck = .001; input.on = false; startFix(car.spec.id); A.boom(); shake = 1.6; car.vy = 8.5; car.ground = false; car.y += .3; car.w = (Math.random() < .5 ? -1 : 1) * 2.6; car.vx *= .4; car.vz *= .4;
  $('flash').classList.remove('on'); void $('flash').offsetWidth; $('flash').classList.add('on'); const j = () => Math.random() - .5;
  puff(8, 1.7);
  for (let i = 0; i < 26; i++) dust.emit(car.x + j() * 2, car.y + 1.5, car.z + j() * 2, j() * 7, 4 + Math.random() * 5, j() * 7, 2, 7 + Math.random() * 3, 2.4 + Math.random() * 1.6, .8, 2, .1);
  for (let i = 0; i < 46; i++) dust.emit(car.x + j() * 2, car.y + .8 + j(), car.z + j() * 2, j() * 15, 2 + Math.random() * 7, j() * 15, 1.2, 4 + Math.random() * 3, 1 + Math.random() * .7, 1, 3);
  for (let i = 0; i < 9; i++) world.toss('part', car.x + j(), car.y + 1, car.z + j(), .6 + Math.random() * .7, j() * 20, 7 + Math.random() * 7, j() * 20);
  model.mats.forEach(m => m.color.setScalar(.035)); $('toast').classList.remove('on'); $('wreck').classList.add('on'); hud();
}
function flood() { // drove into deep water: totaled, but it dies quietly instead of exploding
  wreck = .001; input.on = false; save.hp[car.spec.id] = 0; save.wet[car.spec.id] = 1; startFix(car.spec.id); A.splash(); car.vx *= .3; car.vz *= .3; const j = () => Math.random() - .5;
  for (let i = 0; i < 50; i++) dust.emit(car.x + j() * 3, .2, car.z + j() * 3, j() * 9, 4 + Math.random() * 7, j() * 9, .4, 2.6, 1, .8, 1);
  flood.on = 1; $('toast').classList.remove('on'); $('wreck').firstElementChild.textContent = 'Flooded'; $('wreck').classList.add('on'); hud();
}
const heal = () => { wreck = 0; hurt.w = 0; flood.on = 0; $('wreck').classList.remove('on'); };

/* ---------- renderer ---------- */
const LEVELS = {
  low: { pr: 1, seg: 130, sh: 0, dens: .3, dust: 300, gulls: 3, detail: 0, label: 'Low' },
  medium: { pr: 1.4, seg: 150, sh: 1024, dens: .55, dust: 520, gulls: 5, detail: 1, label: 'Medium' },
  high: { pr: 2, seg: 180, sh: 2048, dens: .85, dust: 800, gulls: 7, detail: 1, label: 'High' },
  ultra: { pr: 3, seg: 220, sh: 3072, dens: 1, dust: 1100, gulls: 7, detail: 1, label: 'Ultra' },
};
const ORDER = ['low', 'medium', 'high', 'ultra'];
const canvas = $('c');
let R;
try { R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('nogl').hidden = false; throw e; }
R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = 1.16;
R.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, 1, 420);
scene.background = new THREE.Color('#caa877');
const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1), sun = new THREE.DirectionalLight(0xffffff, 3);
sun.castShadow = true; scene.add(hemi, sun, sun.target);
sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; sun.shadow.intensity = .92;
const ground = makeGround(); scene.add(ground);
const env = (() => { // tiny sky/sand reflection so paint looks like paint
  const s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 24, 16), c = new Float32Array(g.attributes.position.count * 3), k = new THREE.Color();
  for (let i = 0; i < g.attributes.position.count; i++) { const y = g.attributes.position.getY(i) / 10; y > 0 ? k.set('#ffe2b4').lerp(new THREE.Color('#6fa8d8'), Math.min(1, y * 1.6)) : k.set('#d9a866').lerp(new THREE.Color('#7d5630'), -y); k.toArray(c, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const sb = new THREE.Mesh(new THREE.SphereGeometry(1.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 8, 6) })); sb.position.set(-5, 6, 4); s.add(sb);
  const p = new THREE.PMREMGenerator(R), t = p.fromScene(s, .03).texture; p.dispose(); return t;
})();
const world = new World(scene), dust = new Dust(scene), tracks = new Tracks(scene), gulls = new Gulls(scene);
const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.28, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .75, depthTest: false })); ring.rotation.x = -Math.PI / 2; ring.renderOrder = 6; ring.visible = false; scene.add(ring);

let Q, level = 'medium', fit = 1;
function applyLevel(l) {
  level = l; Q = LEVELS[l]; const sh = Q.sh > 0;
  if (R.shadowMap.enabled !== sh) { R.shadowMap.enabled = sh; scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => m.needsUpdate = true); }); }
  if (sh && sun.shadow.mapSize.x !== Q.sh) { sun.shadow.mapSize.set(Q.sh, Q.sh); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  ground.geometry.dispose(); ground.geometry = groundGeometry(230, Q.seg); U.uDetail.value = Q.detail;
  dust.max = Q.dust; dust.i = 0; for (const p of dust.p) p.t = p.life; world.density = Q.dens; blob.material.opacity = sh ? .55 : 1; originKey = ''; resize();
}
const blob = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 6, 32, 32, 31); r.addColorStop(0, 'rgba(30,14,4,.75)'); r.addColorStop(1, 'rgba(30,14,4,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -10 })); m.rotation.order = 'YXZ'; m.renderOrder = 2; scene.add(m); return m; })();
let W = 1, H = 1;
function resize() {
  W = innerWidth; H = innerHeight; cam.aspect = W / H; fit = W < H ? 1 : .74; cam.updateProjectionMatrix();
  R.setPixelRatio(Math.min(devicePixelRatio || 1, Q.pr)); R.setSize(W, H, false);
  const ext = W < H ? 50 : 62, s = sun.shadow.camera; s.left = s.bottom = -ext; s.right = s.top = ext; s.near = 10; s.far = 260; s.updateProjectionMatrix(); originKey = '';
}
addEventListener('resize', () => Q && resize());

/* ---------- light through the day ---------- */
const C3 = s => new THREE.Color(s);
const SKY = [ // t, sun, intensity, sky, ground, hemi, elevation, azimuth, night
  [0, '#ffdcaa', 3.7, '#c6cede', '#a8784a', .74, .40, 2.5, 0],
  [.30, '#fff1d8', 4.0, '#c2d2e8', '#b0845a', .84, .56, 2.15, 0],
  [.52, '#ffd29a', 3.8, '#c4c4d8', '#a0704c', .72, .38, 3.6, 0],
  [.63, '#ffa873', 3.3, '#a9a4d6', '#7d5a58', .80, .25, 3.8, .3],
  [.70, '#e07a8c', .7, '#7f7cc4', '#54486a', .95, .2, 3.85, .8],
  [.74, '#8fb0ff', .5, '#5a74b8', '#2c3050', .85, .7, 1.1, 1],
  [.90, '#a5bfff', 1.3, '#5a78c4', '#30365a', .85, .62, 1.3, 1],
  [.945, '#d898b0', .4, '#9a92cc', '#6a5868', .95, .36, 2.6, .7],
  [1, '#ffdcaa', 3.7, '#c6cede', '#a8784a', .74, .40, 2.5, 0],
].map(k => [k[0], C3(k[1]), k[2], C3(k[3]), C3(k[4]), ...k.slice(5)]);
const FIX = { day: .12, sunset: .60, night: .86 };
let clock = .08; const sunDir = new THREE.Vector3(), lightC = new THREE.Color();
function sky(dt) {
  if (save.time === 'cycle') clock = (clock + dt / 260) % 1; else { let d = FIX[save.time] - clock; clock += d * Math.min(1, dt * 2.5); }
  let i = 0; while (SKY[i + 1][0] < clock) i++; const a = SKY[i], b = SKY[i + 1], k = (clock - a[0]) / (b[0] - a[0]), L = j => a[j] + (b[j] - a[j]) * k;
  sun.color.lerpColors(a[1], b[1], k); sun.intensity = L(2); hemi.color.lerpColors(a[3], b[3], k); hemi.groundColor.lerpColors(a[4], b[4], k); hemi.intensity = L(5);
  const el = L(6), az = L(7); sunDir.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)); U.uNight.value = L(8); U.uSun.value.copy(sunDir);
  U.uSunC.value.copy(sun.color).multiplyScalar(Math.min(1.5, sun.intensity * .5));
  lightC.copy(sun.color).multiplyScalar(sun.intensity * .21).add(new THREE.Color().copy(hemi.color).multiplyScalar(hemi.intensity * .32)); dust.mat.uniforms.uLight.value.copy(lightC); dust.mat.uniforms.uSunV.value.copy(sunDir).transformDirection(cam.matrixWorldInverse);
}

/* ---------- car ---------- */
const car = { x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, a: -.25, w: 0, thr: 0, slip: 0, air: 0, ground: true, up: new THREE.Vector3(0, 1, 0), pitch: 0, roll: 0, sq: 0, sqv: 0, spin: 0, brake: 0, spec: CARS[0] };
car.x = 0; car.z = shore(0) + 13; car.y = height(car.x, car.z);
let model, models = {};
function setCar(id, bounce = true) {
  if (model) scene.remove(model.root); model = models[id] || (models[id] = buildCar(id, env)); scene.add(model.root); car.spec = CARS.find(c => c.id === id); if (bounce) car.sqv = -2.2;
  const ok = unlocked(id); model.mats.forEach(m => m.color.setScalar(ok ? 1 : .07));
}
const input = { on: false, x: 0, y: 0 };
const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), tgt = new THREE.Vector3();
function aim() { // finger -> point on the ground plane under the car
  v2.set(input.x / W * 2 - 1, -(input.y / H) * 2 + 1); ray.setFromCamera(v2, cam); const o = ray.ray.origin, d = ray.ray.direction; const t = (car.y + .4 - o.y) / Math.min(-.02, d.y); tgt.set(o.x + d.x * t, car.y + .4, o.z + d.z * t);
  return [tgt.x + world.ox - car.x, tgt.z + world.oz - car.z];
}
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const groundAt = (x, z, y) => { const h = height(x, z), r = world.rampAt(x, z); if (!r || r.y < h) return { y: h }; return r.y - y > .9 && r.y - h > .9 ? { y: h, wall: r.r } : { y: r.y, ramp: 1 }; };
let airT = 0, airX = 0, airZ = 0;
function physics(dt) {
  const s = car.spec, fx = Math.cos(car.a), fz = Math.sin(car.a); let vf = car.vx * fx + car.vz * fz, vl = -car.vx * fz + car.vz * fx; const sp = Math.hypot(car.vx, car.vz);
  let thr = 0, want = 0; const go = (input.on && mode === 'drive' || demo) && !wreck;
  if (go) {
    let tx, tz; if (demo) { const q = clockT * .55; tx = Math.cos(Math.sin(q) * 1.1); tz = Math.sin(Math.sin(q) * 1.1) - (inland(car.x, car.z) - 34) * .03; tx *= 25; tz *= 25; } else [tx, tz] = aim();
    const dist = Math.hypot(tx, tz), e = wrap(Math.atan2(tz, tx) - car.a);
    if (dist > 2.2) { want = THREE.MathUtils.clamp(e * 4.2, -s.turn, s.turn) * THREE.MathUtils.clamp(sp / 7, .3, 1); thr = THREE.MathUtils.clamp((dist - 1.5) / 9, .35, 1) * (Math.abs(e) > 2 ? .6 : 1); }
  }
  car.thr += (thr - car.thr) * Math.min(1, dt * 7); const d = inland(car.x, car.z);
  if (car.ground) {
    car.w += (want - car.w) * Math.min(1, dt * 9);
    const hp = testing ? 100 : save.hp[s.id], cap = s.vmax * (hp < 30 ? .68 : hp < 55 ? .86 : 1) * (d < 0 ? Math.max(.3, 1 + d * .05) : 1); vf += s.acc * car.thr * (1 - Math.max(0, vf) / cap) * dt;
    if (!go) vf *= Math.exp(-dt * (wreck ? 2.4 : 1.1)); if (d < 0) vf *= Math.exp(-dt * Math.min(1.4, -d * .1));
    // slope pulls the car a little
    const g = 5.5, e = 1; vf -= (height(car.x + fx * e, car.z + fz * e) - height(car.x - fx * e, car.z - fz * e)) / 2 * g * dt;
    vl *= Math.exp(-dt * s.grip); if (!go && Math.abs(vf) < .5) { vf *= Math.exp(-dt * 6); vl *= Math.exp(-dt * 6); car.w *= Math.exp(-dt * 8); }
  } else car.w *= Math.exp(-dt * .8);
  car.a = wrap(car.a + car.w * dt); car.slip = Math.min(1, Math.abs(vl) / 9);
  car.vx = fx * vf - fz * vl; car.vz = fz * vf + fx * vl;
  if (mode === 'drive' && !testing && !wreck) { if (d < DEEP) flood(); else if (d < WARN && !flood.w) { flood.w = 1; toast('Too deep! Turn back.', 1800); } else if (d > 0) flood.w = 0; }
  if (flood.on) { car.vx *= Math.exp(-dt * 1.5); car.vz *= Math.exp(-dt * 1.5); }
  if (d < -13) car.vz += (-13 - d) * 5 * dt; // the sea gently hands the car back
  const ox = car.x, oz = car.z; let nx = car.x + car.vx * dt, nz = car.z + car.vz * dt, gr = groundAt(nx, nz, car.y);
  if (gr.wall) { // glance off the side of a ramp and slide along it
    const r = gr.wall, u = (ox - r.x) * r.cx + (oz - r.z) * r.cz, v = -(ox - r.x) * r.cz + (oz - r.z) * r.cx, back = u > 14.9 && Math.abs(v) < 3.6, sg = back ? 1 : Math.sign(v) || 1, ux = back ? r.cx : -r.cz * sg, uz = back ? r.cz : r.cx * sg, vn = car.vx * ux + car.vz * uz;
    if (vn < 0) { car.vx -= ux * vn * 1.4; car.vz -= uz * vn * 1.4; if (vn < -4) { A.thud(-vn * .03); shake = Math.min(1, -vn * .05); hurt(-vn, .6); } }
    nx = ox + ux * .05 + car.vx * dt; nz = oz + uz * .05 + car.vz * dt; gr = groundAt(nx, nz, car.y); if (gr.wall) { nx = ox + ux * .05; nz = oz + uz * .05; gr = { y: height(nx, nz) }; }
  }
  car.x = nx; car.z = nz; const gy0 = car.gy ?? gr.y; car.gy = gr.y; const slopeV = THREE.MathUtils.clamp((gr.y - gy0) / dt, -14, 11);
  car.vy -= 21 * dt; car.y += car.vy * dt;
  if (car.y <= gr.y + (car.ground ? .03 : 0)) {
    const imp = slopeV - car.vy; if (!car.ground && airT > .25) { land(imp); } car.y = gr.y; car.vy = Math.max(slopeV, -14); car.ground = true; airT = 0;
  } else if (car.y - gr.y > .12) { if (car.ground) { airT = 0; airX = car.x; airZ = car.z; } car.ground = false; airT += dt; }
  const R0 = 1.25 + (s.len - 2) * .35;
  for (const c of [...world.cols]) { const dx = car.x - c.x, dz = car.z - c.z, rr = c.r + R0, q = dx * dx + dz * dz; if (q > rr * rr || car.y > height(c.x, c.z) + c.h) continue; const l = Math.sqrt(q) || 1, ux = dx / l, uz = dz / l, vn = car.vx * ux + car.vz * uz; if (c.brk && vn < -8) { world.breakCactus(c, car); car.vx *= .55; car.vz *= .55; A.crack(); A.thud(.35); shake = .7; puff(8, 1); hurt(-vn); continue; } car.x = c.x + ux * rr; car.z = c.z + uz * rr; if (vn < 0) { car.vx -= ux * vn * 1.35; car.vz -= uz * vn * 1.35; if (vn < -4) { A.thud(-vn * .03); shake = Math.min(1, -vn * .05); puff(8, 1); hurt(-vn); } } car.gy = undefined; }
  world.smash(car, R0, (c, v) => { A.crack(); shake = Math.max(shake, Math.min(.35, v * .02)); for (let i = 0; i < 4; i++) dust.emit(c.x, c.y + .5, c.z, (Math.random() - .5) * 5, 2, (Math.random() - .5) * 5, .6, 2.4, .9, .3); });
  const spf = Math.abs(car.vx * fx + car.vz * fz); car.spin += (car.vx * fx + car.vz * fz) * dt;
  car.acc = (vf - (car.pvf || 0)) / dt; car.pvf = vf;
  if (mode === 'drive' && !testing && !wreck) odo(Math.hypot(car.vx, car.vz) * dt);
  return spf;
}
const kmh = () => Math.hypot(car.vx, car.vz) * 3.6 * 1.4;
function land(imp) {
  const m = Math.hypot(car.x - airX, car.z - airZ); A.thud(imp * .04); shake = Math.min(1, imp * .045); car.sqv = -Math.min(6, imp * .4); puff(18, 1.4);
  if (airT > .75 && m > 9 && !wreck && mode === 'drive' && !testing) toast(`Big air: ${m.toFixed(0)} m`, 1400);
}
function puff(n, k) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28; dust.emit(car.x + Math.cos(a) * 1.4, car.y + .3, car.z + Math.sin(a) * 1.4, Math.cos(a) * 5 * k + car.vx * .3, 1.4, Math.sin(a) * 5 * k + car.vz * .3, 1, 4.5 * k, 1.5, .42); } }

/* ---------- progress ---------- */
let since = 0;
function odo(m) {
  const before = CARS.map(c => unlocked(c.id)); save.km[car.spec.id] += m * 1.4 / 1000 * KM_SCALE;
  CARS.forEach((c, i) => { if (!before[i] && unlocked(c.id)) unlockQ.push(c); });
  if (unlockQ.length && !$('unlock').classList.contains('on')) showUnlock(); if ((since += m) > 40) { since = 0; persist(); }
}
const unlockQ = [];
function showUnlock() {
  const l = unlockQ.splice(0); $('uName').textContent = l.map(c => c.name).join(' + '); $('uSub').textContent = l[0].id === 'hauler' ? 'Scorpion and ML 550 both passed 500 km. The truck is yours.' : `You drove ${f0(AT[l[0].id])} km. ${l.length > 1 ? 'Two new cars are' : 'It is'} in the garage.`;
  $('unlock').classList.add('on'); A.chime(); persist(); clearTimeout(showUnlock.t); showUnlock.t = setTimeout(() => $('unlock').classList.remove('on'), 6500);
}
function next() { // [label, done, need]
  for (const id of ['mazda', 'bmw']) if (!unlocked(id)) return [CARS.find(c => c.id === id).name, total(), AT[id]];
  if (!unlocked('atlas')) return ['2 new cars', total(), NEED_FIRST];
  if (!unlocked('hauler')) { const id = car.spec.id === 'atlas' && save.km.atlas < NEED_EACH ? 'atlas' : car.spec.id === 'scorpion' && save.km.scorpion < NEED_EACH ? 'scorpion' : save.km.scorpion < NEED_EACH ? 'scorpion' : 'atlas'; return [`Truck: ${CARS.find(c => c.id === id).name}`, save.km[id], NEED_EACH]; }
  return null;
}
const f0 = n => Math.floor(n).toLocaleString('en-US');
let toastT; function toast(s, ms = 2200) { const t = $('toast'); t.textContent = s; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }

/* ---------- frame ---------- */
let mode = 'menu', demo = false, testing = false, clockT = 0, shake = 0, originKey = '', camK = 0, view = 0; const camP = new THREE.Vector3(), look = new THREE.Vector3(), la = new THREE.Vector2();
const M4 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
let zoomS = 0, dustAcc = 0, smokeAcc = 0, was = false, look0 = false;
function origin(force) {
  const cx = Math.floor(car.x / CH), cz = Math.floor(car.z / CH), k = cx + ',' + cz; if (k === originKey && !force) return;
  const [px, pz] = originKey ? originKey.split(',').map(Number) : [NaN, NaN]; // hysteresis stops refills when weaving over a border
  if (originKey && !force && Math.abs(car.x - (px + .5) * CH) < CH * .62 && Math.abs(car.z - (pz + .5) * CH) < CH * .62) return;
  const dx = world.ox - cx * CH, dz = world.oz - cz * CH; originKey = k; world.refill(cx, cz, W < H ? 2 : 3); setOrigin(world.ox, world.oz); tracks.rebase(world.ox, world.oz); camP.x += dx; camP.z += dz; look.x += dx; look.z += dz;
}
function pose(dt) {
  const fx = Math.cos(car.a), fz = Math.sin(car.a), s = car.spec;
  if (car.ground) { const e = 1.3, r = world.rampAt(car.x, car.z), hh = (x, z) => { const h = height(x, z); if (!r || Math.abs(r.y - car.y) > .6) return h; const q = world.rampAt(x, z); return q ? Math.max(q.y, h) : h; }; Y.set(hh(car.x - e, car.z) - hh(car.x + e, car.z), 2 * e, hh(car.x, car.z - e) - hh(car.x, car.z + e)).normalize(); if (Y.y < .75) { Y.y = .75; Y.normalize(); } car.up.lerp(Y, Math.min(1, dt * 11)).normalize(); }
  else { X.set(fx, 0, fz); Y.set(0, 1, 0).addScaledVector(X, THREE.MathUtils.clamp(-car.vy * .035, -.4, .4)).normalize(); car.up.lerp(Y, Math.min(1, dt * 1.6)).normalize(); }
  Y.copy(car.up); X.set(fx, 0, fz).addScaledVector(Y, -(fx * Y.x + fz * Y.z)).normalize(); Z.crossVectors(X, Y); M4.makeBasis(X, Y, Z); model.root.quaternion.setFromRotationMatrix(M4);
  model.root.position.set(car.x - world.ox, car.y, car.z - world.oz);
  car.sqv += (-car.sq * 130 - car.sqv * 11) * dt; car.sq = THREE.MathUtils.clamp(car.sq + car.sqv * dt, -.22, .2);
  const sp = Math.hypot(car.vx, car.vz), lat = -car.vx * fz + car.vz * fx; car.pitch += (THREE.MathUtils.clamp((car.acc || 0) * .0045, -.09, .075) - car.pitch) * Math.min(1, dt * 7); car.roll += (THREE.MathUtils.clamp(car.w * sp * .0022 + lat * .006, -.13, .13) - car.roll) * Math.min(1, dt * 7);
  const rum = car.ground ? Math.sin(clockT * 47) * .010 * Math.min(1, sp / 14) : 0; model.body.position.y = car.sq + rum; model.body.rotation.set(-car.roll, 0, car.pitch);
  for (const w of model.wheels) { w.spin.rotation.z = -car.spin / w.r; if (w.front) w.steer.rotation.y = -THREE.MathUtils.clamp(car.w * .28 - lat * .02, -.55, .55); w.steer.position.y = w.y0 + (car.ground ? rum * -1.5 : -.1); }
  blob.position.set(car.x - world.ox, Math.max(car.gy ?? car.y, height(car.x, car.z)) + .24, car.z - world.oz); blob.rotation.set(-Math.PI / 2, -car.a, 0); blob.scale.set(s.len * 2.75, R.shadowMap.enabled ? 3.5 : 5, 1); if (!R.shadowMap.enabled) { blob.position.x += .5; blob.position.z -= .35; } blob.visible = car.y - blob.position.y < .6;
  // dust, spray, tracks
  const rw = model.rear, rx = rw[0], rz = rw[2], d = inland(car.x, car.z), wl = [car.x + fx * rx + fz * rz, car.z + fz * rx - fx * rz], wr = [car.x + fx * rx - fz * rz, car.z + fz * rx + fx * rz];
  if (car.ground && sp > 2.5) {
    const wet = d < .5, wetsand = d < 4.5; dustAcc += dt * (wet ? 60 : wetsand ? 10 : 1) * (wet ? sp / 14 : wetsand ? sp / 14 : (12 + sp * 4.6 + car.slip * 90 + car.thr * 24)) * (Q.dust / 1100 * .6 + .4);
    while (dustAcc > 1) { dustAcc--; const w = Math.random() < .5 ? wl : wr, j = () => Math.random() - .5, kx = j() * .5, kz = j() * .5, back = Math.random() * sp * dt;
      const x = w[0] + kx - car.vx * dt * Math.random(), z = w[1] + kz - car.vz * dt * Math.random();
      if (wet) dust.emit(x, .1, z, car.vx * .35 + j() * 6, 3 + Math.random() * 4.5, car.vz * .35 + j() * 6, .3, 1.7, .7, .75, 1);
      else dust.emit(x, car.y + .25, z, -car.vx * .10 + fx * -2 + j() * 2.2, .7 + Math.random() * 1.1, -car.vz * .10 + fz * -2 + j() * 2.2, .7, 3.2 + sp * .11 + car.slip * 1.6, 1.5 + Math.random() * 1.7, .34 + Math.min(.42, sp * .011 + car.slip * .22)); }
  }
  const hp = testing ? 100 : save.hp[s.id], fixing = mode === 'menu' && fixLeft(s.id) > 0; if (wreck || hp < 55 || fixing) {
    smokeAcc += dt * (wreck ? 26 : hp < 30 ? 22 : 9); const bx = wreck ? 0 : s.len * (s.id === 'scorpion' ? -.55 : .6), j = () => Math.random() - .5;
    while (smokeAcc > 1) { smokeAcc--; if (save.wet[s.id] && hp <= 0) { dust.emit(car.x + j() * 2, .3, car.z + j() * 2, j(), 1.4, j(), .4, 1.8, .9, .35, 2, 1); continue; } const dark = wreck ? .05 : hp < 30 ? .25 : .9; dust.emit(car.x + fx * bx + j() * .5, car.y + 1.1, car.z + fz * bx + j() * .5, car.vx * .3 + j(), 2.2 + Math.random(), car.vz * .3 + j(), .5, 2.6 + (wreck ? 1.8 : 0), 1.3 + Math.random() * (wreck ? 1.6 : .8), .55, 2, dark); if ((wreck || hp < 15) && Math.random() < .5) dust.emit(car.x + fx * bx + j() * .8, car.y + .9, car.z + fz * bx + j() * .8, j(), 2.5, j(), .5, 1.3, .45, .95, 3); }
  }
  // tuned petrol engine: flames from the twin pipes when you lift off at speed
  if (s.id === 'mazda' && was && !input.on && sp > 13 && !wreck) { A.crack(); for (let i = 0; i < 9; i++) for (const q of [-.4, .4]) { const k = 2.45 + i * .11; dust.emit(car.x - fx * k - fz * q, car.y + .34, car.z - fz * k + fx * q, car.vx * .85 - fx * 3, .3, car.vz * .85 - fz * 3, .45, .85, .16 + i * .03, 1, 3); } } was = input.on;
  tracks.add(wl, wr, rw[4] * 1.5, car.ground && d > 1 && !world.rampAt(car.x, car.z), world.ox, world.oz);
  const n = U.uNight.value, br = !input.on && sp > 1 ? 1 : 0; model.lampMat.color.setRGB(.75 + n * .6, .72 + n * .5, .6 + n * .3); model.tailMat.color.setRGB(.35 + n * .5 + br * .6, .03, .03);
  U.uCar.value.set(car.x - world.ox, car.y, car.z - world.oz); U.uHead.value.set(fx, fz, 0, mode === 'menu' ? 0 : Math.max(0, n - .15) * 1.2);
}
function camera(dt) {
  const cx = car.x - world.ox, cz = car.z - world.oz, sp = Math.hypot(car.vx, car.vz), k = 1 - Math.exp(-dt * 2.6);
  view += ((mode === 'menu' ? 1 : 0) - view) * (1 - Math.exp(-dt * 3.4)); if (Math.abs(view - (mode === 'menu' ? 1 : 0)) < .0005) view = mode === 'menu' ? 1 : 0;
  la.x += (car.vx * .27 - la.x) * k; la.y += (car.vz * .26 - la.y) * k; zoomS += (sp / 36 - zoomS) * (1 - Math.exp(-dt * 1.2));
  const D = (60 + zoomS * 16) * fit, el = .98, az = .10; const vr = view * view * (3 - 2 * view);
  X.set(cx + la.x + Math.sin(az) * Math.cos(el) * D, car.y + Math.sin(el) * D, cz + la.y + Math.cos(az) * Math.cos(el) * D); Y.set(cx + la.x, car.y, cz + la.y);
  const oa = car.a + 1.02 + Math.sin(clockT * .22) * .5, big = car.spec.len > 3 ? 1.62 : 1, md = (W < H ? 19 : 13.5) * big, me = .50; Z.set(cx + Math.cos(oa) * Math.cos(me) * md, car.y + Math.sin(me) * md + .6, cz + Math.sin(oa) * Math.cos(me) * md);
  Z.y = Math.max(Z.y, height(Z.x + world.ox, Z.z + world.oz) + 1.5);
  camP.lerpVectors(X, Z, vr); X.set(cx, car.y + (W < H ? -.9 : .4), cz); if (W >= H) X.x += 0; look.lerpVectors(Y, X, vr);
  // smooth vertical motion so bumps do not shake the view
  cam.position.copy(camP); if (!look0) { car.cy = car.y; look0 = true; } car.cy += (car.y - car.cy) * (1 - Math.exp(-dt * 3.5)); const dy = (car.cy - car.y) * (1 - vr); cam.position.y += dy; look.y += dy;
  shake *= Math.exp(-dt * 6); if (shake > .01) { cam.position.x += (Math.random() - .5) * shake * 1.1; cam.position.y += (Math.random() - .5) * shake * 1.1; }
  cam.lookAt(look); if (W >= H && vr > 0) { cam.setViewOffset(W, H, W * .17 * vr, 0, W, H); } else if (cam.view) cam.clearViewOffset(); cam.updateMatrixWorld();
  const sx = Math.round(look.x / 2) * 2, sz = Math.round((look.z - 6 * (1 - vr)) / 2) * 2; sun.target.position.set(sx, 0, sz); sun.position.copy(sun.target.position).addScaledVector(sunDir, 120);
  const st = ground.geometry.userData.step; ground.position.set(Math.round(cx / st) * st, 0, Math.round((cz - 14) / st) * st);
}
function step(dt) {
  if (wreck && (wreck += dt) > 4.5 && mode === 'drive') setMode('menu');
  clockT += dt; U.uTime.value = clockT % 3600; sky(dt); const n = Math.max(1, Math.ceil(dt / .0125)); for (let i = 0; i < n; i++) physics(dt / n);
  origin(); pose(dt); world.update(dt, clockT); dust.update(dt, world.ox, world.oz); tracks.update(dt); gulls.update(dt, clockT, car, world.ox, world.oz, Q.gulls); camera(dt);
  const show = input.on && mode === 'drive'; ring.visible = show; if (show) { aim(); ring.position.set(tgt.x, height(tgt.x + world.ox, tgt.z + world.oz) + .4, tgt.z); if (ring.position.y < .3) ring.position.y = .3; ring.scale.setScalar(1.15 + Math.sin(clockT * 7) * .08); }
  const s01 = Math.hypot(car.vx, car.vz) / 36; A.drive(s01, car.thr, car.slip, !car.ground, inland(car.x, car.z), clockT, car.spec.id === 'hauler', mode === 'drive' && !testing);
}
let lastT = 0, hudT = 0, fpsN = 0, fpsT = 0, fps = 60, slow = 0, running = true; const frameCbs = [];
function frame(t) {
  if (!running) return; requestAnimationFrame(frame); const raw = (t - lastT) / 1000; lastT = t; if (raw <= 0) return; const dt = Math.min(raw, .05);
  if ($('settings').classList.contains('on')) { A.drive(0, 0, 0, false, 999, clockT, false, false); return; } // paused behind Settings
  step(dt); R.render(scene, cam); for (const f of frameCbs) f(raw);
  fpsN++; fpsT += raw; if (fpsT > .5) { fps = fpsN / fpsT; fpsN = fpsT = 0; if (save.q === 'auto' && !testing && mode === 'drive') { slow = fps < 38 ? slow + 1 : 0; if (slow > 7 && level !== 'low') { slow = 0; const l = ORDER[ORDER.indexOf(level) - 1]; save.autoQ = l; applyLevel(l); persist(); } } }
  if ((hudT += raw) > .1) { hudT = 0; hud(); }
}
function hud() {
  if (mode !== 'drive') return; $('spd').textContent = Math.round(kmh()); $('odo').textContent = f0(save.km[car.spec.id]) + ' km'; $('fps').textContent = save.fps ? Math.round(fps) + ' FPS' : '';
  const hp = save.hp[car.spec.id]; $('hpb').style.transform = `scaleX(${hp / 100})`; $('hpb').style.background = hp < 30 ? '#ff5a3c' : hp < 55 ? '#ffb648' : '#8fd17a';
  const n = next(); $('goal').hidden = !n; if (n) { $('gl').textContent = n[0]; $('gv').textContent = `${f0(n[1])} / ${f0(n[2])} km`; $('gb').style.transform = `scaleX(${Math.min(1, n[1] / n[2])})`; }
}

/* ---------- phone quality test ---------- */
const gpu = () => { try { const g = R.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)).replace(/ANGLE \(|\)$/g, '').split(',').slice(0, 2).join(' ').trim(); } catch (e) { return 'Unknown'; } };
const wait = ms => new Promise(r => setTimeout(r, ms));
const measure = (skip, secs) => new Promise(res => { let n = 0, T = 0; const l = []; const f = dt => { if (n++ < skip) return; l.push(dt); T += dt; if (T >= secs || document.hidden) { frameCbs.splice(frameCbs.indexOf(f), 1); l.sort((a, b) => a - b); res({ fps: l.length / T, low: 1 / l[Math.min(l.length - 1, Math.floor(l.length * .95))] }); } }; frameCbs.push(f); });
async function phoneTest() {
  if (testing) return; const back = mode; testing = true; demo = true; closeSheets(); document.body.dataset.mode = 'test'; mode = 'drive'; $('test').classList.add('on'); $('tDone').hidden = true; $('tRun').hidden = false;
  const res = {}; let pick = 'low';
  for (const [i, l] of [...ORDER].reverse().entries()) {
    $('tLvl').textContent = LEVELS[l].label; $('tBar').style.transform = `scaleX(${(i + .3) / 4})`; applyLevel(l); const m = await measure(14, 2.2); res[l] = Math.round(m.fps);
    if (m.fps >= 52 && m.low >= 30) { pick = l; break; }
  }
  $('tBar').style.transform = 'scaleX(1)'; applyLevel(pick); save.autoQ = pick; save.q = 'auto';
  save.test = { q: pick, fps: res[pick], gpu: gpu(), res: `${R.domElement.width} × ${R.domElement.height}`, date: new Date().toISOString().slice(0, 10) }; persist();
  $('tRun').hidden = true; $('tDone').hidden = false; $('tRes').textContent = LEVELS[pick].label; $('tInfo').textContent = `${save.test.fps} FPS at ${save.test.res}`; $('tGpu').textContent = save.test.gpu;
  const verdict = { ultra: 'Top phone. Everything is switched on.', high: 'Strong phone. Full shadows, dust and grass.', medium: 'Good phone. Sharp picture with lighter grass and dust.', low: 'Smooth driving first. Shadows are simplified.' }; $('tSay').textContent = verdict[pick];
  await new Promise(r => { $('tOk').onclick = r; });
  $('test').classList.remove('on'); demo = false; testing = false; car.vx = car.vz = 0; setMode(back === 'drive' ? 'drive' : 'menu');
}

/* ---------- screens ---------- */
let idx = CARS.findIndex(c => c.id === save.car);
setInterval(() => { if (mode === 'menu' && !testing && (save.fix[CARS[idx].id])) garage(); }, 500);
function setMode(m) { heal(); $('toast').classList.remove('on'); if (m === 'menu') { car.w = 0; if (inland(car.x, car.z) < 7) { car.z = shore(car.x) + 13; car.y = height(car.x, car.z); car.gy = undefined; car.vx = car.vz = car.vy = 0; } } mode = m; document.body.dataset.mode = m; input.on = false; if (m === 'menu') { idx = CARS.findIndex(c => c.id === save.car); garage(); persist(); } else hud(); }
function garage() {
  const c = CARS[idx], ok = unlocked(c.id); setCar(c.id, car.spec !== c);
  $('cName').textContent = c.name; $('cTag').textContent = c.tag; ['sSpeed', 'sAcc', 'sGrip'].forEach((k, i) => $(k).style.transform = `scaleX(${c.stats[i]})`); $('cKm').textContent = f0(save.km[c.id]) + ' km driven';
  $('dots').innerHTML = CARS.map((k, i) => `<i class="${i === idx ? 'on' : ''}${unlocked(k.id) ? '' : ' lk'}"></i>`).join('');
  const left = ok ? fixLeft(c.id) : 0, hp = Math.round(save.hp[c.id]); $('go').disabled = !ok || left > 0; $('go').textContent = !ok ? 'Locked' : left ? 'Repairing ' + mmss(left) : 'Drive';
  $('fix').hidden = !ok || left > 0 || hp >= 100; $('fix').textContent = `Repair (${mmss(fixTime(c.id))})`; $('sHp').style.transform = `scaleX(${left ? 1 - left / REPAIR_MS : hp / 100})`; if (ok && left && hp <= 0 && !save.wet[c.id]) model.mats.forEach(m => m.color.setScalar(.035)); const L = $('lock'); L.hidden = ok; $('stats').hidden = !ok;
  if (!ok) L.innerHTML = c.id === 'hauler' ? row('Scorpion', save.km.scorpion, NEED_EACH) + row('ML 550', save.km.atlas, NEED_EACH) + '<p>Drive 500 km in each of these two cars.</p>' : row('Total distance', total(), AT[c.id]) + `<p>Drive ${f0(AT[c.id])} km in any car to unlock it.</p>`;
}
const row = (n, a, b) => `<div class="pr"><span>${n}</span><b>${f0(Math.min(a, b))} / ${f0(b)} km</b><u><i style="transform:scaleX(${Math.min(1, a / b)})"></i></u></div>`;
function pickCar(d) { idx = (idx + d + CARS.length) % CARS.length; if (unlocked(CARS[idx].id)) { save.car = CARS[idx].id; persist(); } garage(); }
$('prev').onclick = () => pickCar(-1); $('next').onclick = () => pickCar(1);
$('fix').onclick = () => { startFix(CARS[idx].id); garage(); };
$('go').onclick = () => { if (!unlocked(CARS[idx].id) || fixLeft(CARS[idx].id)) return; save.car = CARS[idx].id; persist(); A.initAudio(); setMode('drive'); if (!save.seen.hint) $('hint').classList.add('on'); };
$('home').onclick = () => { setMode('menu'); };
$('gear').onclick = $('gear2').onclick = () => { A.initAudio(); settings(); $('settings').classList.add('on'); };
$('close').onclick = () => closeSheets(); $('unlock').onclick = () => $('unlock').classList.remove('on');
function closeSheets() { $('settings').classList.remove('on'); }
function settings() {
  document.querySelectorAll('[data-q]').forEach(b => b.classList.toggle('on', b.dataset.q === save.q)); document.querySelectorAll('[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === save.time));
  $('oSound').setAttribute('aria-checked', save.sound); $('oFps').setAttribute('aria-checked', save.fps);
  $('qNow').textContent = save.q === 'auto' ? `Auto is using ${LEVELS[level].label}.` : 'Set by you.'; $('tLast').textContent = save.test ? `Last test: ${LEVELS[save.test.q].label}, ${save.test.fps} FPS, ${save.test.gpu}` : 'Not tested yet.'; $('ver').textContent = VERSION; $('bld').textContent = BUILD; $('tot').textContent = f0(total()) + ' km';
  $('diagTx').hidden = true; $('diagMsg').textContent = '';
  $('reset').textContent = 'Reset progress'; delete $('reset').dataset.sure;
}
document.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { save.q = b.dataset.q; applyLevel(save.q === 'auto' ? save.autoQ || 'medium' : save.q); persist(); settings(); });
document.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { save.time = b.dataset.t; persist(); settings(); });
$('oSound').onclick = () => { save.sound = !save.sound; A.setSound(save.sound); persist(); settings(); }; $('oFps').onclick = () => { save.fps = !save.fps; persist(); settings(); hud(); };
$('tGo').onclick = phoneTest;

/* ---------- update from the app store ---------- */
const STORE = 'https://cncvzoekquuegkclkbtg.supabase.co', KEY = 'sb_publishable_4ikqCCz5pf331tPYWErzHQ_bF-z99t4'; // public read-only key, same as the store page
const newer = (a, b) => { const p = v => String(v).replace(/^v/i, '').split('.').map(n => parseInt(n) || 0), x = p(a), y = p(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
let updUrl = null;
$('upd').onclick = async () => {
  if (updUrl) { persist(); location.href = updUrl; return; }
  const b = $('upd'), m = $('updMsg'); b.disabled = true; b.textContent = 'Checking...'; m.textContent = '';
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), 12000);
  try {
    const r = await fetch(STORE + '/rest/v1/apps?select=version,file_path&name=eq.DriverBro&limit=1', { headers: { apikey: KEY }, cache: 'no-store', signal: ac.signal }); if (!r.ok) throw 0; const a = (await r.json())[0];
    if (a && a.file_path && newer(a.version, VERSION)) { updUrl = STORE + '/storage/v1/object/public/apks/' + encodeURIComponent(a.file_path); b.textContent = 'Download ' + a.version; m.textContent = 'New version found. Open the downloaded file to install it. Your km stay saved.'; }
    else { b.textContent = 'Check for update'; m.textContent = 'You have the newest version.'; }
  } catch (e) { b.textContent = 'Check for update'; m.textContent = 'Could not reach the app store. Check your internet and try again.'; }
  clearTimeout(to); b.disabled = false;
};
/* ---------- diagnostic report ---------- */
canvas.addEventListener('webglcontextlost', () => __log('WebGL context lost')); canvas.addEventListener('webglcontextrestored', () => __log('WebGL context restored'));
const VIEW = () => { // draws one frame and measures how much of it is pure black, by thirds of the screen
  const g = R.getContext(), w = g.drawingBufferWidth, h = g.drawingBufferHeight, a = new Uint8Array(w * h * 4); R.render(scene, cam); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, a); const k = [0, 0, 0]; for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) { const i = (y * w + x) * 4; if (a[i] + a[i + 1] + a[i + 2] < 6) k[2 - Math.min(2, Math.floor(y / h * 3))]++; } return 'black top/mid/bottom ' + k.map(v => (v / (w * h / 27) * 100).toFixed(1) + '%').join(' ') + ', glError ' + g.getError(); };
function report() {
  const g = R.getContext(), t = f => { try { return f(); } catch (e) { return 'failed: ' + e.message; } }, i = R.info;
  return ['DriverBro ' + VERSION + ' build ' + BUILD, 'Time: ' + new Date().toISOString(), 'Phone: ' + navigator.userAgent, 'GPU: ' + gpu(), 'WebGL: ' + t(() => g.getParameter(g.VERSION)) + ', max texture ' + t(() => g.getParameter(g.MAX_TEXTURE_SIZE)) + ', lost ' + g.isContextLost(),
    `Screen: ${innerWidth}x${innerHeight} @${devicePixelRatio}, drawing ${canvas.width}x${canvas.height}`, `Memory: ${navigator.deviceMemory || '?'} GB, cores ${navigator.hardwareConcurrency || '?'}`, `Graphics: ${save.q}, using ${level}, ${Math.round(fps)} FPS`, 'Phone test: ' + (save.test ? `${save.test.q}, ${save.test.fps} FPS, ${save.test.res}, ${save.test.date}` : 'none'),
    'Picture: ' + t(VIEW), `Scene: ${i.memory.geometries} geometries, ${i.memory.textures} textures, ${i.render.triangles} triangles, ${i.render.calls} calls`, `Car: ${car.spec.name} at ${car.x.toFixed(1)}, ${car.y.toFixed(1)}, ${car.z.toFixed(1)}, facing ${car.a.toFixed(2)}, ground ${car.ground}`, `Sky: ${save.time}, clock ${clock.toFixed(3)}, night ${U.uNight.value.toFixed(2)}`,
    'Km: ' + JSON.stringify(save.km, (k, v) => typeof v === 'number' ? Math.round(v * 10) / 10 : v), 'Condition: ' + JSON.stringify(save.hp, (k, v) => typeof v === 'number' ? Math.round(v) : v), 'Repair left: ' + (CARS.filter(c => fixLeft(c.id)).map(c => c.name + ' ' + mmss(fixLeft(c.id))).join(', ') || 'none'), 'Sound: ' + save.sound, 'Saved to: ' + (phone ? 'phone file, ' + (parse(phone.load()) ? 'ok' : 'FAILED') : 'browser'), 'Errors: ' + (__errs().length ? '\n' + __errs().join('\n') : 'none')].join('\n');
}
$('diag').onclick = async () => {
  const tx = $('diagTx'), r = report(); tx.value = r; tx.hidden = false; let ok = false; tx.focus(); tx.select(); tx.setSelectionRange(0, r.length); try { ok = document.execCommand('copy'); } catch (e) {} if (!ok) try { await navigator.clipboard.writeText(r); ok = true; } catch (e) {}
  if (ok) { getSelection().removeAllRanges(); tx.blur(); } $('diagMsg').textContent = ok ? 'Copied. Now paste it in your message.' : 'Could not copy by itself. Hold the text below, select all and copy.';
};
$('reset').onclick = e => { const b = e.currentTarget; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to erase all km'; return; } for (const k in save.km) { save.km[k] = 0; save.hp[k] = 100; } save.fix = {}; save.car = 'nomad'; persist(); closeSheets(); setMode('menu'); };

/* ---------- pull down closes Settings ---------- */
{ const sh = $('settings'); let y0 = null, x0 = 0, dy = 0, t0 = 0;
  sh.addEventListener('touchstart', e => { y0 = e.touches.length === 1 && sh.scrollTop <= 0 && e.target.id !== 'diagTx' ? e.touches[0].clientY : null; x0 = e.touches[0].clientX; dy = 0; t0 = performance.now(); }, { passive: true });
  sh.addEventListener('touchmove', e => { if (y0 === null) return; const d = e.touches[0].clientY - y0; if (dy === 0 && (d < 6 || Math.abs(e.touches[0].clientX - x0) > d)) { if (d < -6) y0 = null; return; } dy = Math.max(1, d); if (e.cancelable) e.preventDefault(); sh.style.transition = 'none'; sh.style.transform = `translateY(${dy}px)`; }, { passive: false });
  const end = () => { if (y0 === null) return; const fast = dy > 40 && dy / (performance.now() - t0) > .5; sh.style.transition = sh.style.transform = ''; if (dy > 110 || fast) closeSheets(); y0 = null; dy = 0; };
  sh.addEventListener('touchend', end); sh.addEventListener('touchcancel', end); }

/* ---------- one finger ---------- */
let pid = null, sx0 = 0;
canvas.addEventListener('pointerdown', e => { if (pid !== null) return; pid = e.pointerId; sx0 = e.clientX; input.x = e.clientX; input.y = e.clientY; if (mode === 'drive' && !testing) { A.initAudio(); input.on = true; if ($('hint').classList.contains('on')) { $('hint').classList.remove('on'); save.seen.hint = 1; persist(); } } });
addEventListener('pointermove', e => { if (e.pointerId !== pid) return; input.x = e.clientX; input.y = e.clientY; });
const up = e => { if (e.pointerId !== pid) return; pid = null; input.on = false; if (mode === 'menu' && e.type === 'pointerup' && Math.abs(e.clientX - sx0) > 45) pickCar(e.clientX < sx0 ? 1 : -1); };
addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('visibilitychange', () => { persist(); if (document.hidden) { running = false; input.on = false; pid = null; A.pauseAudio(true); } else if (!running && !window.DB_MANUAL) { running = true; lastT = performance.now(); A.pauseAudio(false); requestAnimationFrame(frame); } });
window.__back = () => { if (testing) return true; if ($('settings').classList.contains('on')) { closeSheets(); return true; } if (mode === 'drive') { setMode('menu'); return true; } persist(); return false; };

/* ---------- start ---------- */
A.setSound(save.sound);
applyLevel(save.q === 'auto' ? save.autoQ || 'medium' : save.q); setCar(save.car); setMode('menu'); view = 1; origin(true); step(.016);
persist(); if (save.back) { toast(`Found your lost ${f0(save.back)} km`, 5000); delete save.back; persist(); }
window.DB = { pick: id => { idx = CARS.findIndex(c => c.id === id); if (unlocked(id)) save.car = id; garage(); }, car, save, input, step, R, scene, cam, world, dust, setMode, applyLevel, sky: v => { save.time = 'x'; FIX.x = v; clock = v; }, draw: () => R.render(scene, cam), garage, info: R.info, stop: () => { running = false; }, phoneTest, setCar, get level() { return level; } };
document.fonts.ready.then(() => { document.body.classList.add('ready'); if (window.DB_MANUAL) return; requestAnimationFrame(t => { lastT = t; requestAnimationFrame(frame); }); if (!save.test) wait(700).then(phoneTest); });
