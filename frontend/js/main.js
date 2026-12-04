// The new Four Ferrets site: start-up. Language first (no flash), then the frame, motion, pages.
import { setLanguage, savedLanguage } from './core/i18n.js';
import { moveLegacyToken } from './core/api.js';
import { defineRoutes, startRouter } from './core/router.js';
import { initShell } from './ui/shell.js';
import { initAsk } from './ui/ask.js';
import { initChat, openChat } from './ui/chat.js';
import { initMotion, scrollToEl } from './motion/motion.js';
import { initApp } from './ui/app.js';
import { openGallery } from './ui/gallery.js';
import { tripPhotos } from './ui/tickets.js';
import { IS_NATIVE } from './core/session.js';

setLanguage(savedLanguage());
initShell();
initAsk();
initChat();
// a notification link to the chat (#chat → #/account?chat=1) opens it
document.addEventListener('ff:page', () => { if (/[?&]chat=1/.test(location.hash)) openChat(); });
moveLegacyToken();
initApp();
// a departure card's photos open in the gallery
document.addEventListener('click', (e) => { const g = e.target.closest('[data-gallery]'); const t = g && tripPhotos.get(g.dataset.gallery); if (t) openGallery(t.photos, t.title); });

// Wait for the deferred animation libraries (they load before this module runs; this is a safety net).
const libs = () => new Promise((ok) => (window.gsap ? ok() : window.addEventListener('load', ok, { once: true })));
libs().then(() => {
  initMotion();
  defineRoutes([
    ['/', () => import('./pages/home.js')],
    ['/trips', () => import('./pages/trips.js')],
    ['/login', () => import('./pages/auth.js')],
    ['/signup', () => import('./pages/auth.js')],
    ['/forgot', () => import('./pages/auth.js')],
    ['/reset', () => import('./pages/auth.js')],
    ['/first-login', () => import('./pages/auth.js')],
    ['/account', () => import('./pages/account.js')],
    ['/account/bookings', () => import('./pages/bookings.js')],
    ['/account/hajj', () => import('./pages/hajj.js')],
    ['/account/book/:id', () => import('./pages/book.js')],
    ['/account/:sub', () => import('./pages/account.js')],
    ['/hajj', () => import('./pages/hajj.js')],
    ['/hajj/apply', () => import('./pages/hajj.js')],
    ['/guide', () => import('./pages/guide.js')]
  ], { scrollTo: (id) => scrollToEl(document.getElementById(id)) });
  startRouter();
});

// One service worker for the whole site (offline copy + phone notifications). Not inside the phone app:
// the app already has its files, and sw.js isn't packed into it.
if (!IS_NATIVE && 'serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
