// Service worker: network-first so the app always updates when online, with a cache
// fallback so it still opens offline on a counter phone. Kitchen data lives in
// localStorage + IndexedDB, independent of this cache.
const CACHE = 'kitchen-map-v4';
const CORE = [
  './', 'index.html', 'styles.css', 'manifest.webmanifest',
  'js/app.js', 'js/model.js', 'js/geom.js', 'js/search.js', 'js/sitegen.js',
  'js/store.js', 'js/viewer.js', 'js/editor.js', 'js/datamenu.js', 'js/smartsearch.js',
  'js/readahead.js', 'js/speaktext.js', 'js/recents.js', 'js/bulkadd.js',
  'js/templates.js', 'js/printables.js',
  'examples/demo.json', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Network-first: fetch fresh, update the cache, fall back to cache only when offline.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => { try { c.put(req, copy); } catch (err) {} });
        return res;
      })
      .catch(() => caches.match(req))
  );
});
