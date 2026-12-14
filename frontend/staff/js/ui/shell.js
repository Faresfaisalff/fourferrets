// The dashboard's frame (staff-rebuild.md 4): the side menu with only this employee's sections (a drawer on a
// phone; it can be folded on a laptop), the top bar (bell, language, the account menu), counters on the menu.
import { html, render, $, $$ } from '../../../js/core/html.js';
import { tr, setLanguage, lang } from '../../../js/core/i18n.js';
import { getUser, IS_NATIVE } from '../../../js/core/session.js';
import { logout } from '../../../js/core/auth.js';
import { num } from '../../../js/core/format.js';
import { icon } from '../../../js/ui/icons.js';
import { mySections, sectionOf, isAdmin } from '../core/perms.js';
import { alerts } from './bell.js';
import { pop, dropIn } from '../motion/staff-motion.js';

const FOLD_KEY = 'ff_sx_folded';
let active = 'today';

/** The person's role as words: Admin / their job title / Employee. */
export function roleText(u = getUser()) {
  if (!u) return '';
  if (u.role === 'admin') return tr('menu.roleAdmin');
  return u.jobTitle || u.position || tr('menu.roleStaff');
}

function drawMenu() {
  const nav = $('[data-side-nav]');
  if (!nav) return;
  const a = alerts();
  render(nav, html`${mySections().map((s) => {
      const n = (s.alerts || []).reduce((sum, k) => sum + (a[k] || 0), 0);
      return html`<a href="#${s.path}" class="sx-side-link ${s.key === active ? 'is-on' : ''}" data-section="${s.key}" ${s.key === active ? html`aria-current="page"` : ''}>
        ${icon(s.icon)}<span class="sx-side-label">${tr(s.label)}</span>
        <span class="sx-badge" data-badge="${s.key}" ${n ? '' : html`hidden`}>${n > 99 ? '99+' : num(n)}</span></a>`;
    })}`);
}

/** Update the counters on the menu in place (no redraw: nothing moves while someone reads). */
function drawBadges() {
  const a = alerts();
  mySections().forEach((s) => {
    const b = $(`[data-badge="${s.key}"]`);
    if (!b) return;
    const n = (s.alerts || []).reduce((sum, k) => sum + (a[k] || 0), 0);
    const text = n > 99 ? '99+' : num(n);
    if (b.textContent !== text) { b.textContent = text; if (n) pop(b); }
    b.hidden = !n;
    const link = b.closest('a');
    if (link) link.setAttribute('aria-label', tr(s.label) + (n ? ` (${num(n)})` : ''));
  });
}

/** The section shown now (called by every page change); null = a page outside the menu (Settings). */
export function setActive(path) {
  active = path === null ? '' : sectionOf(path).key;
  $$('[data-side-nav] .sx-side-link').forEach((l) => {
    const on = l.dataset.section === active;
    l.classList.toggle('is-on', on);
    if (on) l.setAttribute('aria-current', 'page'); else l.removeAttribute('aria-current');
  });
  setDrawer(false);
}

/* Pointing at a menu item makes its icon pop (CSS); a click sets it back until the pointer leaves that item. */
function initIconPop() {
  const nav = $('[data-side-nav]');
  if (!nav) return;
  nav.addEventListener('click', (e) => { const a = e.target.closest('.sx-side-link'); if (a) a.classList.add('is-pressed'); });
  nav.addEventListener('pointerout', (e) => {
    const a = e.target.closest('.sx-side-link');
    if (a && !a.contains(e.relatedTarget)) a.classList.remove('is-pressed');
  });
  // A page change plays a short fade over the whole screen, and during it the browser forgets the mouse is over the
  // menu, so an opened folded menu would fold and open again (it looked like lag). Hold it open until the mouse
  // really moves off it.
  const side = $('.sx-side'), root = document.documentElement;
  nav.addEventListener('click', () => { if (side.matches(':hover')) root.classList.add('sx-side-hold'); });
  document.addEventListener('pointermove', (e) => {
    if (!root.classList.contains('sx-side-hold')) return;
    const r = side.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) root.classList.remove('sx-side-hold');
  });
  document.addEventListener('mouseleave', () => root.classList.remove('sx-side-hold'));
}

