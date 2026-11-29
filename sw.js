/* Service worker: guarda os arquivos do jogo para abrir sem internet. */
var CACHE = 'galpao-v6';
var FILES = [
  './', './index.html', './css/app.css', './manifest.webmanifest',
  './js/shared/deck.js', './js/shared/truco.js', './js/shared/fodinha.js', './js/shared/bots.js', './js/shared/table.js',
  './js/client/cards.js', './js/client/net.js', './js/client/rules.js', './js/client/app.js',
  './assets/logo.svg', './assets/icon.svg', './assets/icon-192.png', './assets/icon-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

// rede primeiro (para pegar atualizações), cache se estiver offline
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || req.url.indexOf('/api/') >= 0) return;
  e.respondWith(fetch(req, { cache: 'no-cache' }).then(function (res) {
    if (res && res.ok && res.type === 'basic') {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(req, copy); });
    }
    return res;
  }).catch(function () {
    return caches.match(req, { ignoreSearch: true }).then(function (r) { return r || caches.match('./index.html'); });
  }));
});
