/*
  Jesse Brown service worker: makes the shop and the admin installable and quick
  to open, and keeps the last-seen pages usable on a weak connection.

  Never cached (always straight to the network):
    - anything that isn't a GET
    - the API (orders, accounts, admin, payments), on any host
    - Google sign-in and Paystack
  Cached:
    - the app shell (index.html) for offline start
    - hashed build files (/assets/*), cache-first: their names change
      whenever their content does
    - icons, images, fonts and Cloudinary product photos, served from
      cache and refreshed in the background
    - the try-on body-tracking files (large, never change)
*/
// Both filled in at build time by vite.config.js (serviceWorkerPrecache).
const VERSION = 'v1';
const BUILD_ASSETS = [];
const SHELL = `zevon-shell-${VERSION}`;
const STATIC = `zevon-static-${VERSION}`;
const IMAGES = 'zevon-images'; // kept across deploys
const KEEP = [SHELL, STATIC, IMAGES];
const MAX_IMAGES = 150;

const PRECACHE = [
  '/',
  '/manifest.webmanifest',
  '/admin.webmanifest',
  '/icons/jb-192.png',
  '/icons/jb-light-192.png',
  '/manifest-light.webmanifest',
  '/icons/jb-admin-192.png',
  '/hero.jpg',
  '/placeholder-coming-soon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(PRECACHE))
      // every page's code, so any route opens offline; a failure here
      // shouldn't block the worker, the files also cache as they're used
      .then(() => caches.open(STATIC))
      .then((cache) => cache.addAll(BUILD_ASSETS).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const NEVER_CACHE_HOSTS = ['accounts.google.com', 'paystack.co', 'paystack.com', 'onrender.com'];

function isPrivate(url) {
  if (url.pathname.startsWith('/api')) return true;
  return NEVER_CACHE_HOSTS.some((h) => url.hostname === h || url.hostname.endsWith(`.${h}`));
}

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request, { ignoreVary: true });
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok || response.type === 'opaque') {
    const cache = await caches.open(cacheName);
    cache.put(request, response.clone());
  }
  return response;
}

async function staleWhileRevalidate(request, cacheName, max) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request, { ignoreVary: true });
  const network = fetch(request)
    .then((response) => {
      if (response.ok || response.type === 'opaque') {
        cache.put(request, response.clone()).then(() => max && trim(cacheName, max));
      }
      return response;
    })
    .catch(() => cached);
  return cached || network;
}

async function networkFirstPage(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(SHELL);
      cache.put('/', response.clone());
    }
    return response;
  } catch {
    // offline: the single-page app can render any route from the shell
    return (await caches.match('/', { ignoreVary: true })) || Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (isPrivate(url)) return;

  const sameOrigin = url.origin === self.location.origin;

  if (request.mode === 'navigate' && sameOrigin) {
    event.respondWith(networkFirstPage(request));
    return;
  }

  if (sameOrigin && url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request, STATIC));
    return;
  }

  // body-tracking model + wasm for Try it on: big, versioned, never change
  if (
    (url.hostname === 'cdn.jsdelivr.net' && url.pathname.includes('@mediapipe/')) ||
    (url.hostname === 'storage.googleapis.com' && url.pathname.startsWith('/mediapipe-models/'))
  ) {
    event.respondWith(cacheFirst(request, STATIC));
    return;
  }

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(staleWhileRevalidate(request, STATIC));
    return;
  }

  if (url.hostname === 'res.cloudinary.com' || (sameOrigin && /\.(png|jpe?g|webp|avif|svg|ico)$/i.test(url.pathname))) {
    event.respondWith(staleWhileRevalidate(request, IMAGES, MAX_IMAGES));
  }
});

// Tapping an order notification opens the shop on the right page.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const link = event.notification.data?.link || '/account/orders';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      const open = wins.find((w) => new URL(w.url).origin === self.location.origin);
      if (open) {
        open.focus();
        return open.navigate(link);
      }
      return self.clients.openWindow(link);
    })
  );
});
