// How long one picture takes: the processor's share is always measured, the graphics chip's where the phone allows it (every 16th picture, read back later without waiting).
export class Timer {
  constructor(gl) { this.gl = gl; this.x = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.cpu = 0; this.gpu = 0; this.worst = 0; this.n = 0; this.q = null; this.open = false; }
  begin() { this.t = performance.now(); if (this.x && !this.q && this.n++ % 16 === 0) { this.q = this.gl.createQuery(); this.gl.beginQuery(this.x.TIME_ELAPSED_EXT, this.q); this.open = true; } }
  end() {
    const { gl, x } = this, d = performance.now() - this.t; this.cpu += (d - this.cpu) * .03; this.worst = Math.max(d, this.worst * .997); if (!x || !this.q) return; if (this.open) { gl.endQuery(x.TIME_ELAPSED_EXT); this.open = false; return; }
    if (gl.getQueryParameter(this.q, gl.QUERY_RESULT_AVAILABLE)) { if (!gl.getParameter(x.GPU_DISJOINT_EXT)) { const g = gl.getQueryParameter(this.q, gl.QUERY_RESULT) / 1e6; this.gpu = this.gpu ? this.gpu + (g - this.gpu) * .2 : g; } gl.deleteQuery(this.q); this.q = null; }
  }
  text() { return `processor ${this.cpu.toFixed(1)} ms (worst ${this.worst.toFixed(0)}), graphics chip ${this.gpu ? this.gpu.toFixed(1) + ' ms' : 'not measurable'}`; }
}
