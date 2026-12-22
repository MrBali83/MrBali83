// Dust, tyre marks and sound.
import * as THREE from 'three';

function puffTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(0.5, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export class Dust {
  constructor(max = 420) {
    this.max = max; this.i = 0; this.p = Array.from({ length: max }, () => ({ life: 0 }));
    const g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(max * 3), 3));
    g.setAttribute('info', new THREE.BufferAttribute(new Float32Array(max * 2), 2));
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { map: { value: puffTexture() }, view: { value: 1000 } },
      vertexShader: 'attribute vec2 info; varying float a; uniform float view; void main(){ a=info.y; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=info.x*projectionMatrix[1][1]*view*.5/gl_Position.w; }',
      fragmentShader: 'uniform sampler2D map; varying float a; void main(){ float t=texture2D(map,gl_PointCoord).a*a; if(t<.01) discard; gl_FragColor=vec4(.93,.76,.53,t); }',
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  add(x, y, z, vx, vy, vz, size, life = 0.8) {
    this.p[this.i = (this.i + 1) % this.max] = { x, y, z, vx, vy, vz, size, life, full: life };
  }
  burst(x, y, z, n, k) {
    for (let q = 0; q < n; q++) { const a = Math.random() * 6.28, s = (0.12 + Math.random() * 0.25) * k; this.add(x, y + 0.01, z, Math.cos(a) * s, 0.06 + Math.random() * 0.12, Math.sin(a) * s, 0.06 * k, 0.6); }
  }
  step(dt) {
    const pos = this.geo.attributes.position, info = this.geo.attributes.info;
    this.p.forEach((q, i) => {
      if (q.life > 0) {
        q.life -= dt; const f = Math.exp(-dt * 2.5); q.vx *= f; q.vz *= f; q.vy = q.vy * f + dt * 0.02;
        q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
        const t = Math.max(0, q.life / q.full);
        pos.setXYZ(i, q.x, q.y, q.z); info.setXY(i, q.size * (1 + (1 - t) * 1.8), t * 0.62);
      } else info.setXY(i, 0, 0);
    });
    pos.needsUpdate = info.needsUpdate = true;
  }
  clear() { for (const q of this.p) q.life = 0; }
}

export class Marks {
  constructor(max = 900) {
    this.max = max; this.i = 0; this.last = new Map();
    const g = this.geo = new THREE.BufferGeometry(), idx = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(max * 12), 3));
    for (let q = 0; q < max; q++) idx.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4 + 2, q * 4 + 1, q * 4 + 3);
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#8a5a2e', transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
  }
  lay(t, world) {
    const S = Math.sin(t.yaw), C = Math.cos(t.yaw), k = t.k, prev = this.last.get(t);
    if (t.air) { this.last.delete(t); return; }
    if (prev && Math.hypot(prev.x - t.x, prev.z - t.z) < 0.03 * k) return;
    const now = { x: t.x, z: t.z, e: [] };
    for (const s of [-1, 1]) for (const w of [-0.012, 0.012]) {
      const o = (s * 0.057 + w) * k, x = t.x - S * 0.06 * k + C * o, z = t.z - C * 0.06 * k - S * o;
      now.e.push([x, world.height(x, z) + 0.0035, z]);
    }
    if (prev && Math.hypot(prev.x - t.x, prev.z - t.z) < 0.15 * k + 0.03) {
      const p = this.geo.attributes.position;
      for (const s of [0, 2]) {
        [prev.e[s], prev.e[s + 1], now.e[s], now.e[s + 1]].forEach((v, q) => p.setXYZ(this.i * 4 + q, ...v));
        this.i = (this.i + 1) % this.max;
      }
      p.needsUpdate = true;
    }
    this.last.set(t, now);
  }
  clear() { this.last.clear(); this.geo.attributes.position.array.fill(0); this.geo.attributes.position.needsUpdate = true; }
}

export class Sound {
  constructor() { this.on = true; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const c = this.ctx = new A(); this.out = c.createGain(); this.out.gain.value = 0.5; this.out.connect(c.destination);
    this.eng = c.createGain(); this.eng.gain.value = 0;
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 500;
    this.osc = ['sawtooth', 'square'].map((type, i) => { const o = c.createOscillator(); o.type = type; o.frequency.value = 45; o.detune.value = i * 14; o.connect(this.lp); o.start(); return o; });
    this.lp.connect(this.eng); this.eng.connect(this.out);
    const b = this.noise = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  engine(speed, gas, run) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    const f = 42 + speed * 75 + (gas ? 12 : 0);
    this.osc[0].frequency.setTargetAtTime(f, t, 0.06); this.osc[1].frequency.setTargetAtTime(f / 2, t, 0.06);
    this.lp.frequency.setTargetAtTime(300 + speed * 700 + (gas ? 250 : 0), t, 0.08);
    this.eng.gain.setTargetAtTime(run && this.on ? (gas ? 0.2 : 0.1) : 0, t, 0.08);
  }
  beep(f, len = 0.15, vol = 0.25) {
    if (!this.ctx || !this.on) return; const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
    o.frequency.value = f; o.type = 'square'; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g); g.connect(this.out); o.start(); o.stop(t + len);
  }
  thud(f, vol, len = 0.2) {
    if (!this.ctx || !this.on) return; const c = this.ctx, s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
    s.buffer = this.noise; l.type = 'lowpass'; l.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    s.connect(l); l.connect(g); g.connect(this.out); s.start(); s.stop(t + len);
  }
}
