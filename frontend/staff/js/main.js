// The new staff dashboard: start-up (docs/designs/staff-rebuild.md). Only staff get in: nobody logged in → the
// site's login; a client → their account; a first login → choose a new password. Then the access, the frame,
// the alerts and the pages. Every page is checked against the access before it opens.
import { setLanguage, savedLanguage, tr } from '../../js/core/i18n.js';
import { getUser } from '../../js/core/session.js';
import { moveLegacyToken } from '../../js/core/api.js';
import { defineRoutes, startRouter } from '../../js/core/router.js';
import { html, render } from '../../js/core/html.js';
import { icon } from '../../js/ui/icons.js';
import { loadPerms, SECTIONS } from './core/perms.js';
import { initShell, setActive } from './ui/shell.js';
import { initBell, startAlerts, stopAlerts } from './ui/bell.js';
import { initNative } from './ui/native.js';
import { loadError } from './ui/feedback.js';
import { enterSection } from './motion/staff-motion.js';

const SITE = '/';
const toSite = (hash) => { location.replace(SITE + hash); };

setLanguage(savedLanguage());
const u = getUser();
if (!u) toSite('#/login');
else if (u.role === 'client') toSite('#/account');
else if (u.mustChangeLogin) toSite('#/first-login');
else start();

// Logged out here or in another tab, or the login ran out: back to the site's login.
window.addEventListener('ff:loggedout', () => { stopAlerts(); toSite('#/login'); });
window.addEventListener('ff:mustChangeLogin', () => toSite('#/first-login'));
window.addEventListener('storage', (e) => { if (e.key === 'ff_user' && !e.newValue) toSite('#/login'); });
// Nothing about clients stays in memory after the session changes: start again (staff-rebuild.md 8.1 item 2).
window.addEventListener('ff:session', () => { const now = getUser(); if (!now || now.username !== u.username || now.role !== u.role) location.reload(); });

async function start() {
  moveLegacyToken();
  const main = document.getElementById('main');
  try { await loadPerms(); }
  catch (err) {
    render(main, html`<div class="sx-page">${loadError(err)}</div>`);
    main.addEventListener('click', (e) => { if (e.target.closest('[data-retry]')) location.reload(); });
    return;
  }
  initShell();
  initNative();
  initBell();
  startAlerts();

  // A page, checked against the access first. The same wrapped module is returned every time, so the
  // router can tell "same page" (a window opened over its list) from "another page".
  const wrapped = new Map();
  const page = (key, load, extra = {}) => async () => {
    const mod = await load();
    const id = key + '|' + (extra.stage || '');
    if (!wrapped.has(id)) {
      const section = SECTIONS.find((s) => s.key === key);
      wrapped.set(id, {
        stay: mod.stay,
        update: mod.update,
        mount(el, ctx) {
          setActive(extra.outsideMenu ? null : section.path);
          if (!section.show()) return noAccess(el);
          return mod.mount(el, { ...ctx, section, ...extra });
        }
      });
    }
    return wrapped.get(id);
  };
  const today = page('today', () => import('./pages/today.js'));

  defineRoutes([
    ['/', today],
    ['/notifications', page('today', () => import('./pages/notifications.js'), { stage: 'n' })],
    ['/settings', page('today', () => import('./pages/settings.js'), { stage: 's', outsideMenu: true })],   // every employee: their own account
    ['/contracts', page('contracts', () => import('./pages/contracts.js'))], ['/contracts/:no', page('contracts', () => import('./pages/contracts.js'))],
    ['/bookings/new', page('bookings', () => import('./pages/booking-new.js'), { stage: 'new' })],
    ['/bookings', page('bookings', () => import('./pages/bookings.js'))], ['/bookings/:sub', page('bookings', () => import('./pages/bookings.js'))],
    ['/trips', page('trips', () => import('./pages/trips.js'))], ['/trips/:sub', page('trips', () => import('./pages/trips.js'))],
    ['/follow-up', page('followup', () => import('./pages/followup.js'))],
    ['/clients', page('clients', () => import('./pages/clients.js'))], ['/clients/:id', page('clients', () => import('./pages/clients.js'))],
    ['/chat', page('chat', () => import('./pages/chat.js'))], ['/chat/:user', page('chat', () => import('./pages/chat.js'))],
    ['/inbox', page('inbox', () => import('./pages/inbox.js'))], ['/inbox/:sub', page('inbox', () => import('./pages/inbox.js'))],
    ['/hajj', page('hajj', () => import('./pages/hajj.js'))], ['/hajj/:sub', page('hajj', () => import('./pages/hajj.js'))],
    ['/reports', page('reports', () => import('./pages/reports.js'))],
    ['/collection', page('collection', () => import('./pages/collection.js'))],
    ['/offers', page('offers', () => import('./pages/offers.js'))],
    ['/staff', page('staff', () => import('./pages/staff.js'))], ['/staff/:sub', page('staff', () => import('./pages/staff.js'))],
    ['/guide', page('guide', () => import('./pages/guide.js'))]
  ], {
    // the first dashboard's links (phone notifications already sent): to the same place here
    legacy: (name) => ({ 'booking-requests': '#/bookings/requests', 'place-requests': '#/trips/place-requests', 'my-place-requests': '#/bookings/place-requests' })[name] || null
  });
  startRouter();
}

/** A section this employee may not open (an old link, a bookmark, access taken away). */
function noAccess(el) {
  const draw = () => {
    render(el, html`<div class="sx-page"><div class="sx-empty sx-noaccess" data-enter>${icon('shield')}<p>${tr('sx.noAccessHere')}</p>
      <a class="btn btn--primary" href="#/">${tr('sx.today')}</a></div></div>`);
    enterSection(el);
  };
  draw();
  window.addEventListener('ff:lang', draw);
  return () => window.removeEventListener('ff:lang', draw);
}

// One service worker for the whole site (offline copy + phone notifications), at the site's root.
// Not inside the phone app: the app has no offline helper (app/build-www.js leaves sw.js out).
if ('serviceWorker' in navigator && location.protocol !== 'file:' && !(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform())) navigator.serviceWorker.register('../sw.js').catch(() => {});
