// A second, tiny game on the same engine: a green island, one buggy, coins to collect. It uses only src/engine/.
import * as THREE from 'three';
import { U, makeGround, groundGeometry, tileGround, makeSky, Weather, Post, Vehicle, Dust, Tracks, Touch, Save, Governor, Debris, crash, dress, fresh, sheet, panel, panelMat, wreckable, sound, geo } from '../src/engine/index.js';

/* ---- the land, once for the wheels and once for the picture ---- */
const S = Math.sin, inland = (x, z) => 170 + 16 * S(x * .021) + 14 * S(z * .027 + 1) - Math.hypot(x, z);
const height = (x, z) => { const d = inland(x, z); return d < 0 ? Math.max(d * .07, -1.4) : 1.6 * (1 - Math.exp(-d / 14)) + Math.min(1, d / 60) * (4 + 2.6 * S(x * .045) + 2.4 * S(z * .05 + 2)); };
const SHAPE = {
  uniforms: {}, ripples: 0,
  glsl: `float inlandL(vec2 p){ return 170.+16.*sin(p.x*.021)+14.*sin(p.y*.027+1.)-length(p); }
    vec2 tideL(vec2 p){ return vec2(.05*p.x,.11*p.y); }
    float heightL(vec2 p){ float d=inlandL(p); return d<0.?max(d*.07,-1.4):1.6*(1.-exp(-d/14.))+min(1.,d/60.)*(4.+2.6*sin(p.x*.045)+2.4*sin(p.y*.05+2.)); }`,
  land: `sand=mix(vec3(.86,.74,.50),mix(vec3(.13,.27,.07),vec3(.30,.42,.12),smoothstep(.3,.7,n1.r*.6+n2.g*.4)),smoothstep(9.,16.,d+5.*(n2.r-.5)));`,
};
/* ---- the car: how it drives, how it sounds, what it looks like ---- */
const SPEC = { vmax: 27, acc: 9, turn: 2.4, phys: { m: .8, br: .9, rg: 1.02, ff: .46, hc: .5, h: 1.5, sag: .2, z: .4, mu: 1.5, lat: .42, drive: '4', gears: 4, lock: .5, pk: .7, abs: 1, tc: 1, esc: 0, steer: 7 } };
const MOTOR = { cyl: 3, idle: 950, red: 6500, res: [105, 290, 820], g: [1, .8, .92], grit: .5, vol: .9 }, GEO = { wheels: [[1.15, .38, .78, .38], [-1.1, .38, .78, .38]], x0: -1.7, x1: 1.7, hw: .9 };

const canvas = document.getElementById('c'), R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = 1.16; R.shadowMap.enabled = true;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(55, 1, .5, 700), sun = new THREE.DirectionalLight('#fff0d4', 3.6), sky = new THREE.HemisphereLight('#bcd8f0', '#6d7a48', .9), dome = makeSky(); scene.add(dome, sun, sun.target, sky); scene.fog = new THREE.Fog('#a9cfe0', 60, 420);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 160 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06;
const ground = makeGround(SHAPE); ground.geometry = groundGeometry(420, 200); tileGround(ground); scene.add(ground);
const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .1 }), tin = panelMat({ roughness: .4, metalness: .1 }), PANELS = { // the body in panels, so that crashes bend them and tear them off
  roof: [geo.prism([[-1.6, .45], [.7, .45], [.7, .95], [.2, 1.45], [-1, 1.45], [-1.6, 1]], 1.5, '#2aa7c9', .06)], hood: [geo.prism([[.7, .5], [1.58, .5], [1.58, .75], [.7, .95]], 1.46, '#2387a3', .05)],
  bumperF: [geo.box(.12, .3, 1.5, '#e9eef0', 1.66, .52, 0), geo.box(.1, .12, 1.2, '#fff3c4', 1.67, .70, 0)], bumperR: [geo.box(.1, .3, 1.5, '#e9eef0', -1.66, .55, 0), geo.box(.08, .1, 1.2, '#d2301f', -1.66, .8, 0)] }, parts = {};
