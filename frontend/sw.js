// Four Ferrets app: lets the site install as an app and open (with the last saved pages) when offline.
// Always tries the network first, so updates show straight away; the saved copy is only used offline.
// The server's data (/api) is never saved here.
const CACHE = 'ff-app-v2';
const SHELL = ['./', 'css/style.css', 'js/i18n.js', 'js/app.js', 'js/animations.js', 'vendor/lenis.css',
  'vendor/gsap.min.js', 'vendor/ScrollTrigger.min.js', 'vendor/lenis.min.js', 'assets/logo.webp', 'assets/icons/icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.includes('/api/')) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || (req.mode === 'navigate' ? caches.match('./') : undefined)))
  );
});

// Staff notifications (e.g. a client asked for a seat): shown like any app's notification.
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Four Ferrets', {
    body: d.body || '',
    tag: d.tag || undefined,
    icon: 'assets/icons/icon-192.png',
    badge: 'assets/icons/favicon-32.png',
    data: { url: d.url || './' },
    vibrate: [120, 60, 120]
  }));
});

// Tapping it opens the site (or the open window) at the waiting requests.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) {
      if (c.url.startsWith(self.registration.scope) && 'focus' in c) { c.navigate(url).catch(() => {}); return c.focus(); }
    }
    return self.clients.openWindow(url);
  }));
});
