/* bloom — service worker
   Makes the planner open with no internet connection.

   - The page itself: network first, so you always get the newest version when
     online, and the saved copy when offline.
   - Icons, manifest, Google Fonts: served from the cache, refreshed in the background.

   When you change the list of files below, bump CACHE_VERSION. */

const CACHE_VERSION = 'bloom-v8';
// the planner plus the four add-on apps (each lives in its own folder)
const APPS = ['', 'gifts/', 'study/', 'nourish/', 'care/'];
const SHELL = [
  ...APPS.map(a => './' + a),
  './index.html',
  './manifest-gifts.webmanifest', './manifest-study.webmanifest', './manifest-nourish.webmanifest', './manifest-care.webmanifest',
  './icons/gifts-192.png', './icons/study-192.png', './icons/nourish-192.png', './icons/care-192.png',
  './firebase-config.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Tapping a reminder / timer notification opens bloom (or brings it to the front).
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      // reminders come from one of the bloom apps — prefer a window of that app if one is open
      const open = list.find(c => c.url.startsWith(self.registration.scope));
      return open ? open.focus() : self.clients.openWindow(event.notification.data && event.notification.data.app || './');
    })
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // An app page (planner or add-on): try the network, fall back to that app's cached copy offline.
  if (req.mode === 'navigate') {
    const page = new URL('./', url).href;   // the app's folder, e.g. …/Bloom/study/
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res.ok) { const copy = res.clone(); caches.open(CACHE_VERSION).then(c => c.put(page, copy)); }
          return res;
        })
        .catch(() => caches.match(page).then(r => r || caches.match('./index.html')))
    );
    return;
  }

  // The sync config: always try the network first, so a newly pasted config is used straight away.
  if (url.origin === self.location.origin && url.pathname.endsWith('/firebase-config.js')) {
    event.respondWith(
      fetch(req)
        .then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE_VERSION).then(c => c.put(req, copy)); } return res; })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Our own files + Google Fonts: answer from cache, refresh in the background.
  // Only files inside bloom's own folder; anything else on the site is left alone.
  const ownFile = req.url.startsWith(self.registration.scope);
  const isFont = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (!ownFile && !isFont) return;

  event.respondWith(
    caches.open(CACHE_VERSION).then(cache =>
      cache.match(req).then(cached => {
        const network = fetch(req)
          .then(res => {
            if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || network;
      })
    )
  );
});
