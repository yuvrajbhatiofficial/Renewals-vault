// Renewals Vault offline cache. Change VERSION whenever you upload new files, so phones pick them up.
var VERSION = 'renewals-vault-1.0.0-lic1';
var FILES = ['./', 'index.html', 'license.js', 'core.js', 'app.js', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-32.png', 'icons/icon-maskable-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
// Only removes this app's own old caches. Other apps on the same website (for example other GitHub Pages apps) are left alone.
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('renewals-vault-') === 0 && k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
// Network first for the page itself (so updates arrive), cache first for the rest. Falls back to the cache offline.
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  var scope = new URL(self.registration.scope);
  if (url.pathname.indexOf(scope.pathname) !== 0) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(function (r) {
      if (r && r.ok) { var copy = r.clone(); caches.open(VERSION).then(function (c) { c.put('index.html', copy); c.match('app.js').then(function (hit) { if (!hit) c.addAll(FILES).catch(function () { /* next time */ }); }); }); }
      return r;
    }).catch(function () { return caches.open(VERSION).then(function (c) { return c.match('index.html'); }); }));
    return;
  }
  // If another app on the same site cleared this cache, files are saved again as they load.
  e.respondWith(caches.open(VERSION).then(function (c) {
    return c.match(req, { ignoreSearch: true }).then(function (hit) {
      return hit || fetch(req).then(function (r) { if (r && r.ok) c.put(req, r.clone()); return r; });
    });
  }));
});
