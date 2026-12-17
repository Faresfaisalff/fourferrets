// The site as an app (inventory 5.4 item 25): in the Capacitor phone app and when installed on the home
// screen. Bottom tab bar, the logo intro, and in the phone app: status bar, splash screen, Android back
// button, offline bar. On phone browsers: the "Install the app" banner.
import { html, render, $, $$ } from '../core/html.js';
import { tr } from '../core/i18n.js';
import { getUser, isStaff, IS_NATIVE, STAFF_HOME, isIOS, plugin } from '../core/session.js';
import { closeMenu } from './shell.js';
import { icon } from './icons.js';
import { scrollToTop, scrollToEl } from '../motion/motion.js';

const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const isAppMode = () => IS_NATIVE || standalone();

/* ---------- bottom tab bar ---------- */
const TABS = [['home', '#/', 'home', 'an.home'], ['trips', '#/trips', 'plane', 'an.trips'], ['contact', '#/#contact', 'phone', 'an.contact'], ['account', '', 'user', 'an.account']];
function tabBar() {
  const u = getUser();
  const accHref = !u ? '#/login' : isStaff(u) ? STAFF_HOME : '#/account';
  const accLabel = !u ? tr('nav.login') : isStaff(u) ? tr('an.dashboard') : tr('an.account');
  const h = location.hash || '#/';
  const on = (k) => (k === 'account' ? /^#\/(account|login|signup|hajj|guide)/.test(h) : k === 'trips' ? h.startsWith('#/trips') : k === 'contact' ? h === '#contact' : !/^#\/(account|login|signup|trips|hajj|guide)/.test(h) && h !== '#contact');
  return html`${TABS.map(([k, href, ic, label]) => html`<a href="${k === 'account' ? accHref : k === 'contact' ? '#contact' : href}" class="${on(k) ? 'is-on' : ''}" ${on(k) ? html`aria-current="page"` : ''}>${icon(ic)}<span>${k === 'account' ? accLabel : tr(label)}</span></a>`)}`;
}
/* The bar floats as an oval over the page. A tinted thumb slides to the chosen tab (it stays in the DOM so it
   can move from where it was); the tab links are redrawn on every page change. */
function drawTabs() {
  const links = $('.tabbar-links');
  if (!links) return;
  render(links, tabBar());
  const bar = $('.tabbar');
  bar.setAttribute('aria-label', tr('an.nav'));
  placeThumb();
}
function placeThumb() {
  const thumb = $('.tabbar-thumb'), on = $('.tabbar-links a.is-on');
  if (!thumb) return;
  if (!on || !on.offsetWidth) { thumb.style.opacity = '0'; return; }
  thumb.style.width = on.offsetWidth + 'px';
  thumb.style.transform = `translateX(${on.offsetLeft}px)`;
  thumb.style.opacity = '1';
}

/* ---------- the logo intro (app and installed app only; a tap skips it; never more than 7 s) ---------- */
function intro() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { document.documentElement.classList.remove('intro-wait'); return; }
  const box = document.createElement('div');
  box.className = 'intro';
  box.setAttribute('aria-hidden', 'true');
  // a blank poster and hidden until it plays: otherwise Android shows its grey "play" circle while the video loads
  render(box, html`<video src="assets/logo-intro.mp4" muted playsinline preload="auto" poster="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style="opacity:0"></video>`);
  document.body.appendChild(box);
  document.documentElement.classList.remove('intro-wait');
  const v = $('video', box);
  let done = false;
  const end = () => { if (done) return; done = true; box.classList.add('is-out'); setTimeout(() => box.remove(), 500); };
  box.addEventListener('click', end);
  v.addEventListener('timeupdate', () => { if (v.currentTime >= 3) end(); });
  v.addEventListener('playing', () => { v.style.opacity = '1'; });
  v.addEventListener('ended', end);
  v.addEventListener('error', end);
  const p = v.play(); if (p && p.catch) p.catch(end);
  setTimeout(end, 7000);
}

/* ---------- install banner (phone browsers) ---------- */
let deferred = null;
function installBanner() {
  if (isAppMode() || innerWidth > 820) return;
  try { if (localStorage.getItem('ff_install_dismissed')) return; } catch (e) { /* ignore */ }
  if (!deferred && !isIOS()) return;
  if ($('.install')) return;
  const box = document.createElement('div');
  box.className = 'install';
  box.setAttribute('role', 'region');
  box.setAttribute('aria-label', tr('ib.title'));
  render(box, html`<img src="assets/icons/icon-192.png" alt="" width="44" height="44">
    <div><b>${tr('ib.title')}</b><span>${deferred ? tr('ib.hint') : tr('ib.ios')}</span></div>
    ${deferred ? html`<button type="button" class="btn btn--primary" data-install>${tr('ib.btn')}</button>` : ''}
    <button type="button" class="icon-btn" data-install-close aria-label="${tr('nx.close')}">${icon('close')}</button>`);
  document.body.appendChild(box);
}

