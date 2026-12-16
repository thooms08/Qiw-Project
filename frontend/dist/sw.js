/* Service worker QIW.
 *
 * Strategi:
 * - Aset berhash di /assets/ : cache-first (nama file berubah tiap build).
 * - Navigasi HTML            : network-first, jatuh ke cache lalu halaman offline.
 * - Tidak pernah di-cache    : /api, /storage, /broadcasting, dan semua request non-GET
 *                              (data akun, pembayaran, dan berkas privat tidak disimpan).
 *
 * Naikkan CACHE_VERSION bila isi file ini atau daftar PRECACHE berubah.
 */
const CACHE_VERSION = 'v1';
const STATIC_CACHE = `qiw-static-${CACHE_VERSION}`;
const PAGES_CACHE = `qiw-pages-${CACHE_VERSION}`;

const PRECACHE = ['/offline.html', '/icons/icon-192.png', '/icons/icon-512.png', '/favicon.svg', '/logo.svg'];

const NEVER_CACHE_PREFIXES = ['/api', '/storage', '/broadcasting', '/sanctum'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      // Tidak langsung mengambil alih: tunggu persetujuan pengguna lewat pesan SKIP_WAITING.
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('qiw-') && key !== STATIC_CACHE && key !== PAGES_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

function isNeverCached(url) {
  return NEVER_CACHE_PREFIXES.some((prefix) => url.pathname === prefix || url.pathname.startsWith(`${prefix}/`));
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (isNeverCached(url)) return;

  // Navigasi halaman: network-first
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(PAGES_CACHE).then((cache) => cache.put('/', copy));
          return response;
        })
        .catch(async () => {
          const cached = await caches.match('/', { cacheName: PAGES_CACHE });
          return cached || caches.match('/offline.html');
        })
    );
    return;
  }

  // Aset berhash: cache-first
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          })
      )
    );
    return;
  }

  // Ikon dan berkas statis kecil dari precache
  if (PRECACHE.includes(url.pathname)) {
    event.respondWith(caches.match(request).then((cached) => cached || fetch(request)));
  }
});
