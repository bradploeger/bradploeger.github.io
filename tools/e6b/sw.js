// E6B service worker: lets the installed app open offline.
// - the app's own files: network first (so updates show up at once), cached copy when offline
// - fonts: cache first (they never change at a given URL)
const VERSION = 'e6b-v1';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'js/app.js', 'js/calc.js', 'js/wind.js', 'js/computer.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', '/assets/favicon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('e6b-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const scope = new URL(self.registration.scope);
const isFont = (u) => u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';
const isOwn = (u) => u.origin === scope.origin && (u.pathname.startsWith(scope.pathname) || u.pathname === '/assets/favicon.svg');

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (isOwn(u)) {
    const key = req.mode === 'navigate' ? './' : req;
    e.respondWith(fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(key, copy)); }
      return res;
    }).catch(() => caches.match(key, { ignoreSearch: true }).then((hit) => hit || caches.match(req, { ignoreSearch: true }))));
    return;
  }
  if (isFont(u)) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    })));
  }
});
