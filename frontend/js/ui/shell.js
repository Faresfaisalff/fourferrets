// The frame around every page: header (language, account buttons), side menu, footer, WhatsApp button,
// privacy window, cookie notice.
import { html, render, $, $$ } from '../core/html.js';
import { tr, setLanguage, lang } from '../core/i18n.js';
import { getUser, getToken, isStaff, IS_NATIVE, STAFF_HOME } from '../core/session.js';
import { FILES_BASE } from '../core/api.js';
import { icon } from './icons.js';
import { lockScroll, openPanel } from '../motion/motion.js';
import { logout } from '../core/auth.js';

// Where the account pages are (staff work in the staff portal at /staff/).
export const LINKS = { login: '#/login', signup: '#/signup', account: '#/account', staff: STAFF_HOME };

function authButtons(where) {
  const u = getUser();
  if (!u) {
    return html`<a class="btn btn--quiet" href="${LINKS.login}" data-i18n="nav.login">${tr('nav.login')}</a>
      <a class="btn btn--primary" href="${LINKS.signup}" data-i18n="nav.signup">${tr('nav.signup')}</a>`;
  }
  if (where === 'header') {
    // the account button: the person's photo (or initials); it opens the account panel
    return html`<button type="button" class="acc-btn" data-acc-open aria-controls="accDrawer" aria-expanded="false" aria-haspopup="dialog" aria-label="${tr('nx.accountMenu')}">${face(u)}</button>`;
  }
  const href = isStaff(u) ? LINKS.staff : LINKS.account;
  const label = isStaff(u) ? tr('nav.dashboard') : tr('nav.myAccount');
  return html`<a class="btn btn--primary btn--block" href="${href}">${icon('user')} ${label}</a>
    <button type="button" class="btn btn--line btn--block" data-logout>${tr('nx.acc.logout')}</button>`;
}

