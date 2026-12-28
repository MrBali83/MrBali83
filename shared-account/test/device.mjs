// A pretend phone for the real games: each has its own save.json files, and the games on it can read each other's, as in the Android app. The account server's address leads to the test server, everything else of the internet is closed.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), HOME = 'https://cncvzoekquuegkclkbtg.supabase.co/functions/v1/games/v1';
const GAMES = { driverland: { key: 'driverbro1', up: 'window.DB', reads: 'zombieSave' }, zombieland: { key: 'zombie-survival', up: 'window.GAME', reads: 'garage' } };
export const launch = () => chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--proxy-server=http://127.0.0.1:9'] }); // that proxy does not exist: what a game sends in the moment it is closed must not get out to the real server
const pass = async (q, url) => { const a = await fetch(url, { method: q.method(), headers: Object.fromEntries(Object.entries(await q.allHeaders()).filter(([k]) => /^(authorization|content-type|accept|user-agent|x-)/.test(k))), body: q.postDataBuffer() || undefined }), h = Object.fromEntries(a.headers); delete h['content-encoding']; delete h['content-length']; delete h['transfer-encoding']; return { status: a.status, headers: h, body: Buffer.from(await a.arrayBuffer()) }; };
export async function drag(p, from, to, { ms = 300, steps = 12, hold = 0 } = {}) { // a real finger, so that the browser decides itself what scrolls
  const c = await p.context().newCDPSession(p), send = (type, l) => c.send('Input.dispatchTouchEvent', { type, touchPoints: l.map(([x, y]) => ({ x, y })) }); await send('touchStart', [from]);
  for (let i = 1; i <= steps; i++) { await new Promise(r => setTimeout(r, ms / steps)); await send('touchMove', [[from[0] + (to[0] - from[0]) * i / steps, from[1] + (to[1] - from[1]) * i / steps]]); } if (hold) await new Promise(r => setTimeout(r, hold)); await send('touchEnd', []); await c.detach(); await p.waitForTimeout(260);
}
export function phone(B, api, { name = 'SM-S926B', files = {}, w = 412, h = 892, scale = 1 } = {}) {
  const P = { files, online: true, errors: [], calls: 0, log: [], open: {}, app: {} }; // app: each game's own browser storage, which stays when the game is closed
  P.start = async (game, dist) => { // opens the game, as a tap on its picture would
    const g = GAMES[game], old = P.app[game], c = P.app[game] = old || await B.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale, hasTouch: true, userAgent: `Mozilla/5.0 (Linux; Android 14; ${name} Build/UP1A; wv) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36` }), p = await c.newPage(); P.open[game] = p; p.setDefaultTimeout(8000);
    p.on('pageerror', e => P.errors.push(`${game}: ${e.stack.slice(0, 500)}`)); p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|ERR_INTERNET|status of/.test(m.text())) P.errors.push(`${game}: ${m.text().slice(0, 400)}`); });
    if (!old) await c.route(u => /^https?:/.test(u.href), async r => { const u = r.request().url(); if (!u.startsWith(HOME) || !P.online) return r.abort('internetdisconnected'); P.calls++; P.log.push(r.request().method() + ' ' + new URL(u).pathname.split('/').pop()); try { await r.fulfill(await pass(r.request(), api + u.slice(HOME.length))); } catch (e) { await r.abort('failed').catch(() => {}); } });
    if (!old) await c.exposeFunction('__write', (k, t) => { P.files[k] = t; }); const other = game === 'driverland' ? 'zombieland' : 'driverland';
    await p.addInitScript(([game, reads, mine, others, other]) => { let text = mine || ''; const fresh = { [other]: others }; window.__others = t => { fresh[other] = t; }; window.DB_MANUAL = window.MANUAL = 1; window.PhoneStore = { load: () => text, save: t => { text = t; window.__write(game, t); return true; }, oldRecords: () => '[]' }; window.PhoneApp = { [reads]: () => fresh[other] || '', update() {}, restart() {}, saveBackup: (n, t) => { window.__backup = t; }, openBackup() {}, locate() {}, maxHz: () => 60, refresh() {}, started() {} }; }, [game, g.reads, P.files[game] || null, P.files[other] || null, other]);
    await p.goto('file://' + dist, { timeout: 60000 }); await p.waitForFunction(g.up, null, { timeout: 60000 }); return p;
  };
  P.look = async () => { for (const [game, p] of Object.entries(P.open)) await p.evaluate(t => window.__others(t), P.files[game === 'driverland' ? 'zombieland' : 'driverland'] || null); }; // what the other game wrote since
  P.stop = async game => { await P.open[game].close(); delete P.open[game]; };
  return P;
}
