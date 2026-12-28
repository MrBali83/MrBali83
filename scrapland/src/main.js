import * as THREE from 'three';
import { U, makeGround, groundGeometry, tileGround, makeSky, SURF, ROUGH } from 'engine';
import { SHAPE, height } from './land.js';
import { yard, moving } from './yard.js';
import { Base } from './bases.js';
const canvas = document.getElementById('c'), R = new THREE.WebGLRenderer({ canvas, antialias: true }); R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = 1.2; R.shadowMap.enabled = true;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, 1, 420), dome = makeSky(); scene.fog = new THREE.Fog('#d9a47c', 60, 300); const sun = new THREE.DirectionalLight('#ffd9a8', 4.4), hemi = new THREE.HemisphereLight('#b7cfe0', '#7a6a50', 2.1); scene.add(dome, sun, sun.target, hemi); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 220 }); sun.shadow.bias = -.0008; sun.shadow.normalBias = .05;
const ground = makeGround(SHAPE); ground.geometry = groundGeometry(320, 200); tileGround(ground); scene.add(ground); const Y = yard(scene), bases = [0, 1, 2, 3].map(i => new Base(scene, i, { sound() {}, sparks() {} })); ['83', 'pirate', 'dragon', 'thunder'].forEach((f, i) => bases[i].fly(f));
const dir = new THREE.Vector3(-.75, .46, .45).normalize(); let t = 0;
function step(dt) { t += dt; U.uTime.value = t; moving(dt, t); for (const b of bases) b.update(dt, []); const f = dome.material.uniforms; f.uHor.value.set('#d9a47c'); f.uTop.value.set('#6f9cc0'); f.uSunC.value.set('#ffd9a8'); f.uDir.value.copy(dir); U.uSun.value.copy(dir); U.uSunC.value.set('#ffd9a8').multiplyScalar(4.4 * .4); U.uSkyH.value.copy(f.uHor.value); U.uSkyT.value.copy(f.uTop.value); U.uSkyC.value.copy(f.uHor.value).lerp(f.uTop.value, .45); scene.fog.color.copy(f.uHor.value); }
function view(x, y, z, a, b, c, fov = 50) { cam.position.set(x, y, z); cam.fov = fov; cam.up.set(0, 1, 0); cam.lookAt(a, b, c); cam.updateMatrixWorld(); sun.position.set(a, b, c).addScaledVector(dir, 110); sun.target.position.set(a, b, c); const s = ground.geometry.userData.step; ground.position.set(Math.round(a / s) * s, 0, Math.round(c / s) * s); }
function size() { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); R.setSize(innerWidth, innerHeight, false); } size(); function draw() { cam.updateProjectionMatrix(); R.render(scene, cam); }
window.GAME = { step, view, draw, R, scene, cam, height, Y, bases, THREE, sun };
