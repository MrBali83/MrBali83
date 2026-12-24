// Progress that survives. A browser writes localStorage to the disk late, so an app that is killed can lose it. When the phone app offers
// a file (load() and save(text), written at once) the progress goes there too, and the newest of the two copies wins at the start.
// Two more copies stay beside it: `key.good`, the last one that loaded well, for when both are damaged, and `key.before<v>`, the untouched
// progress from before the format changed to version v.
export const parse = t => { try { return JSON.parse(t) || null; } catch (e) { return null; } };
const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, put = (k, t) => { try { localStorage.setItem(k, t); return true; } catch (e) { return false; } };
const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v);
export class Save {
  constructor(key, file, version = 1, valid = plain) { this.key = key; this.file = file || null; this.v = version; this.valid = valid; this.from = ''; this.spare = null; }
  load() {
    this.spare = parse(get(this.key + '.good')); /* the spare copy as it was before this start */
    const read = t => { const s = parse(t); return s && this.valid(s) ? s : null; }, a = read(get(this.key)); let b = null; if (this.file) try { b = read(this.file.load()); } catch (e) {}
    let s = a && b ? ((a.at || 0) > (b.at || 0) ? a : b) : a || b; this.from = s ? '' : 'new'; if (!s && (s = read(get(this.key + '.good')))) this.from = 'spare copy';
    if (s) { const t = JSON.stringify(s), old = this.key + '.before' + this.v; if ((s.v || 1) < this.v && !get(old)) put(old, t); put(this.key + '.good', t); } return s;
  }
  write(data) { data.at = Date.now(); data.v = this.v; const t = JSON.stringify(data); put(this.key, t); if (this.file) this.file.save(t); }
}
// Copies only what has the right type from a loaded save into the defaults, so that one damaged value cannot break the rest.
export function adopt(into, from) {
  for (const k of Object.keys(from)) { const d = into[k], v = from[k]; if (v === undefined || typeof v === 'number' && !isFinite(v)) continue; if (d === null || d === undefined || (typeof d === typeof v && v !== null && Array.isArray(d) === Array.isArray(v))) into[k] = v; } return into;
}
export const numbers = (o, lo, hi) => Object.fromEntries(Object.entries(plain(o) ? o : {}).filter(([, v]) => typeof v === 'number' && isFinite(v)).map(([k, v]) => [k, Math.min(hi, Math.max(lo, v))]));
