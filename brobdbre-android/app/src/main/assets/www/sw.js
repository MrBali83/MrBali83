const C = 'brobdbre';
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(C).then(c => c.addAll(['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'])).catch(() => {}));
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.searchParams.has('u')) return;
  u.search = '';
  e.respondWith(
    fetch(r).then(res => {
      if (res.status === 200) { const k = res.clone(); caches.open(C).then(c => c.put(u.href, k)); }
      return res;
    }).catch(() => caches.match(u.href).then(m => m || caches.match('./')))
  );
});
