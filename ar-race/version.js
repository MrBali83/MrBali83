// Raise VERSION with every release. The Android app's own version is in android/app/build.gradle.
export const VERSION = '1.1.0';
export const BUILD_DATE = '22 Dec 2026';

// The Android app opens the game with its version in the address, for example ?app=1.0.0&build=1.
const q = new URLSearchParams(location.search);
if (q.get('app')) sessionStorage.setItem('fr_app', JSON.stringify({ version: q.get('app'), build: q.get('build') || '1' }));
export const app = JSON.parse(sessionStorage.getItem('fr_app') || 'null');

export function newer(a, b) {
  const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}

// Game updates arrive from the web. App updates come from the MrBali83 app store.
const STORE = 'https://cncvzoekquuegkclkbtg.supabase.co';
const KEY = 'sb_publishable_4ikqCCz5pf331tPYWErzHQ_bF-z99t4'; // public key, the same one the store page uses
export async function checkForUpdate() {
  if (app) {
    const r = await fetch(`${STORE}/rest/v1/apps?name=eq.Floor%20Rally&select=version,file_path`, { headers: { apikey: KEY }, cache: 'no-store' });
    if (!r.ok) throw new Error(r.status);
    const [row] = await r.json();
    if (row && newer(row.version, app.version)) return { version: row.version, apk: `${STORE}/storage/v1/object/public/apks/${encodeURIComponent(row.file_path)}` };
  }
  const t = await fetch('version.js', { cache: 'no-store' });
  if (!t.ok) throw new Error(t.status);
  const latest = (await t.text()).match(/VERSION = '([^']+)'/)[1];
  return newer(latest, VERSION) ? { version: latest, reload: true } : {};
}
