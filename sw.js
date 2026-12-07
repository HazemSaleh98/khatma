const CACHE = 'khatma-v12';
const ASSETS = [
  './', 'index.html', 'app.css', 'app.js', 'app-reader.js', 'app-khatma.js',
  'manifest.json', 'data/wird.json', 'data/adhkar.json', 'data/quran.json', 'data/qpc-pages.json', 'fonts/meQuran.ttf', 'fonts/Cairo.ttf',
  'icon-192.png', 'icon-512.png'
];
self.addEventListener('install', e => {
  // add one by one: a single missing file must never stop the app working offline
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.all(ASSETS.map(a => c.add(a).catch(() => null))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k.startsWith('khatma-v')).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// page images are cached on first read, and kept when the offline download fills them all
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  // app shell (html/js/css) is network-first so a code change is never masked by
  // the cache; page images, data and fonts stay cache-first for offline reading
  const shell = /\.(html|js|css)$/.test(url.pathname) || url.pathname.endsWith('/');
  if (shell) {
    e.respondWith(
      fetch(e.request).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => { });
        return res;
      }).catch(() => caches.match(e.request).then(hit => hit || caches.match('index.html')))
    );
    return;
  }
  e.respondWith(
    caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => { });
      return res;
    }).catch(() => caches.match('index.html')))
  );
});
