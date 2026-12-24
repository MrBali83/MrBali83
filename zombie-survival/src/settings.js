// The settings sheet. Everything DriverBro lets a driver choose that has a meaning here, with the same names and the same effect.
import { CHANGES } from './changes.js';
import { sound, fetchReal, fromReal, wmo } from 'engine';
import { EXTRAS, SETS } from './extras.js';
import { readGarage, garage, total, rides } from './garage.js';
const $ = id => document.getElementById(id), all = (q, f) => document.querySelectorAll(q).forEach(f), app = window.PhoneApp;
const COAST = [-22.7, 14.5]; // Swakopmund, Namibia, as in DriverBro
export function settings(G) { // G: the game's side, see main.js
  const { save } = G; let real = 0, note = '', busy = false, tried = 0, loc = null, incoming = null, undo = null; const write = () => { G.persist(); fill(); };
  const PICK = { h: v => G.hands(+v), q: v => { save.q = v; G.graphics(); }, t: v => { save.time = v; }, f: v => { save.fov = +v; }, d: v => { save.dist = +v; }, m: v => { save.max = +v; G.rate(); }, w: v => { save.weather = v; real++; busy = false; save.real = G.weather.real = null; note = ''; }, r: v => { if (save.weather !== 'real' || save.src !== v) save.real = G.weather.real = null; save.weather = 'real'; save.src = v; realWeather(true); } };
  const look = f => v => { f(v); G.apply('gfx'); }; Object.assign(PICK, { gs: v => { for (const [k] of EXTRAS) save.gfx[k] = SETS[v].includes(k); G.apply('set'); }, gh: look(v => { save.gfx.sh = +v; }), gr: look(v => { save.gfx.res = +v; }), ga: look(v => { save.gfx.noao = v === '0'; }) });
  const NOW = { gs: () => G.extras.set(), gh: () => save.gfx.sh, gr: () => save.gfx.res, ga: () => save.gfx.noao ? 0 : 1, h: () => save.hands, q: () => save.q, t: () => save.time, f: () => save.fov, d: () => save.dist, m: () => Math.min(save.max, G.maxHz() < 85 ? 60 : G.maxHz() < 115 ? 90 : 120), w: () => save.weather, r: () => save.weather === 'real' ? save.src : '' };
  for (const k in PICK) all(`[data-pick=${k}] button`, b => { b.onclick = () => { PICK[k](b.dataset.v); write(); }; });
  const SW = { oSide: 'side', oSwap: 'swap', oWheel: 'wheel', oSound: 'sound', oHap: 'hap', oAids: 'aids', oFx: 'fx', oDof: 'dof', oMb: 'mb', oFps: 'fps' }; for (const id in SW) $(id).onclick = () => { save[SW[id]] = !save[SW[id]]; G.apply(SW[id]); write(); };
  for (const [k, n, t] of EXTRAS) { const b = document.createElement('button'), x = document.createElement('span'), m = document.createElement('small'); b.className = 'sw'; b.id = 'g_' + k; b.setAttribute('role', 'switch'); x.textContent = n; m.textContent = t; x.append(m); b.append(x, document.createElement('i')); b.onclick = () => { save.gfx[k] = !save.gfx[k]; G.apply('gfx'); write(); }; $('gfxL').append(b); }
  $('oLoud').oninput = () => { save.loud = +$('oLoud').value; $('oLoudN').textContent = save.loud * 10 + '%'; G.apply('loud'); }; $('oLoud').onchange = () => { sound.initAudio(); sound.pauseAudio(false); sound.chime(); G.persist(); };
  function fill() {
    for (const k in NOW) all(`[data-pick=${k}] button`, b => { const on = b.dataset.v === String(NOW[k]()); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); if (k === 'm') b.hidden = +b.dataset.v > 60 && G.maxHz() < b.dataset.v - 5; });
    for (const id in SW) $(id).setAttribute('aria-checked', !!save[SW[id]]); const two = save.hands === 2, a = save.side ? 'Right' : 'Left', b = save.side ? 'Left' : 'Right'; $('hMsg').textContent = two ? `${a} thumb: brake and gas. ${b} thumb: steer. The middle of the wheel is the horn.` : 'Hold a finger where you want to drive.'; $('grips').hidden = !two; $('oVol').hidden = !save.sound; $('oLoud').value = save.loud; $('oLoudN').textContent = save.loud * 10 + '%';
    for (const [k] of EXTRAS) $('g_' + k).setAttribute('aria-checked', !!save.gfx[k]); $('gfxM').textContent = G.extras.held();
    $('qNow').textContent = (save.q === 'auto' ? `Auto is using ${G.levelName()}.` : 'Set by you.') + (save.test ? ` Last test: ${save.test}.` : ''); $('oDof').hidden = $('oMb').hidden = !save.fx; $('oHap').hidden = !G.canBuzz; $('mMsg').textContent = G.maxHz() < 70 ? 'This screen shows up to 60 pictures a second.' : save.max === 30 ? '30 saves battery.' : ''; $('wMsg').textContent = realText();
    $('gMsg').textContent = garage.at ? `${Math.round(total())} km driven in both games. ${rides().filter(G.mine).length} cars are ready here, with their paint, rims and tuning.` : app && app.garage ? 'No garage found yet. It arrives by itself when DriverBro on this phone can share it. Until then, save a backup in DriverBro (Settings, Backup) and open it here.' : 'Save a backup in DriverBro (Settings, Backup) and open it here. It brings your unlocked cars with their paint, rims and tuning.';
    $('ver').textContent = G.version; $('tot').textContent = save.best ? `Best level ${save.best}, ${save.saved} saved, ${save.kills} killed` : 'No run yet'; $('reset').textContent = 'Reset progress'; delete $('reset').dataset.sure;
  }
  /* ---------- real weather ---------- */
  const realText = () => { if (save.weather !== 'real') return 'Auto changes with every level. Real weather comes from Open-Meteo. My location sends only a position rounded to about 10 km, and it is not saved.'; if (note) return note; const r = save.real; return r ? `${wmo(r.c.weather_code)}, ${Math.round(r.c.temperature_2m)} °C ${save.src === 'coast' ? 'in Swakopmund, Namibia' : 'where you are'}.` : 'Finding the weather...'; };
  window.__loc = (st, lat, lon) => { const f = loc; loc = null; if (f) f(st, lat, lon); };
  const locate = ask => new Promise((ok, no) => { const to = setTimeout(() => no(Error('slow')), ask ? 60000 : 25000), end = (st, a, b) => { clearTimeout(to); st === 'ok' ? ok([a, b]) : no(Error(st)); }; if (app && app.locate) { loc = end; app.locate(ask); } else if (app) end('update'); else if (navigator.geolocation) navigator.geolocation.getCurrentPosition(p => end('ok', p.coords.latitude, p.coords.longitude), e => end(e.code === 1 ? 'denied' : 'off'), { maximumAge: 3600000, timeout: 20000 }); else end('off'); });
  async function realWeather(ask) {
    if (busy && !ask) return; const run = ++real; busy = true; tried = Date.now(); if (ask) note = 'Finding the weather...';
    try { const [a, b] = save.src === 'coast' ? COAST : await locate(ask); if (run !== real) return; const c = await fetchReal(a, b); if (run !== real) return; save.real = { c: { weather_code: c.weather_code, cloud_cover: c.cloud_cover, wind_speed_10m: c.wind_speed_10m, temperature_2m: c.temperature_2m }, at: Date.now() }; G.weather.real = fromReal(c); note = ''; }
    catch (e) { if (run !== real) return; const m = e.message; note = { denied: 'Location is not allowed. Allow it for this game in the phone settings to use the weather where you are.', off: 'Location is switched off on this phone. Turn it on and try again.', slow: 'The phone did not find its location. It tries again later.', update: 'This needs the newest app from the store.' }[m] || 'No connection to the weather service. It tries again later.'; if (m === 'denied') save.src = 'coast'; }
    busy = false; G.persist(); fill();
  }
  const fresh = () => save.real && Date.now() - save.real.at < 3 * 3600000; if (save.weather === 'real' && fresh()) G.weather.real = fromReal(save.real.c);
  setInterval(() => { if (save.weather === 'real' && !document.hidden && navigator.onLine && Date.now() - Math.max(tried, save.real ? save.real.at : 0) > (note ? 5 : 20) * 60000) realWeather(false); if (G.weather.real && !fresh()) G.weather.real = null; }, 5000);
  /* ---------- the garage from DriverBro, backup and import ---------- */
  const say = (m, yes) => { $('bMsg').textContent = m; $('bYes').hidden = !yes; if (yes) $('bYes').textContent = yes; };
  const pick = () => { incoming = undo = null; say(''); if (app && app.openBackup) app.openBackup(); else if (app) say('Opening a file needs the newest app from the store.'); else $('bFile').click(); }; $('gOpen').onclick = $('bOpen').onclick = pick;
  $('verB').onclick = () => { // build details and the history of changes
    const d = $('verD'), open = d.hidden; d.hidden = !open; $('verB').setAttribute('aria-expanded', open); $('verT').textContent = open ? 'Hide' : 'Details'; if (!open || d.firstChild) return;
    const el = (t, x, to) => { const e = document.createElement(t); e.textContent = x; to.append(e); return e; }; el('p', `Build ${G.build}, driving engine of DriverBro ${G.engine}`, d);
    for (const [v, day, list] of CHANGES) { el('span', day, el('h4', v === G.version ? `New in ${v}` : v, d)); const u = el('ul', '', d); for (const c of list) el('li', c, u); }
  };
  $('bSave').onclick = () => { G.persist(); const name = `ZombieSurvivorDrive_backup_${new Date().toISOString().slice(0, 10)}.json`, text = JSON.stringify({ zombiedrive: G.version, save }); if (app && app.saveBackup) { app.saveBackup(name, text); return; } if (app) { say('Backup needs the newest app from the store.'); return; } const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); say('Backup saved to your downloads.'); };
  $('bFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) window.__bak('data', f.size < 1 << 20 ? await f.text() : ''); };
  window.__bak = (st, x) => {
    G.open(); if (st === 'saved') { say('Backup saved.'); return; } if (st === 'error') { say('That did not work: ' + x + '.'); return; } let o = null; try { o = JSON.parse(x); } catch (e) {} const own = o && o.zombiedrive && o.save && typeof o.save === 'object' ? o.save : null;
    if (own) { incoming = own; say(`This backup has level ${+own.best || 0} as the best and ${+own.saved || 0} people saved. It replaces the progress on this phone.`, 'Use this backup'); return; } const g = readGarage(x); if (!g) { say('This is not a backup from DriverBro or from this game.'); return; } G.garage(g); say('Your DriverBro garage is here.'); fill();
  };
  $('bYes').onclick = () => { if (undo) { G.restore(undo); undo = null; say('Your earlier progress is back.'); } else if (incoming) { undo = JSON.parse(JSON.stringify(save)); G.restore(incoming); incoming = null; fill(); say('Backup is in use.', 'Undo'); } fill(); };
  $('reset').onclick = () => { const b = $('reset'); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to delete levels and records'; return; } G.reset(); write(); };
  /* ---------- diagnostic report ---------- */
  $('diag').onclick = async () => { const tx = $('diagTx'), r = G.report(); tx.value = r; tx.hidden = false; let ok = false; tx.focus(); tx.select(); tx.setSelectionRange(0, r.length); try { ok = document.execCommand('copy'); } catch (e) {} if (!ok) try { await navigator.clipboard.writeText(r); ok = true; } catch (e) {} if (ok) { getSelection().removeAllRanges(); tx.blur(); } $('diagMsg').textContent = ok ? 'Copied. Now paste it in your message.' : 'Hold the text below, select all and copy.'; };
  $('tGo').onclick = async () => { $('tGo').disabled = true; await G.test(m => { $('qNow').textContent = m; }); $('tGo').disabled = false; write(); };
  return { fill, clear() { $('diagTx').hidden = true; $('diagMsg').textContent = ''; say(''); } };
}
