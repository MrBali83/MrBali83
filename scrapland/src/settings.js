// The settings sheet: the same choices with the same names and the same effect as in DriverLand and ZombieLand.
import { CHANGES } from './changes.js';
import { sound, fetchReal, fromReal, wmo } from 'engine';
import { advanced } from 'zombie/advanced.js';
import { PROFILES } from 'zombie/quality.js';
import { readGarage, garage } from './fleet.js';
const $ = id => document.getElementById(id), all = (q, f) => document.querySelectorAll(q).forEach(f), app = window.PhoneApp;
const COAST = [-22.7, 14.5]; // Swakopmund, Namibia, as in DriverLand
export function settings(G) { // G: the game's side, see main.js
  const { save } = G; let real = 0, note = '', busy = false, tried = 0, loc = null, incoming = null, undo = null; const write = () => { G.persist(); fill(); };
  const PICK = { h: v => G.hands(+v), q: v => { save.q = v; save.gx.set = {}; save.gx.none = false; G.graphics(); }, t: v => { save.time = v; }, f: v => { save.fov = +v; }, d: v => { save.dist = +v; }, m: v => { save.max = +v; G.rate(); }, w: v => { save.weather = v; real++; busy = false; save.real = G.weather.real = null; note = ''; }, r: v => { if (save.weather !== 'real' || save.src !== v) save.real = G.weather.real = null; save.weather = 'real'; save.src = v; realWeather(true); } };
  const NOW = { h: () => save.hands, q: () => save.q, t: () => save.time, f: () => save.fov, d: () => save.dist, m: () => { const hz = G.maxHz(); return save.max === 45 ? G.can45() ? 45 : 30 : save.max > 120 ? hz > 125 ? 999 : hz < 85 ? 60 : hz < 115 ? 90 : 120 : Math.min(save.max, hz < 85 ? 60 : hz < 115 ? 90 : 120); }, w: () => save.weather, r: () => save.weather === 'real' ? save.src : '' };
  for (const k in PICK) all(`[data-pick=${k}] button`, b => { b.onclick = () => { PICK[k](b.dataset.v); write(); }; });
  const SW = { oSide: 'side', oSwap: 'swap', oWheel: 'wheel', oSound: 'sound', oHap: 'hap', oAids: 'aids', oDof: 'dof', oFps: 'fps' }; for (const id in SW) $(id).onclick = () => { save[SW[id]] = !save[SW[id]]; G.apply(SW[id]); write(); };
  const adv = advanced(G, () => write()), groups = [...document.querySelectorAll('.grp')];
  for (const g of groups) g.firstChild.onclick = e => { // one group is open at a time, and the tapped line stays under the finger
    e.preventDefault(); const page = $('settings'), top = () => g.firstChild.getBoundingClientRect().top, was = top(), on = !g.open; for (const o of groups) o.open = o === g && on; if (g.id === 'adv' && on) adv.fill(); page.scrollTop += top() - was; if (on && top() > innerHeight * .4) page.scrollTop += top() - innerHeight * .25;
  };
  $('oLoud').oninput = () => { save.loud = +$('oLoud').value; $('oLoudN').textContent = save.loud * 10 + '%'; G.apply('loud'); }; $('oLoud').onchange = () => { sound.initAudio(); sound.pauseAudio(false); sound.chime(); G.persist(); };
  function fill() {
    for (const k in NOW) all(`[data-pick=${k}] button`, b => { const on = b.dataset.v === String(NOW[k]()); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); if (k === 'm') { const v = +b.dataset.v, hz = G.maxHz(); b.hidden = v === 45 ? !G.can45() : v === 999 ? hz < 126 : v > 60 && hz < v - 5; } });
    for (const id in SW) $(id).setAttribute('aria-checked', !!save[SW[id]]); const two = save.hands === 2, a = save.side ? 'Right' : 'Left', b = save.side ? 'Left' : 'Right'; $('hMsg').textContent = two ? `${a} thumb: brake and gas. ${b} thumb: steer. The middle of the wheel is the horn.` : 'Hold a finger where you want to drive.'; $('grips').hidden = !two; $('oVol').hidden = !save.sound; $('oLoud').value = save.loud; $('oLoudN').textContent = save.loud * 10 + '%';
    $('qNow').textContent = (save.q === 'auto' ? `Auto is using ${G.levelName()}.` : save.q === 'perf' ? 'Everything that is not needed is off, for the most FPS.' : 'Set by you.') + (save.gx.none ? ' All extra graphics are off.' : Object.keys(save.gx.set).length ? ' With your own choices below.' : '') + (save.bench ? ` Last test: ${PROFILES[save.bench.q].label}, ${Math.round(save.bench.fps)} FPS.` : ''); $('gNow').textContent = save.q === 'auto' ? `Auto, ${G.levelName()}` : PROFILES[save.q].label; if ($('adv').open) adv.fill(); $('oHap').hidden = !G.canBuzz; $('mMsg').textContent = G.maxHz() < 70 ? `This screen shows up to ${G.maxHz()} FPS.` : save.max === 30 ? '30 saves battery and keeps the phone cool.' : ''; $('wMsg').textContent = realText();
    $('gMsg').textContent = garage.at ? 'Your cars come from your DriverLand garage, with paint, rims and tuning.' : app && app.garage ? 'No garage found yet. Your cars come from DriverLand on this phone, or with your account.' : 'Open a backup from DriverLand here and it brings your cars.';
    $('ver').textContent = G.version; $('tot').textContent = save.runs ? `${save.runs} battle${save.runs > 1 ? 's' : ''}, ${save.won} won, ${save.kills} rivals and ${save.smashed} cars destroyed` : 'No battle yet'; $('reset').textContent = 'Reset progress'; delete $('reset').dataset.sure;
  }
  /* ---------- real weather ---------- */
  const realText = () => { if (save.weather !== 'real') return 'Real weather comes from Open-Meteo. My location sends only a position rounded to about 10 km, and it is not saved.'; if (note) return note; const r = save.real; return r ? `${wmo(r.c.weather_code)}, ${Math.round(r.c.temperature_2m)} °C ${save.src === 'coast' ? 'in Swakopmund, Namibia' : 'where you are'}.` : 'Finding the weather...'; };
  window.__loc = (st, lat, lon) => { const f = loc; loc = null; if (f) f(st, lat, lon); };
  const locate = ask => new Promise((ok, no) => { const to = setTimeout(() => no(Error('slow')), ask ? 60000 : 25000), end = (st, a, b) => { clearTimeout(to); st === 'ok' ? ok([a, b]) : no(Error(st)); }; if (app && app.locate) { loc = end; app.locate(ask); } else if (navigator.geolocation) navigator.geolocation.getCurrentPosition(p => end('ok', p.coords.latitude, p.coords.longitude), e => end(e.code === 1 ? 'denied' : 'off'), { maximumAge: 3600000, timeout: 20000 }); else end('off'); });
  const WHY = { denied: 'Location is not allowed. Allow it for this game in the phone settings to use the weather where you are.', off: 'Location is switched off on this phone. Turn it on and try again.', slow: 'The phone did not find its location. It tries again later.' };
  async function realWeather(ask) {
    if (busy && !ask) return; const run = ++real; busy = true; tried = Date.now(); if (ask) note = 'Finding the weather...';
    try { const [a, b] = save.src === 'coast' ? COAST : await locate(ask); if (run !== real) return; const c = await fetchReal(a, b); if (run !== real) return; save.real = { c: { weather_code: c.weather_code, cloud_cover: c.cloud_cover, wind_speed_10m: c.wind_speed_10m, temperature_2m: c.temperature_2m }, at: Date.now() }; G.weather.real = fromReal(c); note = ''; }
    catch (e) { if (run !== real) return; const m = e.message; note = WHY[m] || 'No connection to the weather service. It tries again later.'; if (m === 'denied') save.src = 'coast'; }
    busy = false; G.persist(); fill();
  }
  const fresh = () => save.real && Date.now() - save.real.at < 3 * 3600000; if (save.weather === 'real' && fresh()) G.weather.real = fromReal(save.real.c);
  setInterval(() => { if (save.weather === 'real' && !document.hidden && navigator.onLine && Date.now() - Math.max(tried, save.real ? save.real.at : 0) > (note ? 5 : 20) * 60000) realWeather(false); if (G.weather.real && !fresh()) G.weather.real = null; }, 5000);
  /* ---------- backup, and the garage from a DriverLand backup ---------- */
  const say = (m, yes) => { $('bMsg').textContent = m; $('bYes').hidden = !yes; if (yes) $('bYes').textContent = yes; };
  $('bOpen').onclick = () => { incoming = undo = null; say(''); if (app && app.openBackup) app.openBackup(); else $('bFile').click(); };
  $('verB').onclick = () => { // build details and the history of changes
    const d = $('verD'), open = d.hidden; d.hidden = !open; $('verB').setAttribute('aria-expanded', open); $('verT').textContent = open ? 'Hide' : 'Details'; if (!open || d.firstChild) return;
    const el = (t, x, to) => { const e = document.createElement(t); e.textContent = x; to.append(e); return e; }; el('p', `Build ${G.build}, driving engine of DriverLand ${G.engine}`, d);
    for (const [v, day, list] of CHANGES) { el('span', day, el('h4', v === G.version ? `New in ${v}` : v, d)); const u = el('ul', '', d); for (const c of list) el('li', c, u); }
  };
  $('bSave').onclick = () => { G.persist(); const name = `ScrapLand_backup_${new Date().toISOString().slice(0, 10)}.json`, text = JSON.stringify({ scrapland: G.version, save: G.account.bare() }); if (app && app.saveBackup) { app.saveBackup(name, text); return; } const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); say('Backup saved to your downloads.'); };
  $('bFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) window.__bak('data', f.size < 1 << 20 ? await f.text() : ''); };
  window.__bak = (st, x) => {
    G.open(); for (const g of groups) g.open = g.id === 'gSave'; if (st === 'saved') { say('Backup saved.'); return; } if (st === 'error') { say('That did not work: ' + x + '.'); return; } let o = null; try { o = JSON.parse(x); } catch (e) {} const own = o && o.scrapland && o.save && typeof o.save === 'object' ? o.save : null;
    if (own) { incoming = own; say(`This backup has ${+own.runs || 0} battles, ${+own.won || 0} of them won. It replaces the progress on this phone.`, 'Use this backup'); return; } const g = readGarage(x); if (!g) { say('This is not a backup from DriverLand or from this game.'); return; } G.garage(g); say('Your DriverLand garage is here.'); fill();
  };
  $('bYes').onclick = () => { if (undo) { G.account.replace(() => G.restore(undo), undo); undo = null; say('Your earlier progress is back.'); } else if (incoming) { undo = JSON.parse(JSON.stringify(G.account.bare())); G.account.replace(() => G.restore(incoming), incoming); incoming = null; fill(); say('Backup is in use.', 'Undo'); } fill(); };
  $('reset').onclick = () => { const b = $('reset'); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = G.account.my ? 'Tap again. Scrap and scores stay in your account' : 'Tap again to delete scrap and scores'; return; } G.account.replace(() => G.reset()); write(); };
  /* ---------- problem report ---------- */
  $('diag').onclick = async () => { const tx = $('diagTx'), r = G.report(); tx.value = r; tx.hidden = false; let ok = false; tx.focus(); tx.select(); tx.setSelectionRange(0, r.length); try { ok = document.execCommand('copy'); } catch (e) {} if (!ok) try { await navigator.clipboard.writeText(r); ok = true; } catch (e) {} if (ok) { getSelection().removeAllRanges(); tx.blur(); } $('diagMsg').textContent = ok ? 'Copied. Now paste it in your message.' : 'Hold the text below, select all and copy.'; };
  return { fill, clear() { for (const g of groups) g.open = false; $('diagTx').hidden = true; $('diagMsg').textContent = ''; say(''); } };
}
