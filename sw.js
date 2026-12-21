const CACHE_NAME = 'pennyfolio-offline-v5';
const CORE_ASSETS = [
  './',
  './index.html',
  './budget_planner.html',
  'https://cdn.tailwindcss.com',
  'https://unpkg.com/lucide@latest',
  'https://cdn.jsdelivr.net/npm/chart.js',
  'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap'
];

// Cache all core app shell & CDN dependencies on install
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        CORE_ASSETS.map((url) =>
          fetch(url, { mode: url.startsWith(self.location.origin) ? 'same-origin' : 'no-cors' })
            .then((res) => cache.put(url, res))
            .catch(() => null)
        )
      );
    }).then(() => self.skipWaiting())
  );
});

// Clean up outdated caches on activate
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Serve cached app instantly when offline, and keep cache fresh when online
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (event.request.url.includes('formsubmit.co')) return;

  // Navigation requests (opening the installed Home Screen app offline)
  // Each page is cached under its own address, so the app page and the landing page never overwrite each other.
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((networkRes) => {
          if (networkRes && networkRes.ok) {
            const clone = networkRes.clone();
            const pageKey = new URL(event.request.url);
            pageKey.search = '';
            pageKey.hash = '';
            caches.open(CACHE_NAME).then((cache) => cache.put(pageKey.href, clone));
          }
          return networkRes;
        })
        .catch(async () => {
          const exact = await caches.match(event.request, { ignoreSearch: true });
          if (exact) return exact;
          const isApp = /budget_planner/i.test(event.request.url);
          return (await caches.match(isApp ? './budget_planner.html' : './index.html'))
            || (await caches.match('./budget_planner.html'))
            || caches.match('./');
        })
    );
    return;
  }

  // Sub-resources (Tailwind, Lucide Icons, Chart.js, Tesseract OCR, Google Fonts)
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      const networkFetch = fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && (networkResponse.status === 200 || networkResponse.type === 'opaque')) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return networkResponse;
        })
        .catch(() => cachedResponse);

      return cachedResponse || networkFetch;
    })
  );
});