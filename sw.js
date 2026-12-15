/* PRO TECH coverage planner - service worker.
   Bump VERSION on every release so the old cache is thrown away. */
const VERSION = 'v3';
const CACHE = 'protech-planner-' + VERSION;
const SHELL = [
  './planner.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.indexOf('protech-planner-') === 0 && k !== CACHE)
            .map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

function isShell(url) {
  return /\/planner\.html$/.test(url.pathname)
    || /\/manifest\.webmanifest$/.test(url.pathname)
    || /\/icon-(192|512|maskable-512)\.png$/.test(url.pathname);
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !isShell(url)) return;

  if (req.mode === 'navigate') {
    /* network first: a new deploy shows up on the next open */
    e.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put('./planner.html', copy)).catch(() => {});
        return res;
      }).catch(() => caches.match('./planner.html').then((r) => r || caches.match(req)))
    );
    return;
  }

  /* assets: cache first, refreshed in the background */
  e.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
