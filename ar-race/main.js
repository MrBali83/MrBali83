import * as THREE from 'three';
import { FloorGrid, SIZES, findRoom, makeCircuit, practiceGrid } from './scan.js';
import { World } from './world.js';
import { Truck, truckContacts } from './truck.js';
import { Dust, Marks, Sound } from './fx.js';
import { VERSION, BUILD_DATE, app, checkForUpdate } from './version.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const show = (id, on) => { $(id).hidden = !on; };
const ui = $('ui');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local');
$('video').after(renderer.domElement);

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, 0.02, 40);
const stage = new THREE.Group(); scene.add(stage); // everything that sits on the floor
stage.add(new THREE.HemisphereLight('#fff3dc', '#b98a60', 1.9));
const sun = new THREE.DirectionalLight('#ffe2b0', 3.1);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.002;
stage.add(sun, sun.target);
const dust = new Dust(), marks = new Marks(), sound = new Sound();
stage.add(dust.mesh, marks.mesh);

let mode = 'menu', ar = null, cam = null, spot = null, grid = null, room = null, world = null, seed = 1;
let trucks = [], player = null, laps = 3, clock = 0, order = 1, paused = false;
let size = 'large'; // AR starts on small
const input = { steer: 0, gas: false, jump: false, boostLeft: 0, pace: 1 };

function setMode(m) {
  mode = m;
  show('menu', m === 'menu'); show('scan', m === 'scan'); show('ready', m === 'ready'); show('done', m === 'done');
  const driving = m === 'count' || m === 'race';
  show('hud', driving); show('moves', driving); show('touch', driving); show('top', m !== 'menu'); show('bRescan', m === 'ready' && !!(ar || cam)); show('bTrack', m === 'race');
  show('count', false); show('msg', false); show('arrow', false);
  release();
}

// ---------------------------------------------------------------- track
const RIVALS = [['Rust', '#2f7f86', '#f0c23c', 0.9, -0.7], ['Dune', '#e8dcc4', '#3b6fb5', 0.94, 0.7], ['Cactus', '#5f8a3a', '#f4f1ea', 0.86, 0]];

function buildWorld() {
  world?.dispose(); trucks.forEach(t => t.root.removeFromParent());
  dust.clear(); marks.clear();
  world = new World(grid, makeCircuit(grid, room, seed));
  stage.add(world.group);
  const r = world.size / 2 + 0.3, c = sun.shadow.camera;
  sun.target.position.set(world.cx, 0, world.cz); sun.position.set(world.cx + r * 0.8, r * 1.5, world.cz + r * 0.55);
  Object.assign(c, { left: -r, right: r, top: r, bottom: -r, near: 0.05, far: r * 4 }); c.updateProjectionMatrix();
  // Fewer rivals on a very short lap, so the trucks have room.
  const n = world.loop.length < 3.4 * world.k ? 2 : 3;
  player = new Truck('You', '#d8432b', '#ffd23f', world.k);
  trucks = [player, ...RIVALS.slice(0, n).map(([name, a, b, skill, lane], i) => new Truck(name, a, b, world.k, { skill, lane, phase: i * 2, pace: skill }))];
  trucks.forEach(t => stage.add(t.root));
  laps = clamp(Math.round(24 * world.k / world.loop.length), 3, 8);
  lineUp();
  $('readyTitle').textContent = `${world.loop.length.toFixed(1)} m track, ${laps} laps`;
}
function lineUp() {
  const l = world.loop, k = world.k;
  trucks.forEach((t, i) => {
    const slot = trucks.length - 1 - i; // the player starts at the back
    t.place(world, l.m - (0.14 + slot * 0.13) * k / l.ds, (slot % 2 ? 0.42 : -0.42) * world.hw);
    t.lap = -1; t.total = t.idx - l.m; t.finish = null; t.pose();
  });
  world.bumps.forEach(b => { b.squash = 1; b.hit = false; b.mesh.scale.y = 1; });
}
function showSize() { for (const b of document.querySelectorAll('.size button')) b.setAttribute('aria-pressed', b.dataset.size === size); }
function setSize(v) {
  size = v; showSize();
  if (spot) placeSpot(spot); else if (grid) room = findRoom(grid, SIZES[size]);
  if (mode === 'ready') { if (!room) { size = 'small'; showSize(); room = findRoom(grid, SIZES.small); } newTrack(); }
  else if (mode === 'scan' && ar) ar.tick = 0;
}
function newTrack() { seed = (Math.random() * 1e9) | 0; buildWorld(); setMode('ready'); }