/* ---------- the phone app (Capacitor) ---------- */
function nativeApp() {
  const StatusBar = plugin('StatusBar');
  if (StatusBar) {
    try { StatusBar.setStyle({ style: 'LIGHT' }); } catch (e) { /* ignore */ }
    if (window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'android') { try { StatusBar.setBackgroundColor({ color: '#f3eee1' }); } catch (e) { /* ignore */ } }
  }
  const Splash = plugin('SplashScreen');
  if (Splash) { try { Splash.hide({ fadeOutDuration: 200 }); } catch (e) { /* ignore */ } }
  // The app always opens on Home.
  if (location.hash && location.hash !== '#/') location.replace('#/');
  // Android back: close what is open first, then the account pages go Home, then scroll up, then leave.
  const App = plugin('App');
  if (App) App.addListener('backButton', () => {
    const dlg = [...document.querySelectorAll('dialog[open]')].pop();
    if (dlg) { dlg.close(); return; }
    if ($('.drawer.is-open')) { closeMenu(); return; }
    const panel = $('#chatPanel:not(.hidden), #askPanel:not(.hidden)');
    if (panel) { $('[data-chat-toggle], [data-ask-toggle]', panel.parentElement)?.click(); return; }
    if (location.hash && location.hash !== '#/') { location.hash = '#/'; return; }
    if (scrollY > 200) { scrollTo({ top: 0, behavior: 'smooth' }); return; }
    App.exitApp();
  });
  // No internet: a small bar at the top until the connection is back.
  const bar = document.createElement('div');
  bar.className = 'offline hidden'; bar.setAttribute('role', 'status');
  document.body.appendChild(bar);
  const sync = () => { bar.textContent = tr('app.offline'); bar.classList.toggle('hidden', navigator.onLine); };
  addEventListener('online', sync); addEventListener('offline', sync); sync();
}

export function initApp() {
  const root = document.documentElement;
  if (isAppMode()) root.classList.add('is-app');
  // the bottom bar: in the app and for every visitor on a phone-sized screen (CSS shows it up to 820px)
  {
    root.classList.add('has-tabbar');
    const bar = document.createElement('nav');
    bar.className = 'tabbar';
    render(bar, html`<span class="tabbar-thumb" aria-hidden="true"></span><div class="tabbar-links"></div>`);
    document.body.appendChild(bar);
    drawTabs();
    ['hashchange', 'ff:lang', 'ff:session'].forEach((ev) => addEventListener(ev, drawTabs));
    addEventListener('resize', placeThumb);
    // the tab of the page already open: no page change happens, so take the person to its top (or to Contact)
    bar.addEventListener('click', (e) => {
      const a = e.target.closest('a'); if (!a) return;
      const href = a.getAttribute('href'), h = location.hash || '#/';
      const home = (x) => x === '#/' || x === '' || x === '#';
      if (href === '#contact' && h === '#contact') { e.preventDefault(); scrollToEl(document.getElementById('contact')); }
      else if (home(href) && (home(h) || !h.startsWith('#/'))) {
        // Home while on the home page (or one of its sections, like Contact): back to its top
        e.preventDefault();
        if (h !== '#/') { history.replaceState(null, '', '#/'); drawTabs(); }
        scrollToTop();
      } else if (href === h) { e.preventDefault(); scrollToTop(); }
    });
  }
  if (isAppMode()) intro(); // the logo intro: app and installed app only
  if (IS_NATIVE) { root.classList.add('is-native'); nativeApp(); }
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; installBanner(); });
  addEventListener('appinstalled', () => { deferred = null; $('.install')?.remove(); });
  setTimeout(installBanner, 2500);
  document.addEventListener('click', async (e) => {
    if (e.target.closest('[data-install-close]')) { try { localStorage.setItem('ff_install_dismissed', '1'); } catch (x) { /* ignore */ } $('.install')?.remove(); }
    if (e.target.closest('[data-install]') && deferred) { deferred.prompt(); try { await deferred.userChoice; } catch (x) { /* ignore */ } deferred = null; $('.install')?.remove(); }
  });
}
