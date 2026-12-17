/* Digital Envelope service worker.
 *
 * Goal: make the app installable and let the app shell open offline, without
 * ever caching private or temporary content.
 *
 * Strategy:
 *   - Precached shell: app document, manifest, favicon and icons.
 *   - Navigations: network-first, falling back to the cached shell offline.
 *   - Hashed /assets/* (JS, CSS, fonts): cache-first (immutable files).
 *   - Public icons/favicon/manifest: cache-first with network fallback.
 *   - Never cached: /api/*, /uploads/*, /audio/*, /sw.js, non-GET requests,
 *     cross-origin requests and range requests.
 *
 * Bump CACHE_VERSION whenever the shell or precache list changes.
 */
const CACHE_VERSION = 'de-shell-v1';
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const ASSET_CACHE = `${CACHE_VERSION}-assets`;

const SHELL_FILES = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      // Add one by one so a single missing optional file cannot block install.
      await Promise.all(
        SHELL_FILES.map(async (url) => {
          try {
            const response = await fetch(new Request(url, { cache: 'reload' }));
            if (response.ok) await cache.put(url, response);
          } catch {
            // Offline install (rare): keep whatever the browser can provide.
          }
        }),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith('de-') && key !== SHELL_CACHE && key !== ASSET_CACHE)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  if (request.headers.has('range')) return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const path = url.pathname;
  if (
    path.startsWith('/api/') ||
    path === '/api' ||
    path.startsWith('/uploads/') ||
    path.startsWith('/audio/') ||
    path === '/sw.js'
  ) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstShell(request));
    return;
  }

  if (path.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request, ASSET_CACHE));
    return;
  }

  if (
    path.startsWith('/icons/') ||
    path === '/favicon.svg' ||
    path === '/manifest.webmanifest'
  ) {
    event.respondWith(cacheFirst(request, SHELL_CACHE));
  }
});

async function networkFirstShell(request) {
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      const cache = await caches.open(SHELL_CACHE);
      // Only keep one shell document; navigations are all served by index.html.
      await cache.put('/index.html', response.clone());
    }
    return response;
  } catch {
    const cache = await caches.open(SHELL_CACHE);
    const cached =
      (await cache.match('/index.html')) ||
      (await cache.match('/')) ||
      (await caches.match('/index.html')) ||
      (await caches.match('/'));
    if (cached) return cached;
    return new Response('Offline', {
      status: 503,
      statusText: 'Offline',
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response && response.ok) await cache.put(request, response.clone());
    return response;
  } catch {
    return new Response('Offline', {
      status: 503,
      statusText: 'Offline',
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}