let countFrom = 0;
function startRace() {
  sound.start(); lineUp(); marks.clear(); clock = 0; order = 1; countFrom = 3.6; lastCount = ''; setMode('count'); show('count', true);
}
let lastCount = '';
function countdown(dt) {
  countFrom -= dt;
  const s = countFrom > 3 ? '' : countFrom > 0 ? String(Math.ceil(countFrom)) : 'GO';
  if (s !== lastCount) { lastCount = s; $('count').textContent = s; if (s) sound.beep(s === 'GO' ? 880 : 440, s === 'GO' ? 0.4 : 0.15); }
  if (countFrom <= 0 && mode === 'count') { mode = 'race'; show('bTrack', true); }
  if (countFrom < -0.8) show('count', false);
}

// ---------------------------------------------------------------- race
const STEP = 1 / 90;
let acc = 0, dustAcc = 0;
function onEvent(type, t) {
  const near = t === player;
  if (type === 'land') { dust.burst(t.x, t.y, t.z, 14, t.k); if (near) { sound.thud(180, 0.7); navigator.vibrate?.(25); } }
  if (type === 'crush') { dust.burst(t.x, t.y, t.z, 8, t.k); if (near) { sound.thud(900, 0.6, 0.3); navigator.vibrate?.(35); } }
  if (type === 'crate' && near) sound.thud(1400, 0.35, 0.12);
  if (type === 'bump' && near) { sound.thud(350, 0.5); navigator.vibrate?.(15); }
  if (type === 'boost' && near) sound.beep(620, 0.25, 0.12);
  if (type === 'jump' && near) sound.beep(300, 0.12, 0.1);
}
const IDLE = { steer: 0, gas: false, jump: false, boost: false };
function simulate(dt) {
  chase();
  acc = Math.min(acc + dt, 0.1);
  while (acc >= STEP) {
    acc -= STEP;
    if (mode === 'race') clock += STEP;
    input.boostLeft -= STEP;
    for (const t of trucks) {
      let i = IDLE;
      if (mode === 'race' || mode === 'done') {
        if (t.ai || t.finish !== null) { t.ai ||= { skill: 0.7, lane: 0, phase: 0 }; i = t.drive(world, player, STEP); }
        else i = { steer: input.steer, gas: input.gas, jump: input.jump, boost: input.boostLeft > 0, pace: input.pace };
      }
      t.step(STEP, i, world, onEvent);
      if (t.finish === null && t.lap >= laps && mode === 'race') { t.finish = clock; t.place_ = order++; if (t === player) finish(); }
      if (t.lost > 2.2) rescue(t);
    }
    input.jump = false;
    truckContacts(trucks, onEvent);
    world.step(STEP);
  }
  dustAcc += dt;
  if (dustAcc > 0.028) {
    dustAcc = 0;
    for (const t of trucks) {
      if (t.air || Math.abs(t.v) < 0.12) continue;
      const S = Math.sin(t.yaw), C = Math.cos(t.yaw), k = t.k, n = t.boosting ? 2 : 1;
      for (let q = 0; q < n; q++) for (const s of [-1, 1]) dust.add(t.x - S * 0.075 * k + C * s * 0.055 * k, t.y + 0.008, t.z - C * 0.075 * k - S * s * 0.055 * k,
        -S * t.v * 0.12 + (Math.random() - 0.5) * 0.08, 0.05 + Math.random() * 0.07, -C * t.v * 0.12 + (Math.random() - 0.5) * 0.08, (0.045 + Math.min(0.03, t.slip * 0.1)) * k * (t.boosting ? 1.4 : 1), 0.6 + Math.random() * 0.4);
    }
  }
  dust.step(dt);
  trucks.forEach(t => { t.pose(); marks.lay(t, world); });
  sound.engine(Math.abs(player.v) / world.k, input.gas, mode === 'race' || mode === 'count');
}
function rescue(t) {
  const { lap, total, idx, fuel } = t;
  t.place(world, idx, 0); Object.assign(t, { lap, total, fuel });
  dust.burst(t.x, t.y, t.z, 10, t.k);
}
const ranked = () => [...trucks].sort((a, b) => (a.finish !== null || b.finish !== null)
  ? (a.finish ?? 1e9) - (b.finish ?? 1e9) || b.total - a.total : b.total - a.total);
