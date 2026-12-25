const CACHE = 'naechte-v1';
const FILES = ['./', './index.html', './app.js', './nights.js', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];
const urls = new Set(FILES.map(file => new URL(file, self.registration.scope).href));

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(cache => cache.addAll([...urls].map(url => new Request(url, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => /^naechte-v\d+$/.test(key) && key !== CACHE).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

// Netz zuerst, damit neue Aufgaben ankommen; offline aus dem Cache.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (e.request.mode === 'navigate') url.search = '';
  if (urls.has(url.href)) e.respondWith(networkFirst(e.request, url.href));
});

async function networkFirst(request, key) {
  const cache = await caches.open(CACHE).catch(() => null);
  const response = await fetch(request).catch(() => null);
  if (response?.ok) {
    await cache?.put(key, response.clone()).catch(() => {});
    return response;
  }
  return (await cache?.match(key)) || response || Response.error();
}
