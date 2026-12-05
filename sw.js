// Network first, so updates show up straight away; the saved copy is used when offline.
const PREFIX = 'temple-calc-';
const CACHE = PREFIX + 'v1';
const FILES = ['./', 'index.html', 'style.css', 'data.js', 'calc.js', 'app.js', 'install.js',
  'manifest.webmanifest', 'assets/emblem.jpg', 'assets/icon-64.png', 'assets/icon-180.png', 'assets/icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // Only remove this app's old caches; other apps on the same site are left alone.
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
        return res;
      })
      .catch(() => caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })))
  );
});