const time = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;
function finish() {
  const place = player.place_, list = ranked();
  setMode('done');
  $('doneTitle').textContent = place === 1 ? 'You won!' : `You finished ${place} of ${trucks.length}`;
  $('results').replaceChildren(...list.map((t, i) => {
    const li = document.createElement('li'); if (t === player) li.className = 'me';
    const c = document.createElement('i'); c.style.background = t.color;
    const [a, b] = [`${i + 1}. ${t.name}`, t.finish === null ? 'still racing' : time(t.finish)].map(x => { const e = document.createElement('span'); e.textContent = x; return e; });
    li.append(c, a, b); return li;
  }));
  [523, 659, 784].forEach((f, i) => setTimeout(() => sound.beep(place === 1 ? f : f / 2, 0.25), i * 130));
}
let hudAt = 0;
function hud(now) {
  if (now - hudAt < 90) return; hudAt = now;
  $('hPos').textContent = `${ranked().indexOf(player) + 1}/${trucks.length}`;
  $('hLap').textContent = `${clamp(player.lap + 1, 1, laps)}/${laps}`;
  $('hSpeed').textContent = Math.round(Math.abs(player.v) / world.k * 62);
  $('fuel').style.transform = `scaleX(${player.fuel})`;
}
// When the truck is out of view, an arrow at the screen edge points to it.
const v3 = new THREE.Vector3();
function pointToTruck() {
  if (mode !== 'race' && mode !== 'count') return;
  v3.set(player.x, player.y + 0.05, player.z); stage.localToWorld(v3);
  const behind = v3.clone().applyMatrix4(camera.matrixWorldInverse).z > 0; v3.project(camera);
  const out = behind || Math.abs(v3.x) > 1 || Math.abs(v3.y) > 1; show('arrow', out);
  if (!out) return;
  let x = v3.x, y = v3.y; if (behind) { x = -x; y = -y; }
  const m = Math.max(Math.abs(x), Math.abs(y)) || 1, W = innerWidth / 2, H = innerHeight / 2; x /= m; y /= m;
  $('arrow').style.transform = `translate(${W + x * (W - 36)}px, ${H - y * (H - 130)}px) rotate(${Math.atan2(-y * H, x * W)}rad)`;
}

// ---------------------------------------------------------------- one-finger controls
// The truck drives to the spot on the floor under the finger. The spot is worked out again every frame, so holding
// still while the camera moves keeps steering too.
let finger = null, lastTap = 0;
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), goal = new THREE.Vector3(), inv = new THREE.Matrix4();
const mark = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#39d4ff', transparent: true, opacity: 0.85, depthWrite: false }));
mark.renderOrder = 4; mark.visible = false; stage.add(mark);
function release() { finger = null; input.steer = 0; input.gas = false; mark.visible = false; }
function chase() {
  if (!finger || !player) return;
  ndc.set(finger.x / innerWidth * 2 - 1, 1 - finger.y / innerHeight * 2);
  ray.setFromCamera(ndc, camera); ray.ray.applyMatrix4(inv.copy(stage.matrixWorld).invert());
  const { origin: o, direction: d } = ray.ray, floor = world.sandHeight(player.x, player.z);
  const t = d.y < -0.02 ? Math.min((floor - o.y) / d.y, 8) : 8; // pointing above the horizon means far away in that direction
  goal.copy(d).multiplyScalar(t).add(o);
  const dx = goal.x - player.x, dz = goal.z - player.z, far = Math.hypot(dx, dz) / world.k;
  let off = Math.atan2(dx, dz) - player.yaw; off = Math.atan2(Math.sin(off), Math.cos(off));
  input.gas = far > 0.09; input.steer = input.gas ? clamp(-off * 2.6, -1, 1) : 0;
  input.pace = clamp(far / 0.4, 0.3, 1) * (Math.abs(off) > 1.1 && far < 0.8 ? 0.55 : 1); // ease off for a tight turn or a close spot
  mark.visible = true; mark.position.set(goal.x, world.height(goal.x, goal.z) + 0.008, goal.z); mark.scale.setScalar(0.05 * world.k);
}
const pad = $('touch');
pad.addEventListener('pointerdown', e => {
  if (finger) return;
  pad.setPointerCapture(e.pointerId); finger = { id: e.pointerId, x: e.clientX, y: e.clientY };
  if (e.timeStamp - lastTap < 280) input.jump = true;
  lastTap = e.timeStamp;
});
pad.addEventListener('pointermove', e => { if (finger?.id === e.pointerId) { finger.x = e.clientX; finger.y = e.clientY; } });
for (const t of ['pointerup', 'pointercancel']) pad.addEventListener(t, e => { if (finger?.id === e.pointerId) release(); });
$('bJump').addEventListener('pointerdown', () => { input.jump = true; });
$('bBoost').addEventListener('pointerdown', () => { if (player.fuel > 0.25) { input.boostLeft = 0.8; onEvent('boost', player); } });

