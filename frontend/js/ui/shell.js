// The frame around every page: header (language, account buttons), side menu, footer, WhatsApp button,
// privacy window, cookie notice.
import { html, render, $, $$ } from '../core/html.js';
import { tr, setLanguage, lang } from '../core/i18n.js';
import { getUser, isStaff, IS_NATIVE, STAFF_HOME } from '../core/session.js';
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
  const href = isStaff(u) ? LINKS.staff : LINKS.account;
  const label = isStaff(u) ? tr('nav.dashboard') : tr('nav.myAccount');
  return html`<a class="btn ${where === 'drawer' ? 'btn--primary btn--block' : 'btn--line'}" href="${href}">${icon('user')} ${label}</a>
    ${where === 'drawer' ? html`<button type="button" class="btn btn--line btn--block" data-logout>${tr('nx.acc.logout')}</button>` : ''}`;
}

export function drawAuth() {
  $$('[data-auth-slot]').forEach((el) => render(el, authButtons('header')));
  $$('[data-auth-slot-drawer]').forEach((el) => render(el, authButtons('drawer')));
  // WhatsApp is for visitors and clients, not staff
  const wa = $('[data-wa]');
  if (wa) wa.classList.toggle('hidden', isStaff());
}

/* ---------- side menu: focus kept inside while open, Esc or the scrim closes it ---------- */
let lastFocus = null;
function setMenu(open) {
  const d = $('#drawer');
  const btn = $('[data-menu-open]');
  if (!d) return;
  d.classList.toggle('is-open', open);
  d.setAttribute('aria-hidden', String(!open));
  btn && btn.setAttribute('aria-expanded', String(open));
  lockScroll(open);
  document.body.style.overflow = open ? 'hidden' : '';
  if (open) { lastFocus = document.activeElement; setTimeout(() => $('.drawer-panel [data-menu-close]', d)?.focus(), 50); }
  else if (lastFocus) lastFocus.focus();
}
export const closeMenu = () => setMenu(false);

function trapFocus(e) {
  const d = $('#drawer');
  if (!d || !d.classList.contains('is-open') || e.key !== 'Tab') return;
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
  $$('[data-menu-close].icon-btn, [data-dialog-close]').forEach((b) => render(b, icon('close')));
  render($('[data-wa]'), icon('whatsapp'));
  $$('[data-year]').forEach((el) => { el.textContent = tr('nx.rights').replace('{y}', new Date().getFullYear()); });

  document.addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('[data-menu-open]')) setMenu(true);
    else if (t.closest('[data-menu-close]')) setMenu(false);
    else if (t.closest('#drawer a')) setMenu(false);
    const lb = t.closest('[data-lang-btn]');
    if (lb && lb.dataset.langBtn !== lang()) setLanguage(lb.dataset.langBtn);
    if (t.closest('[data-privacy]')) {
      e.preventDefault();
      const d = $('#privacyDialog');
      d.showModal(); openPanel($('.sheet-box', d), { sheet: matchMedia('(max-width: 640px)').matches });
    }
    if (t.closest('[data-dialog-close]')) t.closest('dialog').close();
    if (t.closest('#drawer [data-logout]')) { setMenu(false); logout(); }
    if (t.closest('[data-cookie-ok]')) {
      try { localStorage.setItem('ff_cookie_ok', new Date().toISOString()); } catch (err) { /* ignore */ }
      t.closest('.cookie').remove();
    }
  });
  // a click on the dialog's backdrop closes it
  $$('dialog.sheet').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && $('#drawer.is-open')) setMenu(false);
    trapFocus(e);
  });
  window.addEventListener('ff:session', drawAuth);
  window.addEventListener('ff:lang', () => { drawAuth(); $$('[data-year]').forEach((el) => { el.textContent = tr('nx.rights').replace('{y}', new Date().getFullYear()); }); });
  // the current page in the nav
  document.addEventListener('ff:page', () => $$('.nav a').forEach((a) => a.removeAttribute('aria-current')));
  drawAuth();
  cookieNotice();
}
