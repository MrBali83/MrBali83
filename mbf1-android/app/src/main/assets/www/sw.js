// v44.9 (same offline and way-back design as v24.1): offline-safe app shell, with a way back from a bad update. Completely free edition (v44.9 to v49.9): this first line is the only change in this file, it makes the browser pick up the new build. Build 3 (2026-12-03): Brent and WTI price fix.
//  - Only same-origin GET requests are handled. API/function calls (/.netlify/...) and every non-GET request (for example
//    the price POST) bypass this worker, so keys and answers never touch a cache.
//  - Cache-first from this app's own versioned cache. A navigation (including "/?x=1" style URLs) falls back
//    to the cached index.html when the network is down, so the installed app always starts offline.
//  - Install is all-or-nothing (cache.addAll): if the new version cannot be downloaded completely, the old
//    worker and its cache stay in charge.
//  - A way back (new in v24.1). When a new version takes over, this app's PREVIOUS version stays in its own cache: one
//    generation, everything older is deleted. "Go back" (Update app sheet, or /rollback.html) pins this worker to that
//    cache, so the old files are served again, offline included. The pin lives inside this worker's own cache, so it ends
//    by itself when a newer release replaces this worker (that release has its own cache), or when the person switches
//    forward again. Accounts and transactions live in the page's localStorage, never in a cache, so going back or
//    forward never touches them.
//  - Only this app's own caches (prefix below) are ever read, kept or deleted.
const CACHE_PREFIX = 'mrbali83-finance-';
const VERSION = 'v44.9';
const CACHE_NAME = CACHE_PREFIX + VERSION;
const urlsToCache = ['./', './index.html', './rollback.html', './manifest.json', './icon-192.png', './icon-512.png', './assets/logo-mrbali83.webp', './assets/seal-mrbali83.webp'];
// the pin is one small entry inside this worker's own cache: a newer worker has a different cache, so it never sees it
const PIN_URL = new URL('./__mbf-pin', self.registration.scope).href;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const existedBefore = await caches.has(CACHE_NAME);
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.addAll(urlsToCache);
    } catch (err) {
      // a failed install leaves nothing behind (but never deletes a cache of the same name that was already in use)
      if (!existedBefore) await caches.delete(CACHE_NAME);
      throw err;
    }
  })());
  self.skipWaiting();
});

/* ---------- versions, the previous copy and the pin ---------- */
function versionOf(name) {
  const m = /^mrbali83-finance-v(\d+)\.(\d+)$/.exec(name);
  return m ? [Number(m[1]), Number(m[2])] : null;
}
function isOlder(a, b) { return a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]); }
function newestFirst(names) { return names.slice().sort((a, b) => (isOlder(versionOf(a), versionOf(b)) ? 1 : -1)); }
function short(name) { return name.slice(CACHE_PREFIX.length); }

// a copy is usable only if it exists and holds a start page
async function isUsable(name) {
  try {
    if (!(await caches.has(name))) return false;
    const cache = await caches.open(name);
    return !!(await cache.match('./index.html'));
  } catch (e) { return false; }
}
async function readPin(cacheName) {
  try {
    if (!(await caches.has(cacheName))) return null;
    const hit = await (await caches.open(cacheName)).match(PIN_URL);
    const pin = hit && await hit.json();
    return pin && typeof pin.to === 'string' && versionOf(pin.to) ? pin.to : null;
  } catch (e) { return null; }
}
// the older copy this worker would go back to. If the newest older copy was itself rolled back from, the copy the person
// went back to is the one they trusted, so that one is kept instead.
async function choosePrevious(olderNames) {
  for (const name of newestFirst(olderNames)) {
    if (!(await isUsable(name))) continue;
    const trusted = await readPin(name);
    if (trusted && olderNames.includes(trusted) && await isUsable(trusted)) return trusted;
    return name;
  }
  return null;
}
async function olderCopies() {
  const own = versionOf(CACHE_NAME);
  return (await caches.keys()).filter((n) => n !== CACHE_NAME && versionOf(n) && isOlder(versionOf(n), own));
}
async function pinnedTarget() {
  const to = await readPin(CACHE_NAME);
  return to && await isUsable(to) ? to : null;
}