// ---------------------------------------------------------------- floor scan (AR)
const tiles = new THREE.Mesh(new THREE.PlaneGeometry(7, 7).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { map: { value: null }, t: { value: 0 } },
  vertexShader: 'varying vec2 p; void main(){ p=vec2(position.x,position.z)/7.+.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D map; uniform float t; varying vec2 p; void main(){
    float v=texture2D(map,p).r*255.; if(v<.5) discard; vec2 f=abs(fract(p*140.)-.5); float e=max(f.x,f.y); if(e>.45) discard;
    float w=.5+.5*sin(t*3.-length(p-.5)*50.); vec3 c=v>1.5?vec3(.85,.26,.17):mix(vec3(.95,.72,.4),vec3(1.,.9,.65),w);
    gl_FragColor=vec4(c,(v>1.5?.55:.3+.2*w)*(e>.36?1.35:1.)); }`,
}));
const outline = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#39d4ff' }));
const reticle = new THREE.Mesh(new THREE.RingGeometry(0.07, 0.085, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff8ea' }));
tiles.renderOrder = 1; reticle.renderOrder = 3;
const ring = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 72).rotateX(-Math.PI / 2), reticle.material); ring.position.y = 0.006; ring.renderOrder = 3;
outline.position.y = 0.01; reticle.position.y = 0.006;
stage.add(tiles, outline, reticle, ring); ring.visible = tiles.visible = outline.visible = reticle.visible = false;
const maskMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });

async function startAR() {
  sound.start(); $('note').textContent = '';
  let session;
  try {
    session = await navigator.xr.requestSession('immersive-ar', {
      requiredFeatures: ['hit-test', 'dom-overlay'], optionalFeatures: ['anchors', 'plane-detection'], domOverlay: { root: ui },
    });
  } catch (e) {
    $('note').textContent = e.name === 'NotAllowedError' ? 'Camera access was not allowed. Allow it in Chrome’s site settings, then try again.' : 'AR could not start. Update Google Play Services for AR and Chrome, then try again.';
    return;
  }
  const S = ar = { session, sources: [], floorY: null, tick: 0, began: 0, anchor: null, mask: new THREE.Group() };
  scene.add(S.mask);
  session.addEventListener('end', () => { S.sources.forEach(s => s.cancel?.()); S.mask.removeFromParent(); ar = null; toMenu(); });
  await renderer.xr.setSession(session);
  const viewer = await session.requestReferenceSpace('viewer');
  // A fan of rays, so one sweep paints a wide strip of floor.
  for (const [x, y] of [[0, 0], [-0.22, 0], [0.22, 0], [0, -0.3], [-0.22, -0.3], [0.22, -0.3], [0, 0.22]]) {
    try { S.sources.push(await session.requestHitTestSource({ space: viewer, entityTypes: ['plane', 'point'], offsetRay: new XRRay({ x: 0, y: 0, z: 0, w: 1 }, { x, y, z: -1, w: 0 }) })); } catch { /* session ended early */ }
  }
  startScan();
}
function startScan() {
  world?.dispose(); world = null; trucks.forEach(t => t.root.removeFromParent()); trucks = []; dust.clear(); marks.clear();
  grid = null; room = null; size = 'small'; showSize();
  spot = null;
  Object.assign(ar, { floorY: null, votes: new Map(), seen: 0, aim: null, guess: false, anchor: null, wantAnchor: false, began: performance.now() });
  stage.position.set(0, 0, 0); stage.quaternion.identity();
  setMode('scan'); $('scanBar').style.transform = 'scaleX(0)'; scanLabel();
}
const m4 = new THREE.Matrix4(), up = new THREE.Vector3(), LEVEL = 0.03;

// Hits from the ray fan that land on something flat below the phone.
function floorHits(frame, ref, cam) {
  const hits = [];
  ar.sources.forEach(s => {
    // Single feature points count too, so a floor that is slow to become a full surface still registers.
    const p = frame.getHitTestResults(s).map(h => h.getPose(ref)).find(q => q && up.setFromMatrixColumn(m4.fromArray(q.transform.matrix), 1).y > 0.85)?.transform.position;
    if (!p || p.y > cam[13] - 0.35 || p.y < cam[13] - 2 || Math.hypot(p.x - cam[12], p.z - cam[14]) > 3.5) return;
    hits.push({ x: p.x, y: p.y, z: p.z });
    const k = Math.round(p.y / LEVEL); ar.votes.set(k, (ar.votes.get(k) || 0) + 1); ar.seen++;
  });
  return hits;
}
// A shiny floor also shows reflections as surfaces below it, and tables sit above it. The floor is the height
// most readings agree on, and the lower one when two are close. Anything over 2 m below the phone is a reflection.
function votedFloor() {
  const sum = k => (ar.votes.get(k - 1) || 0) + (ar.votes.get(k) || 0) + (ar.votes.get(k + 1) || 0);
  let top = 0; for (const k of ar.votes.keys()) top = Math.max(top, sum(k));
  if (top < 5) return null;
  let low = Infinity; for (const k of ar.votes.keys()) if (sum(k) >= top * 0.8) low = Math.min(low, k);
  // Of the neighbouring heights, take the strongest one.
  while (sum(low + 1) > sum(low)) low++;
  let y = 0, w = 0; for (const k of [low - 1, low, low + 1]) { const v = ar.votes.get(k) || 0; y += v * k * LEVEL; w += v; }
  return y / w;
}
function setFloor(y, x, z) {
  if (ar.floorY === null || Math.abs(y - ar.floorY) > 0.07) {
    ar.floorY = y; grid = new FloorGrid(x, z); room = null;
    const t = tiles.material.uniforms.map; t.value?.dispose();
    t.value = new THREE.DataTexture(grid.cell, grid.n, grid.n, THREE.RedFormat); t.value.unpackAlignment = 1;
    tiles.position.set(x, 0.004, z);
  } else ar.floorY += (y - ar.floorY) * 0.1;
  stage.position.y = ar.floorY;
}
// Where the middle of the screen points on a floor at height y.
function aimAt(cam, y) {
  const dx = -cam[8], dy = -cam[9], dz = -cam[10]; if (dy > -0.25) return null;
  const t = (y - cam[13]) / dy; return t < 0 || t > 4 ? null : { x: cam[12] + dx * t, z: cam[14] + dz * t };
}
function showAim(p, wide) {
  reticle.visible = !!p; ring.visible = !!p && wide; if (!p) return;
  reticle.position.set(p.x, 0.006, p.z); ring.position.set(p.x, 0.006, p.z); ring.scale.setScalar(SIZES[size].spot);
}
// Put a track down by hand: trust the player that this patch is clear.
function placeSpot(p) {
  grid = new FloorGrid(p.x, p.z); spot = p;
  grid.disc(p.x, p.z, SIZES[size].spot, k => { grid.floor[k] = 1; }); grid.update();
  room = findRoom(grid, SIZES[size]);
}
function scanLabel() {
  const b = $('bBuild'); b.disabled = !room && !ar.aim;
  b.textContent = room ? 'Build track' : ar.aim ? 'Place track at the circle' : 'Looking for the floor';
  const late = performance.now() - ar.began > 7000;
  if (room) { $('scanTitle').textContent = `A ${room.loop.length.toFixed(1)} m track fits here`; $('scanText').textContent = 'Build it now, or scan more floor for another spot.'; }
  else if (grid) { $('scanTitle').textContent = 'Floor found'; $('scanText').textContent = 'Sweep over more floor, or aim the circle at a clear spot and place the track.'; }
  else { $('scanTitle').textContent = 'Point your phone at the floor'; $('scanText').textContent = late ? 'The scan is struggling. Turn on more light and avoid the shiny reflection, or aim the circle and place the track by hand.' : 'Walk slowly and sweep the camera around.'; }
}
function scanFrame(frame, now) {
  const ref = renderer.xr.getReferenceSpace(), cam = camera.matrixWorld.elements;
  tiles.material.uniforms.t.value = now / 1000;
  const hits = floorHits(frame, ref, cam), level = votedFloor();
  if (level !== null) { ar.guess = false; const h = hits[0]; if (ar.floorY !== null || h) setFloor(level, h?.x ?? 0, h?.z ?? 0); }
  else if (now - ar.began > 7000) ar.guess = true; // no surface found: assume the phone is held 1.3 m up
  const y = grid ? ar.floorY : ar.guess ? cam[13] - 1.3 : null;
  ar.aim = y === null ? null : aimAt(cam, y); ar.aimY = y;
  if (ar.aim && !grid) stage.position.y = y;
  showAim(ar.aim, !room);
  if (grid) {
    tiles.visible = true;
    for (const p of hits) { const h = p.y - ar.floorY; if (h > 0.1) grid.paintRaised(p.x, p.z); else if (h > -0.06) grid.paintFloor(p.x, p.z); }
  }
  if (now - ar.tick < 300) return;
  ar.tick = now;
  if (grid) {
    const planes = frame.detectedPlanes ? [...frame.detectedPlanes] : [];
    grid.planeBlocked.fill(0); grid.walls.fill(0);
    ar.mask.children.forEach(c => c.geometry.dispose()); ar.mask.clear();
    for (const p of planes) {
      const pose = frame.getPose(p.planeSpace, ref); if (!pose || p.polygon.length < 3) continue;
      m4.fromArray(pose.transform.matrix); up.setFromMatrixColumn(m4, 1);
      const pts = p.polygon.map(q => new THREE.Vector3(q.x, q.y, q.z).applyMatrix4(m4)), h = m4.elements[13] - ar.floorY;
      if (Math.abs(up.y) > 0.9 && m4.elements[13] < cam[13] - 0.3) {
        const poly = pts.map(q => [q.x, q.z]);
        if (Math.abs(h) < 0.06) grid.fillPoly(poly, grid.floor);
        else if (h > 0.1) {
          grid.fillPoly(poly, grid.planeBlocked);
          // Tables and sofas hide what is behind them.
          const s = new THREE.ShapeGeometry(new THREE.Shape(pts.map(q => new THREE.Vector2(q.x, -q.z)))).rotateX(-Math.PI / 2);
          const m = new THREE.Mesh(s, maskMat); m.position.y = m4.elements[13]; m.renderOrder = -1; ar.mask.add(m);
        }
      } else if (Math.abs(up.y) < 0.3) for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; grid.line(a.x, a.z, b.x, b.z, grid.walls); }
    }
    grid.update(); tiles.material.uniforms.map.value.needsUpdate = true;
    room = findRoom(grid, SIZES[size]);
    if (room) { const l = room.loop; outline.geometry.dispose(); outline.geometry = new THREE.BufferGeometry().setFromPoints(Array.from(l.x, (x, i) => new THREE.Vector3(x, 0, l.z[i]))); }
  }
  $('scanBar').style.transform = `scaleX(${room ? 1 : grid ? clamp(grid.area / 0.8, 0.05, 0.92) : 0})`;
  scanLabel();
}
// Placed on a guessed height: move to the real floor as soon as it is found, then pin it.
function settleFloor(frame) {
  floorHits(frame, renderer.xr.getReferenceSpace(), camera.matrixWorld.elements);
  const y = votedFloor(); if (y === null || ar.seen < 25) return;
  ar.floorY += (y - ar.floorY) * 0.12; stage.position.y = ar.floorY;
  if (Math.abs(y - ar.floorY) < 0.004) { ar.guess = false; ar.wantAnchor = true; }
}
// Pin the track to the real floor, so it stays put as the phone refines its tracking.
const a0 = new THREE.Matrix4(), base = new THREE.Matrix4(), q4 = new THREE.Quaternion(), s3 = new THREE.Vector3(), eul = new THREE.Euler();
function followAnchor(frame) {
  const ref = renderer.xr.getReferenceSpace();
  if (!ar.anchor && ar.wantAnchor) {
    ar.wantAnchor = false; const S = ar;
    frame.createAnchor?.(new XRRigidTransform({ x: world.cx, y: S.floorY, z: world.cz }), ref).then(a => { S.anchor = a; S.anchored = false; }, () => {});
  }
  if (!ar.anchor || !frame.trackedAnchors?.has(ar.anchor)) return;
  const pose = frame.getPose(ar.anchor.anchorSpace, ref); if (!pose) return;
  m4.fromArray(pose.transform.matrix);
  if (!ar.anchored) { ar.anchored = true; a0.copy(m4).invert(); base.makeTranslation(0, ar.floorY, 0); return; }
  m4.multiply(a0).multiply(base).decompose(v3, q4, s3);
  eul.setFromQuaternion(q4, 'YXZ'); q4.setFromEuler(eul.set(0, eul.y, 0, 'YXZ')); // keep the floor level
  stage.position.lerp(v3, 0.15); stage.quaternion.slerp(q4, 0.15);
}

// ---------------------------------------------------------------- camera and motion sensor (iPhone, and phones without AR)
// Safari has no floor tracking for web pages. The track sits on a floor assumed 1.3 m below the phone, and turning
// the phone looks around it. Walking does not move the view.
const EYE = 1.3, tilt = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2), zAxis = new THREE.Vector3(0, 0, 1), roll = new THREE.Quaternion();
function onTurn(e) {
  if (!cam || e.beta === null) return;
  const R = Math.PI / 180, turn = (screen.orientation?.angle ?? window.orientation ?? 0) * R;
  cam.q.setFromEuler(eul.set(e.beta * R, e.alpha * R, -e.gamma * R, 'YXZ')).multiply(tilt).multiply(roll.setFromAxisAngle(zAxis, -turn));
  cam.moved = true;
}
async function startCamera() {
  sound.start(); $('note').textContent = '';
  let stream;
  try {
    // iPhone only shows the motion question directly after a tap, so ask that first.
    const motion = window.DeviceOrientationEvent?.requestPermission ? await DeviceOrientationEvent.requestPermission() : 'granted';
    if (motion !== 'granted') throw new Error('motion');
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } });
  } catch (e) {
    $('note').textContent = e.message === 'motion' ? 'Motion access was not allowed. Close the game, open it again and tap Allow.' : 'The camera could not start. Allow the camera for this page, then try again.';
    return;
  }
  const v = $('video'); v.srcObject = stream; v.hidden = false; v.play().catch(() => {});
  cam = { stream, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.85, 0, 0)), moved: false };
  addEventListener('deviceorientation', onTurn);
  startPlacing();
}
function stopCamera() {
  removeEventListener('deviceorientation', onTurn);
  cam?.stream.getTracks().forEach(t => t.stop()); cam = null; $('video').hidden = true; $('video').srcObject = null; sized = '';
}
function startPlacing() {
  world?.dispose(); world = null; trucks.forEach(t => t.root.removeFromParent()); trucks = []; dust.clear(); marks.clear();
  grid = null; room = null; spot = null; size = 'small'; showSize(); stage.position.set(0, 0, 0); stage.quaternion.identity(); setMode('scan');
  $('scanBar').style.transform = 'scaleX(1)'; $('scanTitle').textContent = 'Aim at a clear spot';
  $('scanText').textContent = 'Stand still and point the circle at the floor in front of you, then place the track.';
}
function placeFrame() {
  cam.aim = aimAt(camera.matrixWorld.elements, 0); showAim(cam.aim, true);
  const b = $('bBuild'); b.disabled = !cam.aim; b.textContent = cam.aim ? 'Place track at the circle' : 'Point at the floor';
}

// ---------------------------------------------------------------- without AR
const sand = new THREE.Color('#d9a566');
const deck = new THREE.Group();
{
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  for (let y = 0; y < 8; y++) for (let x = -1; x < 3; x++) { const v = 120 + ((x * 7 + y * 13 + 20) % 6) * 5; g.fillStyle = `rgb(${v},${v * 0.92 | 0},${v * 0.86 | 0})`; g.fillRect(x * 256 + (y % 2) * 128, y * 64, 254, 62); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 9); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const f = new THREE.Mesh(new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: t })); f.position.y = -0.002; f.receiveShadow = true;
  const wood = new THREE.MeshLambertMaterial({ color: '#8d5c3a' });
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.03, 0.4), wood); top.position.y = 0.2; top.castShadow = true; deck.add(f, top);
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.03), wood); l.position.set(x * 0.32, 0.1, z * 0.17); l.castShadow = true; deck.add(l); }
}
stage.add(deck);
let camYaw = 0; const eye = new THREE.Vector3(), look = new THREE.Vector3();
function followCamera(dt, snap) {
  const k = world.k, tall = innerHeight > innerWidth;
  if (mode === 'menu' || mode === 'ready') { // slow look around the track
    camYaw += dt * 0.12; const r = world.size * (tall ? 0.85 : 0.6);
    eye.set(world.cx + Math.sin(camYaw) * r, r * 0.95, world.cz + Math.cos(camYaw) * r); look.set(world.cx, 0, world.cz);
    if (tall && mode === 'ready') look.y = -0.3;
  } else {
    let d = player.yaw - camYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); camYaw += d * (snap ? 1 : Math.min(1, dt * 2.6));
    const S = Math.sin(camYaw), C = Math.cos(camYaw), b = (tall ? 0.72 : 0.62) * k, e = snap ? 1 : Math.min(1, dt * 6);
    v3.set(player.x - S * b, 0.62 * k, player.z - C * b); eye.lerp(v3, e);
    v3.set(player.x + S * 0.12 * k, 0.02, player.z + C * 0.12 * k); look.lerp(v3, e);
  }
  camera.position.copy(eye); camera.lookAt(look);
}
function practiceScene() { grid = practiceGrid(); room = findRoom(grid, SIZES[size]); stage.position.set(0, 0, 0); stage.quaternion.identity(); buildWorld(); }
function toMenu() { spot = null; seed = 11; size = 'large'; showSize(); practiceScene(); setMode('menu'); }

// ---------------------------------------------------------------- frame
function resize() {
  if (renderer.xr.isPresenting) return;
  renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = cam ? (innerHeight > innerWidth ? 64 : 40) : innerHeight > innerWidth ? 58 : 44; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
let last = 0, wasCount = false;
function frame(now, xrFrame) {
  const dt = clamp((now - last) / 1000, 0, 0.1); last = now;
  const live = !!ar && renderer.xr.isPresenting;
  deck.visible = !live && !cam; scene.background = live || cam ? null : sand;
  tiles.visible = outline.visible = reticle.visible = ring.visible = false;
  let tracking = true;
  if (live && xrFrame) {
    tracking = !!xrFrame.getViewerPose(renderer.xr.getReferenceSpace());
    if (mode === 'scan' && tracking) { scanFrame(xrFrame, now); outline.visible = !!room; }
    else if (world && tracking) { if (ar.guess) settleFloor(xrFrame); else followAnchor(xrFrame); }
  }
  if (!live) resizeIfNeeded();
  if (cam) { camera.position.set(0, EYE, 0); camera.quaternion.slerp(cam.q, 0.5); camera.updateMatrixWorld(); if (mode === 'scan') placeFrame(); }
  if (live && mode !== 'scan') { show('msg', !tracking); if (!tracking) $('msg').textContent = 'Lost the floor. Hold still and look back at the track.'; }
  if (world && mode !== 'scan') {
    if (tracking && !paused) {
      if (mode === 'count' || mode === 'race') countdown(dt);
      if (mode === 'menu' || mode === 'ready') world.step(dt); else simulate(dt);
    }
    if (mode === 'race' || mode === 'count') hud(now);
    if (!live && !cam) followCamera(dt, mode === 'count' && !wasCount);
    wasCount = mode === 'count' || mode === 'race';
  }
  if (mode === 'scan' || mode === 'menu') sound.engine(0, false, false);
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  dust.mesh.material.uniforms.view.value = size.y;
  renderer.render(scene, camera);
  pointToTruck();
}
let sized = '';
function resizeIfNeeded() { const s = innerWidth + 'x' + innerHeight + !!cam; if (s !== sized) { sized = s; resize(); } }

// ---------------------------------------------------------------- buttons
$('bAR').onclick = startAR;
$('bPractice').onclick = () => { sound.start(); newTrack(); };
$('bCamera').onclick = startCamera;
$('bBuild').onclick = () => {
  if (cam) { if (cam.aim) { placeSpot(cam.aim); newTrack(); } return; }
  if (!room && ar.aim) { ar.floorY = ar.aimY; stage.position.y = ar.floorY; placeSpot(ar.aim); }
  if (room) { ar.wantAnchor = !ar.guess; newTrack(); }
};
$('bRescan').onclick = () => { if (ar) startScan(); else if (cam) startPlacing(); };
for (const g of document.querySelectorAll('.size')) for (const v of ['small', 'medium', 'large']) {
  const b = document.createElement('button'); b.textContent = v[0].toUpperCase() + v.slice(1); b.dataset.size = v; b.onclick = () => setSize(v); g.append(b);
}
$('bNew').onclick = $('bNew2').onclick = newTrack;
$('bRace').onclick = $('bAgain').onclick = () => { player.ai = null; startRace(); };
$('bTrack').onclick = () => rescue(player);
function setSound(on) { sound.on = on; $('bSound').style.opacity = on ? 1 : 0.5; $('bSound2').textContent = `Sound: ${on ? 'on' : 'off'}`; try { localStorage.setItem('fr_sound', on ? '1' : '0'); } catch { /* storage off */ } }
$('bSound').onclick = $('bSound2').onclick = () => setSound(!sound.on);
try { if (localStorage.getItem('fr_sound') === '0') setSound(false); } catch { /* storage off */ }
$('vGame').textContent = VERSION; $('vDate').textContent = BUILD_DATE;
$('vApp').textContent = app ? `${app.version} (build ${app.build})` : 'Browser version';
$('bSettings').onclick = () => { $('updateNote').textContent = ''; show('menu', false); show('settings', true); };
$('bBack').onclick = () => { show('settings', false); show('menu', true); };
$('bUpdate').onclick = async () => {
  const b = $('bUpdate'), note = $('updateNote'); b.disabled = true; note.textContent = 'Checking…';
  try {
    const r = await checkForUpdate();
    if (r.apk) { const a = document.createElement('a'); a.href = r.apk; a.textContent = `Download version ${r.version}`; note.replaceChildren('A new app version is ready. ', a); }
    else if (r.reload) { note.textContent = `Updating to ${r.version}…`; setTimeout(() => location.reload(), 600); }
    else note.textContent = 'You have the latest version.';
  } catch { note.textContent = 'Could not check. Connect to the internet and try again.'; }
  b.disabled = false;
};
$('bExit').onclick = () => { if (ar) ar.session.end(); else { stopCamera(); toMenu(); } };
ui.addEventListener('beforexrselect', e => e.preventDefault());
document.addEventListener('visibilitychange', () => { paused = document.hidden; if (paused) { release(); sound.ctx?.suspend(); } else sound.ctx?.resume(); });

(async () => {
  let ok = false; try { ok = await navigator.xr?.isSessionSupported('immersive-ar'); } catch { /* blocked by the page */ }
  const b = $('bAR');
  if (ok) { b.disabled = false; b.textContent = 'Scan my floor'; return; }
  b.hidden = true;
  const canCamera = !!navigator.mediaDevices?.getUserMedia && /Android|iPhone|iPad|Macintosh.*Mobile/.test(navigator.userAgent + (navigator.maxTouchPoints > 1 ? ' Mobile' : ''));
  show('bCamera', canCamera); if (!canCamera) $('bPractice').className = 'go';
  const iphone = !/Android/.test(navigator.userAgent) && canCamera, installed = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  if (iphone) { if (!installed) $('note').textContent = 'To install: tap Share, then Add to Home Screen.'; }
  else if (/Android/.test(navigator.userAgent)) {
    const a = document.createElement('a'); a.textContent = 'Open in Chrome';
    a.href = `intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;end`;
    if (navigator.xr) $('note').textContent = 'This phone has no floor scan, so you place the track by hand.';
    else $('note').append('The floor scan needs Chrome. ', a);
  } else $('note').textContent = 'The camera modes need a phone. You can still practice here.';
})();

if (location.protocol === 'https:') navigator.serviceWorker?.register('sw.js').catch(() => {});

toMenu();
renderer.setAnimationLoop(frame);
export const game = { // used by the browser tests
  camera, look: dt => { followCamera(dt); camera.updateMatrixWorld(); },
  get state() { return { mode, trucks, player, world, grid, room, laps, clock, ar }; }, input, simulate, frame,
};
window.game = game;
