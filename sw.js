/* 경기시나위오케스트라 단원 라운지 서비스 워커 — scope: / */
const CACHE_NAME = 'sinawi-member-v1';
const CACHE_PREFIX = 'sinawi-member-';
const SCOPE_ROOT = '/';
const PRECACHE = [
  '/',
  '/manifest.json?v=86',
  '/icons/icon-192.png?v=86',
  '/icons/icon-512.png?v=86',
  '/icons/icon-maskable-192.png?v=86',
  '/icons/icon-maskable-512.png?v=86'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.allSettled(PRECACHE.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/sw.js') return;
  /* 총무(/chongmu/)·명인(/myungin/) 라운지 요청은 가로채지 않고 그대로 통과 */
  if (url.pathname.startsWith('/chongmu/') || url.pathname.startsWith('/myungin/')) return;

  const accept = req.headers.get('accept') || '';
  const isHTML = req.mode === 'navigate' || req.destination === 'document' || accept.includes('text/html');
  const isJSON = url.pathname.endsWith('.json') || accept.includes('application/json');

  if (isHTML || isJSON) {
    /* HTML/JSON: network-first — 온라인이면 항상 최신본, 실패 시에만 캐시 */
    event.respondWith(
      fetch(req).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      }).catch(() => caches.match(req, { ignoreSearch: true }).then((cached) => {
        if (cached) return cached;
        return isHTML ? caches.match(SCOPE_ROOT) : Response.error();
      }))
    );
    return;
  }

  /* 정적 자산: stale-while-revalidate */
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      const network = fetch(req).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      }).catch(() => cached);
      return cached || network;
    })
  );
});
