const CACHE_NAME = 'camy-piano-v5';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache
        .addAll([
          './',
          './manifest.webmanifest',
          './scores/catalog.json',
          './worklets/pitch-capture.js',
          './images/camy-piano-hero.jpg',
          './icons/camy-icon.png',
          './icons/icon-192.png',
          './icons/apple-touch-icon.png',
        ])
        .catch(() => {})
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Network-first for navigation and catalog.json (only cache valid 2xx responses)
  if (req.mode === 'navigate' || url.pathname.endsWith('catalog.json')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone));
          }
          return res;
        })
        .catch(() =>
          caches.match(req).then((cached) => {
            if (cached) return cached;
            if (req.mode === 'navigate') return caches.match('./');
            return Response.error();
          })
        )
    );
    return;
  }

  // Stale-while-revalidate for scores, worklets, and manifest so updates arrive without losing offline
  if (
    url.pathname.includes('/scores/') ||
    url.pathname.includes('/worklets/') ||
    url.pathname.endsWith('manifest.webmanifest')
  ) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const net = fetch(req)
          .then((res) => {
            if (res.ok) {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(req, clone));
            }
            return res;
          })
          .catch(() => cached || Response.error());
        return cached || net;
      })
    );
    return;
  }

  // Cache-first for hashed JS/CSS bundles and images
  event.respondWith(
    caches.match(req).then(
      (cached) =>
        cached ||
        fetch(req)
          .then((res) => {
            if (res.ok) {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(req, clone));
            }
            return res;
          })
          .catch(() => Response.error())
    )
  );
});
