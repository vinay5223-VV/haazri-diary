const cacheName = 'haazri-shell-bilingual-v2';
const shell = [
  '/',
  '/styles.css',
  '/app.js',
  '/accounts.js',
  '/polish.js',
  '/i18n.js',
  '/speech.js',
  '/shared/parser.js',
  '/shared/picture-matcher.js',
  '/manifest.json',
];
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(cacheName)
      .then((c) => c.addAll(shell))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('haazri-shell-') && k !== cacheName)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (
    e.request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    !shell.includes(url.pathname)
  )
    return;
  e.respondWith(fetch(e.request).catch(() => caches.match(url.pathname)));
});
