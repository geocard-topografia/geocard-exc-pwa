self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => { clients.claim(); });
const CACHE = 'geocard-exc-v1';
const ASSETS = [ '/', '/index.html', '/manifest.webmanifest' ];
self.addEventListener('fetch', (e) => {
  e.respondWith((async () => {
    try { const net = await fetch(e.request); return net; } catch (err) {
      const cache = await caches.open(CACHE);
      const match = await cache.match(e.request, { ignoreSearch: true });
      return match || Response.error();
    }
  })());
});