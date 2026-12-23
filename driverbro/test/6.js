// the governor: effects go when it is slow, come back when it is calm, and are left alone longer each time they were too much
const assert = require('assert'); (async () => {
  const { Governor } = await import('../src/engine/governor.js'); let fx = 2, limit = 0; const g = new Governor({ effects: () => fx > 0 && (fx--, true), more: () => fx < 2 && (fx++, true), resize() {}, lower: () => false }), run = (n, f) => { let ups = 0; for (let i = 0; i < n; i++) { const was = fx; g.tick(f()); if (fx > was) ups++; } return ups; };
  run(8, () => 45); assert.equal(fx, 0); run(200, () => 60); assert.equal(fx, 2, 'one slow moment is forgiven'); assert.equal(g.scale, 1);
  fx = 0; const heavy = () => fx > limit ? 44 : 60, a = run(600, heavy), b = run(600, heavy), c = run(2400, heavy); console.log('tries per 5, 5 and 20 minutes', a, b, c); assert(a <= 4 && b <= 1 && c <= 3, 'does not keep trying'); assert.equal(fx, limit);
  // a warm phone at 53 FPS steps down too; a screen that simply runs at 54 gets everything back alone after two steps that did not help
  const make = () => { fx = 4; return new Governor({ effects: () => fx > 0 && (fx--, true), more: () => fx < 4 && (fx++, true), resize() {}, lower: () => false }); }, w = make(); for (let i = 0; i < 30; i++) w.tick(fx > 2 ? 53 : 60); assert.equal(fx, 2, 'warm phone');
  const d = make(); for (let i = 0; i < 400; i++) d.tick(54); console.log('54 Hz screen ends at', fx); assert(fx >= 1 && !d.soft, 'stops trying');
})().catch(e => { console.error(e); process.exit(1); });
