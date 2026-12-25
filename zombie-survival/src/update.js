// The Android app updates itself: it finds a new version, loads it in the background, also during a run, and one tap starts it. In a plain browser there is nothing to update.
export const STORE = 'https://cncvzoekquuegkclkbtg.supabase.co', KEY = 'sb_publishable_4ikqCCz5pf331tPYWErzHQ_bF-z99t4', APP = 13; // public read-only key, same as the store page. The app's number in the store: its name there may change
const newer = (a, b) => { const p = v => String(v).split('.').map(n => parseInt(n) || 0), x = p(a), y = p(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
export function updates({ buttons, now, note, version, busy, save, told }) { // buttons: shown when there is news. now, note: the button and the line in Settings. busy(): a run is on. told(version): ready while driving
  const app = window.PhoneApp; if (!app) return; let found = null, ready = false, install = false, getting = false, checked = 0;
  const show = (t, on = true) => { for (const b of buttons) { b.hidden = false; b.textContent = t; b.disabled = !on; } now.textContent = t; now.disabled = !on; }, hush = t => { for (const b of buttons) b.hidden = true; now.textContent = 'Check for update'; now.disabled = false; note.textContent = t; };
  const get = () => { if (getting || !found) return; getting = true; show(`Downloading ${found.version}`, false); note.textContent = 'You can close this and keep playing.'; app.update(found.file_path, false); };
  async function check(asked) {
    checked = Date.now(); const ac = new AbortController(), to = setTimeout(() => ac.abort(), 12000);
    try { const r = await fetch(`${STORE}/rest/v1/apps?select=version,file_path&id=eq.${APP}&limit=1`, { headers: { apikey: KEY }, cache: 'no-store', signal: ac.signal }); if (!r.ok) throw 0; const a = (await r.json())[0]; if (a && a.file_path && newer(a.version, version)) { found = a; get(); } else if (asked) hush('You have the newest version.'); }
    catch (e) { if (asked) hush('Could not reach the store. Check your internet and try again.'); } finally { clearTimeout(to); }
  }
  function tap() { if (ready) { show('Starting', false); save(); setTimeout(() => app.restart(), 200); } else if (install) { show('Installing', false); save(); app.update(found.file_path, true); } else if (found) get(); else { now.disabled = true; now.textContent = 'Checking'; check(true); } }
  now.hidden = false; now.onclick = tap; for (const b of buttons) b.onclick = tap;
  window.__upd = (state, x) => {
    const v = found ? found.version : x; if (state === 'progress') show(`Downloading ${v}, ${x}%`, false); else if (state === 'ready') { getting = false; ready = true; show(`Update to ${v}`); note.textContent = 'Downloaded. Tap to start it. Your progress stays.'; if (busy()) told(v); } else if (state === 'install') { getting = false; install = true; show(`Install ${v}`); note.textContent = 'Downloaded. This one needs Android to install it. Your progress stays.'; if (busy()) told(v); }
    else if (state === 'allow') { show(`Install ${v}`); note.textContent = 'Allow this game to install updates, then come back. Android asks this only once.'; } else if (state === 'installing') { show('Installing', false); note.textContent = 'The game closes when it is done. Open it again.'; } else if (state === 'error') { getting = false; show('Update failed, tap to try again'); note.textContent = 'That did not work: ' + x + '.'; }
  };
  const quiet = () => { if (!found && !document.hidden && navigator.onLine && Date.now() - checked > 180000) check(false); }; setInterval(quiet, 4000); quiet();
}
