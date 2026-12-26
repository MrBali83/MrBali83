// What the phone says about itself. The app tells more than a web page may know; whatever nobody can tell stays empty and is never made up.
const app = window.PhoneApp, ask = (f, d) => { try { return app && app[f] ? app[f]() : d; } catch (e) { return d; } };
let told = null;
export function device(gl) {
  if (told) return told; const e = gl.getExtension('WEBGL_debug_renderer_info'), gpu = String(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''); let o = {}; try { o = JSON.parse(ask('device', '{}')) || {}; } catch (e) {} const ua = navigator.userAgent, m = /Android ([\d.]+); ([^;)]+?)(?: Build\/[^;)]*)?[;)]/.exec(ua);
  const chip = /\(([^()]*(?:\([^()]*\)[^()]*)*)\)\s*on\s/.exec(gpu) || /ANGLE \([^,]*, ([^,]*?)(?:,|\)$)/.exec(gpu);
  return told = { name: o.maker ? `${o.maker[0].toUpperCase()}${o.maker.slice(1)} ${o.model}` : m ? m[2].trim() : '', soc: o.soc || '', gpu, chip: (chip ? chip[1] : gpu).replace(/\((TM|R)\)/gi, '').replace(/\s+/g, ' ').trim(), ram: o.ram ? o.ram / 1024 : navigator.deviceMemory || 0, cores: o.cores || navigator.hardwareConcurrency || 0, fast: o.fast || 0, ghz: o.mhz ? o.mhz / 1000 : 0, android: o.android || (m ? m[1] : ''), gles: o.gles || '', app: !!o.maker };
}
export const rates = () => { try { return JSON.parse(ask('rates', '[]')); } catch (e) { return []; } };
export const heat = () => { try { const o = JSON.parse(ask('heat', '{}')); return { level: Number.isInteger(o.level) ? o.level : -1, battery: o.battery > 0 ? o.battery : 0, free: o.free > 0 ? o.free : 0 }; } catch (e) { return { level: -1, battery: 0, free: 0 }; } }; // level: 0 cool, 1 light, 2 moderate, 3 severe and worse, as Android counts. free: memory in MB
export const HEAT = ['cool', 'slightly warm', 'warm', 'hot', 'very hot', 'too hot', 'too hot'];
