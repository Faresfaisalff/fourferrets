// Four Ferrets app: lets the site install as an app and open (with the last saved pages) when offline.
// Always tries the network first, so updates show straight away; the saved copy is only used offline.
// The server's data (/api) is never saved here.
const CACHE = 'ff-site-v4'; // v4: the rebuilt staff dashboard at staff/
const SHELL = ['./', 'staff/', 'staff/css/staff.css', 'staff/js/main.js', 'css/tokens.css', 'css/base.css', 'css/components.css', 'css/pages/home.css', 'css/pages/account.css', 'css/pages/flows.css', 'vendor/lenis.css',
  'js/app-config.js', 'js/pre-paint.js', 'js/i18n.js', 'js/main.js', 'js/core/api.js', 'js/core/format.js', 'js/core/html.js',
  'js/core/i18n.js', 'js/core/router.js', 'js/core/session.js', 'js/core/auth.js', 'js/ui/chat.js', 'js/pages/auth.js', 'js/pages/account.js', 'js/pages/book.js', 'js/pages/bookings.js', 'js/pages/hajj.js', 'js/pages/guide.js', 'js/core/lists.js', 'js/ui/papers.js', 'js/ui/app.js', 'js/ui/gallery.js', 'js/ui/ask.js', 'js/ui/icons.js', 'js/ui/shell.js', 'js/ui/tickets.js',
  'js/motion/motion.js', 'js/pages/home.js', 'js/pages/trips.js', 'assets/hero-makkah-720.webp',
  'vendor/gsap.min.js', 'vendor/ScrollTrigger.min.js', 'vendor/lenis.min.js', 'assets/logo.webp', 'assets/icons/icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('ff-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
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
      // offline: the saved copy; a page address falls back to its site's saved page (staff dashboard or the site)
      .catch(() => caches.match(req).then((hit) => hit || (req.mode === 'navigate'
        ? caches.match(url.pathname.startsWith(new URL('staff/', self.registration.scope).pathname) ? 'staff/' : './').then((p) => p || caches.match('./'))
        : undefined)))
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
