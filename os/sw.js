/* FCG OS service worker: caches the app shell so it opens fast and offline.
   Data calls (the Apps Script API) always go to the network. Bump VERSION on every release (now 2.16.2). */
var VERSION = 'fcgos-2.16.2';
var SHELL = ['./', 'index.html', 'style.css', 'config.js', 'holidays.js', 'core.js', 'app.js', 'manifest.webmanifest', 'icon.svg', 'fcg-logo.png', 'icon-180.png', 'icon-192.png'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(SHELL); })); self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); })); }));
  self.clients.claim();
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(function (r) {
    var copy = r.clone(); caches.open(VERSION).then(function (c) { c.put(e.request, copy); }); return r;
  }).catch(function () { return caches.match(e.request); }));
});
