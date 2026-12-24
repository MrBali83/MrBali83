import * as THREE from 'three';
// Values every shader of the engine shares: time, weather, sun, sky, the player and the floating origin.
// A game may add its own (see `shape.uniforms` in ground.js).
export const U = { uIn: { value: 0 }, uWet: { value: 0 }, uSnow: { value: 0 }, uCov: { value: 0 }, uWind: { value: 1 }, uRain: { value: 0 }, uSkyC: { value: new THREE.Color() }, uSkyT: { value: new THREE.Color() }, uSkyH: { value: new THREE.Color() }, uGust: { value: 0 }, uWater: { value: null }, uWake: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, 99, 0)) }, uWakeN: { value: 0 }, uHull: { value: new THREE.Vector4(1, 0, 2, 1) }, uHullP: { value: new THREE.Vector4(0, 0, 0, 0) },
  uOff: { value: new THREE.Vector2() }, uTime: { value: 0 },
  uNoise: { value: null }, uCar: { value: new THREE.Vector3() }, uClear: { value: 0 }, uHead: { value: new THREE.Vector4(0, 0, 0, 0) }, uRear: { value: new THREE.Vector4(0, 0, 0, 0) }, uAux: { value: new THREE.Vector4(0, 0, 0, 0) }, uTailC: { value: new THREE.Color() },
  uSunC: { value: new THREE.Color() }, uNight: { value: 0 }, uMir: { value: null }, uMirM: { value: new THREE.Matrix4() }, uMirP: { value: new THREE.Vector4(0, 0, 0, 0) }, uCaus: { value: 0 }, uFine: { value: 0 }, uRich: { value: 0 }, uBnc: { value: new THREE.Color(0, 0, 0) }, uDetail: { value: 1 }, uSun: { value: new THREE.Vector3(0, 1, 0) },
};
