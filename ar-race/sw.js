// Newest files when online, the last saved copy when offline.
const CACHE = 'floor-rally', FILES = ['./', 'main.js', 'scan.js', 'world.js', 'truck.js', 'fx.js', 'version.js', 'vendor/three.min.js', 'vendor/anton.woff2', 'manifest.webmanifest', 'icon-192.png', 'icon-180.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // version.js is the online check, so a no-store request must fail when offline rather than answer from the cache.
  if (e.request.cache === 'no-store') return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(u.origin + u.pathname, copy))); }
    return r;
  }).catch(async () => (await caches.match(u.origin + u.pathname)) || Response.error()));
});