for (const n in PANELS) { const q = new THREE.Mesh(sheet(geo.merge(PANELS[n])), tin); q.castShadow = true; parts[n] = panel(q); }
const root = new THREE.Group(); root.add(...Object.values(parts).map(q => q.mesh)); const wheels = GEO.wheels.flatMap(([x, y, z, r]) => [-1, 1].map(q => { const w = new THREE.Group(), m = new THREE.Mesh(geo.merge([geo.cyl(r, r, .3, '#222126', 0, 0, 0, Math.PI / 2, 0, 0, 18), geo.cyl(r * .55, r * .55, .32, '#d8d8d2', 0, 0, 0, Math.PI / 2, 0, 0, 6)]), mat); m.castShadow = true; w.add(m); w.position.set(x, y, q * z); root.add(w); return { w, m }; })); scene.add(root); const buggy = wreckable(parts, wheels.map(({ w, m }) => ({ steer: w, spin: m })), GEO, 1.45);
/* ---- palms to hit and coins to collect ---- */
let seed = 9; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, cols = [], coins = [], palm = geo.merge([geo.cyl(.12, .2, 5, '#8a6a44', 0, 2.5, 0), ...[0, 1, 2, 3, 4, 5].map(i => geo.at(geo.box(2.4, .06, .5, '#3f7a2c', 1.1, 0, 0), 0, 5, 0, 0, i * 1.047, -.32))]), palms = new THREE.InstancedMesh(palm, new THREE.MeshLambertMaterial({ vertexColors: true }), 60), M = new THREE.Matrix4(); palms.castShadow = true; palms.frustumCulled = false; scene.add(palms);
const spot = min => { for (;;) { const x = (rnd() - .5) * 330, z = (rnd() - .5) * 330; if (inland(x, z) > min && Math.hypot(x, z) > 12) return [x, z]; } };
for (let i = 0; i < 60; i++) { const [x, z] = spot(8); palms.setMatrixAt(i, M.makeRotationY(rnd() * 6).setPosition(x, height(x, z) - .1, z)); cols.push({ x, z, r: .25, h: 5 }); }
for (let i = 0; i < 12; i++) { const [x, z] = spot(10), m = new THREE.Mesh(new THREE.CylinderGeometry(.8, .8, .14, 24).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ffc93c', metalness: .6, roughness: .3, emissive: '#7a4a00' })); m.position.set(x, height(x, z) + 1.3, z); scene.add(m); coins.push(m); }

const car = new Vehicle({
  height, open: (x, z) => inland(x, z) > 4, cols: () => cols, wall: () => null, smash() {},
  ground(x, z, y, o) { const h = height(x, z), e = .35, nx = h - height(x + e, z), nz = h - height(x, z + e), l = Math.hypot(nx, e, nz), d = inland(x, z); o.y = h; o.nx = nx / l; o.ny = e / l; o.nz = nz / l; o.s = d < .3 ? 'water' : d < 4 ? 'wet' : weather.wet > .45 ? 'damp' : 'sand'; return o; },
});
car.setup(SPEC, GEO); car.x = 0; car.z = 0; car.y = height(0, 0) + .3; const hits = []; car.onHit = h => hits.push(h); let D = fresh(); const debris = new Debris(scene, height);
function wreck(h) { const r = crash(D, h, buggy, 1); if (!r) return; car.mech = D.mech; sound.crash(Math.min(1, r.S)); const q = h.p.clone().applyQuaternion(car.q).add(car.ref(new THREE.Vector3())); debris.sparks(6 + r.S * 30 | 0, q.x, q.y, q.z, car.vx * .4, car.vz * .4, 9);
  for (const n of r.off) { const i = ['wheelFL', 'wheelFR', 'wheelRL', 'wheelRR'].indexOf(n); if (i >= 0) debris.wheel(buggy, i, car, 4); else if (parts[n]) debris.part(buggy, parts[n], car, 5); } dress(buggy, D); }
function repair() { D = fresh(); car.mech = D.mech; buggy.rebuild([]); dress(buggy, D, true); } // a coin mends the car
const weather = new Weather(scene), dust = new Dust(scene, 500), tracks = new Tracks(scene, height), store = new Save('island-sample'), save = { coins: 0, ...store.load() }, post = new Post(R, SHAPE), KIND = ['clear', 'rain', 'fog']; let kind = 0, level = 2;
const input = { on: false, x: 0, y: 0 }; new Touch(canvas, () => 'steer', { press: () => sound.initAudio(), double() { kind = (kind + 1) % KIND.length; } }, input);
const gov = new Governor({ effects: () => post.on > 0 && (level = post.on - 1, size(), true), resize: () => size(), lower: () => false });
function size() { const w = innerWidth, h = innerHeight; cam.aspect = w / h; cam.updateProjectionMatrix(); R.setPixelRatio(Math.min(devicePixelRatio, 2) * gov.scale); R.setSize(w, h, false); post.size(canvas.width, canvas.height, level); } addEventListener('resize', size); size();

const DIR = new THREE.Vector3(.5, .62, .35).normalize(), light = new THREE.Color('#fff0d8'), P = new THREE.Vector3(), ray = new THREE.Raycaster(), v2 = new THREE.Vector2(); let t = 0, yaw = 0, focus = 9;
function step(dt) {
  t += dt; U.uTime.value = t; let tx = 0, tz = 0;
  if (input.on) { ray.setFromCamera(v2.set(input.x / innerWidth * 2 - 1, 1 - input.y / innerHeight * 2), cam); const { origin: o, direction: d } = ray.ray, k = d.y < -.03 ? (car.y + .4 - o.y) / d.y : 60; tx = o.x + d.x * k - car.x; tz = o.z + d.z * k - car.z; }
  for (let i = 0, n = Math.ceil(dt / .0058); i < n; i++) { car.pilot(dt / n, tx, tz, input.on); car.step(dt / n); } if (hits.length) { wreck(hits.reduce((a, b) => b.e * b.soft > a.e * a.soft ? b : a)); hits.length = 0; } debris.update(dt, 0, 0); if (car.over > 1.5) car.upright(); if (inland(car.x, car.z) < -9) { car.upright([0, 0]); }
  const o = car.ref(P); root.position.copy(o); root.quaternion.copy(car.q); wheels.forEach(({ w, m }, i) => { const q = car.wheels[i]; w.position.y = GEO.wheels[i >> 1][1] + q.comp - car.s.sag; w.rotation.y = q.front ? -car.steer : 0; m.rotation.z = -q.spin; });
  const sp = car.v.length(), back = car.wheels.slice(2); if (car.ground && sp > 5 && Math.random() < sp * dt * 2) for (const w of back) dust.emit(w.px, w.py + .2, w.pz, car.vx * .3, .8, car.vz * .3, .4, 2, .9, .22); tracks.add([back[0].px, back[0].pz], [back[1].px, back[1].pz], .26, car.ground && inland(car.x, car.z) > 1, 0, 0);
  for (const c of coins) { c.rotation.y = t * 2.4; if (c.visible && Math.hypot(c.position.x - car.x, c.position.z - car.z) < 2.2) { c.visible = false; save.coins++; store.write(save); sound.chime(); repair(); } } if (coins.every(c => !c.visible)) for (const c of coins) c.visible = true;
  weather.update(dt, KIND[kind], P.set(car.x, car.y + 6, car.z), 0, 0, 900, light, false); dust.update(dt, 0, 0); tracks.update(dt); const cl = weather.cloud, f = dome.material.uniforms;
  U.uSun.value.copy(DIR); sun.intensity = 3.6 * (1 - .8 * cl); U.uSunC.value.copy(sun.color).multiplyScalar(sun.intensity * .4); f.uHor.value.set('#a9cfe0').lerp(new THREE.Color('#8d979c'), cl * .8); f.uTop.value.set('#3f8fd0').lerp(new THREE.Color('#78828a'), cl * .85); f.uSunC.value.copy(sun.color); f.uDir.value.copy(DIR); scene.fog.color.copy(f.uHor.value); scene.fog.near = 60 * (1 - weather.fog * .9); scene.fog.far = 420 * (1 - weather.fog * .82); U.uSkyH.value.copy(f.uHor.value); U.uSkyT.value.copy(f.uTop.value); U.uSkyC.value.copy(f.uHor.value).lerp(f.uTop.value, .45); U.uCar.value.set(car.x, car.y, car.z);
  sun.position.set(car.x, car.y, car.z).addScaledVector(DIR, 80); sun.target.position.set(car.x, car.y, car.z); const g = ground.geometry.userData.step; ground.position.set(Math.round(car.x / g) * g, 0, Math.round(car.z / g) * g);
  yaw += Math.atan2(Math.sin(car.a - yaw), Math.cos(car.a - yaw)) * Math.min(1, dt * 3); const D = 9 + sp * .12; cam.position.set(car.x - Math.cos(yaw) * D, car.y + 4.6, car.z - Math.sin(yaw) * D); cam.position.y = Math.max(cam.position.y, height(cam.position.x, cam.position.z) + 1); cam.lookAt(car.x + Math.cos(yaw) * 6, car.y + .8, car.z + Math.sin(yaw) * 6); cam.updateMatrixWorld();
  sound.drive({ on: true, id: 'buggy', motor: MOTOR, dt, sp: sp / 36, thr: Math.abs(car.thr), rpm: car.rpm, gear: car.gear, slip: car.slip, air: !car.ground, surf: back[0].surf, sea: inland(car.x, car.z), t }); sound.weather(weather.rain, weather.wind, false, t);
}
function draw() { if (post.on) post.render(scene, cam, { night: 0, glow: .3, heat: 0, refl: 1, blur: 0, focus, open: 0, box: [car.F.x, car.F.z, 2, 1.2], shift: [0, 0], cut: false }); else { R.setRenderTarget(null); R.render(scene, cam); } }
let last = 0, n = 0, T = 0; function frame(now) { requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; if (raw <= 0 || raw > 1) return; step(Math.min(raw, .05)); draw(); n++; T += raw; if (T > .5) { gov.tick(n / T); n = T = 0; document.getElementById('v').textContent = Math.round(car.v.length() * 5); document.getElementById('best').textContent = `Coins: ${save.coins}`; } }
window.GAME = { get D() { return D; }, parts, debris, cols, car, step, draw, input, coins, save, cam, weather, inland, height, post, set kind(v) { kind = v; } }; if (!window.MANUAL) requestAnimationFrame(frame);
