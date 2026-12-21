const CACHE_PREFIX = 'ostrze-runtime-';
const CACHE_NAME = `${CACHE_PREFIX}__OSTRZE_BUILD_ID__`;

const CACHEABLE_EXT_RE = /\.(?:webp|png|svg|woff2|css|js|ogg|mp3|wav|flac|json|webmanifest)$/i;
const APP_SHELL_URLS = ['./', './index.html', './manifest.webmanifest'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.all(
          APP_SHELL_URLS.map((url) =>
            fetch(url, { cache: 'no-cache' })
              .then((res) => (res.status === 200 && res.type === 'basic' ? cache.put(url, res) : undefined))
              .catch(() => undefined)
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/sw.js')) return;

  // Network-first for HTML navigation so fresh deploys are picked up immediately.
  if (request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html')) {
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((response) => {
          if (response.status === 200 && response.type === 'basic') {
            const clone = response.clone();
            event.waitUntil(
              caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {})
            );
          }
          return response;
        })
        .catch(() =>
          caches
            .match(request, { ignoreSearch: true })
            .then((matched) => matched || caches.match('./index.html'))
            .then((matched) => matched || caches.match('./'))
        )
    );
    return;
  }

  // Cache-first for static game assets, audio, fonts, and hashed JS/CSS chunks.
  if (CACHEABLE_EXT_RE.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.status === 200 && response.type === 'basic') {
            const clone = response.clone();
            event.waitUntil(
              caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {})
            );
          }
          return response;
        });
      })
    );
  }
});