function drawUser() {
  const u = getUser();
  const box = $('[data-user]');
  if (!box || !u) return;
  const initials = String(u.name || u.username || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  render(box, html`<button type="button" class="sx-user-btn" data-user-btn aria-expanded="false" aria-haspopup="true" aria-label="${tr('nx.accountMenu')}: ${u.name || u.username}">
      <span class="sx-avatar" aria-hidden="true">${initials}</span>
      <span class="sx-user-name hide-sm"><b dir="auto">${u.name || u.username}</b><small>${roleText(u)}</small></span>
    </button>
    <div class="sx-user-menu" data-user-menu hidden>
      <p class="sx-user-who"><b dir="auto">${u.name || u.username}</b><small dir="ltr">@${u.username}</small><small>${roleText(u)}</small></p>
      <a href="#/settings" class="sx-menu-item">${icon('user')}<span>${tr('sn.settings')}</span></a>
      <a href="/" class="sx-menu-item">${icon('home')}<span>${tr('sx.publicSite')}</span></a>
      <button type="button" class="sx-menu-item" data-logout>${icon('logout')}<span>${tr('menu.logout')}</span></button>
    </div>`);
}

function setDrawer(open) {
  document.documentElement.classList.toggle('sx-drawer-open', open);
  const b = $('[data-menu-btn]');
  if (b) b.setAttribute('aria-expanded', String(open));
  if (open) $('[data-side-nav] a')?.focus();
  // closing with the keyboard inside the menu: back to the menu button (the closed menu is hidden from the keyboard)
  else if (b && document.activeElement && document.activeElement.closest('.sx-side') && getComputedStyle(b).display !== 'none') b.focus();
}

/* The same bottom bar as the website and the app (phone-sized screens; the CSS shows it up to 820px), so it
   never disappears when someone goes from the site to the dashboard: Home, Trips and Contact open the site,
   Dashboard (highlighted) is this page. */
function initTabbar() {
  const site = IS_NATIVE ? '/index.html' : '/';
  const tabs = [['home', site + '#/', 'an.home'], ['plane', site + '#/trips', 'an.trips'], ['phone', site + '#contact', 'an.contact'], ['idcard', '#/', 'an.dashboard']];
  document.documentElement.classList.add('has-tabbar');
  let bar = $('.tabbar');
  if (!bar) { bar = document.createElement('nav'); bar.className = 'tabbar'; document.body.appendChild(bar); }
  const draw = () => {
    bar.setAttribute('aria-label', tr('an.nav'));
    render(bar, html`<span class="tabbar-thumb" aria-hidden="true"></span><div class="tabbar-links">${tabs.map(([ic, href, label], i) => html`<a href="${href}" class="${i === 3 ? 'is-on' : ''}" ${i === 3 ? html`aria-current="page"` : ''}>${icon(ic)}<span>${tr(label)}</span></a>`)}</div>`);
    requestAnimationFrame(() => {
      const thumb = $('.tabbar-thumb', bar), on = $('.tabbar-links a.is-on', bar);
      if (!thumb || !on || !on.offsetWidth) return;
      thumb.style.width = on.offsetWidth + 'px'; thumb.style.transform = `translateX(${on.offsetLeft}px)`; thumb.style.opacity = '1';
    });
  };
  draw();
  window.addEventListener('ff:lang', draw);
  window.addEventListener('resize', draw);
}

/* The fold button says what pressing it does: fold the menu, or (folded, opened by the mouse) keep it open. */
function syncFold() {
  const b = $('[data-fold]');
  if (!b) return;
  const f = document.documentElement.classList.contains('sx-folded'), key = f ? 'sx.unfold' : 'sx.fold';
  b.setAttribute('aria-pressed', String(f));
  b.dataset.i18nAria = key; b.setAttribute('aria-label', tr(key));
  const l = $('.sx-side-label', b); if (l) { l.dataset.i18n = key; l.textContent = tr(key); }
}

export function initShell() {
  initTabbar();
  try { if (localStorage.getItem(FOLD_KEY) === '1') document.documentElement.classList.add('sx-folded'); } catch (e) { /* ignore */ }
  syncFold();
  drawMenu();
  drawUser();
  document.querySelectorAll('[data-lang-btn]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.langBtn === lang())));
  document.addEventListener('click', async (e) => {
    const t = e.target;
    const lb = t.closest('[data-lang-btn]'); if (lb) { setLanguage(lb.dataset.langBtn); return; }
    if (t.closest('[data-menu-btn]')) { setDrawer(!document.documentElement.classList.contains('sx-drawer-open')); return; }
    if (t.closest('[data-scrim]')) { setDrawer(false); return; }
    if (t.closest('[data-fold]')) {
      const f = document.documentElement.classList.toggle('sx-folded');
      try { localStorage.setItem(FOLD_KEY, f ? '1' : '0'); } catch (x) { /* ignore */ }
      syncFold();
      return;
    }
    const ub = t.closest('[data-user-btn]');
    const menu = $('[data-user-menu]');
    if (ub && menu) {
      menu.hidden = !menu.hidden; ub.setAttribute('aria-expanded', String(!menu.hidden));
      if (!menu.hidden) { dropIn(menu); $('a, button', menu)?.focus(); }
      return;
    }
    if (menu && !menu.hidden && !t.closest('[data-user-menu]')) { menu.hidden = true; $('[data-user-btn]')?.setAttribute('aria-expanded', 'false'); }
    if (t.closest('[data-logout]')) {
      t.closest('[data-logout]').disabled = true;
      try { await logout(); } catch (x) { /* leave anyway */ } finally { location.href = '/'; }
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const menu = $('[data-user-menu]');
    if (menu && !menu.hidden) { menu.hidden = true; $('[data-user-btn]')?.focus(); return; }
    if (document.documentElement.classList.contains('sx-drawer-open')) { setDrawer(false); $('[data-menu-btn]')?.focus(); }
  });
  window.addEventListener('sx:alerts', drawBadges);
  window.addEventListener('ff:session', drawUser);   // a new name saved in Settings shows at once
  window.addEventListener('ff:lang', () => { drawMenu(); drawUser(); drawBadges(); syncFold(); });
  initIconPop();
  if (isAdmin()) document.documentElement.classList.add('sx-admin');
}
