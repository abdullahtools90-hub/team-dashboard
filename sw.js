/* Minimal service worker: lets the pages install as an app.
 * Pages: network first, cached copy only when offline. API calls and videos are never cached. */
var CACHE = 'team-app-v2';
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req).then(function (res) {
      if (res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
      return res;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: true }).then(function (r) {
        return r || new Response('<h3 style="font-family:sans-serif;text-align:center;margin-top:40vh">Internet nahi hai. Connect karke dobara kholo.</h3>',
          { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      });
    })
  );
});
