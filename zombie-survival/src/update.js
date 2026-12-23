// The Android app updates itself from the store. In a plain browser there is nothing to update, so the button stays hidden.
const STORE = 'https://cncvzoekquuegkclkbtg.supabase.co', KEY = 'sb_publishable_4ikqCCz5pf331tPYWErzHQ_bF-z99t4', NAME = 'Zombie Survivor Drive'; // public read-only key, same as the store page
const newer = (a, b) => { const p = v => String(v).split('.').map(n => parseInt(n) || 0), x = p(a), y = p(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
export function updates(button, version, idle) { // idle() is true on the title screen, where a check may run
  const app = window.PhoneApp; if (!app) return; let found = null, ready = false, install = false, checked = 0; const say = (t, on = true) => { button.hidden = false; button.textContent = t; button.disabled = !on; };
  async function check() {
    if (found || !navigator.onLine || !idle() || document.hidden || Date.now() - checked < 180000) return; checked = Date.now(); const ac = new AbortController(), to = setTimeout(() => ac.abort(), 12000);
    try { const r = await fetch(`${STORE}/rest/v1/apps?select=version,file_path&name=eq.${encodeURIComponent(NAME)}&limit=1`, { headers: { apikey: KEY }, cache: 'no-store', signal: ac.signal }), a = r.ok && (await r.json())[0]; if (a && a.file_path && newer(a.version, version)) { found = a; say(`Update to ${a.version}`); } } catch (e) { /* no internet: next time */ } finally { clearTimeout(to); }
  }
  button.onclick = () => { if (ready) { app.restart(); return; } say('Downloading'); button.disabled = true; app.update(found.file_path, install); };
  window.__upd = (state, x) => {
    if (state === 'progress') say(`Downloading ${x}%`, false); else if (state === 'ready') { ready = true; say('Update ready, tap to start it'); } else if (state === 'install') { install = true; say('Update ready, tap to install'); }
    else if (state === 'allow') say('Allow installing, then come back'); else if (state === 'installing') say('Installing', false); else if (state === 'error') say('Update failed, tap to try again');
  };
  setInterval(check, 4000); check();
}
