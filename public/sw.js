// PharmHub service worker: keeps cards usable offline and shows reminders.
const CACHE = 'pharmhub-v13';
const SHELL = [
  '/', '/p', '/pharmacist', '/studio',
  '/css/app.css',
  '/js/card.js', '/js/landing.js', '/js/pharmacist.js', '/js/studio.js',
  '/js/phrases.js', '/js/rx.js', '/js/script.js', '/js/voice.js', '/js/idb.js', '/js/icons.js', '/js/render.js', '/js/clouds.js',
  '/js/ui.js', '/js/rxform.js', '/js/formulary.js', '/vendor/qrcode-generator-1.4.4.js', '/vendor/jszip-3.10.1.min.js', '/js/cardsig.js', '/js/pilot.js', '/js/cardstate.js',
  '/audio/en/manifest.json', '/audio/pcm/manifest.json', '/audio/ig/manifest.json', '/audio/yo/manifest.json', '/audio/ha/manifest.json',
  '/icons/favicon.svg', '/icons/icon-192.png', '/icons/badge-96.png', '/manifest.webmanifest',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Network first so updates arrive quickly; fall back to the cache when offline.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match(url.pathname === '/' ? '/' : '/p'))),
  );
});

self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data && event.data.text() }; }
  const title = data.title || 'PharmHub';
  // Tell open pages the reminder was shown, so the card can say it arrived.
  const tellPages = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    .then((wins) => wins.forEach((w) => w.postMessage({ type: 'push-shown', tag: data.tag || 'pharmhub', at: Date.now() })));
  event.waitUntil(self.registration.showNotification(title, {
    body: data.body || 'Time for your medicine.',
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-96.png',
    tag: data.tag || 'pharmhub',
    renotify: true,
    vibrate: [180, 80, 180],
    data: { url: data.url || '/p' },
  }).then(tellPages));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/p', self.location.origin).href;
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) {
      if (new URL(w.url).pathname === new URL(target).pathname) {
        await w.focus();
        if ('navigate' in w) return w.navigate(target);
        return undefined;
      }
    }
    return self.clients.openWindow(target);
  })());
});