/* ---------- serving ---------- */
function isShellPath(pathname) {
  return pathname === '/' || pathname.endsWith('/index.html');
}
function isRecoveryPath(pathname) {
  return pathname.endsWith('/rollback.html');
}
function isCacheable(pathname) {
  return isShellPath(pathname) || isRecoveryPath(pathname) || pathname.endsWith('/manifest.json') || pathname.endsWith('.png') || pathname.endsWith('.webp');
}

async function respond(request, url) {
  if (url.pathname.endsWith('/__mbf-pin')) return new Response('', { status: 404 });
  const recovery = isRecoveryPath(url.pathname);
  // pinned: serve the older copy. The recovery page always comes from this worker's own version, so it is always the newest.
  const pinnedTo = recovery ? null : await pinnedTarget();
  const cache = await caches.open(pinnedTo || CACHE_NAME);
  const shellNav = request.mode === 'navigate' && (isShellPath(url.pathname) || recovery);
  const hit = await cache.match(request, { ignoreSearch: shellNav });
  if (hit) return hit;
  try {
    const fresh = await fetch(request);
    // the older copy is a snapshot: nothing is ever written into it
    if (!pinnedTo && fresh && fresh.ok && isCacheable(url.pathname) && !url.search) {
      cache.put(request, fresh.clone()).catch(() => {});
    }
    return fresh;
  } catch (err) {
    if (shellNav) {
      const shell = await cache.match(recovery ? './rollback.html' : './index.html');
      if (shell) return shell;
    }
    throw err;
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/.netlify/') === 0) return;
  event.respondWith(respond(request, url));
});

/* ---------- messages from the app and from /rollback.html ---------- */
async function stateNow() {
  const to = await pinnedTarget();
  const previous = to ? null : await choosePrevious(await olderCopies());
  return { ok: true, version: VERSION, running: to ? short(to) : VERSION, pinned: !!to, previous: previous ? short(previous) : null };
}
async function command(type) {
  if (type === 'mbf-state') return stateNow();
  if (type === 'mbf-rollback') {
    if (await pinnedTarget()) return stateNow();              // already back on the older copy
    const target = await choosePrevious(await olderCopies());
    if (!target) return { ok: false, error: 'none' };
    const cache = await caches.open(CACHE_NAME);
    await cache.put(PIN_URL, new Response(JSON.stringify({ to: target, at: Date.now() }), { headers: { 'Content-Type': 'application/json' } }));
    return (await pinnedTarget()) ? stateNow() : { ok: false, error: 'failed' };
  }
  if (type === 'mbf-forward') {
    await (await caches.open(CACHE_NAME)).delete(PIN_URL);
    return stateNow();
  }
  return { ok: false, error: 'unknown' };
}
self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data.type !== 'string' || data.type.indexOf('mbf-') !== 0) return;
  const port = event.ports && event.ports[0];
  const reply = (msg) => { try { (port || event.source).postMessage(msg); } catch (e) { /* the page went away */ } };
  event.waitUntil(command(data.type).then(reply, () => reply({ ok: false, error: 'failed' })));
});

/* ---------- activation ---------- */
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      const others = (await caches.keys()).filter((n) => n.startsWith(CACHE_PREFIX) && n !== CACHE_NAME);
      const older = others.filter((n) => versionOf(n) && isOlder(versionOf(n), versionOf(CACHE_NAME)));
      const keep = await choosePrevious(older);                // read first: the pins live in the copies about to be deleted
      await Promise.all(others.filter((n) => n !== keep).map((n) => caches.delete(n)));
    } catch (e) { /* stale copies may stay; they are only cleaned up next time */ }
  })());
  self.clients.claim();
});
