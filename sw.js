/* Minimal service worker: lets the pages install as an app.
 * Pages: always the newest version from the server; the saved copy opens only when there is no internet.
 * Only ONE saved copy per page is kept (the last one seen), so an old design can never come back.
 * API calls and videos are never cached. */
var CACHE = 'team-app-v3';
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (names) {
    return Promise.all(names.map(function (n) { return n === CACHE ? null : caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});
function save(key, res) {
  if (res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { return c.put(key, copy); }).catch(function () {}); }
  return res;
}
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    var key = url.origin + url.pathname;   // without ?v=… so there is one copy per page
    var get = function () { return fetch(new Request(key + url.search, { cache: 'no-cache', credentials: 'same-origin', redirect: 'manual' })); };
    e.respondWith(
      get().catch(function () {            // phone network often needs a moment after waking up
        return new Promise(function (r) { setTimeout(r, 800); }).then(get);
      }).then(function (res) { return save(key, res); }).catch(function () {
        return caches.open(CACHE).then(function (c) { return c.match(key); }).then(function (r) {
          return r || new Response('<meta name="viewport" content="width=device-width"><h3 style="font-family:sans-serif;text-align:center;margin-top:40vh">Internet nahi hai. Connect karke dobara kholo.</h3>',
            { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
        });
      })
    );
    return;
  }

  e.respondWith(
    fetch(req).then(function (res) { return save(req, res); }).catch(function () {
      return caches.open(CACHE).then(function (c) {
        return c.match(req).then(function (r) { return r || c.match(req, { ignoreSearch: true }); });
      }).then(function (r) { return r || Response.error(); });
    })
  );
});
