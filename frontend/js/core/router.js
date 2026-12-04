// Page addresses after "#": #/ home, #/trips, #/account/bookings ... (docs/designs/frontend-rebuild.md 6).
// One static page, so links work in the phone app and need no server rules. Old links (notifications already
// sent, emails, offer buttons) are translated on the first load and on every hash change.

import { STAFF_HOME } from './session.js';

const LEGACY = {
  'my-bookings': '#/account/bookings',
  'my-contract': '#/account/contract',
  'my-trip-now': '#/account/trip-now',
  'my-hajj': '#/account/hajj',
  'my-trips': '#/account',
  chat: '#/account?chat=1'
};
const STAFF_HASHES = ['booking-requests', 'place-requests', 'my-place-requests'];

let routes = [];          // [{ re, load }] in order
let current = null;       // { mod, path, cleanup }
let onScrollTo = null;    // set by main.js: scroll to a home section
let legacyOf = null;      // the staff dashboard's own old links (name → new hash, or null = its start page)
let navId = 0;            // the newest navigation wins (quick clicks)

/** routes: [['/', () => import('../pages/home.js')], ['/account/book/:id', ...]] */
export function defineRoutes(list, { scrollTo, legacy } = {}) {
  routes = list.map(([pattern, load]) => {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/\/:([a-z]+)/gi, (_, k) => { keys.push(k); return '/([^/?]+)'; }) + '/?$');
    return { re, keys, load };
  });
  onScrollTo = scrollTo;
  legacyOf = legacy || null;
}

/** The page address from location.hash, after translating old links. Returns null when it left the page. */
function resolve() {
  const h = location.hash || '';
  if (/^#reset=[a-f0-9]{64}$/.test(h)) { location.replace('#/reset?t=' + h.slice(7)); return null; }
  if (h.length > 1 && !h.startsWith('#/')) {
    const name = h.slice(1);
    if (legacyOf) { location.replace(legacyOf(name) || '#/'); return null; }
    if (STAFF_HASHES.includes(name)) { location.href = STAFF_HOME + h; return null; }   // staff notifications
    if (LEGACY[name]) { location.replace(LEGACY[name]); return null; }
    // any other #id (offer buttons, old bookmarks): the home section with that id
    return { path: '/', query: {}, section: name };
  }
  const [path, qs] = (h.slice(1) || '/').split('?');
  return { path: path || '/', query: Object.fromEntries(new URLSearchParams(qs || '')), section: null };
}

export async function navigate() {
  const id = ++navId;
  const r = resolve();
  if (!r) return;
  let match = null, params = {};
  for (const route of routes) {
    const m = r.path.match(route.re);
    if (m) { match = route; route.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); }); break; }
  }
  if (!match) { location.replace('#/'); return; }
  const mod = await match.load();
  if (id !== navId) return; // a newer click arrived while this page was loading
  const main = document.getElementById('main');
  // the same page module AND the same address: only an update (e.g. a home section link). A module that
  // exports stay = true keeps its page for all its addresses (a window opened over a list: #/contracts/123).
  const same = current && current.mod === mod && (current.path === r.path || mod.stay === true);
  const swap = async () => {
    if (current && !same) { if (current.cleanup) current.cleanup(); current = null; }
    if (!same) {
      const cleanup = await mod.mount(main, { params, query: r.query });
      if (id !== navId) { if (cleanup) cleanup(); return; }
      current = { mod, path: r.path, cleanup };
      window.scrollTo(0, 0);
    } else if (mod.update) mod.update({ params, query: r.query });
    document.dispatchEvent(new CustomEvent('ff:page', { detail: { path: r.path } }));
  };
  // Page change: a short cross-fade with the header kept still (View Transitions), when the browser can.
  if (!same && current && document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    await document.startViewTransition(swap).finished.catch(() => {});
  } else await swap();
  if (r.section && onScrollTo) onScrollTo(r.section);
}

export function startRouter() {
  window.addEventListener('hashchange', navigate);
  return navigate();
}

/** Go to a page: go('/trips'). */
export const go = (path) => { location.hash = '#' + path; };
