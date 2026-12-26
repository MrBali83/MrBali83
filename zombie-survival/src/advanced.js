// Settings, Graphics, Advanced graphics: every single choice of quality.js, the speed of the pictures, and the phone test with its result.
import { OPTIONS, NEEDS, PROFILES, choose, valueOf, low, FRESH } from './quality.js';
import { HEAT } from './device.js';
const $ = id => document.getElementById(id), el = (t, to, x = '', c = '') => { const e = document.createElement(t); if (x) e.textContent = x; if (c) e.className = c; if (to) to.append(e); return e; }, NAME = Object.fromEntries(OPTIONS.map(o => [o[0], o[1]]));
export function advanced(G, saved) { // G: the game's side, see main.js. saved(): keep it and show it again
  const { save, extras } = G, box = $('advL'), rows = {}; let testing = false, sure = 0; const touch = () => { G.apply('gx'); saved(); };
  for (const [k, name, hint, steps, head] of OPTIONS) {
    if (head) el('h3', box, head); const r = el('div', box, '', 'opt'), t = el('p', r), s = el('div', r, '', 'seg'); el('b', t, name); el('small', t, hint); const note = el('em', t); r.id = 'g_' + k; s.setAttribute('role', 'group'); s.setAttribute('aria-label', name);
    const b = steps.map((x, i) => { const v = i + low(k), q = el('button', s, x); q.dataset.v = v; q.onclick = () => { choose(save.gx, G.using(), k, v); touch(); }; return q; }); rows[k] = { r, b, note };
  }
  const flip = (id, f) => { $(id).onclick = () => { f(); touch(); }; }; flip('oNone', () => { save.gx.none = !save.gx.none; }); flip('oDyn', () => { save.gx.dyn = !save.gx.dyn; }); flip('oAdapt', () => { save.gx.adapt = !save.gx.adapt; });
  for (const b of $('pace').children) b.onclick = () => { save.gx.even = b.dataset.v === '1'; G.rate(); touch(); };
  $('oRes').oninput = () => { $('oResN').textContent = $('oRes').value + '%'; }; $('oRes').onchange = () => { save.gx.res = +$('oRes').value; touch(); };
  $('advDef').onclick = () => { if (!sure) { sure = 1; $('advDef').textContent = 'Tap again to reset all graphics choices'; return; } save.gx = FRESH(); save.q = 'auto'; save.autoQ = G.recommended().q; save.max = 120; save.dof = true; G.rate(); touch(); };
  $('advRec').onclick = $('testUse').onclick = () => { G.useBest(); saved(); $('testUse').textContent = 'In use now'; };
  $('advX').onclick = () => open(false); $('advGo').onclick = () => open(true);
  function open(on) { $('adv').hidden = !on; if (on) { $('adv').scrollTop = 0; fill(); } else saved(); }
  function phone() { // only what the phone really told
    const d = G.about(), h = G.hot(), l = []; if (d.name) l.push(['Device', d.name]); l.push(['Graphics chip', d.chip || 'not told']); if (d.soc) l.push(['Processor', `${d.soc}${d.cores ? `, ${d.cores} cores` : ''}${d.ghz ? `, up to ${d.ghz.toFixed(1)} GHz` : ''}`]); else if (d.cores) l.push(['Processor', `${d.cores} cores`]);
    l.push(['Memory', d.ram ? `${Math.max(1, Math.round(d.ram * 1.08))} GB` : 'not told']); if (d.android) l.push(['Android', `${d.android}${d.gles ? `, OpenGL ES ${d.gles}` : ''}`]); l.push(['Screen', `${Math.round(innerWidth * devicePixelRatio)} x ${Math.round(innerHeight * devicePixelRatio)}, up to ${G.maxHz()} Hz`]); if (h.level >= 0) l.push(['Heat', HEAT[h.level] + (h.battery ? `, battery ${h.battery.toFixed(0)} °C` : '')]); return l;
  }
  const table = (to, l) => to.replaceChildren(...l.map(([a, b]) => { const r = el('div', null); el('span', r, a); el('b', r, b); return r; }));
  function result() {
    const b = save.bench; $('testOut').hidden = !b; if (!b) return; const l = [['Best profile', PROFILES[b.q].label], ['Resolution', `${b.res}%, ${b.w} x ${b.h}`], ['Average', `${b.fps} FPS`], ['Slowest 1%', `${b.low1} FPS`], ['On time', `${b.even}% of the pictures`]]; if (b.mem) l.push(['Memory of the game', `${b.mem} MB`]); if (b.free) l.push(['Free on the phone', `${(b.free / 1024).toFixed(1)} GB`]); if (b.heat >= 0) l.push(['Heat', `${HEAT[b.heat]}${b.heat > b.was ? ', warmer than before the test' : ''}${b.battery ? `, battery ${b.battery.toFixed(0)} °C` : ''}`]); if (G.loaded.ms) l.push(['Loading today', `${(G.loaded.ms / 1000).toFixed(1)} s`]); table($('testL'), l);
    $('testAll').textContent = `Measured: ${b.list.map(o => `${PROFILES[o.q].label}${o.res < 100 ? ` at ${o.res}%` : ''} ${o.fps} FPS`).join(', ')}.${b.fps < 50 ? ' Even the fastest one is not fully smooth here. An even pace or 30 FPS will feel better.' : ''}`; const using = save.q === 'auto' && save.autoQ === b.q && save.gx.res === b.res && !save.gx.none && !Object.keys(save.gx.set).length; $('testUse').textContent = using ? 'In use now' : `Use ${PROFILES[b.q].label}${b.res < 100 ? ` with ${b.res}%` : ''}`; $('testUse').disabled = using;
  }
  async function test() {
    if (testing) return; if (G.playing()) { $('testMsg').textContent = 'Not while friends are connected: the test would stop your game for them.'; return; } testing = true; for (const b of [$('testGo'), $('testUse')]) b.disabled = true; $('testMsg').textContent = 'Starting'; const r = await G.test(m => { $('testMsg').textContent = m; }); testing = false; $('testGo').disabled = false; $('testMsg').textContent = r ? 'Done. These are the measured results.' : 'The test was stopped. Keep the game open while it runs.'; saved(); fill();
  } $('testGo').onclick = test; $('tGo').onclick = () => { open(true); $('testGo').scrollIntoView({ block: 'center' }); test(); };
  function fill() {
    const g = save.gx, level = G.using(), rest = extras.resting(); sure = 0; $('advDef').textContent = 'Reset to default'; for (const [id, v] of [['oNone', g.none], ['oDyn', g.dyn], ['oAdapt', g.adapt]]) $(id).setAttribute('aria-checked', v); for (const b of $('pace').children) { const on = (b.dataset.v === '1') === g.even; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    $('oRes').value = g.res; $('oResN').textContent = g.res + '%'; box.classList.toggle('rest', g.none);
    for (const [k] of OPTIONS) { const v = valueOf(g, level, k), n = NEEDS[k], { b, note } = rows[k]; for (const q of b) { const on = +q.dataset.v === v; q.classList.toggle('on', on); q.setAttribute('aria-pressed', on); } note.textContent = g.none ? '' : rest.includes(NAME[k]) ? 'Reduced right now to keep the game smooth' : v > 0 && n && valueOf(g, level, n[0]) < n[1] ? `Waits for ${NAME[n[0]]}${n[1] > 1 ? ' High' : ''}` : k === 'aa' && !valueOf(g, level, 'post') && v && !G.edges() ? 'Without post processing this starts with the next start of the game' : ''; }
    const n = Object.keys(g.set).length; $('advNow').textContent = g.none ? 'All extras are off. Your single choices are kept and come back when you switch this off, or when you tap one of them.' : `${save.q === 'auto' ? 'Auto, now ' : ''}${PROFILES[level].label}${n ? `, with ${n} ${n > 1 ? 'choices' : 'choice'} of your own. Another profile replaces them` : ''}.`;
    table($('phoneL'), phone()); if (!testing) result();
  }
  return { fill, open };
}
