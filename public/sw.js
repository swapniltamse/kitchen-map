// Service worker: cache the app shell so Kitchen Map opens instantly and works
// offline on a counter phone. Kitchen data lives in localStorage + IndexedDB,
// so once the shell is cached the whole app runs with no network.
const CACHE = 'kitchen-map-v1';
const CORE = [
  './', 'index.html', 'styles.css', 'manifest.webmanifest',
  'js/app.js', 'js/model.js', 'js/geom.js', 'js/search.js', 'js/sitegen.js',
  'js/store.js', 'js/viewer.js', 'js/editor.js', 'js/datamenu.js',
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

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  e.respondWith(
    caches.match(req).then((cached) => cached || fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => { try { c.put(req, copy); } catch (err) {} });
      return res;
    }).catch(() => cached))
  );
});
