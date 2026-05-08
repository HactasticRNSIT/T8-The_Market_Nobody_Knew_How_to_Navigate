// service-worker.js

const CACHE_NAME = 'gram-meadows-pwa-v2';
const ASSETS = [
  './',
  './index.html',
  './public/index.html',
  './public/style.css',
  './public/manifest.json',
  './public/meadow-bg.png',
  './src/app.js',
  './src/state.js',
  './src/actions/economy.js',
  './src/actions/playerChoice.js',
  './src/engine/cropEngine.js',
  './src/engine/eventEngine.js',
  './src/engine/marketEngine.js',
  './src/engine/negotiationEngine.js',
  './src/engine/nudgeEngine.js',
  './src/engine/reportEngine.js',
  './src/engine/timeEngine.js',
  './src/utils/storage.js',
  './src/utils/telemetry.js'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then(cached => {
      const networkFetch = fetch(event.request)
        .then(response => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});
