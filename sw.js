// Network first; without a connection, the last saved copy.
const CACHE = 'nearly-v2';
const FILES = [
  './',
  'index.html',
  'guia.html',
  'guide.html',
  'privacidad.html',
  'privacy.html',
  'css/styles.css',
  'css/pages.css',
  'js/core.js',
  'js/translations.js',
  'js/i18n.js',
  'js/calendar.js',
  'js/storage.js',
  'js/model.js',
  'js/scenes.js',
  'js/year-view.js',
  'js/plan-dialog.js',
  'js/month-view.js',
  'js/goal-view.js',
  'js/habits-view.js',
  'js/habit-links.js',
  'js/board-view.js',
  'js/settings.js',
  'js/questions.js',
  'js/config.js',
  'js/api.js',
  'js/demo-api.js',
  'js/friends-view.js',
  'js/sync.js',
  'js/widget.js',
  'js/install.js',
  'js/main.js',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(FILES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith('nearly-') && k !== CACHE).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy)));
        }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true })),
  );
});
