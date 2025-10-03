// Caché simple para funcionar offline y habilitar instalación PWA
const CACHE = 'nmc-films-v1';
const ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest'
  // El resto lo gestiona el navegador; Vite incluye assets con hash.
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  // Network first, fallback a caché para HTML
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(() => caches.match('/index.html'))
    );
    return;
  }
  // Caché first para estáticos
  event.respondWith(
    caches.match(req).then(res => res || fetch(req))
  );
});