/* ---------- the person's photo: private, fetched with the login, kept in memory only ---------- */
let photo = { user: '', url: '' };
const initials = (u) => String(u.name || u.username || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
const face = (u) => html`<span class="acc-face" data-face aria-hidden="true">${photo.user === u.username && photo.url ? html`<img src="${photo.url}" alt="">` : initials(u)}</span>`;
async function loadMyPhoto(u) {
  if (photo.user === u.username) return;
  if (photo.url) URL.revokeObjectURL(photo.url);
  photo = { user: u.username, url: '' };
  const tk = getToken();
  const r = await fetch(FILES_BASE + '/api/photos/' + encodeURIComponent(u.username), { credentials: 'include', headers: tk ? { Authorization: 'Bearer ' + tk } : {} }).catch(() => null);
  if (!r) { if (photo.user === u.username) photo.user = ''; return; }   // a network blip: try again on the next redraw
  if (r.status !== 200 || photo.user !== u.username) return;          // no photo: the initials stay
  const b = await r.blob().catch(() => null);
  if (!b || photo.user !== u.username) return;
  photo.url = URL.createObjectURL(b);
  $$('[data-face]').forEach((el) => render(el, html`<img src="${photo.url}" alt="">`));
}

/* ---------- the account panel: who is logged in (photo, name, log out), their dashboard and settings ---------- */
function drawAccount() {
  const box = $('#accDrawer .drawer-panel');
  const u = getUser();
  if (!box || !u) return;
  const staff = isStaff(u), S = LINKS.staff;
  const groups = staff
    ? [[[S, 'home', 'nav.dashboard'], [S + '#/notifications', 'bell', 'sn.notifications'], [S + '#/settings', 'user', 'nx.acc.settings']],
      [['#/guide', 'map', 'nx.acc.guide'], ['#contact', 'phone', 'nav.contact']]]
    : [[['#/account', 'home', 'nav.myAccount'], ['#/account/contract', 'note', 'nx.acc.contract'], ['#/account/bookings', 'ticket', 'nx.acc.bookings'],
        ['#/account/hajj', 'landmark', 'nx.acc.hajj'], ['#/account/trip-now', 'plane', 'nx.acc.tripNow'], ['#/account/alerts', 'bell', 'nx.acc.alerts']],
      [['#/account/request', 'note', 'cr.title'], ['#/account/settings', 'user', 'nx.acc.settings']],
      [['#/guide', 'map', 'nx.acc.guide'], ['#contact', 'phone', 'nav.contact']]];
  render(box, html`<div class="drawer-top">
      <span class="brand-name">Four <b>Ferrets</b></span>
      <button type="button" class="icon-btn" data-menu-close aria-label="${tr('nx.close')}">${icon('close')}</button>
    </div>
    ${groups.map((g) => html`<nav class="acc-group">${g.map(([href, ic, key]) => html`<a class="drawer-link" href="${href}">${icon(ic)}<span>${tr(key)}</span></a>`)}</nav>`)}
    <div class="acc-who">
      ${face(u)}
      <div class="acc-who-text"><b dir="auto">${u.name || u.username}</b><small dir="ltr">@${u.username}</small></div>
      <button type="button" class="btn btn--line acc-logout" data-logout>${icon('logout')}<span>${tr('nx.acc.logout')}</span></button>
    </div>`);
}

export function drawAuth() {
  const u = getUser();
  if (!u && $('#accDrawer.is-open')) setMenu(false);
  if (u) loadMyPhoto(u);
  drawAccount();
  $$('[data-auth-slot]').forEach((el) => render(el, authButtons('header')));
  $$('[data-auth-slot-drawer]').forEach((el) => render(el, authButtons('drawer')));
  // WhatsApp is for visitors and clients, not staff
  const wa = $('[data-wa]');
  if (wa) wa.classList.toggle('hidden', isStaff());
}

/* ---------- side menu: focus kept inside while open, Esc or the scrim closes it ---------- */
let lastFocus = null;
/** Open a side panel by id (#drawer = the menu, #accDrawer = the account), or close the one that is open. */
function setMenu(open, id) {
  const d = id ? $('#' + id) : $('.drawer.is-open');
  if (!d) return;
  d.classList.toggle('is-open', open);
  d.setAttribute('aria-hidden', String(!open));
  $$(`[aria-controls="${d.id}"]`).forEach((b) => b.setAttribute('aria-expanded', String(open)));
  lockScroll(open);
  document.body.style.overflow = open ? 'hidden' : '';
  if (open) { lastFocus = document.activeElement; setTimeout(() => $('.drawer-panel [data-menu-close]', d)?.focus(), 50); }
  else if (lastFocus) lastFocus.focus();
}
export const closeMenu = () => setMenu(false);

function trapFocus(e) {
  const d = $('.drawer.is-open');
  if (!d || e.key !== 'Tab') return;
  const f = $$('a[href], button:not([disabled])', d).filter((x) => x.offsetParent !== null);
  if (!f.length) return;
  if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
  else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
}

/* ---------- cookie notice (website only; the app uses no cookies) ---------- */
function cookieNotice() {
  if (IS_NATIVE) return;
  let seen = false;
  try { seen = !!localStorage.getItem('ff_cookie_ok'); } catch (e) { /* ignore */ }
  if (seen || $('.cookie')) return;
  const box = document.createElement('div');
  box.className = 'cookie';
  box.setAttribute('role', 'region');
  box.setAttribute('aria-label', tr('privacy.title'));
  render(box, html`<p><span data-i18n="ck.text">${tr('ck.text')}</span>
      <button type="button" class="link" data-privacy data-i18n="ck.more">${tr('ck.more')}</button></p>
    <button type="button" class="btn btn--primary" data-cookie-ok data-i18n="ck.ok">${tr('ck.ok')}</button>`);
  document.body.appendChild(box);
}

export function initShell() {
  // icons in the static frame
  render($('[data-menu-open]'), icon('menu'));
  const acc = document.createElement('div');
  acc.className = 'drawer drawer--acc'; acc.id = 'accDrawer'; acc.setAttribute('aria-hidden', 'true');
  render(acc, html`<div class="drawer-scrim" data-menu-close></div><div class="drawer-panel" role="dialog" aria-modal="true" aria-label="${tr('nx.accountMenu')}"></div>`);
  document.body.appendChild(acc);
  $$('[data-menu-close].icon-btn, [data-dialog-close]').forEach((b) => render(b, icon('close')));
  render($('[data-wa]'), icon('whatsapp'));
  $$('[data-year]').forEach((el) => { el.textContent = tr('nx.rights').replace('{y}', new Date().getFullYear()); });

  document.addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('[data-menu-open]')) setMenu(true, 'drawer');
    else if (t.closest('[data-acc-open]')) setMenu(true, 'accDrawer');
    else if (t.closest('[data-menu-close]')) setMenu(false);
    else if (t.closest('.drawer a')) setMenu(false);
    const lb = t.closest('[data-lang-btn]');
    if (lb && lb.dataset.langBtn !== lang()) setLanguage(lb.dataset.langBtn);
    if (t.closest('[data-privacy]')) {
      e.preventDefault();
      const d = $('#privacyDialog');
      d.showModal(); openPanel($('.sheet-box', d), { sheet: matchMedia('(max-width: 640px)').matches });
    }
    if (t.closest('[data-dialog-close]')) t.closest('dialog').close();
    if (t.closest('.drawer [data-logout]')) { setMenu(false); logout(); }
    if (t.closest('[data-cookie-ok]')) {
      try { localStorage.setItem('ff_cookie_ok', new Date().toISOString()); } catch (err) { /* ignore */ }
      t.closest('.cookie').remove();
    }
  });
  // a click on the dialog's backdrop closes it
  $$('dialog.sheet').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && $('.drawer.is-open')) setMenu(false);
    trapFocus(e);
  });
  window.addEventListener('ff:session', drawAuth);
  window.addEventListener('ff:photo', () => { photo.user = ''; drawAuth(); });   // changed on the settings page
  window.addEventListener('ff:lang', () => { const p = $('#accDrawer .drawer-panel'); if (p) p.setAttribute('aria-label', tr('nx.accountMenu')); });
  window.addEventListener('ff:lang', () => { drawAuth(); $$('[data-year]').forEach((el) => { el.textContent = tr('nx.rights').replace('{y}', new Date().getFullYear()); }); });
  // the current page in the nav
  document.addEventListener('ff:page', () => $$('.nav a').forEach((a) => a.removeAttribute('aria-current')));
  drawAuth();
  cookieNotice();
}
