// Progress that survives. A browser writes localStorage to the disk late, so an app that is killed can lose it. When the phone app offers
// a file (load() and save(text), written at once) the progress goes there too, and the newest of the two copies wins at the start.
export const parse = t => { try { return JSON.parse(t) || null; } catch (e) { return null; } };
export class Save {
  constructor(key, file) { this.key = key; this.file = file || null; }
  load() { let a = null, b = null; try { a = parse(localStorage.getItem(this.key)); } catch (e) {} if (this.file) b = parse(this.file.load()); return a && b ? ((a.at || 0) > (b.at || 0) ? a : b) : a || b; }
  write(data) { data.at = Date.now(); const t = JSON.stringify(data); try { localStorage.setItem(this.key, t); } catch (e) {} if (this.file) this.file.save(t); }
}
