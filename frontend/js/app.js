/* ============================================================
   app.js — Four Ferrets frontend logic.
   Talks to the Node/Express + MongoDB backend over a REST API.
   ============================================================ */

// Where the server is. On the live site (https://fourferrets.net) it's the same address + /api
// (Nginx passes /api to the server). While developing (site on port 3000) it's port 5000 of the same
// computer, so it also works from a phone on the same Wi-Fi.
// The phone app (App Store / Google Play, built with Capacitor) has the site's files inside it and talks to
// the live server (app/build-www.js sets FF_APP_SERVER; default https://fourferrets.net).
const IS_NATIVE = !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());

/* One set of line icons for the whole interface (24px grid, 1.5 stroke, colour of the text).
   ico('pin') → inline SVG. Replaces the emoji used as icons before. */
const FF_ICONS = {
  alert: '<path d="m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3"/><path d="M12 9v4M12 17h.01"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 3.6-5.5 6.5-5.5s5.5 2 6.5 5.5M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.8c1.5.8 2.5 2.6 3 5.2"/>',
  landmark: '<path d="M3 21h18M5 21V10M19 21V10M9 21v-6h6v6M3 10l9-6 9 6"/>',
  pin: '<path d="M20 10c0 5-5.5 10.2-7.4 11.8a1 1 0 0 1-1.2 0C9.5 20.2 4 15 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  clip: '<path d="m21.4 11-9.2 9.2a6 6 0 0 1-8.5-8.5l8.6-8.6a4 4 0 1 1 5.7 5.7l-8.6 8.6a2 2 0 0 1-2.8-2.8l8.5-8.5"/>',
  key: '<circle cx="7.5" cy="15.5" r="5"/><path d="m11 12 10-10M16 7l3 3M19 4l2 2"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  plane: '<path d="M2.5 13.5 21 6l-3.5 13-5-4-2.5 4v-5.5L21 6"/>',
  bed: '<path d="M2 4v16M2 8h18a2 2 0 0 1 2 2v10M2 17h20M6 8v9"/>',
  pen: '<path d="M21.2 6.8a2.8 2.8 0 0 0-4-4L3.8 16.2a2 2 0 0 0-.5.8l-1.3 4.4a.5.5 0 0 0 .6.6l4.4-1.3a2 2 0 0 0 .8-.5z"/>',
  note: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v5h6M16 13H8M16 17H8"/>',
  receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8H8M16 12H8M13 16H8"/>',
  ticket: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2M13 11v2M13 17v2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  bus: '<rect x="4" y="3" width="16" height="15" rx="3"/><path d="M4 11h16M8 21v-3M16 21v-3"/><path d="M8 14.5h.01M16 14.5h.01"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
  chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
  dice: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 8h.01M16 16h.01M12 12h.01M16 8h.01M8 16h.01"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-9 5.7a2 2 0 0 1-2 0L2 7"/>',
  printer: '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 9V3h12v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
  trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  archive: '<rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  megaphone: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z"/>',
  building: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/>',
  hospital: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 8v8M8 12h8"/>',
  food: '<path d="M3 2v7a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6a2 2 0 0 0 2 2h3Zm0 0v7"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  idcard: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6.5 16c.6-1.3 1.5-2 2.5-2s1.9.7 2.5 2M14 10h4M14 14h3"/>',
  luggage: '<rect x="5" y="7" width="14" height="13" rx="2"/><path d="M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3M9 20v1M15 20v1"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  map: '<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  tag: '<path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z"/><circle cx="7.5" cy="7.5" r="1"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11"/>',
  filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  chart: '<path d="M3 3v18h18"/><path d="M8 17v-5M13 17V8M18 17v-8"/>'
};
// Static icons in the page: <i data-ico="name"></i> becomes the line icon.
function fillStaticIcons(){ document.querySelectorAll('i[data-ico]').forEach(el => { el.outerHTML = ico(el.getAttribute('data-ico')); }); }
function ico(name){ return `<svg class="ff-ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${FF_ICONS[name] || ''}</svg>`; }
const NATIVE_PLATFORM = IS_NATIVE && typeof window.Capacitor.getPlatform === 'function' ? window.Capacitor.getPlatform() : '';
if(IS_NATIVE) document.documentElement.classList.add('is-app', 'is-native', 'is-' + NATIVE_PLATFORM);
// On this computer or the office network (any port: npm start, Live Server...) the server is port 5000.
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(window.location.hostname || '');
const API_BASE = IS_NATIVE ? String(window.FF_APP_SERVER || 'https://fourferrets.net').replace(/\/+$/, '') + '/api'
  : (LOCAL_HOST || window.location.port === '3000' || window.location.protocol === 'file:' || !window.location.hostname)
  ? 'http://' + (window.location.hostname || 'localhost') + ':5000/api'
  : window.location.origin + '/api';

let session = null;         // {type:'client'|'staff'|'admin', username, displayName}
let selectedSupportChatUser = null;
let widgetChatPollInterval = null;   // floating widget — independent of portal navigation
let supportThreadPollInterval = null;
let supportListPollInterval = null;

// Only clears polling tied to the portal's staff dashboards (Support/Admin/Manager).
// The floating client chat widget manages its own polling, since it stays
// mounted and visible across the whole site, not just inside the portal.
function stopAllChatPolling(){
  if(supportThreadPollInterval){ clearInterval(supportThreadPollInterval); supportThreadPollInterval = null; }
  if(supportListPollInterval){ clearInterval(supportListPollInterval); supportListPollInterval = null; }
}
let adminActiveClient = null;

/* ============================================================
   LOGIN
   The login is a secure cookie set by the server: page scripts can't read it, and it is only sent
   to our own server. The browser keeps only the name/role shown on the page (ff_user).
   ff_token is a login saved by the older site; it is moved to the cookie once (init).
   ============================================================ */
function getToken(){ try{ return localStorage.getItem('ff_token'); }catch(e){ return null; } }
// Headers for a request to the server: the "from our own site" mark on requests that change
// something (reading needs none, which saves a round trip), plus an older saved login if any.
function apiAuthHeaders(h = {}, method = 'GET'){
  if(!/^(GET|HEAD)$/i.test(method)) h['X-FF-Request'] = '1';
  const tk = getToken();
  if(tk) h['Authorization'] = 'Bearer ' + tk;
  return h;
}
function getStoredUser(){
  try{ return JSON.parse(localStorage.getItem('ff_user') || 'null'); }
  catch(e){ return null; }
}
function setStoredAuth(token, user){
  // Website: the login itself is in the secure cookie the server just set; only the profile is kept here.
  // Phone app: cookies don't travel between the app and the server, so the app keeps the token.
  if(IS_NATIVE && token) localStorage.setItem('ff_token', token);
  else localStorage.removeItem('ff_token');
  localStorage.setItem('ff_user', JSON.stringify(user));
}
function clearStoredAuth(){
  localStorage.removeItem('ff_token');
  localStorage.removeItem('ff_user');
}

/* ============================================================
   API HELPER
   ============================================================ */
/* Pulse to confirm: when a save works, the button that sent it pulses once and its label cross-fades
   (with a little blur) into a check mark, then back. Only buttons that save: form submit buttons and
   the main (dark) buttons. */
let ffLastAction = null; // { el, at }
document.addEventListener('submit', (e) => {
  const b = e.submitter || (e.target.querySelector && e.target.querySelector('[type="submit"]'));
  if(b) ffLastAction = { el: b, at: Date.now() };
}, true);
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('button.btn-primary, button.ct-primary, button.cd-btn-gold');
  if(b && b.type !== 'submit') ffLastAction = { el: b, at: Date.now() };
}, true);
/* Neon edge on every button of the site: one light layer is placed over the button the mouse is on
   (the light sits where the mouse is); a click (or Enter / Space) sends a light once round its edge. */
const FF_NEON = 'button, a.btn, [role="button"], summary, label.small-btn, label.gd-thumb-add, .gp-chip';
const ffNeon = document.createElement('div');
ffNeon.className = 'ff-neon'; ffNeon.setAttribute('aria-hidden', 'true');
document.body.appendChild(ffNeon);
let ffNeonOn = null, ffNeonLapT = 0;
// A button that fills a rounded switch which cuts off its corners (EN / ع) lights the whole switch,
// so the light follows the shape you see.
function ffNeonTarget(t){
  const el = t && t.closest && t.closest(FF_NEON);
  if(!el || el.disabled || !el.offsetWidth) return null;
  const g = el.parentElement;
  if(g){
    const cs = getComputedStyle(g);
    if(cs.overflow !== 'visible' && parseFloat(cs.borderTopLeftRadius) > 0 && g.offsetHeight <= el.offsetHeight + 4) return g;
  }
  return el;
}
// The part of a box that is not cut off by the panels around it (scroll areas, the side bar...).
function ffNeonClip(el, r){
  let t = r.top, l = r.left, b = r.bottom, rt = r.right;
  for(let a = el.parentElement; a && a !== document.body; a = a.parentElement){
    const cs = getComputedStyle(a);
    if(cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
    const ar = a.getBoundingClientRect();
    t = Math.max(t, ar.top); l = Math.max(l, ar.left); b = Math.min(b, ar.bottom); rt = Math.min(rt, ar.right);
  }
  return [t - r.top, r.right - rt, r.bottom - b, l - r.left].map(v => Math.max(0, Math.round(v)));
}
function ffNeonPlace(el, x, y){
  const r = el.getBoundingClientRect();
  const [ct, cr, cb, cl] = ffNeonClip(el, r);
  ffNeon.style.cssText += `;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;border-radius:${getComputedStyle(el).borderRadius}`
    + `;clip-path:${ct || cr || cb || cl ? `inset(${ct}px ${cr}px ${cb}px ${cl}px)` : 'none'}`;
  if(x != null){ ffNeon.style.setProperty('--mx', (x - r.left) + 'px'); ffNeon.style.setProperty('--my', (y - r.top) + 'px'); }
}
function ffNeonHide(){ ffNeonOn = null; ffNeon.classList.remove('is-on'); }
let ffNeonXY = [0, 0], ffNeonRaf = 0, ffNeonUntil = 0;
// After the mouse moves (or the page scrolls / resizes), follow the lit button for half a second:
// long enough for a button that grows or slides (the dashboard's side bar) to settle, then rest.
function ffNeonFollow(){
  ffNeonRaf = 0;
  if(!ffNeonOn) return;
  if(!ffNeonOn.isConnected || !ffNeonOn.offsetWidth){ ffNeonHide(); return; }
  ffNeonPlace(ffNeonOn, ffNeonXY[0], ffNeonXY[1]);
  if(performance.now() < ffNeonUntil) ffNeonRaf = requestAnimationFrame(ffNeonFollow);
}
function ffNeonWake(){ ffNeonUntil = performance.now() + 500; if(ffNeonOn && !ffNeonRaf) ffNeonRaf = requestAnimationFrame(ffNeonFollow); }
document.addEventListener('pointermove', (e) => {
  if(e.pointerType === 'touch') return;
  const el = ffNeonTarget(e.target);
  if(!el){ if(ffNeonOn) ffNeonHide(); return; }
  ffNeonOn = el; ffNeonXY = [e.clientX, e.clientY]; ffNeon.classList.add('is-on');
  ffNeonWake();
}, { passive: true });
window.addEventListener('resize', ffNeonWake, { passive: true });
document.documentElement.addEventListener('pointerleave', ffNeonHide);
window.addEventListener('blur', ffNeonHide);
// Keep it on its button while the page (or a panel) scrolls.
document.addEventListener('scroll', () => { if(ffNeonOn){ if(ffNeonOn.isConnected){ ffNeonPlace(ffNeonOn); ffNeonWake(); } else ffNeonHide(); } }, { capture: true, passive: true });
function ffNeonLap(el, x, y){
  ffNeonPlace(el, x, y);
  ffNeon.classList.remove('is-lap'); void ffNeon.offsetWidth; // restart when clicked again quickly
  ffNeon.classList.add('is-lap');
  clearTimeout(ffNeonLapT);
  ffNeonLapT = setTimeout(() => { ffNeon.classList.remove('is-lap'); if(ffNeonOn && !ffNeonOn.isConnected) ffNeonHide(); }, 700);
}
document.addEventListener('pointerdown', (e) => { const el = ffNeonTarget(e.target); if(el) ffNeonLap(el, e.clientX, e.clientY); }, { passive: true });
document.addEventListener('keydown', (e) => {
  if(e.key !== 'Enter' && e.key !== ' ') return;
  const el = ffNeonTarget(e.target); if(!el || el !== e.target) return;
  const r = el.getBoundingClientRect(); ffNeonLap(el, r.left + r.width / 2, r.bottom);
});

// The pulse alone, for something that was redrawn after saving (e.g. the saved card).
function ffPulseEl(el){ el.classList.remove('ff-pulse'); void el.offsetWidth; el.classList.add('ff-pulse'); setTimeout(() => el.classList.remove('ff-pulse'), 800); }
function ffConfirmPulse(el){
  if(!el || !el.isConnected || el.classList.contains('ff-ok') || !el.offsetWidth) return;
  const html = el.innerHTML;
  el.innerHTML = `<span class="ffok"><span class="ffok-a">${html}</span><span class="ffok-b" aria-hidden="true">${ico('check')}</span></span>`;
  el.classList.add('ff-ok');
  setTimeout(() => {
    if(!el.querySelector('.ffok')) return;              // the button was redrawn meanwhile
    el.classList.replace('ff-ok', 'ff-ok-out');
    setTimeout(() => { if(el.querySelector('.ffok')) el.innerHTML = html; el.classList.remove('ff-ok-out'); }, 240);
  }, 1100);
}

async function apiFetch(path, options = {}){
  const token = getToken();
  // File uploads (FormData) must let the browser set its own multipart Content-Type.
  const isForm = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers = apiAuthHeaders(Object.assign(isForm || options.body == null ? {} : { 'Content-Type': 'application/json' }, options.headers || {}), options.method || 'GET');

  let res;
  try{
    res = await fetch(API_BASE + path, Object.assign({}, options, { headers, credentials: 'include' }));
  }catch(networkErr){
    throw new Error('Could not reach the server. Is the backend running at ' + API_BASE + '?');
  }

  let data = null;
  try{ data = await res.json(); }catch(e){ /* no JSON body, e.g. 204 */ }

  if(res.status === 401){
    clearStoredAuth();
    session = null;
    renderPortal();
    // Outside the employee's working hours: say why they were logged out.
    if(data && data.offHours){ const box = document.getElementById('loginError'); if(box) box.textContent = offHoursText(data.workHours); }
  }

  // An account that still has its temporary login goes to the "choose your own login" screen.
  if(res.status === 403 && data && data.mustChangeLogin){
    const u = getStoredUser();
    if(u && !u.mustChangeLogin){ u.mustChangeLogin = true; setStoredAuth(token, u); renderPortal(); }
  }
  if(res.ok && !/^(GET|HEAD)$/i.test(options.method || 'GET') && ffLastAction && Date.now() - ffLastAction.at < 8000){
    const el = ffLastAction.el; ffLastAction = null;
    requestAnimationFrame(() => ffConfirmPulse(el));
  }
  if(!res.ok){
    const message = (data && data.error) ? data.error : ('Request failed (' + res.status + ')');
    const err = new Error(message);
    err.status = res.status;
    err.data = data; // e.g. { fields: { 'client.name': '...' } } for form errors
    throw err;
  }

  return data;
}

/* ============================================================
   LANGUAGE (setLang lives in i18n.js's data, but the DOM wiring
   and content re-render calls live here since they touch the
   live page + trigger network refetches)
   ============================================================ */
function setLang(lang){
  LANG = lang;
  try{ localStorage.setItem('ff_lang', lang); }catch(e){} // remembered for the next visit / refresh
  document.getElementById('htmlRoot').setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
  document.getElementById('htmlRoot').setAttribute('lang', lang);
  document.getElementById('langBtnEn').classList.toggle('active', lang === 'en');
  document.getElementById('langBtnAr').classList.toggle('active', lang === 'ar');
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.getAttribute('data-i18n')); });
  document.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria'))); });
  document.querySelectorAll('[data-i18n-alt]').forEach(el => { el.setAttribute('alt', t(el.getAttribute('data-i18n-alt'))); });
  document.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.getAttribute('data-i18n-html')); });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => { el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder'))); });
  document.querySelectorAll('[data-i18n-title]').forEach(el => { el.setAttribute('title', t(el.getAttribute('data-i18n-title'))); });
  document.querySelectorAll('[data-num]').forEach(el => { el.textContent = localizeNumber(el.getAttribute('data-num')); });
  renderAbout();
  renderLocations();
  renderFaq();
  renderPublicSchedule();
  renderOffers();
  renderPublicHajj();
  updateNavAuthUI();
  try{ fillStaffPositionSelects(); }catch(e){ /* page still starting: filled on load */ }
  if(session) renderPortal();
}

/* ============================================================
   CONTENT RENDERERS (bilingual, static/local data from i18n.js)
   ============================================================ */
function renderAbout(){
  document.getElementById('aboutList').innerHTML = ABOUT_LIST.map(i => `<li>${escapeHtml(loc(i))}</li>`).join('');
}
function renderLocations(){
  document.getElementById('locationsGrid').innerHTML = LOCATIONS.map(l => {
    const mapsUrl = l.mapUrl || ('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(loc(l.addr) + ' ' + loc(l.name)));
    return `
    <div class="loc-card">
      <span class="pin">${escapeHtml(loc(l.pin))}</span>
      <h3>${escapeHtml(loc(l.name))}</h3>
      <p>${escapeHtml(loc(l.addr))}</p>
      <div class="meta"><a href="${mapsUrl}" target="_blank" rel="noopener" class="btn btn-ghost" style="width:100%; justify-content:center; text-decoration:none; box-sizing:border-box;">${escapeHtml(t('locations.openMap'))}</a></div>
    </div>`;
  }).join('');
}
function renderFaq(){
  document.getElementById('faqList').innerHTML = FAQS.map(f => `
    <details><summary>${escapeHtml(loc(f.q))}</summary><p>${escapeHtml(loc(f.a))}</p></details>`).join('');
}

/* ============================================================
   APP MODE (opened from the home screen): bottom tab bar, install banner
   ============================================================ */
const isAppMode = () => IS_NATIVE || window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
if(isAppMode()) document.documentElement.classList.add('is-app');
function appTabActive(tab){
  document.querySelectorAll('#appTabbar [data-apptab]').forEach(b => b.classList.toggle('active', b.dataset.apptab === tab));
}
function appTab(tab){
  if(tab === 'home'){ goSite(); scrollToTop(); }
  else if(tab === 'trips') goSiteAnchor('schedule');
  else if(tab === 'contact') goSiteAnchor('contact');
  else goPortal();
  appTabActive(tab); // (the smooth-scroll script replaces goSiteAnchor, so set it here)
}
// The account tab says "Log in" until someone is logged in.
function appTabAccountLabel(){
  const el = document.getElementById('appTabAccount');
  if(el) el.textContent = t(session ? (session.type === 'client' ? 'an.account' : 'an.dashboard') : 'nav.login');
}

let deferredInstall = null;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function showInstallBanner(){
  if(isAppMode() || window.innerWidth > 820) return;
  try{ if(localStorage.getItem('ff_install_dismissed')) return; }catch(e){}
  const banner = document.getElementById('installBanner');
  if(!banner) return;
  // iPhone: no install button, show how to add it from the Share menu.
  if(isIOS() && !deferredInstall){ document.getElementById('ibInstall').classList.add('hidden'); document.getElementById('ibHint').textContent = t('ib.ios'); }
  else if(!deferredInstall) return;
  banner.classList.remove('hidden');
}
function dismissInstall(){
  document.getElementById('installBanner').classList.add('hidden');
  try{ localStorage.setItem('ff_install_dismissed', '1'); }catch(e){}
}
async function installApp(){
  if(!deferredInstall) return;
  deferredInstall.prompt();
  try{ await deferredInstall.userChoice; }catch(e){}
  deferredInstall = null;
  document.getElementById('installBanner').classList.add('hidden');
}
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; showInstallBanner(); });
window.addEventListener('appinstalled', () => { deferredInstall = null; const b = document.getElementById('installBanner'); if(b) b.classList.add('hidden'); });
window.addEventListener('load', () => {
  // Saved copy for opening offline + needed by phones to install (works on https or localhost).
  if('serviceWorker' in navigator && !IS_NATIVE) navigator.serviceWorker.register('sw.js').catch(() => {});
  appTabActive(document.getElementById('view-portal').classList.contains('active-view') ? 'account' : 'home');
  setTimeout(showInstallBanner, 2500);
});

/* ---------- Dropdown lists the Admin can edit (Staff tab → Dropdown lists; GET /api/lists) ---------- */
let DD = {};
window.DD_T = {}; // renamed options, read by t() in i18n.js
const DD_INFO = {
  payMethod:        { kind: 'coded', def: ['cash', 'card', 'transfer', 'other'], tkey: v => 'pay.m.' + v },
  clientType:       { kind: 'coded', def: ['Contract', 'Individual'], tkey: v => 'ct.clientType.' + String(v).toLowerCase() },
  purchaseType:     { kind: 'fixed', def: ['installments', 'cash'], tkey: v => 'ct.type.' + v },
  installmentEvery: { kind: 'number', def: [1, 3, 6, 12], label: v => tn('ct.everyN', (v)) },
  hotelsLevel:      { kind: 'number', def: [3, 4, 5], label: v => localizeNumber(v) + '★' },
  nationality:      { kind: 'text', def: ['مصري', 'مصرية'] },
  idType:           { kind: 'text', def: ['رقم قومي', 'جواز سفر'] },
  delivery:         { kind: 'text', def: ['مقر الشركة', 'تسليم في فرع المبيعات', 'العميل'] },
  office:           { kind: 'text', def: [] },
  hotelMakkah:      { kind: 'text', def: [] },
  hotelMadinah:     { kind: 'text', def: [] },
  age:              { kind: 'fixed', def: ['adult', 'child', 'infant'], tkey: v => 'age.' + v },
  roomGender:       { kind: 'fixed', def: ['men', 'women'], tkey: v => 'rm.g.' + v },
  hajjIdType:       { kind: 'fixed', def: ['national', 'passport'], tkey: v => v === 'passport' ? 'hj.passport' : 'hj.nationalId' },
  hajjGender:       { kind: 'fixed', def: ['male', 'female'], tkey: v => 'hj.' + v },
  hajjRelation:     { kind: 'fixed', def: ['self', 'spouse', 'parent', 'child', 'sibling', 'mahram', 'other'], tkey: v => 'hj.rel.' + v },
  tripStatus:       { kind: 'coded', def: ['office', 'airport', 'flight', 'arrivedJeddah', 'arrivedMadinahAirport', 'busMakkah', 'hotelMakkah', 'umrah', 'haram', 'ziyaratMakkah', 'rest', 'busMadinah', 'hotelMadinah', 'rawdah', 'uhud', 'quba', 'ziyaratMadinah', 'checkout', 'busAirport', 'flightHome', 'arrivedHome'], tkey: v => 'ts.' + v }
};
// The site's own wording for an option (before any renaming), in a language.
function ddDefaultLabel(key, v, lang){
  const i = DD_INFO[key];
  if(i.label) return i.label(v);
  if(!i.tkey) return String(v);
  const k = i.tkey(v), L = lang || LANG;
  return (STRINGS[L] && STRINGS[L][k]) || STRINGS.en[k] || String(v);
}
function ddBuildT(){
  const map = {};
  Object.entries(DD).forEach(([key, list]) => {
    const i = DD_INFO[key];
    if(!i || !i.tkey || !Array.isArray(list)) return;
    list.forEach(o => { if(o.en || o.ar) map[i.tkey(o.value)] = o.builtIn ? { en: o.en, ar: o.ar } : { en: o.en || o.ar, ar: o.ar || o.en }; });
  });
  window.DD_T = map;
}
async function loadDropdowns(){
  try{ DD = (await apiFetch('/lists')) || {}; }catch(e){ DD = DD || {}; }
  ddBuildT();
  return DD;
}
function ddLabel(key, v){
  const o = (DD[key] || []).find(x => String(x.value) === String(v));
  const own = o && (LANG === 'ar' ? (o.ar || (!o.builtIn && o.en)) : (o.en || (!o.builtIn && o.ar)));
  return own || ddDefaultLabel(key, v);
}
// What a dropdown offers: the Admin's order without hidden options (the one already chosen always stays).
function ddValues(key, current){
  const list = DD[key];
  const vals = Array.isArray(list) ? list.filter(o => !o.hidden || String(o.value) === String(current)).map(o => o.value) : DD_INFO[key].def.slice();
  if(current != null && current !== '' && !vals.some(v => String(v) === String(current))) vals.push(current);
  return vals;
}
const ddHidden = (key, v) => (DD[key] || []).some(o => o.hidden && String(o.value) === String(v));
const ddPairs = (key, current) => ddValues(key, current).map(v => [String(v), ddLabel(key, v)]);
function ddOptionsHtml(key, current){
  return ddValues(key, current).map(v => `<option value="${escapeAttr(v)}" ${current != null && String(v) === String(current) ? 'selected' : ''}>${escapeHtml(ddLabel(key, v))}</option>`).join('');
}

/* ============================================================
   VIEW SWITCHING
   ============================================================ */
function goSite(){
  guidePageOn = false;
  stopAllChatPolling();
  appTabActive('home');
  document.getElementById('view-site').classList.add('active-view');
  document.getElementById('view-portal').classList.remove('active-view');
}
function goSiteAnchor(id){
  goSite();
  appTabActive(id === 'schedule' ? 'trips' : id === 'contact' ? 'contact' : 'home');
  setTimeout(()=>{ const el = document.getElementById(id); if(el) el.scrollIntoView({behavior:'smooth'}); }, 30);
}
function scrollToTop(){ window.scrollTo({top:0, behavior:'smooth'}); }

let guidePageOn = false; // the guide page is showing in the portal view
function goPortal(){
  guidePageOn = false;
  appTabActive('account');
  document.getElementById('view-site').classList.remove('active-view');
  document.getElementById('view-portal').classList.add('active-view');
  window.scrollTo({top:0});
  renderPortal();
}

function goPortalTab(tab){
  goPortal();
  if(!session) switchAuthTab(tab);
}


function renderPortal(){
  updateNavAuthUI();
  appTabAccountLabel();
  const waFab = document.getElementById('waFab');
  if(waFab) waFab.classList.toggle('hidden', !!session && session.type !== 'client');
  stopAllChatPolling();
  const authBox = document.getElementById('portal-auth');
  const clientBox = document.getElementById('portal-client');
  // The Makkah & Madinah guide page (from the side menu): shown instead of the dashboard.
  const guideBox = document.getElementById('portal-guide');
  if(guideBox) guideBox.classList.toggle('hidden', !(session && guidePageOn));
  if(session && guidePageOn){
    ['portal-auth', 'portal-client', 'portal-admin'].forEach(id => document.getElementById(id).classList.add('hidden'));
    showFirstLogin(false);
    document.getElementById('portalTitle').textContent = t('gd.title');
    renderGuidePage();
    return;
  }
  const adminBox = document.getElementById('portal-admin');
  const logoutBtn = document.getElementById('logoutBtn');
  const title = document.getElementById('portalTitle');
  authBox.classList.toggle('hidden', !!session);
  clientBox.classList.toggle('hidden', !session || session.type !== 'client');
  adminBox.classList.toggle('hidden', !session || session.type === 'client');
  if(logoutBtn) logoutBtn.classList.toggle('hidden', !session);
  if(!session){ stopAlerts(); title.textContent = t('portal.defaultTitle'); return; }
  if(session.type === 'client'){
    stopAlerts();
    const mustChange = !!(getStoredUser() || {}).mustChangeLogin;
    showFirstLogin(mustChange);
    if(mustChange){ clientBox.classList.add('hidden'); title.textContent = t('fl.title'); return; }
    renderClientDashboard(); return;
  }
  showFirstLogin(false);
  // The Admin and every employee use the same portal; each tab shows only with the right access.
  title.textContent = t('portal.staffTitle');
  setupStaffPortal();
}

/* First login with a temporary username/password (made by Customer Service from the contract):
   the client must choose their own before using the account. */
function showFirstLogin(on){
  let box = document.getElementById('firstLoginBox');
  if(!on){ if(box) box.remove(); return; }
  if(!box){
    box = document.createElement('div');
    box.id = 'firstLoginBox';
    document.getElementById('portal-client').insertAdjacentElement('beforebegin', box);
  }
  box.innerHTML = `
    <div class="auth-card fl-card">
      <p class="role-note">${ico('lock')}${escapeHtml(t('fl.hint'))}</p>
      <form onsubmit="return submitFirstLogin(event)" novalidate>
        <div class="field"><label>${escapeHtml(t('fl.username'))}</label><input id="fl-username" autocomplete="username" autocapitalize="none" maxlength="30" dir="ltr" required>
          <div class="role-note">${escapeHtml(t('fl.usernameHint'))}</div></div>
        <div class="field"><label>${escapeHtml(t('fl.password'))}</label><input id="fl-password" type="password" autocomplete="new-password" required minlength="8">
          <div class="role-note">${escapeHtml(t('portal.passwordHint'))}</div></div>
        <div class="field"><label>${escapeHtml(t('fl.password2'))}</label><input id="fl-password2" type="password" autocomplete="new-password" required></div>
        <button type="submit" class="btn btn-primary" style="width:100%; justify-content:center;">${escapeHtml(t('fl.save'))}</button>
        <div class="auth-error" id="fl-error"></div>
      </form>
    </div>`;
}
async function submitFirstLogin(e){
  e.preventDefault();
  const err = document.getElementById('fl-error');
  const username = document.getElementById('fl-username').value.trim().toLowerCase();
  const password = document.getElementById('fl-password').value;
  err.textContent = '';
  if(password !== document.getElementById('fl-password2').value){ err.textContent = t('fl.mismatch'); return false; }
  const btn = e.target.querySelector('[type="submit"]');
  btn.disabled = true;
  try{
    const data = await apiFetch('/me/first-login', { method: 'POST', body: JSON.stringify({ username, password }) });
    setStoredAuth(data.token, data.user);
    session = { type: data.user.role, username: data.user.username, displayName: data.user.name, position: '' };
    alert(t('fl.done').replace('{u}', data.user.username));
    renderPortal();
  }catch(x){ err.textContent = x.message; btn.disabled = false; }
  return false;
}

/* Customer Service: make a client's login from the contract (username = contract number, temporary password). */
let cdLoginResult = null; // shown once after "Create login" / "New password"
async function createClientLogin(contractNo, reset){
  if(reset && !await ffConfirm(t('lg.resetConfirm'))) return;
  try{
    const out = await apiFetch('/contracts/' + encodeURIComponent(contractNo) + (reset ? '/reset-login' : '/create-login'), { method: 'POST' });
    cdLoginResult = out.linkedTo ? { contractNo, linkedTo: out.linkedTo } : { contractNo, username: out.username, password: out.password, phone: out.phone };
  }catch(err){ alert(err.message); return; }
  await renderContractModal();
}
const loginWaText = (r, name) => `${waHello(name)}\nتم إنشاء حسابك على موقع Four Ferrets لمتابعة عقدك وحجز رحلاتك.\nالرابط: ${location.origin}\nاسم المستخدم: ${r.username}\nكلمة المرور المؤقتة: ${r.password}\nعند أول دخول سيُطلب منك اختيار اسم مستخدم وكلمة مرور جديدين.`;
function loginResultHtml(c){
  const r = cdLoginResult;
  if(!r || r.contractNo !== c.contractNo) return '';
  if(r.linkedTo) return `<div class="lg-result"><b>✓ ${escapeHtml(t('lg.linkedTo').replace('{u}', '@' + r.linkedTo))}</b></div>`;
  const name = c.client && c.client.name;
  return `
    <div class="lg-result" id="lgResult">
      <b>✓ ${escapeHtml(t('lg.ready'))}</b>
      <div class="lg-creds"><span>${escapeHtml(t('fl.usernameShort'))}</span><code dir="ltr">${escapeHtml(r.username)}</code>
        <span>${escapeHtml(t('lg.tempPassword'))}</span><code dir="ltr">${escapeHtml(r.password)}</code></div>
      <p class="role-note" style="margin:6px 0;">${escapeHtml(t('lg.onceNote'))}</p>
      <div class="lg-actions">
        ${r.phone ? waBtn(r.phone, loginWaText(r, name)) : ''}
        <button type="button" class="small-btn" onclick="copyLoginResult()">${escapeHtml(t('lg.copy'))}</button>
        <button type="button" class="small-btn" onclick="printLoginSlip()">${ico('printer')} ${escapeHtml(t('lg.print'))}</button>
      </div>
    </div>`;
}
function copyLoginResult(){
  const r = cdLoginResult;
  if(!r) return;
  const text = loginWaText(r, cdCurrent && cdCurrent.client && cdCurrent.client.name);
  (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => alert(t('lg.copied'))).catch(() => ffPrompt(t('lg.copy'), text));
}
function printLoginSlip(){
  const r = cdLoginResult;
  if(!r) return;
  const w = window.open('', '_blank', 'width=480,height=560');
  if(!w) return;
  const name = (cdCurrent && cdCurrent.client && cdCurrent.client.name) || '';
  w.document.write(`<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>Four Ferrets</title>
    <style>body{font-family:Arial,sans-serif;padding:24px;color:#181410}h2{margin:0 0 4px}.box{border:1px dashed #999;border-radius:8px;padding:16px;margin:16px 0}
    .row{display:flex;justify-content:space-between;margin:8px 0;font-size:16px}code{font-size:20px;font-weight:bold;letter-spacing:1px}</style></head><body>
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:6px"><img src="${escapeAttr(new URL(PR_LOGO, location.href).href)}" alt="" style="height:56px;width:auto"><h2 style="margin:0">Four Ferrets</h2></div><div>${escapeHtml(name)}${sep()}عقد ${escapeHtml(r.contractNo)}</div>
    <div class="box"><div class="row"><span>الموقع</span><span dir="ltr">${escapeHtml(location.origin)}</span></div>
    <div class="row"><span>اسم المستخدم</span><code dir="ltr">${escapeHtml(r.username)}</code></div>
    <div class="row"><span>كلمة المرور المؤقتة</span><code dir="ltr">${escapeHtml(r.password)}</code></div></div>
    <p>عند أول دخول سيُطلب منك اختيار اسم مستخدم وكلمة مرور جديدين.</p>
    <script>window.onload=function(){window.print()}<\/script></body></html>`);
  w.document.close();
}

/* Each tab's data is loaded the first time the tab is opened (not all at once when the portal
   opens), which keeps the portal quick. Later changes refresh it as before. */
let staffTabs = {};
let tabsLoaded = new Set();
function loadTab(tab){
  if(!tab || tabsLoaded.has(tab) || !staffTabs[tab]) return;
  tabsLoaded.add(tab);
  const admin = isAdminUser();
  // Everything a tab starts loading; the skeleton stays until all of it has arrived.
  const jobs = [];
  const w = (p) => { jobs.push(Promise.resolve(p)); };
  const loaders = {
    clients: () => w(renderAdminClients()),
    contracts: () => w(renderAdminContracts()),
    chat: () => w(renderSupportConversations()),
    reservations: () => {
      if(canPower('approve') || canPower('bookingAlerts')){ w(renderAwaiting()); w(renderPushBox()); }
      if(canPower('reserve')){ w(renderMyBookings()); w(renderMyPlaceRequests()); w(loadBkCatalog().then(() => loadRoomTrips())); }
      if(canPower('payment')) w(renderUnpaid());
      if(canPower('bookings')) w(renderAdminReservations());
      if(canPower('prices')) w(renderExtraPrices());
      if(canPower('approveDiscount')) w(renderDiscountRequests());
    },
    schedule: () => { w(renderAdminSchedule()); w(renderPlaceRequests()); },
    triplive: () => { w(loadDropdowns().then(renderTripLive)); w(renderGuideAdmin()); },
    inbox: () => w(renderAdminInbox()),
    offers: () => w(renderAdminOffers()),
    hajj: () => w(loadHajjSeasons()),
    reports: () => w(loadReportsList()),
    staff: () => {
      ['staffEmployeesCard', 'staffCreateCard'].forEach(id => { const el = document.getElementById(id); if(el) el.classList.toggle('hidden', !admin); });
      document.getElementById('backupsCard').classList.toggle('hidden', !canPower('backups'));
      document.getElementById('ddCard').classList.toggle('hidden', !admin);
      document.getElementById('hotelsCard').classList.toggle('hidden', !admin);
      document.getElementById('auditCard').classList.toggle('hidden', !admin);
      if(admin) w(renderAudit());
      if(admin) w(loadDropdowns().then(() => renderHotelsAdmin()));
      w(renderAdminStaff()); w(renderBackups());
      if(admin) w(renderDropdownAdmin());
    }
  };
  if(!loaders[tab]) return;
  const done = panelSkeleton(tab);
  try{ loaders[tab](); }catch(e){ jobs.push(Promise.reject(e)); }
  Promise.allSettled(jobs).then(done);
}

/* Skeleton while a dashboard section loads for the first time: grey shapes in the section's own
   layout (list + details, or a table) that shimmer, then the real content fades in. */
const PANEL_SK_SPLIT = ['clients', 'chat'];
function panelSkeleton(tab){
  const panel = document.getElementById('adminPanel' + tab.charAt(0).toUpperCase() + tab.slice(1));
  if(!panel) return () => {};
  const line = (w, cls = '') => `<span class="sk ${cls}" style="width:${w}%"></span>`;
  const rows = (n) => Array.from({ length: n }, (_, i) => `<div class="psk-row"><span class="sk psk-dot"></span>
      <span class="psk-cells">${line([62, 48, 70, 55, 44, 66, 52][i % 7])}${line([34, 28, 40, 30][i % 4], 'psk-sub')}</span>${line(14, 'psk-end')}</div>`).join('');
  const card = (inner) => `<div class="dash-card psk-card">${inner}</div>`;
  const head = `${line(28, 'psk-title')}<div class="psk-tools">${line(22, 'psk-pill')}${line(14, 'psk-pill')}${line(12, 'psk-pill')}</div>`;
  const html = PANEL_SK_SPLIT.includes(tab)
    ? `<div class="two-col">${card(line(40, 'psk-title') + rows(6))}${card(line(50, 'psk-title') + line(80) + line(65) + line(72) + '<span class="sk psk-block"></span>')}</div>`
    : (tab === 'contracts' ? `<div class="psk-tiles">${card(line(45) + line(60, 'psk-big')).repeat(4)}</div>` : '')
      + card(head + rows(7));
  const sk = document.createElement('div');
  sk.className = 'panel-sk'; sk.setAttribute('aria-hidden', 'true'); sk.innerHTML = html;
  panel.prepend(sk);
  panel.classList.add('is-loading'); panel.setAttribute('aria-busy', 'true');
  const shownAt = Date.now();
  let finished = false;
  const finish = () => {
    if(finished) return; finished = true;
    // Keep it at least a moment so a fast load doesn't flash.
    setTimeout(() => {
      sk.remove();
      panel.classList.remove('is-loading'); panel.removeAttribute('aria-busy');
      panel.classList.add('just-loaded');
      setTimeout(() => panel.classList.remove('just-loaded'), 400);
    }, Math.max(0, 300 - (Date.now() - shownAt)));
  };
  setTimeout(finish, 15000); // never stuck if the server doesn't answer
  return finish;
}

// Which tabs this person sees (the Admin sees all), then draw what they may open.
async function setupStaffPortal(){
  await setupContractAccess();
  const admin = isAdminUser();
  const tabs = {
    clients: canPower('clients'), contracts: canSeeContracts(), chat: canPower('chat'),
    reservations: admin || ['reserve', 'payment', 'bookings', 'approve', 'bookingAlerts', 'approveDiscount', 'prices'].some(canPower),
    schedule: canPower('schedule'), triplive: canPower('schedule') || canPower('tripUpdates'), inbox: canPower('inbox'), offers: canPower('offers'),
    hajj: canPower('hajj') || canPower('payment') || canPower('hajjSeasons'), reports: canPower('reports'), staff: admin || canPower('backups')
  };
  Object.entries(tabs).forEach(([tab, on]) => { const btn = document.getElementById('tabBtn-' + tab); if(btn) btn.classList.toggle('hidden', !on); });
  document.getElementById('staffNoAccess').classList.toggle('hidden', Object.values(tabs).some(Boolean));
  document.getElementById('allBookingsCard').classList.toggle('hidden', !canPower('bookings'));
  // After a page refresh: back to the tab that was open (if still allowed).
  if(restoreTab && tabs[restoreTab]) switchAdminTab(restoreTab);
  restoreTab = null;
  // Stay on the open tab if allowed, else go to the first allowed one.
  const open = document.querySelector('#portal-admin .admin-panel.active');
  const openTab = open ? open.id.replace('adminPanel', '').toLowerCase() : '';
  if(!tabs[openTab] && openTab !== 'notifications'){ const first = Object.keys(tabs).find(k => tabs[k]); if(first) switchAdminTab(first); }
  staffTabs = tabs;
  tabsLoaded = new Set(); // (language switch / login: draw again when opened)
  selectedSupportChatUser = null;
  const openNow = document.querySelector('#portal-admin .admin-panel.active');
  loadTab(openNow ? openNow.id.replace('adminPanel', '').toLowerCase() : '');
  startAlerts();
  requestAnimationFrame(adminTabIndicator); // tabs shown/hidden or language changed
  // Opened from a phone notification: go to the waiting requests.
  if(location.hash === '#booking-requests' && tabs.reservations){ history.replaceState(null, '', location.pathname + location.search); openBookingRequests(); }
  staffHashOpen();
}

function doLogout(){
  // Stop this device's notifications first, then remove the login cookie.
  const bye = session ? pushForgetDevice() : Promise.resolve();
  Promise.resolve(bye).catch(() => {}).then(() => fetch(API_BASE + '/auth/logout', { method: 'POST', credentials: 'include', headers: apiAuthHeaders({}, 'POST') }).catch(() => {}));
  clearStoredAuth();
  session = null;
  ffForgetPhotos();
  adminActiveClient = null;
  editingScheduleId = null;
  ['contractModal', 'importModal', 'newContractModal'].forEach(closeModal);

  // Clear any leftover text in the login/signup forms.
  const loginForm = document.getElementById('panelLogin')?.querySelector('form');
  const signupForm = document.getElementById('panelSignup')?.querySelector('form');
  if(loginForm) loginForm.reset();
  if(signupForm) signupForm.reset();
  document.getElementById('loginError').textContent = '';
  document.getElementById('signupError').textContent = '';
  document.getElementById('signupError').classList.remove('is-success');
  switchAuthTab('login');

  renderPortal();
  goSite();
  scrollToTop();
}

/* ============================================================
   PROFILE PHOTOS (private: loaded with the login, never a public link)
   ============================================================ */
let ffPhotoCache = {}; // username → picture address in memory, or null (no photo)
async function ffPhotoUrl(username, fresh){
  const k = String(username || '').toLowerCase();
  if(!k) return null;
  if(!fresh && k in ffPhotoCache) return ffPhotoCache[k];
  // The built-in Admin account has no profile to hold a photo: don't ask the server.
  if(isAdminUser() && session && k === String(session.username || '').toLowerCase()) return (ffPhotoCache[k] = null);
  try{
    const res = await fetch(`${API_BASE}/photos/${encodeURIComponent(k)}`, { credentials: 'include', headers: apiAuthHeaders() });
    const url = res.status === 200 ? URL.createObjectURL(await res.blob()) : null;
    if(ffPhotoCache[k]) URL.revokeObjectURL(ffPhotoCache[k]);
    return (ffPhotoCache[k] = url);
  }catch(e){ return null; }
}
function ffForgetPhotos(){ Object.values(ffPhotoCache).forEach(u => { if(u) URL.revokeObjectURL(u); }); ffPhotoCache = {}; }
// Show the photo in every [data-photo-of] circle (the first letter stays when there is none).
function ffFillPhotos(root = document){
  root.querySelectorAll('[data-photo-of]').forEach(async el => {
    const url = el.dataset.photoOf ? await ffPhotoUrl(el.dataset.photoOf) : null;
    el.style.backgroundImage = url ? `url("${url}")` : '';
    el.classList.toggle('has-photo', !!url);
    const box = el.closest('.ph-box'); if(box) box.classList.toggle('has-photo', !!url);
  });
}
// A photo + "Add / Change photo" and "Remove" buttons.
function ffPhotoBox(username, name){
  return `<div class="ph-box">
    <div class="ph-avatar" data-photo-of="${escapeAttr(username)}">${escapeHtml(String(name || username || '?').trim().charAt(0).toUpperCase())}</div>
    <div class="ph-actions">
      <button type="button" class="small-btn" onclick="ffPickPhoto(${jsArg(username)})">${ico('camera')} <span class="ph-l-add">${escapeHtml(t('pf.add'))}</span><span class="ph-l-change">${escapeHtml(t('pf.change'))}</span></button>
      <button type="button" class="small-btn ph-remove" onclick="ffRemovePhoto(${jsArg(username)})">${escapeHtml(t('pf.remove'))}</button>
    </div></div>`;
}
// Square, at most 512 px, saved as JPG (small to upload; the phone's location data is left out).
function ffSquarePhoto(file, size = 512){
  return new Promise((ok, bad) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(img.naturalWidth, img.naturalHeight), c = document.createElement('canvas');
      c.width = c.height = Math.min(size, s);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u);
      c.toBlob(b => b ? ok(b) : bad(new Error(t('pf.bad'))), 'image/jpeg', 0.88);
    };
    img.onerror = () => { URL.revokeObjectURL(u); bad(new Error(t('pf.bad'))); };
    img.src = u;
  });
}
function ffPickPhoto(username){
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = async () => {
    const f = inp.files && inp.files[0]; if(!f) return;
    document.querySelectorAll('.ph-box').forEach(b => b.classList.add('is-busy'));
    try{
      const fd = new FormData(); fd.append('file', await ffSquarePhoto(f), 'photo.jpg');
      await apiFetch('/photos/' + encodeURIComponent(username), { method: 'PUT', body: fd });
      await ffPhotoUrl(username, true);
      ffFillPhotos();
    }catch(err){ alert(err.message); }
    document.querySelectorAll('.ph-box').forEach(b => b.classList.remove('is-busy'));
  };
  inp.click();
}
async function ffRemovePhoto(username){
  if(!await ffConfirm(t('pf.removeConfirm'))) return;
  try{
    await apiFetch('/photos/' + encodeURIComponent(username), { method: 'DELETE' });
    const k = String(username).toLowerCase();
    if(ffPhotoCache[k]) URL.revokeObjectURL(ffPhotoCache[k]);
    ffPhotoCache[k] = null;
    ffFillPhotos();
  }catch(err){ alert(err.message); }
}

/* ============================================================
   NAV: avatar + dropdown (Account Settings / Privacy / Log out)
   ============================================================ */
function updateNavAuthUI(){
  const authBtns = document.getElementById('navAuthButtons');
  const userMenu = document.getElementById('userMenu');
  const avatarBtn = document.getElementById('avatarBtn');
  const nameBox = document.getElementById('userDropdownName');
  const roleBox = document.getElementById('userDropdownRole');

  if(!session){
    ffForgetPhotos();
    avatarBtn.removeAttribute('data-photo-of'); avatarBtn.style.backgroundImage = ''; avatarBtn.classList.remove('has-photo');
    authBtns.classList.remove('hidden');
    userMenu.classList.add('hidden');
    const topLang = document.querySelector('.nav .lang-toggle'); if(topLang) topLang.classList.remove('hidden'); // visitors need it
    updateChatWidgetVisibility();
    return;
  }

  authBtns.classList.add('hidden');
  userMenu.classList.remove('hidden');
  // Logged in: the language switch is in the side menu, so the one in the top bar is hidden.
  const topLang = document.querySelector('.nav .lang-toggle'); if(topLang) topLang.classList.add('hidden');
  updateChatWidgetVisibility();

  const label = session.displayName || session.username;
  avatarBtn.textContent = label.trim().charAt(0).toUpperCase();
  avatarBtn.dataset.photoOf = session.username || '';
  ffFillPhotos(userMenu);
  nameBox.textContent = label;
  const snAv = document.getElementById('sideNavAvatar');
  if(snAv){ snAv.textContent = avatarBtn.textContent; snAv.dataset.photoOf = session.username || ''; }
  const roleKey = { admin:'menu.roleAdmin', client:'menu.roleClient' }[session.type] || 'menu.roleStaff';
  // Employees see their position (set by the Admin), e.g. "Accountant".
  const pos = session.type !== 'admin' && session.type !== 'client' ? (staffPosition(session) || session.position) : '';
  roleBox.textContent = pos || t(roleKey);
}

/* Side menu (the avatar opens it), kept simple: Home, Dashboard, Notifications (staff) at the top;
   Settings and Support lower down; the person at the bottom with a log-out button.
   It slides in from the reading end (right in English, left in Arabic). */
// How many things are waiting: the bell's number (booking requests) when the bell is on, else the
// red counts on the dashboard sections.
function snNotifCount(){ return lastAlertTotal || 0; }
function renderSideNav(){
  const main = document.getElementById('sideNavMain');
  if(!main) return;
  const onPortal = document.getElementById('view-portal').classList.contains('active-view');
  const onNotif = onPortal && document.getElementById('adminPanelNotifications').classList.contains('active');
  const staff = session && session.type !== 'client';
  const n = staff ? snNotifCount() : 0;
  document.querySelectorAll('#sideNav .sn-lang-btns button').forEach(b => {
    const on = b.dataset.lang === LANG; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  const item = (key, icon, label, current, extra = '') =>
    `<button type="button" class="sn-item ${current ? 'is-current' : ''}" ${current ? 'aria-current="page"' : ''} data-sn="${key}">${ico(icon)}<span>${escapeHtml(label)}</span>${extra}</button>`;
  main.innerHTML = item('home', 'home', t('sn.home'), !onPortal)
    + item('dashboard', 'grid', t('menu.dashboard'), onPortal && !onNotif && !guidePageOn)
    + item('guide', 'map', t('gd.title'), onPortal && guidePageOn)
    + (staff ? item('notifications', 'bell', t('sn.notifications'), onNotif,
        n ? `<span class="sn-badge" aria-label="${escapeAttr(tn('sn.waitingN', n))}">${escapeHtml(n > 99 ? '99+' : localizeNumber(n))}</span>` : '') : '');
}
document.addEventListener('click', (e) => {
  const it = e.target.closest && e.target.closest('#sideNav [data-sn]');
  if(!it) return;
  const go = it.dataset.sn;
  closeUserMenu();
  if(go === 'home'){ goSite(); scrollToTop(); }
  else if(go === 'dashboard') goPortal();
  else if(go === 'notifications') openNotifications();
  else if(go === 'guide') openGuidePage();
});
function toggleUserMenu(e){
  if(e) e.stopPropagation();
  const sn = document.getElementById('sideNav');
  if(!sn) return;
  if(!sn.classList.contains('hidden')){ closeUserMenu(); return; }
  renderSideNav();
  ffFillPhotos(sn);
  sn.classList.remove('hidden', 'is-closing');
  document.documentElement.classList.add('sn-open');
  if(window.lenis) window.lenis.stop();
  const btn = document.getElementById('avatarBtn'); if(btn) btn.setAttribute('aria-expanded', 'true');
}
function closeUserMenu(){
  const sn = document.getElementById('sideNav');
  if(!sn || sn.classList.contains('hidden') || sn.classList.contains('is-closing')) return;
  const done = () => { sn.classList.add('hidden'); sn.classList.remove('is-closing'); };
  document.documentElement.classList.remove('sn-open');
  if(window.lenis) window.lenis.start();
  const btn = document.getElementById('avatarBtn'); if(btn) btn.setAttribute('aria-expanded', 'false');
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){ done(); return; }
  sn.classList.add('is-closing');   // slides out, then hides
  setTimeout(done, 220);
}

/* ============================================================
   MODALS: Account Settings + Privacy
   ============================================================ */
function openModal(id){ document.getElementById(id).classList.remove('hidden'); }
function closeModal(id){ document.getElementById(id).classList.add('hidden'); }

/* ============================================================
   SITE MESSAGES: the website's own boxes instead of the browser's
   alert / confirm / prompt. ffConfirm and ffPrompt return a Promise
   (await them). alert() is replaced everywhere by ffAlert.
   ============================================================ */
const ffDialogQueue = [];
let ffDialogOpen = false;
function ffDialog(kind, message, value){
  return new Promise(resolve => { ffDialogQueue.push({ kind, message, value, resolve }); ffDialogNext(); });
}
function ffDialogNext(){
  if(ffDialogOpen || !ffDialogQueue.length) return;
  ffDialogOpen = true;
  const { kind, message, value, resolve } = ffDialogQueue.shift();
  const lastFocus = document.activeElement;
  const box = document.createElement('div');
  box.className = 'ff-dialog-overlay';
  box.setAttribute('role', kind === 'alert' ? 'alertdialog' : 'dialog');
  box.setAttribute('aria-modal', 'true');
  const tr = (k, en) => (typeof t === 'function' && t(k) !== k ? t(k) : en);
  const icon = '';
  box.innerHTML = `<div class="ff-dialog ff-dialog-${kind}">
      <div class="ff-dialog-head"><span class="ff-dialog-icon" aria-hidden="true">${icon}</span><img src="assets/icons/icon-192.png" alt="" class="ff-dialog-logo" onerror="this.remove()"><b>Four Ferrets</b></div>
      <p class="ff-dialog-msg"></p>
      ${kind === 'prompt' ? '<input class="ff-dialog-input" type="text" maxlength="500">' : ''}
      <div class="ff-dialog-actions">
        ${kind === 'alert' ? '' : `<button type="button" class="btn btn-ghost ff-dialog-no">${escapeHtml(tr('dlg.cancel', 'Cancel'))}</button>`}
        <button type="button" class="btn btn-primary ff-dialog-yes">${escapeHtml(tr('dlg.ok', 'OK'))}</button>
      </div></div>`;
  box.querySelector('.ff-dialog-msg').textContent = String(message == null ? '' : message);
  const input = box.querySelector('.ff-dialog-input');
  if(input && value != null) input.value = value;
  document.body.appendChild(box);
  const done = (ok) => {
    document.removeEventListener('keydown', onKey, true);
    box.remove();
    ffDialogOpen = false;
    if(lastFocus && lastFocus.focus && document.contains(lastFocus)) try{ lastFocus.focus({ preventScroll: true }); }catch(e){}
    resolve(kind === 'prompt' ? (ok ? input.value : null) : kind === 'confirm' ? ok : undefined);
    ffDialogNext();
  };
  const onKey = (e) => {
    if(e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); done(kind === 'alert'); }
    else if(e.key === 'Enter' && (kind !== 'confirm' || document.activeElement !== box.querySelector('.ff-dialog-no'))){ e.preventDefault(); e.stopPropagation(); done(true); }
    else if(e.key === 'Tab'){ // keep focus inside the box
      const f = [...box.querySelectorAll('button, input')];
      const i = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  };
  document.addEventListener('keydown', onKey, true);
  box.querySelector('.ff-dialog-yes').onclick = () => done(true);
  const no = box.querySelector('.ff-dialog-no');
  if(no) no.onclick = () => done(false);
  box.addEventListener('click', (e) => { if(e.target === box && kind === 'alert') done(true); });
  (input || box.querySelector('.ff-dialog-yes')).focus();
  if(input) input.select();
}
const ffAlert = (m) => ffDialog('alert', m);
const ffConfirm = (m) => ffDialog('confirm', m);
const ffPrompt = (m, v) => ffDialog('prompt', m, v);
window.alert = (m) => { ffAlert(m); };

/* Form checks: the website's own message under the field, not the browser's bubble. */
function ffFieldMessage(el){
  const v = el.validity, tr = (k, en) => (t(k) !== k ? t(k) : en);
  if(v.valueMissing) return el.type === 'checkbox' ? tr('v.tick', 'Please tick this box.') : el.type === 'file' ? tr('v.file', 'Please choose a file.') : el.tagName === 'SELECT' ? tr('v.choose', 'Please choose one.') : tr('v.required', 'Please fill in this field.');
  if(v.typeMismatch) return el.type === 'email' ? tr('v.email', 'Enter a correct email address.') : tr('v.format', 'This is not written correctly.');
  if(v.tooShort) return tr('v.tooShort', 'Too short: at least {n} characters.').replace('{n}', el.minLength);
  if(v.rangeUnderflow) return tr('v.min', 'The smallest allowed is {n}.').replace('{n}', el.min);
  if(v.rangeOverflow) return tr('v.max', 'The largest allowed is {n}.').replace('{n}', el.max);
  if(v.stepMismatch || v.badInput) return tr('v.number', 'Enter a correct number.');
  if(v.patternMismatch) return el.title || tr('v.format', 'This is not written correctly.');
  return el.validationMessage;
}
function ffClearField(el){
  el.classList.remove('ff-invalid');
  const n = el.nextElementSibling;
  if(n && n.classList.contains('ff-field-msg')) n.remove();
}
document.addEventListener('invalid', (e) => {
  const el = e.target;
  if(!el || !el.validity) return;
  e.preventDefault(); // no browser bubble
  ffClearField(el);
  el.classList.add('ff-invalid');
  const msg = document.createElement('span');
  msg.className = 'ff-field-msg';
  msg.setAttribute('role', 'alert');
  msg.textContent = '' + ffFieldMessage(el);
  el.insertAdjacentElement('afterend', msg);
  // scroll to and focus the first wrong field of the form
  const form = el.form;
  const first = form ? [...form.elements].find(x => x.validity && !x.validity.valid) : el;
  if(first === el){ el.scrollIntoView({ block: 'center', behavior: 'smooth' }); try{ el.focus({ preventScroll: true }); }catch(err){} }
}, true);
['input', 'change'].forEach(ev => document.addEventListener(ev, (e) => {
  const el = e.target;
  if(el && el.classList && el.classList.contains('ff-invalid') && el.validity && el.validity.valid) ffClearField(el);
}, true));

function openPrivacyModal(){ openModal('privacyModal'); }

async function openAccountSettings(){
  syncDeleteAccountBox();
  const delPw = document.getElementById('del-password'); if(delPw) delPw.value = '';
  const delMsg = document.getElementById('deleteAccountMsg'); if(delMsg) delMsg.textContent = '';
  document.getElementById('settingsProfileMsg').textContent = '';
  document.getElementById('settingsPasswordMsg').textContent = '';
  document.getElementById('settingsProfileMsg').classList.remove('is-success');
  document.getElementById('settingsPasswordMsg').classList.remove('is-success');

  try{
    const profile = await apiFetch('/me/profile');
    const phBox = document.getElementById('setPhotoBox');
    if(phBox){ phBox.innerHTML = profile.builtIn ? '' : `<label>${escapeHtml(t('pf.title'))}</label>${ffPhotoBox(profile.username, profile.name)}`; ffFillPhotos(phBox); }
    if(profile.builtIn){
      document.getElementById('set-name').value = profile.name || '';
      document.getElementById('set-email').value = '';
      document.getElementById('set-phone').value = '';
      document.getElementById('set-address').value = '';
      document.getElementById('settingsProfileMsg').textContent = t('settings.builtInAdminNote');
    } else {
      document.getElementById('set-name').value = profile.name || '';
      document.getElementById('set-email').value = profile.email || '';
      document.getElementById('set-phone').value = profile.phone || '';
      document.getElementById('set-address').value = profile.address || '';
    }
  }catch(err){
    document.getElementById('settingsProfileMsg').textContent = err.message;
  }

  openModal('accountSettingsModal');
}

async function saveMyProfile(e){
  e.preventDefault();
  const msgBox = document.getElementById('settingsProfileMsg');
  msgBox.classList.remove('is-success');
  msgBox.textContent = '';

  const body = {
    name: document.getElementById('set-name').value.trim(),
    email: document.getElementById('set-email').value.trim(),
    phone: document.getElementById('set-phone').value.trim(),
    address: document.getElementById('set-address').value.trim()
  };

  try{
    const updated = await apiFetch('/me/profile', { method: 'PUT', body: JSON.stringify(body) });
    session.displayName = updated.name;
    const storedUser = getStoredUser();
    if(storedUser){
      storedUser.name = updated.name;
      storedUser.email = updated.email;
      storedUser.phone = updated.phone;
      setStoredAuth(getToken(), storedUser);
    }
    updateNavAuthUI();
    msgBox.classList.add('is-success');
    msgBox.textContent = t('settings.profileSuccess');
  }catch(err){
    msgBox.textContent = err.message;
  }
  return false;
}

async function changeMyPassword(e){
  e.preventDefault();
  const msgBox = document.getElementById('settingsPasswordMsg');
  msgBox.classList.remove('is-success');
  msgBox.textContent = '';

  const currentPassword = document.getElementById('set-current-password').value;
  const newPassword = document.getElementById('set-new-password').value;

  if(!isStrongPassword(newPassword)){
    msgBox.textContent = t('err.weakPassword');
    return false;
  }

  try{
    // Other devices are logged out; this one gets a fresh login.
    const r = await apiFetch('/me/password', { method: 'PUT', body: JSON.stringify({ currentPassword, newPassword }) });
    if(r && r.token){ const u = getStoredUser(); if(u) setStoredAuth(r.token, u); }
    document.getElementById('set-current-password').value = '';
    document.getElementById('set-new-password').value = '';
    msgBox.classList.add('is-success');
    msgBox.textContent = t('settings.passwordSuccess');
  }catch(err){
    msgBox.textContent = err.message;
  }
  return false;
}

function switchAuthTab(tab){
  document.getElementById('tabLoginBtn').classList.toggle('active', tab==='login');
  document.getElementById('tabSignupBtn').classList.toggle('active', tab==='signup');
  document.getElementById('panelLogin').classList.toggle('active', tab==='login');
  document.getElementById('panelSignup').classList.toggle('active', tab==='signup');
}

/* ============================================================
   AUTH (Client / Manager / Admin) — talks to /api/auth/*
   ============================================================ */
async function handleLogin(e){
  e.preventDefault();
  const username = document.getElementById('li-username').value.trim();
  const password = document.getElementById('li-password').value;
  const errBox = document.getElementById('loginError');
  errBox.textContent = '';

  try{
    const data = await apiFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });
    setStoredAuth(data.token, data.user);
    session = { type: data.user.role, username: data.user.username, displayName: data.user.name, position: data.user.position || '', department: data.user.department || '', level: data.user.level || '' };
    renderPortal();
  }catch(err){
    errBox.textContent = err.data && err.data.offHours ? offHoursText(err.data.workHours) : (err.message || t('err.loginFailed'));
  }
  return false;
}

// At least 8 characters, with a lowercase letter, an uppercase letter,
// a number, and a special character. Mirrors the backend's rule.
const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
function isStrongPassword(pw){ return STRONG_PASSWORD_REGEX.test(pw); }

async function handleSignup(e){
  e.preventDefault();
  const name = document.getElementById('su-name').value.trim();
  const username = document.getElementById('su-username').value.trim().toLowerCase();
  const password = document.getElementById('su-password').value;
  const email = document.getElementById('su-email').value.trim();
  const phone = document.getElementById('su-phone').value.trim();
  const address = document.getElementById('su-address').value.trim();
  const errBox = document.getElementById('signupError');
  errBox.textContent = '';
  errBox.classList.remove('is-success');

  if(!isStrongPassword(password)){
    errBox.textContent = t('err.weakPassword');
    return false;
  }

  try{
    const data = await apiFetch('/auth/signup', {
      method: 'POST',
      // Sign-up always creates a client account; staff accounts are made by the Admin.
      body: JSON.stringify({ name, username, password, email, phone, address })
    });

    setStoredAuth(data.token, data.user);
    session = { type: data.user.role, username: data.user.username, displayName: data.user.name, position: data.user.position || '', department: data.user.department || '', level: data.user.level || '' };
    renderPortal();
  }catch(err){
    errBox.textContent = err.message || t('err.usernameRequired');
  }
  return false;
}

/* ============================================================
   DATE / FORMAT HELPERS
   ============================================================ */
const ARABIC_DIGIT_MAP = {'0':'٠','1':'١','2':'٢','3':'٣','4':'٤','5':'٥','6':'٦','7':'٧','8':'٨','9':'٩'};
function toArabicDigits(value){
  return String(value).replace(/[0-9]/g, d => ARABIC_DIGIT_MAP[d]);
}
function localizeNumber(value){
  return LANG === 'ar' ? toArabicDigits(value).replace(/([٠-٩])\.([٠-٩])/g, '$1٫$2') : String(value);
}

// The same day in the Hijri (Umm al-Qura) calendar, e.g. "12 Jumada I 1448 AH". '' if the browser can't.
function fmtHijri(iso){
  if(!iso || iso.length < 10) return '';
  const d = new Date(iso.slice(0, 10) + 'T12:00:00');
  if(isNaN(d)) return '';
  try{
    return new Intl.DateTimeFormat(LANG === 'ar' ? 'ar-SA-u-ca-islamic-umalqura-nu-arab' : 'en-u-ca-islamic-umalqura', { day:'numeric', month:'short', year:'numeric' }).format(d);
  }catch(e){ return ''; }
}
// The "from → to" arrow, pointing the reading direction (← in Arabic).
const rarr = () => (LANG === 'ar' ? '←' : '→');
// Separator between short facts ("9 nights · 40 seats"). Arabic uses its comma: a middle dot next to
// Arabic digits reads like the Arabic zero (٠), so "٤٠ ·" could be read as ٤٠٠.
const sep = () => (LANG === 'ar' ? '، ' : ' · ');
// Counted words ("3 contracts"): a string may hold its forms split by "|". English: one|other.
// Arabic: one|two|few (3–10)|many (11–99)|other (100+, 0), e.g. عقد واحد|عقدان|{n} عقود|{n} عقدًا|{n} عقد.
function tp(key, n){
  const forms = t(key).split('|');
  if(forms.length === 1) return forms[0];
  n = Math.abs(Number(n) || 0);
  if(LANG === 'ar'){
    const i = { one: 0, two: 1, few: 2, many: 3, other: 4, zero: 4 }[new Intl.PluralRules('ar').select(n)];
    return forms[Math.min(i, forms.length - 1)];
  }
  return forms[n === 1 ? 0 : 1] || forms[0];
}
// The right form with the number put in.
const tn = (key, n) => tp(key, n).replace('{n}', localizeNumber(n));
// "9 nights" with the right Arabic form: ليلة واحدة، ليلتان، ٣–١٠ ليالٍ، ١١ وأكثر ليلة.
function nightsWord(n){
  n = Number(n) || 0;
  if(LANG !== 'ar') return `${localizeNumber(n)} ${n === 1 ? 'night' : 'nights'}`;
  const form = new Intl.PluralRules('ar').select(n);
  if(form === 'one') return 'ليلة واحدة';
  if(form === 'two') return 'ليلتان';
  return `${localizeNumber(n)} ${form === 'few' ? 'ليالٍ' : 'ليلة'}`;
}

// A date with its Hijri date in small text after it.
function fmtDateH(iso){
  const h = fmtHijri(iso);
  return fmtDate(iso) + (h ? ` <small class="hijri">${escapeHtml(h)}</small>` : '');
}

function fmtDate(iso){
  if(!iso) return '—';
  const d = new Date(iso + (iso.length===10 ? 'T00:00:00' : ''));
  if(isNaN(d)) return escapeHtml(iso); // shown as HTML by the callers, so never raw
  const locale = LANG === 'ar' ? 'ar-EG' : 'en-US';
  const formatted = d.toLocaleDateString(locale, {year:'numeric', month:'short', day:'numeric'});
  return LANG === 'ar' ? toArabicDigits(formatted) : formatted;
}
function daysUntil(iso){
  const now = new Date();
  const d = new Date(iso + 'T00:00:00');
  return Math.ceil((d - now) / 86400000);
}
function tripStatus(trip){
  const now = new Date();
  const start = new Date(trip.start + 'T00:00:00');
  const end = new Date((trip.end||trip.start) + 'T00:00:00');
  if(end < now) return {label:t('status.completed'), cls:'badge-done'};
  if(start <= now && now <= end) return {label:t('status.inprogress'), cls:'badge-active'};
  return {label:t('status.upcoming'), cls:'badge-upcoming'};
}

/* ============================================================
   CLIENT DASHBOARD — /api/me/*
   ============================================================ */
async function reserveTrip(scheduleId){
  if(!await ffConfirm(t('dash.reserveConfirm'))) return;
  try{
    await apiFetch('/me/reservations', { method: 'POST', body: JSON.stringify({ scheduleId }) });
    alert(t('dash.reserveSuccess'));
  }catch(err){
    alert(err.message);
  }
  await renderClientDashboard();
}

// One traveller's extra fees on a booking, at the prices it was booked with.
function travelerFee(r, x){
  const p = r.extraPrices || {};
  const price = (k) => { const v = p[k]; return v == null ? 0 : typeof v === 'number' ? v : (Number(v[x.age || 'adult']) || 0); };
  const perNight = (k) => p[k] && typeof p[k] === 'object' && p[k].unit === 'night';
  let s = travExtras(x).reduce((a, k) => a + price(k) * (perNight(k) ? (r.extraNights || 0) : 1), 0);
  if(x.extraPerson) s += price('extraPerson');
  return s;
}

// One reservation in the client portal: trip, status and, for bookings with travellers,
// who is travelling, what each person has, and the extra fees (at the prices it was booked with).
function clientReservationHtml(r){
  // Clients see the extras they chose but no fees: Customer Service tells them the amounts.
  const travelers = r.travelers || [];
  const anyExtras = travelers.some(x => travExtras(x).length || x.extraPerson);
  return `
    <div class="cr-card">
      <div class="cr-head">
        <div><b>${escapeHtml(r.destination)}</b> <span class="ct-muted">${fmtDate(r.start)} ${rarr()} ${fmtDate(r.end)}</span>
          ${r.contractNo ? `<span class="cr-contract">${escapeHtml(t('ct.col.no'))} ${escapeHtml(localizeNumber(r.contractNo))}</span>` : ''}</div>
        ${reservationBadge(r.status)}
      </div>
      ${r.status !== 'rejected' && hotelNamesHtml(hotelNamesOf(r)) ? `<div class="cr-hotels">${ico('building')} ${hotelNamesHtml(hotelNamesOf(r))}</div>` : ''}
      ${travelers.length ? `
        <div class="cr-table-wrap">
          <table class="cr-table">
            <thead><tr><th>${escapeHtml(t('bk.travName'))}</th><th>${escapeHtml(t('cr.extras'))}</th></tr></thead>
            <tbody>${travelers.map(x => {
              const chosen = travExtras(x).map(k => bookingXInfo(r, k));
              if(x.extraPerson) chosen.push(bookingXInfo(r, 'extraPerson'));
              return `<tr>
                <td><bdi>${escapeHtml(x.name)}</bdi>${ageTag(x.age)}</td>
                <td>${chosen.length ? chosen.map(xi => `<span class="cr-extra">${escapeHtml(xi.icon)} ${escapeHtml(xi.name)}</span>`).join('') : '<span class="ct-muted">—</span>'}</td>
              </tr>`;
            }).join('')}</tbody>
          </table>
        </div>
        ${anyExtras && r.status !== 'rejected' ? `<p class="role-note cr-fees-note">${ico('chat')} ${escapeHtml(t('cr.feesByCs'))}</p>` : ''}` : ''}
      ${r.status === 'rejected' ? `<p class="cr-decline">${r.declineReason
        ? `<b>${escapeHtml(t('cr.declineReason'))}</b> <span dir="auto">${escapeHtml(r.declineReason)}</span>`
        : escapeHtml(t('cr.declineNoReason'))}</p>` : ''}
    </div>`;
}

async function renderClientDashboard(){
  renderClientTripNow();
  document.getElementById('portalTitle').textContent = t('portal.clientTitle');

  let contract = null, trips = [], schedule = [], reservations = [];
  try{
    [contract, trips, schedule, reservations] = await Promise.all([
      apiFetch('/me/contract'),
      apiFetch('/me/trips'),
      apiFetch('/schedule'),
      apiFetch('/me/reservations')
    ]);
  }catch(err){
    console.error(err);
  }
  trips = trips || [];
  schedule = schedule || [];
  reservations = reservations || [];

  const upcoming = trips.filter(tr => daysUntil(tr.start) >= 0).sort((a,b)=> new Date(a.start) - new Date(b.start));
  const countdownBox = document.getElementById('clientCountdown');
  if(upcoming.length){
    const days = daysUntil(upcoming[0].start);
    countdownBox.innerHTML = `<div class="countdown-strip"><b>${localizeNumber(days)}</b><div><span>${escapeHtml(t('dash.daysUntil'))}</span><div style="font-family:var(--serif); font-size:1.05rem; margin-top:2px;">${escapeHtml(upcoming[0].destination)}</div></div></div>`;
  } else {
    countdownBox.innerHTML = '';
  }

  const cBox = document.getElementById('clientContractBox');
  if(!contract){
    cBox.innerHTML = `<div class="empty-state">${escapeHtml(t('dash.noContract'))}</div>${linkContractFormHtml(false)}`;
  } else {
    const comp = contract.computed || {};
    const field = (label, value) => `<div><div class="field-label">${escapeHtml(label)}</div><div class="field-value">${value}</div></div>`;
    const pct = Math.max(0, Math.min(100, comp.paidPercent || 0));
    let dueLine = '';
    if(comp.status !== 'cancelled'){
      if(comp.overdueCount > 0){
        dueLine = `<div class="ticket-notes ct-alert">${escapeHtml(localizeNumber(comp.overdueCount))} ${escapeHtml(t('dash.ct.overdue'))}</div>`;
      } else if(contract.purchaseType === 'installments' && !comp.nextDue){
        dueLine = `<div class="ticket-notes">${escapeHtml(t('dash.ct.allPaid'))}</div>`;
      }
    }
    cBox.innerHTML = `
      <div class="ticket">
        <div class="ticket-row">
          <div class="ticket-main">
            <div class="ticket-head">
              <h4>${escapeHtml((contract.client && contract.client.name) || session.displayName)}</h4>
              ${contractStatusBadge(comp.status)}
            </div>
            <div class="ct-progress-block">
              <div class="ct-progress-label">
                <span>${escapeHtml(t('dash.ct.paidProgress'))}</span>
                <span>${fmtMoney(comp.totalPaid)} / ${fmtMoney(contract.purchasePrice)}</span>
              </div>
              <div class="ct-progress"><span style="width:${pct}%"></span></div>
            </div>
            <div class="ticket-fields">
              ${field(t('dash.ct.nightsLeft'), `${escapeHtml(localizeNumber(comp.nightsBalance ?? 0))} <span class="ct-muted">${escapeHtml(t('dash.ct.of').replace('{n}', localizeNumber(contract.nights || 0)))}</span>`)}
              ${field(t('dash.ct.umrahTrips'), escapeHtml(localizeNumber(contract.umrahCount ?? '—')))}
              ${field(t('dash.ct.balance'), fmtMoney(comp.installmentsBalance))}
              ${field(t('dash.ct.nextDue'), comp.nextDue ? `${fmtDate(comp.nextDue.date)} <span class="ct-muted">· ${fmtMoney(comp.nextDue.amount)}</span>` : '—')}
              ${field(t('dash.ct.ends'), fmtDate(contract.endOfContract))}
              ${field(t('dash.ct.hotels'), contract.hotelsLevel ? escapeHtml(localizeNumber(contract.hotelsLevel)) + '★' : '—')}
              ${contract.lastTrip && contract.lastTrip.date ? field(t('dash.ct.lastTrip'), fmtDate(contract.lastTrip.date)) : ''}
              ${field(t('ct.f.contractDate'), fmtDate(contract.contractDate))}
              ${field(t('ct.f.pax'), escapeHtml(localizeNumber(contract.pax ?? '—')))}
              ${field(t('ct.f.type'), contract.purchaseType ? escapeHtml(t('ct.type.' + contract.purchaseType)) : '—')}
              ${field(t('ct.f.price'), fmtMoney(contract.purchasePrice))}
              ${field(t('ct.f.deposit'), `${fmtMoney(contract.depositCollected)} <span class="ct-muted">/ ${fmtMoney(contract.deposit)}</span>`)}
              ${field(t('ct.f.totalPaid'), `${fmtMoney(comp.totalPaid)} <span class="ct-muted">(${fmtNum(comp.paidPercent || 0)}%)</span>`)}
            </div>
            ${dueLine}
            ${(comp.schedule || []).length ? `
              <details class="cl-sched" ${comp.overdueCount ? 'open' : ''}>
                <summary>${escapeHtml(t('cl.allInstallments').replace('{n}', localizeNumber(comp.schedule.length)))}</summary>
                <div class="cr-table-wrap">
                  <table class="cr-table">
                    <thead><tr><th>#</th><th>${escapeHtml(t('ct.sched.due'))}</th><th class="num">${escapeHtml(t('ct.sched.amount'))}</th><th class="num">${escapeHtml(t('ct.sched.paid'))}</th><th>${escapeHtml(t('ct.sched.state'))}</th></tr></thead>
                    <tbody>${comp.schedule.map(r => `<tr><td>${fmtNum(r.no)}</td><td>${fmtDate(r.dueDate)}</td><td class="num">${fmtMoney(r.amount)}</td><td class="num">${fmtMoney(r.paid)}</td>
                      <td><span class="badge ${SCHEDULE_STATE_BADGE[r.state] || ''}">${escapeHtml(t('ct.state.' + r.state))}</span></td></tr>`).join('')}</tbody>
                    <tfoot><tr><td colspan="2">${escapeHtml(t('ct.f.totalInst'))}</td><td class="num">${fmtMoney(comp.totalInstallments)}</td><td class="num">${fmtMoney(contract.installmentsCollected)}</td><td>${escapeHtml(t('ct.f.balance'))}: <b>${fmtMoney(comp.installmentsBalance)}</b></td></tr></tfoot>
                  </table>
                </div>
              </details>` : ''}
          </div>
          <div class="ticket-perf"></div>
          <div class="ticket-stub">
            <div class="stub-label">${escapeHtml(t('dash.contract'))}</div>
            <div class="stub-code">${escapeHtml(localizeNumber(contract.contractNo))}</div>
          </div>
        </div>
      </div>`;
  }

  const tBox = document.getElementById('clientTripsBox');
  if(!trips.length){
    tBox.innerHTML = `<div class="empty-state">${escapeHtml(t('dash.noTrips'))}</div>`;
  } else {
    tBox.innerHTML = trips.map(tr => {
      const st = tripStatus(tr);
      return `
      <div class="ticket">
        <div class="ticket-row">
          <div class="ticket-main">
            <div class="ticket-head">
              <h4>${escapeHtml(tr.destination)}</h4>
              <span class="badge ${st.cls}">${escapeHtml(st.label)}</span>
            </div>
            <div class="ticket-fields">
              <div><div class="field-label">${escapeHtml(t('dash.departs'))}</div><div class="field-value">${fmtDate(tr.start)}</div></div>
              <div><div class="field-label">${escapeHtml(t('dash.returns'))}</div><div class="field-value">${fmtDate(tr.end)}</div></div>
            </div>
            ${tr.notes ? `<div class="ticket-notes">${escapeHtml(tr.notes)}</div>` : ''}
          </div>
          <div class="ticket-perf"></div>
          <div class="ticket-stub">
            <div class="stub-label">${escapeHtml(t('dash.trip'))}</div>
            <div class="stub-code">${escapeHtml(tr.destination.slice(0,3).toUpperCase())}</div>
          </div>
        </div>
      </div>`;
    }).join('');
  }

  const rBox = document.getElementById('clientReservationsBox');
  if(!reservations.length){
    rBox.innerHTML = `<div class="empty-state">${escapeHtml(t('dash.noReservations'))}</div>`;
  } else {
    rBox.innerHTML = reservations.map(r => clientReservationHtml(r).replace(/<\/div>\s*$/, clientBookingDocsHtml(r) + '</div>')).join('');
  }
  renderPushBox();
  openClientHash();

  document.getElementById('clientScheduleList').innerHTML = renderScheduleCards(schedule, true);
  renderClientHajj();
}

/* ============================================================
   FLOATING CHAT WIDGET (clients only) — /api/me/chat
   ============================================================ */
function renderChatBubbles(messages, viewerSender){
  if(!messages || !messages.length) return `<div class="chat-empty-hint">${escapeHtml(t('dash.chatEmpty'))}</div>`;
  const locale = LANG === 'ar' ? 'ar-EG' : 'en-US';
  return messages.map(m => {
    const mine = m.sender === viewerSender;
    const time = new Date(m.createdAt).toLocaleString(locale, {month:'short', day:'numeric', hour:'2-digit', minute:'2-digit'});
    return `<div class="chat-bubble ${mine ? 'mine' : 'theirs'}">${escapeHtml(m.text)}<span class="chat-meta">${escapeHtml(m.senderName)}${sep()}${time}</span></div>`;
  }).join('');
}

function updateChatWidgetVisibility(){
  const widget = document.getElementById('chatWidget');
  if(!widget) return;
  if(session && session.type === 'client'){
    widget.classList.remove('hidden');
  } else {
    widget.classList.add('hidden');
    document.getElementById('chatWidgetPanel').classList.add('hidden');
    if(widgetChatPollInterval){ clearInterval(widgetChatPollInterval); widgetChatPollInterval = null; }
  }
}

async function toggleChatWidget(){
  const panel = document.getElementById('chatWidgetPanel');
  const wasHidden = panel.classList.contains('hidden');
  panel.classList.toggle('hidden');
  if(wasHidden){
    await renderWidgetChat();
    if(!widgetChatPollInterval) widgetChatPollInterval = setInterval(renderWidgetChat, 6000);
  } else if(widgetChatPollInterval){
    clearInterval(widgetChatPollInterval);
    widgetChatPollInterval = null;
  }
}

async function renderWidgetChat(){
  const box = document.getElementById('widgetChatThread');
  if(!box || !session) return;
  let messages = [];
  try{ messages = await apiFetch('/me/chat'); }catch(err){ console.error(err); }

  if(!messages || !messages.length){
    const firstName = session.displayName ? session.displayName.split(' ')[0] : session.username;
    const greeting = t('widget.greeting').replace('{name}', firstName);
    box.innerHTML = `<div class="chat-bubble theirs">${escapeHtml(greeting)}</div>`;
  } else {
    box.innerHTML = renderChatBubbles(messages, 'client');
  }
  box.scrollTop = box.scrollHeight;
}

async function sendWidgetChatMessage(e){
  e.preventDefault();
  const input = document.getElementById('widgetChatInput');
  const text = input.value.trim();
  if(!text) return false;
  try{
    await apiFetch('/me/chat', { method: 'POST', body: JSON.stringify({ text }) });
    input.value = '';
    await renderWidgetChat();
  }catch(err){ alert(err.message); }
  return false;

}

/* ============================================================
   CUSTOMER SERVICE (support) DASHBOARD — /api/chat
   ============================================================ */
async function renderSupportConversations(){
  const box = document.getElementById('supportConvoList');
  if(!box) return;
  let conversations = [];
  try{ conversations = await apiFetch('/chat'); }
  catch(err){
    // The Admin took away the chat access: stop checking for new messages.
    if(err.status === 403){ stopAllChatPolling(); box.innerHTML = `<p class="empty-state">${escapeHtml(err.message)}</p>`; return; }
    console.error(err);
  }

  if(!conversations.length){
    box.innerHTML = `<p class="empty-state">${escapeHtml(t('support.noConversations'))}</p>`;
  } else {
    box.innerHTML = conversations.map(c => `
      <div class="mini-row ${selectedSupportChatUser === c.username ? 'selected' : ''}" onclick="selectSupportConversation(${jsArg(c.username)})">
        <span>${escapeHtml(c.clientName)} <span style="color:#6b6257; font-family:var(--mono); font-size:0.75rem;">${escapeHtml((c.lastSender === 'client' ? '' : '↩ ') + (c.lastText.length > 28 ? c.lastText.slice(0,28) + '…' : c.lastText))}</span></span>
        <span style="font-family:var(--mono); font-size:0.72rem; color:var(--red);">→</span>
      </div>`).join('');
  }

  if(!supportListPollInterval){
    supportListPollInterval = setInterval(renderSupportConversations, 6000);
  }
}

async function selectSupportConversation(username){
  selectedSupportChatUser = username;
  await renderSupportConversations();
  await renderSupportThread();
}

async function renderSupportThread(){
  const emptyHint = document.getElementById('supportThreadEmpty');
  const threadBox = document.getElementById('supportChatThread');
  const form = document.getElementById('supportChatForm');
  const titleEl = document.getElementById('supportThreadTitle');

  if(!selectedSupportChatUser){
    emptyHint.classList.remove('hidden');
    threadBox.classList.add('hidden');
    form.classList.add('hidden');
    titleEl.textContent = t('support.selectConvo');
    if(supportThreadPollInterval){ clearInterval(supportThreadPollInterval); supportThreadPollInterval = null; }
    return;
  }

  emptyHint.classList.add('hidden');
  threadBox.classList.remove('hidden');
  form.classList.remove('hidden');
  titleEl.textContent = selectedSupportChatUser;

  let messages = [];
  try{ messages = await apiFetch('/chat/' + encodeURIComponent(selectedSupportChatUser)); }catch(err){ console.error(err); }
  threadBox.innerHTML = renderChatBubbles(messages, 'support');
  threadBox.scrollTop = threadBox.scrollHeight;

  if(supportThreadPollInterval) clearInterval(supportThreadPollInterval);
  supportThreadPollInterval = setInterval(renderSupportThread, 6000);
}

async function sendSupportChatMessage(e){
  e.preventDefault();
  if(!selectedSupportChatUser) return false;
  const input = document.getElementById('supportChatInput');
  const text = input.value.trim();
  if(!text) return false;
  try{
    await apiFetch('/chat/' + encodeURIComponent(selectedSupportChatUser), { method: 'POST', body: JSON.stringify({ text }) });
    input.value = '';
    await renderSupportThread();
    await renderSupportConversations();
  }catch(err){ alert(err.message); }
  return false;
}

/* ---------- Trip photos ---------- */
const tripPhotoUrl = (file) => `${API_BASE.replace(/\/api$/, '')}/uploads/trips/${encodeURIComponent(file)}`;
const galleryTrips = {}; // tripId → { title, photos } for the photo viewer
let galleryAt = null;    // { id, i }
function openTripGallery(id, i){
  const g = galleryTrips[id];
  if(!g) return;
  galleryAt = { id, i: Math.max(0, Math.min(g.photos.length - 1, i)) };
  let box = document.getElementById('tripGallery');
  if(!box){
    box = document.createElement('div');
    box.id = 'tripGallery';
    box.className = 'tg';
    box.addEventListener('click', (e) => { if(e.target === box) closeTripGallery(); });
    document.body.appendChild(box);
    document.addEventListener('keydown', (e) => {
      if(!galleryAt) return;
      if(e.key === 'Escape') closeTripGallery();
      if(e.key === 'ArrowRight') stepTripGallery(LANG === 'ar' ? -1 : 1);
      if(e.key === 'ArrowLeft') stepTripGallery(LANG === 'ar' ? 1 : -1);
    });
  }
  const p = g.photos[galleryAt.i];
  box.innerHTML = `
    <div class="tg-box" role="dialog" aria-label="${escapeAttr(g.title)}">
      <button type="button" class="tg-close" onclick="closeTripGallery()" aria-label="${escapeAttr(t('ct.close'))}">×</button>
      <img src="${escapeAttr(p.url || tripPhotoUrl(p.file))}" alt="${escapeAttr(p.caption || g.title)}">
      <div class="tg-bar">
        ${g.photos.length > 1 ? `<button type="button" onclick="stepTripGallery(-1)" aria-label="‹">‹</button>` : ''}
        <span><b>${escapeHtml(g.title)}</b>${p.caption ? (sep() + '<span dir="auto">') + escapeHtml(p.caption) + '</span>' : ''} <span class="ct-muted">${localizeNumber(galleryAt.i + 1)} / ${localizeNumber(g.photos.length)}</span></span>
        ${g.photos.length > 1 ? `<button type="button" onclick="stepTripGallery(1)" aria-label="›">›</button>` : ''}
      </div>
    </div>`;
  box.classList.add('is-open');
  tgSwipe(box.querySelector('.tg-box img'));
}
/* Swipe between photos. Past the first or last photo the picture stretches less and less the further
   you pull (a rubber band) and springs back when you let go. */
function tgSwipe(img){
  if(!img || !galleryAt) return;
  const n = galleryTrips[galleryAt.id].photos.length, i = galleryAt.i;
  let x0 = null, dx = 0;
  img.draggable = false; img.style.touchAction = 'pan-y';
  // Pulling left goes to the next photo in English and to the previous one in Arabic.
  const nextIndex = () => i + (dx < 0 ? 1 : -1) * (LANG === 'ar' ? -1 : 1);
  const isEdge = () => { const tg = nextIndex(); return n < 2 || tg < 0 || tg >= n; };
  img.addEventListener('pointerdown', (e) => { x0 = e.clientX; dx = 0; img.setPointerCapture(e.pointerId); img.style.transition = 'none'; });
  img.addEventListener('pointermove', (e) => {
    if(x0 == null) return;
    dx = e.clientX - x0;
    const d = img.offsetWidth || 400;
    const shown = isEdge() ? Math.sign(dx) * (1 - 1 / (Math.abs(dx) * 0.55 / d + 1)) * d : dx;
    img.style.transform = `translateX(${shown}px)`;
  });
  const end = () => {
    if(x0 == null) return;
    x0 = null;
    if(!isEdge() && Math.abs(dx) > 60){ openTripGallery(galleryAt.id, nextIndex()); return; }
    img.style.transition = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'none' : 'transform .5s cubic-bezier(.34,1.56,.64,1)';
    img.style.transform = '';
  };
  img.addEventListener('pointerup', end); img.addEventListener('pointercancel', end);
}
function stepTripGallery(d){
  if(!galleryAt) return;
  const n = galleryTrips[galleryAt.id].photos.length;
  openTripGallery(galleryAt.id, (galleryAt.i + d + n) % n);
}
function closeTripGallery(){ galleryAt = null; const b = document.getElementById('tripGallery'); if(b) b.classList.remove('is-open'); }

// Trip form: the photos of the trip being edited (staff who manage trips).
function drawScPhotos(){
  const box = document.getElementById('sc-photos');
  if(!box) return;
  const s = lastScheduleCache.find(x => x._id === editingScheduleId);
  if(!s){ box.innerHTML = `<p class="role-note" style="margin:0;">${escapeHtml(t('ph.saveFirst'))}</p>`; return; }
  const photos = s.photos || [];
  box.innerHTML = `
    <div class="sc-photo-grid">${photos.map(p => `
      <div class="sc-photo"><img src="${escapeAttr(tripPhotoUrl(p.file))}" alt="" loading="lazy">
        <button type="button" onclick="deleteTripPhoto(${jsArg(p._id)})" title="${escapeAttr(t('admin.remove'))}">×</button>
        ${p.caption ? `<span dir="auto">${escapeHtml(p.caption)}</span>` : ''}</div>`).join('')}</div>
    ${photos.length < 20 ? `<label class="small-btn sc-photo-add">+ ${escapeHtml(t('ph.add'))}<input type="file" accept="image/jpeg,image/png,image/webp" multiple onchange="uploadTripPhotos(this)"></label>
      <input type="text" id="sc-photo-caption" maxlength="120" placeholder="${escapeAttr(t('ph.captionPh'))}">` : ''}
    <span class="da-msg" id="scPhotoMsg"></span>`;
}
async function uploadTripPhotos(input){
  const files = [...(input.files || [])];
  const msg = document.getElementById('scPhotoMsg');
  const caption = (document.getElementById('sc-photo-caption') || {}).value || '';
  let last = null;
  for(let k = 0; k < files.length; k++){
    msg.textContent = t('ph.uploading').replace('{i}', k + 1).replace('{n}', files.length); msg.className = 'da-msg';
    const fd = new FormData(); fd.append('file', files[k]); if(caption) fd.append('caption', caption);
    try{ last = await apiFetch('/schedule/' + encodeURIComponent(editingScheduleId) + '/photos', { method: 'POST', body: fd }); }
    catch(err){ msg.textContent = files[k].name + ': ' + err.message; msg.className = 'da-msg is-error'; break; }
  }
  if(last){
    lastScheduleCache = lastScheduleCache.map(x => x._id === last._id ? last : x);
    drawScPhotos();
    renderPublicSchedule();
  }
}
async function deleteTripPhoto(photoId){
  if(!await ffConfirm(t('ph.deleteConfirm'))) return;
  try{
    const trip = await apiFetch(`/schedule/${encodeURIComponent(editingScheduleId)}/photos/${encodeURIComponent(photoId)}`, { method: 'DELETE' });
    lastScheduleCache = lastScheduleCache.map(x => x._id === trip._id ? trip : x);
    drawScPhotos();
    renderPublicSchedule();
  }catch(err){ alert(err.message); }
}

function renderScheduleCards(schedule, allowReserve){
  if(!schedule || !schedule.length) return `<div class="empty-state">${escapeHtml(t('admin.noDepartures'))}</div>`;
  return schedule
    .slice()
    .sort((a,b)=> new Date(a.start) - new Date(b.start))
    .map(s => {
      const soldOut = (s.seats || 0) <= 0;
      const reserveBtn = allowReserve ? `
      <button class="btn btn-primary" style="width:100%; justify-content:center; margin-top:14px;" ${soldOut ? 'disabled' : ''} onclick="openClientBooking('${s._id}')">
        ${escapeHtml(soldOut ? t('dash.soldOut') : t('dash.reserve'))}
      </button>` : '';
      const photos = s.photos || [];
      if(photos.length) galleryTrips[s._id] = { title: loc(s.destination), photos };
      return `
    <div class="sched-card ${photos.length ? 'has-photo' : ''}">
      ${photos.length ? `<button type="button" class="sched-cover" onclick="openTripGallery('${s._id}', 0)" aria-label="${escapeAttr(t('ph.view'))}">
        <img src="${escapeAttr(tripPhotoUrl(photos[0].file))}" alt="" loading="lazy"><span class="sched-cover-count">${ico('camera')} ${escapeHtml(tn('ph.count', (photos.length)))}</span></button>` : ''}
      <div class="dest">${escapeHtml(loc(s.destination))}</div>
      <div class="dates"><span>${fmtDate(s.start)}</span><span class="route" aria-hidden="true"></span><span>${fmtDate(s.end)}</span></div>
      ${loc(s.description) ? `<div class="desc">${escapeHtml(loc(s.description))}</div>` : ''}
      <div class="footline"><span>${localizeNumber(s.seats)} ${escapeHtml(t('admin.seatsLeftLabel'))}</span></div>
      ${reserveBtn}
    </div>`;
    }).join('');
}

async function renderPublicSchedule(){
  let schedule = [];
  try{ schedule = await apiFetch('/schedule'); }catch(err){ console.error(err); }
  document.getElementById('publicScheduleList').innerHTML = renderScheduleCards(schedule);
}

/* ============================================================
   ADMIN/MANAGER: CLIENTS & CONTRACTS — /api/clients/*
   ============================================================ */
async function renderAdminClients(){
  const listBox = document.getElementById('adminClientList');
  let clients = [];
  try{ clients = await apiFetch('/clients'); }catch(err){ console.error(err); }

  if(!clients.length){
    listBox.innerHTML = `<p class="empty-state">${escapeHtml(t('admin.noClients'))}</p>`;
    return;
  }
  listBox.innerHTML = clients.map(c => `
    <div class="mini-row ${adminActiveClient===c.username ? 'selected':''}" onclick="selectAdminClient(${jsArg(c.username)})">
      <span>${escapeHtml(c.name)} <span style="color:#6b6257; font-family:var(--mono); font-size:0.75rem;">${atUser(c.username)}</span></span>
      <span style="font-family:var(--mono); font-size:0.72rem; color:var(--red);">→</span>
    </div>`).join('');

  if(adminActiveClient){ renderAdminClientDetail(adminActiveClient); }
}

async function selectAdminClient(username){
  adminActiveClient = username;
  await renderAdminClients();
  await renderAdminClientDetail(username);
}

async function renderAdminClientDetail(username){
  let payload;
  try{
    payload = await apiFetch('/clients/' + encodeURIComponent(username));
  }catch(err){
    document.getElementById('adminClientDetail').innerHTML = `<p class="empty-state">${escapeHtml(err.message)}</p>`;
    return;
  }
  const { user: client, trips } = payload;
  const linked = payload.contracts || [];
  const suggested = payload.suggestedContracts || [];
  const contractRow = (c, isSuggested) => `
    <div class="mini-row">
      <span>
        <b style="font-family:var(--mono);">${escapeHtml(localizeNumber(c.contractNo))}</b>
        <span style="color:#6b6257; font-size:0.8rem;">${escapeHtml(c.clientName || '')}${sep()}${escapeHtml(c.office || '—')}${sep()}${fmtMoney(c.balance)}</span>
        ${contractStatusBadge(c.status)}
      </span>
      <span style="display:flex; gap:10px;">
        <button onclick="openContract(${jsArg(c.contractNo)})">${escapeHtml(t('admin.openContract'))}</button>
        ${isSuggested
          ? `<button onclick="linkContractToClient(${jsArg(username)}, ${jsArg(c.contractNo)})">${escapeHtml(t('admin.linkBtn'))}</button>`
          : `<button onclick="unlinkContractFromClient(${jsArg(username)}, ${jsArg(c.contractNo)})">${escapeHtml(t('admin.unlink'))}</button>`}
      </span>
    </div>`;

  document.getElementById('adminSelectedClientTitle').textContent = (client ? client.name : username) + ' ' + t('admin.manageTitle');

  const detail = document.getElementById('adminClientDetail');
  detail.innerHTML = `
    ${client ? ffPhotoBox(client.username, client.name) : ''}
    <p style="font-size:0.85rem; color:#6b6257; margin-top:-8px;">${escapeHtml(client?.email||'—')}${sep()}${escapeHtml(client?.phone||'—')}${sep()}${escapeHtml(client?.address||'—')}</p>

    ${payload.contracts === undefined ? '' /* Managers: contracts are Admin / Customer Service only */ : `
    <h4 style="font-family:var(--serif); margin:18px 0 10px;">${escapeHtml(t('admin.linkedContracts'))}</h4>
    <div class="mini-list">
      ${linked.length ? linked.map(c => contractRow(c, false)).join('') : `<p class="empty-state">${escapeHtml(t('admin.noLinked'))}</p>`}
    </div>

    ${suggested.length ? `
      <h4 style="font-family:var(--serif); margin:18px 0 10px;">${escapeHtml(t('admin.suggestedContracts'))}</h4>
      <div class="mini-list">${suggested.map(c => contractRow(c, true)).join('')}</div>` : ''}

    <form class="ct-link-form" onsubmit="return linkContractByNo(event, ${jsArg(username)})">
      <div class="field" style="flex:1; margin:0;"><label>${escapeHtml(t('admin.linkByNo'))}</label><input type="text" id="ct-link-no" placeholder="${escapeAttr(t('admin.contractNoPh'))}" required></div>
      <button type="submit" class="btn btn-ghost" style="justify-content:center;">${escapeHtml(t('admin.linkBtn'))}</button>
    </form>

    <hr class="section-divider">`}

    <h4 style="font-family:var(--serif); margin:0 0 10px;">${escapeHtml(t('admin.addTrip'))}</h4>
    <form onsubmit="return addTrip(event, ${jsArg(username)})">
      <div class="form-grid">
        <div class="field"><label>${escapeHtml(t('admin.destination'))}</label><input type="text" id="tr-dest" required></div>
        <div class="field"><label>${escapeHtml(t('admin.notesOptional'))}</label><input type="text" id="tr-notes"></div>
        <div class="field"><label>${escapeHtml(t('admin.tripStart'))}</label><input type="date" id="tr-start" required></div>
        <div class="field"><label>${escapeHtml(t('admin.tripEnd'))}</label><input type="date" id="tr-end" required></div>
      </div>
      <button type="submit" class="btn btn-ghost" style="justify-content:center;">${escapeHtml(t('admin.addTripBtn'))}</button>
    </form>

    <h4 style="font-family:var(--serif); margin:22px 0 10px;">${escapeHtml(t('admin.existingTrips'))}</h4>
    <div class="mini-list" id="adminTripsList">
      ${trips.length ? trips.map(tr => `
        <div class="mini-row">
          <span>${escapeHtml(tr.destination)} <span style="color:#6b6257; font-family:var(--mono); font-size:0.75rem;">${fmtDate(tr.start)} ${rarr()} ${fmtDate(tr.end)}</span></span>
          <button onclick="deleteTrip(${jsArg(username)},${jsArg(tr._id)})">${escapeHtml(t('admin.remove'))}</button>
        </div>`).join('') : `<p class="empty-state">${escapeHtml(t('admin.noTrips'))}</p>`}
    </div>
  `;  ffFillPhotos(detail);
}

async function linkContractToClient(username, contractNo){
  try{
    await apiFetch('/clients/' + encodeURIComponent(username) + '/contract', {
      method: 'PUT',
      body: JSON.stringify({ contractNo })
    });
  }catch(err){ alert(err.message); }
  await renderAdminClientDetail(username);
}

async function linkContractByNo(e, username){
  e.preventDefault();
  const no = document.getElementById('ct-link-no').value.trim();
  if(no) await linkContractToClient(username, no);
  return false;
}

async function unlinkContractFromClient(username, contractNo){
  if(!await ffConfirm(t('ct.unlinkConfirm'))) return;
  try{
    await apiFetch('/clients/' + encodeURIComponent(username) + '/contract/' + encodeURIComponent(contractNo), { method: 'DELETE' });
  }catch(err){ alert(err.message); }
  await renderAdminClientDetail(username);
}

async function addTrip(e, username){
  e.preventDefault();
  const body = {
    destination: document.getElementById('tr-dest').value.trim(),
    notes: document.getElementById('tr-notes').value.trim(),
    start: document.getElementById('tr-start').value,
    end: document.getElementById('tr-end').value
  };
  try{
    await apiFetch('/clients/' + encodeURIComponent(username) + '/trips', {
      method: 'POST',
      body: JSON.stringify(body)
    });
  }catch(err){ alert(err.message); }
  await renderAdminClientDetail(username);
  return false;
}

async function deleteTrip(username, tripId){
  try{
    await apiFetch('/clients/' + encodeURIComponent(username) + '/trips/' + encodeURIComponent(tripId), { method: 'DELETE' });
  }catch(err){ alert(err.message); }
  await renderAdminClientDetail(username);
}

/* ============================================================
   ADMIN/MANAGER: CONTRACTS — /api/contracts/*
   ============================================================ */
const CONTRACT_STATUS_BADGE = { finished: 'badge-finished', active:'badge-active', paid:'badge-paid', expired:'badge-done', cancelled:'badge-cancelled', gift:'badge-gift' };
const SCHEDULE_STATE_BADGE = { paid:'badge-paid', overdue:'badge-cancelled', partial:'badge-active', upcoming:'badge-upcoming' };

let ctQuery = { q:'', field:'all', status:'', office:'', collector:'', purchaseType:'', umrahStatus:'', trip:'', overdue:false, sort:'-contractDate', page:1 };
let ctOffices = [];
let ctTrips = []; // trips with bookings, for the trip filter
// The trip filter is for those who work with bookings (same rule as the server).
const canFilterByTrip = () => isAdminUser() || canPower('reserve') || canPower('discount') || canPower('bookings');
let ctSearchTimer = null;
let ctOpenContractNo = null;
let ctEditing = false;

function contractStatusBadge(status){
  if(!status) return '';
  return `<span class="badge ${CONTRACT_STATUS_BADGE[status] || 'badge-upcoming'}">${escapeHtml(t('ct.status.' + status))}</span>`;
}
function fmtNum(n){
  if(n === null || n === undefined || n === '' || isNaN(n)) return '—';
  return escapeHtml(Number(n).toLocaleString(LANG === 'ar' ? 'ar-EG' : 'en-US', { maximumFractionDigits: 1 }));
}
function fmtMoney(n){
  if(n === null || n === undefined || n === '' || isNaN(n)) return '—';
  return fmtNum(Math.round(Number(n))) + ' ' + escapeHtml(t('ct.currency'));
}
// Safe value for an inline onclick="fn(...)" argument.
function jsArg(value){ return escapeAttr(JSON.stringify(String(value))); }

// What the logged-in user may do with contracts. Set per department by the Admin;
// loaded from the server every time the portal opens, so changes apply without logging out.
const CONTRACT_SECTIONS = ['client', 'idNumber', 'contract', 'payments', 'nights', 'team', 'cancellation', 'notes', 'account'];
const NO_CONTRACT_ACCESS = { read:false, add:false, edit:'none', sections:[] };
let myPerms = NO_CONTRACT_ACCESS;
let ctOwnOnly = false; // true when the list only shows contracts this user added

async function loadMyPerms(){
  if(!session || session.type === 'client'){ myPerms = NO_CONTRACT_ACCESS; return myPerms; }
  try{ myPerms = (await apiFetch('/permissions/me')).contracts || NO_CONTRACT_ACCESS; }
  catch(err){ myPerms = NO_CONTRACT_ACCESS; }
  return myPerms;
}

function isAdminUser(){ return !!session && session.type === 'admin'; }
function canSeeContracts(){ return isAdminUser() || myPerms.read || myPerms.add || myPerms.edit !== 'none' || myPerms.import || myPerms.summary; }
function canCreateContracts(){ return isAdminUser() || !!myPerms.add; }
function canQuickEdit(){ return isAdminUser() || myPerms.edit === 'all'; }
// Powers the Admin gives each employee (always on for the Admin).
function canPower(p){ return isAdminUser() || !!myPerms[p]; }
// Can this user see a section in the contracts list? (Contracts they added are always shown in full.)
function canReadSection(s){ return isAdminUser() || ctOwnOnly || (myPerms.sections || []).includes(s); }

// After a staff portal opens: load access, show or hide the contracts tab, then draw it.
async function setupContractAccess(){
  await loadMyPerms();
  placeBookingsCard();
  placeRoomsCard();
  placeUnpaidCard();
  placeReportsCard();
  placeHajjCard();
  if(!canSeeContracts()) return;
  placeContractsWorkspace();
}

// One contracts workspace in the page; it moves into the portal of whoever is logged in.
function placeContractsWorkspace(){
  const ws = document.getElementById('contractsWorkspace');
  const slot = document.getElementById('adminPanelContracts');
  if(ws && slot && ws.parentElement !== slot) slot.appendChild(ws);
  document.getElementById('ctSummary').classList.toggle('hidden', !canPower('summary'));
  document.getElementById('ctImportBtn').classList.toggle('hidden', !canPower('import'));
  document.getElementById('ctExportBtn').classList.toggle('hidden', !canPower('export'));
  document.getElementById('ctLoginsBtn').classList.toggle('hidden', !isAdminUser());
  document.getElementById('ctAdminActions').classList.toggle('hidden', !canPower('import') && !canPower('export') && !isAdminUser());
  document.getElementById('ctNewBtn').classList.toggle('hidden', !canCreateContracts());
}

/* ---------- Bookings for clients (employees with the "reserve" power) ---------- */

// One bookings card in the page; it moves into the portal of whoever is logged in.
function placeBookingsCard(){
  const card = document.getElementById('bookingsCard');
  const can = canPower('reserve');
  card.classList.toggle('hidden', !can);
  if(!can) return;
  const slotId = 'adminPanelReservations';
  const slot = document.getElementById(slotId);
  if(card.parentElement !== slot) slot.insertBefore(card, slot.firstChild);
}

/* ---------- Client bookings waiting for Customer Service's approval ---------- */
async function renderAwaiting(){
  const box = document.getElementById('awaitingBox');
  if(!box || !(canPower('approve') || canPower('bookingAlerts'))) return;
  const canDecide = canPower('approve');
  let list = [];
  try{ list = await apiFetch('/reservations/awaiting'); }catch(err){ box.innerHTML = `<p class="auth-error">${escapeHtml(err.message)}</p>`; return; }
  if(!list.length){ box.innerHTML = ''; return; }
  box.innerHTML = `
    <div class="aw-box">
      <h4>${ico('clock')} ${escapeHtml(t('aw.title'))} <span class="tab-badge">${localizeNumber(list.length)}</span></h4>
      <p class="role-note" style="margin:-4px 0 10px;">${escapeHtml(t(canDecide ? 'aw.hint' : 'aw.viewOnly'))}</p>
      ${list.map(r => `
        <div class="aw-item" id="aw-${escapeAttr(r._id)}">
          <div class="bk-row">
            <div class="bk-trip"><b>${escapeHtml(r.destination)}</b><span class="ct-muted">${fmtDate(r.start)} ${rarr()} ${fmtDate(r.end)}</span></div>
            <div class="bk-client"><span><bdi>${escapeHtml(r.clientName)}</bdi></span><span class="ct-muted mono">${r.contractNo ? `<button class="rp-link mono" onclick="openContract(${jsArg(r.contractNo)})">${escapeHtml(t('ct.col.no'))} ${escapeHtml(r.contractNo)}</button>` : ''}${r.clientPhone ? (sep() + '<span dir="ltr">') + escapeHtml(r.clientPhone) + '</span>' : ''}</span></div>
            <div class="bk-when ct-muted">${fmtDate((r.createdAt || '').slice(0, 10))}</div>
          </div>
          ${travelersSummaryHtml(r)}
          ${r.notes ? `<p class="bk-note" dir="auto">${escapeHtml(r.notes)}</p>` : ''}
          ${awHotelsHtml(r)}
          <div class="aw-actions">
            ${canDecide ? `<button type="button" class="btn btn-primary" onclick="approveBooking(${jsArg(r._id)})">✓ ${escapeHtml(t('aw.approve'))}</button>
            <button type="button" class="btn btn-ghost" onclick="declineBooking(${jsArg(r._id)})">✗ ${escapeHtml(t('aw.decline'))}</button>` : ''}
            ${r.clientPhone ? waBtn(r.clientPhone, '') : ''}
            <span class="auth-error aw-msg" style="margin:0;"></span>
          </div>
        </div>`).join('')}
    </div>`;
}
async function approveBooking(id){
  try{ await apiFetch('/reservations/' + encodeURIComponent(id) + '/approve', { method: 'PATCH' }); }
  catch(err){ const m = document.querySelector('#aw-' + id + ' .aw-msg'); if(m) m.textContent = err.message; return; }
  renderAwaiting(); renderMyBookings(); refreshUnpaid(); refreshAlerts();
}
async function declineBooking(id){
  const reason = await ffPrompt(t('aw.declineAsk'));
  if(reason === null) return;
  try{ await apiFetch('/reservations/' + encodeURIComponent(id) + '/decline', { method: 'PATCH', body: JSON.stringify({ reason }) }); }
  catch(err){ const m = document.querySelector('#aw-' + id + ' .aw-msg'); if(m) m.textContent = err.message; return; }
  renderAwaiting(); refreshAlerts();
}

/* ---------- Rooms of a trip: private rooms (contract bookings) and shared rooms
   (single-person contracts, 4 to a room); "reserve" power ---------- */
let roomsState = { trip: '', size: 4, rooms: [], privateRooms: [], addFor: null, pick: null, results: [], moveFor: null };
let roomSearchTimer = null;

function placeRoomsCard(){
  const card = document.getElementById('roomsCard');
  const can = canPower('reserve');
  card.classList.toggle('hidden', !can);
  if(!can) return;
  const slotId = 'adminPanelReservations';
  const slot = document.getElementById(slotId);
  const bookings = document.getElementById('bookingsCard');
  if(card.parentElement !== slot) slot.insertBefore(card, bookings.parentElement === slot ? bookings.nextSibling : slot.firstChild);
  document.getElementById('roomSizeForm').classList.toggle('hidden', !canPower('prices'));
}

async function loadRoomTrips(skipRender){
  const sel = document.getElementById('roomsTrip');
  let trips = [];
  try{ trips = await apiFetch('/schedule'); }catch(err){ trips = []; } // upcoming trips only
  trips.sort((a, b) => a.start.localeCompare(b.start));
  roomsState.trips = trips;
  if(!trips.some(x => x._id === roomsState.trip)) roomsState.trip = trips[0] ? trips[0]._id : '';
  sel.innerHTML = trips.length
    ? trips.map(x => `<option value="${escapeAttr(x._id)}" ${x._id === roomsState.trip ? 'selected' : ''}>${escapeHtml(loc(x.destination))}${sep()}${fmtDate(x.start)} ${rarr()} ${fmtDate(x.end)}${sep()}${escapeHtml(tn('rm.seatsLeft', (x.seats)))}</option>`).join('')
    : `<option value="">${escapeHtml(t('rm.noTrips'))}</option>`;
  if(!skipRender) renderRooms();
}
function onRoomsTrip(){ roomsState.trip = document.getElementById('roomsTrip').value; roomsState.addFor = null; renderRooms(); }

async function renderRooms(){
  const grid = document.getElementById('roomsGrid');
  const summary = document.getElementById('roomsSummary');
  document.querySelectorAll('#roomsCard .rm-new button').forEach(b => { b.disabled = !roomsState.trip; });
  const privBox = document.getElementById('roomsPrivate');
  if(!roomsState.trip){ grid.innerHTML = ''; privBox.innerHTML = ''; summary.innerHTML = `<p class="empty-state">${escapeHtml(t('rm.noTrips'))}</p>`; return; }
  try{
    const data = await apiFetch('/rooms?trip=' + encodeURIComponent(roomsState.trip));
    roomsState.size = data.size;
    roomsState.rooms = data.rooms;
    roomsState.privateRooms = data.privateRooms || [];
  }catch(err){ grid.innerHTML = `<p class="auth-error">${escapeHtml(err.message)}</p>`; return; }
  document.getElementById('roomsHint').textContent = t('rm.hint').replace('{n}', localizeNumber(roomsState.size));
  const bedsSel = document.getElementById('roomsBeds');
  if(bedsSel && !bedsSel.options.length){
    bedsSel.innerHTML = Array.from({ length: 10 }, (_, i) => i + 1).map(n => `<option value="${n}">${escapeHtml(tn('rm.bedsN', (n)))}</option>`).join('');
    bedsSel.value = String(roomsState.size);
  }
  const sizeInput = document.getElementById('roomSizeInput');
  if(document.activeElement !== sizeInput) sizeInput.value = roomsState.size;

  const rooms = roomsState.rooms;
  const people = rooms.reduce((s, r) => s + r.members.length, 0);
  const places = rooms.reduce((s, r) => s + r.capacity, 0);
  const g = (x) => rooms.filter(r => r.gender === x).length;
  const priv = roomsState.privateRooms;
  const privCount = priv.reduce((s, b) => s + (b.rooms || 1), 0);
  const usedShared = rooms.filter(r => r.members.length).length;
  summary.innerHTML = (rooms.length || priv.length) ? `
    <span class="rm-total"><b>${localizeNumber(privCount + usedShared)}</b> ${escapeHtml(t('rm.totalRooms'))}</span>
    <span>${ico('key')} <b>${localizeNumber(privCount)}</b> ${escapeHtml(t('rm.privateShort'))}</span>
    <span>${ico('users')} <b>${localizeNumber(usedShared)}</b> ${escapeHtml(t('rm.sharedShort'))}</span>
    <span><b>${localizeNumber(people)}</b> / ${localizeNumber(places)} ${escapeHtml(t('rm.placesFilled'))}</span>
    <span class="rm-g men">${escapeHtml(t('rm.g.men'))} ${localizeNumber(g('men'))}</span>
    <span class="rm-g women">${escapeHtml(t('rm.g.women'))} ${localizeNumber(g('women'))}</span>
    ${places - people ? `<span class="rm-free">${escapeHtml(tn('rm.freeN', (places - people)))}</span>` : ''}` : '';
  const curTrip = (roomsState.trips || []).find(x => x._id === roomsState.trip);
  if(curTrip && (curTrip.seats || 0) <= 0){
    summary.insertAdjacentHTML('afterbegin', `<div class="preq-full">${ico('alert')} ${escapeHtml(t('preq.tripFull'))} ${preqBtn(curTrip._id, { kind: 'room', need: roomsState.size })}</div>`);
  }
  grid.innerHTML = rooms.length ? rooms.map(roomCardHtml).join('') : `<p class="empty-state">${escapeHtml(t('rm.none'))}</p>`;
  privBox.innerHTML = `<h4 class="rm-sub">${ico('key')} ${escapeHtml(t('rm.privateTitle'))} <span class="ct-muted">${escapeHtml(t('rm.privateHint'))}</span></h4>
    ${priv.length ? `<div class="rm-grid">${priv.map(privateRoomHtml).join('')}</div>` : `<p class="empty-state">${escapeHtml(t('rm.noPrivate'))}</p>`}`;
}

function roomCardHtml(r){
  const full = r.members.length >= r.capacity;
  const slots = [];
  r.members.forEach(m => slots.push(`
    <div class="rm-member">
      <button type="button" class="rm-name" onclick="openRoomMember(${jsArg(m.contractNo)})">
        <bdi>${m.gift ? '' : ''}${escapeHtml(m.clientName || m.contractNo)}</bdi>
        <span class="ct-muted mono">${escapeHtml(t('ct.col.no'))} ${escapeHtml(localizeNumber(m.contractNo))}</span>
      </button>
      <span class="rm-extras">${ageTag(m.age)}${(m.extras || []).map(k => { const xi = bookingXInfo(null, k); return `<span title="${escapeAttr(xi.name)}">${escapeHtml(xi.icon)}</span>`; }).join('')}</span>
      ${m.status ? reservationBadge(m.status) : ''}
      ${m.due ? `<span class="rm-money ${m.paid >= m.due ? 'is-done' : ''}">${fmtMoney(m.paid)} / ${fmtMoney(m.due)}</span>` : ''}
      <button type="button" class="rm-move" title="${escapeAttr(t('rm.move'))}" aria-label="${escapeAttr(t('rm.move'))}" onclick="toggleRoomMove(${jsArg(r._id)}, ${jsArg(m.contractNo)})">⇄</button>
      <button type="button" class="rm-remove" title="${escapeAttr(t('rm.remove'))}" onclick="removeRoomMember(${jsArg(r._id)}, ${jsArg(m.contractNo)})">×</button>
      ${roomsState.moveFor === r._id + '|' + m.contractNo ? roomMoveHtml(r, m) : ''}
    </div>`));
  for(let i = r.members.length; i < r.capacity; i++){
    slots.push(i === r.members.length && roomsState.addFor === r._id
      ? roomAddHtml(r)
      : `<button type="button" class="rm-empty" onclick="openRoomAdd(${jsArg(r._id)})" ${i !== r.members.length ? 'tabindex="-1"' : ''}>+ ${escapeHtml(t('rm.addClient'))}</button>`);
  }
  return `
    <div class="rm-room ${r.gender} ${full ? 'is-full' : ''}" id="room-${escapeAttr(r._id)}">
      <div class="rm-room-head">
        <b>${escapeHtml(t('rm.room').replace('{n}', localizeNumber(r.number)))}</b>
        <span class="rm-gender ${r.gender}">${escapeHtml(t('rm.g.' + r.gender))}</span>
        <span class="rm-count">${localizeNumber(r.members.length)} / ${localizeNumber(r.capacity)}${full ? (sep()) + escapeHtml(t('rm.full')) : ''}</span>
        <label class="rm-beds" title="${escapeAttr(t('rm.beds'))}">${ico('bed')} <select onchange="setRoomBeds(${jsArg(r._id)}, this.value)">${Array.from({ length: 10 }, (_, i) => i + 1).map(n => `<option value="${n}" ${n === r.capacity ? 'selected' : ''} ${n < r.members.length ? 'disabled' : ''}>${localizeNumber(n)}</option>`).join('')}</select></label>
        ${r.members.length ? '' : `<button type="button" class="rm-del" title="${escapeAttr(t('rm.deleteRoom'))}" onclick="deleteRoom(${jsArg(r._id)})">${ico('trash')}</button>`}
      </div>
      ${roomsState.hotelEdit === r._id ? `<div class="rm-hotel-edit">${hotelEditorHtml(hotelNamesOf(r))}
        <div class="rm-hotel-edit-actions"><button type="button" class="btn btn-primary" onclick="saveRoomHotels(${jsArg(r._id)})">${escapeHtml(t('hn.save'))}</button>
        <button type="button" class="btn btn-ghost" onclick="roomsState.hotelEdit = null; renderRooms()">${escapeHtml(t('ct.cancelEdit'))}</button></div>
        <p class="cd-meta" style="margin:4px 0 0;">${escapeHtml(t('hn.roomNote'))}</p></div>`
        : `<div class="rm-hotels ct-muted">${hotelNamesHtml(hotelNamesOf(r)) || escapeHtml(t('hn.none'))} <button type="button" class="rp-link" onclick="roomsState.hotelEdit = ${jsArg(r._id)}; renderRooms()">${ico('pen')} ${escapeHtml(t('hn.edit'))}</button></div>`}
      <div class="rm-slots">${slots.join('')}</div>
      <div class="da-msg rm-msg"></div>
    </div>`;
}

// The place where a client is searched for and added to a room.
function roomAddHtml(r){
  const p = roomsState.pick;
  return `
    <div class="rm-add">
      ${roomsState.newGuest ? `
        <form class="rm-guest" onsubmit="return saveGiftGuest(event)">
          <b>${ico('gift')} ${escapeHtml(t('gift.newTitle'))}</b>
          <p class="ct-muted">${escapeHtml(t('gift.newHint'))}</p>
          <input name="name" required maxlength="200" placeholder="${escapeAttr(t('gift.name'))}">
          <input name="phone" dir="ltr" inputmode="tel" maxlength="20" placeholder="${escapeAttr(t('gift.phone'))}">
          <input name="nationality" maxlength="100" placeholder="${escapeAttr(t('gift.nationality'))}">
          <input name="note" maxlength="300" placeholder="${escapeAttr(t('gift.note'))}">
          <div class="gift-owner">
            <input name="giftOf" maxlength="40" autocomplete="off" placeholder="${escapeAttr(t('gift.ofSearch'))}" oninput="giftOwnerSearch(this)" onkeydown="if(event.key==='Enter'){ event.preventDefault(); const b = this.parentNode.querySelector('.go-item:not([disabled])'); if(b) b.click(); }">
            <div class="go-list" role="listbox"></div>
            <div class="go-chosen"></div>
          </div>
          <div class="ct-form-actions">
            <button type="submit" class="btn btn-primary">${escapeHtml(t('gift.save'))}</button>
            <button type="button" class="btn btn-ghost" onclick="roomsState.newGuest = false; renderRooms().then(focusRoomSearch)">${escapeHtml(t('ct.cancelEdit'))}</button>
          </div>
          <div class="da-msg rm-guest-msg"></div>
        </form>` : p ? `
        <div class="rm-pick">
          <b>${p.gift ? '' : ''}<bdi>${escapeHtml(p.clientName)}</bdi></b>
          <span class="ct-muted mono">${escapeHtml(t('ct.col.no'))} ${escapeHtml(localizeNumber(p.contractNo))}${p.phone ? (sep() + '<span dir="ltr">') + escapeHtml(p.phone) + '</span>' : ''}</span>
          ${owedAlertHtml(p.owed, p.gift)}
          <label class="rm-pick-age">${escapeHtml(t('bk.age'))} <select data-age>${ddOptionsHtml('age')}</select></label>
          <div class="rm-pick-extras">${bkTickable(!!p.gift).filter(it => it.unit !== 'night').map(it => `<label class="bk-x"><input type="checkbox" data-x="${escapeAttr(it.key)}"> ${escapeHtml(it.icon)} ${escapeHtml(xName(it))}${it.prices.adult ? ` <small>(${fmtMoney(it.prices.adult)})</small>` : ''}</label>`).join('')}</div>
          <div class="ct-form-actions">
            <button type="button" class="btn btn-primary" onclick="addRoomMember(${jsArg(r._id)})">${escapeHtml(t('rm.addToRoom'))}</button>
            <button type="button" class="btn btn-ghost" onclick="roomsState.pick = null; renderRooms().then(focusRoomSearch)">${escapeHtml(t('rm.other'))}</button>
          </div>
        </div>` : `
        <input type="search" class="rm-search" placeholder="${escapeAttr(t('rm.searchPh'))}" oninput="onRoomSearch(this.value)" autocomplete="off">
        <div class="rm-results">${roomsState.results.map((c, i) => `
          <button type="button" onclick="pickRoomCandidate(${i})"><bdi>${c.gift ? '' : ''}${escapeHtml(c.clientName)}</bdi>
            <span class="ct-muted mono">${escapeHtml(t('ct.col.no'))} ${escapeHtml(localizeNumber(c.contractNo))}${c.phone ? (sep()) + escapeHtml(c.phone) : ''}</span></button>`).join('')}
          ${roomsState.searched && !roomsState.results.length ? `<p class="ct-muted">${escapeHtml(t('rm.noCandidates'))}</p>` : ''}
        </div>
        <button type="button" class="rm-gift-btn" onclick="roomsState.newGuest = true; renderRooms().then(() => { const i = document.querySelector('#roomsGrid .rm-guest [name=name]'); if(i) i.focus(); })">${ico('gift')} ${escapeHtml(t('gift.addBtn'))}</button>`}
      <button type="button" class="rm-add-close" onclick="roomsState.addFor = null; roomsState.pick = null; roomsState.newGuest = false; renderRooms()">${escapeHtml(t('ct.cancelEdit'))}</button>
    </div>`;
}

async function openRoomAdd(roomId){
  roomsState.addFor = roomId; roomsState.pick = null; roomsState.results = []; roomsState.searched = false; roomsState.newGuest = false;
  await loadBkCatalog(roomsState.trip);
  await renderRooms();
  focusRoomSearch();
}
function focusRoomSearch(){ const s = document.querySelector('#roomsGrid .rm-search'); if(s) s.focus(); }

function onRoomSearch(q){
  clearTimeout(roomSearchTimer);
  roomSearchTimer = setTimeout(async () => {
    q = q.trim();
    if(q.length < 2){ roomsState.results = []; roomsState.searched = false; }
    else{
      try{ roomsState.results = await apiFetch(`/rooms/candidates?trip=${encodeURIComponent(roomsState.trip)}&q=${encodeURIComponent(q)}`); }
      catch(err){ roomsState.results = []; }
      roomsState.searched = true;
    }
    // Only redraw the results so the search box keeps its text and focus.
    const box = document.querySelector('#roomsGrid .rm-results');
    if(box){
      box.innerHTML = roomsState.results.map((c, i) => `
        <button type="button" onclick="pickRoomCandidate(${i})"><bdi>${c.gift ? '' : ''}${escapeHtml(c.clientName)}</bdi>
          <span class="ct-muted mono">${escapeHtml(t('ct.col.no'))} ${escapeHtml(localizeNumber(c.contractNo))}${c.phone ? (sep()) + escapeHtml(c.phone) : ''}</span></button>`).join('')
        + (roomsState.searched && !roomsState.results.length ? `<p class="ct-muted">${escapeHtml(t('rm.noCandidates'))}</p>` : '');
    }
  }, 300);
}
async function pickRoomCandidate(i){
  const pick = roomsState.pick = roomsState.results[i];
  renderRooms();
  try{ const info = await apiFetch('/reservations/contract-info/' + encodeURIComponent(pick.contractNo)); pick.owed = info.owed; }catch(err){ return; }
  if(roomsState.pick === pick && pick.owed && pick.owed.any) renderRooms();
}

// Change how many gift guests a contract can bring (any contract, also ones from the sheet).
async function editGiftsAllowed(contractNo, current){
  const v = await ffPrompt(t('gift.changeAsk'), String(current));
  if(v === null) return;
  const n = Number(String(v).trim());
  if(!Number.isInteger(n) || n < 0 || n > 20){ alert(t('gift.changeBad')); return; }
  try{ await apiFetch('/contracts/' + encodeURIComponent(contractNo), { method:'PUT', body: JSON.stringify({ giftsAllowed: n }) }); }
  catch(err){ alert(err.message); return; }
  openContract(contractNo);
}

// "Came with contract no.": search contracts by number, name or phone and choose one.
let goTimer = null, goSeq = 0, goRows = [];
function giftOwnerSearch(input){
  const box = input.closest('.gift-owner');
  box.querySelector('.go-chosen').innerHTML = '';
  delete input.dataset.chosen;
  clearTimeout(goTimer);
  const q = input.value.trim();
  const list = box.querySelector('.go-list');
  if(!q){ list.innerHTML = ''; return; }
  goTimer = setTimeout(async () => {
    const seq = ++goSeq;
    let rows = [];
    try{ rows = await apiFetch('/rooms/gift-owners?q=' + encodeURIComponent(q)); }catch(err){ list.innerHTML = `<p class="auth-error">${escapeHtml(err.message)}</p>`; return; }
    if(seq !== goSeq) return; // an older search came back late
    goRows = rows;
    list.innerHTML = rows.length ? rows.map((r, i) => {
      const full = r.used >= r.allowed;
      return `<button type="button" class="go-item" ${full ? 'disabled' : ''} onclick="giftOwnerChoose(this, ${i})">
        <span class="mono">${escapeHtml(localizeNumber(r.contractNo))}</span>
        <bdi>${escapeHtml(r.clientName)}</bdi>
        ${r.phone ? `<span dir="ltr" class="ct-muted">${escapeHtml(r.phone)}</span>` : ''}
        <span class="go-count ${full ? 'is-full' : ''}">${ico('gift')} ${escapeHtml(full ? (r.allowed ? t('gift.allUsed') : t('gift.none')) : tp('gift.usedOf', r.allowed).replace('{u}', localizeNumber(r.used)).replace('{n}', localizeNumber(r.allowed)))}</span>
      </button>`;
    }).join('') : `<p class="ct-muted go-empty">${escapeHtml(t('gift.noMatch'))}</p>`;
  }, 250);
}
function giftOwnerChoose(btn, i){
  const r = goRows[i];
  if(!r) return;
  const box = btn.closest('.gift-owner');
  const input = box.querySelector('input[name="giftOf"]');
  input.value = r.contractNo;
  input.dataset.chosen = r.contractNo;
  box.querySelector('.go-list').innerHTML = '';
  box.querySelector('.go-chosen').innerHTML = `✓ <b class="mono">${escapeHtml(localizeNumber(r.contractNo))}</b>${sep()}<bdi>${escapeHtml(r.clientName)}</bdi>${sep()}${ico('gift')} ${escapeHtml(t('gift.afterThis').replace('{u}', localizeNumber(r.used + 1)).replace('{n}', localizeNumber(r.allowed)))}`;
}

// A gift guest (no contract): saved as GIFT-000n, then picked for this room right away.
async function saveGiftGuest(e){
  e.preventDefault();
  const f = e.target;
  const msg = f.querySelector('.rm-guest-msg');
  const btn = f.querySelector('[type="submit"]');
  btn.disabled = true;
  try{
    const guest = await apiFetch('/rooms/guests', { method: 'POST', body: JSON.stringify({
      name: f.name.value.trim(), phone: f.phone.value.trim(), nationality: f.nationality.value.trim(), note: f.note.value.trim(), giftOf: f.giftOf.value.trim()
    }) });
    roomsState.newGuest = false;
    roomsState.pick = guest;
    renderRooms();
  }catch(err){
    msg.textContent = err.message;
    msg.className = 'da-msg rm-guest-msg is-error';
    btn.disabled = false;
  }
  return false;
}

async function addRoomMember(roomId){
  const card = document.getElementById('room-' + roomId);
  const extras = [...card.querySelectorAll('.rm-pick-extras input[data-x]:checked')].map(i => i.dataset.x);
  const ageSel = card.querySelector('.rm-pick [data-age]');
  const age = ageSel ? ageSel.value : 'adult';
  const btn = card.querySelector('.rm-pick .btn-primary');
  btn.disabled = true;
  try{
    await apiFetch(`/rooms/${encodeURIComponent(roomId)}/members`, { method: 'POST', body: JSON.stringify({ contractNo: roomsState.pick.contractNo, extras, age }) });
    roomsState.pick = null; roomsState.results = []; roomsState.searched = false;
    const room = roomsState.rooms.find(r => r._id === roomId);
    // Keep adding to the same room until it's full.
    if(!room || room.members.length + 1 >= room.capacity) roomsState.addFor = null;
    await renderRooms();
    focusRoomSearch();
    if(typeof renderMyBookings === 'function' && canPower('reserve')) renderMyBookings();
    refreshUnpaid();
    loadRoomTrips(true); // seats left on the trip changed
  }catch(err){
    card.querySelector('.rm-msg').textContent = err.message;
    card.querySelector('.rm-msg').className = 'da-msg rm-msg is-error';
    btn.disabled = false;
  }
}

async function removeRoomMember(roomId, contractNo){
  if(!await ffConfirm(t('rm.removeConfirm'))) return;
  try{ await apiFetch(`/rooms/${encodeURIComponent(roomId)}/members/${encodeURIComponent(contractNo)}`, { method: 'DELETE' }); }
  catch(err){ alert(err.message); return; }
  await renderRooms();
  loadRoomTrips(true); // seats were given back
  if(canPower('reserve')) renderMyBookings();
  refreshUnpaid();
}

async function newRoom(gender){
  if(!roomsState.trip) return;
  try{
    const beds = document.getElementById('roomsBeds').value;
    const room = await apiFetch('/rooms', { method: 'POST', body: JSON.stringify({ scheduleId: roomsState.trip, gender, beds: beds ? Number(beds) : undefined }) });
    roomsState.hotelEdit = room._id; // type the room's hotels right away
    await openRoomAdd(room._id);
    const el = document.getElementById('room-' + room._id);
    if(el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }catch(err){ alert(err.message); }
}

// A room's hotels: typed on the room card; everyone in the room gets them on their booking.
async function saveRoomHotels(roomId){
  const card = document.getElementById('room-' + roomId);
  const hotels = readHotelEditor(card && card.querySelector('.rm-hotel-edit'));
  try{ await apiFetch('/rooms/' + encodeURIComponent(roomId), { method: 'PATCH', body: JSON.stringify({ hotels }) }); }
  catch(err){ const m = card && card.querySelector('.rm-msg'); if(m){ m.textContent = err.message; m.className = 'da-msg rm-msg is-error'; } return; }
  roomsState.hotelEdit = null;
  loadHotelSuggest(true);
  renderRooms();
}

/* Hotel names in Makkah and Madinah, typed on each booking / shared room (several per city). */
const HOTEL_ICON = { makkah: '', madinah: '' };
let hotelSuggestLoaded = false;
async function loadHotelSuggest(force){
  if(hotelSuggestLoaded && !force) return;
  hotelSuggestLoaded = true;
  let names = { makkah: [], madinah: [] };
  try{ names = await apiFetch('/reservations/hotel-names'); }catch(err){ hotelSuggestLoaded = false; }
  ['makkah', 'madinah'].forEach(city => {
    let dl = document.getElementById('hotelSuggest-' + city);
    if(!dl){ dl = document.createElement('datalist'); dl.id = 'hotelSuggest-' + city; document.body.appendChild(dl); }
    dl.innerHTML = (names[city] || []).map(n => `<option value="${escapeAttr(n)}">`).join('');
  });
}
const hotelInputHtml = (city, value) => `<span class="hn-item"><input type="text" class="hn-input" data-hcity="${city}" list="hotelSuggest-${city}" maxlength="80" dir="auto" autocomplete="off" value="${escapeAttr(value || '')}" placeholder="${escapeAttr(t('hn.ph'))}" oninput="hotelEditorChanged(this)"><button type="button" class="hn-del" title="${escapeAttr(t('admin.remove'))}" aria-label="${escapeAttr(t('admin.remove'))}" onclick="hotelRemove(this)">×</button></span>`;
// value = { makkah: [names], madinah: [names] }; onChange = name of a function to call when it changes.
function hotelEditorHtml(value, onChange){
  value = value || {};
  const lists = { makkah: ddValues('hotelMakkah'), madinah: ddValues('hotelMadinah') };
  const none = !lists.makkah.length && !lists.madinah.length;
  return `<div class="hn-editor hn-dd" data-onchange="${escapeAttr(onChange || '')}">${['makkah', 'madinah'].map(city => {
    const cur = (value[city] || [])[0] || '';
    const opts = lists[city].map(String);
    if(cur && !opts.includes(cur)) opts.push(cur); // a hotel saved before the list (or removed from it) still shows
    return `<label class="hn-city" data-city="${city}"><span class="hn-label">${HOTEL_ICON[city]} ${escapeHtml(t('bk.hotelIn.' + city))}</span>
      <select class="hn-input" data-hcity="${city}" onchange="hotelEditorChanged(this)">
        <option value="">${escapeHtml(t('hn.choose'))}</option>
        ${opts.map(n => `<option value="${escapeAttr(n)}" ${n === cur ? 'selected' : ''}>${escapeHtml(n)}</option>`).join('')}
      </select></label>`;
  }).join('')}${none ? `<p class="cd-meta hn-empty">${escapeHtml(t(isAdminUser() ? 'hn.emptyAdmin' : 'hn.empty'))}</p>` : ''}</div>`;
}
function readHotelEditor(root){
  const out = { makkah: [], madinah: [] };
  if(root) root.querySelectorAll('.hn-input').forEach(el => { const v = el.value.trim(); if(v && !out[el.dataset.hcity].includes(v)) out[el.dataset.hcity].push(v); });
  return out;
}
function hotelEditorFire(ed){ const fn = ed && ed.dataset.onchange; if(fn && typeof window[fn] === 'function') window[fn](ed); }
function hotelEditorChanged(el){ hotelEditorFire(el.closest('.hn-editor')); }
function hotelAdd(btn){
  const city = btn.closest('.hn-city'), list = city.querySelector('.hn-list');
  if(list.children.length >= 6) return;
  list.insertAdjacentHTML('beforeend', hotelInputHtml(city.dataset.city, ''));
  list.lastElementChild.querySelector('input').focus();
}
function hotelRemove(btn){
  const item = btn.closest('.hn-item'), ed = item.closest('.hn-editor');
  if(item.parentElement.children.length > 1) item.remove(); else item.querySelector('input').value = '';
  hotelEditorFire(ed);
}
// A booking's / room's hotels (older bookings kept one hotel per city as { name }).
function hotelNamesOf(r){
  const h = (r && r.hotelNames) || {};
  const old = (r && r.hotels) || {};
  const city = (c) => (h[c] || []).length ? h[c] : old[c] && old[c].name ? [old[c].name] : [];
  return { makkah: city('makkah'), madinah: city('madinah') };
}
const hotelNamesHtml = (h) => ['makkah', 'madinah'].filter(c => (h[c] || []).length).map(c => HOTEL_ICON[c] + ' ' + h[c].map(n => `<bdi>${escapeHtml(n)}</bdi>`).join(' + ')).join((sep()));


// Change how many people a room takes (not below the people already in it).
async function setRoomBeds(roomId, beds){
  try{ await apiFetch('/rooms/' + encodeURIComponent(roomId), { method: 'PATCH', body: JSON.stringify({ beds: Number(beds) }) }); }
  catch(err){ alert(err.message); }
  renderRooms();
}

async function deleteRoom(roomId){
  try{ await apiFetch('/rooms/' + encodeURIComponent(roomId), { method: 'DELETE' }); }
  catch(err){ alert(err.message); return; }
  renderRooms();
}

async function saveRoomSize(e){
  e.preventDefault();
  try{
    await apiFetch('/rooms/settings', { method: 'PUT', body: JSON.stringify({ size: Number(document.getElementById('roomSizeInput').value) }) });
    renderRooms();
  }catch(err){ alert(err.message); }
  return false;
}

// A member's contract, on its Bookings tab.
function openRoomMember(contractNo){
  cdTab = 'bookings';
  cdTabFor = contractNo;
  openContract(contractNo);
}

/* ---------- Remaining extras (bookings not fully paid; "payment" power) ---------- */
function placeUnpaidCard(){
  const card = document.getElementById('unpaidCard');
  const can = canPower('payment');
  card.classList.toggle('hidden', !can);
  if(!can) return;
  const slotId = 'adminPanelReservations';
  const slot = document.getElementById(slotId);
  // After "Bookings for clients" / "Shared rooms" when they're in the same place, otherwise first.
  const rooms = document.getElementById('roomsCard');
  const bookings = document.getElementById('bookingsCard');
  const anchor = rooms.parentElement === slot ? rooms : bookings.parentElement === slot ? bookings : null;
  const after = anchor ? anchor.nextSibling : slot.firstChild;
  if(card.parentElement !== slot) slot.insertBefore(card, after);
}

let unpaidTimer = null;
function onUnpaidSearch(){ clearTimeout(unpaidTimer); unpaidTimer = setTimeout(renderUnpaid, 300); }
// After a payment is saved or removed, keep the list up to date.
function refreshUnpaid(){ if(!document.getElementById('unpaidCard').classList.contains('hidden')) renderUnpaid(); }

async function renderUnpaid(){
  const box = document.getElementById('unpaidList');
  const tripSel = document.getElementById('unpaidTrip');
  const params = new URLSearchParams({ sort: document.getElementById('unpaidSort').value || 'start' });
  const q = document.getElementById('unpaidSearch').value.trim();
  if(q) params.set('q', q);
  if(tripSel.value) params.set('trip', tripSel.value);
  let data;
  try{ data = await apiFetch('/reservations/unpaid?' + params.toString()); }
  catch(err){ box.innerHTML = `<p class="auth-error">${escapeHtml(err.message)}</p>`; return; }

  const current = tripSel.value;
  tripSel.innerHTML = `<option value="">${escapeHtml(t('up.allTrips'))}</option>` + data.trips.map(x =>
    `<option value="${escapeAttr(x._id)}" ${x._id === current ? 'selected' : ''}>${escapeHtml(x.destination)}${sep()}${fmtDate(x.start)} (${localizeNumber(x.count)})</option>`).join('');
  if(current && !data.trips.some(x => x._id === current)) tripSel.value = '';

  document.getElementById('unpaidTiles').innerHTML = `
    <div class="up-tile"><span>${escapeHtml(t('up.bookings'))}</span><b>${localizeNumber(data.count)}</b></div>
    <div class="up-tile"><span>${escapeHtml(t('pay.due'))}</span><b>${fmtMoney(data.totals.due)}</b></div>
    <div class="up-tile is-paid"><span>${escapeHtml(t('pay.paid'))}</span><b>${fmtMoney(data.totals.paid)}</b></div>
    <div class="up-tile is-left"><span>${escapeHtml(t('pay.remaining'))}</span><b>${fmtMoney(data.totals.remaining)}</b>
      ${data.departedCount ? `<small>${ico('alert')} ${escapeHtml(tn('up.departedN', (data.departedCount)))}</small>` : ''}</div>`;

  if(!data.rows.length){
    box.innerHTML = `<p class="empty-state">${escapeHtml(t(q || current ? 'up.noMatch' : 'up.none'))}</p>`;
    return;
  }
  box.innerHTML = `
    <div class="up-table-wrap" data-lenis-prevent>
      <table class="up-table">
        <thead><tr>
          <th>${escapeHtml(t('ct.col.client'))}</th><th>${escapeHtml(t('pr.trip'))}</th>
          <th class="num">${escapeHtml(t('pay.due'))}</th><th class="num">${escapeHtml(t('pay.paid'))}</th><th class="num">${escapeHtml(t('pay.remaining'))}</th>
          <th>${escapeHtml(t('up.lastPayment'))}</th><th></th>
        </tr></thead>
        <tbody>${data.rows.map(r => {
          const pct = r.due ? Math.min(100, Math.round(r.paid / r.due * 100)) : 0;
          return `
          <tr class="${r.departed ? 'is-departed' : ''}" onclick="openUnpaid(${jsArg(r.contractNo)}, ${jsArg(r._id)})">
            <td><b><bdi>${escapeHtml(r.clientName)}</bdi></b>
              <div class="ct-muted mono">${escapeHtml(t('ct.col.no'))} ${escapeHtml(localizeNumber(r.contractNo))}${r.phone ? `${sep()}<span dir="ltr">${escapeHtml(r.phone)}</span>` : ''}</div></td>
            <td>${escapeHtml(r.destination)}<div class="ct-muted">${fmtDate(r.start)}${sep()}${ico('user')} ${localizeNumber(r.travelers)}
              ${r.departed ? `<span class="up-late">${escapeHtml(t('up.departed'))}</span>` : ''}</div></td>
            <td class="num">${fmtMoney(r.due)}</td>
            <td class="num up-paid">${fmtMoney(r.paid)}<div class="up-mini"><span style="width:${pct}%"></span></div></td>
            <td class="num up-left"><b>${fmtMoney(r.remaining)}</b></td>
            <td>${r.lastPayment ? fmtDate(r.lastPayment) : `<span class="ct-muted">${escapeHtml(t('up.never'))}</span>`}</td>
            <td class="up-acts"><button class="small-btn" onclick="event.stopPropagation(); openUnpaid(${jsArg(r.contractNo)}, ${jsArg(r._id)})">+ ${escapeHtml(t('pay.add'))}</button>${r.phone ? waBtn(r.phone, WA.remind(r)) : ''}</td>
          </tr>`;
        }).join('')}</tbody>
      </table>
    </div>
    ${data.count > data.rows.length ? `<p class="cd-meta">${escapeHtml(t('up.more').replace('{n}', localizeNumber(data.rows.length)).replace('{t}', localizeNumber(data.count)))}</p>` : ''}`;
}

// Open the contract on its Bookings tab with the payment form of this booking already open.
function openUnpaid(contractNo, reservationId){
  cdTab = 'bookings';
  cdTabFor = contractNo;
  cdPayOpenNext = reservationId;
  openContract(contractNo);
}

function reservationBadge(status){
  const info = status === 'confirmed' ? ['reservation.confirmed', 'badge-active']
    : status === 'rejected' ? ['reservation.rejected', 'badge-done'] : ['reservation.pending', 'badge-upcoming'];
  return `<span class="badge ${info[1]}">${escapeHtml(t(info[0]))}</span>`;
}

/* ---------- Booking extras: the Admin's list (meals, train, visa, transport, upgrades, ...) ----------
   Each extra has a price per traveller for an adult, a child and an infant, and is charged once per
   trip or per extra night. "Extra person" is never ticked: it's charged for each traveller above the
   persons the contract covers. */
let bkCatalog = [];         // [{ key, en, ar, icon, unit, prices: { adult, child, infant }, active, builtIn, auto }]
const BK_AGES = ['adult', 'child', 'infant'];
const BK_OLD_EXTRAS = ['breakfast', 'lunch', 'dinner', 'train', 'visa'];
// tripId: use that trip's own prices (where the Admin set them), else the general prices.
async function loadBkCatalog(tripId){
  try{ bkCatalog = (await apiFetch('/reservations/extra-prices' + (tripId ? '?trip=' + encodeURIComponent(tripId) : ''))).catalog || []; }catch(err){}
  return bkCatalog;
}
// Gift guests only pay the ticket, visa and barcode, so only those can be ticked for them.
const GIFT_EXTRAS = ['visa', 'visaOnly', 'ticket'];
const bkTickable = (gift) => bkCatalog.filter(x => x.active && !x.auto && (!(gift ?? (typeof bkContract !== 'undefined' && bkContract && bkContract.gift)) || GIFT_EXTRAS.includes(x.key)));
const bkExtraPersonItem = () => bkCatalog.find(x => x.key === 'extraPerson' && x.active);
const xName = (x) => (LANG === 'ar' && x.ar) ? x.ar : (x.en || x.key);
// Name and icon of an extra on a booking: as it was when booked, else today's list.
function bookingXInfo(r, k){
  const p = r && r.extraPrices && r.extraPrices[k];
  if(p && typeof p === 'object') return { icon: p.icon || '', name: xName({ ...p, key: k }) };
  const c = bkCatalog.find(x => x.key === k);
  if(c) return { icon: c.icon, name: xName(c) };
  return { icon: '', name: t('bk.x.' + k) };
}
// Extras ticked for a traveller (older bookings stored breakfast: true, ...).
const travExtras = (x) => Array.isArray(x.extras) ? x.extras : BK_OLD_EXTRAS.filter(k => x[k]);
// "👶 child" style label for an age group (nothing for adults).
const ageTag = (age) => age && age !== 'adult' ? `<span class="age-tag ${escapeAttr(age)}">${escapeHtml(t('age.' + age))}</span>` : '';

// The booking window's travellers: { name, age, x: { key: true }, extraPerson }.
let bkExtraNights = 0;
const bkNeedsNights = () => bkTickable().some(it => it.unit === 'night' && bkTravelers.some(x => x.x[it.key]));
function bkRowFee(x){
  let sum = 0;
  bkTickable().forEach(it => { if(x.x[it.key]) sum += (it.prices[x.age] || 0) * (it.unit === 'night' ? bkExtraNights : 1); });
  const ep = bkExtraPersonItem();
  if(x.extraPerson && ep) sum += ep.prices[x.age] || 0;
  return sum;
}

// What the client should pay for the extras (after discount), what they paid, and what's left.
function extrasMoney(r){
  const due = Math.max(0, (r.extrasTotal || 0) - (r.discountAmount || 0));
  const paid = r.extrasPaid || 0;
  return { due, paid, remaining: Math.max(0, Math.round((due - paid) * 100) / 100), done: due > 0 && paid >= due - 0.001 };
}

// "4 travellers · ☕ 4 · 🍽 2 · 🚆 3" plus the names, for booking lists.
function travelersSummaryHtml(r){
  const list = r.travelers || [];
  if(!list.length) return '';
  const keys = [...new Set(list.flatMap(travExtras))];
  const counts = keys.map(k => [k, list.filter(x => travExtras(x).includes(k)).length]).filter(([, n]) => n);
  const extraPersons = list.filter(x => x.extraPerson).length;
  const kids = list.filter(x => x.age === 'child').length, babies = list.filter(x => x.age === 'infant').length;
  return `
    <div class="bk-trav-sum">
      <span class="bk-trav-count">${ico('user')} ${escapeHtml(tn('bk.travelersN', (list.length)))}${kids || babies ? ` <small>(${[kids ? localizeNumber(kids) + ' ' + t('age.child') : '', babies ? localizeNumber(babies) + ' ' + t('age.infant') : ''].filter(Boolean).map(escapeHtml).join((sep()))})</small>` : ''}</span>
      ${hotelNamesHtml(hotelNamesOf(r)) ? `<span class="bk-extra-pill">${hotelNamesHtml(hotelNamesOf(r))}</span>` : ''}
      ${r.nights ? `<span class="bk-extra-pill">${ico('moon')} ${escapeHtml(nightsWord(r.nights))}${r.extraNights ? ' + ' + escapeHtml(t('bk.extraNightsN').replace('{n}', localizeNumber(r.extraNights))) : ''}</span>` : ''}
      ${extraPersons ? `<span class="bk-extra-pill">${ico('plus')} ${escapeHtml(tn('bk.extraPersonN', (extraPersons)))}</span>` : ''}
      ${r.room && r.room.number ? `<span class="bk-room-pill ${escapeAttr(r.room.gender || '')}">${ico('bed')} ${escapeHtml(t('rm.room').replace('{n}', localizeNumber(r.room.number)))}${sep()}${escapeHtml(t('rm.g.' + (r.room.gender || 'men')))}</span>` : ''}
      ${r.extrasTotal ? `<span class="bk-fee-pill">${escapeHtml(t('bk.totalFees'))}: ${r.discountAmount
        ? `<s>${fmtMoney(r.extrasTotal)}</s> ${fmtMoney(r.extrasTotal - r.discountAmount)}`
        : fmtMoney(r.extrasTotal)}</span>` : ''}
      ${r.discountAmount ? `<span class="bk-disc-pill">${escapeHtml(t('dr.discount'))} − ${fmtMoney(r.discountAmount)}</span>` : ''}
      ${r.discountPending || (r.discountRequests || []).some(d => d.status === 'pending') ? `<span class="bk-disc-pill is-pending">${ico('clock')} ${escapeHtml(t('dr.pendingShort'))}</span>` : ''}
      ${(() => {
        const m = extrasMoney(r);
        if(!m.due || r.status === 'rejected') return '';
        return m.done
          ? `<span class="bk-pay-pill is-done">✓ ${escapeHtml(t('pay.fullyPaid'))}</span>`
          : `<span class="bk-pay-pill">${escapeHtml(t('pay.paid'))} ${fmtMoney(m.paid)}${sep()}${escapeHtml(t('pay.remaining'))} ${fmtMoney(m.remaining)}</span>`;
      })()}
      ${counts.map(([k, n]) => { const xi = bookingXInfo(r, k); return `<span class="bk-extra-pill" title="${escapeAttr(xi.name)}">${escapeHtml(xi.icon)} ${escapeHtml(xi.name)} ${fmtNum(n)}</span>`; }).join('')}
    </div>
    <div class="bk-trav-names">${list.map(x => {
      const extras = travExtras(x).map(k => bookingXInfo(r, k).icon).join('');
      return `<span class="bk-trav-name">${travNameHtml(x)}${ageTag(x.age)}${broughtTagHtml(x)}${extras ? ` <span class="bk-trav-icons">${escapeHtml(extras)}</span>` : ''}</span>`;
    }).join('')}</div>`;
}

// A traveller's name, or "name to add" when it was left empty at booking.
// Staff see whether the passport / photo were brought (✓ brought, ✗ not yet).
const broughtTagHtml = (x) => session && session.type === 'client' ? '' : ` <span class="bk-brought-tag">${['passport', 'photo'].map(k => {
  const ok = !!(x.brought && x.brought[k]);
  return `<span class="${ok ? 'is-ok' : 'is-miss'}" title="${escapeAttr(t('bk.brought.' + k) + ': ' + t(ok ? 'bk.brought.yes' : 'bk.brought.no'))}">${k === 'passport' ? '' : ''}${ok ? '✓' : '✗'}</span>`;
}).join('')}</span>`;
const travNameHtml = (x) => x && (x.name || '').trim() ? `<bdi>${escapeHtml(x.name)}</bdi>` : `<span class="bk-name-later">${escapeHtml(t('bk.nameLater'))}</span>`;

async function renderMyBookings(){
  const box = document.getElementById('myBookingsList');
  let list = [];
  try{ list = await apiFetch('/reservations/mine'); }catch(err){ box.innerHTML = `<p class="auth-error">${escapeHtml(err.message)}</p>`; return; }
  if(!list.length){ box.innerHTML = `<p class="empty-state">${escapeHtml(t('bk.none'))}</p>`; return; }
  box.innerHTML = list.map(r => `
    <div class="bk-row-wrap">
      <div class="bk-row">
        <div class="bk-trip"><b>${escapeHtml(r.destination)}</b><span class="ct-muted">${fmtDate(r.start)} ${rarr()} ${fmtDate(r.end)}</span></div>
        <div class="bk-client"><span><bdi>${escapeHtml(r.clientName)}</bdi></span><span class="ct-muted mono">${[r.contractNo ? escapeHtml(t('ct.col.no')) + ' ' + escapeHtml(r.contractNo) : '', r.username ? '@' + escapeHtml(r.username) : ''].filter(Boolean).join((sep()))}</span></div>
        <div class="bk-when ct-muted">${fmtDate((r.createdAt || '').slice(0, 10))}</div>
        <div>${reservationBadge(r.status)}</div>
      </div>
      ${travelersSummaryHtml(r)}
    </div>`).join('');
}

let bkTrips = [];
let bkContract = null;    // from /reservations/contract-info: { contractNo, clientName, pax, maxTravelers, blocked, nights, gift, ... }
let bkTravelers = [];     // [{ name, age, x: { key: true }, extraPerson }]
let bkRoomPlan = null;    // { makkah: [6 counts], madinah: [6], same: true, touched: false }
let bkGender = '';        // one-person contract booked alone: 'men' / 'women' shared room
// A one-person contract with one traveller goes into a shared room (no room plan to choose).
const bkSingleRoom = () => !!(bkContract && bkContract.singleRoom && bkTravelers.length === 1);
function bkSetGender(g){ bkGender = g; renderBkRooms(); bkUpdateSummary(); }
let bkSearchTimer = null;

// One line about a trip: nights, airline and hotels (whatever is filled in).
function tripFactsHtml(s){
  const bits = [];
  if(s.tripNights) bits.push(`${escapeHtml(nightsWord(s.tripNights))}`);
  if(s.tripNo) bits.push(`<bdi dir="ltr">#${escapeHtml(s.tripNo)}</bdi>`);
  if(s.airline) bits.push(`${escapeHtml(airlineName(s.airline))}`);
  ['makkah', 'madinah'].forEach(city => { if(s[city] && s[city].nights) bits.push(`${HOTEL_ICON[city]} ${escapeHtml(t('city.' + city))} (${localizeNumber(s[city].nights)})`); });
  return bits.length ? `<span class="bk-facts">${bits.join((sep()))}</span>` : '';
}
const airlineName = (a) => a === 'egyptair' ? t('air.egyptair') : a === 'saudia' ? t('air.saudia') : a;

// Book a trip on a contract. Pass a contract number to skip the contract search (e.g. from the contract window).
async function openReserveModal(prefillContractNo){
  if(!canPower('reserve')) return;
  const body = document.getElementById('reserveBody');
  body.innerHTML = `<p class="empty-state">${escapeHtml(t('imp.reading'))}</p>`;
  openModal('reserveModal');
  try{
    const [trips] = await Promise.all([apiFetch('/schedule'), loadBkCatalog()]);
    bkTrips = trips;
  }
  catch(err){ body.innerHTML = `<p class="auth-error">${escapeHtml(err.message)}</p>`; return; }
  const today = new Date().toLocaleDateString('en-CA');
  bkTrips = (bkTrips || []).filter(s => s.start >= today).sort((a, b) => a.start.localeCompare(b.start));

  body.innerHTML = `
    <h3>${escapeHtml(t('bk.modalTitle'))}</h3>
    <form id="reserveForm" onsubmit="return submitReservation(event)" novalidate>
      <div class="bk-step"><span class="bk-num">1</span>${escapeHtml(t('bk.pickContract'))}</div>
      <div id="bkContractBox"></div>

      <div class="bk-step"><span class="bk-num">2</span>${escapeHtml(t('bk.travelers'))}</div>
      <div id="bkTravelers" class="bk-travelers"></div>

      <div class="bk-step"><span class="bk-num">3</span>${escapeHtml(t('bk.pickTrip'))}</div>
      <div class="bk-trips" id="bkTrips">
        ${bkTrips.length ? bkTrips.map(s => `
          <label class="bk-tripcard" data-seats="${Number(s.seats) || 0}" data-nights="${Number(s.tripNights) || 0}">
            <input type="radio" name="bkTrip" value="${escapeAttr(s._id)}" onchange="bkTripChanged()">
            <span class="bk-dest">${escapeHtml(loc(s.destination) || '—')}</span>
            <span class="bk-dates">${fmtDate(s.start)} ${rarr()} ${fmtDate(s.end)}</span>
            ${fmtHijri(s.start) ? `<span class="bk-hijri">${escapeHtml(fmtHijri(s.start))}</span>` : ''}
            ${tripFactsHtml(s)}
            <span class="bk-meta"></span>
          </label>`).join('') : `<p class="empty-state">${escapeHtml(t('bk.noTrips'))}</p>`}
      </div>

      <div class="bk-step"><span class="bk-num">4</span>${escapeHtml(t('bk.hotelsRooms'))}</div>
      <div id="bkHotels" class="bk-hotels"></div>
      <div id="bkRooms" class="bk-rooms"></div>

      <div class="bk-step"><span class="bk-num">5</span>${escapeHtml(t('bk.notes'))}</div>
      <textarea id="bkNotes" rows="2" maxlength="500" dir="auto" class="bk-notes" placeholder="${escapeAttr(t('bk.notesPh'))}"></textarea>

      <div class="bk-summary" id="bkSummary"></div>
      <div class="ct-form-actions">
        <button type="submit" class="btn btn-primary" id="bkSubmit" disabled>${escapeHtml(t('bk.confirm'))}</button>
        <button type="button" class="btn btn-ghost" onclick="closeModal('reserveModal')">${escapeHtml(t('ct.cancelEdit'))}</button>
        <span class="auth-error" id="bkError" style="margin:0;"></span>
      </div>
    </form>`;
  bkContract = null;
  bkTravelers = [];
  bkExtraNights = 0;
  bkRoomPlan = null;
  bkHotels = { makkah: [], madinah: [] };
  renderBkHotels();
  if(prefillContractNo) await bkPickContract(prefillContractNo);
  else { renderBkContractBox(); renderBkTravelers(); renderBkRooms(); }
  bkUpdateTrips();
  bkUpdateSummary();
}

// Step 1: either the chosen contract (with "Change"), or a search box with results.
function renderBkContractBox(){
  const box = document.getElementById('bkContractBox');
  if(bkContract){
    const c = bkContract;
    box.innerHTML = `
      <div class="bk-contract-chosen ${c.blocked ? 'is-blocked' : ''}">
        <span class="bk-avatar">${escapeHtml((c.clientName || '?').trim().charAt(0).toUpperCase())}</span>
        <span class="bk-cc-info">
          <b>${c.gift ? '' : ''}<bdi>${escapeHtml(c.clientName)}</bdi></b>
          <span class="ct-muted mono">${escapeHtml(t('ct.col.no'))} ${escapeHtml(c.contractNo)}${c.ref ? (sep()) + escapeHtml(t('ct.refShort')) + ' ' + escapeHtml(c.ref) : ''}${c.phone ? (sep()) + escapeHtml(c.phone) : ''}</span>
          ${c.nights ? `<span class="bk-nights-left ${c.nights.balance <= 0 ? 'is-out' : ''}">${ico('moon')} ${escapeHtml(t('bk.nightsLeft').replace('{n}', localizeNumber(c.nights.balance)).replace('{t}', nightsWord(c.nights.total)))}</span>` : ''}
          ${owedAlertHtml(c.owed, c.gift)}
          ${c.blocked ? `<span class="bk-blocked">${ico('ban')} ${escapeHtml(t('blk.isBlocked'))}${c.blocked.reason ? ': ' + escapeHtml(c.blocked.reason) : ''}</span>` : ''}
          ${c.hasAccount ? '' : `<span class="bk-no-account">${escapeHtml(t('bk.noAccountNote'))}</span>`}
        </span>
        <button type="button" class="small-btn" onclick="bkChangeContract()">${escapeHtml(t('bk.change'))}</button>
      </div>`;
    return;
  }
  box.innerHTML = `
    <input type="search" id="bkContractSearch" class="ct-search bk-search" placeholder="${escapeAttr(t('bk.searchContract'))}" oninput="bkSearchContracts()" autocomplete="off">
    <div class="bk-clients" id="bkContractResults" data-lenis-prevent><p class="cd-meta" style="margin:0;">${escapeHtml(t('bk.typeToSearch'))}</p></div>`;
  setTimeout(() => { const el = document.getElementById('bkContractSearch'); if(el) el.focus(); }, 60);
}

function bkSearchContracts(){
  clearTimeout(bkSearchTimer);
  bkSearchTimer = setTimeout(async () => {
    const q = document.getElementById('bkContractSearch').value.trim();
    const box = document.getElementById('bkContractResults');
    if(!q){ box.innerHTML = `<p class="cd-meta" style="margin:0;">${escapeHtml(t('bk.typeToSearch'))}</p>`; return; }
    let data;
    try{ data = await apiFetch('/contracts?' + new URLSearchParams({ q, limit: 12, sort: 'contractNo' })); }
    catch(err){ box.innerHTML = `<p class="auth-error">${escapeHtml(err.message)}</p>`; return; }
    box.innerHTML = data.rows.length ? data.rows.map(r => `
      <button type="button" class="bk-client-opt" onclick="bkPickContract(${jsArg(r.contractNo)})">
        <span class="bk-avatar">${escapeHtml((r.clientName || '?').trim().charAt(0).toUpperCase())}</span>
        <span><bdi>${escapeHtml(r.clientName || '—')}</bdi>
          <span class="ct-muted mono">${escapeHtml(t('ct.col.no'))} ${escapeHtml(r.contractNo)}${r.phone ? (sep()) + escapeHtml(r.phone) : ''}</span></span>
        ${r.blocked ? `<span class="badge badge-blocked">${ico('ban')} ${escapeHtml(t('blk.badge'))}</span>` : ''}
        ${contractStatusBadge(r.status)}
      </button>`).join('') : `<p class="empty-state" style="margin:0;">${escapeHtml(t('ct.noResults'))}</p>`;
  }, 250);
}

const bkNewTraveler = (name = '') => ({ name, age: 'adult', x: {}, extraPerson: false, brought: { passport: false, photo: false } });
// Tick boxes beside a traveller's name: did the client bring the passport / photo?
const broughtBoxesHtml = (b) => `<span class="bk-brought">${['passport', 'photo'].map(k =>
  `<label><input type="checkbox" data-brought="${k}" ${b && b[k] ? 'checked' : ''}> ${k === 'passport' ? '' : ''} ${escapeHtml(t('bk.brought.' + k))}</label>`).join('')}</span>`;

async function bkPickContract(contractNo){
  try{ bkContract = await apiFetch('/reservations/contract-info/' + encodeURIComponent(contractNo)); }
  catch(err){ document.getElementById('bkError').textContent = err.message; return; }
  // Start with as many rows as the contract covers; the first traveller is the client.
  const n = bkContract.pax || 1;
  bkTravelers = Array.from({ length: n }, (_, i) => bkNewTraveler(i === 0 ? (bkContract.clientName || '') : ''));
  bkRoomPlan = null;
  bkGender = bkContract.roomGender || '';
  bkMarkExtraPersons();
  renderBkContractBox();
  renderBkTravelers();
  renderBkRooms();
  bkUpdateTrips();
  bkUpdateSummary();
}

function bkChangeContract(){
  bkContract = null;
  bkTravelers = [];
  bkRoomPlan = null;
  renderBkContractBox();
  renderBkTravelers();
  renderBkRooms();
  bkUpdateTrips();
  bkUpdateSummary();
}

// Most travellers allowed (worked out by the server: the contract's persons, more when "Extra person" is on).
function bkMaxTravelers(){ return (bkContract && (bkContract.maxTravelers || bkContract.pax)) || 10; }
// Travellers after the contract's persons pay the "Extra person" fee.
function bkMarkExtraPersons(){
  const pax = bkContract && bkContract.pax;
  bkTravelers.forEach((x, i) => { x.extraPerson = !!(pax && i >= pax); });
}

// Read what's typed/ticked in the travellers table back into bkTravelers.
function bkReadTravelers(){
  document.querySelectorAll('#bkTravelers .bk-trav-row').forEach((row, i) => {
    const x = bkTravelers[i];
    if(!x) return;
    x.name = row.querySelector('.bk-trav-input').value;
    x.brought = { passport: !!(row.querySelector('[data-brought="passport"]') || {}).checked, photo: !!(row.querySelector('[data-brought="photo"]') || {}).checked };
    const age = row.querySelector('select[data-age]');
    if(age) x.age = age.value;
    bkTickable().forEach(it => { const cb = row.querySelector(`input[data-extra="${it.key}"]`); if(cb) x.x[it.key] = cb.checked; });
  });
  const nightsInput = document.getElementById('bkExtraNights');
  if(nightsInput) bkExtraNights = Math.max(0, Math.min(60, parseInt(nightsInput.value, 10) || 0));
}

// Prices of an extra for the three ages, for the column heading's tooltip.
const bkPriceTitle = (it) => BK_AGES.map(a => `${t('age.' + a)}: ${Math.round(it.prices[a] || 0)}`).join((sep())) + (it.unit === 'night' ? (sep()) + t('ep.perNight') : '');

function renderBkTravelers(){
  const box = document.getElementById('bkTravelers');
  const c = bkContract;
  if(!c){ box.innerHTML = `<p class="cd-meta" style="margin:0;">${escapeHtml(t('bk.pickContractFirst'))}</p>`; return; }
  const max = bkMaxTravelers();
  const items = bkTickable();
  const ep = bkExtraPersonItem();
  const allOn = (k) => bkTravelers.length && bkTravelers.every(x => x.x[k]);
  box.innerHTML = `
    <div class="bk-trav-head">
      <label class="bk-count">${escapeHtml(t('bk.howMany'))}
        <span class="bk-stepper">
          <button type="button" onclick="bkSetCount(${bkTravelers.length - 1})" ${bkTravelers.length <= 1 ? 'disabled' : ''} aria-label="−">−</button>
          <input type="number" id="bkCount" min="1" max="${max}" value="${bkTravelers.length}" onchange="bkSetCount(this.value)">
          <button type="button" onclick="bkSetCount(${bkTravelers.length + 1})" ${bkTravelers.length >= max ? 'disabled' : ''} aria-label="+">+</button>
        </span>
      </label>
      <span class="bk-contract-note ${c.pax ? 'has-contract' : ''}">${escapeHtml(c.pax
        ? tp('bk.contractCovers', c.pax).replace('{c}', c.contractNo).replace('{n}', localizeNumber(c.pax))
        : tn('bk.noContract', (max)))}${c.pax && ep && max > c.pax ? ` <span class="bk-ep-note">${escapeHtml(t('bk.extraPersonHint').replace('{p}', Math.round(ep.prices.adult || 0)))}</span>` : ''}</span>
    </div>
    <div class="bk-trav-table-wrap" data-lenis-prevent>
      <table class="bk-trav-table">
        <thead><tr>
          <th>#</th>
          <th>${escapeHtml(t('bk.travName'))}</th>
          <th>${escapeHtml(t('bk.age'))}</th>
          ${items.map(it => `
            <th class="bk-x ${it.key === 'visa' ? 'bk-x-wide' : ''}"><label title="${escapeAttr(t('bk.allOf').replace('{x}', xName(it)) + ' — ' + bkPriceTitle(it))}">
              <span>${escapeHtml(it.icon)} ${escapeHtml(xName(it))}</span>
              <span class="bk-price-tag">+${fmtMoney(it.prices.adult || 0)}${it.unit === 'night' ? ' / ' + escapeHtml(t('ep.night')) : ''}</span>
              <input type="checkbox" class="bk-all" data-extra="${escapeAttr(it.key)}" ${allOn(it.key) ? 'checked' : ''} onchange="bkToggleAll(${jsArg(it.key)}, this.checked)">
            </label></th>`).join('')}
          <th class="bk-fee-col">${escapeHtml(t('bk.fees'))}</th>
        </tr></thead>
        <tbody>
          ${bkTravelers.map((x, i) => `
            <tr class="bk-trav-row ${x.extraPerson ? 'is-extra-person' : ''}">
              <td class="mono">${fmtNum(i + 1)}</td>
              <td><input type="text" class="bk-trav-input" dir="auto" maxlength="100" value="${escapeAttr(x.name)}" placeholder="${escapeAttr(t('bk.travNamePh').replace('{n}', localizeNumber(i + 1)))}" oninput="bkReadTravelers(); bkUpdateSummary(); this.closest('tr').classList.remove('has-error')">
                ${x.extraPerson ? `<span class="bk-ep-tag">${ico('plus')} ${escapeHtml(t('bk.extraPerson'))}</span>` : ''}
                <span onchange="bkReadTravelers()">${broughtBoxesHtml(x.brought)}</span></td>
              <td><select data-age class="bk-age" onchange="bkReadTravelers(); bkUpdateSummary()">${ddOptionsHtml('age', x.age)}</select></td>
              ${items.map(it => `<td class="bk-x ${it.key === 'visa' ? 'bk-x-wide' : ''}"><input type="checkbox" data-extra="${escapeAttr(it.key)}" ${x.x[it.key] ? 'checked' : ''} aria-label="${escapeAttr(xName(it))}" onchange="bkReadTravelers(); bkSyncAll(); bkUpdateSummary()"></td>`).join('')}
              <td class="bk-fee-col bk-row-fee">${fmtMoney(bkRowFee(x))}</td>
            </tr>`).join('')}
        </tbody>
        <tfoot><tr>
          <td colspan="${items.length + 3}" class="bk-total-label">${escapeHtml(t('bk.totalFees'))}</td>
          <td class="bk-fee-col"><b id="bkTotalFees">${fmtMoney(bkTotal())}</b></td>
        </tr></tfoot>
      </table>
    </div>
    <label class="bk-xnights ${bkNeedsNights() ? '' : 'hidden'}" id="bkXNightsWrap">${escapeHtml(t('bk.extraNights'))}
      <input type="number" id="bkExtraNights" min="0" max="60" step="1" value="${bkExtraNights}" oninput="bkReadTravelers(); bkUpdateSummary()">
    </label>`;
}

// Refresh each row's fees and the total after a tick (the total gives a small pulse when it changes).
function bkUpdateFees(){
  const rows = document.querySelectorAll('#bkTravelers .bk-trav-row');
  rows.forEach((row, i) => { const cell = row.querySelector('.bk-row-fee'); if(cell && bkTravelers[i]) cell.innerHTML = fmtMoney(bkRowFee(bkTravelers[i])); });
  const wrap = document.getElementById('bkXNightsWrap');
  if(wrap) wrap.classList.toggle('hidden', !bkNeedsNights());
  const totalEl = document.getElementById('bkTotalFees');
  if(!totalEl) return;
  const html = fmtMoney(bkTotal());
  if(totalEl.innerHTML !== html){
    totalEl.innerHTML = html;
    if(window.gsap && !cdReduceMotion()) gsap.fromTo(totalEl, { scale: 1.18, color: '#a31f2e' }, { scale: 1, color: '#181410', duration: 0.4, ease: 'power2.out', clearProps: 'color,transform' });
  }
}

function bkSetCount(n){
  bkReadTravelers();
  const max = bkMaxTravelers();
  n = Math.max(1, Math.min(max, parseInt(n, 10) || 1));
  while(bkTravelers.length < n) bkTravelers.push(bkNewTraveler());
  bkTravelers.length = n;
  bkMarkExtraPersons();
  renderBkTravelers();
  if(!bkRoomPlan || !bkRoomPlan.touched) bkRoomPlan = null; // suggest rooms again for the new number
  renderBkRooms();
  bkUpdateTrips();
  bkUpdateSummary();
  if(window.gsap && !cdReduceMotion()){
    const last = document.querySelector('#bkTravelers tbody tr:last-child');
    if(last) gsap.from(last, { opacity: 0, y: -6, duration: 0.25 });
  }
}

function bkToggleAll(k, on){
  bkReadTravelers();
  bkTravelers.forEach(x => { x.x[k] = on; });
  document.querySelectorAll(`#bkTravelers tbody input[data-extra="${k}"]`).forEach(cb => { cb.checked = on; });
  bkUpdateSummary();
}
// Keep each column's "tick all" box in step with its rows.
function bkSyncAll(){
  bkTickable().forEach(it => {
    const all = document.querySelector(`#bkTravelers .bk-all[data-extra="${it.key}"]`);
    if(all) all.checked = bkTravelers.length > 0 && bkTravelers.every(x => x.x[it.key]);
  });
}

/* Step 4a: the hotels in Makkah and Madinah for this booking, chosen from the Admin's hotel list. */
let bkHotels = { makkah: [], madinah: [] };
const bkTrip = () => { const id = (document.querySelector('#reserveForm input[name="bkTrip"]:checked') || {}).value; return bkTrips.find(s => s._id === id); };
// Each trip can have its own extras prices: reload them for the chosen trip.
async function bkTripChanged(){
  const trip = bkTrip();
  await loadBkCatalog(trip && trip._id);
  if(bkContract) renderBkTravelers();
  bkUpdateSummary();
}
function renderBkHotels(){
  const box = document.getElementById('bkHotels');
  if(box) box.innerHTML = hotelEditorHtml(bkHotels, 'bkHotelsChanged');
}
function bkHotelsChanged(ed){ bkHotels = readHotelEditor(ed); bkUpdateSummary(); }

/* What the contract (or, for a gift guest, the contract the gift comes with) still owes.
   Shown as a warning when booking; it doesn't stop the booking. */
function owedAlertHtml(owed, gift){
  if(!owed || !owed.any) return '';
  const lines = [];
  if(owed.hasInstallments) lines.push(owed.installments !== undefined
    ? t('owe.inst').replace('{a}', fmtMoney(owed.installments)) + (owed.overdueCount ? (sep()) + t('owe.overdue').replace('{n}', localizeNumber(owed.overdueCount)).replace('{a}', fmtMoney(owed.overdueAmount)) : '')
    : t('owe.instNoAmount'));
  if(owed.hasExtras) lines.push(owed.extras !== undefined ? t('owe.extras').replace('{a}', fmtMoney(owed.extras)) : t('owe.extrasNoAmount'));
  return `<div class="owe-alert" role="alert"><b>${ico('alert')} ${escapeHtml(gift ? t('owe.titleGift').replace('{no}', owed.contractNo) : t('owe.title'))}</b>
    <ul>${lines.map(l => `<li>${l}</li>`).join('')}</ul><span>${escapeHtml(t('owe.hint'))}</span></div>`;
}
// Nights this booking takes from the contract: each city's nights times its rooms (same rule as the server).
function bkNightsNeeded(){
  const trip = bkTrip();
  if(!trip || !bkContract || bkContract.gift) return 0;
  const p = bkRoomPlan || {};
  const sum = (a) => (a || []).reduce((s, n) => s + (Number(n) || 0), 0);
  const mkRooms = Math.max(1, sum(p.makkah)), mdRooms = Math.max(1, sum(p.same ? p.makkah : p.madinah));
  const mk = Number(trip.makkah && trip.makkah.nights) || 0, md = Number(trip.madinah && trip.madinah.nights) || 0;
  if((mk || md) && !Number(trip.nights)) return mk * mkRooms + md * mdRooms;
  return (trip.tripNights || 0) * Math.max(mkRooms, mdRooms);
}
const bkTotal = () => bkTravelers.reduce((s, x) => s + bkRowFee(x), 0);

/* Step 4: rooms in each city (how many 1-bed ... 6-bed rooms). Suggested from the number of
   travellers (infants share a bed), and can be changed. Madinah follows Makkah unless unticked. */
function bkSuggestRooms(){
  let n = bkTravelers.filter(x => x.age !== 'infant').length || 1;
  const plan = [0, 0, 0, 0, 0, 0];
  while(n > 0){ const take = n > 6 ? 4 : n; plan[take - 1]++; n -= take; }
  return plan;
}
function renderBkRooms(){
  const box = document.getElementById('bkRooms');
  if(!box) return;
  if(!bkContract){ box.innerHTML = `<p class="cd-meta" style="margin:0;">${escapeHtml(t('bk.pickContractFirst'))}</p>`; return; }
  if(!bkRoomPlan){ const s = bkSuggestRooms(); bkRoomPlan = { makkah: s, madinah: [...s], same: true, touched: false }; }
  if(bkSingleRoom()){
    box.innerHTML = `<div class="sr-pick"><b>${ico('bed')} ${escapeHtml(t('sr.title'))}</b><span class="role-note">${escapeHtml(t('sr.hint'))}</span>
      <div class="sr-genders">${ddValues('roomGender', bkGender).map(g => `<label class="sr-g ${bkGender === g ? 'is-on' : ''}"><input type="radio" name="bkGender" value="${g}" ${bkGender === g ? 'checked' : ''} onchange="bkSetGender('${g}')"> ${g === 'men' ? '♂' : '♀'} ${escapeHtml(t('rm.g.' + g))}</label>`).join('')}</div>
      ${bkContract.roomGender ? `<span class="ct-muted">${escapeHtml(t('sr.fromId'))}</span>` : ''}</div>`;
    return;
  }
  const p = bkRoomPlan;
  const row = (city) => `
    <tr><th>${city === 'makkah' ? '' : ''} ${escapeHtml(t('city.' + city))}</th>
      ${p[city].map((v, i) => `<td><input type="number" min="0" max="50" step="1" value="${v}" data-city="${city}" data-beds="${i}" ${city === 'madinah' && p.same ? 'disabled' : ''} oninput="bkReadRooms(this)" aria-label="${escapeAttr(tp('rm.bedsN', i + 1).replace('{n}', i + 1))}"></td>`).join('')}
      <td class="bk-room-places">${localizeNumber(p[city].reduce((s, v, i) => s + v * (i + 1), 0))}</td></tr>`;
  box.innerHTML = `
    <div class="bk-rooms-wrap" data-lenis-prevent>
      <table class="bk-rooms-table">
        <thead><tr><th></th>${[1, 2, 3, 4, 5, 6].map(n => `<th>${escapeHtml(tn('rm.bedsN', (n)))}</th>`).join('')}<th>${escapeHtml(t('bk.places'))}</th></tr></thead>
        <tbody>${row('makkah')}${row('madinah')}</tbody>
      </table>
    </div>
    <label class="ct-check"><input type="checkbox" ${p.same ? 'checked' : ''} onchange="bkRoomPlan.same = this.checked; if(this.checked) bkRoomPlan.madinah = [...bkRoomPlan.makkah]; renderBkRooms()"> ${escapeHtml(t('bk.sameRooms'))}</label>
    <span class="bk-rooms-warn" id="bkRoomsWarn"></span>`;
  bkCheckRooms();
}
function bkReadRooms(input){
  const city = input.dataset.city, i = Number(input.dataset.beds);
  bkRoomPlan[city][i] = Math.max(0, Math.min(50, parseInt(input.value, 10) || 0));
  bkRoomPlan.touched = true;
  if(bkRoomPlan.same && city === 'makkah'){
    bkRoomPlan.madinah = [...bkRoomPlan.makkah];
    const m = document.querySelector(`#bkRooms input[data-city="madinah"][data-beds="${i}"]`);
    if(m) m.value = bkRoomPlan.madinah[i];
  }
  document.querySelectorAll('#bkRooms tbody tr').forEach((tr, k) => {
    const c = k === 0 ? 'makkah' : 'madinah';
    tr.querySelector('.bk-room-places').textContent = localizeNumber(bkRoomPlan[c].reduce((s, v, j) => s + v * (j + 1), 0));
  });
  bkCheckRooms();
  bkUpdateSummary();
}
// Warn when there are fewer beds than travellers (infants don't need one).
function bkCheckRooms(){
  const el = document.getElementById('bkRoomsWarn');
  if(!el || !bkRoomPlan) return;
  const need = bkTravelers.filter(x => x.age !== 'infant').length;
  const short = ['makkah', 'madinah'].filter(c => bkRoomPlan[c].reduce((s, v, i) => s + v * (i + 1), 0) < need);
  el.textContent = short.length ? '' + t('bk.roomsShort').replace('{c}', short.map(c => t('city.' + c)).join(', ')) : '';
}

// Trips without enough seats for this many travellers can't be picked.
function bkUpdateTrips(){
  const need = Math.max(1, bkTravelers.length);
  document.querySelectorAll('#bkTrips .bk-tripcard').forEach(card => {
    const seats = Number(card.dataset.seats) || 0;
    const tooFew = seats < need;
    const input = card.querySelector('input');
    card.classList.toggle('is-full', tooFew);
    input.disabled = tooFew;
    if(tooFew && input.checked) input.checked = false;
    card.querySelector('.bk-meta').innerHTML = (seats <= 0
      ? `<b class="ct-neg">${escapeHtml(t('dash.soldOut'))}</b>`
      : `${fmtNum(seats)} ${escapeHtml(t('admin.seatsLeftLabel'))}${tooFew ? `${sep()}<b class="ct-neg">${escapeHtml(t('bk.notEnough'))}</b>` : ''}`)
      + (tooFew ? preqBtn(input.value, { need: need - Math.max(0, seats) }) : '');
  });
}

function bkUpdateSummary(){
  const client = bkContract;
  const tripId = (document.querySelector('#reserveForm input[name="bkTrip"]:checked') || {}).value;
  const trip = bkTrips.find(s => s._id === tripId);
  const namesOk = bkTravelers.length > 0 && bkTravelers.every(x => (x.name || '').trim());
  const blocked = !!(client && client.blocked);
  // Not enough nights left on the contract: the contract is finished for this booking.
  const need = bkNightsNeeded();
  const nightsShort = client && client.nights && client.nights.total > 0 && trip && need > client.nights.balance;
  document.getElementById('bkSubmit').disabled = !(client && trip) || blocked || nightsShort; // names can be added later
  document.getElementById('bkSummary').innerHTML = client || trip
    ? `${client ? `<b><bdi>${escapeHtml(client.clientName)}</bdi></b> <span class="ct-muted">(${escapeHtml(t('ct.col.no'))} ${escapeHtml(client.contractNo)}${sep()}${escapeHtml(tn('bk.travelersN', (bkTravelers.length)))})</span>` : `<span class="ct-muted">${escapeHtml(t('bk.pickContract'))}</span>`}
       <span class="bk-arrow">→</span>
       ${trip ? `<b>${escapeHtml(loc(trip.destination))}</b> <span class="ct-muted">${fmtDate(trip.start)}${trip.tripNights ? (sep()) + localizeNumber(trip.tripNights) : ''}</span>` : `<span class="ct-muted">${escapeHtml(t('bk.pickTrip'))}</span>`}
       ${client ? `<span class="bk-sum-fees">${escapeHtml(t('bk.totalFees'))}: <b>${fmtMoney(bkTotal())}</b></span>` : ''}
       ${hotelNamesHtml(bkHotels) ? `<span class="ct-muted">${hotelNamesHtml(bkHotels)}</span>` : ''}
       ${client && client.owed && client.owed.any ? `<span class="bk-sum-warn">${ico('alert')} ${escapeHtml(t(client.gift ? 'owe.shortGift' : 'owe.short'))}</span>` : ''}
       ${client && !namesOk ? `<span class="ct-muted">${ico('pen')} ${escapeHtml(t('bk.namesLaterNote'))}</span>` : ''}
       ${blocked ? `<span class="bk-sum-warn">${ico('ban')} ${escapeHtml(t('blk.cantBook'))}</span>` : ''}
       ${trip && need ? `<span class="ct-muted">${ico('moon')} ${escapeHtml(t('bk.nightsUse').replace('{n}', nightsWord(need)))}</span>` : ''}
       ${nightsShort ? `<span class="bk-sum-warn">${ico('ban')} ${escapeHtml(t(client.nights.balance > 0 ? 'bk.nightsNotEnough' : 'bk.contractFinished').replace('{n}', localizeNumber(client.nights.balance)).replace('{t}', localizeNumber(need)))}</span>` : ''}`
    : '';
  bkUpdateFees();
  bkCheckRooms();
}

async function submitReservation(e){
  e.preventDefault();
  bkReadTravelers();
  const tripId = (document.querySelector('#reserveForm input[name="bkTrip"]:checked') || {}).value;
  const btn = document.getElementById('bkSubmit');
  const err = document.getElementById('bkError');
  err.textContent = '';
  // Names may be left empty: they can be added later on the booking.
  if(bkSingleRoom() && !bkGender){ err.textContent = t('sr.needGender'); document.getElementById('bkRooms').scrollIntoView({ block: 'center' }); return false; }
  btn.disabled = true;
  try{
    const bookedOn = bkContract.contractNo;
    const made = await apiFetch('/reservations/for-contract', { method:'POST', body: JSON.stringify({
      contractNo: bookedOn, scheduleId: tripId, notes: document.getElementById('bkNotes').value.trim(),
      extraNights: bkNeedsNights() ? bkExtraNights : 0,
      hotels: bkHotels,
      gender: bkSingleRoom() ? bkGender : undefined,
      roomPlan: bkRoomPlan ? { makkah: bkRoomPlan.makkah, madinah: bkRoomPlan.same ? bkRoomPlan.makkah : bkRoomPlan.madinah } : undefined,
      travelers: bkTravelers.map(x => ({ name: x.name.trim(), age: x.age, brought: x.brought, extras: Object.keys(x.x).filter(k => x.x[k]) }))
    }) });
    refreshUnpaid(); // a new booking with extras shows up in "Remaining extras"
    document.getElementById('reserveBody').innerHTML = `
      <div class="bk-done">
        <div class="bk-check">✓</div>
        <h3>${escapeHtml(t('bk.doneTitle'))}</h3>
        <p class="role-note">${escapeHtml(t('bk.doneText'))}</p>
        ${(made.warnings || []).length ? `<p class="bk-sum-warn">${ico('alert')} ${escapeHtml(t('bk.nightsWent').replace('{n}', nightsWord(made.nightsLeft)))}</p>` : ''}
        <div class="ct-form-actions" style="justify-content:center;">
          <button class="btn btn-primary" onclick="closeModal('reserveModal'); cdTab = 'bookings'; cdTabFor = ${jsArg(bookedOn)}; openContract(${jsArg(bookedOn)})">${escapeHtml(t('bk.backToContract'))}</button>
          <button class="btn btn-ghost" onclick="openReserveModal()">${escapeHtml(t('bk.another'))}</button>
          <button class="btn btn-ghost" onclick="closeModal('reserveModal')">${escapeHtml(t('ct.close'))}</button>
        </div>
      </div>`;
    if(window.gsap && !cdReduceMotion()) gsap.from('#reserveBody .bk-check', { scale: 0, rotation: -90, duration: 0.6, ease: 'back.out(2)' });
    renderMyBookings();
    if(document.getElementById('adminReservationsList') && canPower('bookings')) renderAdminReservations();
    renderPublicSchedule();
  }catch(e2){
    err.textContent = e2.message;
    if(e2.data && typeof e2.data.traveler === 'number' && rows[e2.data.traveler]) rows[e2.data.traveler].classList.add('has-error');
    btn.disabled = false;
  }
  return false;
}

async function renderAdminContracts(){
  if(!canSeeContracts()) return;
  await Promise.all([canPower('summary') ? renderContractSummary() : null, renderContractTable()]);
  if(ctOpenContractNo && !document.getElementById('contractModal').classList.contains('hidden')) renderContractModal();
}

async function renderContractSummary(){
  if(!canPower('summary')) return;
  const box = document.getElementById('ctSummary');
  let s;
  try{ s = await apiFetch('/contracts/summary'); }catch(err){ box.innerHTML = ''; return; }
  const st = s.byStatus || {};
  const collectedPct = s.purchasePrice ? Math.round((s.collected / s.purchasePrice) * 100) : 0;
  const card = (label, value, sub, extraCls='') => `
    <div class="ct-stat ${extraCls}">
      <span class="ct-stat-label">${escapeHtml(label)}</span>
      <b>${value}</b>
      ${sub ? `<span class="ct-stat-sub">${sub}</span>` : ''}
    </div>`;
  box.innerHTML = [
    card(t('ct.total'), fmtNum(s.count),
      `${fmtNum(st.active||0)} ${escapeHtml(t('ct.status.active'))}${sep()}${fmtNum(st.paid||0)} ${escapeHtml(t('ct.status.paid'))}${sep()}${fmtNum(st.expired||0)} ${escapeHtml(t('ct.status.expired'))}${sep()}${fmtNum(st.cancelled||0)} ${escapeHtml(t('ct.status.cancelled'))}`),
    card(t('ct.sold'), fmtMoney(s.purchasePrice), `${escapeHtml(t('ct.deposits'))}: ${fmtMoney(s.deposits)}`),
    card(t('ct.collected'), fmtMoney(s.collected), `${fmtNum(collectedPct)}% ${escapeHtml(t('ct.ofSold'))}`),
    card(t('ct.outstanding'), fmtMoney(s.balance),
      s.overdueContracts
        ? `<button class="ct-link-btn" onclick="showOverdueContracts()">${escapeHtml(tn('ct.overdueContracts', (s.overdueContracts)))}${sep()}${fmtMoney(s.overdueAmount)}</button>`
        : escapeHtml(t('ct.noOverdue')),
      s.overdueContracts ? 'ct-stat-warn' : ''),
    card(t('ct.nights'), `${fmtNum(s.nightsBalance)} <small>/ ${fmtNum(s.nights)}</small>`,
      `${escapeHtml(t('ct.nightsUsed'))}: ${fmtNum(s.nightsUsed)}`)
  ].join('');
}

function showOverdueContracts(){
  ctQuery = Object.assign({}, ctQuery, { status:'', overdue:true, page:1 });
  renderContractTable();
}

function fillContractFilters(){
  const opt = (value, label, current) => `<option value="${escapeAttr(value)}" ${value === current ? 'selected' : ''}>${escapeHtml(label)}</option>`;
  document.getElementById('ctFilterStatus').innerHTML = opt('', t('ct.allStatuses'), ctQuery.status) +
    ['active','paid','finished','expired','cancelled','gift','blocked','archived'].map(s => opt(s, t('ct.status.' + s), ctQuery.status)).join('');
  document.getElementById('ctFilterOffice').innerHTML = opt('', t('ct.allOffices'), ctQuery.office) +
    ctOffices.map(o => opt(o, o, ctQuery.office)).join('');
  const collNames = COLLECTORS.map(x => x.name);
  if(ctQuery.collector && ctQuery.collector !== '__none' && !collNames.includes(ctQuery.collector)) collNames.push(ctQuery.collector);
  document.getElementById('ctFilterCollector').innerHTML = opt('', t('cs.allCollectors'), ctQuery.collector) +
    opt('__none', t('cs.noCollector'), ctQuery.collector) + collNames.map(n => opt(n, n, ctQuery.collector)).join('');
  document.getElementById('ctFilterType').innerHTML = opt('', t('ct.allTypes'), ctQuery.purchaseType) +
    ddValues('purchaseType').map(v => opt(v, t('ct.type.' + v), ctQuery.purchaseType)).join('');
  document.getElementById('ctFilterUmrah').innerHTML = opt('', t('ct.allUmrah'), ctQuery.umrahStatus) +
    ['booked','used'].map(v => opt(v, t('ct.umrah.' + v), ctQuery.umrahStatus)).join('');
  // A trip picked earlier stays in the list even if its bookings are gone, so the choice is never lost silently.
  const trips = ctQuery.trip && !['any', 'none'].includes(ctQuery.trip) && !ctTrips.some(x => x._id === ctQuery.trip)
    ? [...ctTrips, { _id: ctQuery.trip, destination: '…', start: '', contracts: 0 }] : ctTrips;
  const today = new Date().toLocaleDateString('en-CA');
  document.getElementById('ctFilterTrip').innerHTML = opt('', t('ct.allTrips'), ctQuery.trip) +
    opt('any', t('ct.tripAny'), ctQuery.trip) + opt('none', t('ct.tripNone'), ctQuery.trip) +
    (trips.length ? `<optgroup label="${escapeAttr(t('ct.tripOne'))}">${trips.map(x => opt(x._id,
      `${x.destination}${sep()}${x.start ? fmtDate(x.start) : ''}${x.start && x.start < today ? ' (' + t('ct.tripDeparted') + ')' : ''} — ${tn('ct.tripContracts', (x.contracts))}`,
      ctQuery.trip)).join('')}</optgroup>` : '');
  document.getElementById('ctFilterOverdue').checked = !!ctQuery.overdue;
  ctFiltersCount();
  let keepOpen = false; try{ keepOpen = localStorage.getItem('ff_ct_filters') === '1'; }catch(e){}
  if(keepOpen) ctToggleFilters(true);
  const search = document.getElementById('ctSearch');
  if(document.activeElement !== search) search.value = ctQuery.q;
}

let ctLastRows = [];
let ctAutoOpenedFor = '';

function onContractSearch(){
  clearTimeout(ctSearchTimer);
  ctSearchTimer = setTimeout(async () => {
    ctQuery.q = document.getElementById('ctSearch').value.trim();
    ctQuery.page = 1;
    await renderContractTable();
    // Typed a full contract no., Ref or mobile: show it right away. If several contracts share it,
    // the window lets you switch between them. (Full names open with Enter or "Compare", so the
    // window doesn't pop up halfway through typing a longer name.)
    const exact = ctLastRows.filter(r => r.exact && (r.exactBy || []).some(f => f !== 'name'));
    // "*301" asks for the whole list of numbers containing 301, so nothing opens by itself.
    if(ctQuery.q && !ctQuery.q.startsWith('*') && exact.length && ctAutoOpenedFor !== ctQuery.q){
      ctAutoOpenedFor = ctQuery.q;
      openFromSearch(exact[0].contractNo);
    }
  }, 350);
}
// Enter opens the top result.
async function onContractSearchKey(e){
  if(e.key !== 'Enter') return;
  e.preventDefault();
  clearTimeout(ctSearchTimer);
  const q = document.getElementById('ctSearch').value.trim();
  if(q !== ctQuery.q){ ctQuery.q = q; ctQuery.page = 1; await renderContractTable(); }
  if(ctLastRows.length){ ctAutoOpenedFor = q; openFromSearch(ctLastRows[0].contractNo); }
}

// Search only one part: all / contract no. / Ref / name / mobile.
function setSearchField(field){
  ctQuery.field = field;
  ctQuery.page = 1;
  ctAutoOpenedFor = '';
  syncSearchField();
  document.getElementById('ctSearch').focus();
  if(ctQuery.q) renderContractTable();
}
function syncSearchField(){
  if(ctQuery.field === 'phone' && !canReadSection('client')) ctQuery.field = 'all';
  document.querySelectorAll('#ctSearchFields button').forEach(b => {
    const on = b.dataset.field === (ctQuery.field || 'all');
    b.classList.toggle('is-on', on);
    b.setAttribute('aria-pressed', on);
    if(b.dataset.field === 'phone') b.classList.toggle('hidden', !canReadSection('client'));
  });
  const input = document.getElementById('ctSearch');
  const f = ctQuery.field || 'all';
  input.placeholder = t(f === 'all' ? (canReadSection('client') ? 'ct.search' : 'ct.searchNoPhone') : 'ct.searchBy.' + f);
  input.inputMode = f === 'phone' || f === 'contractNo' || f === 'ref' ? 'numeric' : 'text';
}
function ctFiltersCount(){
  const n = ['status', 'office', 'collector', 'purchaseType', 'umrahStatus', 'trip'].filter(k => ctQuery[k]).length + (ctQuery.overdue ? 1 : 0);
  const badge = document.getElementById('ctFilterN'), btn = document.getElementById('ctFilterBtn');
  if(!badge || !btn) return;
  badge.textContent = localizeNumber(n); badge.classList.toggle('hidden', !n);
  btn.setAttribute('aria-label', t('ct.filters') + (n ? sep() + tn('ct.filtersOn', n) : ''));
}
function ctToggleFilters(force){
  const box = document.getElementById('ctFilters'), btn = document.getElementById('ctFilterBtn');
  const open = typeof force === 'boolean' ? force : !box.classList.contains('is-open');
  box.classList.toggle('is-open', open); btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  try{ localStorage.setItem('ff_ct_filters', open ? '1' : '0'); }catch(e){}
  if(open){ const first = box.querySelector('select:not(.hidden)'); if(first && typeof force !== 'boolean') first.focus(); }
}
function onContractFilter(){
  ctQuery.status = document.getElementById('ctFilterStatus').value;
  ctQuery.office = document.getElementById('ctFilterOffice').value;
  ctQuery.collector = document.getElementById('ctFilterCollector').value;
  ctQuery.purchaseType = document.getElementById('ctFilterType').value;
  ctQuery.umrahStatus = document.getElementById('ctFilterUmrah').value;
  ctQuery.trip = document.getElementById('ctFilterTrip').value;
  ctQuery.overdue = document.getElementById('ctFilterOverdue').checked;
  ctQuery.page = 1;
  ctFiltersCount();
  renderContractTable();
}
function sortContracts(key){
  ctQuery.sort = ctQuery.sort === key ? '-' + key : key;
  ctQuery.page = 1;
  renderContractTable();
}
function goContractPage(p){ ctQuery.page = p; renderContractTable(); }

async function renderContractTable(){
  const params = new URLSearchParams({ sort: ctQuery.sort, page: ctQuery.page, limit: 50 });
  ['q','status','office','collector','purchaseType','umrahStatus'].forEach(k => { if(ctQuery[k]) params.set(k, ctQuery[k]); });
  if(canReadSection('team') && !COLLECTORS.length && !ctCollLoaded){ ctCollLoaded = true; await loadCollectors(); }
  if(ctQuery.q && ctQuery.field && ctQuery.field !== 'all') params.set('field', ctQuery.field);
  if(ctQuery.trip && canFilterByTrip()) params.set('trip', ctQuery.trip);
  if(ctQuery.overdue) params.set('overdue', '1');

  const table = document.getElementById('ctTable');
  let data;
  try{ data = await apiFetch('/contracts?' + params.toString()); }
  catch(err){ table.innerHTML = `<tbody><tr><td class="empty-state">${escapeHtml(err.message)}</td></tr></tbody>`; return; }

  ctOffices = data.offices || [];
  ctTrips = data.trips || [];
  ctLastRows = data.rows || [];
  document.getElementById('ctFilterTrip').classList.toggle('hidden', !canFilterByTrip());
  ctOwnOnly = !!data.ownOnly;
  fillContractFilters();
  // Only offer filters and search hints for what this department can read.
  document.getElementById('ctFilterOffice').classList.toggle('hidden', !canReadSection('team'));
  document.getElementById('ctFilterCollector').classList.toggle('hidden', !canReadSection('team'));
  ctRenderCollBar(data.total);
  document.getElementById('ctFilterType').classList.toggle('hidden', !canReadSection('payments'));
  document.getElementById('ctFilterUmrah').classList.toggle('hidden', !canReadSection('nights'));
  document.getElementById('ctFilterOverdue').closest('label').classList.toggle('hidden', !canReadSection('payments'));
  syncSearchField();
  const note = document.getElementById('ctAccessNote');
  note.textContent = ctOwnOnly ? t('ct.ownOnlyNote') : '';
  note.classList.toggle('hidden', !ctOwnOnly);

  const anyFilter = ctQuery.q || ctQuery.status || ctQuery.office || ctQuery.collector || ctQuery.purchaseType || ctQuery.umrahStatus || ctQuery.overdue;
  document.getElementById('ctResults').textContent = tn('ct.results', (data.total));

  if(!data.total){
    document.getElementById('ctDupBar').classList.add('hidden');
    table.innerHTML = `<tbody><tr><td><p class="empty-state">${escapeHtml(t(anyFilter ? 'ct.noResults' : 'ct.noContracts'))}</p></td></tr></tbody>`;
    document.getElementById('ctPager').innerHTML = '';
    ctLastRows = [];
    return;
  }

  const sortKey = ctQuery.sort.replace(/^-/, '');
  const arrow = (key) => key === sortKey ? (ctQuery.sort.startsWith('-') ? ' ↓' : ' ↑') : '';
  const th = (key, label, cls='') => key
    ? `<th class="${cls} is-sortable" onclick="sortContracts('${key}')">${escapeHtml(label)}${arrow(key)}</th>`
    : `<th class="${cls}">${escapeHtml(label)}</th>`;

  // Columns this department may see (the server leaves the rest out of the data too).
  const S = canReadSection;
  const COLS = [
    { head: th('contractNo', t('ct.col.no')), cell: r => `<td class="mono">${escapeHtml(localizeNumber(r.contractNo))}${r.username ? ` <span class="ct-linked" title="⁦@${escapeAttr(r.username)}⁩">●</span>` : ''}${r.ref ? `<div class="ct-muted">${escapeHtml(t('ct.refShort'))} ${escapeHtml(localizeNumber(r.ref))}</div>` : ''}</td>` },
    { head: th('clientName', t('ct.col.client')), cell: r => `<td><div class="ct-name"><bdi>${escapeHtml(r.clientName || '—')}</bdi></div>${r.phone ? `<div class="ct-muted mono" dir="ltr" style="text-align:start;">${escapeHtml(r.phone)}</div>` : ''}</td>` },
    { show: S('team'), head: th('office', t('ct.col.office')), cell: r => `<td><bdi>${escapeHtml(r.office || '—')}</bdi></td>` },
    { show: S('team'), head: th('', t('ct.f.collector')), cell: r => `<td>${r.collector ? `<bdi>${escapeHtml(r.collector)}</bdi>` : '<span class="ct-muted">—</span>'}</td>` },
    { show: S('payments'), head: th('', t('ct.col.type')), cell: r => `<td>${escapeHtml(r.purchaseType ? t('ct.type.' + r.purchaseType) : '—')}</td>` },
    { show: S('payments'), head: th('purchasePrice', t('ct.col.price'), 'num'), cell: r => `<td class="num">${fmtMoney(r.purchasePrice)}</td>` },
    { show: S('payments'), head: th('paidPercent', t('ct.col.paid'), 'num'), cell: r => `<td class="num">${fmtNum(r.paidPercent)}%</td>` },
    { show: S('payments'), head: th('balance', t('ct.col.balance'), 'num'), cell: r => `<td class="num">${fmtMoney(r.balance)}${r.overdueCount ? `<div class="ct-overdue">${escapeHtml(t('ct.overdueN').replace('{n}', localizeNumber(r.overdueCount)))}</div>` : ''}</td>` },
    { show: S('nights'), head: th('nightsBalance', t('ct.col.nights'), 'num'), cell: r => `<td class="num ${r.nightsBalance < 0 ? 'ct-neg' : ''}">${fmtNum(r.nightsBalance)}</td>` },
    { show: S('nights'), head: th('', t('ct.col.umrah')), cell: r => `<td>${escapeHtml(r.umrahStatus ? t('ct.umrah.' + r.umrahStatus) : '—')}</td>` },
    { show: S('contract'), head: th('endOfContract', t('ct.col.end')), cell: r => `<td>${fmtDate(r.endOfContract)}</td>` },
    { head: th('status', t('ct.col.status')), cell: r => `<td>${contractStatusBadge(r.status)}${r.blocked ? ` <span class="badge badge-blocked" title="${escapeAttr(t('blk.isBlocked'))}">${ico('ban')}</span>` : ''}${r.archived ? ` <span class="badge badge-archived" title="${escapeAttr(t('arc.badge'))}">${ico('archive')}</span>` : ''}</td>` }
  ].filter(c => c.show !== false);
  // Collection supervisor: a tick box on each row to give many contracts to a collector at once.
  if(canPower('assignCollector')){
    const pageNos = data.rows.map(r => r.contractNo);
    const allOn = pageNos.length && pageNos.every(n => ctSel.has(n));
    COLS.unshift({ head: `<th class="ct-selcell"><input type="checkbox" title="${escapeAttr(t('cs.selectPage'))}" aria-label="${escapeAttr(t('cs.selectPage'))}" ${allOn ? 'checked' : ''} onchange="ctSelectPage(this.checked)"></th>`,
      cell: r => `<td class="ct-selcell" onclick="event.stopPropagation()"><input type="checkbox" aria-label="${escapeAttr(r.contractNo)}" ${ctSel.has(r.contractNo) ? 'checked' : ''} onchange="ctToggleSel(${jsArg(r.contractNo)}, this.checked)"></td>` });
  }

  // Several contracts with exactly the same contract no. / Ref / mobile / name: tag them and offer to compare.
  const exactRows = data.rows.filter(r => r.exact);
  const dups = exactRows.length > 1;
  const dupBar = document.getElementById('ctDupBar');
  dupBar.classList.toggle('hidden', !dups);
  if(dups){
    dupBar.innerHTML = `<span>${ico('alert')} ${escapeHtml(tn('ct.dupFound', (exactRows.length)).replace('{what}', matchWhat(exactRows)))}</span>
      <button class="small-btn" onclick="openFromSearch(${jsArg(exactRows[0].contractNo)})">${escapeHtml(t('ct.dupCompare'))}</button>`;
  }
  table.innerHTML = `
    <thead><tr>${COLS.map(c => c.head).join('')}</tr></thead>
    <tbody>
      ${data.rows.map(r => `
        <tr class="${dups && r.exact ? 'is-dup' : ''}" onclick="openFromSearch(${jsArg(r.contractNo)})" tabindex="0" onkeydown="if(event.key==='Enter') openFromSearch(${jsArg(r.contractNo)})">
          ${COLS.map((c, i) => {
            const cell = c.cell(r);
            // Show what is shared on the client cell of duplicate rows.
            return i === (canPower('assignCollector') ? 2 : 1) && dups && r.exact ? cell.replace(/<\/td>$/, `<div class="ct-dup-tags">${(r.exactBy || []).map(f => `<span class="ct-dup">= ${escapeHtml(t('ct.field.' + f))}</span>`).join('')}</div></td>`) : cell;
          }).join('')}
        </tr>`).join('')}
    </tbody>`;

  const pager = document.getElementById('ctPager');
  if(data.pages > 1){
    pager.innerHTML = `
      <button class="small-btn" ${data.page <= 1 ? 'disabled' : ''} onclick="goContractPage(${data.page - 1})">${escapeHtml(t('ct.prev'))}</button>
      <span>${escapeHtml(t('ct.page').replace('{p}', localizeNumber(data.page)).replace('{n}', localizeNumber(data.pages)))}</span>
      <button class="small-btn" ${data.page >= data.pages ? 'disabled' : ''} onclick="goContractPage(${data.page + 1})">${escapeHtml(t('ct.next'))}</button>`;
  } else {
    pager.innerHTML = '';
  }
}

/* ---------- switching between search matches ---------- */
// Contracts the open window can switch between: { q, list:[{contractNo, clientName, exactBy}] } or null.
let cdMatches = null;

// "mobile number" / "name" / ... when every match shares the same thing, otherwise "search".
function matchWhat(rows){
  const common = ['phone', 'name', 'contractNo', 'ref'].find(f => rows.every(r => (r.exactBy || []).includes(f)));
  return t(common ? 'ct.what.' + common : 'ct.what.search');
}

// Open a contract from the search: if it's one of several exact matches, switch between those;
// otherwise between all the results on this page.
function openFromSearch(contractNo){
  const exact = ctLastRows.filter(r => r.exact);
  const pool = exact.length > 1 && exact.some(r => r.contractNo === contractNo) ? exact : ctLastRows;
  const list = ctQuery.q && pool.length > 1
    ? pool.map(r => ({ contractNo: r.contractNo, clientName: r.clientName, exactBy: r.exactBy || [], exact: !!r.exact }))
    : null;
  openContract(contractNo, list ? { q: ctQuery.q, exact: pool === exact, list } : null);
}

function switchMatch(contractNo){
  if(!cdMatches || !cdMatches.list.some(m => m.contractNo === contractNo)) return;
  cdTabFor = contractNo; // keep the same tab while switching
  ctOpenContractNo = contractNo;
  ctEditing = false;
  renderContractModal();
}
function stepMatch(dir){
  if(!cdMatches) return;
  const i = cdMatches.list.findIndex(m => m.contractNo === ctOpenContractNo);
  const next = cdMatches.list[(i + dir + cdMatches.list.length) % cdMatches.list.length];
  switchMatch(next.contractNo);
}

function matchesBarHtml(){
  if(!cdMatches || cdMatches.list.length < 2) return '';
  const i = cdMatches.list.findIndex(m => m.contractNo === ctOpenContractNo);
  if(i < 0) return '';
  const title = cdMatches.exact
    ? tn('ct.dupFound', (cdMatches.list.length)).replace('{what}', matchWhat(cdMatches.list))
    : tn('ct.matchesFor', (cdMatches.list.length)).replace('{q}', cdMatches.q);
  return `
    <div class="cd-matches ${cdMatches.exact ? 'is-dup' : ''}">
      <div class="cd-matches-top">
        <span class="cd-matches-title">${cdMatches.exact ? '' : ''}${escapeHtml(title)}</span>
        <span class="cd-matches-nav">
          <button type="button" onclick="stepMatch(-1)" aria-label="${escapeAttr(t('ct.prev'))}">‹</button>
          <b>${localizeNumber(i + 1)} / ${localizeNumber(cdMatches.list.length)}</b>
          <button type="button" onclick="stepMatch(1)" aria-label="${escapeAttr(t('ct.next'))}">›</button>
        </span>
      </div>
      <div class="cd-matches-list" data-lenis-prevent>
        ${cdMatches.list.map(m => `
          <button type="button" class="cd-match ${m.contractNo === ctOpenContractNo ? 'is-on' : ''}" onclick="switchMatch(${jsArg(m.contractNo)})">
            <span class="mono">${escapeHtml(localizeNumber(m.contractNo))}</span>
            <bdi>${escapeHtml(m.clientName || '—')}</bdi>
          </button>`).join('')}
      </div>
    </div>`;
}

/* ---------- contract details ---------- */
function openContract(contractNo, matches){
  ctOpenContractNo = contractNo;
  ctEditing = false;
  cdMatches = matches || null;
  // Placeholder shapes while the contract loads.
  document.getElementById('contractModalBody').innerHTML = `
    <div class="cd cd-skeleton">
      <header class="cd-hero"><span class="sk sk-chip"></span><span class="sk sk-title"></span><span class="sk sk-line"></span></header>
      <div class="cd-tiles">${'<div class="cd-tile"><span class="sk sk-line"></span><span class="sk sk-big"></span></div>'.repeat(4)}</div>
    </div>`;
  openModal('contractModal');
  renderContractModal();
}


// Tab shown in the contract window; kept while the same contract is open (e.g. after a language switch).
let cdTab = 'overview';
let cdTabFor = null;
let cdCurrent = null;   // the contract shown in the window
let cdBookings = [];    // its bookings (Bookings tab)
let cdDiscountOpen = null; // booking id whose discount form is open
let cdHotelEdit = null;    // booking id whose hotels are being changed
let cdNamesEdit = null;    // booking id whose traveller names are being filled in

async function saveBookingNames(id){
  const rows = [...document.querySelectorAll('#cdNamesEdit .cd-name-row')];
  const names = rows.map(row => row.querySelector('.cd-name-input').value.trim());
  const brought = rows.map(row => ({ passport: row.querySelector('[data-brought="passport"]').checked, photo: row.querySelector('[data-brought="photo"]').checked }));
  try{
    const out = await apiFetch('/reservations/' + encodeURIComponent(id) + '/travelers', { method: 'PATCH', body: JSON.stringify({ names, brought }) });
    const r = cdBookings.find(x => x._id === id);
    if(r) r.travelers = out.travelers;
  }catch(err){ const e = document.getElementById('cdNamesErr'); if(e) e.textContent = err.message; return; }
  cdNamesEdit = null;
  renderContractBookings();
}

async function saveBookingHotels(id){
  const hotels = readHotelEditor(document.getElementById('cdHotelEdit'));
  try{
    const out = await apiFetch('/reservations/' + encodeURIComponent(id) + '/hotels', { method: 'PATCH', body: JSON.stringify({ hotels }) });
    const r = cdBookings.find(x => x._id === id);
    if(r) r.hotelNames = out.hotelNames;
  }catch(err){ const e = document.getElementById('cdHotelErr'); if(e) e.textContent = err.message; return; }
  cdHotelEdit = null;
  loadHotelSuggest(true);
  renderContractBookings();
}

/* Comments on a contract: anyone who can open it adds one; the writer (or the Admin) removes it. */
function contractCommentsHtml(c){
  const list = (c.comments || []).slice().reverse(); // newest first
  return `
    <form class="cm-form" onsubmit="return addContractComment(event, ${jsArg(c.contractNo)})">
      <textarea id="cmText" rows="3" maxlength="1000" dir="auto" placeholder="${escapeAttr(t('cm.ph'))}" required></textarea>
      <div class="ct-form-actions"><button type="submit" class="btn btn-primary">${escapeHtml(t('cm.add'))}</button><span class="auth-error" id="cmErr" style="margin:0;"></span></div>
    </form>
    ${list.length ? `<ul class="cm-list">${list.map(m => `
      <li class="cm-item"><p dir="auto">${escapeHtml(m.text)}</p>
        <span class="cd-meta">${escapeHtml(m.byName || '')} ${atUser(m.by || '?')}${sep()}${m.at ? fmtDate(new Date(m.at).toLocaleDateString('en-CA')) + ' ' + new Date(m.at).toLocaleTimeString(LANG === 'ar' ? 'ar-EG' : 'en-GB', { hour: '2-digit', minute: '2-digit' }) : ''}
        ${session && (isAdminUser() || session.username === m.by) ? `<button type="button" class="rp-link" onclick="deleteContractComment(${jsArg(c.contractNo)}, ${jsArg(m._id)})">${escapeHtml(t('admin.remove'))}</button>` : ''}</span></li>`).join('')}</ul>`
      : `<p class="empty-state">${escapeHtml(t('cm.none'))}</p>`}`;
}
async function addContractComment(e, contractNo){
  e.preventDefault();
  const text = document.getElementById('cmText').value.trim();
  if(!text) return false;
  const btn = e.target.querySelector('[type="submit"]');
  btn.disabled = true;
  try{ await apiFetch('/contracts/' + encodeURIComponent(contractNo) + '/comments', { method: 'POST', body: JSON.stringify({ text }) }); }
  catch(err){ document.getElementById('cmErr').textContent = err.message; btn.disabled = false; return false; }
  await renderContractModal();
  return false;
}
async function deleteContractComment(contractNo, id){
  if(!await ffConfirm(t('cm.delConfirm'))) return;
  try{ await apiFetch('/contracts/' + encodeURIComponent(contractNo) + '/comments/' + encodeURIComponent(id), { method: 'DELETE' }); }
  catch(err){ alert(err.message); return; }
  renderContractModal();
}

async function renderContractModal(){
  const body = document.getElementById('contractModalBody');
  let c;
  try{ c = await apiFetch('/contracts/' + encodeURIComponent(ctOpenContractNo)); }
  catch(err){ body.innerHTML = `<div class="cd-pad"><p class="empty-state">${escapeHtml(err.message)}</p></div>`; return; }
  if(ctEditing){ body.innerHTML = `<div class="cd-pad">${renderContractEditForm(c)}</div>`; return; }

  if(cdTabFor !== c.contractNo){ cdTab = 'overview'; cdTabFor = c.contractNo; cdPayFormOpen = false; cdExtendOpen = false; cdCancelOpen = false; cdLoginResult = null; }
  cdCurrent = c; // for printing
  const comp = c.computed || {};
  const cl = c.client || {};
  // Sections the server sent for this user; anything else was left out of the data.
  // A gift guest has no price, installments or nights, so those parts aren't shown.
  const vs = (c.visibleSections || CONTRACT_SECTIONS).filter(s => !(c.gift && ['payments', 'nights'].includes(s)));
  const show = (s) => vs.includes(s);
  const perms = c.permissions || { quickEdit: false, fullEdit: false };
  const canLink = canPower('link');
  let accounts = [];
  if(canLink && show('account') && !c.linkedAccount){
    try{ accounts = await apiFetch('/contracts/link-accounts'); }catch(err){ accounts = []; }
  }

  // ---- small builders ----
  const row = (label, value) => `<tr><th>${escapeHtml(label)}</th><td>${value === '' || value === undefined || value === null ? '<span class="cd-empty">—</span>' : value}</td></tr>`;
  const table = (title, rows) => `
    <div class="cd-block">
      ${title ? `<h5>${escapeHtml(title)}</h5>` : ''}
      <table class="cd-table"><tbody>${rows.join('')}</tbody></table>
    </div>`;
  const txt = (v) => (v === undefined || v === null || v === '') ? '' : `<bdi>${escapeHtml(v)}</bdi>`;
  const yesNo = (v) => `<span class="cd-yn ${v ? 'is-yes' : 'is-no'}">${escapeHtml(t(v ? 'ct.yes' : 'ct.no'))}</span>`;
  const phones = (cl.phones || []).map(p => `<a class="mono cd-phone" href="tel:${escapeAttr(p)}" dir="ltr">${escapeHtml(p)}</a>`).join(' ') + ((cl.phones || [])[0] ? ' ' + waBtn(cl.phones[0], WA.contract(c)) : '');
  const pct = Math.max(0, Math.min(100, comp.paidPercent || 0));

  // ---- stat tiles (only what this user can see) ----
  const tiles = [];
  if(show('payments')){
    tiles.push(`
      <div class="cd-tile cd-tile-ring">
        <svg viewBox="0 0 44 44" class="cd-ring" aria-hidden="true">
          <circle cx="22" cy="22" r="18" class="cd-ring-bg"></circle>
          <circle cx="22" cy="22" r="18" class="cd-ring-fg" data-pct="${pct}" style="stroke-dasharray:113.1; stroke-dashoffset:${113.1 * (1 - pct / 100)}"></circle>
        </svg>
        <div><span class="cd-tile-label">${escapeHtml(t('ct.col.paid'))}</span><b class="cd-count" data-to="${pct}" data-kind="pct">${fmtNum(pct)}%</b>
        <span class="cd-tile-sub">${fmtMoney(comp.totalPaid)} / ${fmtMoney(c.purchasePrice)}</span></div>
      </div>`);
    tiles.push(`<div class="cd-tile ${comp.overdueCount ? 'is-warn' : ''}"><span class="cd-tile-label">${escapeHtml(t('ct.f.balance'))}</span><b class="cd-count" data-to="${comp.installmentsBalance || 0}" data-kind="money">${fmtMoney(comp.installmentsBalance)}</b>
      <span class="cd-tile-sub">${comp.overdueCount ? escapeHtml(t('ct.overdueN').replace('{n}', localizeNumber(comp.overdueCount))) + (sep()) + fmtMoney(comp.overdueAmount) : escapeHtml(t('ct.noOverdueShort'))}</span></div>`);
    tiles.push(`<div class="cd-tile"><span class="cd-tile-label">${escapeHtml(t('ct.f.nextDue'))}</span><b>${comp.nextDue ? fmtDate(comp.nextDue.date) : '—'}</b>
      <span class="cd-tile-sub">${comp.nextDue ? fmtMoney(comp.nextDue.amount) : escapeHtml(t(c.purchaseType === 'cash' ? 'ct.type.cash' : 'ct.state.paid'))}</span></div>`);
  }
  if(show('nights')){
    tiles.push(`<div class="cd-tile"><span class="cd-tile-label">${escapeHtml(t('ct.f.nightsBalance'))}</span><b class="cd-count ${comp.nightsBalance < 0 ? 'ct-neg' : ''}" data-to="${comp.nightsBalance || 0}" data-kind="num">${fmtNum(comp.nightsBalance)}</b>
      <span class="cd-tile-sub">${escapeHtml(t('dash.ct.of').replace('{n}', localizeNumber(c.nights || 0)))}${sep()}${escapeHtml(c.umrahStatus ? t('ct.umrah.' + c.umrahStatus) : '—')}</span></div>`);
  }
  if(show('contract') && !c.gift){
    tiles.push(`<div class="cd-tile"><span class="cd-tile-label">${escapeHtml(t('ct.f.end'))}</span><b>${fmtDate(c.endOfContract)}</b>
      <span class="cd-tile-sub">${c.yearsOfContract ? escapeHtml(tn('ct.yearsN', (c.yearsOfContract))) : ''}</span></div>`);
  }

  // ---- tabs ----
  const tabs = [{ id: 'overview', label: t('cd.tab.overview') }];
  if(show('client') || show('idNumber')) tabs.push({ id: 'client', label: t('ct.sec.client') });
  if(show('payments')) tabs.push({ id: 'payments', label: t('ct.sec.payments') });
  if(show('nights')) tabs.push({ id: 'nights', label: t('ct.sec.nights') });
  if(show('team')) tabs.push({ id: 'team', label: t('ct.sec.team') });
  if(show('notes') && (c.remarks || c.sheetNotes)) tabs.push({ id: 'notes', label: t('ct.sec.notes') });
  // Cancellation: shown when the contract is cancelled, or to those who can cancel it.
  if(!c.gift && (comp.status === 'cancelled' ? (show('cancellation') || canPower('cancelContract')) : canPower('cancelContract')))
    tabs.push({ id: 'cancel', label: t('ct.sec.cancel'), alert: comp.status === 'cancelled' });
  if(canPower('reserve') || canPower('discount') || canPower('payment')) tabs.push({ id: 'bookings', label: t('cd.tab.bookings') });
  tabs.push({ id: 'comments', label: t('cm.tab') + ((c.comments || []).length ? ' (' + localizeNumber(c.comments.length) + ')' : '') });
  if(show('account')) tabs.push({ id: 'account', label: t('cd.tab.account') });
  if((c.sheet || []).length) tabs.push({ id: 'sheet', label: t('cd.tab.sheet') });
  if(!tabs.some(x => x.id === cdTab)) cdTab = 'overview';

  const panels = {};

  // Overview: the key facts from every section this user can see.
  const ov = [
    row(t('ct.col.no'), `<span class="mono">${escapeHtml(localizeNumber(c.contractNo))}</span>`),
    row(t('ct.f.ref'), c.ref ? `<span class="mono">${escapeHtml(localizeNumber(c.ref))}</span>` : ''),
    row(t('ct.f.name'), txt(cl.name)),
    row(t('ct.col.status'), contractStatusBadge(comp.status))
  ];
  if(c.gift) ov.splice(3, 0, row(t('gift.label'), `<span class="badge badge-gift">${ico('gift')} ${escapeHtml(t('ct.status.gift'))}</span>${c.giftNote ? ` <span dir="auto">${escapeHtml(c.giftNote)}</span>` : ''}${c.giftOf ? `${sep()}${escapeHtml(t('gift.withContract'))} <button class="rp-link mono" onclick="openContract(${jsArg(c.giftOf)})">${escapeHtml(c.giftOf)}</button>` : ''}${c.createdBy ? ` <span class="cd-muted">· ${atUser(c.createdBy)}</span>` : ''}`));
  // Gifts with this contract: how many it can bring, how many are used, and who.
  if(!c.gift && ((c.giftGuests || []).length || c.giftsLimit || canQuickEdit())) ov.splice(3, 0, row(t('gift.guestsOf'), `<span class="gift-count ${(c.giftGuests || []).length >= (c.giftsLimit || 0) ? 'is-full' : ''}">${ico('gift')} ${escapeHtml(tp('gift.usedOf', c.giftsLimit || 0).replace('{u}', localizeNumber((c.giftGuests || []).length)).replace('{n}', localizeNumber(c.giftsLimit || 0)))}</span>${canQuickEdit() ? ` <button type="button" class="small-btn" onclick="editGiftsAllowed(${jsArg(c.contractNo)}, ${c.giftsLimit || 0})" title="${escapeAttr(t('gift.change'))}">${ico('pen')}</button>` : ''}${(c.giftGuests || []).length ? (sep()) : ''}` + (c.giftGuests || []).map(g => `<button class="rp-link" onclick="openContract(${jsArg(g.contractNo)})">${ico('gift')} <bdi>${escapeHtml(g.name || g.contractNo)}</bdi> <span class="mono ct-muted">${escapeHtml(g.contractNo)}</span></button>`).join((sep()))));
  // How many people the contract covers per trip (one-person contracts can share a room).
  if(show('contract')) ov.splice(3, 0, row(t('ct.f.pax'), c.pax
    ? `<b class="cd-pax">${ico('user')} ${fmtNum(c.pax)}</b>${c.pax === 1 ? ` <span class="cd-muted">· ${escapeHtml(t('cd.paxSingle'))}</span>` : ''}`
    : ''));
  if(show('client')) ov.push(row(t('ct.f.phones'), phones));
  if(show('contract')) ov.push(row(t('ct.f.contractDate'), fmtDate(c.contractDate)), row(t('ct.f.hotels'), c.hotelsLevel ? '★'.repeat(Math.min(5, c.hotelsLevel)) : ''));
  if(show('payments')) ov.push(row(t('ct.f.type'), escapeHtml(c.purchaseType ? t('ct.type.' + c.purchaseType) : '')), row(t('ct.f.price'), fmtMoney(c.purchasePrice)));
  if(show('nights')) ov.push(row(t('ct.f.nights'), `${fmtNum(c.nights)} <span class="cd-muted">(${escapeHtml(t('ct.f.umrahCount'))}: ${fmtNum(c.umrahCount)})</span>`));
  if(show('team')) ov.push(row(t('ct.f.office'), txt(c.office)));
  const meta = [];
  if(c.source === 'manual') meta.push(`${escapeHtml(t('ct.addedBy').replace('{u}', '@' + (c.createdBy || '?')))}${sep()}${fmtDate((c.createdAt || '').slice(0, 10))}`);
  if(c.updatedBy) meta.push(`${escapeHtml(t('ct.editedBy').replace('{u}', '@' + c.updatedBy))}${sep()}${fmtDate((c.updatedAt || '').slice(0, 10))}`);
  panels.overview = `
    ${show('payments') && comp.overdueCount ? `<div class="cd-alert">${escapeHtml(tn('cd.overdueAlert', (comp.overdueCount)))}${sep()}${fmtMoney(comp.overdueAmount)}</div>` : ''}
    ${comp.status === 'cancelled' ? `<div class="cd-alert">${ico('ban')} ${escapeHtml(t('cd.cancelAlert'))}</div>` : ''}
    ${comp.nightsUsedUp && !c.gift && !['finished', 'cancelled'].includes(comp.status) ? `<div class="cd-alert">${ico('alert')} ${escapeHtml(t('owe.nightsUsed'))}${show('payments') && comp.installmentsBalance > 0 ? (sep()) + fmtMoney(comp.installmentsBalance) : ''}</div>` : ''}
    ${table('', ov)}
    ${meta.length ? `<p class="cd-meta">${meta.join('<br>')}</p>` : ''}`;

  if(show('client') || show('idNumber')){
    const personal = [row(t('ct.f.name'), txt(cl.name))];
    if(show('client')) personal.push(row(t('ct.f.spouse'), txt(cl.spouseName)), row(t('ct.f.job'), txt(cl.job)), row(t('ct.f.nationality'), txt(cl.nationality)));
    if(show('idNumber')) personal.push(row(t('ct.f.idType'), txt(cl.idType)), row(t('ct.f.idNumber'), cl.idNumber ? `<span class="mono">${escapeHtml(cl.idNumber)}</span>` : ''));
    const contact = show('client') ? [row(t('ct.f.phones'), phones), row(t('ct.f.email'), cl.email ? `<a href="mailto:${escapeAttr(cl.email)}">${escapeHtml(cl.email)}</a>` : ''), row(t('ct.f.address'), txt(cl.address)), row(t('ct.f.area'), txt(cl.area))] : null;
    panels.client = `<div class="cd-cols">${table(t('cd.personal'), personal)}${contact ? table(t('cd.contact'), contact) : ''}</div>`;
  }

  if(show('payments')){
    const plan = (c.installmentPlan || []);
    const schedule = comp.schedule || [];
    const money = [
      row(t('ct.f.type'), escapeHtml(c.purchaseType ? t('ct.type.' + c.purchaseType) : '')),
      row(t('ct.f.price'), fmtMoney(c.purchasePrice)),
      row(t('ct.f.deposit'), fmtMoney(c.deposit)),
      row(t('ct.f.depositCollected'), fmtMoney(comp.depositCollected ?? c.depositCollected)),
      row(t('ct.f.totalPaid'), `<b>${fmtMoney(comp.totalPaid)}</b>`)
    ];
    const inst = c.purchaseType === 'installments' ? [
      row(t('ct.f.totalInst'), fmtMoney(comp.totalInstallments)),
      row(t('ct.f.instCollected'), `${fmtMoney(comp.installmentsCollected ?? c.installmentsCollected)} <span class="cd-muted">(${fmtNum(comp.installmentsPaidCount ?? c.installmentsPaidCount)} / ${fmtNum(comp.installmentsCount)})</span>`),
      row(t('ct.f.discounts'), fmtMoney(c.discounts)),
      row(t('ct.f.balance'), `<b>${fmtMoney(comp.installmentsBalance)}</b>`),
      row(t('ct.f.every'), c.installmentEveryMonths ? escapeHtml(tn('ct.everyN', (c.installmentEveryMonths))) : ''),
      row(t('ct.f.firstDue'), fmtDate(c.firstDueDate)),
      row(t('ct.f.lastDue'), fmtDate(comp.lastDueDate))
    ] : null;
    const counts = schedule.reduce((a, r) => { a[r.state] = (a[r.state] || 0) + 1; return a; }, {});
    panels.payments = `
      <div class="cd-progress">
        <div class="cd-progress-label"><span>${escapeHtml(t('ct.f.totalPaid'))}</span><span>${fmtNum(pct)}%</span></div>
        <div class="ct-progress"><span data-w="${pct}" style="width:0%"></span></div>
      </div>
      <div class="cd-cols">${table(t('cd.amounts'), money)}${inst ? table(t('cd.installments'), inst) : ''}</div>
      ${contractPaymentsHtml(c, comp)}
      ${contractExtendHtml(c, comp)}
      ${plan.length ? `
        <div class="cd-block">
          <h5>${escapeHtml(t('ct.f.plan'))}</h5>
          <table class="cd-grid-table"><thead><tr><th>${escapeHtml(t('ct.form.planCount'))}</th><th class="num">${escapeHtml(t('ct.form.planAmount'))}</th><th class="num">${escapeHtml(t('cd.subtotal'))}</th></tr></thead>
          <tbody>${plan.map(p => `<tr><td>${fmtNum(p.count)}</td><td class="num">${fmtMoney(p.amount)}</td><td class="num">${fmtMoney(p.count * p.amount)}</td></tr>`).join('')}</tbody>
          <tfoot><tr><td>${fmtNum(comp.installmentsCount)}</td><td></td><td class="num"><b>${fmtMoney(comp.totalInstallments)}</b></td></tr></tfoot></table>
        </div>` : ''}
      ${schedule.length ? `
        <div class="cd-block">
          <h5>${escapeHtml(t('ct.f.schedule'))}
            <span class="cd-legend">
              ${['paid', 'overdue', 'partial', 'upcoming'].filter(s => counts[s]).map(s => `<span class="badge ${SCHEDULE_STATE_BADGE[s]}">${escapeHtml(t('ct.state.' + s))} ${fmtNum(counts[s])}</span>`).join('')}
            </span>
          </h5>
          <div class="cd-scroll" data-lenis-prevent>
            <table class="cd-grid-table cd-schedule">
              <thead><tr><th>#</th><th>${escapeHtml(t('ct.sched.due'))}</th><th class="num">${escapeHtml(t('ct.sched.amount'))}</th><th class="num">${escapeHtml(t('ct.sched.paid'))}</th><th>${escapeHtml(t('ct.sched.state'))}</th></tr></thead>
              <tbody>${schedule.map(r => `
                <tr class="ct-sched-${r.state} ${comp.nextDue && r.dueDate === comp.nextDue.date && r.state !== 'paid' ? 'is-next' : ''}">
                  <td class="mono">${fmtNum(r.no)}</td>
                  <td>${fmtDate(r.dueDate)}</td>
                  <td class="num">${fmtMoney(r.amount)}</td>
                  <td class="num">${fmtMoney(r.paid)}</td>
                  <td><span class="badge ${SCHEDULE_STATE_BADGE[r.state]}">${escapeHtml(t('ct.state.' + r.state))}</span></td>
                </tr>`).join('')}</tbody>
            </table>
          </div>
        </div>` : ''}`;
  }

  if(show('nights')){
    panels.nights = `<div class="cd-cols">
      ${table(t('cd.nights'), [
        row(t('ct.f.nights'), fmtNum(c.nights)),
        row(t('ct.f.nightsUsed'), fmtNum(c.nightsUsed)),
        row(t('ct.f.websiteNights'), c.websiteNights ? fmtNum(c.websiteNights) : ''),
        row(t('ct.f.nightsBalance'), `<b class="${comp.nightsBalance < 0 ? 'ct-neg' : ''}">${fmtNum(comp.nightsBalance)}</b>`),
        row(t('ct.f.reserved'), fmtNum(c.reservedNights))
      ])}
      ${table(t('cd.trips'), [
        row(t('ct.f.umrahCount'), fmtNum(c.umrahCount)),
        row(t('ct.f.umrahStatus'), c.umrahStatus ? `<span class="badge ${c.umrahStatus === 'used' ? 'badge-done' : 'badge-active'}">${escapeHtml(t('ct.umrah.' + c.umrahStatus))}</span>` : ''),
        row(t('ct.f.lastTrip'), c.lastTrip && (c.lastTrip.no || c.lastTrip.date) ? `${c.lastTrip.no ? '<bdi>#' + escapeHtml(localizeNumber(c.lastTrip.no)) + ('</bdi>' + sep()) : ''}${fmtDate(c.lastTrip.date)}` : ''),
        row(t('ct.f.lastUse'), c.lastUse ? fmtDate(c.lastUse) : ''),
        row(t('ct.f.umrahFees'), c.umrahFees && (c.umrahFees.total || c.umrahFees.paid) ? `${fmtMoney(c.umrahFees.paid)} / ${fmtMoney(c.umrahFees.total)}` : ''),
        row(t('ct.f.hajj'), c.hajj && (c.hajj.used || c.hajj.balance) ? `${fmtNum(c.hajj.used)} / ${fmtNum(c.hajj.balance)}` : ''),
        row(t('ct.f.hajjType'), txt(c.hajjType))
      ])}</div>`;
  }

  // Bookings tab: when this contract was used before the website (the old system kept only the last trip).
  const lastTripTxt = c.lastTrip && (c.lastTrip.no || c.lastTrip.date) ? `${c.lastTrip.no ? '<bdi>#' + escapeHtml(localizeNumber(c.lastTrip.no)) + ('</bdi>' + sep()) : ''}${fmtDate(c.lastTrip.date)}` : '';
  const oldTripsHtml = show('nights') && (lastTripTxt || c.lastUse || c.nightsUsed) ? `<div class="cd-old-trips">${table('' + t('cd.oldTrips'), [
    row(t('ct.f.lastTrip'), lastTripTxt),
    row(t('ct.f.lastUse'), c.lastUse ? fmtDate(c.lastUse) : ''),
    row(t('ct.f.nightsUsed'), fmtNum(c.nightsUsed)),
    row(t('ct.f.umrahStatus'), c.umrahStatus ? `<span class="badge ${c.umrahStatus === 'used' ? 'badge-done' : 'badge-active'}">${escapeHtml(t('ct.umrah.' + c.umrahStatus))}</span>` : '')
  ])}<p class="cd-meta">${escapeHtml(t('cd.oldTripsHint'))}</p></div>` : '';

  if(show('team')){
    const flags = Object.entries(c.flags || {}).filter(([, v]) => v).map(([k]) => `<span class="cd-flag">${escapeHtml(k)}</span>`).join(' ');
    panels.team = `<div class="cd-cols">
      ${table(t('cd.office'), [row(t('ct.f.office'), txt(c.office)), row(t('ct.f.csOffice'), txt(c.csOffice)), row(t('ct.f.owner'), txt(c.accountOwner))])}
      ${table(t('cd.people'), [row(t('ct.f.supervisor'), txt(c.team && c.team.collectionSupervisor)), row(t('ct.f.collector'), canPower('assignCollector') && !c.gift ? cdCollectorPickHtml(c) : txt(c.team && c.team.collector)), row(t('ct.f.sales'), txt(c.team && c.team.sales))])}
      ${table(t('cd.status'), [row(t('ct.f.active'), yesNo(c.isActive)), row(t('ct.f.sentToAlex'), yesNo(c.sentToAlex)), row(t('ct.f.flags'), flags)])}
    </div>`;
  }

  if(tabs.some(x => x.id === 'cancel')) panels.cancel = contractCancelHtml(c, comp, { row, table, txt });
  if(tabs.some(x => x.id === 'notes')){
    panels.notes = `
      ${c.remarks ? `<div class="cd-note"><h5>${escapeHtml(t('ct.f.remarks'))}</h5><p dir="auto">${escapeHtml(c.remarks)}</p></div>` : ''}
      ${c.sheetNotes ? `<div class="cd-note"><h5>${escapeHtml(t('ct.f.sheetNotes'))}</h5><p dir="auto">${escapeHtml(c.sheetNotes)}</p></div>` : ''}`;
  }

  if(show('account')){
    const loginBtns = canPower('logins') && !c.gift ? (c.linkedAccount
      ? `<div class="lg-bar"><button type="button" class="small-btn" onclick="createClientLogin(${jsArg(c.contractNo)}, true)">${ico('key')} ${escapeHtml(t('lg.reset'))}</button></div>`
      : `<div class="lg-bar"><button type="button" class="btn btn-primary" onclick="createClientLogin(${jsArg(c.contractNo)}, false)">${ico('key')} ${escapeHtml(t('lg.create'))}</button>
          <span class="role-note">${escapeHtml(t('lg.createHint'))}</span></div>`) : '';
    panels.account = loginResultHtml(c) + (cdLoginResult && cdLoginResult.contractNo === c.contractNo ? '' : loginBtns) + (c.linkedAccount ? `
      <div class="cd-account">
        ${canPower('clients') || canPower('link') || canPower('logins') ? ffPhotoBox(c.linkedAccount.username, c.linkedAccount.name)
          : `<div class="cd-avatar" data-photo-of="${escapeAttr(c.linkedAccount.username)}">${escapeHtml((c.linkedAccount.name || '?').trim().charAt(0).toUpperCase())}</div>`}
        <div class="cd-account-info"><b>${escapeHtml(c.linkedAccount.name)}</b><span class="mono">${atUser(c.linkedAccount.username)}</span>
          <span class="cd-muted">${escapeHtml(c.linkedAccount.phone || '')} ${c.linkedAccount.email ? '· ' + escapeHtml(c.linkedAccount.email) : ''}</span></div>
        ${canLink ? `<button class="small-btn" onclick="setContractLink(${jsArg(c.contractNo)}, '')">${escapeHtml(t('admin.unlink'))}</button>` : ''}
      </div>` : `
      <p class="cd-meta" style="margin-top:0;">${escapeHtml(t('ct.notLinked'))}</p>
      ${canLink ? `
        ${(c.suggestedAccounts || []).length ? `
          <div class="ct-suggest">
            <span class="cd-muted">${escapeHtml(t('ct.suggested'))}</span>
            ${c.suggestedAccounts.map(a => `<button class="small-btn" onclick="setContractLink(${jsArg(c.contractNo)}, ${jsArg(a.username)})">${escapeHtml(a.name)}${sep()}${atUser(a.username)}</button>`).join('')}
          </div>` : ''}
        <div class="ct-link-form">
          <select id="ctLinkSelect" style="flex:1;">
            <option value="">${escapeHtml(t('ct.pickAccount'))}</option>
            ${accounts.map(a => `<option value="${escapeAttr(a.username)}">${escapeHtml(a.name)}${sep()}⁦@${escapeHtml(a.username)}⁩${sep()}${escapeHtml(a.phone || '')}</option>`).join('')}
          </select>
          <button class="btn btn-ghost" onclick="setContractLink(${jsArg(c.contractNo)}, document.getElementById('ctLinkSelect').value)">${escapeHtml(t('admin.linkBtn'))}</button>
        </div>` : ''}`);
  }

  panels.comments = contractCommentsHtml(c);

  // Every column of the imported Excel row, exactly as it was in the file.
  if((c.sheet || []).length){
    panels.sheet = `
      <div class="cd-sheet-head">
        <p class="cd-meta" style="margin:0;">${escapeHtml(tn('cd.sheetHint', (c.sheet.length)))}</p>
        <input type="search" class="cd-sheet-search" placeholder="${escapeAttr(t('cd.sheetSearch'))}" oninput="filterSheetRows(this)">
      </div>
      <div class="cd-scroll cd-sheet-scroll" data-lenis-prevent>
        <table class="cd-grid-table cd-sheet-table">
          <thead><tr><th>${escapeHtml(t('cd.sheetCol'))}</th><th>${escapeHtml(t('cd.sheetVal'))}</th></tr></thead>
          <tbody>${c.sheet.map(x => `<tr><td class="mono">${escapeHtml(x.h)}</td><td dir="auto">${escapeHtml(x.v)}</td></tr>`).join('')}</tbody>
        </table>
      </div>`;
  }

  // ---- put it together ----
  body.innerHTML = `
    <div class="cd">
      ${matchesBarHtml()}
      <header class="cd-hero">
        <div class="cd-hero-top cd-anim">
          <div class="cd-ids">
            <span class="cd-chip">${escapeHtml(t(c.gift ? 'gift.no' : 'ct.col.no'))} <b class="mono">${escapeHtml(localizeNumber(c.contractNo))}</b></span>
            ${c.ref ? `<span class="cd-chip cd-chip-ghost">${escapeHtml(t('ct.refShort'))} <b class="mono">${escapeHtml(localizeNumber(c.ref))}</b></span>` : ''}
            ${contractStatusBadge(comp.status)}
            ${c.noContractNo ? `<span class="cd-chip cd-chip-warn">${escapeHtml(t('cd.noContractNo'))}</span>` : ''}
            ${c.blocked && c.blocked.at ? `<span class="badge badge-blocked">${ico('ban')} ${escapeHtml(t('blk.badge'))}</span>` : ''}
            ${c.archived && c.archived.at ? `<span class="badge badge-archived">${ico('archive')} ${escapeHtml(t('arc.badge'))}</span>` : ''}
          </div>
        </div>
        <h3 class="cd-name cd-anim"><bdi>${escapeHtml(cl.name || '—')}</bdi></h3>
        <div class="cd-hero-sub cd-anim">
          ${[show('team') && c.office ? `<span>${txt(c.office)}</span>` : '', show('contract') && c.contractDate ? `<span>${fmtDateH(c.contractDate)}</span>` : '', show('contract') && c.hotelsLevel ? `<span>${'★'.repeat(Math.min(5, c.hotelsLevel))}</span>` : ''].filter(Boolean).join('<i>·</i>')}
        </div>
        ${perms.fullEdit || perms.quickEdit || canPower('reserve') || canPower('block') || isAdminUser() ? `
          <div class="cd-hero-actions cd-anim">
            ${canPower('reserve') ? `<button class="cd-btn cd-btn-gold" onclick="bookFromContract(${jsArg(c.contractNo)})">${ico('plane')} ${escapeHtml(t('bk.bookTrip'))}</button>` : ''}
            ${isAdminUser() ? `<button class="cd-btn cd-btn-light" onclick="printContract()">${ico('printer')} ${escapeHtml(t('pr.print'))}</button>` : ''}
            ${canPower('block') && !c.gift ? `<button class="cd-btn cd-btn-light" onclick="toggleContractBlock(${jsArg(c.contractNo)}, ${c.blocked && c.blocked.at ? 'false' : 'true'})">${c.blocked && c.blocked.at ? '✓ ' + escapeHtml(t('blk.unblock')) : '' + escapeHtml(t('blk.block'))}</button>` : ''}
            ${canPower('block') ? `<button class="cd-btn cd-btn-light" onclick="toggleContractArchive(${jsArg(c.contractNo)}, ${c.archived && c.archived.at ? 'false' : 'true'})">${c.archived && c.archived.at ? '↩ ' + escapeHtml(t('arc.restore')) : '' + escapeHtml(t('arc.archive'))}</button>` : ''}
            ${perms.fullEdit ? `<button class="cd-btn cd-btn-light" onclick="openEditContractForm(${jsArg(c.contractNo)})">${escapeHtml(t(perms.quickEdit ? 'ct.editAll' : 'ct.edit'))}</button>` : ''}
            ${perms.quickEdit ? `<button class="cd-btn" onclick="startContractEdit()">${escapeHtml(t(perms.fullEdit ? 'ct.quickEdit' : 'ct.edit'))}</button>` : ''}
          </div>` : ''}
      </header>
      ${c.blocked && c.blocked.at ? `<div class="cd-blocked-bar">${ico('ban')} <b>${escapeHtml(t('blk.isBlocked'))}</b>${c.blocked.reason ? ': <span dir="auto">' + escapeHtml(c.blocked.reason) + '</span>' : ''} <span class="ct-muted">· ${atUser(c.blocked.by || '')}${sep()}${fmtDate(String(c.blocked.at).slice(0, 10))}</span></div>` : ''}

      ${tiles.length ? `<div class="cd-tiles">${tiles.join('')}</div>` : ''}

      <nav class="cd-tabs" role="tablist" data-lenis-prevent>
        ${tabs.map(x => `<button type="button" role="tab" class="cd-tab ${x.id === cdTab ? 'is-active' : ''} ${x.alert ? 'has-alert' : ''}" data-tab="${x.id}" aria-selected="${x.id === cdTab}" onclick="switchContractTab('${x.id}')">${escapeHtml(x.label)}</button>`).join('')}
        <span class="cd-tab-ink"></span>
      </nav>

      <div class="cd-panels">
        ${tabs.map(x => `<section class="cd-panel ${x.id === cdTab ? 'is-active' : ''}" data-tab="${x.id}" role="tabpanel">${
          x.id === 'bookings' ? `
            <div class="cd-bk-head">
              <p class="cd-meta" style="margin:0;">${escapeHtml(t('cd.bookingsHint'))}</p>
              ${canPower('reserve') ? `<button class="btn btn-primary" onclick="bookFromContract(${jsArg(c.contractNo)})">${ico('plane')} ${escapeHtml(t('bk.bookTrip'))}</button>` : ''}
            </div>
            ${oldTripsHtml}
            <h4 class="cd-sub">${ico('plane')} ${escapeHtml(t('cd.websiteTrips'))}</h4>
            <div id="cdBookingsList"><p class="cd-meta">…</p></div>` : (panels[x.id] || '')
        }</section>`).join('')}
      </div>
    </div>`;

  ffFillPhotos(document.getElementById('contractModal') || document);
  cdAnimateIn();
  if(tabs.some(x => x.id === 'bookings')) loadContractBookings(c.contractNo);
  if(cdCancelOpen && tabs.some(x => x.id === 'cancel')) loadCancelInfo(c.contractNo);
}

// Sheet data tab: show only columns or values containing the typed text.
function filterSheetRows(input){
  const q = input.value.trim().toLowerCase();
  input.closest('.cd-panel').querySelectorAll('.cd-sheet-table tbody tr').forEach(tr => {
    tr.classList.toggle('hidden', !!q && !tr.textContent.toLowerCase().includes(q));
  });
}

// Open the booking window for this contract (the contract window closes behind it).
function bookFromContract(contractNo){
  closeModal('contractModal');
  openReserveModal(contractNo);
}

// Bookings tab: every trip booked on this contract.
async function loadContractBookings(contractNo){
  const box = document.getElementById('cdBookingsList');
  if(!box) return;
  let list = [];
  try{ list = await apiFetch('/reservations/by-contract/' + encodeURIComponent(contractNo)); }
  catch(err){ box.innerHTML = `<p class="auth-error">${escapeHtml(err.message)}</p>`; return; }
  if(!document.getElementById('cdBookingsList')) return; // window changed meanwhile
  cdBookings = list;
  cdDiscountOpen = null;
  // Opened from "Remaining extras": show that booking's payment form straight away.
  cdPayOpen = cdPayOpenNext && list.some(r => r._id === cdPayOpenNext) ? cdPayOpenNext : null;
  cdPayOpenNext = null;
  renderContractBookings();
  const panel = box.closest('.cd-panel');
  if(panel && panel.classList.contains('is-active') && window.gsap && !cdReduceMotion()){
    gsap.from(box.querySelectorAll('.cd-booking'), { y: 12, opacity: 0, duration: 0.35, stagger: 0.06, ease: 'power3.out', clearProps: 'transform,opacity' });
  }
}

const DR_BADGE = { pending: 'badge-upcoming', approved: 'badge-active', rejected: 'badge-done' };

// One discount request: what was asked, why, by whom, and the Admin's answer.
function discountRequestHtml(d){
  const asked = d.kind === 'percent' ? `${fmtNum(d.value)}% (${fmtMoney(d.amount)})` : fmtMoney(d.amount);
  return `
    <div class="dr-item">
      <div class="dr-item-top">
        <b>${d.status === 'approved' ? fmtMoney(d.amount) : asked}</b>
        <span class="badge ${DR_BADGE[d.status]}">${escapeHtml(t('dr.state.' + d.status))}</span>
      </div>
      <p dir="auto">${escapeHtml(d.reason)}</p>
      <span class="ct-muted">${escapeHtml(t('dr.askedBy').replace('{u}', '@' + (d.requestedBy || '?')))}${sep()}${fmtDate((d.requestedAt || '').slice(0, 10))}${
        d.decidedBy ? (sep()) + escapeHtml(t('dr.decidedBy').replace('{u}', '@' + d.decidedBy)) : ''}</span>
      ${d.note ? `<p class="dr-note" dir="auto">${ico('chat')} ${escapeHtml(d.note)}</p>` : ''}
    </div>`;
}

function renderContractBookings(){
  const box = document.getElementById('cdBookingsList');
  if(!box) return;
  const list = cdBookings;
  box.innerHTML = list.length ? list.map(r => {
    const reqs = r.discountRequests || [];
    const pending = reqs.some(d => d.status === 'pending');
    const canAsk = canPower('discount') && r.status !== 'rejected' && (r.extrasTotal || 0) > 0 && !pending;
    const open = cdDiscountOpen === r._id;
    return `
    <div class="cd-booking">
      <div class="cd-booking-top">
        <div><b>${escapeHtml(r.destination)}</b><span class="ct-muted">${sep()}${fmtDate(r.start)} ${rarr()} ${fmtDate(r.end)}</span></div>
        ${reservationBadge(r.status)}
      </div>
      ${travelersSummaryHtml(r)}
      ${canPower('reserve') && r.status !== 'rejected' && !(r.room && r.room.roomId) ? (cdHotelEdit === r._id ? `
        <div class="cd-hotel-edit" id="cdHotelEdit">${hotelEditorHtml(hotelNamesOf(r))}
          <div class="rm-hotel-edit-actions"><button type="button" class="btn btn-primary" onclick="saveBookingHotels(${jsArg(r._id)})">${escapeHtml(t('hn.save'))}</button>
          <button type="button" class="btn btn-ghost" onclick="cdHotelEdit = null; renderContractBookings()">${escapeHtml(t('ct.cancelEdit'))}</button>
          <span class="auth-error" id="cdHotelErr" style="margin:0;"></span></div></div>`
        : `<button type="button" class="rp-link cd-hotel-btn" onclick="cdHotelEdit = ${jsArg(r._id)}; renderContractBookings()">${ico('pen')} ${escapeHtml(t(hotelNamesHtml(hotelNamesOf(r)) ? 'hn.edit' : 'hn.addHotels'))}</button>`) : ''}
      ${canPower('reserve') && r.status !== 'rejected' && (r.travelers || []).length ? (cdNamesEdit === r._id ? `
        <div class="cd-hotel-edit" id="cdNamesEdit">
          ${r.travelers.map((x, i) => `<div class="cd-name-row" data-i="${i}"><input type="text" class="hn-input cd-name-input" maxlength="100" dir="auto" value="${escapeAttr(x.name || '')}" placeholder="${escapeAttr(t('bk.travNamePh').replace('{n}', localizeNumber(i + 1)))}">${broughtBoxesHtml(x.brought)}</div>`).join('')}
          <div class="rm-hotel-edit-actions"><button type="button" class="btn btn-primary" onclick="saveBookingNames(${jsArg(r._id)})">${escapeHtml(t('bk.saveNames'))}</button>
          <button type="button" class="btn btn-ghost" onclick="cdNamesEdit = null; renderContractBookings()">${escapeHtml(t('ct.cancelEdit'))}</button>
          <span class="auth-error" id="cdNamesErr" style="margin:0;"></span></div></div>`
        : `<button type="button" class="rp-link cd-hotel-btn ${r.travelers.some(x => !(x.name || '').trim() || !(x.brought && x.brought.passport && x.brought.photo)) ? 'is-missing' : ''}" onclick="cdNamesEdit = ${jsArg(r._id)}; renderContractBookings()">${ico('pen')} ${escapeHtml(t(r.travelers.some(x => !(x.name || '').trim()) ? 'bk.addNames' : 'bk.editNames'))}</button>`) : ''}
      <div class="cd-meta">${r.createdBy ? escapeHtml(t('bk.bookedBy').replace('{u}', '@' + r.createdBy)) + (sep()) : ''}${fmtDate((r.createdAt || '').slice(0, 10))}${r.notes ? (sep() + '<span dir="auto">') + escapeHtml(r.notes) + '</span>' : ''}</div>
      ${cdCurrent && cdCurrent.client && (cdCurrent.client.phones || [])[0] && r.status !== 'rejected' ? `<div class="wa-row">${waBtn(cdCurrent.client.phones[0], WA.booking(r))}</div>` : ''}
      ${paymentsBoxHtml(r)}
      ${clientBookingDocsHtml(r)}
      ${reqs.length || canAsk ? `
        <div class="dr-box">
          <div class="dr-box-head">
            <span class="dr-box-title">${ico('tag')} ${escapeHtml(t('dr.onExtras'))}</span>
            ${canAsk && !open ? `<button class="small-btn" onclick="openDiscountForm(${jsArg(r._id)})">${escapeHtml(t('dr.ask'))}</button>` : ''}
          </div>
          ${open ? discountFormHtml(r) : ''}
          ${reqs.slice().reverse().map(discountRequestHtml).join('')}
        </div>` : ''}
    </div>`;
  }).join('') : `<p class="empty-state">${escapeHtml(t('cd.noBookings'))}</p>`;
}

/* ---------- Payments towards a booking's extras (Accounting) ---------- */
let cdPayOpen = null; // booking id whose payment form is open
let cdPayOpenNext = null; // open this booking's payment form when the Bookings tab loads
const PAY_METHODS = ['cash', 'card', 'transfer', 'other'];

// Should pay / paid / remaining, the payments made, and (for Accounting) a form to add one.
function paymentsBoxHtml(r){
  const m = extrasMoney(r);
  if(!m.due && !(r.extraPayments || []).length) return '';
  const pays = r.extraPayments || [];
  const canPay = canPower('payment') && r.status !== 'rejected' && m.remaining > 0;
  const open = cdPayOpen === r._id;
  const pct = m.due ? Math.min(100, Math.round(m.paid / m.due * 100)) : 0;
  return `
    <div class="pay-box ${m.done ? 'is-done' : ''}">
      <div class="pay-box-head">
        <span class="pay-box-title">${ico('card')} ${escapeHtml(t('pay.title'))}</span>
        ${canPay && !open ? `<button class="small-btn" onclick="openPayForm(${jsArg(r._id)})">+ ${escapeHtml(t('pay.add'))}</button>` : ''}
      </div>
      <div class="pay-stats">
        <div><span>${escapeHtml(t('pay.due'))}</span><b>${fmtMoney(m.due)}</b>${r.discountAmount ? `<small>${escapeHtml(t('dr.discount'))} − ${fmtMoney(r.discountAmount)}</small>` : ''}</div>
        <div class="is-paid"><span>${escapeHtml(t('pay.paid'))}</span><b>${fmtMoney(m.paid)}</b></div>
        <div class="${m.remaining > 0 ? 'is-left' : 'is-clear'}"><span>${escapeHtml(t('pay.remaining'))}</span><b>${m.done ? '✓ ' : ''}${fmtMoney(m.remaining)}</b></div>
      </div>
      <div class="pay-bar"><span style="width:${pct}%"></span></div>
      ${open ? payFormHtml(r, m) : ''}
      ${pays.length ? `
        <table class="pay-list">
          <thead><tr><th>${escapeHtml(t('pay.date'))}</th><th class="num">${escapeHtml(t('pay.amount'))}</th><th>${escapeHtml(t('pay.method'))}</th><th>${escapeHtml(t('pay.receipt'))}</th><th>${escapeHtml(t('pay.note'))}</th><th>${escapeHtml(t('pay.by'))}</th><th></th>${isAdminUser() ? '<th></th>' : ''}</tr></thead>
          <tbody>${pays.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).map(p => `
            <tr>
              <td>${fmtDate(p.date)}</td>
              <td class="num"><b>${fmtMoney(p.amount)}</b></td>
              <td>${escapeHtml(t('pay.m.' + (p.method || 'cash')))}</td>
              <td class="mono">${escapeHtml(p.receiptNo || '—')}</td>
              <td dir="auto">${escapeHtml(p.note || '')}</td>
              <td class="ct-muted">${atUser(p.recordedBy || '?')}</td>
              <td><button class="pay-print" title="${escapeAttr(t('rc.print'))}" onclick="printBookingReceipt(${jsArg(r._id)}, ${jsArg(p._id)})">${ico('receipt')}</button></td>
              ${canPower('deletePayments') ? `<td><button class="pay-del" title="${escapeAttr(t('pay.delete'))}" onclick="deletePayment(${jsArg(r._id)}, ${jsArg(p._id)})">×</button></td>` : ''}
            </tr>`).join('')}</tbody>
        </table>` : ''}
    </div>`;
}

function payFormHtml(r, m){
  const today = new Date().toLocaleDateString('en-CA');
  return `
    <form class="pay-form" onsubmit="return savePayment(event, ${jsArg(r._id)})">
      <label>${escapeHtml(t('pay.amount'))}
        <span class="ep-input"><input type="number" name="amount" min="0.01" max="${m.remaining}" step="any" inputmode="decimal" required placeholder="${escapeAttr(String(m.remaining))}"><span class="ep-cur">${escapeHtml(t('ct.currency'))}</span></span>
        <button type="button" class="pay-all" onclick="this.form.amount.value='${m.remaining}'">${escapeHtml(t('pay.allLeft').replace('{n}', fmtMoney(m.remaining)))}</button>
      </label>
      <label>${escapeHtml(t('pay.date'))}<input type="date" name="date" value="${today}" max="${today}" required></label>
      <label>${escapeHtml(t('pay.method'))}
        <select name="method">${ddOptionsHtml('payMethod')}</select>
      </label>
      <label>${escapeHtml(t('pay.receipt'))}<input type="text" name="receiptNo" maxlength="40" dir="ltr" placeholder="${escapeAttr(t('pay.receiptPh'))}"></label>
      <label class="pay-note">${escapeHtml(t('pay.note'))}<input type="text" name="note" maxlength="300" placeholder="${escapeAttr(t('pay.notePh'))}"></label>
      <div class="ct-form-actions">
        <button type="submit" class="btn btn-primary">${escapeHtml(t('pay.save'))}</button>
        <button type="button" class="btn btn-ghost" onclick="cdPayOpen = null; renderContractBookings()">${escapeHtml(t('ct.cancelEdit'))}</button>
        <span class="da-msg" id="payMsg"></span>
      </div>
    </form>`;
}

function openPayForm(id){
  cdPayOpen = id;
  renderContractBookings();
  const input = document.querySelector('#cdBookingsList .pay-form [name="amount"]');
  if(input) input.focus();
}

async function savePayment(e, id){
  e.preventDefault();
  const f = e.target;
  const msg = document.getElementById('payMsg');
  const btn = f.querySelector('[type="submit"]');
  btn.disabled = true;
  try{
    const updated = await apiFetch('/reservations/' + encodeURIComponent(id) + '/payments', { method: 'POST', body: JSON.stringify({
      amount: Number(f.amount.value), date: f.date.value, method: f.method.value, receiptNo: f.receiptNo.value.trim(), note: f.note.value.trim()
    }) });
    cdBookings = cdBookings.map(x => x._id === id ? updated : x);
    cdPayOpen = null;
    renderContractBookings();
    refreshUnpaid();
  }catch(err){
    msg.textContent = err.message;
    msg.className = 'da-msg is-error';
    btn.disabled = false;
  }
  return false;
}

async function deletePayment(id, paymentId){
  if(!await ffConfirm(t('pay.deleteConfirm'))) return;
  try{
    const updated = await apiFetch(`/reservations/${encodeURIComponent(id)}/payments/${encodeURIComponent(paymentId)}`, { method: 'DELETE' });
    cdBookings = cdBookings.map(x => x._id === id ? updated : x);
    renderContractBookings();
    refreshUnpaid();
  }catch(err){ alert(err.message); }
}

function discountFormHtml(r){
  return `
    <form class="dr-form" onsubmit="return sendDiscountRequest(event, ${jsArg(r._id)})">
      <div class="dr-form-row">
        <label>${escapeHtml(t('dr.value'))}
          <span class="dr-value">
            <input type="number" name="value" min="0" step="any" inputmode="decimal" required oninput="drPreview(${jsArg(r._id)})">
            <select name="kind" onchange="drPreview(${jsArg(r._id)})">
              <option value="amount">${escapeHtml(t('ct.currency'))}</option>
              <option value="percent">%</option>
            </select>
          </span>
        </label>
        <div class="dr-preview" id="drPreview">${escapeHtml(t('dr.extrasAre').replace('{n}', fmtMoney(r.extrasTotal)))}</div>
      </div>
      <label>${escapeHtml(t('dr.reason'))}
        <textarea name="reason" rows="2" maxlength="500" required placeholder="${escapeAttr(t('dr.reasonPh'))}"></textarea>
      </label>
      <div class="ct-form-actions">
        <button type="submit" class="btn btn-primary">${escapeHtml(t('dr.send'))}</button>
        <button type="button" class="btn btn-ghost" onclick="closeDiscountForm()">${escapeHtml(t('ct.cancelEdit'))}</button>
        <span class="da-msg" id="drMsg"></span>
      </div>
    </form>`;
}

function openDiscountForm(id){
  cdDiscountOpen = id;
  renderContractBookings();
  const input = document.querySelector('#cdBookingsList .dr-form [name="value"]');
  if(input) input.focus();
}
function closeDiscountForm(){ cdDiscountOpen = null; renderContractBookings(); }

// "= 450 EGP off · client pays 1,050 EGP"
function drPreview(id){
  const r = cdBookings.find(x => x._id === id);
  const form = document.querySelector('#cdBookingsList .dr-form');
  if(!r || !form) return;
  const v = Number(form.value.value) || 0;
  const off = form.kind.value === 'percent' ? Math.round(r.extrasTotal * v / 100) : v;
  const el = document.getElementById('drPreview');
  el.classList.toggle('is-error', off > r.extrasTotal);
  el.textContent = !v ? t('dr.extrasAre').replace('{n}', fmtMoney(r.extrasTotal))
    : off > r.extrasTotal ? t('dr.tooMuch').replace('{n}', fmtMoney(r.extrasTotal))
    : t('dr.previewTxt').replace('{off}', fmtMoney(off)).replace('{pay}', fmtMoney(r.extrasTotal - off));
}

async function sendDiscountRequest(e, id){
  e.preventDefault();
  const form = e.target;
  const msg = document.getElementById('drMsg');
  const btn = form.querySelector('[type="submit"]');
  btn.disabled = true;
  try{
    const updated = await apiFetch('/reservations/' + encodeURIComponent(id) + '/discount-request', { method: 'POST', body: JSON.stringify({
      kind: form.kind.value, value: Number(form.value.value), reason: form.reason.value.trim()
    }) });
    cdBookings = cdBookings.map(x => x._id === id ? updated : x);
    cdDiscountOpen = null;
    renderContractBookings();
  }catch(err){
    msg.textContent = err.message;
    msg.className = 'da-msg is-error';
    btn.disabled = false;
  }
  return false;
}

/* ---------- Discount requests (Admin decides) ---------- */
async function renderDiscountRequests(){
  const card = document.getElementById('discountRequestsCard');
  if(!canPower('approveDiscount')){ card.classList.add('hidden'); return; }
  let list = [];
  try{ list = await apiFetch('/reservations/discount-requests'); }
  catch(err){ card.classList.remove('hidden'); document.getElementById('discountRequestsList').innerHTML = `<p class="auth-error">${escapeHtml(err.message)}</p>`; return; }
  card.classList.remove('hidden');
  const count = document.getElementById('discountRequestsCount');
  count.textContent = localizeNumber(list.length);
  count.classList.toggle('hidden', !list.length);
  document.getElementById('discountRequestsList').innerHTML = list.length ? list.map(x => {
    const d = x.request;
    const key = escapeAttr(x.requestId);
    return `
    <div class="dr-admin-row" id="dr-${key}">
      <div class="dr-admin-info">
        <div><b><bdi>${escapeHtml(x.clientName)}</bdi></b> <span class="ct-muted mono">${x.contractNo ? escapeHtml(t('ct.col.no')) + ' ' + escapeHtml(x.contractNo) : ''}</span></div>
        <span class="ct-muted">${escapeHtml(x.destination)}${sep()}${fmtDate(x.start)} ${rarr()} ${fmtDate(x.end)}${sep()}${escapeHtml(tn('bk.travelersN', (x.travelers.length)))}</span>
        <div class="dr-admin-money">
          <span>${escapeHtml(t('bk.totalFees'))}: <b>${fmtMoney(x.extrasTotal)}</b></span>
          <span>${escapeHtml(t('dr.asked'))}: <b>${d.kind === 'percent' ? fmtNum(d.value) + '% = ' : ''}${fmtMoney(d.amount)}</b></span>
          ${x.discountAmount ? `<span>${escapeHtml(t('dr.current'))}: ${fmtMoney(x.discountAmount)}</span>` : ''}
        </div>
        <p class="dr-reason" dir="auto">“${escapeHtml(d.reason)}”</p>
        <span class="ct-muted">${escapeHtml(t('dr.askedBy').replace('{u}', '@' + (d.requestedBy || '?')))}${sep()}${fmtDate((d.requestedAt || '').slice(0, 10))}</span>
      </div>
      <div class="dr-admin-act">
        <label>${escapeHtml(t('dr.approveAmount'))}
          <span class="ep-input"><input type="number" class="dr-amount" min="0" max="${x.extrasTotal}" step="any" value="${escapeAttr(d.amount)}"><span class="ep-cur">${escapeHtml(t('ct.currency'))}</span></span>
        </label>
        <input type="text" class="dr-note-input" maxlength="500" placeholder="${escapeAttr(t('dr.notePh'))}">
        <div class="dr-admin-btns">
          <button class="btn btn-primary" onclick="decideDiscount(${jsArg(x.reservationId)}, ${jsArg(x.requestId)}, 'approve')">✓ ${escapeHtml(t('dr.approve'))}</button>
          <button class="btn btn-ghost" onclick="decideDiscount(${jsArg(x.reservationId)}, ${jsArg(x.requestId)}, 'reject')">${escapeHtml(t('dr.reject'))}</button>
        </div>
        <span class="da-msg"></span>
      </div>
    </div>`;
  }).join('') : `<p class="empty-state">${escapeHtml(t('dr.none'))}</p>`;
}

async function decideDiscount(reservationId, requestId, decision){
  const row = document.getElementById('dr-' + requestId);
  const msg = row.querySelector('.da-msg');
  try{
    await apiFetch(`/reservations/${encodeURIComponent(reservationId)}/discount-request/${encodeURIComponent(requestId)}`, { method: 'PATCH', body: JSON.stringify({
      decision, amount: row.querySelector('.dr-amount').value, note: row.querySelector('.dr-note-input').value.trim()
    }) });
  }catch(err){
    msg.textContent = err.message;
    msg.className = 'da-msg is-error';
    return;
  }
  renderDiscountRequests();
  renderAdminReservations();
  refreshUnpaid();
}

/* ---------- Print a contract (Admin) ---------- */
/* ---------- Printing: the company logo on every printed page ---------- */
const PR_LOGO = 'assets/logo.webp';
const prBrand = (sub) => `<div class="pr-brandbox"><img class="pr-logo" src="${PR_LOGO}" alt="Four Ferrets"><div><div class="pr-brand">Four Ferrets</div><div class="pr-sub">${escapeHtml(sub)}</div></div></div>`;
// Print the sheet once its logo has loaded (at most 3 s), so the logo is never missing on paper.
async function prPrintSheet(sheet){
  const imgs = [...sheet.querySelectorAll('img')].filter(i => !i.complete);
  if(imgs.length) await Promise.race([Promise.all(imgs.map(i => new Promise(ok => { i.onload = i.onerror = ok; }))), new Promise(ok => setTimeout(ok, 3000))]);
  document.body.classList.add('is-printing');
  const done = () => { document.body.classList.remove('is-printing'); sheet.innerHTML = ''; window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  window.print();
}

async function printContract(){
  const c = cdCurrent;
  if(!c || !isAdminUser()) return;
  let bookings = [];
  try{ bookings = await apiFetch('/reservations/by-contract/' + encodeURIComponent(c.contractNo)); }catch(err){ bookings = []; }
  const comp = c.computed || {}, cl = c.client || {};
  const v = (x) => (x === undefined || x === null || x === '') ? '—' : escapeHtml(String(x));
  const rows = (pairs) => `<table class="pr-kv"><tbody>${pairs.map(([k, val]) => `<tr><th>${escapeHtml(k)}</th><td>${val}</td></tr>`).join('')}</tbody></table>`;
  const sec = (title, body) => `<section class="pr-sec"><h2>${escapeHtml(title)}</h2>${body}</section>`;
  const yn = (b) => escapeHtml(t(b ? 'ct.yes' : 'ct.no'));
  const flags = Object.entries(c.flags || {}).filter(([, on]) => on).map(([k]) => k).join(', ');

  const parts = [];
  parts.push(sec(t('ct.sec.client'), `<div class="pr-cols">${rows([
    [t('ct.f.name'), v(cl.name)], [t('ct.f.spouse'), v(cl.spouseName)], [t('ct.f.job'), v(cl.job)],
    [t('ct.f.nationality'), v(cl.nationality)], [t('ct.f.idType'), v(cl.idType)], [t('ct.f.idNumber'), v(cl.idNumber)]
  ])}${rows([
    [t('ct.f.phones'), (cl.phones || []).length ? `<span dir="ltr">${cl.phones.map(escapeHtml).join((sep()))}</span>` : '—'],
    [t('ct.f.email'), v(cl.email)], [t('ct.f.address'), v(cl.address)], [t('ct.f.area'), v(cl.area)]
  ])}</div>`));
  parts.push(sec(t('cd.tab.overview'), `<div class="pr-cols">${rows([
    [t('ct.f.contractDate'), fmtDate(c.contractDate)], [t('ct.f.pax'), c.pax ? fmtNum(c.pax) : '—'], [t('ct.f.hotels'), c.hotelsLevel ? '★'.repeat(Math.min(5, c.hotelsLevel)) : '—'],
    [t('ct.f.end'), fmtDate(c.endOfContract)], [t('ct.f.years'), v(c.yearsOfContract)]
  ])}${rows([
    [t('ct.f.office'), v(c.office)], [t('ct.f.csOffice'), v(c.csOffice)], [t('ct.f.owner'), v(c.accountOwner)],
    [t('ct.f.sales'), v(c.team && c.team.sales)]
  ])}</div>`));
  const money = [
    [t('ct.f.type'), v(c.purchaseType ? t('ct.type.' + c.purchaseType) : '')], [t('ct.f.price'), fmtMoney(c.purchasePrice)],
    [t('ct.f.deposit'), fmtMoney(c.deposit)], [t('ct.f.depositCollected'), fmtMoney(c.depositCollected)],
    [t('ct.f.totalPaid'), `<b>${fmtMoney(comp.totalPaid)}</b> (${fmtNum(comp.paidPercent || 0)}%)`]
  ];
  const inst = c.purchaseType === 'installments' ? [
    [t('ct.f.totalInst'), fmtMoney(comp.totalInstallments)],
    [t('ct.f.instCollected'), `${fmtMoney(c.installmentsCollected)} (${fmtNum(c.installmentsPaidCount)} / ${fmtNum(comp.installmentsCount)})`],
    [t('ct.f.discounts'), fmtMoney(c.discounts)], [t('ct.f.balance'), `<b>${fmtMoney(comp.installmentsBalance)}</b>`],
    [t('ct.f.firstDue'), fmtDate(c.firstDueDate)], [t('ct.f.lastDue'), fmtDate(comp.lastDueDate)]
  ] : [];
  const schedule = comp.schedule || [];
  parts.push(sec(t('ct.sec.payments'), `<div class="pr-cols">${rows(money)}${inst.length ? rows(inst) : ''}</div>
    ${schedule.length ? `<h3>${escapeHtml(t('ct.f.schedule'))}</h3>
      <table class="pr-grid"><thead><tr><th>#</th><th>${escapeHtml(t('ct.sched.due'))}</th><th>${escapeHtml(t('ct.sched.amount'))}</th><th>${escapeHtml(t('ct.sched.paid'))}</th><th>${escapeHtml(t('ct.sched.state'))}</th></tr></thead>
      <tbody>${schedule.map(r => `<tr><td>${fmtNum(r.no)}</td><td>${fmtDate(r.dueDate)}</td><td>${fmtMoney(r.amount)}</td><td>${fmtMoney(r.paid)}</td><td>${escapeHtml(t('ct.state.' + r.state))}</td></tr>`).join('')}</tbody></table>` : ''}`));
  parts.push(sec(t('ct.sec.nights'), `<div class="pr-cols">${rows([
    [t('ct.f.nights'), fmtNum(c.nights)], [t('ct.f.nightsUsed'), fmtNum(c.nightsUsed)],
    ...(c.websiteNights ? [[t('ct.f.websiteNights'), fmtNum(c.websiteNights)]] : []),
    [t('ct.f.nightsBalance'), `<b>${fmtNum(comp.nightsBalance)}</b>`], [t('ct.f.reserved'), fmtNum(c.reservedNights)]
  ])}${rows([
    [t('ct.f.umrahCount'), fmtNum(c.umrahCount)], [t('ct.f.umrahStatus'), v(c.umrahStatus ? t('ct.umrah.' + c.umrahStatus) : '')],
    [t('ct.f.lastTrip'), c.lastTrip && (c.lastTrip.no || c.lastTrip.date) ? `${c.lastTrip.no ? '<bdi dir="ltr">#' + escapeHtml(c.lastTrip.no) + ('</bdi>' + sep()) : ''}${fmtDate(c.lastTrip.date)}` : '—'],
    [t('ct.f.active'), yn(c.isActive)], [t('ct.f.flags'), v(flags)]
  ])}</div>`));
  if(c.cancellation) parts.push(sec(t('ct.sec.cancel'), rows([
    [t('ct.f.cancelReason'), v(c.cancellation.reason)], [t('ct.f.cancelPaid'), fmtMoney(c.cancellation.totalPaid)],
    [t('ct.f.cancelFees'), fmtMoney(c.cancellation.fees)], [t('ct.f.refunded'), fmtMoney(c.cancellation.refunded)]
  ])));
  if(c.remarks || c.sheetNotes) parts.push(sec(t('ct.sec.notes'), `${c.remarks ? `<p dir="auto">${escapeHtml(c.remarks)}</p>` : ''}${c.sheetNotes ? `<p dir="auto">${escapeHtml(c.sheetNotes)}</p>` : ''}`));
  if(bookings.length) parts.push(sec(t('cd.tab.bookings'), `<table class="pr-grid"><thead><tr>
      <th>${escapeHtml(t('pr.trip'))}</th><th>${escapeHtml(t('ct.col.status'))}</th><th>${escapeHtml(t('bk.travName'))}</th><th>${escapeHtml(t('bk.totalFees'))}</th><th>${escapeHtml(t('dr.discount'))}</th><th>${escapeHtml(t('pay.due'))}</th><th>${escapeHtml(t('pay.paid'))}</th><th>${escapeHtml(t('pay.remaining'))}</th></tr></thead>
    <tbody>${bookings.map(r => `<tr>
      <td>${escapeHtml(r.destination)}<br><small>${fmtDate(r.start)} ${rarr()} ${fmtDate(r.end)}</small></td>
      <td>${escapeHtml(t('reservation.' + r.status))}</td>
      <td>${(r.travelers || []).map(x => { const ex = travExtras(x).map(k => bookingXInfo(r, k).name); if(x.extraPerson) ex.push(bookingXInfo(r, 'extraPerson').name); return `<bdi>${escapeHtml(x.name)}</bdi>${x.age && x.age !== 'adult' ? ' [' + escapeHtml(t('age.' + x.age)) + ']' : ''}${ex.length ? ' <small>(' + ex.map(escapeHtml).join(', ') + ')</small>' : ''}`; }).join('<br>') || '—'}</td>
      <td class="pr-num">${fmtMoney(r.extrasTotal || 0)}</td><td class="pr-num">${r.discountAmount ? '− ' + fmtMoney(r.discountAmount) : '—'}</td><td class="pr-num">${fmtMoney(extrasMoney(r).due)}</td><td class="pr-num">${fmtMoney(extrasMoney(r).paid)}</td><td class="pr-num"><b>${fmtMoney(extrasMoney(r).remaining)}</b></td>
    </tr>`).join('')}</tbody></table>`));

  const sheet = document.getElementById('printSheet');
  sheet.innerHTML = `
    <header class="pr-head">
      ${prBrand(t('pr.subtitle'))}
      <div class="pr-ids">
        <div>${escapeHtml(t('ct.col.no'))}: <b>${escapeHtml(c.contractNo)}</b></div>
        ${c.ref ? `<div>${escapeHtml(t('ct.refShort'))}: <b>${escapeHtml(c.ref)}</b></div>` : ''}
        <div>${escapeHtml(t('ct.col.status'))}: <b>${escapeHtml(t('ct.status.' + (comp.status || 'active')))}</b></div>
      </div>
    </header>
    <h1 class="pr-name"><bdi>${escapeHtml(cl.name || '—')}</bdi></h1>
    ${parts.join('')}
    <div class="pr-foot">${escapeHtml(t('pr.printedOn').replace('{d}', new Date().toLocaleString(LANG === 'ar' ? 'ar-EG' : 'en-GB')).replace('{u}', '@' + (session.username || 'admin')))}</div>`;
  return prPrintSheet(sheet);
}

/* ---------- Contract payments on the website (deposit, installments) and extensions ----------
   Entered by staff with the "installments" power; added on top of the imported Excel totals. */
let cdPayFormOpen = false, cdExtendOpen = false;

function contractPaymentsHtml(c, comp){
  const pays = (c.payments || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const can = canPower('installments') && comp.status !== 'cancelled';
  const depLeft = Math.max(0, Math.round(((c.deposit || 0) - (comp.depositCollected || 0)) * 100) / 100);
  const instLeft = Math.max(0, comp.installmentsBalance || 0);
  return `
    <div class="cd-block cpay">
      <h5>${ico('card')} ${escapeHtml(t('cpay.title'))}
        ${can && !cdPayFormOpen && (depLeft > 0 || instLeft > 0) ? `<button class="small-btn ct-primary" onclick="cdPayFormOpen = true; renderContractModal()">+ ${escapeHtml(t('cpay.add'))}</button>` : ''}</h5>
      ${cdPayFormOpen ? `
        <form class="pay-form" onsubmit="return saveContractPayment(event, ${jsArg(c.contractNo)})">
          <label>${escapeHtml(t('cpay.kind'))}<select name="kind" onchange="this.form.amount.max = this.value === 'deposit' ? ${depLeft} : ${instLeft}; this.form.querySelector('.pay-all').dataset.left = this.value === 'deposit' ? ${depLeft} : ${instLeft}">
            ${instLeft > 0 ? `<option value="installment">${escapeHtml(t('cpay.k.installment'))} (${escapeHtml(t('pay.remaining'))} ${Math.round(instLeft)})</option>` : ''}
            ${depLeft > 0 ? `<option value="deposit">${escapeHtml(t('cpay.k.deposit'))} (${escapeHtml(t('pay.remaining'))} ${Math.round(depLeft)})</option>` : ''}</select></label>
          <label>${escapeHtml(t('pay.amount'))}<span class="ep-input"><input type="number" name="amount" min="0.01" max="${instLeft > 0 ? instLeft : depLeft}" step="any" inputmode="decimal" required><span class="ep-cur">${escapeHtml(t('ct.currency'))}</span></span>
            <button type="button" class="pay-all" data-left="${instLeft > 0 ? instLeft : depLeft}" onclick="this.form.amount.value = this.dataset.left">${escapeHtml(t('cpay.allLeft'))}</button></label>
          <label>${escapeHtml(t('pay.date'))}<input type="date" name="date" value="${new Date().toLocaleDateString('en-CA')}" max="${new Date().toLocaleDateString('en-CA')}" required></label>
          <label>${escapeHtml(t('pay.method'))}<select name="method">${ddOptionsHtml('payMethod')}</select></label>
          <label>${escapeHtml(t('pay.receipt'))}<input type="text" name="receiptNo" maxlength="40" dir="ltr"></label>
          <label class="pay-note">${escapeHtml(t('pay.note'))}<input type="text" name="note" maxlength="300"></label>
          <div class="ct-form-actions"><button type="submit" class="btn btn-primary">${escapeHtml(t('pay.save'))}</button>
            <button type="button" class="btn btn-ghost" onclick="cdPayFormOpen = false; renderContractModal()">${escapeHtml(t('ct.cancelEdit'))}</button>
            <span class="da-msg" id="cpayMsg"></span></div>
        </form>` : ''}
      ${pays.length ? `
        <table class="pay-list">
          <thead><tr><th>${escapeHtml(t('pay.date'))}</th><th>${escapeHtml(t('cpay.kind'))}</th><th class="num">${escapeHtml(t('pay.amount'))}</th><th>${escapeHtml(t('pay.method'))}</th><th>${escapeHtml(t('pay.receipt'))}</th><th>${escapeHtml(t('pay.by'))}</th><th></th></tr></thead>
          <tbody>${pays.map(p => `<tr>
            <td>${fmtDate(p.date)}</td><td>${escapeHtml(t('cpay.k.' + p.kind))}</td><td class="num"><b>${fmtMoney(p.amount)}</b></td>
            <td>${escapeHtml(t('pay.m.' + (p.method || 'cash')))}</td><td class="mono">${escapeHtml(p.receiptNo || '—')}</td><td class="ct-muted">${atUser(p.recordedBy || '')}</td>
            <td class="pay-acts"><button class="pay-print" title="${escapeAttr(t('rc.print'))}" onclick='printContractReceipt(${jsArg(c.contractNo)}, ${jsArg(p._id)})'>${ico('receipt')}</button>
              ${canPower('deletePayments') && p.kind !== 'extension' ? `<button class="pay-del" title="${escapeAttr(t('pay.delete'))}" onclick="deleteContractPayment(${jsArg(c.contractNo)}, ${jsArg(p._id)})">×</button>` : ''}</td>
          </tr>`).join('')}</tbody>
        </table>` : `<p class="cd-meta" style="margin:0;">${escapeHtml(t('cpay.none'))}</p>`}
    </div>`;
}

async function saveContractPayment(e, contractNo){
  e.preventDefault();
  const f = e.target;
  const msg = document.getElementById('cpayMsg');
  try{
    await apiFetch('/contracts/' + encodeURIComponent(contractNo) + '/payments', { method: 'POST', body: JSON.stringify({
      kind: f.kind.value, amount: Number(f.amount.value), date: f.date.value, method: f.method.value, receiptNo: f.receiptNo.value.trim(), note: f.note.value.trim()
    }) });
    cdPayFormOpen = false;
    await renderContractModal();
    renderContractTable();
  }catch(err){ msg.textContent = err.message; msg.className = 'da-msg is-error'; }
  return false;
}

async function deleteContractPayment(contractNo, id){
  if(!await ffConfirm(t('pay.deleteConfirm'))) return;
  try{ await apiFetch(`/contracts/${encodeURIComponent(contractNo)}/payments/${encodeURIComponent(id)}`, { method: 'DELETE' }); }
  catch(err){ alert(err.message); return; }
  await renderContractModal();
  renderContractTable();
}

// Extending the contract: new end date + the extension fee (old system: the contract is extended or it stays ended).
function contractExtendHtml(c, comp){
  const can = canPower('installments') && comp.status !== 'cancelled';
  const exts = c.extensions || [];
  if(!can && !exts.length) return '';
  const base = c.endOfContract && c.endOfContract > new Date().toLocaleDateString('en-CA') ? c.endOfContract : new Date().toLocaleDateString('en-CA');
  const nextYear = (() => { const d = new Date(base + 'T00:00:00'); d.setFullYear(d.getFullYear() + 1); return d.toLocaleDateString('en-CA'); })();
  return `
    <div class="cd-block cext">
      <h5>${ico('calendar')} ${escapeHtml(t('cext.title'))}
        ${can && !cdExtendOpen ? `<button class="small-btn ct-primary" onclick="cdExtendOpen = true; renderContractModal()">${escapeHtml(t('cext.btn'))}</button>` : ''}</h5>
      ${cdExtendOpen ? `
        <form class="pay-form" onsubmit="return saveContractExtension(event, ${jsArg(c.contractNo)})">
          <label>${escapeHtml(t('cext.newEnd'))}<input type="date" name="newEnd" value="${nextYear}" min="${escapeAttr(c.endOfContract || '')}" required></label>
          <label>${escapeHtml(t('cext.fee'))}<span class="ep-input"><input type="number" name="fee" min="0" step="any" inputmode="decimal" required><span class="ep-cur">${escapeHtml(t('ct.currency'))}</span></span></label>
          <label>${escapeHtml(t('pay.date'))}<input type="date" name="date" value="${new Date().toLocaleDateString('en-CA')}" max="${new Date().toLocaleDateString('en-CA')}"></label>
          <label>${escapeHtml(t('pay.method'))}<select name="method">${ddOptionsHtml('payMethod')}</select></label>
          <label>${escapeHtml(t('pay.receipt'))}<input type="text" name="receiptNo" maxlength="40" dir="ltr"></label>
          <label class="pay-note">${escapeHtml(t('pay.note'))}<input type="text" name="note" maxlength="300"></label>
          <div class="ct-form-actions"><button type="submit" class="btn btn-primary">${escapeHtml(t('cext.save'))}</button>
            <button type="button" class="btn btn-ghost" onclick="cdExtendOpen = false; renderContractModal()">${escapeHtml(t('ct.cancelEdit'))}</button>
            <span class="da-msg" id="cextMsg"></span></div>
        </form>` : ''}
      ${exts.length ? `<table class="pay-list"><thead><tr><th>${escapeHtml(t('cext.from'))}</th><th>${escapeHtml(t('cext.to'))}</th><th class="num">${escapeHtml(t('cext.fee'))}</th><th>${escapeHtml(t('pay.by'))}</th></tr></thead>
        <tbody>${exts.map(x => `<tr><td>${fmtDate(x.fromEnd)}</td><td><b>${fmtDate(x.toEnd)}</b></td><td class="num">${fmtMoney(x.fee || 0)}</td><td class="ct-muted">${atUser(x.by || '')}</td></tr>`).join('')}</tbody></table>
        ${canPower('deletePayments') ? `<button class="small-btn" onclick="undoContractExtension(${jsArg(c.contractNo)})">↩ ${escapeHtml(t('cext.undo'))}</button>` : ''}` : `<p class="cd-meta" style="margin:0;">${escapeHtml(t('cext.none'))}</p>`}
    </div>`;
}

async function saveContractExtension(e, contractNo){
  e.preventDefault();
  const f = e.target;
  const msg = document.getElementById('cextMsg');
  try{
    await apiFetch('/contracts/' + encodeURIComponent(contractNo) + '/extend', { method: 'POST', body: JSON.stringify({
      newEnd: f.newEnd.value, fee: Number(f.fee.value), date: f.date.value, method: f.method.value, receiptNo: f.receiptNo.value.trim(), note: f.note.value.trim()
    }) });
    cdExtendOpen = false;
    await renderContractModal();
    renderContractTable();
  }catch(err){ msg.textContent = err.message; msg.className = 'da-msg is-error'; }
  return false;
}

async function undoContractExtension(contractNo){
  if(!await ffConfirm(t('cext.undoConfirm'))) return;
  try{ await apiFetch('/contracts/' + encodeURIComponent(contractNo) + '/extend', { method: 'DELETE' }); }
  catch(err){ alert(err.message); return; }
  await renderContractModal();
  renderContractTable();
}

/* ---------- Printed receipts ---------- */
// One receipt page: company, receipt no., who paid, for what, how much, how, and who received it.
function printReceipt(r){
  const sheet = document.getElementById('printSheet');
  const line = (label, value) => value ? `<tr><th>${escapeHtml(label)}</th><td>${value}</td></tr>` : '';
  sheet.innerHTML = `
    <div class="rc">
      <header class="pr-head">
        ${prBrand(t('rc.title'))}
        <div class="pr-ids"><div>${escapeHtml(t('pay.receipt'))}: <b>${escapeHtml(r.receiptNo || '—')}</b></div><div>${escapeHtml(t('pay.date'))}: <b>${fmtDate(r.date)}</b></div></div>
      </header>
      <div class="rc-amount">${fmtMoney(r.amount)}</div>
      <table class="pr-kv rc-kv">
        ${line(t('rc.from'), `<bdi>${escapeHtml(r.client || '—')}</bdi>`)}
        ${line(t('ct.col.no'), r.contractNo ? escapeHtml(r.contractNo) : '')}
        ${line(t('rc.for'), escapeHtml(r.forWhat || ''))}
        ${line(t('pay.method'), escapeHtml(t('pay.m.' + (r.method || 'cash'))))}
        ${line(t('rc.left'), r.remaining !== undefined && r.remaining !== null ? fmtMoney(r.remaining) : '')}
        ${line(t('rc.by'), r.recordedBy ? '@' + escapeHtml(r.recordedBy) : '')}
      </table>
      <div class="rc-sign"><span>${escapeHtml(t('rc.signReceiver'))}</span><span>${escapeHtml(t('rc.signClient'))}</span></div>
      <div class="pr-foot">${escapeHtml(t('pr.printedOn').replace('{d}', new Date().toLocaleString(LANG === 'ar' ? 'ar-EG' : 'en-GB')).replace('{u}', '@' + (session.username || '')))}</div>
    </div>`;
  return prPrintSheet(sheet);
}

function printContractReceipt(contractNo, paymentId){
  const c = cdCurrent;
  const p = c && (c.payments || []).find(x => x._id === paymentId);
  if(!p) return;
  printReceipt({ receiptNo: p.receiptNo, date: p.date, amount: p.amount, method: p.method, recordedBy: p.recordedBy,
    client: c.client && c.client.name, contractNo, forWhat: t('cpay.k.' + p.kind) + (p.note ? ' — ' + p.note : ''),
    remaining: p.kind === 'installment' ? (c.computed || {}).installmentsBalance : undefined });
}

function printBookingReceipt(reservationId, paymentId){
  const r = (cdBookings || []).find(x => x._id === reservationId);
  const p = r && (r.extraPayments || []).find(x => x._id === paymentId);
  if(!p) return;
  printReceipt({ receiptNo: p.receiptNo, date: p.date, amount: p.amount, method: p.method, recordedBy: p.recordedBy,
    client: r.clientName, contractNo: r.contractNo, forWhat: `${t('rc.forExtras')} — ${r.destination} ${fmtDate(r.start)}`, remaining: extrasMoney(r).remaining });
}

function printHajjReceipt(appId, paymentId){
  const a = ((hjState.data && hjState.data.rows) || []).find(x => x._id === appId);
  const p = a && (a.payments || []).find(x => x._id === paymentId);
  if(!p) return;
  printReceipt({ receiptNo: p.receiptNo, date: p.date, amount: p.amount, method: p.method, recordedBy: p.recordedBy,
    client: a.applicants[0] && a.applicants[0].name, contractNo: a.contractNo, forWhat: `${t('rc.forHajj')} ${a.seasonYear || ''} — ${a.appNo}${sep()}${hjPkgName(a.packageName)}`, remaining: a.remaining });
}

/* ---------- contract window animations ---------- */
const cdReduceMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function cdMoveInk(){
  const nav = document.querySelector('#contractModalBody .cd-tabs');
  const active = nav && nav.querySelector('.cd-tab.is-active');
  const ink = nav && nav.querySelector('.cd-tab-ink');
  if(!active || !ink) return;
  ink.style.width = active.offsetWidth + 'px';
  ink.style.transform = `translateX(${active.offsetLeft}px)`;
  // Keep the active tab in view when the tab bar scrolls (phones).
  const l = active.offsetLeft, r = l + active.offsetWidth;
  if(l < nav.scrollLeft || r > nav.scrollLeft + nav.clientWidth) nav.scrollTo({ left: l - 16, behavior: cdReduceMotion() ? 'auto' : 'smooth' });
}

// Numbers count up, the ring and progress bar fill, rows slide in.
function cdAnimatePanel(panel){
  if(!panel) return;
  const bar = panel.querySelector('.ct-progress span[data-w]');
  if(bar) requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = bar.dataset.w + '%'; }));
  if(!window.gsap || cdReduceMotion()) return;
  gsap.fromTo(panel.querySelectorAll('.cd-block, .cd-note, .cd-alert, .cd-account, .cd-meta'),
    { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, stagger: 0.06, ease: 'power3.out', clearProps: 'transform,opacity' });
  const rows = panel.querySelectorAll('.cd-schedule tbody tr');
  if(rows.length) gsap.fromTo([...rows].slice(0, 40), { x: document.documentElement.dir === 'rtl' ? -12 : 12, opacity: 0 },
    { x: 0, opacity: 1, duration: 0.35, stagger: 0.025, ease: 'power2.out', delay: 0.15, clearProps: 'transform,opacity' });
}

function cdAnimateIn(){
  const root = document.querySelector('#contractModalBody .cd');
  if(!root) return;
  requestAnimationFrame(cdMoveInk);
  const ring = root.querySelector('.cd-ring-fg');
  const reduce = cdReduceMotion();
  if(window.gsap && !reduce){
    gsap.fromTo(root.querySelectorAll('.cd-anim'), { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, stagger: 0.07, ease: 'power3.out', clearProps: 'transform,opacity' });
    gsap.fromTo(root.querySelectorAll('.cd-tile'), { y: 18, opacity: 0, scale: 0.97 }, { y: 0, opacity: 1, scale: 1, duration: 0.5, stagger: 0.07, delay: 0.12, ease: 'back.out(1.6)', clearProps: 'transform,opacity' });
    if(ring){
      const target = 113.1 * (1 - Number(ring.dataset.pct) / 100);
      gsap.fromTo(ring, { strokeDashoffset: 113.1 }, { strokeDashoffset: target, duration: 1.2, delay: 0.25, ease: 'power2.out' });
    }
    root.querySelectorAll('.cd-count').forEach(el => {
      const to = Number(el.dataset.to) || 0, kind = el.dataset.kind;
      const fmt = (v) => kind === 'money' ? fmtMoney(Math.round(v)) : kind === 'pct' ? fmtNum(Math.round(v * 10) / 10) + '%' : fmtNum(Math.round(v));
      const o = { v: 0 };
      gsap.to(o, { v: to, duration: 1.1, delay: 0.25, ease: 'power2.out', onUpdate: () => { el.innerHTML = fmt(o.v); }, onComplete: () => { el.innerHTML = fmt(to); } });
    });
  }
  cdAnimatePanel(root.querySelector('.cd-panel.is-active'));
}

function switchContractTab(id){
  const root = document.querySelector('#contractModalBody .cd');
  if(!root || id === cdTab) return;
  const tabsEls = [...root.querySelectorAll('.cd-tab')];
  const from = tabsEls.findIndex(b => b.dataset.tab === cdTab), to = tabsEls.findIndex(b => b.dataset.tab === id);
  cdTab = id;
  tabsEls.forEach(b => { const on = b.dataset.tab === id; b.classList.toggle('is-active', on); b.setAttribute('aria-selected', on); });
  root.querySelectorAll('.cd-panel').forEach(p => p.classList.toggle('is-active', p.dataset.tab === id));
  cdMoveInk();
  const panel = root.querySelector('.cd-panel.is-active');
  if(window.gsap && !cdReduceMotion()){
    // Slide in from the side of the tab we're moving toward (mirrored for Arabic).
    const dir = (to > from ? 1 : -1) * (document.documentElement.dir === 'rtl' ? -1 : 1);
    gsap.fromTo(panel, { x: 24 * dir, opacity: 0 }, { x: 0, opacity: 1, duration: 0.35, ease: 'power3.out', clearProps: 'transform,opacity' });
  }
  cdAnimatePanel(panel);
}
window.addEventListener('resize', () => { if(document.querySelector('#contractModalBody .cd')) cdMoveInk(); });

async function setContractLink(contractNo, username){
  if(!username && !await ffConfirm(t('ct.unlinkConfirm'))) return;
  try{
    await apiFetch('/contracts/' + encodeURIComponent(contractNo) + '/link', { method:'POST', body: JSON.stringify({ username }) });
  }catch(err){ alert(err.message); return; }
  await renderContractModal();
  renderContractTable();
  renderContractSummary();
  if(adminActiveClient) renderAdminClientDetail(adminActiveClient);
}

// Admin: stop or allow new bookings on a contract (old system's "MustBeBlocked").
async function toggleContractBlock(contractNo, on){
  let reason = '';
  if(on){
    reason = (await ffPrompt(t('blk.reasonPrompt')) || '').trim();
    if(!reason) return;
  } else if(!await ffConfirm(t('blk.unblockConfirm'))) return;
  try{ await apiFetch('/contracts/' + encodeURIComponent(contractNo) + '/block', on ? { method: 'POST', body: JSON.stringify({ reason }) } : { method: 'DELETE' }); }
  catch(err){ alert(err.message); return; }
  await renderContractModal();
  renderContractTable();
}
// Admin: archive a contract (kept, but hidden from the list unless searched for) or bring it back.
async function toggleContractArchive(contractNo, on){
  if(!await ffConfirm(t(on ? 'arc.confirm' : 'arc.restoreConfirm'))) return;
  try{ await apiFetch('/contracts/' + encodeURIComponent(contractNo) + '/archive', { method: on ? 'POST' : 'DELETE' }); }
  catch(err){ alert(err.message); return; }
  await renderContractModal();
  renderContractTable();
}

function startContractEdit(){ if(!canQuickEdit()) return; ctEditing = true; loadCollectors().then(refreshCollectorSelects); renderContractModal(); }
function cancelContractEdit(){ ctEditing = false; renderContractModal(); }

function renderContractEditForm(c){
  const cl = c.client || {};
  const input = (id, label, value, type='text', extra='') => `
    <div class="field"><label>${escapeHtml(label)}</label><input type="${type}" id="${id}" value="${escapeAttr(value ?? '')}" ${extra}></div>`;
  return `
    <h3>${escapeHtml(t('ct.edit'))}${sep()}${escapeHtml(localizeNumber(c.contractNo))}</h3>
    <form onsubmit="return saveContractEdit(event, ${jsArg(c.contractNo)})">
      <div class="form-grid">
        ${input('ce-name', t('ct.f.name'), cl.name, 'text', 'dir="auto" required')}
        ${input('ce-phones', t('ct.f.phones'), (cl.phones || []).join(', '), 'text', `dir="ltr" placeholder="${escapeAttr(t('ct.phonesHint'))}"`)}
        ${input('ce-address', t('ct.f.address'), cl.address, 'text', 'dir="auto"')}
        ${input('ce-area', t('ct.f.area'), cl.area, 'text', 'dir="auto"')}
        ${input('ce-end', t('ct.f.end'), c.endOfContract, 'date')}
        ${input('ce-office', t('ct.f.office'), c.office, 'text', 'dir="auto"')}
        <div class="field"><label>${escapeHtml(t('ct.f.collector'))}</label>
          <select id="ce-collector" class="coll-select">${collectorOptionsHtml(c.team && c.team.collector)}</select></div>
        ${input('ce-depcol', t('ct.f.depositCollected'), c.depositCollected, 'number', 'min="0" step="any"')}
        ${input('ce-instcol', t('ct.f.instCollected'), c.installmentsCollected, 'number', 'min="0" step="any"')}
        ${input('ce-paidcount', t('ct.f.paidCount'), c.installmentsPaidCount, 'number', 'min="0" step="1"')}
        ${input('ce-discounts', t('ct.f.discounts'), c.discounts, 'number', 'min="0" step="any"')}
        ${input('ce-nightsused', t('ct.f.nightsUsed'), c.nightsUsed, 'number', 'step="1"')}
        ${input('ce-reserved', t('ct.f.reserved'), c.reservedNights, 'number', 'min="0" step="1"')}
        ${input('ce-hajjtype', t('ct.f.hajjType'), c.hajjType, 'text', 'maxlength="60"')}
        <div class="field"><label>${escapeHtml(t('ct.f.umrahStatus'))}</label>
          <select id="ce-umrah">
            <option value="" ${!c.umrahStatus ? 'selected' : ''}>—</option>
            <option value="booked" ${c.umrahStatus === 'booked' ? 'selected' : ''}>${escapeHtml(t('ct.umrah.booked'))}</option>
            <option value="used" ${c.umrahStatus === 'used' ? 'selected' : ''}>${escapeHtml(t('ct.umrah.used'))}</option>
          </select>
        </div>
      </div>
      <div class="field"><label>${escapeHtml(t('ct.f.remarks'))}</label><textarea id="ce-remarks" rows="2" dir="auto">${escapeHtml(c.remarks || '')}</textarea></div>
      <div class="field"><label>${escapeHtml(t('ct.f.sheetNotes'))}</label><textarea id="ce-notes" rows="2" dir="auto">${escapeHtml(c.sheetNotes || '')}</textarea></div>
      <div class="ct-check-row">
        <label class="ct-check"><input type="checkbox" id="ce-active" ${c.isActive ? 'checked' : ''}> ${escapeHtml(t('ct.f.active'))}</label>
        <label class="ct-check"><input type="checkbox" id="ce-cxl" ${c.flags && c.flags.CXL ? 'checked' : ''}> ${escapeHtml(t('ct.f.markCancelled'))}</label>
      </div>
      <p class="role-note">${escapeHtml(t('ct.importOverwrites'))}</p>
      <div class="ct-form-actions">
        <button type="submit" class="btn btn-primary">${escapeHtml(t('ct.save'))}</button>
        <button type="button" class="btn btn-ghost" onclick="cancelContractEdit()">${escapeHtml(t('ct.cancelEdit'))}</button>
      </div>
      <div class="auth-error" id="ceError"></div>
    </form>`;
}

async function saveContractEdit(e, contractNo){
  e.preventDefault();
  const v = (id) => document.getElementById(id).value.trim();
  const body = {
    'client.name': v('ce-name'),
    'client.phones': v('ce-phones'),
    'client.address': v('ce-address'),
    'client.area': v('ce-area'),
    endOfContract: v('ce-end'),
    office: v('ce-office'),
    'team.collector': v('ce-collector'),
    depositCollected: v('ce-depcol'),
    installmentsCollected: v('ce-instcol'),
    installmentsPaidCount: v('ce-paidcount'),
    discounts: v('ce-discounts'),
    nightsUsed: v('ce-nightsused'),
    reservedNights: v('ce-reserved'),
    hajjType: v('ce-hajjtype'),
    umrahStatus: document.getElementById('ce-umrah').value,
    remarks: v('ce-remarks'),
    sheetNotes: v('ce-notes'),
    isActive: document.getElementById('ce-active').checked,
    'flags.CXL': document.getElementById('ce-cxl').checked
  };
  try{
    await apiFetch('/contracts/' + encodeURIComponent(contractNo), { method:'PUT', body: JSON.stringify(body) });
  }catch(err){
    document.getElementById('ceError').textContent = err.message;
    return false;
  }
  ctEditing = false;
  await renderContractModal();
  renderContractTable();
  renderContractSummary();
  return false;
}

/* ---------- import / export ---------- */
function openImportModal(){
  document.getElementById('importFile').value = '';
  document.getElementById('importPreview').innerHTML = '';
  openModal('importModal');
}

function renderImportReport(r, isPreview){
  const stat = (label, n, cls='') => `<div class="ct-stat ct-stat-small ${cls}"><span class="ct-stat-label">${escapeHtml(label)}</span><b>${fmtNum(n)}</b></div>`;
  const nothing = !r.toCreate.length && !r.toUpdate.length;
  return `
    ${isPreview ? '' : `<p class="ct-done">${escapeHtml(t('imp.done'))}</p>`}
    <div class="ct-summary ct-summary-small">
      ${stat(t('imp.toCreate'), r.toCreate.length)}
      ${stat(t('imp.toUpdate'), r.toUpdate.length)}
      ${stat(t('imp.unchanged'), r.unchanged)}
      ${stat(t('imp.skipped'), r.skipped.length)}
      ${stat(t('imp.warnings'), r.warnings.length, r.warnings.length ? 'ct-stat-warn' : '')}
    </div>
    ${r.warnings.length ? `
      <h4 class="ct-imp-h">${escapeHtml(t('imp.warnings'))}</h4>
      <div class="ct-table-wrap" data-lenis-prevent><table class="ct-table ct-table-compact">
        <thead><tr><th>${escapeHtml(t('imp.row'))}</th><th>${escapeHtml(t('ct.col.no'))}</th><th>${escapeHtml(t('imp.message'))}</th></tr></thead>
        <tbody>${r.warnings.map(w => `<tr><td class="mono">${fmtNum(w.row)}</td><td class="mono">${escapeHtml(w.contractNo || '—')}</td><td dir="ltr" style="text-align:start;">${escapeHtml(w.message)}</td></tr>`).join('')}</tbody>
      </table></div>` : ''}
    ${r.skipped.length ? `
      <h4 class="ct-imp-h">${escapeHtml(t('imp.skipped'))}</h4>
      <ul class="ct-imp-list">${r.skipped.map(s => `<li>${escapeHtml(t('imp.row'))} ${fmtNum(s.row)}${s.contractNo ? ' (' + escapeHtml(s.contractNo) + ')' : ''}: <span dir="ltr">${escapeHtml(s.reason)}</span></li>`).join('')}</ul>` : ''}
    ${r.toUpdate.length ? `
      <h4 class="ct-imp-h">${escapeHtml(t('imp.toUpdate'))}</h4>
      <ul class="ct-imp-list">${r.toUpdate.map(u => `<li><span class="mono">${escapeHtml(u.contractNo)}</span>: <span dir="ltr">${escapeHtml(u.fields.join(', '))}</span></li>`).join('')}</ul>` : ''}
    ${isPreview ? `
      <div class="ct-form-actions">
        ${nothing
          ? `<p class="role-note" style="margin:0;">${escapeHtml(t('imp.nothing'))}</p>`
          : `<button class="btn btn-primary" id="importConfirmBtn" onclick="runImport()">${escapeHtml(t('imp.confirm'))}</button>`}
      </div>` : ''}`;
}

async function uploadImport(dryRun){
  const file = document.getElementById('importFile').files[0];
  if(!file) throw new Error(t('imp.pick'));
  const fd = new FormData();
  fd.append('file', file);
  return apiFetch('/contracts/import' + (dryRun ? '?dryRun=true' : ''), { method:'POST', body: fd });
}

async function previewImport(){
  const box = document.getElementById('importPreview');
  box.innerHTML = `<p class="empty-state">${escapeHtml(t('imp.reading'))}</p>`;
  try{
    const report = await uploadImport(true);
    box.innerHTML = renderImportReport(report, true);
  }catch(err){
    box.innerHTML = `<p class="auth-error">${escapeHtml(err.message)}</p>`;
  }
}

async function runImport(){
  const btn = document.getElementById('importConfirmBtn');
  if(btn){ btn.disabled = true; btn.textContent = t('imp.importing'); }
  const box = document.getElementById('importPreview');
  try{
    const report = await uploadImport(false);
    box.innerHTML = renderImportReport(report, false);
    document.getElementById('importFile').value = '';
    renderAdminContracts();
  }catch(err){
    if(btn){ btn.disabled = false; btn.textContent = t('imp.confirm'); }
    box.insertAdjacentHTML('beforeend', `<p class="auth-error">${escapeHtml(err.message)}</p>`);
  }
}

async function exportContracts(){
  try{
    const res = await fetch(API_BASE + '/contracts/export', { credentials: 'include', headers: apiAuthHeaders() });
    if(!res.ok){
      let msg = 'Export failed (' + res.status + ')';
      try{ msg = (await res.json()).error || msg; }catch(e){}
      throw new Error(msg);
    }
    const blob = await res.blob();
    const name = ((res.headers.get('Content-Disposition') || '').match(/filename="([^"]+)"/) || [])[1] || 'contracts.xlsx';
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }catch(err){ alert(err.message); }
}

/* ---------- Admin: logins for all clients + Excel list of usernames and temporary passwords ---------- */
let blRunning = false;
function openBulkLogins(){
  const body = document.getElementById('loginsBody');
  body.innerHTML = `
    <h3>${ico('key')} ${escapeHtml(t('bl.title'))}</h3>
    <p class="role-note">${escapeHtml(t('bl.hint'))}</p>
    <ul class="bl-list"><li>${escapeHtml(t('bl.p1'))}</li><li>${escapeHtml(t('bl.p2'))}</li><li>${escapeHtml(t('bl.p3'))}</li></ul>
    <label class="bl-check"><input type="checkbox" id="blReset"> ${escapeHtml(t('bl.reset'))}</label>
    <p class="bl-warn">${ico('alert')} ${escapeHtml(t('bl.warn'))}</p>
    <div class="ct-form-actions"><button type="button" class="btn btn-primary" id="blStart" onclick="startBulkLogins()">${escapeHtml(t('bl.start'))}</button>
      <button type="button" class="btn btn-ghost" onclick="closeModal('loginsModal')">${escapeHtml(t('ct.cancelEdit'))}</button></div>
    <div id="blProgress"></div>`;
  openModal('loginsModal');
}
async function startBulkLogins(){
  if(!await ffConfirm(t('bl.confirm'))) return;
  const box = document.getElementById('blProgress');
  document.getElementById('blStart').disabled = true;
  let job;
  try{ job = await apiFetch('/contracts/logins/bulk', { method: 'POST', body: JSON.stringify({ resetUnused: document.getElementById('blReset').checked }) }); }
  catch(err){ box.innerHTML = `<p class="auth-error">${escapeHtml(err.message)}</p>`; document.getElementById('blStart').disabled = false; return; }
  blRunning = true;
  const tick = async () => {
    let s;
    try{ s = await apiFetch('/contracts/logins/bulk/' + job.jobId); }catch(err){ blRunning = false; box.innerHTML = `<p class="auth-error">${escapeHtml(err.message)}</p>`; return; }
    const pct = s.total ? Math.round(s.done / s.total * 100) : 0;
    if(!s.finished){
      box.innerHTML = `<p>${escapeHtml(t('bl.working'))} ${localizeNumber(s.done)} / ${localizeNumber(s.total || '…')}</p><div class="ct-progress"><span style="width:${pct}%"></span></div>`;
      setTimeout(tick, 1000); return;
    }
    blRunning = false;
    if(s.error){ box.innerHTML = `<p class="auth-error">${escapeHtml(s.error)}</p>`; return; }
    box.innerHTML = `<div class="lg-result"><b>✓ ${escapeHtml(t('bl.done').replace('{a}', localizeNumber(s.accounts)).replace('{n}', localizeNumber(s.created)).replace('{r}', localizeNumber(s.reset)))}</b>
      <div class="ct-form-actions" style="margin-top:10px;"><button type="button" class="btn btn-primary" onclick="downloadBulkLogins('${job.jobId}')">⬇ ${escapeHtml(t('bl.download'))}</button></div>
      <p class="role-note" style="margin:6px 0 0;">${escapeHtml(t('bl.keep'))}</p></div>`;
    downloadBulkLogins(job.jobId);
  };
  tick();
}
async function downloadBulkLogins(id){
  try{
    const res = await fetch(API_BASE + '/contracts/logins/bulk/' + encodeURIComponent(id) + '/file', { credentials: 'include', headers: apiAuthHeaders() });
    if(!res.ok){ let msg = 'Download failed (' + res.status + ')'; try{ msg = (await res.json()).error || msg; }catch(e){} throw new Error(msg); }
    const blob = await res.blob();
    const name = ((res.headers.get('Content-Disposition') || '').match(/filename="([^"]+)"/) || [])[1] || 'client-logins.xlsx';
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }catch(err){ alert(err.message); }
}

/* ---------- new / edit contract form (Admin + HR) ---------- */
let ncDirty = false;
let ncEditingNo = null; // contract number when the form is editing, null when adding

// Same rule as the server and the company sheet.
function addMonthsStr(dateStr, months){
  const [y, m, d] = dateStr.split('-').map(Number);
  const total = (m - 1) + months;
  const year = y + Math.floor(total / 12), month = ((total % 12) + 12) % 12;
  const day = Math.min(d, new Date(Date.UTC(year, month + 1, 0)).getUTCDate());
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
function minusOneDayStr(dateStr){
  const d = new Date(dateStr + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

function openNewContract(){
  if(!canCreateContracts()) return;
  ncDirty = false;
  ncSame = { key: '', list: [], link: '', chosen: false };
  ncEditingNo = null;
  document.getElementById('newContractBody').innerHTML = renderNewContractForm();
  loadCollectors().then(refreshCollectorSelects);
  openModal('newContractModal');
  ncUpdatePurchaseType();
  ncRecalc();
  setTimeout(() => { const el = document.querySelector('#newContractForm [data-path="contractNo"]'); if(el) el.focus(); }, 80);
  // New Ref = the largest Ref + 1 (given again when saving, in case someone saved in between).
  apiFetch('/contracts/next-ref').then(({ ref }) => {
    const el = ncInput('ref');
    if(!el || ncEditingNo || el.value) return;
    el.value = ref;
    el.dataset.auto = '1';
    el.addEventListener('input', () => { delete el.dataset.auto; }, { once:true });
  }).catch(() => {});
}

// Same form, filled in with an existing contract (HR: only contracts they added).
async function openEditContractForm(contractNo){
  let c;
  try{ c = await apiFetch('/contracts/' + encodeURIComponent(contractNo)); }
  catch(err){ alert(err.message); return; }
  if(!c.permissions || !c.permissions.fullEdit){ alert(t('ct.form.notYours')); return; }
  ncDirty = false;
  ncEditingNo = c.contractNo;
  closeModal('contractModal');
  document.getElementById('newContractBody').innerHTML = renderNewContractForm(c);
  ncFill(c);
  loadCollectors().then(refreshCollectorSelects);
  openModal('newContractModal');
  ncUpdatePurchaseType();
  ncRecalc();
}

// Put an existing contract's values into the form.
function ncFill(c){
  const get = (path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), c);
  document.querySelectorAll('#newContractForm [data-path]').forEach(el => {
    const v = get(el.dataset.path);
    if(v === undefined || v === null) return;
    el.value = String(v);
  });
  const contractNoEl = ncInput('contractNo');
  contractNoEl.readOnly = true;
  // Older contracts have no gift number saved: show what they can bring (3).
  if(c.giftsAllowed == null){ const g = ncInput('giftsAllowed'); if(g) g.value = String(c.giftsLimit ?? 3); }
  // Keep the saved end date and Umrah count instead of recalculating them.
  ['endOfContract', 'umrahCount'].forEach(p => { const el = ncInput(p); if(el.value) el.dataset.touched = '1'; });
  const rows = document.getElementById('ncPlanRows');
  rows.innerHTML = (c.installmentPlan || []).map(p => ncPlanRowHtml(p.count, p.amount)).join('');
}

async function closeNewContract(){
  if(ncDirty && !await ffConfirm(t('ct.form.discard'))) return;
  ncDirty = false;
  const wasEditing = ncEditingNo;
  ncEditingNo = null;
  closeModal('newContractModal');
  if(wasEditing) openContract(wasEditing); // back to the contract's details
}

function renderNewContractForm(editing){
  const req = ' <span class="nc-req">*</span>';
  const field = (path, label, { type='text', required=false, attrs='', hint='', list='', full=false } = {}) => `
    <div class="field ${full ? 'nc-full' : ''}" data-field="${path}">
      <label>${escapeHtml(label)}${required ? req : ''}</label>
      <input type="${type}" data-path="${path}" ${type === 'tel' || type === 'email' ? 'dir="ltr"' : ''} ${required ? 'required' : ''} ${list ? `list="${list}"` : ''} ${attrs}>
      ${hint ? `<div class="role-note nc-hint">${escapeHtml(hint)}</div>` : ''}
      <div class="nc-err"></div>
    </div>`;
  const select = (path, label, options, { required=false, attrs='' } = {}) => `
    <div class="field" data-field="${path}">
      <label>${escapeHtml(label)}${required ? req : ''}</label>
      <select data-path="${path}" ${required ? 'required' : ''} ${attrs}>${options.map(([v, l]) => `<option value="${escapeAttr(v)}">${escapeHtml(l)}</option>`).join('')}</select>
      <div class="nc-err"></div>
    </div>`;
  const money = { type:'number', attrs:'min="0" step="any" inputmode="decimal"' };
  const whole = { type:'number', attrs:'min="0" step="1" inputmode="numeric"' };
  const autoHint = t('ct.form.autoHint');
  const datalist = (id, values) => `<datalist id="${id}">${values.map(v => `<option value="${escapeAttr(v)}">`).join('')}</datalist>`;

  return `
    <h3>${escapeHtml(editing ? t('ct.form.editTitle').replace('{n}', localizeNumber(editing.contractNo)) : t('ct.form.title'))}</h3>
    <p class="role-note" style="margin:-8px 0 14px;">${escapeHtml(t('ct.form.sub'))}${editing ? ' ' + escapeHtml(t('ct.form.noLocked')) : ''}</p>
    ${datalist('ncOffices', [...new Set([...ddValues('office'), ...ctOffices.filter(o => !ddHidden('office', o))])])}
    ${datalist('ncNationalities', ddValues('nationality'))}
    ${datalist('ncIdTypes', ddValues('idType'))}
    ${datalist('ncDelivery', ddValues('delivery'))}
    <form id="newContractForm" novalidate onsubmit="return submitNewContract(event)" oninput="ncDirty = true; ncRecalc(event)" onchange="ncRecalc(event)">

      <section class="ct-section nc-section">
        <h4>${escapeHtml(t('ct.sec.contract'))}</h4>
        <div class="nc-grid">
          ${field('contractNo', t('ct.f.contractNo'), { required:true, attrs:'maxlength="30" autocomplete="off"' })}
          ${field('ref', t('ct.f.ref'), { attrs:'maxlength="30" inputmode="numeric"', hint: editing ? '' : t('ct.f.refHint') })}
          ${field('contractDate', t('ct.f.contractDate'), { type:'date', required:true })}
          ${field('yearsOfContract', t('ct.f.years'), { ...whole, required:true, attrs:'min="1" max="30" step="1"' })}
          ${field('endOfContract', t('ct.f.end'), { type:'date', hint:autoHint })}
          ${field('nights', t('ct.f.nights'), { ...whole, required:true, attrs:'min="1" step="1"' })}
          ${field('umrahCount', t('ct.f.umrahCount'), { ...whole, hint:autoHint })}
          ${select('hotelsLevel', t('ct.f.hotels'), [['', '—'], ...ddPairs('hotelsLevel', editing && editing.hotelsLevel)])}
          ${field('pax', t('ct.f.pax'), { ...whole, attrs:'min="1" step="1"' })}
          ${field('giftsAllowed', t('ct.f.gifts'), { ...whole, attrs:'min="0" max="20" step="1" value="0"', hint:t('ct.f.giftsHint') })}
          ${select('clientType', t('ct.f.clientType'), ddPairs('clientType', editing && editing.clientType))}
          ${field('reportNo', t('ct.f.reportNo'))}
          ${field('reportDate', t('ct.f.reportDate'), { type:'date' })}
          ${field('delivery.method', t('ct.f.delivery'), { list:'ncDelivery' })}
          ${field('delivery.date', t('ct.f.deliveryDate'), { type:'date' })}
        </div>
      </section>

      <section class="ct-section nc-section">
        <h4>${escapeHtml(t('ct.sec.client'))}</h4>
        <div class="nc-grid">
          ${field('client.name', t('ct.f.name'), { required:true, attrs:'dir="auto"', full:true })}
          ${field('client.spouseName', t('ct.f.spouse'), { attrs:'dir="auto"' })}
          ${field('client.job', t('ct.f.job'), { attrs:'dir="auto"' })}
          ${field('client.nationality', t('ct.f.nationality'), { list:'ncNationalities', attrs:'dir="auto"' })}
          ${field('client.idType', t('ct.f.idType'), { list:'ncIdTypes', attrs:'dir="auto"' })}
          ${field('client.idNumber', t('ct.f.idNumber'), { attrs:'inputmode="numeric"' })}
          ${field('client.phones.0', t('ct.f.phone1'), { type:'tel', required:true, attrs:'inputmode="tel" placeholder="01xxxxxxxxx"' })}
          ${field('client.phones.1', t('ct.f.phone2'), { type:'tel', attrs:'inputmode="tel" placeholder="01xxxxxxxxx"' })}
          ${field('client.phones.2', t('ct.f.phone3'), { type:'tel', attrs:'inputmode="tel" placeholder="01xxxxxxxxx"' })}
          ${field('client.email', t('ct.f.email'), { type:'email' })}
          ${field('client.address', t('ct.f.address'), { attrs:'dir="auto"', full:true })}
          ${field('client.area', t('ct.f.area'), { attrs:'dir="auto"' })}
        </div>
        ${editing ? '' : '<div id="ncSameClient" class="nc-same hidden" aria-live="polite"></div>'}
      </section>

      <section class="ct-section nc-section">
        <h4>${escapeHtml(t('ct.sec.payments'))}</h4>
        <div class="nc-grid">
          ${select('purchaseType', t('ct.f.type'), ddPairs('purchaseType', editing && editing.purchaseType), { required:true, attrs:'onchange="ncUpdatePurchaseType()"' })}
          ${field('purchasePrice', t('ct.f.price'), { ...money, required:true })}
          ${field('deposit', t('ct.f.deposit'), { ...money, required:true })}
          ${field('depositCollected', t('ct.f.depositCollected'), { ...money, hint:t('ct.form.depColHint') })}
        </div>
        <p class="role-note nc-cash-note">${escapeHtml(t('ct.form.cashNote'))}</p>

        <div class="nc-installments">
          <div class="field" data-field="installmentPlan" style="margin-bottom:6px;">
            <label>${escapeHtml(t('ct.f.plan'))}${req}</label>
            <div id="ncPlanRows"></div>
            <button type="button" class="small-btn" id="ncAddRow" onclick="ncAddPlanRow()">${escapeHtml(t('ct.form.addRow'))}</button>
            <div class="nc-err"></div>
          </div>
          <div class="nc-plan-check" id="ncPlanCheck"></div>
          <div class="nc-grid">
            ${select('installmentEveryMonths', t('ct.f.every'), ddPairs('installmentEvery', editing && editing.installmentEveryMonths), { required:true })}
            ${field('firstDueDate', t('ct.f.firstDue'), { type:'date', required:true })}
            ${field('installmentsCollected', t('ct.f.instCollected'), money)}
            ${field('installmentsPaidCount', t('ct.f.paidCount'), whole)}
            ${field('discounts', t('ct.f.discounts'), money)}
          </div>
        </div>
      </section>

      <section class="ct-section nc-section">
        <h4>${escapeHtml(t('ct.sec.team'))}</h4>
        <div class="nc-grid">
          ${field('office', t('ct.f.office'), { required:true, list:'ncOffices', attrs:'dir="auto"' })}
          ${field('csOffice', t('ct.f.csOffice'), { attrs:'dir="auto"' })}
          ${field('team.collectionSupervisor', t('ct.f.supervisor'), { attrs:'dir="auto"' })}
          <div class="field" data-field="team.collector">
            <label>${escapeHtml(t('ct.f.collector'))}</label>
            <select data-path="team.collector" class="coll-select">${collectorOptionsHtml(editing && editing.team && editing.team.collector)}</select>
            <div class="role-note nc-hint">${escapeHtml(t('coll.hint'))}</div>
            <div class="nc-err"></div>
          </div>
          ${field('team.sales', t('ct.f.sales'), { attrs:'dir="auto"' })}
          ${field('accountOwner', t('ct.f.owner'), { attrs:`placeholder="${escapeAttr(session ? session.username : '')}"`, hint:t('ct.form.ownerHint') })}
        </div>
        <div class="field" data-field="remarks">
          <label>${escapeHtml(t('ct.f.remarks'))}</label>
          <textarea data-path="remarks" rows="3" dir="auto" maxlength="2000"></textarea>
          <div class="nc-err"></div>
        </div>
      </section>

      <div class="ct-form-actions nc-actions">
        <button type="submit" class="btn btn-primary" id="ncSubmit">${escapeHtml(t(editing ? 'ct.save' : 'ct.form.save'))}</button>
        <button type="button" class="btn btn-ghost" onclick="closeNewContract()">${escapeHtml(t('ct.cancelEdit'))}</button>
        <div class="auth-error" id="ncError" style="margin:0;"></div>
      </div>
    </form>`;
}

function ncPlanRowHtml(count = '', amount = ''){
  return `
    <div class="nc-plan-row">
      <div class="field" data-field="__plan_count"><small class="nc-plan-cap">${escapeHtml(t('ct.form.planCount'))}</small><input type="number" class="nc-plan-count" min="1" max="600" step="1" inputmode="numeric" placeholder="${escapeAttr(t('ct.form.planCount'))}" value="${escapeAttr(count)}"><div class="nc-err"></div></div>
      <span class="nc-times">×</span>
      <div class="field" data-field="__plan_amount"><small class="nc-plan-cap">${escapeHtml(t('ct.form.planAmount'))}</small><input type="number" class="nc-plan-amount" min="1" step="any" inputmode="decimal" placeholder="${escapeAttr(t('ct.form.planAmount'))}" value="${escapeAttr(amount)}"><div class="nc-err"></div></div>
      <button type="button" class="nc-remove" onclick="ncRemovePlanRow(this)" title="${escapeAttr(t('ct.form.removeRow'))}">&times;</button>
    </div>`;
}
function ncAddPlanRow(){
  const rows = document.getElementById('ncPlanRows');
  if(rows.children.length >= 10) return;
  rows.insertAdjacentHTML('beforeend', ncPlanRowHtml());
  ncRecalc();
}
function ncRemovePlanRow(btn){
  btn.closest('.nc-plan-row').remove();
  ncDirty = true;
  ncRecalc();
}

function ncInput(path){ return document.querySelector(`#newContractForm [data-path="${path}"]`); }
function ncVal(path){ const el = ncInput(path); return el ? el.value.trim() : ''; }
function ncNum(path){ const v = ncVal(path); return v === '' ? null : Number(v); }

function ncUpdatePurchaseType(){
  const cash = ncVal('purchaseType') === 'cash';
  const form = document.getElementById('newContractForm');
  form.classList.toggle('is-cash', cash);
  const dep = ncInput('deposit');
  dep.readOnly = cash;
  dep.required = !cash;
  ['installmentEveryMonths', 'firstDueDate'].forEach(p => { ncInput(p).required = !cash; });
  if(!cash && !document.getElementById('ncPlanRows').children.length) ncAddPlanRow();
  ncRecalc();
}

// Live helpers: auto end date / umrah count, cash deposit, installment plan check.
function ncRecalc(e){
  const form = document.getElementById('newContractForm');
  if(!form) return;
  const target = e && e.target;
  // Typing a mobile or national ID: look for other contracts of the same client.
  if(target && target.dataset && /^client\.(phones\.\d|idNumber)$/.test(target.dataset.path || '')) ncSameClientSoon();
  // Editing a field clears its error message.
  const errBox = target && target.closest && target.closest('.has-error');
  if(errBox){ errBox.classList.remove('has-error'); const m = errBox.querySelector('.nc-err'); if(m) m.textContent = ''; }
  // Once someone types in an auto field, stop overwriting it.
  if(target && target.dataset && (target.dataset.path === 'endOfContract' || target.dataset.path === 'umrahCount') && e.type === 'input'){
    target.dataset.touched = target.value ? '1' : '';
  }
  const start = ncVal('contractDate'), years = ncNum('yearsOfContract'), nights = ncNum('nights');
  const endEl = ncInput('endOfContract');
  if(!endEl.dataset.touched) endEl.value = (start && years > 0) ? minusOneDayStr(addMonthsStr(start, Math.round(years * 12))) : '';
  const umrahEl = ncInput('umrahCount');
  if(!umrahEl.dataset.touched) umrahEl.value = nights > 0 ? Math.floor(nights / 9) : '';

  const price = ncNum('purchasePrice') || 0;
  if(form.classList.contains('is-cash')){ ncInput('deposit').value = price || ''; }
  const deposit = ncNum('deposit') || 0;
  const depCol = ncInput('depositCollected');
  if(!depCol.value) depCol.placeholder = deposit ? String(deposit) : '';

  // Installment plan check
  const check = document.getElementById('ncPlanCheck');
  if(form.classList.contains('is-cash')){ check.innerHTML = ''; return; }
  let total = 0, count = 0;
  document.querySelectorAll('#ncPlanRows .nc-plan-row').forEach(row => {
    const c = Number(row.querySelector('.nc-plan-count').value) || 0;
    const a = Number(row.querySelector('.nc-plan-amount').value) || 0;
    const box = row.querySelector('[data-field="__plan_count"]');
    const tooMany = c > 600;
    box.classList.toggle('has-error', tooMany);
    box.querySelector('.nc-err').textContent = tooMany ? t('ct.form.planCountBig') : '';
    total += c * a; count += c;
  });
  document.getElementById('ncAddRow').disabled = document.getElementById('ncPlanRows').children.length >= 10;
  const should = price - deposit;
  if(!price && !total){ check.innerHTML = ''; return; }
  const ok = total === should && total > 0;
  const first = ncVal('firstDueDate'), every = Number(ncVal('installmentEveryMonths')) || 0;
  const info = (count && first && every) ? `${sep()}${escapeHtml(t('ct.form.planInfo').replace('{n}', localizeNumber(count)).replace('{d}', fmtDate(addMonthsStr(first, (count - 1) * every))))}` : '';
  check.className = 'nc-plan-check ' + (ok ? 'is-ok' : 'is-bad');
  check.innerHTML = ok
    ? `✓ ${escapeHtml(t('ct.form.planTotal'))}: ${fmtMoney(total)} = ${escapeHtml(t('ct.form.planShould'))}${info}`
    : `${escapeHtml(t('ct.form.planTotal'))}: ${fmtMoney(total)}${sep()}${escapeHtml(t('ct.form.planShould'))}: ${fmtMoney(should)}${info}`;
}

// Read the form into the nested JSON the server expects.
function ncCollect(){
  const out = {};
  document.querySelectorAll('#newContractForm [data-path]').forEach(el => {
    const keys = el.dataset.path.split('.');
    let o = out;
    keys.forEach((k, i) => {
      const isLast = i === keys.length - 1;
      const nextIsIndex = !isLast && /^\d+$/.test(keys[i + 1]);
      if(isLast) o[k] = el.value.trim();
      else { if(o[k] === undefined) o[k] = nextIsIndex ? [] : {}; o = o[k]; }
    });
  });
  out.installmentPlan = out.purchaseType === 'cash' ? [] :
    [...document.querySelectorAll('#ncPlanRows .nc-plan-row')].map(row => ({
      count: row.querySelector('.nc-plan-count').value.trim(),
      amount: row.querySelector('.nc-plan-amount').value.trim()
    }));
  return out;
}

function ncClearErrors(){
  document.querySelectorAll('#newContractForm .has-error').forEach(el => el.classList.remove('has-error'));
  document.querySelectorAll('#newContractForm .nc-err').forEach(el => { el.textContent = ''; });
  document.getElementById('ncError').textContent = '';
}
function ncShowError(path, message){
  let box;
  const plan = path.match(/^installmentPlan\.(\d+)\.(count|amount)$/);
  if(plan){
    const row = document.querySelectorAll('#ncPlanRows .nc-plan-row')[Number(plan[1])];
    box = row && row.querySelector(`[data-field="__plan_${plan[2]}"]`);
  } else {
    box = document.querySelector(`#newContractForm [data-field="${path}"]`);
  }
  if(!box) return false;
  box.classList.add('has-error');
  const err = box.querySelector('.nc-err');
  if(err) err.textContent = message;
  return true;
}

async function submitNewContract(e){
  e.preventDefault();
  ncClearErrors();
  const form = document.getElementById('newContractForm');

  // Quick checks in the browser first (the server checks everything again).
  let firstBad = null;
  form.querySelectorAll('[data-path][required]').forEach(el => {
    if(!el.value.trim()){
      ncShowError(el.dataset.path, t('ct.form.required'));
      firstBad = firstBad || el;
    }
  });
  if(!form.classList.contains('is-cash')) form.querySelectorAll('#ncPlanRows .nc-plan-count').forEach((el, i) => {
    if(Number(el.value) > 600){ ncShowError(`installmentPlan.${i}.count`, t('ct.form.planCountBig')); firstBad = firstBad || el; }
  });
  if(firstBad){
    document.getElementById('ncError').textContent = t('ct.form.fix');
    firstBad.focus();
    return false;
  }

  const btn = document.getElementById('ncSubmit');
  const saveLabel = btn.textContent;
  btn.disabled = true; btn.textContent = t('ct.form.saving');
  try{
    const editing = ncEditingNo;
    const saved = editing
      ? await apiFetch('/contracts/' + encodeURIComponent(editing) + '/full', { method:'PUT', body: JSON.stringify(ncCollect()) })
      : await apiFetch('/contracts', { method:'POST', body: JSON.stringify(Object.assign(ncCollect(), { refAuto: ncInput('ref').dataset.auto === '1', linkUsername: ncSame.link || undefined })) });
    ncDirty = false;
    ncEditingNo = null;
    closeModal('newContractModal');
    if(!editing){
      ctQuery = Object.assign({}, ctQuery, { q:'', status:'', office:'', purchaseType:'', umrahStatus:'', overdue:false, page:1 });
      document.getElementById('ctSearch').value = '';
    }
    renderAdminContracts();
    openContract(saved.contractNo);
  }catch(err){
    btn.disabled = false; btn.textContent = saveLabel;
    document.getElementById('ncError').textContent = err.message;
    // Mark each field the server rejected, and jump to the first one.
    let firstBox = null;
    Object.entries((err.data && err.data.fields) || {}).forEach(([path, msg]) => {
      if(ncShowError(path, msg) && !firstBox) firstBox = document.querySelector('#newContractForm .has-error');
    });
    const el = firstBox && firstBox.querySelector('input, select, textarea');
    if(el) el.focus();
  }
  return false;
}

/* ============================================================
   ADMIN/MANAGER: SCHEDULE — /api/schedule
   ============================================================ */
function switchAdminTab(tab){
  setTimeout(() => loadTab(tab), 0);
  if(SEEN_TABS.includes(tab) && session && session.type !== 'client'){ markSeen(tab); setTimeout(refreshAlerts, 300); }
  const tabs = document.querySelectorAll('#portal-admin .admin-tab');
  tabs.forEach(b=>{ b.classList.remove('active'); b.removeAttribute('aria-current'); });
  document.querySelectorAll('.admin-panel').forEach(p=>p.classList.remove('active'));
  // Highlight the matching tab button (works whether called from a click or from code).
  const btn = [...tabs].find(b => (b.getAttribute('onclick') || '').includes(`'${tab}'`));
  if(btn){ btn.classList.add('active'); btn.setAttribute('aria-current', 'page'); }
  requestAnimationFrame(adminTabIndicator);
  document.getElementById('adminPanel' + tab.charAt(0).toUpperCase() + tab.slice(1)).classList.add('active');
}

// Top menu: a soft box around the link the mouse (or keyboard) is on; it glides from link to link
// and fades out when the pointer leaves the menu.
(function navHighlight(){
  const bar = document.querySelector('.nav .nav-links');
  if(!bar) return;
  const hl = document.createElement('span');
  hl.className = 'nav-hl'; hl.setAttribute('aria-hidden', 'true');
  bar.prepend(hl);
  let current = null;
  const moveTo = (el) => {
    if(!el || el.classList.contains('hidden')) return;
    hl.classList.toggle('is-gliding', !!current && hl.classList.contains('is-on')); // first time: appear in place
    hl.style.width = el.offsetWidth + 'px';
    hl.style.height = el.offsetHeight + 'px';
    hl.style.transform = `translate(${el.offsetLeft}px, ${el.offsetTop}px)`;
    hl.classList.add('is-on');
    if(current) current.classList.remove('is-pointed');
    el.classList.add('is-pointed');
    current = el;
  };
  const hide = () => { hl.classList.remove('is-on'); if(current) current.classList.remove('is-pointed'); current = null; };
  bar.addEventListener('mouseover', (e) => { const b = e.target.closest('button.linklike'); if(b && bar.contains(b)) moveTo(b); });
  bar.addEventListener('mouseleave', hide);
  bar.addEventListener('focusin', (e) => { if(e.target.matches('button.linklike')) moveTo(e.target); });
  bar.addEventListener('focusout', (e) => { if(!bar.contains(e.relatedTarget)) hide(); });
})();

// The highlight behind the chosen dashboard section: it glides from one section to the next.
function adminTabIndicator(){
  const bar = document.querySelector('#portal-admin .admin-tabs');
  if(!bar) return;
  let ind = bar.querySelector('.admin-tab-ind');
  if(!ind){ ind = document.createElement('span'); ind.className = 'admin-tab-ind'; ind.setAttribute('aria-hidden', 'true'); bar.prepend(ind); }
  const on = bar.querySelector('.admin-tab.active:not(.hidden)');
  if(!on || !on.offsetWidth){ ind.style.opacity = '0'; bar.classList.remove('has-ind'); return; }
  ind.style.width = on.offsetWidth + 'px';
  ind.style.height = on.offsetHeight + 'px';
  ind.style.transform = `translate(${on.offsetLeft}px, ${on.offsetTop}px)`;
  ind.style.opacity = '1';
  bar.classList.add('has-ind');
  if(!ind.classList.contains('is-ready')) requestAnimationFrame(() => ind.classList.add('is-ready')); // no glide on the first placing
  // Phones: the sections are one row you swipe; bring the chosen one into view (the page itself doesn't move).
  if(bar.scrollWidth > bar.clientWidth + 2){
    // Move the row by the distance between the item's centre and the row's centre (same in Arabic and English).
    const b = bar.getBoundingClientRect(), a = on.getBoundingClientRect();
    bar.scrollBy({ left: (a.left + a.width / 2) - (b.left + b.width / 2), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
}
window.addEventListener('resize', () => requestAnimationFrame(adminTabIndicator));
if(window.ResizeObserver){ const bar = document.querySelector('#portal-admin .admin-tabs'); if(bar) new ResizeObserver(() => adminTabIndicator()).observe(bar); }

let editingScheduleId = null;

// The trip form's fields: id → value. Hotels, nights, airline etc. are optional.
const SC_FIELDS = ['sc-dest', 'sc-dest-ar', 'sc-desc', 'sc-desc-ar', 'sc-start', 'sc-end', 'sc-seats', 'sc-tripno', 'sc-airline', 'sc-flight', 'sc-level',
  'sc-mk-nights', 'sc-mk-from', 'sc-md-nights', 'sc-md-from', 'sc-nights'];

const scVal = (id) => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
function scSet(id, v){ const el = document.getElementById(id); if(el) el.value = v == null ? '' : v; }

async function addScheduleEntry(e){
  e.preventDefault();
  const body = {
    // Arabic left empty = same as English.
    destination: { en: scVal('sc-dest'), ar: scVal('sc-dest-ar') || scVal('sc-dest') },
    description: { en: scVal('sc-desc'), ar: scVal('sc-desc-ar') || scVal('sc-desc') },
    start: scVal('sc-start'), end: scVal('sc-end'), seats: Number(scVal('sc-seats') || 0),
    tripNo: scVal('sc-tripno'), airline: scVal('sc-airline'), flight: scVal('sc-flight'), hotelsLevel: scVal('sc-level'),
    // Hotels are typed on each booking, not on the trip.
    makkah: { nights: scVal('sc-mk-nights'), from: scVal('sc-mk-from') },
    madinah: { nights: scVal('sc-md-nights'), from: scVal('sc-md-from') },
    nights: scVal('sc-nights')
  };
  try{
    if(editingScheduleId){
      // The seats shown when the form was opened: the server applies only the change, so seats
      // booked meanwhile aren't given back.
      body.seatsWas = editingSeatsWas;
      await apiFetch('/schedule/' + encodeURIComponent(editingScheduleId), { method: 'PUT', body: JSON.stringify(body) });
      cancelScheduleEdit();
    } else {
      await apiFetch('/schedule', { method: 'POST', body: JSON.stringify(body) });
      cancelScheduleEdit();
    }
  }catch(err){ alert(err.message); return false; }
  await renderAdminSchedule();
  await renderPublicSchedule();
  return false;
}

let editingSeatsWas = 0;
function editScheduleEntry(s){
  editingScheduleId = s._id;
  editingSeatsWas = s.seats || 0;
  const d = s.destination || {}, ds = s.description || {};
  scSet('sc-dest', d.en || d.ar); scSet('sc-dest-ar', d.ar && d.ar !== d.en ? d.ar : '');
  scSet('sc-desc', ds.en || ds.ar); scSet('sc-desc-ar', ds.ar && ds.ar !== ds.en ? ds.ar : '');
  scSet('sc-start', s.start); scSet('sc-end', s.end); scSet('sc-seats', s.seats || 0);
  // Old trips of another length: the length must be picked again (9 or 18).
  scSet('sc-nights', [9, 18].includes(Number(s.tripNights)) ? s.tripNights : '');
  scSet('sc-tripno', s.tripNo); scSet('sc-airline', s.airline); scSet('sc-flight', s.flight); scSet('sc-level', s.hotelsLevel);
  const mk = s.makkah || {}, md = s.madinah || {};
  scSet('sc-mk-nights', mk.nights); scSet('sc-mk-from', mk.from);
  scSet('sc-md-nights', md.nights); scSet('sc-md-from', md.from);
  drawScPhotos();
  scUpdateNights();
  document.getElementById('scheduleFormTitle').textContent = t('admin.editDeparture');
  document.getElementById('scheduleSubmitBtn').textContent = t('admin.saveDeparture');
  document.getElementById('scheduleCancelBtn').classList.remove('hidden');
  document.getElementById('scheduleFormTitle').scrollIntoView({behavior:'smooth', block:'center'});
}

function cancelScheduleEdit(){
  editingScheduleId = null;
  SC_FIELDS.forEach(id => scSet(id, ''));
  scSet('sc-seats', 10);
  drawScPhotos();
  scUpdateNights();
  document.getElementById('scheduleFormTitle').textContent = t('admin.addDeparture');
  document.getElementById('scheduleSubmitBtn').textContent = t('admin.addToSchedule');
  document.getElementById('scheduleCancelBtn').classList.add('hidden');
}

// Trips are always 9 or 18 nights: the return date is the depart date + the length chosen.
function scUpdateNights(){
  const s = scVal('sc-start'), n = Number(scVal('sc-nights'));
  if(s && (n === 9 || n === 18)){
    const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n);
    scSet('sc-end', d.toISOString().slice(0, 10));
  } else scSet('sc-end', '');
  const e = scVal('sc-end');
  const h = document.getElementById('sc-hijri');
  if(h) h.textContent = [fmtHijri(s), fmtHijri(e)].filter(Boolean).join(' ' + rarr() + ' ');
}

let lastScheduleCache = [];

async function renderAdminSchedule(){
  const box = document.getElementById('adminScheduleList');
  let schedule = [];
  try{ schedule = await apiFetch('/schedule?all=1'); }catch(err){ console.error(err); }
  lastScheduleCache = schedule;
  if(!schedule.length){ box.innerHTML = `<p class="empty-state">${escapeHtml(t('admin.noDepartures'))}</p>`; return; }
  // Upcoming trips first (soonest first), then departed ones (most recent first)
  const today = new Date().toLocaleDateString('en-CA');
  const upcoming = schedule.filter(s => s.start >= today).sort((a,b)=> a.start.localeCompare(b.start));
  const departed = schedule.filter(s => s.start < today).sort((a,b)=> b.start.localeCompare(a.start));
  box.innerHTML = upcoming.concat(departed).map(s => `
    <div class="mini-row sc-row${s.start < today ? ' is-departed' : ''}">
      <span class="sc-row-info">${escapeHtml(loc(s.destination))}${s.tripNo ? ` <b class="mono"><bdi dir="ltr">#${escapeHtml(s.tripNo)}</bdi></b>` : ''}
        <span class="sc-row-dates">${fmtDate(s.start)} ${rarr()} ${fmtDate(s.end)}${sep()}${localizeNumber(s.seats)} ${escapeHtml(t('admin.seatsLeftLabel'))}</span>
        ${fmtHijri(s.start) ? `<span class="sc-row-dates hijri">${escapeHtml(fmtHijri(s.start))} ${rarr()} ${escapeHtml(fmtHijri(s.end))}</span>` : ''}
        ${tripFactsHtml(s)}
        ${s.start < today ? ` <span class="departed-tag">${escapeHtml(t('admin.departed'))}</span>` : ''}</span>
      <span style="display:flex; gap:8px;">
        <button onclick="editScheduleEntryById('${s._id}')" style="color:var(--gold-ink);">${escapeHtml(t('admin.edit'))}</button>
        <button onclick="deleteScheduleEntry('${s._id}')">${escapeHtml(t('admin.remove'))}</button>
      </span>
    </div>`).join('');
}

function editScheduleEntryById(id){
  const s = lastScheduleCache.find(x => x._id === id);
  if(s) editScheduleEntry(s);
}

async function deleteScheduleEntry(id){
  try{ await apiFetch('/schedule/' + encodeURIComponent(id), { method: 'DELETE' }); }
  catch(err){ alert(err.message); }
  await renderAdminSchedule();
  await renderPublicSchedule();
}

/* ============================================================
   REPORTS — /api/reports (Admin; departments with the "reports" power)
   Every report comes back as columns + rows + totals, so one table can show, print and
   download any of them. Each department only sees the contract parts it may read.
   ============================================================ */
let rpList = [];          // reports this person can open
let rpTrips = [];
let rpState = { id: '', filters: {}, data: null, loading: false };
const RP_GROUP_ORDER = ['contracts', 'money', 'trips', 'hajj'];
let rpSeasons = [];

// Put the reports card in this person's portal (Admin: Reports tab; others: their own tab/section).
function placeReportsCard(){
  const card = document.getElementById('reportsCard');
  const can = canPower('reports');
  card.classList.toggle('hidden', !can);
  if(!can) return;
  const slot = document.getElementById('adminPanelReports');
  if(slot && card.parentElement !== slot) slot.appendChild(card);
}

// The portal can be set up twice in a row on login; load the list only once at a time.
let rpListLoading = null;
function loadReportsList(){
  if(!rpListLoading) rpListLoading = loadReportsListNow().finally(() => { rpListLoading = null; });
  return rpListLoading;
}
async function loadReportsListNow(){
  const box = document.getElementById('rpPicker');
  try{
    const data = await apiFetch('/reports');
    rpList = data.reports || [];
    rpTrips = data.trips || [];
    rpSeasons = data.seasons || [];
  }catch(err){ box.innerHTML = `<p class="auth-error">${escapeHtml(err.message)}</p>`; return; }
  if(!rpList.some(r => r.id === rpState.id)) rpState.id = rpList[0] ? rpList[0].id : '';
  drawReportPicker();
  drawReportFilters();
  runReport();
}

function drawReportPicker(){
  document.getElementById('rpPicker').innerHTML = RP_GROUP_ORDER.map(g => {
    const list = rpList.filter(r => r.group === g);
    if(!list.length) return '';
    return `<div class="rp-group"><span class="rp-group-name">${escapeHtml(t('rp.grp.' + g))}</span>
      ${list.map(r => `<button type="button" class="rp-pick ${r.id === rpState.id ? 'is-on' : ''}" onclick="pickReport(${jsArg(r.id)})">${escapeHtml(t('rp.r.' + r.id))}</button>`).join('')}</div>`;
  }).join('');
}

function pickReport(id){
  rpState.id = id;
  rpState.data = null;
  drawReportPicker();
  drawReportFilters();
  runReport();
}

// Sensible starting filters for each report.
function rpDefaults(rep){
  const today = new Date().toLocaleDateString('en-CA');
  const f = {};
  if(rep.filters.includes('groupBy')) f.groupBy = rep.groupBy[0];
  if(rep.filters.includes('days')) f.days = '90';
  if(rep.filters.includes('months')) f.months = '12';
  if(rep.filters.includes('trip') && !rep.filters.includes('from')){
    const next = rpTrips.filter(s => s.start >= today).sort((a, b) => a.start.localeCompare(b.start))[0] || rpTrips[0];
    f.trip = next ? next._id : '';
  }
  if(rep.id === 'payments'){ f.from = today.slice(0, 8) + '01'; f.to = today; }
  if(rep.filters.includes('season')) f.season = rpSeasons[0] ? rpSeasons[0]._id : '';
  if(rep.id === 'trips'){ f.from = today; }
  return f;
}

function drawReportFilters(){
  const rep = rpList.find(r => r.id === rpState.id);
  const box = document.getElementById('rpFilters');
  if(!rep){ box.innerHTML = ''; document.getElementById('rpResult').innerHTML = `<p class="empty-state">${escapeHtml(t('rp.none'))}</p>`; return; }
  if(rpState.filtersFor !== rep.id){ rpState.filters = rpDefaults(rep); rpState.filtersFor = rep.id; }
  const f = rpState.filters;
  const parts = [];
  if(rep.filters.includes('trip')) parts.push(`<label>${escapeHtml(t('rp.f.trip'))}<select data-f="trip">
    ${rep.filters.includes('from') || rep.id === 'remaining' ? `<option value="">${escapeHtml(t('rp.f.allTrips'))}</option>` : ''}
    ${rpTrips.map(s => `<option value="${escapeAttr(s._id)}" ${f.trip === s._id ? 'selected' : ''}>${escapeHtml(loc(s.destination))}${sep()}${fmtDate(s.start)}${s.tripNo ? (sep() + '#') + escapeHtml(s.tripNo) : ''}</option>`).join('')}</select></label>`);
  if(rep.filters.includes('season')) parts.push(`<label>${escapeHtml(t('hj.season'))}<select data-f="season"><option value="">${escapeHtml(t('hj.allSeasons'))}</option>${rpSeasons.map(x => `<option value="${escapeAttr(x._id)}" ${f.season === x._id ? 'selected' : ''}>${escapeHtml(x.year)}</option>`).join('')}</select></label>`);
  if(rep.filters.includes('from')) parts.push(`<label>${escapeHtml(t(rep.id === 'contracts' ? 'rp.f.contractFrom' : rep.id === 'revenue' ? 'rp.f.endFrom' : rep.id === 'usage' ? 'rp.f.usedFrom' : 'rp.f.from'))}<input type="date" data-f="from" value="${escapeAttr(f.from || '')}"></label>
    <label>${escapeHtml(t('rp.f.to'))}<input type="date" data-f="to" value="${escapeAttr(f.to || '')}"></label>`);
  if(rep.filters.includes('status')) parts.push(`<label>${escapeHtml(t('ct.col.status'))}<select data-f="status"><option value="">${escapeHtml(t('ct.allStatuses'))}</option>
    ${['active', 'paid', 'finished', 'expired', 'cancelled'].map(s => `<option value="${s}" ${f.status === s ? 'selected' : ''}>${escapeHtml(t('ct.status.' + s))}</option>`).join('')}</select></label>`);
  if(rep.filters.includes('days')) parts.push(`<label>${escapeHtml(t('rp.f.days'))}<select data-f="days">
    ${['30', '60', '90', '180', '365', '-30', '-90', '-365'].map(d => `<option value="${d}" ${f.days === d ? 'selected' : ''}>${escapeHtml(tn(Number(d) > 0 ? 'rp.f.nextDays' : 'rp.f.pastDays', Math.abs(d)))}</option>`).join('')}</select></label>`);
  if(rep.filters.includes('months')) parts.push(`<label>${escapeHtml(t('rp.f.months'))}<select data-f="months">
    ${['3', '6', '12', '24'].map(m => `<option value="${m}" ${f.months === m ? 'selected' : ''}>${escapeHtml(tn('rp.f.nextMonths', (m)))}</option>`).join('')}</select></label>`);
  if(rep.filters.includes('groupBy')) parts.push(`<label>${escapeHtml(t('rp.f.groupBy'))}<select data-f="groupBy">
    ${rep.groupBy.map(g => `<option value="${g}" ${f.groupBy === g ? 'selected' : ''}>${escapeHtml(t('rp.g.' + g))}</option>`).join('')}</select></label>`);
  box.innerHTML = `
    <p class="rp-desc">${escapeHtml(t('rp.d.' + rep.id))}</p>
    <div class="rp-filter-row">${parts.join('')}
      <span class="rp-actions">
        <button type="button" class="small-btn" onclick="printReport()">${ico('printer')} ${escapeHtml(t('pr.print'))}</button>
        <button type="button" class="small-btn ct-primary" onclick="downloadReport()">⬇ ${escapeHtml(t('rp.download'))}</button>
      </span>
    </div>`;
  box.querySelectorAll('[data-f]').forEach(el => el.addEventListener('change', () => { rpState.filters[el.dataset.f] = el.value; runReport(); }));
}

let rpRunId = 0;
async function runReport(){
  const rep = rpList.find(r => r.id === rpState.id);
  const out = document.getElementById('rpResult');
  if(!rep) return;
  const params = new URLSearchParams();
  Object.entries(rpState.filters).forEach(([k, v]) => { if(v) params.set(k, v); });
  const myRun = ++rpRunId;
  out.innerHTML = `<div class="rp-loading"><span class="rp-spin"></span>${escapeHtml(t('rp.loading'))}</div>`;
  let data;
  try{ data = await apiFetch(`/reports/${encodeURIComponent(rep.id)}?${params}`); }
  catch(err){ if(myRun === rpRunId) out.innerHTML = `<p class="auth-error">${escapeHtml(err.message)}</p>`; return; }
  if(myRun !== rpRunId) return; // a newer run started meanwhile
  rpState.data = data;
  out.innerHTML = reportHtml(data);
}

// A group or cell value as people should read it (statuses, methods, months... translated).
function rpText(key, v, groupKey){
  if(v === null || v === undefined || v === '') return '';
  const k = key === 'group' ? groupKey : key;
  if(v === '—') return '—';
  if(k === 'status') return t(['registered', 'won', 'lost', 'booked'].includes(v) ? 'hj.st.' + v : ['pending', 'approved', 'rejected', 'confirmed'].includes(v) ? 'rp.st.' + v : 'ct.status.' + v);
  if(k === 'hajjType') return t(v === 'lottery' ? 'hj.lottery' : 'hj.direct');
  if(k === 'gender') return t('hj.' + v);
  if(k === 'relation') return t('hj.rel.' + v);
  if(k === 'flag') return t('rp.flag.' + v);
  if(k === 'method') return t('pay.m.' + v);
  if(k === 'city') return t('city.' + v);
  if(k === 'age') return t('age.' + v);
  if(k === 'visaBy') return t('rp.visaBy.' + v);
  if(k === 'gift') return v === 'yes' ? '' : '';
  if(k === 'umrahStatus') return t('ct.umrah.' + v);
  if(k === 'purchaseType') return t('ct.type.' + v);
  if(k === 'month' || k === 'endMonth' || (key === 'group' && groupKey === 'month')){
    if(v === 'overdue') return t('rp.overdue');
    const d = new Date(v + '-01T00:00:00');
    if(!isNaN(d)) { const s = d.toLocaleDateString(LANG === 'ar' ? 'ar-EG' : 'en-US', { month: 'long', year: 'numeric' }); return LANG === 'ar' ? toArabicDigits(s) : s; }
  }
  if(k === 'day') return fmtDate(v);
  if(k === 'staff' && v === 'client') return t('rp.byClient');
  return String(v);
}
function rpCellHtml(c, r, data){
  const v = r[c.key];
  if(c.type === 'money') return fmtMoney(v || 0);
  if(c.type === 'num') return v === undefined || v === null ? '—' : fmtNum(v);
  if(c.type === 'pct') return fmtNum(v || 0) + '%';
  if(c.type === 'date') return v ? fmtDate(v) : '—';
  const text = rpText(c.key, v, data.groupKey);
  if(c.key === 'contractNo' && v) return `<button type="button" class="rp-link mono" onclick="openContract(${jsArg(v)})">${escapeHtml(v)}</button>`;
  if(c.key === 'phone' && v) return `<span dir="ltr">${escapeHtml(v)}</span>`;
  if(c.key === 'extra'){ const ar = LANG === 'ar' && r.extraAr ? r.extraAr : v; return `${escapeHtml(r.icon || '')} ${escapeHtml(ar)}${r.unit === 'night' ? ` <small class="ct-muted">(${escapeHtml(t('ep.perNight'))})</small>` : ''}`; }
  return `<span dir="auto">${escapeHtml(text)}</span>`;
}
const rpHead = (c, data) => c.key === 'group' ? t('rp.g.' + (data.groupKey || 'group')) : t('rp.c.' + c.key);

function reportHtml(data){
  const cols = data.columns || [];
  const hasTotals = cols.some(c => data.totals && data.totals[c.key] !== undefined);
  return `
    ${(data.summary || []).length ? `<div class="rp-tiles">${data.summary.map(s => `
      <div class="rp-tile"><span>${escapeHtml(t('rp.c.' + s.key))}</span><b>${s.type === 'money' ? fmtMoney(s.value) : fmtNum(s.value)}</b></div>`).join('')}</div>` : ''}
    ${data.rows.length ? `
      <div class="rp-meta ct-muted">${escapeHtml(tn('rp.rowsN', (data.rows.length)))}${data.truncated ? (sep()) + escapeHtml(t('rp.truncated')) : ''}</div>
      <div class="rp-table-wrap" data-lenis-prevent>
        <table class="rp-table">
          <thead><tr>${cols.map(c => `<th class="${c.type === 'money' || c.type === 'num' || c.type === 'pct' ? 'num' : ''}">${escapeHtml(rpHead(c, data))}</th>`).join('')}</tr></thead>
          <tbody>${data.rows.map(r => `<tr>${cols.map(c => `<td class="${c.type === 'money' || c.type === 'num' || c.type === 'pct' ? 'num' : ''}">${rpCellHtml(c, r, data)}</td>`).join('')}</tr>`).join('')}</tbody>
          ${hasTotals ? `<tfoot><tr>${cols.map((c, i) => {
            const v = data.totals[c.key];
            return `<td class="${v !== undefined ? 'num' : ''}">${v !== undefined ? (c.type === 'money' ? fmtMoney(v) : c.type === 'pct' ? fmtNum(v) + '%' : fmtNum(v)) : i === 0 ? `<b>${escapeHtml(t('rp.total'))}</b>` : ''}</td>`;
          }).join('')}</tr></tfoot>` : ''}
        </table>
      </div>` : `<p class="empty-state">${escapeHtml(t('rp.empty'))}</p>`}`;
}

// What was filtered, in words (for the printout and the file).
function rpFilterText(){
  const rep = rpList.find(r => r.id === rpState.id);
  const f = rpState.filters;
  const bits = [];
  if(f.trip){ const s = rpTrips.find(x => x._id === f.trip); if(s) bits.push(`${t('rp.f.trip')}: ${loc(s.destination)} ${s.start}`); }
  if(f.season){ const s = rpSeasons.find(x => x._id === f.season); if(s) bits.push(`${t('hj.season')}: ${s.year}`); }
  if(f.from || f.to) bits.push(`${f.from || '…'} ${rarr()} ${f.to || '…'}`);
  if(f.status) bits.push(t('ct.status.' + f.status));
  if(f.days) bits.push(tp(Number(f.days) > 0 ? 'rp.f.nextDays' : 'rp.f.pastDays', Math.abs(f.days)).replace('{n}', Math.abs(f.days)));
  if(f.months) bits.push(tp('rp.f.nextMonths', f.months).replace('{n}', f.months));
  if(f.groupBy && rep) bits.push(`${t('rp.f.groupBy')}: ${t('rp.g.' + f.groupBy)}`);
  return bits.join((sep()));
}

function printReport(){
  const data = rpState.data;
  if(!data) return;
  const sheet = document.getElementById('printSheet');
  sheet.innerHTML = `
    <header class="pr-head">
      ${prBrand(t('rp.r.' + data.id))}
      <div class="pr-ids"><div>${escapeHtml(rpFilterText())}</div></div>
    </header>
    <div class="rp-print">${reportHtml(data)}</div>
    <div class="pr-foot">${escapeHtml(t('pr.printedOn').replace('{d}', new Date().toLocaleString(LANG === 'ar' ? 'ar-EG' : 'en-GB')).replace('{u}', '@' + (session.username || '')))}</div>`;
  return prPrintSheet(sheet);
}

// Download as a CSV file that opens in Excel (with Arabic text kept).
function downloadReport(){
  const data = rpState.data;
  if(!data) return;
  const cols = data.columns;
  const cell = (c, r) => {
    const v = r[c.key];
    if(c.type === 'money' || c.type === 'num' || c.type === 'pct') return v === undefined || v === null ? '' : String(v);
    if(c.key === 'extra') return LANG === 'ar' && r.extraAr ? r.extraAr : (v || '');
    return rpText(c.key, v, data.groupKey);
  };
  const q = (s) => /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  const lines = [cols.map(c => q(rpHead(c, data))).join(',')];
  data.rows.forEach(r => lines.push(cols.map(c => q(cell(c, r))).join(',')));
  if(cols.some(c => data.totals && data.totals[c.key] !== undefined)) lines.push(cols.map((c, i) => data.totals[c.key] !== undefined ? String(data.totals[c.key]) : i === 0 ? q(t('rp.total')) : '').join(','));
  (data.summary || []).forEach(s => lines.push(q(t('rp.c.' + s.key)) + ',' + s.value));
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `report-${data.id}-${new Date().toLocaleDateString('en-CA')}.csv`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

/* ============================================================
   HAJJ — /api/hajj
   Public section (seasons, lottery dates, packages), the client's applications, the
   application form (clients and staff), and the staff workspace (lists, winners, draw, payments).
   ============================================================ */
let hjPublic = [];        // seasons shown on the website
const HJ_STATUS_BADGE = { registered: 'badge-upcoming', won: 'badge-paid', lost: 'badge-done', booked: 'badge-active', cancelled: 'badge-done' };
const HJ_RELATIONS = ['self', 'spouse', 'parent', 'child', 'sibling', 'mahram', 'other'];
const hjBadge = (s) => `<span class="badge ${HJ_STATUS_BADGE[s] || 'badge-upcoming'}">${escapeHtml(t('hj.st.' + s))}</span>`;
const hjPkgName = (p) => (p && (loc(p.name || p) || (p.name ? p.name.en || p.name.ar : ''))) || '—';
const hjAge = (d) => d ? Math.floor((Date.now() - new Date(d + 'T00:00:00')) / 31557600000) : '';

/* ---------- public section ---------- */
async function renderPublicHajj(){
  const section = document.getElementById('hajj');
  if(!section) return;
  try{ hjPublic = await apiFetch('/hajj/public'); }catch(err){ hjPublic = []; }
  section.classList.toggle('hidden', !hjPublic.length);
  document.getElementById('navHajjBtn').classList.toggle('hidden', !hjPublic.length);
  document.getElementById('hajjSeasons').innerHTML = hjPublic.map(s => {
    const l = s.lottery || {};
    const pk = s.packages || [];
    return `
      <div class="hj-season">
        <div class="hj-season-head">
          <div><span class="hj-year">${escapeHtml(t('hj.season'))} ${escapeHtml(s.year)}</span>
            ${loc(s.title) ? `<h3>${escapeHtml(loc(s.title))}</h3>` : ''}</div>
        </div>
        <div class="hj-ways">
          ${l.enabled ? `
            <div class="hj-way hj-way-lottery">
              <div class="hj-way-icon">${ico('ticket')}</div>
              <h4>${escapeHtml(t('hj.lottery'))}</h4>
              <p>${escapeHtml(t('hj.lotteryText'))}</p>
              <ul class="hj-facts">
                ${l.opensAt || l.closesAt ? `<li>${ico('note')} ${escapeHtml(t('hj.registration'))}: ${l.opensAt ? fmtDate(l.opensAt) : '…'} ${rarr()} ${l.closesAt ? fmtDate(l.closesAt) : '…'}</li>` : ''}
                ${l.drawDate ? `<li>${ico('dice')} ${escapeHtml(t('hj.drawDate'))}: ${fmtDateH(l.drawDate)}</li>` : ''}
                ${l.places ? `<li>${ico('users')} ${escapeHtml(tn('hj.placesN', (l.places)))}</li>` : ''}
                <li>${ico('card')} ${escapeHtml(t('hj.fee'))}: ${l.fee ? fmtMoney(l.fee) + ' ' + escapeHtml(t('hj.perPerson')) : escapeHtml(t('hj.free'))}</li>
              </ul>
              <span class="hj-open ${l.open ? 'is-open' : ''}">${escapeHtml(t(l.open ? 'hj.open' : 'hj.closed'))}</span>
              <button class="btn btn-primary" ${l.open && pk.some(p => p.forLottery) ? '' : 'disabled'} onclick="startHajjApply(${jsArg(s._id)}, 'lottery')">${escapeHtml(t('hj.enterLottery'))}</button>
            </div>` : ''}
          ${s.direct && s.direct.enabled ? `
            <div class="hj-way hj-way-direct">
              <div class="hj-way-icon">${ico('landmark')}</div>
              <h4>${escapeHtml(t('hj.direct'))}</h4>
              <p>${escapeHtml(t('hj.directText'))}</p>
              <button class="btn btn-ghost" ${pk.some(p => p.forDirect && p.seatsLeft > 0) ? '' : 'disabled'} onclick="startHajjApply(${jsArg(s._id)}, 'direct')">${escapeHtml(t('hj.bookDirect'))}</button>
            </div>` : ''}
        </div>
        ${pk.length ? `<div class="hj-packages">${pk.map(p => `
          <div class="hj-pkg">
            <div class="hj-pkg-top"><b>${escapeHtml(hjPkgName(p))}</b>${p.level ? `<span class="hj-level">${escapeHtml(p.level)}</span>` : ''}</div>
            ${loc(p.description) ? `<p dir="auto">${escapeHtml(loc(p.description))}</p>` : ''}
            <div class="hj-price">${fmtMoney(p.price)} <small>${escapeHtml(t('hj.perPerson'))}</small></div>
            <div class="hj-pkg-meta">
              <span class="${p.seatsLeft > 0 ? '' : 'ct-neg'}">${p.seatsLeft > 0 ? escapeHtml(tn('hj.seatsLeftN', (p.seatsLeft))) : escapeHtml(t('dash.soldOut'))}</span>
              <span>${[p.forLottery && l.enabled ? t('hj.lottery') : '', p.forDirect && s.direct && s.direct.enabled ? t('hj.direct') : ''].filter(Boolean).map(escapeHtml).join((sep()))}</span>
            </div>
          </div>`).join('')}</div>` : ''}
      </div>`;
  }).join('');
}

// From the public site or the client portal: clients apply; visitors are asked to log in first.
function startHajjApply(seasonId, type){
  if(!session){
    alert(t('hj.loginFirst'));
    goPortalTab('login');
    return;
  }
  if(session.type !== 'client'){ goPortal(); setTimeout(() => openHajjForm({ seasonId, type, staff: true }), 600); return; }
  openHajjForm({ seasonId, type, staff: false });
}

/* ---------- the client's own applications ---------- */
async function renderClientHajj(){
  const box = document.getElementById('clientHajjBox');
  if(!box) return;
  let mine = [];
  try{ [mine, hjPublic] = await Promise.all([apiFetch('/hajj/mine'), apiFetch('/hajj/public')]); }
  catch(err){ box.innerHTML = `<p class="auth-error">${escapeHtml(err.message)}</p>`; return; }
  const canLottery = hjPublic.find(s => s.lottery && s.lottery.open);
  const canDirect = hjPublic.find(s => s.direct && s.direct.enabled);
  box.innerHTML = `
    ${mine.length ? mine.map(a => `
      <div class="hj-mine">
        <div class="hj-mine-head">
          <b>${escapeHtml(t(a.type === 'lottery' ? 'hj.lottery' : 'hj.direct'))}${sep()}${escapeHtml(a.seasonYear || '')}</b>
          ${hjBadge(a.status)}
        </div>
        <div class="ct-muted mono">${escapeHtml(a.appNo)}${sep()}${escapeHtml(hjPkgName(a.packageName))}${sep()}${ico('user')} ${localizeNumber(a.persons)}</div>
        ${a.status === 'cancelled' ? `<div class="hj-mine-people">${a.applicants.map(p => `<span><bdi>${escapeHtml(p.name)}</bdi></span>`).join('')}</div>` : `
          ${a.docsMissing ? `<p class="hj-docs-warn">${ico('clip')} ${escapeHtml(tn('hj.papersMissing', (a.docsMissing)))}</p>` : `<p class="hj-docs-ok">${ico('clip')} ${escapeHtml(t('hj.papersDone'))}</p>`}
          <div class="hj-mine-docs">${a.applicants.map((p, i) => `<div class="hj-mine-person"><b><bdi>${escapeHtml(p.name)}</bdi></b>${hjDocsHtml(a, i, p, { view: true, edit: true })}</div>`).join('')}</div>`}
        ${a.status === 'won' ? `<p class="hj-won-note">${escapeHtml(t('hj.wonNote'))}</p>` : ''}
        ${a.status === 'lost' ? `<p class="ct-muted">${escapeHtml(t('hj.lostNote'))}</p>` : ''}
        ${a.due ? `<div class="hj-money"><span>${escapeHtml(t('pay.due'))} <b>${fmtMoney(a.due)}</b></span><span>${escapeHtml(t('pay.paid'))} <b>${fmtMoney(a.paid)}</b></span><span class="${a.remaining > 0 ? 'ct-neg' : ''}">${escapeHtml(t('pay.remaining'))} <b>${fmtMoney(a.remaining)}</b></span></div>` : ''}
        ${['registered', 'booked'].includes(a.status) && !a.paid ? `<button class="small-btn" onclick="cancelMyHajj(${jsArg(a._id)})">${escapeHtml(t('hj.cancelMine'))}</button>` : ''}
      </div>`).join('') : `<p class="empty-state">${escapeHtml(t(hjPublic.length ? 'hj.noneYet' : 'hj.noSeason'))}</p>`}
    <div class="hj-mine-actions">
      ${canLottery ? `<button class="btn btn-primary" onclick="openHajjForm({ seasonId: ${jsArg(canLottery._id)}, type: 'lottery' })">${ico('ticket')} ${escapeHtml(t('hj.enterLottery'))}</button>` : ''}
      ${canDirect ? `<button class="btn btn-ghost" onclick="openHajjForm({ seasonId: ${jsArg(canDirect._id)}, type: 'direct' })">${ico('landmark')} ${escapeHtml(t('hj.bookDirect'))}</button>` : ''}
    </div>`;
}

async function cancelMyHajj(id){
  if(!await ffConfirm(t('hj.cancelConfirm'))) return;
  try{ await apiFetch('/hajj/mine/' + encodeURIComponent(id) + '/cancel', { method: 'PATCH' }); }
  catch(err){ alert(err.message); return; }
  renderClientHajj();
  renderPublicHajj();
}

/* ---------- the application form (clients and staff) ---------- */
let hjForm = null; // { season, type, staff, people: [...] }
const hjNewPerson = (rel = 'self') => ({ name: '', idType: 'national', idNumber: '', birthDate: '', gender: '', phone: '', relation: rel });

async function openHajjForm({ seasonId, type, staff }){
  staff = !!staff || (session && session.type !== 'client');
  let seasons;
  try{ seasons = staff ? await apiFetch('/hajj/seasons') : await apiFetch('/hajj/public'); }
  catch(err){ alert(err.message); return; }
  const season = seasons.find(s => s._id === seasonId) || seasons[0];
  if(!season){ alert(t('hj.noSeason')); return; }
  const me = !staff && session ? { name: session.displayName || '', phone: '' } : null;
  hjForm = { season, type: type || 'lottery', staff, people: [{ ...hjNewPerson('self'), name: me ? me.name : '' }] };
  openModal('hajjModal');
  drawHajjForm();
}

function hjReadForm(){
  const f = document.getElementById('hajjForm');
  if(!f) return;
  hjForm.packageId = f.packageId ? f.packageId.value : '';
  f.querySelectorAll('.hj-person').forEach((row, i) => {
    const p = hjForm.people[i];
    row.querySelectorAll('[data-p]').forEach(el => { p[el.dataset.p] = el.value; });
  });
}

function drawHajjForm(){
  const s = hjForm.season;
  const pk = (s.packages || []).filter(p => p.active !== false && (hjForm.type === 'lottery' ? p.forLottery : p.forDirect));
  if(!pk.some(p => p._id === hjForm.packageId)) hjForm.packageId = (pk.find(p => hjForm.type === 'lottery' || p.seatsLeft >= hjForm.people.length) || pk[0] || {})._id || '';
  const pkg = pk.find(p => p._id === hjForm.packageId);
  const n = hjForm.people.length;
  const lotteryOn = s.lottery && s.lottery.enabled, directOn = s.direct && s.direct.enabled;
  const fee = (s.lottery && s.lottery.fee) || 0;
  const terms = loc(s.terms);
  document.getElementById('hajjBody').innerHTML = `
    <h3>${ico('landmark')} ${escapeHtml(t('hj.formTitle'))} <span class="ct-muted">${escapeHtml(s.year)}</span></h3>
    <form id="hajjForm" onsubmit="return submitHajjForm(event)" novalidate>
      <div class="hj-type">
        ${lotteryOn ? `<button type="button" class="${hjForm.type === 'lottery' ? 'is-on' : ''}" onclick="hjReadForm(); hjForm.type = 'lottery'; drawHajjForm()">${ico('ticket')} ${escapeHtml(t('hj.lottery'))}<small>${escapeHtml(t('hj.lotteryShort'))}</small></button>` : ''}
        ${directOn ? `<button type="button" class="${hjForm.type === 'direct' ? 'is-on' : ''}" onclick="hjReadForm(); hjForm.type = 'direct'; drawHajjForm()">${ico('landmark')} ${escapeHtml(t('hj.direct'))}<small>${escapeHtml(t('hj.directShort'))}</small></button>` : ''}
      </div>
      ${hjForm.type === 'lottery' && !(s.lottery && (s.lottery.open ?? s.lotteryOpen)) ? `<p class="bk-sum-warn">${escapeHtml(t(hjForm.staff ? 'hj.closedStaff' : 'hj.closedNote'))}</p>` : ''}

      <div class="bk-step"><span class="bk-num">1</span>${escapeHtml(t('hj.pickPackage'))}</div>
      <div class="hj-pkg-pick">${pk.length ? pk.map(p => `
        <label class="hj-pkg-opt ${p._id === hjForm.packageId ? 'is-on' : ''} ${hjForm.type === 'direct' && p.seatsLeft < n ? 'is-full' : ''}">
          <input type="radio" name="packageId" value="${escapeAttr(p._id)}" ${p._id === hjForm.packageId ? 'checked' : ''} ${hjForm.type === 'direct' && p.seatsLeft < n ? 'disabled' : ''} onchange="hjReadForm(); drawHajjForm()">
          <b>${escapeHtml(hjPkgName(p))}</b>${p.level ? ` <span class="hj-level">${escapeHtml(p.level)}</span>` : ''}
          <span>${fmtMoney(p.price)} ${escapeHtml(t('hj.perPerson'))}</span>
          <span class="ct-muted">${escapeHtml(tn('hj.seatsLeftN', (Math.max(0, p.seatsLeft || 0))))}</span>
        </label>`).join('') : `<p class="empty-state">${escapeHtml(t('hj.noPackages'))}</p>`}</div>

      <div class="bk-step"><span class="bk-num">2</span>${escapeHtml(t('hj.people'))}</div>
      <p class="role-note" style="margin:-4px 0 10px;">${escapeHtml(t('hj.peopleHint'))}</p>
      <div class="hj-people">${hjForm.people.map((p, i) => `
        <div class="hj-person" data-i="${i}">
          <div class="hj-person-head"><b>${escapeHtml(t('hj.personN').replace('{n}', localizeNumber(i + 1)))}</b>
            ${i > 0 ? `<button type="button" class="small-btn" onclick="hjReadForm(); hjForm.people.splice(${i}, 1); drawHajjForm()">${escapeHtml(t('admin.remove'))}</button>` : ''}</div>
          <div class="hj-grid">
            <label class="hj-wide">${escapeHtml(t('hj.fullName'))}<input data-p="name" maxlength="120" dir="auto" value="${escapeAttr(p.name)}" placeholder="${escapeAttr(t('hj.fullNamePh'))}"></label>
            <label>${escapeHtml(t('hj.idType'))}<select data-p="idType" onchange="hjReadForm(); drawHajjForm()">${ddOptionsHtml('hajjIdType', p.idType || 'national')}</select></label>
            <label>${escapeHtml(t(p.idType === 'passport' ? 'hj.passportNo' : 'hj.nationalIdNo'))}<input data-p="idNumber" maxlength="20" dir="ltr" inputmode="${p.idType === 'passport' ? 'text' : 'numeric'}" value="${escapeAttr(p.idNumber)}"></label>
            ${p.idType === 'passport' ? `
              <label>${escapeHtml(t('hj.birthDate'))}<input type="date" data-p="birthDate" value="${escapeAttr(p.birthDate)}"></label>
              <label>${escapeHtml(t('hj.gender'))}<select data-p="gender"><option value=""></option>${ddOptionsHtml('hajjGender', p.gender)}</select></label>` : ''}
            <label>${escapeHtml(t('hj.mobile'))}${i === 0 ? '' : ' <small>(' + escapeHtml(t('hj.optional')) + ')</small>'}<input data-p="phone" inputmode="tel" maxlength="20" dir="ltr" value="${escapeAttr(p.phone)}"></label>
            <label>${escapeHtml(t('hj.relation'))}<select data-p="relation">${ddOptionsHtml('hajjRelation', p.relation)}</select></label>
          </div>
          ${hjFormDocsHtml(p, i)}
        </div>`).join('')}</div>
      ${n < 10 ? `<button type="button" class="small-btn" onclick="hjReadForm(); hjForm.people.push(hjNewPerson('spouse')); drawHajjForm()">+ ${escapeHtml(t('hj.addPerson'))}</button>` : ''}

      <div class="bk-step"><span class="bk-num">3</span>${escapeHtml(t('hj.more'))}</div>
      <label class="ct-check"><input type="checkbox" name="performedBefore" ${hjForm.performedBefore ? 'checked' : ''} onchange="hjForm.performedBefore = this.checked"> ${escapeHtml(t('hj.performedBefore'))}</label>
      ${hjForm.staff ? `<div class="hj-grid" style="margin-top:10px;">
        <label>${escapeHtml(t('hj.contractNo'))} <small>(${escapeHtml(t('hj.optional'))})</small><input name="contractNo" maxlength="40" dir="ltr" value="${escapeAttr(hjForm.contractNo || '')}" oninput="hjForm.contractNo = this.value"></label>
        <label>${escapeHtml(t('hj.clientAccount'))} <small>(${escapeHtml(t('hj.optional'))})</small><input name="username" maxlength="60" dir="ltr" value="${escapeAttr(hjForm.username || '')}" oninput="hjForm.username = this.value"></label>
      </div>` : ''}
      <textarea name="notes" rows="2" maxlength="500" dir="auto" class="bk-notes" placeholder="${escapeAttr(t('hj.notesPh'))}" oninput="hjForm.notes = this.value">${escapeHtml(hjForm.notes || '')}</textarea>
      ${terms && !hjForm.staff ? `<div class="hj-terms"><b>${escapeHtml(t('hj.terms'))}</b><p dir="auto">${escapeHtml(terms)}</p>
        <label class="ct-check"><input type="checkbox" name="agree" ${hjForm.agree ? 'checked' : ''} onchange="hjForm.agree = this.checked"> ${escapeHtml(t('hj.agree'))}</label></div>` : ''}

      <div class="bk-summary">
        ${pkg ? `<b>${escapeHtml(hjPkgName(pkg))}</b>${sep()}${ico('user')} ${localizeNumber(n)}
          <span class="bk-sum-fees">${hjForm.type === 'lottery'
            ? `${escapeHtml(t('hj.feeNow'))}: <b>${fee ? fmtMoney(fee * n) : escapeHtml(t('hj.free'))}</b>${sep()}${escapeHtml(t('hj.ifWin'))}: <b>${fmtMoney(pkg.price * n)}</b>`
            : `${escapeHtml(t('hj.total'))}: <b>${fmtMoney(pkg.price * n)}</b>`}</span>` : ''}
      </div>
      <div class="ct-form-actions">
        <button type="submit" class="btn btn-primary" ${pkg ? '' : 'disabled'}>${escapeHtml(t(hjForm.type === 'lottery' ? 'hj.submitLottery' : 'hj.submitDirect'))}</button>
        <button type="button" class="btn btn-ghost" onclick="closeModal('hajjModal')">${escapeHtml(t('ct.cancelEdit'))}</button>
        <span class="auth-error" id="hajjError" style="margin:0;"></span>
      </div>
    </form>`;
}

async function submitHajjForm(e){
  e.preventDefault();
  hjReadForm();
  const err = document.getElementById('hajjError');
  const btn = document.querySelector('#hajjForm [type="submit"]');
  err.textContent = '';
  document.querySelectorAll('#hajjForm .has-error').forEach(x => x.classList.remove('has-error'));
  // Every person's ID papers must be chosen before applying.
  const missingIdx = hjForm.people.findIndex(p => hjDocKinds(p).some(k => !(p.files || {})[k]));
  if(missingIdx >= 0){
    err.textContent = t('hj.papersRequired').replace('{n}', localizeNumber(missingIdx + 1));
    const row = document.querySelectorAll('#hajjForm .hj-person')[missingIdx];
    if(row){ row.querySelector('.hj-form-docs').classList.add('has-error'); row.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    return false;
  }
  btn.disabled = true;
  const body = {
    seasonId: hjForm.season._id, type: hjForm.type, packageId: hjForm.packageId,
    applicants: hjForm.people.map(p => ({ ...p, name: p.name.trim(), idNumber: p.idNumber.trim() })),
    performedBefore: !!hjForm.performedBefore, notes: (hjForm.notes || '').trim(), agree: !!hjForm.agree,
    contractNo: hjForm.staff ? (hjForm.contractNo || '').trim() : undefined, username: hjForm.staff ? (hjForm.username || '').trim() : undefined
  };
  try{
    const made = await apiFetch(hjForm.staff ? '/hajj/applications' : '/hajj/apply', { method: 'POST', body: JSON.stringify(body) });
    btn.textContent = t('hj.uploading');
    const up = await uploadFormDocs(made);
    document.getElementById('hajjBody').innerHTML = `
      <div class="bk-done">
        <div class="bk-check">✓</div>
        <h3>${escapeHtml(t(made.type === 'lottery' ? 'hj.doneLottery' : 'hj.doneDirect'))}</h3>
        <p class="role-note">${escapeHtml(t('hj.doneNo').replace('{n}', made.appNo))}</p>
        ${up.sent ? `<p class="role-note">${ico('clip')} ${escapeHtml(tp('hj.papersSent', up.sent).replace('{n}', up.sent))}</p>` : `<p class="role-note">${ico('clip')} ${escapeHtml(t('hj.papersLater'))}</p>`}
        ${up.failed.length ? `<p class="bk-sum-warn">${up.failed.map(escapeHtml).join('<br>')}</p>` : ''}
        ${made.due ? `<p class="role-note">${escapeHtml(t('hj.donePay').replace('{n}', fmtMoney(made.due).replace(/<[^>]+>/g, '')))}</p>` : ''}
        <div class="ct-form-actions" style="justify-content:center;"><button class="btn btn-primary" onclick="closeModal('hajjModal')">${escapeHtml(t('ct.close'))}</button></div>
      </div>`;
    if(session && session.type === 'client') renderClientHajj(); else renderHajjWorkspace();
    renderPublicHajj();
  }catch(e2){
    err.textContent = e2.message;
    const d = e2.data || {};
    if(typeof d.index === 'number'){
      const row = document.querySelectorAll('#hajjForm .hj-person')[d.index];
      const el = row && row.querySelector(`[data-p="${d.field || 'name'}"]`);
      if(el){ el.classList.add('has-error'); el.focus(); }
    }
    btn.disabled = false;
  }
  return false;
}

/* ---------- Hajj ID papers (private uploads) ----------
   Each person needs both sides of the national ID (or the passport page) and a personal photo.
   Files are only ever fetched with the logged-in person's token. */
const hjDocKinds = (p) => p.idType === 'passport' ? ['passport', 'photo'] : ['idFront', 'idBack', 'photo'];
const HJ_DOC_ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf';

// The papers of person i on application a: done / missing, with view, upload and remove buttons.
function hjDocsHtml(a, i, p, { view, edit }){
  return `<div class="hj-docs">${hjDocKinds(p).map(k => {
    const d = (a.documents || []).find(x => x.person === i && x.kind === k);
    return `<span class="hj-doc ${d ? 'is-done' : ''}">
      <span>${d ? '✓' : '○'} ${escapeHtml(t('hj.doc.' + k))}</span>
      ${d && view ? `<button type="button" class="hj-doc-btn" onclick="viewHajjDoc(${jsArg(a._id)}, ${jsArg(d._id)})">${escapeHtml(t('hj.view'))}</button>` : ''}
      ${edit && a.status !== 'cancelled' ? `<label class="hj-doc-btn">${escapeHtml(t(d ? 'hj.replace' : 'hj.upload'))}<input type="file" accept="${HJ_DOC_ACCEPT}" onchange="uploadHajjDoc(${jsArg(a._id)}, ${i}, '${k}', this)"></label>` : ''}
      ${d && edit && a.status !== 'cancelled' ? `<button type="button" class="hj-doc-btn hj-doc-del" title="${escapeAttr(t('admin.remove'))}" onclick="deleteHajjDoc(${jsArg(a._id)}, ${jsArg(d._id)})">×</button>` : ''}
    </span>`;
  }).join('')}</div>`;
}

const hjRefresh = () => (session && session.type === 'client' ? renderClientHajj() : renderHajjWorkspace());

async function uploadHajjDoc(appId, person, kind, input){
  const file = input.files && input.files[0];
  if(!file) return;
  if(file.size > 6 * 1024 * 1024){ alert(t('hj.fileTooBig')); input.value = ''; return; }
  const fd = new FormData();
  fd.append('person', person); fd.append('kind', kind); fd.append('file', file);
  const label = input.closest('.hj-doc');
  if(label) label.classList.add('is-busy');
  try{ await apiFetch(`/hajj/applications/${encodeURIComponent(appId)}/documents`, { method: 'POST', body: fd }); }
  catch(err){ alert(err.message); }
  hjRefresh();
}

async function deleteHajjDoc(appId, docId){
  if(!await ffConfirm(t('hj.docDeleteConfirm'))) return;
  try{ await apiFetch(`/hajj/applications/${encodeURIComponent(appId)}/documents/${encodeURIComponent(docId)}`, { method: 'DELETE' }); }
  catch(err){ alert(err.message); return; }
  hjRefresh();
}

// Open a private file: fetched with the token, shown from memory (never a public link).
async function viewHajjDoc(appId, docId){
  const win = window.open('', '_blank'); // opened now so pop-up blockers allow it
  try{
    const res = await fetch(`${API_BASE}/hajj/applications/${encodeURIComponent(appId)}/documents/${encodeURIComponent(docId)}`, { credentials: 'include', headers: apiAuthHeaders() });
    if(!res.ok) throw new Error((await res.json().catch(() => ({}))).error || t('hj.fileNotFound'));
    const url = URL.createObjectURL(await res.blob());
    if(win) win.location = url; else window.open(url, '_blank');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }catch(err){ if(win) win.close(); alert(err.message); }
}

// After a new application is saved: send the papers chosen in the form, one by one.
async function uploadFormDocs(app){
  const jobs = [];
  hjForm.people.forEach((p, i) => Object.entries(p.files || {}).forEach(([kind, file]) => { if(file && hjDocKinds(p).includes(kind)) jobs.push({ i, kind, file, name: p.name }); }));
  const failed = [];
  for(const j of jobs){
    const fd = new FormData();
    fd.append('person', j.i); fd.append('kind', j.kind); fd.append('file', j.file);
    try{ await apiFetch(`/hajj/applications/${encodeURIComponent(app._id)}/documents`, { method: 'POST', body: fd }); }
    catch(err){ failed.push(`${j.name}: ${t('hj.doc.' + j.kind)} — ${err.message}`); }
  }
  return { sent: jobs.length - failed.length, failed };
}

// File pickers inside the application form (kept in hjForm, since a redraw empties file inputs).
function hjFormDocsHtml(p, i){
  p.files = p.files || {};
  return `<div class="hj-form-docs"><span class="hj-form-docs-title">${ico('clip')} ${escapeHtml(t('hj.papers'))}</span>${hjDocKinds(p).map(k => `
    <label class="hj-doc ${p.files[k] ? 'is-done' : ''}">
      <span>${p.files[k] ? '✓' : '○'} ${escapeHtml(t('hj.doc.' + k))}</span>
      <span class="hj-doc-name">${p.files[k] ? escapeHtml(p.files[k].name.slice(0, 28)) : escapeHtml(t('hj.chooseFile'))}</span>
      <input type="file" accept="${HJ_DOC_ACCEPT}" onchange="hjPickFile(${i}, '${k}', this)">
    </label>`).join('')}</div>`;
}
function hjPickFile(i, kind, input){
  const f = input.files && input.files[0];
  if(f && f.size > 6 * 1024 * 1024){ alert(t('hj.fileTooBig')); return; }
  hjReadForm();
  hjForm.people[i].files = hjForm.people[i].files || {};
  hjForm.people[i].files[kind] = f || null;
  drawHajjForm();
}

/* ============================================================
   CLIENTS: link their contract, book trips themselves (with photos), upload missing photos
   ============================================================ */

// "Link my contract": the owner's name, the contract number and a mobile number written in it.
function linkContractFormHtml(compact){
  return `
    <form class="cl-link ${compact ? 'is-compact' : ''}" onsubmit="return linkMyContract(event)">
      <b>${ico('link')} ${escapeHtml(t('cl.linkTitle'))}</b>
      <p class="ct-muted">${escapeHtml(t('cl.linkHint'))}</p>
      <div class="hj-grid">
        <label>${escapeHtml(t('cl.linkNo'))}<input name="contractNo" required maxlength="40" dir="ltr"></label>
        <label>${escapeHtml(t('cl.linkName'))}<input name="ownerName" required maxlength="120" dir="auto"></label>
        <label>${escapeHtml(t('cl.linkPhone'))}<input name="phone" required inputmode="tel" maxlength="20" dir="ltr"></label>
      </div>
      <div class="ct-form-actions"><button type="submit" class="btn btn-primary">${escapeHtml(t('cl.linkBtn'))}</button><span class="auth-error cl-link-msg" style="margin:0;"></span></div>
    </form>`;
}
async function linkMyContract(e){
  e.preventDefault();
  const f = e.target;
  const msg = f.querySelector('.cl-link-msg');
  msg.textContent = '';
  try{
    await apiFetch('/me/link-contract', { method: 'POST', body: JSON.stringify({ contractNo: f.contractNo.value.trim(), ownerName: f.ownerName.value.trim(), phone: f.phone.value.trim() }) });
    renderClientDashboard();
  }catch(err){ msg.textContent = err.message; }
  return false;
}

/* ---------- the client's booking window ---------- */
let cbState = null; // { trip, contracts, contractNo, people: [{ name, age, x: {}, files: {} }], hotels: {} }
const CB_KINDS = ['photo', 'passport'];

async function openClientBooking(scheduleId){
  let trips, contracts;
  try{ [trips, contracts] = await Promise.all([apiFetch('/schedule'), apiFetch('/me/contracts'), loadBkCatalog(scheduleId)]); }
  catch(err){ alert(err.message); return; }
  const trip = trips.find(s => s._id === scheduleId);
  if(!trip){ alert(t('bk.noTrips')); return; }
  const usable = contracts.filter(c => !c.blocked && c.status !== 'cancelled');
  cbState = { trip, contracts: usable, contractNo: usable[0] ? usable[0].contractNo : '', people: [], hotels: {} };
  if(usable[0]) cbState.people = [{ name: usable[0].clientName, age: 'adult', x: {}, files: {} }];
  openModal('hajjModal');
  drawClientBooking();
}

const cbContract = () => cbState.contracts.find(c => c.contractNo === cbState.contractNo);
function cbRead(){
  document.querySelectorAll('#cbForm .cb-person').forEach((row, i) => {
    const p = cbState.people[i];
    p.name = row.querySelector('[data-p="name"]').value;
    p.age = row.querySelector('[data-p="age"]').value;
    row.querySelectorAll('input[data-x]').forEach(cb => { p.x[cb.dataset.x] = cb.checked; });
  });
  const g = document.querySelector('#cbForm select[data-cb-gender]');
  if(g) cbState.gender = g.value;
}
// One room per up to 4 people (a family of 4 in one room), like the staff booking window.
function cbRoomPlan(){
  let n = cbState.people.filter(p => p.age !== 'infant').length || 1;
  const plan = [0, 0, 0, 0, 0, 0];
  while(n > 0){ const take = n > 6 ? 4 : n; plan[take - 1]++; n -= take; }
  return { makkah: plan, madinah: plan };
}
function cbNights(){
  const trip = cbState.trip, c = cbContract();
  if(!c || !c.nights) return 0;
  const rooms = cbRoomPlan().makkah.reduce((s, v) => s + v, 0) || 1;
  const mk = Number(trip.makkah && trip.makkah.nights) || 0, md = Number(trip.madinah && trip.madinah.nights) || 0;
  return (mk || md) && !Number(trip.nights) ? (mk + md) * rooms : (trip.tripNights || 0) * rooms;
}
function cbFee(p){
  let s = 0;
  bkTickable(cbContract() && cbContract().gift).filter(it => it.unit !== 'night').forEach(it => { if(p.x[it.key]) s += it.prices[p.age] || 0; });
  return s;
}
function cbTotal(){
  return cbState.people.reduce((s, p) => s + cbFee(p), 0);
}

function drawClientBooking(){
  const s = cbState, trip = s.trip, c = cbContract();
  const box = document.getElementById('hajjBody');
  if(!s.contracts.length){
    box.innerHTML = `<h3>${ico('plane')} ${escapeHtml(t('cb.title'))}</h3><p class="role-note">${escapeHtml(t('cb.needContract'))}</p>${linkContractFormHtml(true)}`;
    return;
  }
  const max = (c && (c.maxTravelers || c.pax)) || 1;
  const items = bkTickable(c && c.gift).filter(it => it.unit !== 'night');
  const need = cbNights();
  const short = c && c.nights && c.nights.total > 0 && need > c.nights.balance;
  box.innerHTML = `
    <h3>${ico('plane')} ${escapeHtml(t('cb.title'))}: ${escapeHtml(loc(trip.destination))} <span class="ct-muted">${fmtDate(trip.start)} ${rarr()} ${fmtDate(trip.end)}</span></h3>
    <form id="cbForm" onsubmit="return submitClientBooking(event)" novalidate>
      <div class="hj-grid">
        <label>${escapeHtml(t('cb.contract'))}<select onchange="cbRead(); cbState.contractNo = this.value; drawClientBooking()">
          ${s.contracts.map(x => `<option value="${escapeAttr(x.contractNo)}" ${x.contractNo === s.contractNo ? 'selected' : ''}>${escapeHtml(x.contractNo)}${x.nights ? (sep()) + escapeHtml(t('bk.nightsLeft').replace('{n}', localizeNumber(x.nights.balance)).replace('{t}', nightsWord(x.nights.total))) : ''}</option>`).join('')}</select></label>
      </div>
      ${c && c.pax === 1 && !c.gift && s.people.length === 1 ? `<div class="sr-pick"><b>${ico('bed')} ${escapeHtml(t('sr.title'))}</b><span class="role-note">${escapeHtml(t('sr.hint'))}</span>
        <label>${escapeHtml(t('sr.who'))} <select data-cb-gender onchange="cbRead()">${['', ...ddValues('roomGender', s.gender || c.roomGender)].map(g => `<option value="${g}" ${(s.gender || c.roomGender || '') === g ? 'selected' : ''}>${g ? escapeHtml(t('rm.g.' + g)) : '—'}</option>`).join('')}</select></label></div>` : ''}
      <div class="bk-step"><span class="bk-num">1</span>${escapeHtml(t('cb.people'))} <span class="ct-muted">(${escapeHtml(t('cb.upTo').replace('{n}', localizeNumber(max)))})</span></div>
      <p class="role-note" style="margin:-4px 0 10px;">${escapeHtml(t('cb.photoHint'))}</p>
      <div class="hj-people">${s.people.map((p, i) => `
        <div class="hj-person cb-person">
          <div class="hj-person-head"><b>${escapeHtml(t('hj.personN').replace('{n}', localizeNumber(i + 1)))}</b>${i > 0 ? `<button type="button" class="small-btn" onclick="cbRead(); cbState.people.splice(${i}, 1); drawClientBooking()">${escapeHtml(t('admin.remove'))}</button>` : ''}</div>
          <div class="hj-grid">
            <label class="hj-wide">${escapeHtml(t('cb.nameAsPassport'))}<input data-p="name" maxlength="100" dir="auto" value="${escapeAttr(p.name)}"></label>
            <label>${escapeHtml(t('bk.age'))}<select data-p="age" onchange="cbRead(); drawClientBooking()">${ddOptionsHtml('age', p.age)}</select></label>
          </div>
          ${items.length ? `<div class="cb-extras">${items.map(it => `<label class="bk-x"><input type="checkbox" data-x="${escapeAttr(it.key)}" ${p.x[it.key] ? 'checked' : ''} onchange="cbRead(); drawClientBooking()"> ${escapeHtml(it.icon)} ${escapeHtml(xName(it))}</label>`).join('')}</div>` : ''}
          <div class="hj-form-docs ${s.showMissing && CB_KINDS.some(k => !p.files[k]) ? 'has-error' : ''}"><span class="hj-form-docs-title">${ico('clip')} ${escapeHtml(t('cb.photos'))}</span>${CB_KINDS.map(k => `
            <label class="hj-doc ${p.files[k] ? 'is-done' : ''}"><span>${p.files[k] ? '✓' : '○'} ${escapeHtml(t('cb.doc.' + k))}</span>
              <span class="hj-doc-name">${p.files[k] ? escapeHtml(p.files[k].name.slice(0, 28)) : escapeHtml(t('hj.chooseFile'))}</span>
              <input type="file" accept="${HJ_DOC_ACCEPT}" onchange="cbPickFile(${i}, '${k}', this)"></label>`).join('')}</div>
        </div>`).join('')}</div>
      ${s.people.length < max ? `<button type="button" class="small-btn" onclick="cbRead(); cbState.people.push({ name: '', age: 'adult', x: {}, files: {} }); drawClientBooking()">+ ${escapeHtml(t('hj.addPerson'))}</button>` : ''}
      <textarea id="cbNotes" rows="2" maxlength="500" dir="auto" class="bk-notes" placeholder="${escapeAttr(t('bk.notesPh'))}">${escapeHtml(s.notes || '')}</textarea>
      <div class="bk-summary">
        <span>${ico('user')} ${localizeNumber(s.people.length)}</span>
        ${need ? `<span>${ico('moon')} ${escapeHtml(t('bk.nightsUse').replace('{n}', nightsWord(need)))}</span>` : ''}
        ${short ? `<span class="bk-sum-warn">${ico('ban')} ${escapeHtml(t(c.nights.balance > 0 ? 'bk.nightsNotEnough' : 'bk.contractFinished').replace('{n}', localizeNumber(c.nights.balance)).replace('{t}', localizeNumber(need)))}</span>` : ''}
      </div>
      <div class="ct-form-actions">
        <button type="submit" class="btn btn-primary" ${short ? 'disabled' : ''}>${escapeHtml(t('cb.submit'))}</button>
        <button type="button" class="btn btn-ghost" onclick="closeModal('hajjModal')">${escapeHtml(t('ct.cancelEdit'))}</button>
        <span class="auth-error" id="cbError" style="margin:0;"></span>
      </div>
    </form>
    <details class="cl-link-more"><summary>${escapeHtml(t('cl.linkAnother'))}</summary>${linkContractFormHtml(true)}</details>`;
}

function cbPickFile(i, kind, input){
  const f = input.files && input.files[0];
  if(f && f.size > 6 * 1024 * 1024){ alert(t('hj.fileTooBig')); return; }
  cbRead();
  cbState.people[i].files[kind] = f || null;
  drawClientBooking();
}

async function submitClientBooking(e){
  e.preventDefault();
  cbRead();
  cbState.notes = (document.getElementById('cbNotes') || {}).value || '';
  const err = document.getElementById('cbError');
  const btn = document.querySelector('#cbForm [type="submit"]');
  if(cbState.people.some(p => !p.name.trim())){ err.textContent = t('bk.namesNeeded'); return false; }
  // Photos are optional here: missing ones can be uploaded later from "My reservations".
  btn.disabled = true;
  try{
    const made = await apiFetch('/me/reservations', { method: 'POST', body: JSON.stringify({
      contractNo: cbState.contractNo, scheduleId: cbState.trip._id, notes: cbState.notes.trim(), roomPlan: cbRoomPlan(),
      gender: cbState.gender || (cbContract() && cbContract().roomGender) || undefined,
      travelers: cbState.people.map(p => ({ name: p.name.trim(), age: p.age, extras: Object.keys(p.x).filter(k => p.x[k]) }))
    }) });
    btn.textContent = t('hj.uploading');
    const failed = [];
    for(let i = 0; i < cbState.people.length; i++){
      for(const k of CB_KINDS){
        if(!cbState.people[i].files[k]) continue; // not added now: can be uploaded later
        const fd = new FormData();
        fd.append('person', i); fd.append('kind', k); fd.append('file', cbState.people[i].files[k]);
        try{ await apiFetch('/booking-docs/' + encodeURIComponent(made._id), { method: 'POST', body: fd }); }
        catch(x){ failed.push(`${cbState.people[i].name}: ${t('cb.doc.' + k)} — ${x.message}`); }
      }
    }
    document.getElementById('hajjBody').innerHTML = `
      <div class="bk-done"><div class="bk-check">✓</div><h3>${escapeHtml(t('cb.done'))}</h3>
        <p class="role-note">${escapeHtml(loc(cbState.trip.destination))}${sep()}${fmtDate(made.start)}${sep()}${ico('user')} ${localizeNumber(made.travelers.length)}</p>
        <p class="role-note">${escapeHtml(t('cb.waitApproval'))}</p>
        ${failed.length ? `<p class="bk-sum-warn">${failed.map(escapeHtml).join('<br>')}<br>${escapeHtml(t('cb.uploadLater'))}</p>`
          : cbState.people.some(p => CB_KINDS.some(k => !p.files[k])) ? `<p class="role-note">${escapeHtml(t('cb.photosLater'))}</p>` : ''}
        <div class="ct-form-actions" style="justify-content:center;"><button class="btn btn-primary" onclick="closeModal('hajjModal')">${escapeHtml(t('ct.close'))}</button></div></div>`;
    renderClientDashboard();
  }catch(x){ err.textContent = x.message; btn.disabled = false; }
  return false;
}

/* ---------- photos on the client's bookings (upload what's missing) ---------- */
function clientBookingDocsHtml(r){
  if(!(r.travelers || []).length || r.status === 'rejected') return '';
  const docs = r.documents || [];
  const isClient = session && session.type === 'client';
  const canView = isClient || isAdminUser() || canReadSection('idNumber');
  const canUp = isClient || canPower('reserve');
  const missing = r.travelers.reduce((s, x, i) => s + CB_KINDS.filter(k => !docs.some(d => d.person === i && d.kind === k)).length, 0);
  return `
    <div class="cr-docs">
      <p class="${missing ? 'hj-docs-warn' : 'hj-docs-ok'}">${ico('clip')} ${escapeHtml(missing ? tn('cb.missingN', (missing)) : t('cb.allPhotos'))}</p>
      ${r.travelers.map((x, i) => `<div class="hj-mine-person"><b>${travNameHtml(x)}</b><div class="hj-docs">${CB_KINDS.map(k => {
        const d = docs.find(y => y.person === i && y.kind === k);
        return `<span class="hj-doc ${d ? 'is-done' : ''}"><span>${d ? '✓' : '○'} ${escapeHtml(t('cb.doc.' + k))}</span>
          ${d && canView ? `<button type="button" class="hj-doc-btn" onclick="viewBookingDoc(${jsArg(r._id)}, ${jsArg(d._id)})">${escapeHtml(t('hj.view'))}</button>` : ''}
          ${canUp ? `<label class="hj-doc-btn">${escapeHtml(t(d ? 'hj.replace' : 'hj.upload'))}<input type="file" accept="${HJ_DOC_ACCEPT}" onchange="uploadBookingDoc(${jsArg(r._id)}, ${i}, '${k}', this)"></label>` : ''}</span>`;
      }).join('')}</div></div>`).join('')}
    </div>`;
}
async function uploadBookingDoc(id, person, kind, input){
  const file = input.files && input.files[0];
  if(!file) return;
  if(file.size > 6 * 1024 * 1024){ alert(t('hj.fileTooBig')); return; }
  const fd = new FormData();
  fd.append('person', person); fd.append('kind', kind); fd.append('file', file);
  try{ await apiFetch('/booking-docs/' + encodeURIComponent(id), { method: 'POST', body: fd }); }
  catch(err){ alert(err.message); }
  if(session && session.type === 'client') renderClientDashboard(); else renderContractBookings();
}
async function viewBookingDoc(id, docId){
  const win = window.open('', '_blank');
  try{
    const res = await fetch(`${API_BASE}/booking-docs/${encodeURIComponent(id)}/${encodeURIComponent(docId)}`, { credentials: 'include', headers: apiAuthHeaders() });
    if(!res.ok) throw new Error((await res.json().catch(() => ({}))).error || t('hj.fileNotFound'));
    const url = URL.createObjectURL(await res.blob());
    if(win) win.location = url; else window.open(url, '_blank');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }catch(err){ if(win) win.close(); alert(err.message); }
}

/* ---------- staff workspace ---------- */
let hjState = { season: '', seasons: [], filters: { type: '', status: '', package: '', q: '' }, data: null, open: null, payOpen: null, editing: null };

function placeHajjCard(){
  const card = document.getElementById('hajjCard');
  const can = canPower('hajj') || canPower('payment');
  card.classList.toggle('hidden', !can);
  if(!can) return;
  const slot = document.getElementById('adminPanelHajj');
  if(slot && card.parentElement !== slot) slot.appendChild(card);
  document.getElementById('hjAdminBtns').classList.toggle('hidden', !canPower('hajjSeasons'));
  document.getElementById('hjNewBtn').classList.toggle('hidden', !canPower('hajj'));
}

async function loadHajjSeasons(){
  try{ hjState.seasons = await apiFetch('/hajj/seasons'); }
  catch(err){ document.getElementById('hjList').innerHTML = `<p class="auth-error">${escapeHtml(err.message)}</p>`; return; }
  if(!hjState.seasons.some(s => s._id === hjState.season)) hjState.season = hjState.seasons[0] ? hjState.seasons[0]._id : '';
  document.getElementById('hjSeason').innerHTML = hjState.seasons.length
    ? hjState.seasons.map(s => `<option value="${escapeAttr(s._id)}" ${s._id === hjState.season ? 'selected' : ''}>${escapeHtml(s.year)}${loc(s.title) ? (sep()) + escapeHtml(loc(s.title)) : ''}${s.active ? '' : ' (' + escapeHtml(t('hj.hidden')) + ')'}</option>`).join('')
    : `<option value="">${escapeHtml(t('hj.noSeasonStaff'))}</option>`;
  renderHajjWorkspace();
}
function onHajjSeason(){ hjState.season = document.getElementById('hjSeason').value; hjState.filters.package = ''; hjState.open = null; renderHajjWorkspace(); }
let hjSearchTimer = null;
function onHajjFilter(){
  ['type', 'status', 'package'].forEach(k => { hjState.filters[k] = document.getElementById('hjF-' + k).value; });
  clearTimeout(hjSearchTimer);
  hjSearchTimer = setTimeout(() => { hjState.filters.q = document.getElementById('hjF-q').value.trim(); renderHajjWorkspace(); }, 250);
}

async function renderHajjWorkspace(){
  const s = hjState.seasons.find(x => x._id === hjState.season);
  const editor = document.getElementById('hjEditor');
  if(hjState.editing){ editor.innerHTML = hajjSeasonEditorHtml(); editor.classList.remove('hidden'); }
  else { editor.innerHTML = ''; editor.classList.add('hidden'); }
  document.getElementById('hjEditBtn').disabled = !s;
  document.getElementById('hjNewBtn').disabled = !s;
  const info = document.getElementById('hjSeasonInfo');
  if(!s){ info.innerHTML = ''; document.getElementById('hjTiles').innerHTML = ''; document.getElementById('hjList').innerHTML = `<p class="empty-state">${escapeHtml(t('hj.noSeasonStaff'))}</p>`; return; }
  const l = s.lottery || {};
  info.innerHTML = `
    <span class="hj-open ${s.lotteryOpen ? 'is-open' : ''}">${ico('ticket')} ${escapeHtml(t(l.enabled ? (s.lotteryOpen ? 'hj.open' : 'hj.closed') : 'hj.noLottery'))}</span>
    ${l.enabled && (l.opensAt || l.closesAt) ? `<span>${l.opensAt ? fmtDate(l.opensAt) : '…'} ${rarr()} ${l.closesAt ? fmtDate(l.closesAt) : '…'}</span>` : ''}
    ${l.drawDate ? `<span>${ico('dice')} ${fmtDate(l.drawDate)}</span>` : ''}
    <span>${ico('landmark')} ${escapeHtml(t(s.direct && s.direct.enabled ? 'hj.directOn' : 'hj.directOff'))}</span>
    ${(s.packages || []).map(p => `<span class="hj-pkg-chip">${escapeHtml(hjPkgName(p))}: ${localizeNumber(Math.max(0, p.seatsLeft))}/${localizeNumber(p.seats)}</span>`).join('')}
    ${(s.draws || []).length ? `<span class="ct-muted">${escapeHtml(tp('hj.lastDraw', s.draws[s.draws.length - 1].persons).replace('{d}', fmtDate(String(s.draws[s.draws.length - 1].at).slice(0, 10))).replace('{n}', localizeNumber(s.draws[s.draws.length - 1].persons)))}</span>` : ''}`;
  // package filter choices
  const pf = document.getElementById('hjF-package');
  pf.innerHTML = `<option value="">${escapeHtml(t('hj.allPackages'))}</option>` + (s.packages || []).map(p => `<option value="${escapeAttr(p._id)}" ${hjState.filters.package === p._id ? 'selected' : ''}>${escapeHtml(hjPkgName(p))}</option>`).join('');

  const params = new URLSearchParams({ season: s._id });
  Object.entries(hjState.filters).forEach(([k, v]) => { if(v) params.set(k, v); });
  let data;
  try{ data = await apiFetch('/hajj/applications?' + params); }
  catch(err){ document.getElementById('hjList').innerHTML = `<p class="auth-error">${escapeHtml(err.message)}</p>`; return; }
  hjState.data = data;
  const tot = data.totals;
  document.getElementById('hjTiles').innerHTML = `
    <div class="up-tile"><span>${escapeHtml(t('hj.t.waiting'))}</span><b>${localizeNumber(tot.registered)}</b></div>
    <div class="up-tile is-paid"><span>${escapeHtml(t('hj.t.won'))}</span><b>${localizeNumber(tot.won)}</b></div>
    <div class="up-tile"><span>${escapeHtml(t('hj.t.lost'))}</span><b>${localizeNumber(tot.lost)}</b></div>
    <div class="up-tile"><span>${escapeHtml(t('hj.t.booked'))}</span><b>${localizeNumber(tot.booked)}</b></div>
    <div class="up-tile"><span>${escapeHtml(t('pay.due'))}</span><b>${fmtMoney(tot.due)}</b></div>
    <div class="up-tile is-paid"><span>${escapeHtml(t('pay.paid'))}</span><b>${fmtMoney(tot.paid)}</b></div>
    <div class="up-tile is-left"><span>${escapeHtml(t('pay.remaining'))}</span><b>${fmtMoney(tot.remaining)}</b></div>`;
  // the draw (Admin), when there are entries waiting
  const draw = document.getElementById('hjDraw');
  const placesLeft = Math.max(0, (l.places || 0) - tot.won);
  // The Ministry runs the lottery: staff mark the results by hand, so no draw here.
  draw.classList.add('hidden');
  draw.innerHTML = `
    <b>${ico('dice')} ${escapeHtml(t('hj.drawTitle'))}</b>
    <span class="ct-muted">${escapeHtml(tn('hj.drawHint', (tot.registered)))}</span>
    <label>${escapeHtml(t('hj.drawPlaces'))}<input type="number" id="hjDrawPlaces" min="1" value="${placesLeft || ''}"></label>
    <label>${escapeHtml(t('hj.drawOthers'))}<select id="hjDrawOthers"><option value="keep">${escapeHtml(t('hj.others.keep'))}</option><option value="lost">${escapeHtml(t('hj.others.lost'))}</option></select></label>
    <button type="button" class="btn btn-primary" onclick="runHajjDraw()">${escapeHtml(t('hj.drawRun'))}</button>`;

  const box = document.getElementById('hjList');
  if(!data.rows.length){ box.innerHTML = `<p class="empty-state">${escapeHtml(t('hj.noApps'))}</p>`; return; }
  box.innerHTML = `
    <div class="up-table-wrap" data-lenis-prevent>
      <table class="up-table hj-table">
        <thead><tr><th>${escapeHtml(t('hj.appNo'))}</th><th>${escapeHtml(t('hj.applicant'))}</th><th>${escapeHtml(t('hj.way'))}</th><th>${escapeHtml(t('hj.package'))}</th><th>${escapeHtml(t('ct.col.status'))}</th>
          <th class="num">${escapeHtml(t('pay.due'))}</th><th class="num">${escapeHtml(t('pay.paid'))}</th><th class="num">${escapeHtml(t('pay.remaining'))}</th><th>${escapeHtml(t('hj.date'))}</th></tr></thead>
        <tbody>${data.rows.map(a => `
          <tr class="${hjState.open === a._id ? 'is-open' : ''}" onclick="toggleHajjRow(${jsArg(a._id)})">
            <td class="mono">${escapeHtml(a.appNo)}</td>
            <td><b><bdi>${escapeHtml(a.applicants[0] ? a.applicants[0].name : '—')}</bdi></b>${a.persons > 1 ? ` <span class="ct-muted">+${localizeNumber(a.persons - 1)}</span>` : ''}${a.status !== 'cancelled' ? (a.docsMissing ? ` <span class="hj-docs-chip" title="${escapeAttr(tp('hj.papersMissing', a.docsMissing).replace('{n}', a.docsMissing))}">${ico('clip')} ${localizeNumber(a.docsMissing)}</span>` : ` <span class="hj-docs-chip is-ok" title="${escapeAttr(t('hj.papersDone'))}">${ico('clip')} ✓</span>`) : ''}
              <div class="ct-muted">${a.applicants[0] && a.applicants[0].phone ? `<span dir="ltr">${escapeHtml(a.applicants[0].phone)}</span>` : ''}${a.contractNo ? (sep()) + escapeHtml(t('ct.col.no')) + ' ' + escapeHtml(a.contractNo) : ''}</div></td>
            <td>${escapeHtml(t(a.type === 'lottery' ? 'hj.lottery' : 'hj.direct'))}</td>
            <td>${escapeHtml(hjPkgName(a.packageName))}</td>
            <td>${hjBadge(a.status)}${a.wonByDraw ? ' <span title="' + escapeAttr(t('hj.byDraw')) + '"></span>' : ''}</td>
            <td class="num">${fmtMoney(a.due)}</td><td class="num up-paid">${fmtMoney(a.paid)}</td><td class="num up-left">${fmtMoney(a.remaining)}</td>
            <td>${fmtDate(String(a.createdAt).slice(0, 10))}<div class="ct-muted">${escapeHtml(a.source === 'client' ? t('hj.online') : '@' + (a.createdBy || ''))}</div></td>
          </tr>
          ${hjState.open === a._id ? `<tr class="hj-detail-row"><td colspan="9">${hajjDetailHtml(a, data)}</td></tr>` : ''}`).join('')}</tbody>
      </table>
    </div>
    ${data.count > data.rows.length ? `<p class="cd-meta">${escapeHtml(t('up.more').replace('{n}', localizeNumber(data.rows.length)).replace('{t}', localizeNumber(data.count)))}</p>` : ''}`;
}

function toggleHajjRow(id){ hjState.open = hjState.open === id ? null : id; hjState.payOpen = null; renderHajjWorkspace(); }

function hajjDetailHtml(a, data){
  const actions = [];
  if(data.canEdit && a.type === 'lottery'){
    if(a.status === 'registered' || a.status === 'lost') actions.push(`<button class="small-btn ct-primary" onclick="hajjAction(${jsArg(a._id)}, 'won')">${escapeHtml(t('hj.markWon'))}</button>`);
    if(a.status === 'registered' || a.status === 'won') actions.push(`<button class="small-btn" onclick="hajjAction(${jsArg(a._id)}, 'lost')">${escapeHtml(t('hj.markLost'))}</button>`);
    if(a.status === 'won' || a.status === 'lost') actions.push(`<button class="small-btn" onclick="hajjAction(${jsArg(a._id)}, 'reopen')">↩ ${escapeHtml(t('hj.reopen'))}</button>`);
  }
  if(data.canEdit && a.status !== 'cancelled') actions.push(`<button class="small-btn danger" onclick="hajjAction(${jsArg(a._id)}, 'cancel')">${escapeHtml(t('hj.cancel'))}</button>`);
  const canPayHere = data.canPay && a.status !== 'cancelled' && a.remaining > 0;
  const waPhone = (a.applicants.find(p => p.phone) || {}).phone;
  if(waPhone && a.status !== 'cancelled') actions.push(waBtn(waPhone, WA.hajj(a)));
  return `
    <div class="hj-detail" onclick="event.stopPropagation()">
      <table class="hj-people-table">
        <thead><tr><th>${escapeHtml(t('hj.fullName'))}</th><th>${escapeHtml(t('hj.idNo'))}</th><th>${escapeHtml(t('hj.age'))}</th><th>${escapeHtml(t('hj.gender'))}</th><th>${escapeHtml(t('hj.relation'))}</th><th>${escapeHtml(t('hj.mobile'))}</th><th>${escapeHtml(t('hj.papers'))}</th></tr></thead>
        <tbody>${a.applicants.map((p, i) => `<tr><td><bdi>${escapeHtml(p.name)}</bdi></td><td class="mono" dir="ltr">${escapeHtml(p.idNumber || '')}${p.idType === 'passport' ? ' <small>(' + escapeHtml(t('hj.passport')) + ')</small>' : ''}</td>
          <td>${p.birthDate ? localizeNumber(hjAge(p.birthDate)) : '—'}</td><td>${p.gender ? escapeHtml(t('hj.' + p.gender)) : '—'}</td><td>${escapeHtml(t('hj.rel.' + (p.relation || 'other')))}</td><td dir="ltr">${escapeHtml(p.phone || '—')}</td>
          <td>${hjDocsHtml(a, i, p, { view: data.showIds, edit: data.canEdit })}</td></tr>`).join('')}</tbody>
      </table>
      <div class="hj-detail-meta">
        ${a.performedBefore ? `<span>✓ ${escapeHtml(t('hj.performedBefore'))}</span>` : ''}
        ${a.username ? `<span>${atUser(a.username)}</span>` : ''}
        ${a.contractNo ? `<button class="rp-link" onclick="openContract(${jsArg(a.contractNo)})">${escapeHtml(t('ct.col.no'))} ${escapeHtml(a.contractNo)}</button>` : ''}
        ${a.notes ? `<span dir="auto">${ico('note')} ${escapeHtml(a.notes)}</span>` : ''}
        ${a.decidedBy ? `<span class="ct-muted">${escapeHtml(t('hj.decidedBy').replace('{u}', '@' + a.decidedBy))}</span>` : ''}
        ${a.status === 'cancelled' ? `<span class="ct-neg">${escapeHtml(a.cancelReason || '')}${sep()}${atUser(a.cancelledBy || '')}</span>` : ''}
        ${!data.showIds ? `<span class="ct-muted">${escapeHtml(t('hj.idsHidden'))}</span>` : ''}
      </div>
      ${actions.length ? `<div class="hj-actions">${actions.join('')}</div>` : ''}
      <div class="hj-pay">
        <b>${ico('card')} ${escapeHtml(t('hj.payments'))}</b>
        ${(a.payments || []).length ? `<table class="pay-list"><thead><tr><th>${escapeHtml(t('pay.date'))}</th><th class="num">${escapeHtml(t('pay.amount'))}</th><th>${escapeHtml(t('pay.method'))}</th><th>${escapeHtml(t('pay.receipt'))}</th><th>${escapeHtml(t('pay.by'))}</th><th></th>${isAdminUser() ? '<th></th>' : ''}</tr></thead>
          <tbody>${a.payments.map(p => `<tr><td>${fmtDate(p.date)}</td><td class="num"><b>${fmtMoney(p.amount)}</b></td><td>${escapeHtml(t('pay.m.' + (p.method || 'cash')))}</td><td class="mono">${escapeHtml(p.receiptNo || '—')}</td><td class="ct-muted">${atUser(p.recordedBy || '')}</td>
            <td><button class="pay-print" title="${escapeAttr(t('rc.print'))}" onclick="printHajjReceipt(${jsArg(a._id)}, ${jsArg(p._id)})">${ico('receipt')}</button></td>
            ${canPower('deletePayments') ? `<td><button class="pay-del" title="${escapeAttr(t('pay.delete'))}" onclick="deleteHajjPayment(${jsArg(a._id)}, ${jsArg(p._id)})">×</button></td>` : ''}</tr>`).join('')}</tbody></table>` : `<span class="ct-muted">${escapeHtml(t(a.due ? 'hj.noPayments' : 'hj.nothingDue'))}</span>`}
        ${canPayHere ? (hjState.payOpen === a._id ? `
          <form class="pay-form" onsubmit="return saveHajjPayment(event, ${jsArg(a._id)})">
            <label>${escapeHtml(t('pay.amount'))}<span class="ep-input"><input type="number" name="amount" min="0.01" max="${a.remaining}" step="any" required placeholder="${escapeAttr(String(a.remaining))}"><span class="ep-cur">${escapeHtml(t('ct.currency'))}</span></span>
              <button type="button" class="pay-all" onclick="this.form.amount.value='${a.remaining}'">${escapeHtml(t('pay.allLeft').replace('{n}', fmtMoney(a.remaining)))}</button></label>
            <label>${escapeHtml(t('pay.date'))}<input type="date" name="date" value="${new Date().toLocaleDateString('en-CA')}" max="${new Date().toLocaleDateString('en-CA')}" required></label>
            <label>${escapeHtml(t('pay.method'))}<select name="method">${ddOptionsHtml('payMethod')}</select></label>
            <label>${escapeHtml(t('pay.receipt'))}<input type="text" name="receiptNo" maxlength="40" dir="ltr"></label>
            <div class="ct-form-actions"><button type="submit" class="btn btn-primary">${escapeHtml(t('pay.save'))}</button>
              <button type="button" class="btn btn-ghost" onclick="hjState.payOpen = null; renderHajjWorkspace()">${escapeHtml(t('ct.cancelEdit'))}</button>
              <span class="da-msg" id="hjPayMsg"></span></div>
          </form>` : `<button class="small-btn" onclick="hjState.payOpen = ${jsArg(a._id)}; renderHajjWorkspace()">+ ${escapeHtml(t('pay.add'))}</button>`) : ''}
      </div>
    </div>`;
}

async function hajjAction(id, action){
  let reason = '';
  if(action === 'cancel'){ reason = await ffPrompt(t('hj.cancelReason')); if(reason === null) return; }
  else if(!await ffConfirm(t('hj.confirm.' + action))) return;
  try{ await apiFetch('/hajj/applications/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify({ action, reason }) }); }
  catch(err){ alert(err.message); return; }
  await loadHajjSeasons(); // places left changed
}

async function saveHajjPayment(e, id){
  e.preventDefault();
  const f = e.target;
  try{
    await apiFetch('/hajj/applications/' + encodeURIComponent(id) + '/payments', { method: 'POST', body: JSON.stringify({
      amount: Number(f.amount.value), date: f.date.value, method: f.method.value, receiptNo: f.receiptNo.value.trim()
    }) });
    hjState.payOpen = null;
    renderHajjWorkspace();
  }catch(err){ const m = document.getElementById('hjPayMsg'); m.textContent = err.message; m.className = 'da-msg is-error'; }
  return false;
}
async function deleteHajjPayment(id, pid){
  if(!await ffConfirm(t('pay.deleteConfirm'))) return;
  try{ await apiFetch(`/hajj/applications/${encodeURIComponent(id)}/payments/${encodeURIComponent(pid)}`, { method: 'DELETE' }); }
  catch(err){ alert(err.message); return; }
  renderHajjWorkspace();
}

async function runHajjDraw(){
  const places = Number(document.getElementById('hjDrawPlaces').value);
  const others = document.getElementById('hjDrawOthers').value;
  if(!(places > 0)){ alert(t('hj.drawNeedPlaces')); return; }
  if(!await ffConfirm(tp('hj.drawConfirm', places).replace('{n}', places))) return;
  try{
    const r = await apiFetch('/hajj/seasons/' + encodeURIComponent(hjState.season) + '/draw', { method: 'POST', body: JSON.stringify({ places, others }) });
    alert(t('hj.drawDone').replace('{w}', r.winners).replace('{p}', r.persons));
  }catch(err){ alert(err.message); return; }
  hjState.filters.status = 'won';
  document.getElementById('hjF-status').value = 'won';
  await loadHajjSeasons();
  renderPublicHajj();
}

/* ---------- season editor (Admin) ---------- */
function editHajjSeason(isNew){
  const s = isNew ? null : hjState.seasons.find(x => x._id === hjState.season);
  hjState.editing = s ? JSON.parse(JSON.stringify(s)) : {
    year: '', title: { en: '', ar: '' }, active: true, terms: { en: '', ar: '' },
    lottery: { enabled: true, opensAt: '', closesAt: '', drawDate: '', places: 0, fee: 0 }, direct: { enabled: true },
    packages: [{ name: { en: '', ar: '' }, level: '', description: { en: '', ar: '' }, price: 0, seats: 0, seatsLeft: 0, forLottery: true, forDirect: true, active: true }]
  };
  renderHajjWorkspace();
  document.getElementById('hjEditor').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function hajjSeasonEditorHtml(){
  const s = hjState.editing;
  const l = s.lottery || {};
  const v = (x) => escapeAttr(x == null ? '' : x);
  return `
    <form class="hj-editor" onsubmit="return saveHajjSeason(event)" oninput="hjReadEditor()" onchange="hjReadEditor()">
      <h4>${escapeHtml(t(s._id ? 'hj.editSeason' : 'hj.newSeason'))}</h4>
      <div class="hj-grid">
        <label>${escapeHtml(t('hj.year'))}<input name="year" required maxlength="40" value="${v(s.year)}" placeholder="1448 / 2027"></label>
        <label>${escapeHtml(t('hj.titleEn'))}<input name="titleEn" maxlength="120" value="${v(s.title && s.title.en)}"></label>
        <label>${escapeHtml(t('hj.titleAr'))}<input name="titleAr" maxlength="120" dir="rtl" value="${v(s.title && s.title.ar)}"></label>
        <label class="ct-check"><input type="checkbox" name="active" ${s.active ? 'checked' : ''}> ${escapeHtml(t('hj.showOnSite'))}</label>
      </div>
      <fieldset><legend><label class="ct-check"><input type="checkbox" name="lotteryOn" ${l.enabled ? 'checked' : ''}> ${ico('ticket')} ${escapeHtml(t('hj.lottery'))}</label></legend>
        <div class="hj-grid">
          <label>${escapeHtml(t('hj.opensAt'))}<input type="date" name="opensAt" value="${v(l.opensAt)}"></label>
          <label>${escapeHtml(t('hj.closesAt'))}<input type="date" name="closesAt" value="${v(l.closesAt)}"></label>
          <label>${escapeHtml(t('hj.drawDate'))}<input type="date" name="drawDate" value="${v(l.drawDate)}"></label>
          <label>${escapeHtml(t('hj.lotteryPlaces'))}<input type="number" name="places" min="0" value="${v(l.places)}"></label>
          <label>${escapeHtml(t('hj.feePerPerson'))}<input type="number" name="fee" min="0" step="any" value="${v(l.fee)}"></label>
        </div></fieldset>
      <label class="ct-check"><input type="checkbox" name="directOn" ${s.direct && s.direct.enabled ? 'checked' : ''}> ${ico('landmark')} ${escapeHtml(t('hj.directAllowed'))}</label>
      <h5>${escapeHtml(t('hj.packages'))}</h5>
      <div class="ep-table-wrap" data-lenis-prevent><table class="ep-table hj-pkg-table">
        <thead><tr><th>${escapeHtml(t('ep.on'))}</th><th>${escapeHtml(t('ep.nameEn'))}</th><th>${escapeHtml(t('ep.nameAr'))}</th><th>${escapeHtml(t('hj.level'))}</th><th class="num">${escapeHtml(t('hj.pricePerPerson'))}</th><th class="num">${escapeHtml(t('hj.seats'))}</th><th>${escapeHtml(t('hj.lottery'))}</th><th>${escapeHtml(t('hj.direct'))}</th><th></th></tr></thead>
        <tbody>${s.packages.map((p, i) => `
          <tr data-i="${i}" class="${p.active === false ? 'is-off' : ''}">
            <td><input type="checkbox" data-k="active" ${p.active !== false ? 'checked' : ''}></td>
            <td><input data-k="nameEn" maxlength="80" value="${v(p.name && p.name.en)}"><input data-k="descEn" maxlength="500" class="hj-desc" placeholder="${escapeAttr(t('hj.descEn'))}" value="${v(p.description && p.description.en)}"></td>
            <td><input data-k="nameAr" maxlength="80" dir="rtl" value="${v(p.name && p.name.ar)}"><input data-k="descAr" maxlength="500" dir="rtl" class="hj-desc" placeholder="${escapeAttr(t('hj.descAr'))}" value="${v(p.description && p.description.ar)}"></td>
            <td><input data-k="level" maxlength="60" value="${v(p.level)}"></td>
            <td class="num"><input type="number" data-k="price" min="0" step="any" value="${v(p.price)}"></td>
            <td class="num"><input type="number" data-k="seats" min="0" value="${v(p.seats)}">${p._id ? `<div class="ct-muted ep-auto">${escapeHtml(t('hj.takenN').replace('{n}', localizeNumber((p.seats || 0) - (p.seatsLeft || 0))))}</div>` : ''}</td>
            <td><input type="checkbox" data-k="forLottery" ${p.forLottery !== false ? 'checked' : ''}></td>
            <td><input type="checkbox" data-k="forDirect" ${p.forDirect !== false ? 'checked' : ''}></td>
            <td>${p._id ? '' : `<button type="button" class="small-btn" onclick="hjState.editing.packages.splice(${i}, 1); renderHajjWorkspace()">${ico('trash')}</button>`}</td>
          </tr>`).join('')}</tbody></table></div>
      <button type="button" class="small-btn ep-add" onclick="hjState.editing.packages.push({ name: { en: '', ar: '' }, level: '', description: { en: '', ar: '' }, price: 0, seats: 0, forLottery: true, forDirect: true, active: true }); renderHajjWorkspace()">+ ${escapeHtml(t('hj.addPackage'))}</button>
      <div class="hj-grid">
        <label class="hj-wide">${escapeHtml(t('hj.termsEn'))}<textarea name="termsEn" rows="3" maxlength="3000">${escapeHtml((s.terms && s.terms.en) || '')}</textarea></label>
        <label class="hj-wide">${escapeHtml(t('hj.termsAr'))}<textarea name="termsAr" rows="3" maxlength="3000" dir="rtl">${escapeHtml((s.terms && s.terms.ar) || '')}</textarea></label>
      </div>
      <div class="ct-form-actions">
        <button type="submit" class="btn btn-primary">${escapeHtml(t('ep.save'))}</button>
        <button type="button" class="btn btn-ghost" onclick="hjState.editing = null; renderHajjWorkspace()">${escapeHtml(t('ct.cancelEdit'))}</button>
        ${s._id ? `<button type="button" class="btn btn-ghost danger" onclick="deleteHajjSeason()">${escapeHtml(t('hj.deleteSeason'))}</button>` : ''}
        <span class="da-msg" id="hjEditMsg"></span>
      </div>
    </form>`;
}
function hjReadEditor(){
  const f = document.querySelector('#hjEditor form');
  const s = hjState.editing;
  if(!f || !s) return;
  s.year = f.year.value; s.title = { en: f.titleEn.value, ar: f.titleAr.value }; s.active = f.active.checked;
  s.lottery = { enabled: f.lotteryOn.checked, opensAt: f.opensAt.value, closesAt: f.closesAt.value, drawDate: f.drawDate.value, places: f.places.value, fee: f.fee.value };
  s.direct = { enabled: f.directOn.checked };
  s.terms = { en: f.termsEn.value, ar: f.termsAr.value };
  f.querySelectorAll('.hj-pkg-table tbody tr').forEach(tr => {
    const p = s.packages[Number(tr.dataset.i)];
    const g = (k) => tr.querySelector(`[data-k="${k}"]`);
    p.active = g('active').checked; p.forLottery = g('forLottery').checked; p.forDirect = g('forDirect').checked;
    p.name = { en: g('nameEn').value, ar: g('nameAr').value }; p.description = { en: g('descEn').value, ar: g('descAr').value };
    p.level = g('level').value; p.price = g('price').value; p.seats = g('seats').value;
  });
}
async function saveHajjSeason(e){
  e.preventDefault();
  hjReadEditor();
  const s = hjState.editing;
  try{
    const saved = await apiFetch('/hajj/seasons' + (s._id ? '/' + encodeURIComponent(s._id) : ''), { method: s._id ? 'PUT' : 'POST', body: JSON.stringify(s) });
    hjState.editing = null;
    hjState.season = saved._id;
    await loadHajjSeasons();
    renderPublicHajj();
  }catch(err){ const m = document.getElementById('hjEditMsg'); m.textContent = err.message; m.className = 'da-msg is-error'; }
  return false;
}
async function deleteHajjSeason(){
  if(!await ffConfirm(t('hj.deleteConfirm'))) return;
  try{ await apiFetch('/hajj/seasons/' + encodeURIComponent(hjState.editing._id), { method: 'DELETE' }); }
  catch(err){ alert(err.message); return; }
  hjState.editing = null; hjState.season = '';
  await loadHajjSeasons();
  renderPublicHajj();
}

/* ============================================================
   ADMIN/MANAGER: INBOX — /api/messages
   ============================================================ */
/* ============================================================
   ADMIN/MANAGER: RESERVATIONS — /api/reservations
   ============================================================ */
async function renderAdminReservations(){
  const box = document.getElementById('adminReservationsList');
  let reservations = [];
  try{ reservations = await apiFetch('/reservations'); }catch(err){ console.error(err); }

  if(!reservations.length){
    box.innerHTML = `<p class="empty-state">${escapeHtml(t('admin.noReservations'))}</p>`;
    return;
  }

  box.innerHTML = reservations.map(r => {
    const statusInfo = r.status === 'confirmed'
      ? {label: t('reservation.confirmed'), cls: 'badge-active'}
      : r.status === 'rejected'
        ? {label: t('reservation.rejected'), cls: 'badge-done'}
        : {label: t('reservation.pending'), cls: 'badge-upcoming'};
    // No approval step: bookings are confirmed when made; staff can only cancel them.
    const actions = r.status !== 'rejected'
      ? `<button onclick="cancelReservation(${jsArg(r._id)})">${escapeHtml(t('admin.cancelBooking'))}</button>` : '';
    return `
    <div class="mini-row">
      <span>${escapeHtml(r.clientName)} <span style="color:#6b6257; font-family:var(--mono); font-size:0.75rem;">${[r.contractNo ? escapeHtml(t('ct.col.no')) + ' ' + escapeHtml(r.contractNo) : '', r.username ? '@' + escapeHtml(r.username) : ''].filter(Boolean).join((sep()))}${sep()}${escapeHtml(r.destination)}${sep()}${fmtDate(r.start)} ${rarr()} ${fmtDate(r.end)}</span>
        ${r.createdBy ? `<span class="bk-by">${escapeHtml(t('bk.bookedBy').replace('{u}', '@' + r.createdBy))}</span>` : ''}
        ${r.notes ? `<span class="bk-note" dir="auto">${escapeHtml(r.notes)}</span>` : ''}
        ${travelersSummaryHtml(r)}</span>
      <span style="display:flex; gap:8px; align-items:center;">
        <span class="badge ${statusInfo.cls}">${escapeHtml(statusInfo.label)}</span>
        ${actions}
      </span>
    </div>`;
  }).join('');
}

async function cancelReservation(id){
  if(!await ffConfirm(t('admin.cancelConfirm'))) return;
  const reason = await ffPrompt(t('admin.cancelReasonAsk'));
  if(reason === null) return;
  try{ await apiFetch('/reservations/' + encodeURIComponent(id) + '/cancel', { method: 'PATCH', body: JSON.stringify({ reason }) }); }
  catch(err){ alert(err.message); return; }
  await renderAdminReservations();
  renderAdminSchedule();
  renderPublicSchedule();
  refreshUnpaid();
  if(!document.getElementById('roomsCard').classList.contains('hidden')) renderRooms();
}

async function renderAdminInbox(){
  const box = document.getElementById('adminInboxList');
  let messages = [];
  try{ messages = await apiFetch('/messages'); }catch(err){ console.error(err); }
  if(!messages.length){ box.innerHTML = `<p class="empty-state">${escapeHtml(t('admin.noMessages'))}</p>`; return; }
  box.innerHTML = messages.map(m => `
    <div class="msg-card">
      <div class="meta">${escapeHtml(m.name)}${sep()}${escapeHtml(m.email)} ${m.phone ? '· ' + escapeHtml(m.phone) : ''}${sep()}${new Date(m.createdAt).toLocaleString(LANG==='ar' ? 'ar-EG' : 'en-US')}</div>
      <div>${escapeHtml(m.message)}</div>
    </div>`).join('');
}

/* ============================================================
   ADMIN ONLY: STAFF MANAGEMENT — /api/staff
   ============================================================ */
/* ---------- Offers & adverts ---------- */
// Pictures are served by the backend at /uploads/offers/<file>.
const UPLOADS_BASE = API_BASE.replace(/\/api$/, '');
const offerImageUrl = (o) => o.image ? `${UPLOADS_BASE}/uploads/offers/${encodeURIComponent(o.image)}` : '';
// Only web links or sections of this page (the server checks this too).
const safeOfferLink = (l) => /^(https?:\/\/[^\s]+|#[A-Za-z][\w-]*)$/.test(l || '') ? l : '';

function offerCardHtml(o){
  const img = offerImageUrl(o);
  const link = safeOfferLink(o.ctaLink);
  const external = /^https?:/.test(link);
  const title = loc(o.title), text = loc(o.text), badge = loc(o.badge);
  const cta = loc(o.ctaText) || (link ? t('offers.more') : '');
  return `
    <article class="offer-card">
      <div class="offer-media ${img ? '' : 'is-plain'}">
        ${img ? `<img src="${escapeAttr(img)}" alt="${escapeAttr(title)}" loading="lazy">` : `<svg class="offer-mark" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 13.5 21 6l-3.5 13-5-4-2.5 4v-5.5L21 6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`}
        ${badge ? `<span class="offer-badge">${escapeHtml(badge)}</span>` : ''}
      </div>
      <div class="offer-body">
        <h3 dir="auto">${escapeHtml(title)}</h3>
        ${text ? `<p dir="auto">${escapeHtml(text)}</p>` : ''}
        ${link && cta ? (external
          ? `<a class="btn btn-primary offer-cta" href="${escapeAttr(link)}" target="_blank" rel="noopener">${escapeHtml(cta)} →</a>`
          : `<button class="btn btn-primary offer-cta" onclick="goSiteAnchor(${jsArg(link.slice(1))})">${escapeHtml(cta)} →</button>`) : ''}
      </div>
    </article>`;
}

// Homepage section: shown only when there are live offers.
async function renderOffers(){
  const section = document.getElementById('offers');
  let offers = [];
  try{ offers = await apiFetch('/offers'); }catch(err){ offers = []; }
  section.classList.toggle('hidden', !offers.length);
  const grid = document.getElementById('offersGrid');
  grid.innerHTML = offers.map(offerCardHtml).join('');
  grid.classList.toggle('is-single', offers.length === 1);
  if(window.ScrollTrigger) setTimeout(() => ScrollTrigger.refresh(), 50);
}

let editingOfferId = null;
let adminOffers = [];

// Live / hidden / not started yet / ended, for the Admin's list.
function offerState(o){
  const today = new Date().toLocaleDateString('en-CA');
  if(!o.active) return ['hidden', 'badge-done'];
  if(o.startDate && o.startDate > today) return ['scheduled', 'badge-upcoming'];
  if(o.endDate && o.endDate < today) return ['ended', 'badge-done'];
  return ['live', 'badge-paid'];
}

async function renderAdminOffers(){
  if(!canPower('offers')) return;
  const box = document.getElementById('adminOffersList');
  try{ adminOffers = await apiFetch('/offers/all'); }
  catch(err){ box.innerHTML = `<p class="auth-error">${escapeHtml(err.message)}</p>`; return; }
  if(!adminOffers.length){ box.innerHTML = `<p class="empty-state">${escapeHtml(t('of.none'))}</p>`; return; }
  box.innerHTML = adminOffers.map(o => {
    const [state, cls] = offerState(o);
    const img = offerImageUrl(o);
    return `
      <div class="of-row ${editingOfferId === o._id ? 'is-editing' : ''}">
        <div class="of-thumb ${img ? '' : 'is-plain'}">${img ? `<img src="${escapeAttr(img)}" alt="">` : ''}</div>
        <div class="of-info">
          <b dir="auto">${escapeHtml(loc(o.title) || o.title.en || o.title.ar)}</b>
          <span class="ct-muted">${[loc(o.badge), o.startDate ? fmtDate(o.startDate) + ' ' + rarr() : '', o.endDate ? (o.startDate ? '' : rarr() + ' ') + fmtDate(o.endDate) : ''].filter(Boolean).map(escapeHtml).join((sep())) || '&nbsp;'}</span>
        </div>
        <span class="badge ${cls}">${escapeHtml(t('of.state.' + state))}</span>
        <div class="of-actions">
          <button class="small-btn" onclick="editOffer(${jsArg(o._id)})">${escapeHtml(t('admin.edit'))}</button>
          <button class="small-btn" onclick="toggleOffer(${jsArg(o._id)}, ${o.active ? 'false' : 'true'})">${escapeHtml(t(o.active ? 'of.hide' : 'of.show'))}</button>
          <button class="small-btn danger" onclick="deleteOffer(${jsArg(o._id)})">${escapeHtml(t('admin.remove'))}</button>
        </div>
      </div>`;
  }).join('');
}

function previewOfferImage(){
  const file = document.getElementById('offerImage').files[0];
  const remove = document.querySelector('#offerForm [name="removeImage"]').checked;
  const box = document.getElementById('offerPreview');
  const current = editingOfferId ? offerImageUrl(adminOffers.find(o => o._id === editingOfferId) || {}) : '';
  if(file){ box.innerHTML = `<img src="${escapeAttr(URL.createObjectURL(file))}" alt="">`; return; }
  box.innerHTML = current && !remove ? `<img src="${escapeAttr(current)}" alt="">` : `<span>${escapeHtml(t('of.noImage'))}</span>`;
}

function resetOfferForm(){
  editingOfferId = null;
  const form = document.getElementById('offerForm');
  form.reset();
  form.querySelector('[name="active"]').checked = true;
  document.getElementById('offerFormTitle').textContent = t('of.new');
  document.getElementById('offerCancel').classList.add('hidden');
  document.getElementById('offerRemoveWrap').classList.add('hidden');
  document.getElementById('offerMsg').textContent = '';
  previewOfferImage();
  renderAdminOffers();
}

function editOffer(id){
  const o = adminOffers.find(x => x._id === id);
  if(!o) return;
  editingOfferId = id;
  const f = document.getElementById('offerForm');
  const set = (n, v) => { f.querySelector(`[name="${n}"]`).value = v || ''; };
  set('titleEn', o.title.en); set('titleAr', o.title.ar); set('textEn', o.text.en); set('textAr', o.text.ar);
  set('badgeEn', o.badge.en); set('badgeAr', o.badge.ar); set('ctaTextEn', o.ctaText.en); set('ctaTextAr', o.ctaText.ar);
  set('ctaLink', o.ctaLink); set('startDate', o.startDate); set('endDate', o.endDate); set('order', o.order || 0);
  f.querySelector('[name="active"]').checked = !!o.active;
  f.querySelector('[name="removeImage"]').checked = false;
  document.getElementById('offerImage').value = '';
  document.getElementById('offerRemoveWrap').classList.toggle('hidden', !o.image);
  document.getElementById('offerFormTitle').textContent = t('of.edit');
  document.getElementById('offerCancel').classList.remove('hidden');
  document.getElementById('offerMsg').textContent = '';
  previewOfferImage();
  renderAdminOffers();
  f.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function saveOffer(e){
  e.preventDefault();
  const form = document.getElementById('offerForm');
  const msg = document.getElementById('offerMsg');
  msg.classList.remove('is-success');
  const fd = new FormData(form);
  fd.set('active', form.querySelector('[name="active"]').checked ? 'true' : 'false');
  if(!form.querySelector('[name="removeImage"]').checked) fd.delete('removeImage');
  if(!document.getElementById('offerImage').files[0]) fd.delete('image');
  const btn = document.getElementById('offerSubmit');
  btn.disabled = true;
  try{
    await apiFetch(editingOfferId ? '/offers/' + encodeURIComponent(editingOfferId) : '/offers', { method: editingOfferId ? 'PUT' : 'POST', body: fd });
    resetOfferForm();
    msg.textContent = '✓ ' + t('of.saved');
    msg.classList.add('is-success');
    renderOffers();
  }catch(err){
    msg.textContent = err.message;
  }
  btn.disabled = false;
  return false;
}

async function toggleOffer(id, active){
  try{ await apiFetch('/offers/' + encodeURIComponent(id) + '/active', { method:'PATCH', body: JSON.stringify({ active }) }); }
  catch(err){ alert(err.message); }
  renderAdminOffers();
  renderOffers();
}

async function deleteOffer(id){
  if(!await ffConfirm(t('of.deleteConfirm'))) return;
  try{ await apiFetch('/offers/' + encodeURIComponent(id), { method:'DELETE' }); }
  catch(err){ alert(err.message); }
  if(editingOfferId === id) resetOfferForm(); else renderAdminOffers();
  renderOffers();
}

/* ---------- Booking extras and their prices (Admin only) ----------
   One row per extra: on/off, icon, names, charged per trip or per extra night, and the price
   for an adult, a child and an infant. Built-in extras can be turned off but not deleted. */
let epRows = [];
// '' = the general prices (all trips); a trip id = that trip's own prices (empty = general price).
let epTrip = '', epTrips = [];
async function renderExtraPrices(){
  const card = document.getElementById('extraPricesCard');
  card.classList.toggle('hidden', !canPower('prices'));
  if(!canPower('prices')) return;
  try{
    const [trips, cat] = await Promise.all([apiFetch('/schedule').catch(() => []), apiFetch('/reservations/extra-prices' + (epTrip ? '?trip=' + encodeURIComponent(epTrip) : ''))]);
    epTrips = trips || [];
    if(epTrip && !epTrips.some(s => s._id === epTrip)){ epTrip = ''; return renderExtraPrices(); }
    epRows = JSON.parse(JSON.stringify(cat.catalog || []));
    if(!epTrip) bkCatalog = JSON.parse(JSON.stringify(epRows));
  }
  catch(err){ document.getElementById('extraPricesGrid').innerHTML = `<p class="auth-error">${escapeHtml(err.message)}</p>`; return; }
  drawExtraPrices();
}
async function epPickTrip(id){
  const m = document.getElementById('extraPricesMsg');
  if(m && m.classList.contains('is-unsaved') && !await ffConfirm(t('ep.leaveUnsaved'))){ drawExtraPrices(); return; }
  epTrip = id;
  if(m){ m.textContent = ''; m.className = 'da-msg'; }
  renderExtraPrices();
}
function epTripPickerHtml(){
  return `<div class="ep-trip-pick">
    <label><b>${escapeHtml(t('ep.pricesFor'))}</b>
      <select onchange="epPickTrip(this.value)">
        <option value="">${escapeHtml(t('ep.allTrips'))}</option>
        ${epTrips.map(s => `<option value="${escapeAttr(s._id)}" ${s._id === epTrip ? 'selected' : ''}>${escapeHtml(loc(s.destination))}${sep()}${fmtDate(s.start)}${s.tripNo ? (sep() + '#') + escapeHtml(s.tripNo) : ''}</option>`).join('')}
      </select></label>
    <span class="role-note">${escapeHtml(t(epTrip ? 'ep.tripHint' : 'ep.allHint'))}</span>
  </div>`;
}
// One trip's prices: only the extras that are on; an empty box uses the general price (shown greyed).
function drawTripPrices(){
  const rows = epRows.map((x, i) => [x, i]).filter(([x]) => x.active);
  document.getElementById('extraPricesGrid').innerHTML = epTripPickerHtml() + `
    <div class="ep-table-wrap" data-lenis-prevent>
      <table class="ep-table ep-trip-table">
        <thead><tr><th></th><th>${escapeHtml(t('ep.extra'))}</th>${BK_AGES.map(a => `<th class="num">${escapeHtml(t('age.' + a))}</th>`).join('')}</tr></thead>
        <tbody>${rows.map(([x, i]) => `
          <tr data-i="${i}">
            <td>${escapeHtml(x.icon)}</td>
            <td>${escapeHtml(xName(x))}${x.unit === 'night' ? ` <span class="ct-muted">(${escapeHtml(t('ep.perNight'))})</span>` : ''}</td>
            ${BK_AGES.map(a => { const own = x.tripPrices && x.tripPrices[a] != null; return `<td class="num"><input type="number" min="0" step="any" inputmode="decimal" data-f="tprice" data-age="${a}" value="${own ? escapeAttr(x.tripPrices[a]) : ''}" placeholder="${escapeAttr(Math.round((x.general || x.prices)[a] || 0))}" class="${own ? 'is-own' : ''}" oninput="epRead(this)"></td>`; }).join('')}
          </tr>`).join('')}</tbody>
      </table>
    </div>`;
}
function epUnsaved(){ const m = document.getElementById('extraPricesMsg'); m.textContent = t('da.unsaved'); m.className = 'da-msg is-unsaved'; }
function drawExtraPrices(){
  if(epTrip) return drawTripPrices();
  document.getElementById('extraPricesGrid').innerHTML = epTripPickerHtml() + `
    <div class="ep-table-wrap" data-lenis-prevent>
      <table class="ep-table">
        <thead><tr>
          <th>${escapeHtml(t('ep.on'))}</th><th></th><th>${escapeHtml(t('ep.nameEn'))}</th><th>${escapeHtml(t('ep.nameAr'))}</th><th>${escapeHtml(t('ep.unit'))}</th>
          ${BK_AGES.map(a => `<th class="num">${escapeHtml(t('age.' + a))}</th>`).join('')}<th></th>
        </tr></thead>
        <tbody>${epRows.map((x, i) => `
          <tr class="${x.active ? '' : 'is-off'}" data-i="${i}">
            <td><input type="checkbox" data-f="active" ${x.active ? 'checked' : ''} onchange="epRead(this)" aria-label="${escapeAttr(t('ep.on'))}"></td>
            <td><input class="ep-icon" data-f="icon" maxlength="4" value="${escapeAttr(x.icon)}" oninput="epRead(this)" aria-label="${escapeAttr(t('ep.icon'))}"></td>
            <td><input data-f="en" maxlength="60" value="${escapeAttr(x.en)}" oninput="epRead(this)">${x.auto ? `<div class="ct-muted ep-auto">${escapeHtml(t('ep.autoHint'))}</div>` : ''}</td>
            <td><input data-f="ar" maxlength="60" dir="rtl" value="${escapeAttr(x.ar)}" oninput="epRead(this)"></td>
            <td><select data-f="unit" onchange="epRead(this)" ${x.auto ? 'disabled' : ''}>
              <option value="trip" ${x.unit === 'trip' ? 'selected' : ''}>${escapeHtml(t('ep.perTrip'))}</option>
              <option value="night" ${x.unit === 'night' ? 'selected' : ''}>${escapeHtml(t('ep.perNight'))}</option></select></td>
            ${BK_AGES.map(a => `<td class="num"><input type="number" min="0" step="any" inputmode="decimal" data-f="price" data-age="${a}" value="${escapeAttr(x.prices[a] ?? 0)}" oninput="epRead(this)"></td>`).join('')}
            <td>${x.builtIn ? '' : `<button type="button" class="small-btn" onclick="epRows.splice(${i}, 1); epUnsaved(); drawExtraPrices()" title="${escapeAttr(t('ep.delete'))}">${ico('trash')}</button>`}</td>
          </tr>`).join('')}</tbody>
      </table>
    </div>
    <button type="button" class="small-btn ep-add" onclick="epAddRow()">+ ${escapeHtml(t('ep.add'))}</button>`;
}
function epRead(el){
  const x = epRows[Number(el.closest('tr').dataset.i)];
  const f = el.dataset.f;
  if(f === 'active'){ x.active = el.checked; el.closest('tr').classList.toggle('is-off', !el.checked); }
  else if(f === 'price') x.prices[el.dataset.age] = Number(el.value) || 0;
  else if(f === 'tprice'){
    x.tripPrices = x.tripPrices || {};
    if(el.value === '') delete x.tripPrices[el.dataset.age]; else x.tripPrices[el.dataset.age] = Number(el.value) || 0;
    el.classList.toggle('is-own', el.value !== '');
  }
  else x[f] = el.value;
  epUnsaved();
}
function epAddRow(){
  epRows.push({ key: 'x' + Date.now().toString(36), en: '', ar: '', icon: '•', unit: 'trip', prices: { adult: 0, child: 0, infant: 0 }, active: true, builtIn: false });
  epUnsaved();
  drawExtraPrices();
  const inputs = document.querySelectorAll('#extraPricesGrid tbody tr:last-child input[data-f="en"]');
  if(inputs[0]) inputs[0].focus();
}

async function saveExtraPrices(e){
  e.preventDefault();
  const msg = document.getElementById('extraPricesMsg');
  if(epTrip){
    const prices = {};
    epRows.forEach(x => { if(x.tripPrices && Object.keys(x.tripPrices).length) prices[x.key] = x.tripPrices; });
    try{
      const out = await apiFetch('/reservations/extra-prices/trip/' + encodeURIComponent(epTrip), { method:'PUT', body: JSON.stringify({ prices }) });
      epRows = JSON.parse(JSON.stringify(out.catalog || []));
      drawExtraPrices();
      msg.textContent = '✓ ' + t('da.saved');
      msg.className = 'da-msg is-saved';
    }catch(err){ msg.textContent = err.message; msg.className = 'da-msg is-error'; }
    return false;
  }
  const unnamed = epRows.find(x => !x.builtIn && !(x.en || '').trim() && !(x.ar || '').trim());
  if(unnamed){ msg.textContent = t('ep.needName'); msg.className = 'da-msg is-error'; return false; }
  try{
    bkCatalog = (await apiFetch('/reservations/extra-prices', { method:'PUT', body: JSON.stringify({ catalog: epRows }) })).catalog;
    epRows = JSON.parse(JSON.stringify(bkCatalog));
    drawExtraPrices();
    msg.textContent = '✓ ' + t('da.saved');
    msg.className = 'da-msg is-saved';
  }catch(err){
    msg.textContent = err.message;
    msg.className = 'da-msg is-error';
  }
  return false;
}

/* ---------- Employees and their access (Admin only) ----------
   There are no departments: each employee gets exactly the access the Admin ticks for them.
   The templates (Customer Service, Accounting, ...) only tick boxes to start from. */
let staffList = [];
let staffOptions = null;        // { sections, extras }
let staffOpen = { access: null, details: null };
// Powers, grouped the way they're shown.
const POWER_GROUPS = [
  ['contracts', ['installments', 'import', 'export', 'link', 'summary', 'collector', 'assignCollector']],
  ['bookings', ['reserve', 'discount', 'payment', 'bookings']],
  ['work', ['chat', 'clients', 'schedule', 'tripUpdates', 'inbox', 'hajj', 'reports']],
  ['manage', ['approve', 'bookingAlerts', 'logins', 'block', 'cancelContract', 'approveDiscount', 'deletePayments', 'prices', 'offers', 'hajjSeasons', 'backups']]
];

async function loadStaffOptions(){
  if(!staffOptions) staffOptions = await apiFetch('/permissions/options');
  return staffOptions;
}

// A short line of what someone can do, e.g. "Reads 9 of 9 parts · Books trips · Answers chats".
function accessSummary(p){
  const parts = [];
  if(p.read) parts.push(t('da.sum.read').replace('{n}', localizeNumber((p.sections || []).length)).replace('{t}', localizeNumber(CONTRACT_SECTIONS.length)));
  if(p.add) parts.push(t('da.sum.add'));
  if(p.edit && p.edit !== 'none') parts.push(t('da.sum.edit.' + p.edit));
  POWER_GROUPS.flatMap(g => g[1]).forEach(k => { if(p[k]) parts.push(t('da.sum.x.' + k)); });
  return parts;
}

async function renderAdminStaff(){
  const box = document.getElementById('adminStaffList');
  if(!box || !isAdminUser()) return;
  drawNewStaffHours();
  try{ [staffList] = await Promise.all([apiFetch('/staff'), loadStaffOptions()]); }
  catch(err){ box.innerHTML = `<p class="auth-error">${escapeHtml(err.message)}</p>`; return; }
  const newBox = document.getElementById('hr-access');
  if(newBox && !newBox.querySelector('.acc-editor')){ newBox.innerHTML = accessEditorHtml(NEW_STAFF_KEY, {}); accSync(NEW_STAFF_KEY, false); }
  box.innerHTML = `
    <div class="st-row st-admin"><div class="st-who"><b>${escapeHtml(t('admin.bootstrapAccount'))}</b><span class="role-badge">${escapeHtml(t('menu.roleAdmin'))}</span></div><div class="st-sum ct-muted">${escapeHtml(t('st.adminAll'))}</div></div>
    ${staffList.length ? [...staffList].sort(staffOrder).map(staffRowHtml).join('') : `<p class="empty-state">${escapeHtml(t('admin.noStaff'))}</p>`}`;
  if(staffOpen.access) accSync(staffOpen.access, false);
}

function staffRowHtml(s){
  const sum = accessSummary(s.access || {});
  const key = s.username;
  return `
    <div class="st-row ${s.active ? '' : 'is-stopped'}" data-user="${escapeAttr(key)}">
      <div class="st-who">
        <b>${escapeHtml(s.name || key)}</b> <span class="ct-muted mono">${atUser(key)}</span>
        <span class="role-badge st-position ${s.level === 'manager' ? 'is-manager' : ''}">${escapeHtml(staffPosition(s) || t('st.noPosition'))}</span>
        ${s.builtIn ? `<span class="role-badge">${escapeHtml(t('st.builtIn'))}</span>` : ''}
        ${s.active ? '' : `<span class="role-badge st-stopped">${escapeHtml(t('st.stopped'))}</span>`}
        ${s.workHours ? `<span class="st-hours ct-muted">${ico('clock')} ${escapeHtml(workHoursLabel(s.workHours))}</span>` : ''}
      </div>
      <div class="st-sum">${sum.length ? sum.map(x => `<span class="st-chip">${escapeHtml(x)}</span>`).join('') : `<span class="ct-muted">${escapeHtml(t('da.sum.none'))}</span>`}</div>
      <div class="st-actions">
        <button class="small-btn ct-primary" onclick="toggleStaffPanel('access', ${jsArg(key)})">${escapeHtml(t('st.access'))}</button>
        ${s.builtIn ? '' : `
          <button class="small-btn" onclick="toggleStaffPanel('details', ${jsArg(key)})">${escapeHtml(t('st.details'))}</button>
          <button class="small-btn" onclick="setStaffActive(${jsArg(key)}, ${s.active ? 'false' : 'true'})">${escapeHtml(t(s.active ? 'st.stop' : 'st.activate'))}</button>
          <button class="small-btn danger" onclick="deleteStaff(${jsArg(key)})">${escapeHtml(t('admin.remove'))}</button>`}
      </div>
      ${staffOpen.access === key ? accessEditorHtml(key, s.access || {}) : ''}
      ${staffOpen.details === key ? staffDetailsHtml(s) : ''}
    </div>`;
}

function toggleStaffPanel(kind, username){
  staffOpen[kind] = staffOpen[kind] === username ? null : username;
  if(kind === 'access') staffOpen.details = null; else staffOpen.access = null;
  renderAdminStaff();
}

const accBox = (key) => document.querySelector(`.acc-editor[data-acc="${CSS.escape(key)}"]`);
const NEW_STAFF_KEY = '__new__'; // the access checklist inside "Create Staff Account"

function accessEditorHtml(key, p){
  const o = staffOptions || { sections: CONTRACT_SECTIONS };
  const isNew = key === NEW_STAFF_KEY; // in the create form: saved with the account, no own Save button
  return `
    <div class="acc-editor" data-acc="${escapeAttr(key)}" onchange="accSync(${jsArg(key)}, ${isNew ? 'false' : 'true'})">
      <div class="acc-block">
        <div class="da-sec-title">${escapeHtml(t('st.contracts'))}</div>
        <div class="da-controls">
          <label class="ct-check"><input type="checkbox" class="da-read" ${p.read ? 'checked' : ''}> ${escapeHtml(t('da.read'))}</label>
          <label class="ct-check"><input type="checkbox" class="da-add" ${p.add ? 'checked' : ''}> ${escapeHtml(t('da.add'))}</label>
          <label class="da-edit-label">${escapeHtml(t('da.edit'))}
            <select class="da-edit">${['none', 'own', 'all'].map(v => `<option value="${v}" ${p.edit === v ? 'selected' : ''}>${escapeHtml(t('da.edit.' + v))}</option>`).join('')}</select>
          </label>
        </div>
        <div class="da-sections">
          <div class="da-sec-title">${escapeHtml(t('da.canRead'))}</div>
          <div class="da-sec-grid">${o.sections.map(sec => `<label class="ct-check"><input type="checkbox" class="da-sec" value="${sec}" ${(p.sections || []).includes(sec) ? 'checked' : ''}> ${escapeHtml(t('da.sec.' + sec))}</label>`).join('')}</div>
          <p class="role-note da-always">${escapeHtml(t('da.always'))}</p>
        </div>
      </div>
      ${POWER_GROUPS.map(([g, keys]) => `
        <div class="acc-block">
          <div class="da-sec-title">${escapeHtml(t('st.group.' + g))}</div>
          <div class="da-sec-grid">${keys.map(x => `<label class="ct-check"><input type="checkbox" class="da-extra" value="${x}" ${p[x] ? 'checked' : ''}> ${escapeHtml(t('da.x.' + x))}</label>`).join('')}</div>
        </div>`).join('')}
      <p class="role-note">${escapeHtml(t('st.adminOnly'))}</p>
      ${isNew ? '' : `<div class="da-actions">
        <button type="button" class="btn btn-primary" onclick="saveStaffAccess(${jsArg(key)})">${escapeHtml(t('da.save'))}</button>
        <span class="da-msg"></span>
      </div>`}
    </div>`;
}

// Keep the boxes consistent while the Admin clicks (same rules as the server).
function accSync(key, changed){
  const card = accBox(key);
  if(!card) return;
  const read = card.querySelector('.da-read'), edit = card.querySelector('.da-edit');
  const secs = [...card.querySelectorAll('.da-sec')];
  const extra = (x) => card.querySelector(`.da-extra[value="${x}"]`);
  const editAll = edit.value === 'all';
  const linkOn = extra('link').checked || extra('logins').checked;
  const needsRead = ['export', 'reserve', 'discount', 'payment', 'reports', 'block', 'cancelContract', 'deletePayments', 'assignCollector'].some(x => extra(x).checked);
  if(editAll){ read.checked = true; secs.forEach(s => { s.checked = true; }); }
  if(linkOn || needsRead) read.checked = true;
  const accountBox = secs.find(s => s.value === 'account');
  if(linkOn && accountBox) accountBox.checked = true;
  read.disabled = editAll || linkOn || needsRead;
  secs.forEach(s => { s.disabled = editAll || !read.checked || (linkOn && s.value === 'account'); });
  card.querySelector('.da-sections').classList.toggle('is-off', !read.checked);
  if(changed){ const msg = card.querySelector('.da-msg'); msg.textContent = t('da.unsaved'); msg.className = 'da-msg is-unsaved'; }
}

function readAccess(card){
  const body = {
    read: card.querySelector('.da-read').checked, add: card.querySelector('.da-add').checked, edit: card.querySelector('.da-edit').value,
    sections: [...card.querySelectorAll('.da-sec')].filter(s => s.checked).map(s => s.value)
  };
  card.querySelectorAll('.da-extra').forEach(x => { body[x.value] = x.checked; });
  return body;
}

async function saveStaffAccess(key){
  const card = accBox(key);
  const msg = card.querySelector('.da-msg');
  try{
    const r = await apiFetch('/staff/' + encodeURIComponent(key) + '/access', { method: 'PUT', body: JSON.stringify(readAccess(card)) });
    const s = staffList.find(x => x.username === key);
    if(s) s.access = r.access;
    staffOpen.access = null;
    await renderAdminStaff();
    const row = document.querySelector(`.st-row[data-user="${CSS.escape(key)}"] .st-sum`);
    if(row){ row.insertAdjacentHTML('beforeend', `<span class="da-msg is-saved">✓ ${escapeHtml(t('da.saved'))}</span>`); }
  }catch(err){ msg.textContent = err.message; msg.className = 'da-msg is-error'; }
}

/* ---- Working hours (Admin sets them per employee; the server enforces them, Egypt time) ---- */
const WH_DAYS = [6, 0, 1, 2, 3, 4, 5]; // Saturday first, as the week runs in Egypt
function fmtHM(hm){
  if(!hm) return '';
  const [h, m] = hm.split(':').map(Number);
  const d = new Date(2000, 0, 1, h, m);
  return d.toLocaleTimeString(LANG === 'ar' ? 'ar-EG' : 'en-US', { hour: 'numeric', minute: '2-digit' });
}
function workHoursLabel(wh){
  if(!wh || !wh.from) return '';
  const days = wh.days && wh.days.length && wh.days.length < 7 ? (sep()) + WH_DAYS.filter(d => wh.days.includes(d)).map(d => t('wh.d' + d)).join(LANG === 'ar' ? '، ' : ', ') : '';
  return `${fmtHM(wh.from)} ${rarr()} ${fmtHM(wh.to)}${days}`;
}
function offHoursText(wh){
  return wh && wh.from ? t('wh.off').replace('{from}', fmtHM(wh.from)).replace('{to}', fmtHM(wh.to)) : t('wh.offPlain');
}
function workHoursHtml(wh){
  wh = wh || {};
  const on = (d) => !wh.days || !wh.days.length || wh.days.includes(d);
  return `
    <div class="wh-box">
      <div class="wh-times">
        <label class="field"><span>${escapeHtml(t('wh.from'))}</span><input type="time" class="wh-from" value="${escapeAttr(wh.from || '')}"></label>
        <label class="field"><span>${escapeHtml(t('wh.to'))}</span><input type="time" class="wh-to" value="${escapeAttr(wh.to || '')}"></label>
      </div>
      <div class="wh-days">${WH_DAYS.map(d => `<label class="ct-check"><input type="checkbox" class="wh-day" value="${d}" ${on(d) ? 'checked' : ''}> ${escapeHtml(t('wh.d' + d))}</label>`).join('')}</div>
    </div>`;
}
function readWorkHours(box){
  const from = box.querySelector('.wh-from').value, to = box.querySelector('.wh-to').value;
  const days = [...box.querySelectorAll('.wh-day')].filter(x => x.checked).map(x => Number(x.value));
  return { from, to, days };
}
function drawNewStaffHours(){
  const box = document.getElementById('hr-hours');
  if(box && !box.querySelector('.wh-box')) box.innerHTML = workHoursHtml(null);
}

function staffDetailsHtml(s){
  return `
    <form class="st-details" onsubmit="return saveStaffDetails(event, ${jsArg(s.username)})">
      <div class="form-grid">
        <div class="field"><label>${escapeHtml(t('portal.fullname'))}</label><input name="name" value="${escapeAttr(s.name || '')}" required></div>
        <div class="field"><label>${escapeHtml(t('st.department'))}</label><select name="department" required>${deptOptionsHtml(s.department || guessPosition(s.jobTitle).department)}</select>
          ${!s.department && s.jobTitle ? `<div class="role-note">${escapeHtml(t('st.oldTitle').replace('{t}', s.jobTitle))}</div>` : ''}</div>
        <div class="field"><label>${escapeHtml(t('st.level'))}</label><select name="level" required>${levelOptionsHtml(s.level || guessPosition(s.jobTitle).level)}</select></div>
        <div class="field"><label>${escapeHtml(t('portal.email'))}</label><input name="email" type="email" dir="ltr" value="${escapeAttr(s.email || '')}" required></div>
        <div class="field"><label>${escapeHtml(t('portal.phone'))}</label><input name="phone" dir="ltr" inputmode="tel" value="${escapeAttr(s.phone || '')}" required></div>
        <div class="field"><label>${escapeHtml(t('portal.address'))}</label><input name="address" value="${escapeAttr(s.address || '')}"></div>
        <div class="field"><label>${escapeHtml(t('st.newPassword'))}</label><input name="password" type="password" autocomplete="new-password" placeholder="${escapeAttr(t('st.newPasswordPh'))}"></div>
      </div>
      <h4 class="st-access-title">${escapeHtml(t('wh.title'))}</h4>
      <p class="role-note" style="margin:-4px 0 10px;">${escapeHtml(t('wh.hint'))}</p>
      ${workHoursHtml(s.workHours)}
      <div class="da-actions"><button type="submit" class="btn btn-primary">${escapeHtml(t('da.save'))}</button><span class="da-msg"></span></div>
    </form>`;
}

async function saveStaffDetails(e, username){
  e.preventDefault();
  const f = e.target;
  const msg = f.querySelector('.da-msg');
  if(!f.department.value || !f.level.value){ msg.textContent = t('st.positionNeeded'); msg.className = 'da-msg is-error'; return false; }
  const body = { name: f.name.value.trim(), department: f.department.value, level: f.level.value, email: f.email.value.trim(), phone: f.phone.value.trim(), address: f.address.value.trim(), workHours: readWorkHours(f) };
  if(f.password.value){
    if(!isStrongPassword(f.password.value)){ msg.textContent = t('err.weakPassword'); msg.className = 'da-msg is-error'; return false; }
    body.password = f.password.value;
  }
  try{
    await apiFetch('/staff/' + encodeURIComponent(username), { method: 'PATCH', body: JSON.stringify(body) });
    staffOpen.details = null;
    renderAdminStaff();
  }catch(err){ msg.textContent = err.message; msg.className = 'da-msg is-error'; }
  return false;
}

async function setStaffActive(username, active){
  if(!await ffConfirm(t(active ? 'st.activateConfirm' : 'st.stopConfirm'))) return;
  try{ await apiFetch('/staff/' + encodeURIComponent(username), { method: 'PATCH', body: JSON.stringify({ active }) }); }
  catch(err){ alert(err.message); }
  renderAdminStaff();
}

// Admin creates an employee account (access from the chosen template, then adjusted in "Access").
async function createStaffAccount(e){
  e.preventDefault();
  const v = (id) => document.getElementById(id).value.trim();
  const msg = document.getElementById('createHrMsg');
  msg.classList.remove('is-success');
  msg.textContent = '';
  const password = document.getElementById('hr-password').value;
  if(!isStrongPassword(password)){ msg.textContent = t('err.weakPassword'); return false; }
  if(!v('hr-dept') || !v('hr-level')){ msg.textContent = t('st.positionNeeded'); return false; }
  const card = accBox(NEW_STAFF_KEY);
  const access = card ? readAccess(card) : {};
  const anything = access.read || access.add || access.edit !== 'none' || Object.entries(access).some(([k, val]) => val === true);
  if(!anything && !await ffConfirm(t('st.noAccessConfirm'))) return false;
  try{
    const made = await apiFetch('/staff', { method:'POST', body: JSON.stringify({
      name: v('hr-name'), username: v('hr-username'), password, department: v('hr-dept'), level: v('hr-level'),
      email: v('hr-email'), phone: v('hr-phone'),
      workHours: readWorkHours(document.getElementById('hr-hours')),
      access
    }) });
    document.getElementById('createHrForm').reset();
    document.getElementById('hr-access').innerHTML = ''; // a fresh, empty checklist for the next person
    document.getElementById('hr-hours').innerHTML = '';
    msg.textContent = t('st.createdWithAccess').replace('{u}', made.username);
    msg.classList.add('is-success');
    staffOpen = { access: null, details: null };
    await renderAdminStaff();
    const row = document.querySelector(`.st-row[data-user="${CSS.escape(made.username)}"]`);
    if(row) row.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }catch(err){
    msg.textContent = err.message;
  }
  return false;
}

async function deleteStaff(username){
  if(!await ffConfirm(t('st.removeConfirm'))) return;
  try{ await apiFetch('/staff/' + encodeURIComponent(username), { method: 'DELETE' }); }
  catch(err){ alert(err.message); }
  renderAdminStaff();
}

/* ============================================================
   PUBLIC CONTACT FORM — /api/messages
   ============================================================ */
async function submitContactForm(e){
  e.preventDefault();
  const name = document.getElementById('cf-name').value.trim();
  const email = document.getElementById('cf-email').value.trim();
  const phone = document.getElementById('cf-phone').value.trim();
  const message = document.getElementById('cf-message').value.trim();

  try{
    await apiFetch('/messages', { method: 'POST', body: JSON.stringify({ name, email, phone, message }) });
    document.getElementById('contactForm').reset();
    document.getElementById('cfMsg').textContent = t('contact.formSuccess');
  }catch(err){
    document.getElementById('cfMsg').textContent = err.message;
  }
  return false;
}

/* ---------- WhatsApp buttons ----------
   Open WhatsApp (app or web) with a ready message to the client; staff check it and press send.
   No WhatsApp account setup is needed. Messages are in Arabic (clients' language). */
function waNumber(phone){
  let d = String(phone || '').replace(/\D/g, '');
  if(!d) return '';
  if(d.startsWith('00')) d = d.slice(2);
  // Already with a country code (Egypt 20, Saudi 966, Gulf / Jordan): as is.
  if(/^(20|966|971|965|974|973|968|962)/.test(d) && d.length >= 11) return d;
  if(/^05\d{8}$/.test(d)) return '966' + d.slice(1);   // Saudi mobile 05xxxxxxxx
  if(/^5\d{8}$/.test(d)) return '966' + d;
  if(d.startsWith('0')) return '20' + d.slice(1);      // Egyptian 01xxxxxxxxx
  return '20' + d;
}
const waLink = (phone, text) => `https://wa.me/${waNumber(phone)}${text ? '?text=' + encodeURIComponent(text) : ''}`;
function waBtn(phone, text){
  if(!waNumber(phone)) return '';
  return `<a class="wa-btn" href="${escapeAttr(waLink(phone, text))}" target="_blank" rel="noopener" title="${escapeAttr(t('wa.send'))}" onclick="event.stopPropagation()">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.2-.2-.5-.3z"/></svg>
    <span>${escapeHtml(t('wa.label'))}</span></a>`;
}
const waMoney = (n) => `${Math.round(Number(n) || 0).toLocaleString('ar-EG')} ج.م`;
const waDate = (d) => { if(!d) return ''; const x = new Date(d + 'T00:00:00'); return isNaN(x) ? d : x.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }); };
const waHello = (name) => `السلام عليكم ${name ? String(name).split(/\s+/)[0] : ''}، معك فور فيرتس.`;

const WA = {
  contract(c){
    const comp = c.computed || {};
    let m = `${waHello(c.client && c.client.name)}\nبخصوص عقدك رقم ${c.contractNo}`;
    if(comp.overdueCount > 0) m += `: لديك ${comp.overdueCount.toLocaleString('ar-EG')} قسط متأخر بإجمالي ${waMoney(comp.overdueAmount)}. برجاء التفضل بالسداد في أقرب فرع.`;
    else if(comp.nextDue) m += `: القسط القادم ${waMoney(comp.nextDue.amount)} بتاريخ ${waDate(comp.nextDue.date)}.`;
    else m += '.';
    return m;
  },
  booking(r){
    const mm = extrasMoney(r);
    let m = `${waHello(r.clientName)}\nتم تأكيد حجز رحلتك (${r.destination}) يوم ${waDate(r.start)} لعدد ${(r.travelers || []).length || r.seats || 1} مسافر.`;
    if(mm.due) m += `\nالإضافات: ${waMoney(mm.due)} — المدفوع ${waMoney(mm.paid)} — المتبقي ${waMoney(mm.remaining)}.`;
    return m;
  },
  remind(r){
    return `${waHello(r.clientName)}\nتذكير: متبقٍ ${waMoney(r.remaining)} من إضافات رحلتك (${r.destination}) يوم ${waDate(r.start)}. برجاء السداد في أقرب فرع.`;
  },
  hajj(a){
    const name = a.applicants[0] && a.applicants[0].name;
    let m = `${waHello(name)}\nبخصوص طلب الحج رقم ${a.appNo}:`;
    if(a.docsMissing) m += ` برجاء استكمال أوراق الهوية الناقصة (البطاقة أو الجواز وصورة ٤×٦ بخلفية بيضاء).`;
    else if(a.status === 'won') m += ` مبروك! تم اختياركم في قرعة الوزارة. المتبقي للسداد ${waMoney(a.remaining)}.`;
    else if(a.status === 'lost') m += ` للأسف لم يتم الاختيار في قرعة الوزارة هذه المرة.`;
    else if(a.status === 'booked') m += ` تم حجز الحج المباشر. المتبقي للسداد ${waMoney(a.remaining)}.`;
    else if(a.status === 'registered') m += ` تم تسجيلكم في القرعة، وسنبلغكم بالنتيجة فور إعلانها.`;
    return m;
  }
};

/* ---------- Database backups (Admin) ---------- */
/* ---- Security log (Admin) ---- */
let auditKind = '';
const AUDIT_KINDS = ['', 'login', 'password', 'staff', 'data'];
async function renderAudit(kind){
  if(kind !== undefined) auditKind = kind;
  const box = document.getElementById('auditList'), filter = document.getElementById('auditFilter');
  if(!box || !isAdminUser()) return;
  filter.innerHTML = AUDIT_KINDS.map(k => `<button type="button" class="small-btn ${k === auditKind ? 'ct-primary' : ''}" onclick="renderAudit('${k}')">${escapeHtml(t('au.k.' + (k || 'all')))}</button>`).join('');
  let rows;
  try{ rows = await apiFetch('/audit' + (auditKind ? '?kind=' + auditKind : '')); }
  catch(err){ box.innerHTML = `<p class="auth-error">${escapeHtml(err.message)}</p>`; return; }
  if(!rows.length){ box.innerHTML = `<p class="empty-state">${escapeHtml(t('au.none'))}</p>`; return; }
  const when = (d) => new Date(d).toLocaleString(LANG === 'ar' ? 'ar-EG' : 'en-GB', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const bad = (a) => /^login\.(fail|locked|offHours)$/.test(a);
  box.innerHTML = `<div class="au-wrap"><table class="pay-list au-table">
    <thead><tr><th>${escapeHtml(t('au.when'))}</th><th>${escapeHtml(t('au.what'))}</th><th>${escapeHtml(t('au.who'))}</th><th>${escapeHtml(t('au.target'))}</th><th>${escapeHtml(t('au.detail'))}</th><th>${escapeHtml(t('au.ip'))}</th></tr></thead>
    <tbody>${rows.map(r => `<tr class="${bad(r.action) ? 'au-bad' : ''}">
      <td class="mono">${escapeHtml(when(r.at))}</td>
      <td>${escapeHtml(t('au.a.' + r.action) !== 'au.a.' + r.action ? t('au.a.' + r.action) : r.action)}</td>
      <td><bdi>${escapeHtml(r.by || '—')}</bdi></td>
      <td><bdi>${escapeHtml(r.target || '—')}</bdi></td>
      <td><bdi>${escapeHtml(r.detail || '')}</bdi></td>
      <td class="mono ct-muted"><bdi>${escapeHtml(r.ip || '')}</bdi></td></tr>`).join('')}</tbody></table></div>`;
}

async function renderBackups(){
  const box = document.getElementById('backupList');
  if(!box || !canPower('backups')) return;
  let data;
  try{ data = await apiFetch('/backups'); }catch(err){ box.innerHTML = `<p class="auth-error">${escapeHtml(err.message)}</p>`; return; }
  const size = (b) => b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.round(b / 1024) + ' KB';
  box.innerHTML = data.backups.length ? `<table class="pay-list"><thead><tr><th>${escapeHtml(t('bu.date'))}</th><th>${escapeHtml(t('bu.size'))}</th><th></th></tr></thead>
    <tbody>${data.backups.map(b => `<tr><td>${escapeHtml(new Date(b.createdAt).toLocaleString(LANG === 'ar' ? 'ar-EG' : 'en-GB'))}</td><td>${escapeHtml(size(b.size))}</td>
      <td><button class="small-btn" onclick="downloadBackup(${jsArg(b.file)})">⬇ ${escapeHtml(t('bu.download'))}</button></td></tr>`).join('')}</tbody></table>`
    : `<p class="empty-state">${escapeHtml(t('bu.none'))}</p>`;
}
async function backupNow(btn){
  btn.disabled = true;
  const msg = document.getElementById('backupMsg');
  msg.textContent = t('bu.working'); msg.className = 'da-msg';
  try{ await apiFetch('/backups', { method: 'POST' }); msg.textContent = '✓ ' + t('bu.done'); msg.className = 'da-msg is-saved'; }
  catch(err){ msg.textContent = err.message; msg.className = 'da-msg is-error'; }
  btn.disabled = false;
  renderBackups();
}
async function downloadBackup(file){
  try{
    const res = await fetch(`${API_BASE}/backups/${encodeURIComponent(file)}`, { credentials: 'include', headers: apiAuthHeaders() });
    if(!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Download failed');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(await res.blob());
    a.download = file;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }catch(err){ alert(err.message); }
}

/* ---------- Staff alerts: red counters on the portal tabs ----------
   Conversations waiting for an answer, discount requests waiting for the Admin, and what's new in
   the Inbox, Hajj (online applications) and Reservations (online bookings) since this person last
   opened that tab. Checked every 30 seconds while the staff portal is open. */
const ALERT_TABS = { chat: ['chat'], reservations: ['discounts', 'bookings'], inbox: ['inbox'], hajj: ['hajj'], schedule: ['placeRequests'] };
let lastAlerts = {}, lastAlertTotal = 0;
const ALERT_ICON = { chat: 'chat', discounts: 'tag', bookings: 'ticket', inbox: 'mail', hajj: 'landmark', placeRequests: 'users' };

/* Notifications page (side menu → Notifications): every waiting thing in one list, newest booking
   requests first; each row opens the place where it is handled. */
async function renderNotifications(){
  const box = document.getElementById('notifList');
  if(!box) return;
  const a = lastAlerts || {};
  const popOn = isAdminUser() || canPower('bookingAlerts');
  let requests = [];
  if(popOn && a.bookings){ try{ requests = await apiFetch('/reservations/awaiting'); }catch(e){} }
  const newest = requests.slice().sort((x, y) => String(y.createdAt).localeCompare(String(x.createdAt))).slice(0, 8);
  const rows = [];
  newest.forEach(r => rows.push(`<button type="button" class="nf-row" onclick="openBookingRequests(${jsArg(r._id)})">
      <span class="nf-ico">${ico('ticket')}</span>
      <span class="nf-text"><b><bdi>${escapeHtml(r.clientName || '')}</bdi> — ${escapeHtml(r.destination || '')}</b>
      <span>${fmtDate(r.start)} ${rarr()} ${fmtDate(r.end)}${sep()}${escapeHtml(tn('nb.seats', (r.seats || 1)))}</span></span></button>`));
  Object.entries(ALERT_TABS).forEach(([tab, keys]) => keys.forEach(k => {
    if(!a[k] || (k === 'bookings' && newest.length) || !staffTabs[tab]) return; // booking requests are listed one by one above
    rows.push(`<button type="button" class="nf-row" onclick="switchAdminTab('${tab}')">
      <span class="nf-ico">${ico(ALERT_ICON[k] || 'bell')}</span>
      <span class="nf-text"><b>${escapeHtml(tn('al.' + k, a[k]))}</b></span>
      <span class="nf-count">${escapeHtml(localizeNumber(a[k]))}</span></button>`);
  }));
  box.innerHTML = rows.length ? `<div class="nf-list">${rows.join('')}</div>`
    : `<div class="empty-state nf-empty">${ico('check')} ${escapeHtml(t('nf.none'))}</div>`;
}
function openNotifications(){
  goPortal();
  switchAdminTab('notifications');
  renderNotifications();
  refreshAlerts();
}
const SEEN_TABS = ['inbox', 'hajj', 'reservations'];
const BASE_TITLE = document.title;
let alertTimer = null;
const seenKey = (tab) => `ff_seen_${session && session.username}_${tab}`;
function getSeen(tab){ try{ return localStorage.getItem(seenKey(tab)) || ''; }catch(e){ return ''; } }
function markSeen(tab){ try{ localStorage.setItem(seenKey(tab), new Date().toISOString()); }catch(e){} }
function setTabBadge(tab, n, title){
  const btn = document.getElementById('tabBtn-' + tab);
  if(!btn) return;
  let b = btn.querySelector('.tab-badge');
  if(!b){ b = document.createElement('span'); b.className = 'tab-badge'; btn.appendChild(b); }
  b.textContent = n > 99 ? '99+' : localizeNumber(n);
  b.dataset.n = n;                 // the plain number, for the side menu's Notifications count
  b.classList.toggle('hidden', !n);
  btn.title = title || '';
}
async function refreshAlerts(){
  if(!session || session.type === 'client' || document.getElementById('portal-admin').classList.contains('hidden')) return;
  const q = new URLSearchParams();
  SEEN_TABS.forEach(tab => { const v = getSeen(tab); if(v) q.set(tab, v); });
  // New booking requests: ask for the ones sent after the last pop-up (the first time: from now on).
  const popOn = isAdminUser() || canPower('bookingAlerts');
  if(popOn){ if(!getSeen('bookingsPop')) markSeen('bookingsPop'); q.set('bookingsSince', getSeen('bookingsPop')); }
  let a;
  try{ a = await apiFetch('/alerts?' + q); }catch(e){ return; }
  setBell(popOn, a.bookings || 0);
  if(popOn && (a.newBookings || []).length){
    try{ localStorage.setItem(seenKey('bookingsPop'), new Date(a.newBookings[0].createdAt).toISOString()); }catch(e){}
    ringBell(a.newBookings);
    if(tabsLoaded.has('reservations')) renderAwaiting();
  }
  let total = 0;
  Object.entries(ALERT_TABS).forEach(([tab, keys]) => {
    const n = keys.reduce((sum, k) => sum + (a[k] || 0), 0);
    total += n;
    setTabBadge(tab, n, keys.filter(k => a[k]).map(k => tn('al.' + k, a[k])).join((sep())));
  });
  document.title = (total ? `(${total}) ` : '') + BASE_TITLE;
  lastAlerts = a; lastAlertTotal = total;
  if(document.getElementById('adminPanelNotifications').classList.contains('active')) renderNotifications();
}
/* Pop-up for staff with the "booking request alerts" access when a client asks for a seat.
   Also a short sound, and a system notification when the site is in the background (if allowed). */
function ringBell(list){
  const bell = document.getElementById('nbBell');
  if(bell){ bell.classList.add('has-new'); bell.classList.remove('ring'); void bell.offsetWidth; bell.classList.add('ring'); }
  if(!document.getElementById('nbPanel').classList.contains('hidden')) renderBellPanel();
  try{
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.18].forEach((d, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = i ? 880 : 660;
      g.gain.setValueAtTime(0.08, ctx.currentTime + d);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + d + 0.25);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + d); o.stop(ctx.currentTime + d + 0.26);
    });
  }catch(e){}
  if(document.hidden && 'Notification' in window && Notification.permission === 'granted'){
    try{
      const r = list[0];
      const n = new Notification(t('nb.title'), { body: `${r.clientName} — ${r.destination} (${r.start})`, tag: 'ff-booking' });
      n.onclick = () => { window.focus(); openBookingRequests(); n.close(); };
    }catch(e){}
  }
}
function closeBookingPopup(){ closeBellPanel(); }
function openBookingRequests(id){
  closeBellPanel();
  if(document.getElementById('portal-admin').classList.contains('hidden') || document.getElementById('view-portal').classList.contains('hidden')) goPortal();
  switchAdminTab('reservations');
  renderAwaiting().then(() => {
    const el = (id && document.getElementById('aw-' + id)) || document.getElementById('awaitingBox');
    if(el){ el.scrollIntoView({ behavior: 'smooth', block: id ? 'center' : 'start' }); if(id){ el.classList.add('aw-flash'); setTimeout(() => el.classList.remove('aw-flash'), 2200); } }
  });
}
async function askDesktopAlerts(){
  try{ await Notification.requestPermission(); }catch(e){}
  closeBookingPopup();
}
function startAlerts(){ stopAlerts(); refreshAlerts(); alertTimer = setInterval(refreshAlerts, 30000); }
function stopAlerts(){ if(alertTimer) clearInterval(alertTimer); alertTimer = null; document.title = BASE_TITLE; setBell(false, 0); }

/* ============================================================
   FORGOT PASSWORD (email link) — /api/auth/forgot, /api/auth/reset
   ============================================================ */
function openForgotPassword(){
  openModal('hajjModal');
  document.getElementById('hajjBody').innerHTML = `
    <h3>${ico('key')} ${escapeHtml(t('fp.title'))}</h3>
    <p class="role-note">${escapeHtml(t('fp.hint'))}</p>
    <form onsubmit="return sendForgotPassword(event)">
      <div class="field"><label>${escapeHtml(t('portal.email'))}</label><input type="email" name="email" dir="ltr" required autocomplete="email"></div>
      <div class="ct-form-actions"><button type="submit" class="btn btn-primary">${escapeHtml(t('fp.send'))}</button><span class="auth-error fp-msg" style="margin:0;"></span></div>
    </form>`;
}
async function sendForgotPassword(e){
  e.preventDefault();
  const f = e.target, msg = f.querySelector('.fp-msg'), btn = f.querySelector('[type=submit]');
  msg.textContent = ''; msg.classList.remove('is-success');
  btn.disabled = true;
  try{
    await apiFetch('/auth/forgot', { method: 'POST', body: JSON.stringify({ email: f.email.value.trim() }) });
    msg.textContent = t('fp.sent'); msg.classList.add('is-success');
  }catch(err){ msg.textContent = err.message; btn.disabled = false; }
  return false;
}
// Opened from the emailed link: #reset=<token>
function openResetPassword(token){
  openModal('hajjModal');
  document.getElementById('hajjBody').innerHTML = `
    <h3>${ico('key')} ${escapeHtml(t('fp.newTitle'))}</h3>
    <form onsubmit="return saveResetPassword(event, ${jsArg(token)})">
      <div class="field"><label>${escapeHtml(t('settings.newPassword'))}</label><input type="password" name="password" required minlength="8" autocomplete="new-password">
        <div class="role-note">${escapeHtml(t('portal.passwordHint'))}</div></div>
      <div class="field"><label>${escapeHtml(t('fp.repeat'))}</label><input type="password" name="password2" required autocomplete="new-password"></div>
      <div class="ct-form-actions"><button type="submit" class="btn btn-primary">${escapeHtml(t('fp.save'))}</button><span class="auth-error fp-msg" style="margin:0;"></span></div>
    </form>`;
}
async function saveResetPassword(e, token){
  e.preventDefault();
  const f = e.target, msg = f.querySelector('.fp-msg');
  msg.textContent = '';
  if(f.password.value !== f.password2.value){ msg.textContent = t('fp.mismatch'); return false; }
  if(!isStrongPassword(f.password.value)){ msg.textContent = t('err.weakPassword'); return false; }
  try{
    await apiFetch('/auth/reset', { method: 'POST', body: JSON.stringify({ token, password: f.password.value }) });
    history.replaceState(null, '', location.pathname + location.search);
    document.getElementById('hajjBody').innerHTML = `<div class="bk-done"><div class="bk-check">✓</div><h3>${escapeHtml(t('fp.done'))}</h3>
      <div class="ct-form-actions" style="justify-content:center;"><button class="btn btn-primary" onclick="closeModal('hajjModal'); goPortalTab('login')">${escapeHtml(t('nav.login'))}</button></div></div>`;
  }catch(err){ msg.textContent = err.message; }
  return false;
}

/* ============================================================
   UTIL
   ============================================================ */
function escapeHtml(str){
  return String(str ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function escapeAttr(str){ return escapeHtml(str); }
// "@username" kept in one piece, with the @ in front, also inside Arabic text.
function atUser(u){ return `<bdi dir="ltr">@${escapeHtml(u)}</bdi>`; }

/* ============================================================
   ACCESSIBILITY (WCAG 2.1 AA) — applied to every screen, also the ones drawn later:
   - each form label is tied to its box, so screen readers read "Username, edit text";
   - boxes and dropdowns without a visible label get a spoken name;
   - clickable rows and cards work with the keyboard (Tab, then Enter or Space);
   - pop-up windows: focus moves inside, Tab stays inside, Escape closes, focus goes back.
   ============================================================ */
let a11yIds = 0;
const A11Y_CONTROL = 'input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]), select, textarea';
function a11yLabels(root){
  root.querySelectorAll('.field').forEach(f => {
    const label = f.querySelector(':scope > label');
    if(!label || label.htmlFor || label.querySelector('input, select, textarea')) return;
    const control = f.querySelector(A11Y_CONTROL);
    if(!control) return;
    if(!control.id) control.id = 'ff-f' + (++a11yIds);
    label.htmlFor = control.id;
  });
  root.querySelectorAll('input:not([type=hidden]), select, textarea').forEach(c => {
    if((c.labels && c.labels.length) || c.hasAttribute('aria-label') || c.hasAttribute('aria-labelledby')) return;
    // A box inside a table: named after its column heading.
    const cell = c.closest('td'), table = cell && cell.closest('table');
    const th = table && table.tHead && table.tHead.rows[0] && table.tHead.rows[0].cells[cell.cellIndex];
    const name = c.getAttribute('placeholder') || c.getAttribute('title') || (th && th.textContent.trim()) ||
      (c.tagName === 'SELECT' && c.options[0] ? c.options[0].textContent.replace(/^[—\-\s]+|[—\-\s]+$/g, '') : '');
    if(name) c.setAttribute('aria-label', name.trim());
  });
  root.querySelectorAll('.modal-close:not([aria-label]), .tg-close:not([aria-label])').forEach(b => b.setAttribute('aria-label', t('ct.close')));
}
// Rows and cards that open something when clicked: reachable with Tab, opened with Enter or Space.
const A11Y_CLICKABLE = '[onclick]:not(button):not(a):not(input):not(select):not(textarea):not(label):not(td):not(.modal-overlay):not(.ff-intro):not(.hj-detail)';
function a11yClickables(root){
  root.querySelectorAll(A11Y_CLICKABLE).forEach(el => {
    if(el.hasAttribute('tabindex')) return;
    el.setAttribute('tabindex', '0');
    if(el.tagName !== 'TR') el.setAttribute('role', el.classList.contains('brand') ? 'link' : 'button');
  });
  const sc = document.getElementById('publicScheduleList'); // the trips scroller: arrow keys scroll it
  if(sc && !sc.hasAttribute('tabindex')){ sc.setAttribute('tabindex', '0'); sc.setAttribute('role', 'region'); }
  if(sc) sc.setAttribute('aria-label', t('schedule.heading'));
}
document.addEventListener('keydown', (e) => {
  if((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches(A11Y_CLICKABLE) && e.target.getAttribute('tabindex') === '0'){
    e.preventDefault(); e.target.click();
  }
});

// Pop-up windows (.modal-overlay): the newest one shown is "on top".
const a11yOpeners = new WeakMap();
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const openModals = () => [...document.querySelectorAll('.modal-overlay:not(.hidden)')];
function focusablesIn(el){ return [...el.querySelectorAll(FOCUSABLE)].filter(x => x.offsetParent !== null); }
function a11yModalShown(ov){
  a11yOpeners.set(ov, document.activeElement);
  const box = ov.querySelector('.modal-box') || ov;
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
  const h = box.querySelector('h2, h3');
  if(h){ if(!h.id) h.id = 'ff-h' + (++a11yIds); box.setAttribute('aria-labelledby', h.id); }
  setTimeout(() => {
    if(ov.classList.contains('hidden') || ov.contains(document.activeElement)) return;
    const first = focusablesIn(box).find(x => !x.classList.contains('modal-close')) || box.querySelector('.modal-close');
    if(first) first.focus({ preventScroll: true });
  }, 60);
}
function a11yModalHidden(ov){
  const back = a11yOpeners.get(ov);
  a11yOpeners.delete(ov);
  if(back && document.contains(back) && back.focus && !openModals().length) back.focus({ preventScroll: true });
}
new MutationObserver((list) => list.forEach(m => {
  const ov = m.target;
  if(!ov.classList || !ov.classList.contains('modal-overlay')) return;
  const was = (m.oldValue || '').split(/\s+/).includes('hidden'), now = ov.classList.contains('hidden');
  if(was && !now) a11yModalShown(ov);
  if(!was && now) a11yModalHidden(ov);
})).observe(document.body, { attributes: true, attributeFilter: ['class'], attributeOldValue: true, subtree: true });
document.addEventListener('keydown', (e) => {
  const top = openModals().pop();
  if(!top || document.querySelector('.ff-dialog-overlay')) return; // the site's own message boxes handle their keys
  if(e.key === 'Escape'){
    const x = top.querySelector('.modal-close');
    if(x) x.click(); else top.classList.add('hidden');
    e.preventDefault();
  } else if(e.key === 'Tab'){
    const f = focusablesIn(top);
    if(!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if(e.shiftKey && (document.activeElement === first || !top.contains(document.activeElement))){ e.preventDefault(); last.focus(); }
    else if(!e.shiftKey && (document.activeElement === last || !top.contains(document.activeElement))){ e.preventDefault(); first.focus(); }
  }
});
// Run on the page now and on whatever is drawn later (once per frame at most).
let a11yQueued = false;
function a11yRun(){ a11yQueued = false; a11yLabels(document); a11yClickables(document); }
new MutationObserver(() => { if(!a11yQueued){ a11yQueued = true; requestAnimationFrame(a11yRun); } })
  .observe(document.body, { childList: true, subtree: true });
a11yRun();

/* ============================================================
   REFRESH KEEPS THE PLACE — the open page (website or dashboard), the staff tab and the scroll
   position are remembered for this browser tab only (sessionStorage), so pressing refresh
   comes back to the same place. A new tab, or the phone app, still opens on Home.
   ============================================================ */
const VIEW_KEY = 'ff_view';
let restoreTab = null;
try{ if('scrollRestoration' in history) history.scrollRestoration = 'manual'; }catch(e){}
window.addEventListener('pagehide', () => {
  if(IS_NATIVE) return;
  const portal = document.getElementById('view-portal');
  const panel = document.querySelector('#portal-admin .admin-panel.active');
  const state = {
    v: portal && portal.classList.contains('active-view') ? 'portal' : 'site',
    tab: panel ? panel.id.replace('adminPanel', '').toLowerCase() : '',
    y: Math.round(window.scrollY)
  };
  try{ sessionStorage.setItem(VIEW_KEY, JSON.stringify(state)); }catch(e){}
});
function restoreView(){
  if(IS_NATIVE) return;
  let st = null;
  try{ st = JSON.parse(sessionStorage.getItem(VIEW_KEY) || 'null'); }catch(e){}
  if(!st || location.hash) return; // a link to a part of the page wins
  if(st.v === 'portal'){
    restoreTab = st.tab || null;
    goPortal();
  }
  // Lists load a moment after the page: keep trying until the page is tall enough (max ~3 s).
  const y = Number(st.y) || 0;
  if(y > 0){
    let tries = 0;
    const go = () => {
      tries++;
      if(document.documentElement.scrollHeight - window.innerHeight >= y || tries > 15){ window.scrollTo(0, y); return; }
      setTimeout(go, 200);
    };
    setTimeout(go, 150);
  }
}

/* ============================================================
   INIT — restore a saved session (if any) then render the page
   ============================================================ */
(function init(){
  const token = getToken();
  const user = getStoredUser();
  if(user){
    session = { type: user.role, username: user.username, displayName: user.name, position: user.position || '', department: user.department || '', level: user.level || '' };
  }
  // A login saved by the older site: move it to the secure cookie, then forget it here (not in the app).
  if(token && !IS_NATIVE){
    fetch(API_BASE + '/auth/session', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'text/plain' }, body: token })
      .then(r => { if(r.ok || r.status === 401){ try{ localStorage.removeItem('ff_token'); }catch(e){} } if(r.status === 401){ clearStoredAuth(); session = null; renderPortal(); updateNavAuthUI(); } })
      .catch(() => {});
  }
  showCookieNotice();
  fillStaticIcons();
  // The language chosen last time (English the first time).
  let savedLang = 'en';
  try{ savedLang = localStorage.getItem('ff_lang') === 'ar' ? 'ar' : 'en'; }catch(e){}
  setLang(savedLang);
  loadDropdowns();
  const reset = /^#reset=([a-f0-9]{64})$/.exec(location.hash);
  if(reset) openResetPassword(reset[1]);
  else restoreView();
})();


/* ============================================================
   ADMIN: DROPDOWN LISTS (add, rename, hide, reorder the options)
   ============================================================ */
let ddEdit = { key: 'payMethod', rows: [], dirty: false };
const ddCopy = (key) => JSON.parse(JSON.stringify(DD[key] || DD_INFO[key].def.map(v => ({ value: v, en: '', ar: '', hidden: false, builtIn: true }))));
async function renderDropdownAdmin(){
  await loadDropdowns();
  ddEdit.rows = ddCopy(ddEdit.key);
  ddEdit.dirty = false;
  drawDropdownAdmin();
}
function drawDropdownAdmin(msg){
  const box = document.getElementById('ddBody');
  if(!box) return;
  const key = ddEdit.key, kind = DD_INFO[key].kind, rows = ddEdit.rows;
  const named = kind !== 'text';
  const valueHead = kind === 'text' ? t('dd.option') : kind === 'number' ? t('dd.number') : t('dd.default');
  const ph = (o, lang) => (o.builtIn || kind === 'number') && o.value !== '' && o.value != null ? ddDefaultLabel(key, o.value, lang) : '';
  box.innerHTML = `
    <div class="dd-pick"><label>${escapeHtml(t('dd.list'))}
      <select onchange="ddPick(this)">${Object.keys(DD_INFO).filter(k => !/^hotel(Makkah|Madinah)$/.test(k)).map(k => `<option value="${k}" ${k === key ? 'selected' : ''}>${escapeHtml(t('dd.l.' + k))}</option>`).join('')}</select></label></div>
    <p class="role-note dd-where">${ico('pin')} ${escapeHtml(t('dd.w.' + key))}<br>${escapeHtml(t('dd.k.' + kind))}</p>
    <div class="cr-table-wrap"><table class="cr-table dd-table">
      <thead><tr><th></th><th>${escapeHtml(valueHead)}</th>${named ? `<th>${escapeHtml(t('dd.nameEn'))}</th><th>${escapeHtml(t('dd.nameAr'))}</th>` : ''}<th class="dd-c">${escapeHtml(t('dd.show'))}</th><th></th></tr></thead>
      <tbody>${rows.map((o, i) => {
        const editValue = kind === 'text' || kind === 'number';
        const canRemove = editValue || o.isNew;
        return `<tr class="${o.hidden ? 'is-hidden' : ''}">
          <td class="dd-move"><button type="button" class="small-btn" title="${escapeAttr(t('dd.up'))}" onclick="ddMove(${i}, -1)" ${i === 0 ? 'disabled' : ''}>↑</button><button type="button" class="small-btn" title="${escapeAttr(t('dd.down'))}" onclick="ddMove(${i}, 1)" ${i === rows.length - 1 ? 'disabled' : ''}>↓</button></td>
          <td>${editValue
            ? `<input ${kind === 'number' ? 'type="number" min="1" step="1" inputmode="numeric"' : 'maxlength="60" dir="auto"'} value="${escapeAttr(o.value)}" oninput="ddSet(${i}, 'value', this.value)">`
            : (o.isNew ? `<span class="badge">${escapeHtml(t('dd.new'))}</span>` : escapeHtml(o.builtIn ? ddDefaultLabel(key, o.value) : (o.ar || o.en || o.value)))}</td>
          ${named ? `<td><input maxlength="60" dir="ltr" value="${escapeAttr(o.en)}" placeholder="${escapeAttr(ph(o, 'en'))}" oninput="ddSet(${i}, 'en', this.value)"></td>
            <td><input maxlength="60" dir="rtl" value="${escapeAttr(o.ar)}" placeholder="${escapeAttr(ph(o, 'ar'))}" oninput="ddSet(${i}, 'ar', this.value)"></td>` : ''}
          <td class="dd-c"><input type="checkbox" ${o.hidden ? '' : 'checked'} onchange="ddSet(${i}, 'hidden', !this.checked); this.closest('tr').classList.toggle('is-hidden', !this.checked)" aria-label="${escapeAttr(t('dd.show'))}"></td>
          <td>${canRemove ? `<button type="button" class="small-btn" onclick="ddRemove(${i})">${escapeHtml(t('admin.remove'))}</button>` : ''}</td>
        </tr>`;
      }).join('')}</tbody>
    </table></div>
    ${kind !== 'fixed' ? `<button type="button" class="small-btn dd-add" onclick="ddAdd()">+ ${escapeHtml(t('dd.add'))}</button>` : ''}
    <div class="ct-form-actions">
      <button type="button" class="btn btn-primary" onclick="ddSave(this)">${escapeHtml(t('dd.save'))}</button>
      <button type="button" class="btn btn-ghost" onclick="ddReset()">${escapeHtml(t('dd.reset'))}</button>
      <span class="da-msg ${ddEdit.dirty ? 'is-unsaved' : ''}" id="ddMsg">${escapeHtml(msg || (ddEdit.dirty ? t('dd.unsaved') : ''))}</span>
    </div>`;
}
function ddMarkDirty(){
  ddEdit.dirty = true;
  const m = document.getElementById('ddMsg');
  if(m){ m.textContent = t('dd.unsaved'); m.className = 'da-msg is-unsaved'; }
}
function ddSet(i, field, v){ ddEdit.rows[i][field] = v; ddMarkDirty(); }
function ddMove(i, d){
  const r = ddEdit.rows, j = i + d;
  if(j < 0 || j >= r.length) return;
  [r[i], r[j]] = [r[j], r[i]];
  ddEdit.dirty = true; drawDropdownAdmin();
}
function ddAdd(){
  const kind = DD_INFO[ddEdit.key].kind;
  ddEdit.rows.push({ value: kind === 'coded' ? null : '', en: '', ar: '', hidden: false, builtIn: false, isNew: true });
  ddEdit.dirty = true; drawDropdownAdmin();
  const inputs = document.querySelectorAll('#ddBody tbody tr:last-child input:not([type="checkbox"])');
  if(inputs[0]) inputs[0].focus();
}
function ddRemove(i){ ddEdit.rows.splice(i, 1); ddEdit.dirty = true; drawDropdownAdmin(); }
async function ddPick(sel){
  if(ddEdit.dirty && !await ffConfirm(t('dd.leave'))){ sel.value = ddEdit.key; return; }
  ddEdit.key = sel.value;
  ddEdit.rows = ddCopy(ddEdit.key);
  ddEdit.dirty = false;
  drawDropdownAdmin();
}
async function ddSave(btn){
  const kind = DD_INFO[ddEdit.key].kind;
  const options = ddEdit.rows.map(o => ({ value: kind === 'number' ? Number(o.value) : o.value, en: (o.en || '').trim(), ar: (o.ar || '').trim(), hidden: !!o.hidden }));
  btn.disabled = true;
  try{
    await apiFetch('/lists/' + encodeURIComponent(ddEdit.key), { method: 'PUT', body: JSON.stringify({ options }) });
    await loadDropdowns();
    ddEdit.rows = ddCopy(ddEdit.key);
    ddEdit.dirty = false;
    drawDropdownAdmin(t('dd.saved'));
  }catch(err){
    const m = document.getElementById('ddMsg');
    if(m){ m.textContent = err.message; m.className = 'da-msg is-error'; }
  }finally{ btn.disabled = false; }
}
async function ddReset(){
  if(!await ffConfirm(t('dd.resetAsk'))) return;
  try{
    await apiFetch('/lists/' + encodeURIComponent(ddEdit.key), { method: 'DELETE' });
    await renderDropdownAdmin();
    drawDropdownAdmin(t('dd.saved'));
  }catch(err){ ffAlert(err.message); }
}

/* ============================================================
   PHONE NOTIFICATIONS (Web Push) for staff with the "booking request alerts" access.
   Each person turns them on once per device (Reservations tab). Phones only allow this on a
   secure (https) site; on iPhone the site must first be added to the Home Screen.
   ============================================================ */
// (Website notifications only; the phone app gets its own notifications later.)
const pushSupported = () => !IS_NATIVE && window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const isInstalledApp = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
function pushDeviceLabel(){
  const ua = navigator.userAgent;
  const os = /Android/.test(ua) ? 'Android' : isIOS() ? 'iPhone' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Device';
  const br = /Edg\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung' : /Firefox/.test(ua) ? 'Firefox' : /Chrome/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : '';
  return [os, br].filter(Boolean).join((sep()));
}
function b64ToBytes(s){
  const pad = '='.repeat((4 - s.length % 4) % 4);
  const raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}
async function pushCurrentSub(){
  if(!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return reg ? reg.pushManager.getSubscription() : null;
}
async function renderPushBox(msg, isError){
  const isClient = session && session.type === 'client';
  const box = document.getElementById(isClient ? 'clientPushBox' : 'pushBox');
  if(!box) return;
  if(!isClient && !(isAdminUser() || canPower('bookingAlerts'))){ box.innerHTML = ''; return; }
  const k = (key) => (isClient && STRINGS.en['push.c.' + key] ? 'push.c.' + key : 'push.' + key);
  let state, sub = null;
  if(!window.isSecureContext) state = 'needHttps';
  else if(isIOS() && !isInstalledApp()) state = 'iosInstall';
  else if(!pushSupported()) state = 'unsupported';
  else if(Notification.permission === 'denied') state = 'blocked';
  else { sub = await pushCurrentSub().catch(() => null); state = sub ? 'on' : 'off'; }
  box.innerHTML = `
    <div class="push-box ${state === 'on' ? 'is-on' : ''}">
      <div class="push-text"><b>${ico('phone')} ${escapeHtml(t(k('title')))}</b>
        <span class="role-note">${escapeHtml(t(k('st.' + state)))}</span>
        ${msg ? `<span class="${isError ? 'auth-error' : 'da-msg'}" style="margin:0;">${escapeHtml(msg)}</span>` : ''}</div>
      <div class="push-actions">
        ${state === 'off' ? `<button type="button" class="btn btn-primary" onclick="pushEnable(this)">${escapeHtml(t('push.on'))}</button>` : ''}
        ${state === 'on' ? `<button type="button" class="btn btn-ghost" onclick="pushTest(this)">${escapeHtml(t('push.test'))}</button>
          <button type="button" class="btn btn-ghost" onclick="pushDisable(this)">${escapeHtml(t('push.off'))}</button>` : ''}
      </div>
    </div>`;
}
async function pushEnable(btn){
  if(btn) btn.disabled = true;
  try{
    if(!pushSupported()) throw new Error(t('push.st.' + (window.isSecureContext ? 'unsupported' : 'needHttps')));
    const perm = await Notification.requestPermission();
    if(perm !== 'granted') throw new Error(t('push.st.blocked'));
    const reg = await navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready);
    const { key } = await apiFetch('/push/key');
    let sub = await reg.pushManager.getSubscription();
    if(!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) });
    await apiFetch('/push/subscribe', { method: 'POST', body: JSON.stringify({ subscription: sub.toJSON(), lang: LANG, device: pushDeviceLabel() }) });
    closeBookingPopup();
    renderPushBox(t(session && session.type === 'client' ? 'push.c.done' : 'push.done'));
  }catch(err){ renderPushBox(err.message || t('push.fail'), true); }
}
async function pushDisable(btn){
  if(btn) btn.disabled = true;
  try{
    const sub = await pushCurrentSub();
    if(sub){ await apiFetch('/push/unsubscribe', { method: 'POST', body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {}); await sub.unsubscribe(); }
    renderPushBox();
  }catch(err){ renderPushBox(err.message, true); }
}
async function pushTest(btn){
  if(btn) btn.disabled = true;
  try{ await apiFetch('/push/test', { method: 'POST' }); renderPushBox(t('push.testSent')); }
  catch(err){ renderPushBox(err.message, true); }
}
// Logging out: this device stops getting the staff notifications (another person may use it next).
function pushForgetDevice(){
  const headers = apiAuthHeaders({ 'Content-Type': 'application/json' }, 'POST');
  return pushCurrentSub().then(sub => {
    if(!sub) return;
    const sent = fetch(API_BASE + '/push/unsubscribe', { method: 'POST', credentials: 'include', headers, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
    sub.unsubscribe().catch(() => {});
    return sent;
  }).catch(() => {});
}
// A notification tapped while the site is already open.
window.addEventListener('hashchange', () => {
  if(CLIENT_HASH[location.hash] && session && session.type === 'client'){ renderClientDashboard(); return; }
  if(session && session.type !== 'client' && staffHashOpen()) return;
  if(location.hash === '#booking-requests' && session && session.type !== 'client' && staffTabs.reservations){
    history.replaceState(null, '', location.pathname + location.search);
    openBookingRequests();
  }
});

// Opened from a client notification: go to the part of the page it is about.
const CLIENT_HASH = { '#my-trip-now': 'clientTripNow', '#my-bookings': 'clientReservationsBox', '#my-contract': 'clientContractBox', '#my-trips': 'clientTripsBox',
  '#my-hajj': 'clientHajjBox', '#schedule': 'clientScheduleList', '#offers': 'offers', '#chat': 'chat' };
function openClientHash(){
  const target = CLIENT_HASH[location.hash];
  if(!target) return;
  history.replaceState(null, '', location.pathname + location.search);
  if(target === 'chat'){ const panel = document.getElementById('chatWidgetPanel'); if(panel && panel.classList.contains('hidden')) toggleChatWidget(); return; }
  const el = document.getElementById(target);
  if(el) setTimeout(() => (el.closest('.dash-card') || el).scrollIntoView({ behavior: 'smooth', block: 'start' }), 300);
}

// A booking on a contract with its own room(s): who, how many rooms of which size, hotels.
function privateRoomHtml(b){
  const planLines = ['makkah', 'madinah'].map(city => {
    const a = b.roomPlan && b.roomPlan[city];
    if(!a || !a.some(n => n > 0)) return '';
    const parts = a.map((n, i) => n ? t('rm.planLine').replace('{n}', localizeNumber(n)).replace('{b}', localizeNumber(i + 1)) : '').filter(Boolean);
    return `<span>${escapeHtml(HOTEL_ICON[city] + ' ' + t('city.' + city))}: ${escapeHtml(parts.join((sep())))}</span>`;
  }).filter(Boolean);
  const hotels = hotelNamesHtml(hotelNamesOf(b));
  return `
    <div class="rm-room private">
      <div class="rm-room-head">
        <span class="rm-priv-label">${ico('key')} ${escapeHtml(t('rm.privateLabel'))}</span>
        <b>${escapeHtml(tn('rm.roomsN', (b.rooms || 1)))}</b>
        ${reservationBadge(b.status)}
        <span class="rm-count">${escapeHtml(tn('rm.travN', (b.seats)))}</span>
      </div>
      <button type="button" class="rm-name" onclick="openContract(${jsArg(b.contractNo)})">
        <bdi>${escapeHtml(b.clientName)}</bdi>
        <span class="ct-muted mono">${escapeHtml(t('ct.col.no'))} ${escapeHtml(localizeNumber(b.contractNo))}</span>
      </button>
      ${b.travelers.length ? `<div class="rm-trav">${b.travelers.map(x => `<span><bdi>${escapeHtml(x.name || '—')}</bdi>${ageTag(x.age)}</span>`).join('')}</div>` : ''}
      <div class="rm-plan">${planLines.length ? planLines.join('') : `<span>${escapeHtml(t('rm.noPlan'))}</span>`}</div>
      ${hotels ? `<div class="rm-hotels ct-muted">${hotels}</div>` : ''}
    </div>`;
}

// Move a client to another shared room on the trip, or swap with someone in a full room.
function toggleRoomMove(roomId, contractNo){
  const key = roomId + '|' + contractNo;
  roomsState.moveFor = roomsState.moveFor === key ? null : key;
  renderRooms();
}
function roomMoveHtml(r, m){
  const others = roomsState.rooms.filter(o => o._id !== r._id && o.gender === r.gender);
  const free = others.filter(o => o.members.length < o.capacity);
  const full = others.filter(o => o.members.length >= o.capacity);
  if(!others.length) return `<div class="rm-move-box ct-muted">${escapeHtml(t('rm.noOther').replace('{g}', t('rm.g.' + r.gender)))}</div>`;
  return `
    <div class="rm-move-box">
      <label class="ct-muted">${escapeHtml(t('rm.moveTitle').replace('{name}', m.clientName || m.contractNo))}</label>
      <select class="rm-move-sel">
        ${free.map(o => `<option value="${escapeAttr(o._id)}">${escapeHtml(t('rm.moveTo').replace('{n}', localizeNumber(o.number)).replace('{f}', localizeNumber(o.capacity - o.members.length)))}</option>`).join('')}
        ${full.length ? `<optgroup label="${escapeAttr(t('rm.swapGroup'))}">${full.flatMap(o => o.members.map(x =>
          `<option value="${escapeAttr(o._id + '|' + x.contractNo)}">${escapeHtml(t('rm.swapWith').replace('{name}', x.clientName || x.contractNo).replace('{n}', localizeNumber(o.number)))}</option>`)).join('')}</optgroup>` : ''}
      </select>
      <div class="ct-form-actions">
        <button type="button" class="btn btn-primary" onclick="moveRoomMember(this, ${jsArg(r._id)}, ${jsArg(m.contractNo)})">${escapeHtml(t('rm.doMove'))}</button>
        <button type="button" class="btn btn-ghost" onclick="toggleRoomMove(${jsArg(r._id)}, ${jsArg(m.contractNo)})">${escapeHtml(t('ct.cancelEdit'))}</button>
      </div>
    </div>`;
}
async function moveRoomMember(btn, roomId, contractNo){
  const [toRoom, swapWith] = btn.closest('.rm-move-box').querySelector('.rm-move-sel').value.split('|');
  btn.disabled = true;
  try{
    await apiFetch(`/rooms/${encodeURIComponent(roomId)}/members/${encodeURIComponent(contractNo)}/move`, { method: 'POST', body: JSON.stringify({ toRoom, swapWith: swapWith || undefined }) });
    roomsState.moveFor = null;
    await renderRooms();
  }catch(err){ btn.disabled = false; ffAlert(err.message); }
}

/* ============================================================
   MORE PLACES ON A FULL TRIP: staff ask the Admin for more seats or a new shared room;
   the Admin (or "manage trips") adds them from the Schedule tab.
   ============================================================ */
const preqBtn = (tripId, opts = {}) => `<button type="button" class="preq-btn" onclick="event.preventDefault(); event.stopPropagation(); openPlaceRequest(${jsArg(tripId)}, ${jsArg(opts.kind || '')}, ${Number(opts.need) || 0})">${ico('mail')} ${escapeHtml(t('preq.ask'))}</button>`;

function openPlaceRequest(tripId, kind, needed){
  const opts = { kind: kind || '', need: needed };
  const trip = (bkTrips || []).find(s => s._id === tripId) || (roomsState.trips || []).find(s => s._id === tripId) || {};
  const contractNo = opts.contractNo || (bkContract && bkContract.contractNo) || '';
  const need = Math.max(1, Number(opts.need) || (bkTravelers || []).length || 1);
  openModal('hajjModal');
  document.getElementById('hajjBody').innerHTML = `
    <h3>${ico('mail')} ${escapeHtml(t('preq.title'))}</h3>
    <p class="role-note">${escapeHtml(t('preq.hint'))}</p>
    <div class="preq-trip"><b>${escapeHtml(loc(trip.destination) || '')}</b> <span class="ct-muted">${trip.start ? fmtDate(trip.start) + ' ' + rarr() + ' ' + fmtDate(trip.end) : ''}</span>
      <span class="ct-neg">${escapeHtml(tn('preq.leftN', (Math.max(0, trip.seats || 0))))}</span></div>
    <form onsubmit="return sendPlaceRequest(event, ${jsArg(tripId)})" class="preq-form">
      <fieldset class="preq-kind">
        <label><input type="radio" name="kind" value="seats" ${opts.kind !== 'room' ? 'checked' : ''} onchange="this.form.querySelector('.preq-gender').classList.add('hidden')"> ${escapeHtml(t('preq.kind.seats'))}</label>
        <label><input type="radio" name="kind" value="room" ${opts.kind === 'room' ? 'checked' : ''} onchange="this.form.querySelector('.preq-gender').classList.remove('hidden')"> ${escapeHtml(t('preq.kind.room'))}</label>
      </fieldset>
      <div class="field preq-gender ${opts.kind === 'room' ? '' : 'hidden'}"><label>${escapeHtml(t('preq.gender'))}</label>
        <select name="gender"><option value="men">${escapeHtml(t('rm.g.men'))}</option><option value="women" ${opts.gender === 'women' ? 'selected' : ''}>${escapeHtml(t('rm.g.women'))}</option></select></div>
      <div class="field"><label>${escapeHtml(t('preq.places'))}</label><input type="number" name="places" min="1" max="50" value="${need}" required></div>
      <div class="field"><label>${escapeHtml(t('preq.contract'))}</label><input name="contractNo" maxlength="40" value="${escapeAttr(contractNo)}" dir="ltr"></div>
      <div class="field"><label>${escapeHtml(t('preq.note'))}</label><textarea name="note" maxlength="300" rows="2"></textarea></div>
      <div class="ct-form-actions"><button type="submit" class="btn btn-primary">${escapeHtml(t('preq.send'))}</button>
        <span class="auth-error preq-msg" style="margin:0;"></span></div>
    </form>`;
}
async function sendPlaceRequest(e, tripId){
  e.preventDefault();
  const f = e.target, msg = f.querySelector('.preq-msg'), btn = f.querySelector('[type=submit]');
  btn.disabled = true; msg.textContent = ''; msg.classList.remove('is-success');
  try{
    await apiFetch('/place-requests', { method: 'POST', body: JSON.stringify({ scheduleId: tripId, kind: f.kind.value, gender: f.gender.value, places: Number(f.places.value), contractNo: f.contractNo.value.trim(), note: f.note.value.trim() }) });
    document.getElementById('hajjBody').innerHTML = `<h3>✓ ${escapeHtml(t('preq.sentTitle'))}</h3><p>${escapeHtml(t('preq.sent'))}</p>
      <div class="ct-form-actions"><button type="button" class="btn btn-primary" onclick="closeModal('hajjModal')">${escapeHtml(t('nb.close'))}</button></div>`;
    renderMyPlaceRequests();
  }catch(err){ msg.textContent = err.message; btn.disabled = false; }
  return false;
}

// The employee's own requests and their answers (Reservations tab).
async function renderMyPlaceRequests(){
  const box = document.getElementById('myPlaceReqBox');
  if(!box || !canPower('reserve')) return;
  let list = [];
  try{ list = await apiFetch('/place-requests/mine'); }catch(err){ return; }
  if(!list.length){ box.innerHTML = ''; return; }
  box.innerHTML = `
    <div class="dash-card preq-mine">
      <h3>${ico('mail')} ${escapeHtml(t('preq.mineTitle'))}</h3>
      ${list.map(r => `<div class="preq-row">
        <div><b>${escapeHtml(r.destination)}</b> <span class="ct-muted">${fmtDate(r.start)}</span>
          <div class="ct-muted">${escapeHtml(preqWhat(r))}${r.clientName ? (sep() + '<bdi>') + escapeHtml(r.clientName) + '</bdi>' : ''}</div>
          ${r.reply ? `<div class="preq-reply">${ico('chat')} <span dir="auto">${escapeHtml(r.reply)}</span></div>` : ''}</div>
        <span class="badge ${r.status === 'done' ? 'badge-active' : r.status === 'declined' ? 'badge-done' : 'badge-upcoming'}">${escapeHtml(t('preq.st.' + r.status))}</span>
      </div>`).join('')}
    </div>`;
}
function preqWhat(r){
  return r.kind === 'room'
    ? tp('preq.whatRoom', r.places).replace('{g}', t('rm.g.' + r.gender)).replace('{n}', localizeNumber(r.places))
    : tn('preq.whatSeats', (r.places));
}

// The Admin's list (Schedule tab).
async function renderPlaceRequests(){
  const card = document.getElementById('placeReqCard');
  if(!card) return;
  const can = canPower('schedule');
  card.classList.toggle('hidden', !can);
  if(!can) return;
  const box = document.getElementById('placeReqList');
  let list = [];
  try{ list = await apiFetch('/place-requests'); }catch(err){ box.innerHTML = `<p class="auth-error">${escapeHtml(err.message)}</p>`; return; }
  document.getElementById('placeReqCount').textContent = list.length ? localizeNumber(list.length) : '';
  document.getElementById('placeReqCount').classList.toggle('hidden', !list.length);
  box.innerHTML = list.length ? list.map(r => `
    <div class="preq-item" id="preq-${escapeAttr(r._id)}">
      <div class="preq-main">
        <div><b>${escapeHtml(r.destination)}</b> <span class="ct-muted">${fmtDate(r.start)}${sep()}${escapeHtml(tn('preq.leftN', (Math.max(0, r.seatsLeft || 0))))}</span></div>
        <div class="preq-what">${r.kind === 'room' ? '' : ''} ${escapeHtml(preqWhat(r))}</div>
        <div class="ct-muted">${escapeHtml(t('preq.by').replace('{u}', '@' + r.requestedBy))}${sep()}${fmtDate((r.createdAt || '').slice(0, 10))}
          ${r.contractNo ? `${sep()}<button class="rp-link mono" onclick="openContract(${jsArg(r.contractNo)})">${escapeHtml(t('ct.col.no'))} ${escapeHtml(r.contractNo)}</button>` : ''}${r.clientName ? (sep() + '<bdi>') + escapeHtml(r.clientName) + '</bdi>' : ''}</div>
        ${r.note ? `<p class="bk-note" dir="auto">${escapeHtml(r.note)}</p>` : ''}
      </div>
      <div class="preq-actions">
        <label>${escapeHtml(t('preq.addSeats'))} <input type="number" class="preq-seats" min="1" max="100" value="${r.places}"></label>
        <button type="button" class="btn btn-primary" onclick="answerPlaceRequest(this, ${jsArg(r._id)}, 'approve')">✓ ${escapeHtml(t(r.kind === 'room' ? 'preq.approveRoom' : 'preq.approve'))}</button>
        <button type="button" class="btn btn-ghost" onclick="answerPlaceRequest(this, ${jsArg(r._id)}, 'decline')">✗ ${escapeHtml(t('aw.decline'))}</button>
        <span class="auth-error preq-err" style="margin:0;"></span>
      </div>
    </div>`).join('') : `<p class="empty-state">${escapeHtml(t('preq.none'))}</p>`;
}
async function answerPlaceRequest(btn, id, action){
  const item = btn.closest('.preq-item');
  let reply = '';
  if(action === 'decline'){ reply = await ffPrompt(t('preq.declineAsk')); if(reply === null) return; }
  btn.disabled = true;
  try{
    await apiFetch('/place-requests/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify({ action, seats: Number(item.querySelector('.preq-seats').value), reply }) });
    renderPlaceRequests(); renderAdminSchedule(); refreshAlerts();
  }catch(err){ item.querySelector('.preq-err').textContent = err.message; btn.disabled = false; }
}

// Opened from a staff notification about place requests.
function staffHashOpen(){
  const h = location.hash;
  if(h !== '#place-requests' && h !== '#my-place-requests') return false;
  history.replaceState(null, '', location.pathname + location.search);
  if(h === '#place-requests' && canPower('schedule')){ switchAdminTab('schedule'); renderPlaceRequests().then(() => document.getElementById('placeReqCard').scrollIntoView({ behavior: 'smooth', block: 'start' })); }
  if(h === '#my-place-requests' && canPower('reserve')){ switchAdminTab('reservations'); renderMyPlaceRequests().then(() => { const b = document.getElementById('myPlaceReqBox'); if(b) b.scrollIntoView({ behavior: 'smooth', block: 'start' }); }); }
  return true;
}

// Hotels of a client's booking request (Makkah / Madinah), set by the Admin / Customer Service.
let awHotelEdit = null;
function awHotelsHtml(r){
  const can = canPower('reserve') || canPower('approve');
  const shown = hotelNamesHtml(hotelNamesOf(r));
  if(r.room && r.room.roomId) return shown ? `<div class="aw-hotels ct-muted">${shown}</div>` : '';
  if(awHotelEdit === r._id) return `
    <div class="aw-hotel-edit" id="awHotelEdit">${hotelEditorHtml(hotelNamesOf(r))}
      <div class="ct-form-actions"><button type="button" class="btn btn-primary" onclick="saveAwaitingHotels(${jsArg(r._id)})">${escapeHtml(t('hn.save'))}</button>
        <button type="button" class="btn btn-ghost" onclick="awHotelEdit = null; renderAwaiting()">${escapeHtml(t('ct.cancelEdit'))}</button>
        <span class="auth-error" id="awHotelErr" style="margin:0;"></span></div></div>`;
  return `<div class="aw-hotels">${shown ? `<span class="ct-muted">${shown}</span>` : `<span class="ct-neg">${escapeHtml(t('hn.notSet'))}</span>`}
    ${can ? `<button type="button" class="rp-link" onclick="awHotelEdit = ${jsArg(r._id)}; renderAwaiting()">${ico('pen')} ${escapeHtml(t(shown ? 'hn.edit' : 'hn.addHotels'))}</button>` : ''}</div>`;
}
async function saveAwaitingHotels(id){
  const hotels = readHotelEditor(document.getElementById('awHotelEdit'));
  try{ await apiFetch('/reservations/' + encodeURIComponent(id) + '/hotels', { method: 'PATCH', body: JSON.stringify({ hotels }) }); }
  catch(err){ const e = document.getElementById('awHotelErr'); if(e) e.textContent = err.message; return; }
  awHotelEdit = null;
  loadHotelSuggest(true);
  renderAwaiting();
}

/* ============================================================
   HOTELS (Admin): the hotels in Makkah and Madinah. Bookings and rooms choose from these
   in a dropdown. Saved as two lists (lib/dropdowns.js: hotelMakkah / hotelMadinah).
   ============================================================ */
const HOTEL_LIST = { makkah: 'hotelMakkah', madinah: 'hotelMadinah' };
function renderHotelsAdmin(msg){
  const box = document.getElementById('hotelsBody');
  if(!box) return;
  box.innerHTML = `<div class="ht-cols">${['makkah', 'madinah'].map(city => {
    const rows = (DD[HOTEL_LIST[city]] || []).filter(o => !o.hidden);
    return `<div class="ht-col">
      <h4>${HOTEL_ICON[city]} ${escapeHtml(t('dd.l.' + HOTEL_LIST[city]))} <span class="ct-muted">(${localizeNumber(rows.length)})</span></h4>
      <ul class="ht-list">${rows.length ? rows.map(o => `<li><bdi>${escapeHtml(o.value)}</bdi>
        <button type="button" class="ht-del" title="${escapeAttr(t('admin.remove'))}" aria-label="${escapeAttr(t('admin.remove'))}" onclick="removeHotel('${city}', ${jsArg(o.value)})">×</button></li>`).join('')
        : `<li class="ct-muted ht-empty">${escapeHtml(t('ht.none'))}</li>`}</ul>
      <form class="ht-add" onsubmit="return addHotel(event, '${city}')">
        <input name="name" maxlength="60" dir="auto" required placeholder="${escapeAttr(t('ht.addPh'))}">
        <button type="submit" class="btn btn-primary">+ ${escapeHtml(t('ht.add'))}</button>
      </form>
    </div>`;
  }).join('')}</div>
  <span class="da-msg" id="hotelsMsg">${escapeHtml(msg || '')}</span>`;
}
async function saveHotelList(city, values){
  const key = HOTEL_LIST[city];
  try{
    await apiFetch('/lists/' + key, { method: 'PUT', body: JSON.stringify({ options: values.map(v => ({ value: v })) }) });
    await loadDropdowns();
    renderHotelsAdmin(t('dd.saved'));
  }catch(err){ renderHotelsAdmin(); const m = document.getElementById('hotelsMsg'); if(m){ m.textContent = err.message; m.className = 'da-msg is-error'; } }
}
function addHotel(e, city){
  e.preventDefault();
  const name = e.target.name.value.replace(/\s+/g, ' ').trim();
  if(!name) return false;
  const cur = (DD[HOTEL_LIST[city]] || []).filter(o => !o.hidden).map(o => String(o.value));
  if(cur.some(v => v.toLowerCase() === name.toLowerCase())){ renderHotelsAdmin(t('ht.exists')); return false; }
  saveHotelList(city, [...cur, name]);
  return false;
}
async function removeHotel(city, name){
  if(!await ffConfirm(t('ht.removeAsk').replace('{n}', name))) return;
  const cur = (DD[HOTEL_LIST[city]] || []).filter(o => !o.hidden).map(o => String(o.value));
  saveHotelList(city, cur.filter(v => v !== name));
}

/* ============================================================
   CONTRACT CANCELLATION (contract window → "Cancellation" tab).
   Staff with the "cancelContract" power cancel a contract: date, reason, fees, used nights cost and
   the refund (paid − fees − used nights, can be changed). Coming trip bookings are cancelled with it.
   The Admin can undo it. The Reports tab → Cancellations lists them all.
   ============================================================ */
let cdCancelOpen = false;
function contractCancelHtml(c, comp, { row, table, txt }){
  const x = c.cancellation;
  if(comp.status === 'cancelled'){
    if(!x) return `<div class="cd-alert">${ico('ban')} ${escapeHtml(t('cx.hidden'))}</div>`;
    const fromSite = !!(x.by || x.at);
    return `
      ${table(t('ct.sec.cancel'), [
        row(t('ct.col.status'), contractStatusBadge('cancelled')),
        row(t('cx.date'), x.date ? fmtDate(x.date) : (x.at ? fmtDate(String(x.at).slice(0, 10)) : '')),
        row(t('cx.reason'), txt(x.reason)),
        row(t('cx.paid'), fmtMoney(x.totalPaid || 0)),
        row(t('cx.fees'), fmtMoney(x.fees || 0)),
        row(t('cx.usedNightsCost'), fmtMoney(x.usedNightsCost || 0)),
        row(t('cx.refund'), `<b class="cx-refund">${fmtMoney(x.refunded || 0)}</b>`),
        ...(x.bookingsCancelled ? [row(t('cx.bookingsCancelled'), fmtNum(x.bookingsCancelled))] : []),
        row(t('cx.by'), x.by ? `<span class="ct-muted">${atUser(x.by)}</span>` : '')
      ]).replace('cd-block', 'cd-block cd-block-cancel')}
      ${fromSite ? '' : `<p class="cd-meta">${escapeHtml(t('cx.fromSheet'))}</p>`}
      ${isAdminUser() ? `<button type="button" class="small-btn" onclick="undoContractCancel(${jsArg(c.contractNo)})">↩ ${escapeHtml(t('cx.undo'))}</button>` : ''}`;
  }
  if(!canPower('cancelContract')) return '';
  if(!cdCancelOpen) return `
    <div class="cx-intro"><p>${escapeHtml(t('cx.notCancelled'))}</p>
      <button type="button" class="btn cx-danger" onclick="cdCancelOpen = true; renderContractModal()">${ico('ban')} ${escapeHtml(t('cx.start'))}</button></div>`;
  const today = new Date().toLocaleDateString('en-CA');
  return `
    <form class="cx-form" id="cxForm" onsubmit="return saveContractCancel(event, ${jsArg(c.contractNo)})">
      <h5>${ico('ban')} ${escapeHtml(t('cx.title'))} <span class="mono">${escapeHtml(localizeNumber(c.contractNo))}</span></h5>
      <div class="cx-grid">
        <label>${escapeHtml(t('cx.paid'))}<b class="cx-paid" id="cxPaid" data-paid="${comp.totalPaid || 0}">${fmtMoney(comp.totalPaid || 0)}</b></label>
        <label>${escapeHtml(t('cx.nights'))}<b id="cxNights">${fmtNum((c.nightsUsed || 0) + (c.websiteNights || 0))} / ${fmtNum(c.nights || 0)}</b></label>
        <label>${escapeHtml(t('cx.date'))}<input type="date" name="date" value="${today}" max="${today}" required></label>
        <label>${escapeHtml(t('cx.fees'))}<span class="ep-input"><input type="number" name="fees" min="0" step="any" inputmode="decimal" value="0" oninput="cxUpdateRefund()"><span class="ep-cur">${escapeHtml(t('ct.currency'))}</span></span></label>
        <label>${escapeHtml(t('cx.usedNightsCost'))}<span class="ep-input"><input type="number" name="usedNightsCost" min="0" step="any" inputmode="decimal" value="0" oninput="cxUpdateRefund()"><span class="ep-cur">${escapeHtml(t('ct.currency'))}</span></span></label>
        <label>${escapeHtml(t('cx.refund'))}<span class="ep-input"><input type="number" name="refunded" min="0" max="${comp.totalPaid || 0}" step="any" inputmode="decimal" value="${comp.totalPaid || 0}" oninput="this.dataset.touched = '1'"><span class="ep-cur">${escapeHtml(t('ct.currency'))}</span></span>
          <span class="cx-hint">${escapeHtml(t('cx.refundHint'))}</span></label>
        <label class="cx-wide">${escapeHtml(t('cx.reason'))}<textarea name="reason" rows="2" maxlength="500" dir="auto" required placeholder="${escapeAttr(t('cx.reasonPh'))}"></textarea></label>
      </div>
      <div class="cx-info" id="cxInfo"><span class="cd-meta">…</span></div>
      <div class="ct-form-actions"><button type="submit" class="btn cx-danger">${ico('ban')} ${escapeHtml(t('cx.save'))}</button>
        <button type="button" class="btn btn-ghost" onclick="cdCancelOpen = false; renderContractModal()">${escapeHtml(t('cx.back'))}</button>
        <span class="da-msg" id="cxMsg"></span></div>
    </form>`;
}
// Refund = paid − fees − used nights (until the person types their own amount).
function cxUpdateRefund(){
  const f = document.getElementById('cxForm');
  if(!f || f.refunded.dataset.touched) return;
  const paid = Number(document.getElementById('cxPaid').dataset.paid) || 0;
  const v = Math.max(0, Math.round((paid - (Number(f.fees.value) || 0) - (Number(f.usedNightsCost.value) || 0)) * 100) / 100);
  f.refunded.value = v;
}
// The trip bookings that will be cancelled with the contract.
async function loadCancelInfo(contractNo){
  const box = document.getElementById('cxInfo');
  if(!box) return;
  try{
    const info = await apiFetch('/contracts/' + encodeURIComponent(contractNo) + '/cancel-info');
    const paidEl = document.getElementById('cxPaid');
    if(paidEl && Number(paidEl.dataset.paid) !== info.totalPaid){ paidEl.dataset.paid = info.totalPaid; paidEl.innerHTML = fmtMoney(info.totalPaid); cxUpdateRefund(); }
    box.innerHTML = info.bookings.length
      ? `<b class="cx-warn">${ico('alert')} ${escapeHtml(t('cx.bookingsWarn'))}</b><ul>${info.bookings.map(b => `<li><bdi>${escapeHtml(b.destination || '')}</bdi>${sep()}${fmtDate(b.start)} → ${fmtDate(b.end)}${sep()}${ico('user')} ${fmtNum(b.seats || 1)}</li>`).join('')}</ul>`
      : `<span class="cd-meta">${escapeHtml(t('cx.noBookings'))}</span>`;
  }catch(err){ box.innerHTML = `<span class="ct-neg">${escapeHtml(err.message)}</span>`; }
}
async function saveContractCancel(e, contractNo){
  e.preventDefault();
  const f = e.target;
  const msg = document.getElementById('cxMsg');
  if(!await ffConfirm(t('cx.confirm').replace('{n}', contractNo))) return false;
  try{
    await apiFetch('/contracts/' + encodeURIComponent(contractNo) + '/cancel', { method: 'POST', body: JSON.stringify({
      date: f.date.value, reason: f.reason.value.trim(), fees: f.fees.value, usedNightsCost: f.usedNightsCost.value, refunded: f.refunded.value
    }) });
    cdCancelOpen = false;
    await renderContractModal();
    renderContractTable();
  }catch(err){ msg.textContent = err.message; msg.className = 'da-msg is-error'; }
  return false;
}
async function undoContractCancel(contractNo){
  if(!await ffConfirm(t('cx.undoConfirm'))) return;
  try{ await apiFetch('/contracts/' + encodeURIComponent(contractNo) + '/cancel', { method: 'DELETE' }); }
  catch(err){ alert(err.message); return; }
  await renderContractModal();
  renderContractTable();
}

/* ============================================================
   BOOKING REQUESTS BELL (top bar, staff with "bookingAlerts" and the Admin).
   Instead of a pop-up: a bell with the number of client requests waiting. A new request makes it
   ring (with a short sound); clicking it shows the waiting requests.
   ============================================================ */
let bellSeenAt = '';
function setBell(on, n){
  const wrap = document.getElementById('nbBellWrap');
  if(!wrap) return;
  wrap.classList.toggle('hidden', !on);
  if(!on){ closeBellPanel(); return; }
  const c = document.getElementById('nbCount');
  c.textContent = n > 99 ? '99+' : localizeNumber(n);
  c.classList.toggle('hidden', !n);
  c.dataset.n = n;
  const bell = document.getElementById('nbBell');
  if(!n) bell.classList.remove('has-new');
  const label = t('nb.bell') + (n ? ' — ' + t('nb.waitingN').replace('{n}', localizeNumber(n)) : '');
  bell.title = label; bell.setAttribute('aria-label', label);
}
function toggleBellPanel(e){
  if(e) e.stopPropagation();
  const p = document.getElementById('nbPanel');
  if(!p.classList.contains('hidden')){ closeBellPanel(); return; }
  closeUserMenu();
  p.classList.remove('hidden');
  renderBellPanel();
}
function closeBellPanel(){
  const p = document.getElementById('nbPanel');
  if(p && !p.classList.contains('hidden')){
    p.classList.add('hidden');
    bellSeenAt = new Date().toISOString();
    const bell = document.getElementById('nbBell'); if(bell) bell.classList.remove('has-new');
  }
}
async function renderBellPanel(){
  const p = document.getElementById('nbPanel');
  p.innerHTML = `<p class="nb-empty">…</p>`;
  let list;
  try{ list = await apiFetch('/reservations/awaiting'); }
  catch(err){ p.innerHTML = `<p class="nb-empty">${escapeHtml(err.message)}</p>`; return; }
  const newest = list.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const ago = (d) => { const m = Math.max(0, Math.round((Date.now() - new Date(d)) / 60000)); return m < 60 ? localizeNumber(m) + (LANG === 'ar' ? ' د' : ' min') : m < 1440 ? localizeNumber(Math.round(m / 60)) + (LANG === 'ar' ? ' س' : ' h') : fmtDate(new Date(d).toLocaleDateString('en-CA')); };
  p.innerHTML = `
    <div class="nb-panel-head"><b>${ico('bell')} ${escapeHtml(t('nb.bell'))}</b>${list.length ? `<span>${escapeHtml(t('nb.waitingN').replace('{n}', localizeNumber(list.length)))}</span>` : ''}</div>
    ${newest.length ? newest.slice(0, 8).map(r => `
      <button type="button" class="nb-row ${bellSeenAt && String(r.createdAt) > bellSeenAt ? 'is-new' : ''}" onclick="openBookingRequests(${jsArg(r._id)})">
        <b><bdi>${escapeHtml(r.clientName || '')}</bdi> — ${escapeHtml(r.destination || '')}</b>
        <span>${fmtDate(r.start)} ${rarr()} ${fmtDate(r.end)}${sep()}${escapeHtml(tn('nb.seats', (r.seats || 1)))}${sep()}${ago(r.createdAt)}</span>
      </button>`).join('') : `<p class="nb-empty">${escapeHtml(t('nb.none'))}</p>`}
    ${newest.length ? `<button type="button" class="btn btn-primary" onclick="openBookingRequests()">${escapeHtml(t('nb.openAll'))}</button>` : ''}`;
}
document.addEventListener('click', (e) => {
  const wrap = document.getElementById('nbBellWrap');
  if(wrap && !wrap.contains(e.target)) closeBellPanel();
});
document.addEventListener('keydown', (e) => { if(e.key === 'Escape') closeBellPanel(); });

/* ============================================================
   COOKIE NOTICE — the site only uses what it needs to work (login, language, this notice).
   No advertising or tracking. Shown once per browser.
   ============================================================ */
function showCookieNotice(){
  if(IS_NATIVE) return; // the phone app uses no cookies
  let seen = false;
  try{ seen = !!localStorage.getItem('ff_cookie_ok'); }catch(e){}
  if(seen || document.getElementById('cookieNotice')) return;
  const box = document.createElement('div');
  box.id = 'cookieNotice';
  box.className = 'ck-bar';
  box.setAttribute('role', 'region');
  box.innerHTML = `<p><span aria-hidden="true"></span> <span data-i18n="ck.text">${escapeHtml(t('ck.text'))}</span>
      <button type="button" class="ck-more" data-i18n="ck.more" onclick="openPrivacyModal()">${escapeHtml(t('ck.more'))}</button></p>
    <button type="button" class="btn btn-primary ck-ok" data-i18n="ck.ok" onclick="acceptCookieNotice()">${escapeHtml(t('ck.ok'))}</button>`;
  document.body.appendChild(box);
  document.body.classList.add('has-ck');
}
function acceptCookieNotice(){
  try{ localStorage.setItem('ff_cookie_ok', new Date().toISOString()); }catch(e){}
  const b = document.getElementById('cookieNotice');
  if(b) b.remove();
  document.body.classList.remove('has-ck');
}

/* ============================================================
   NEW CONTRACT: THE SAME CLIENT ON OTHER CONTRACTS
   While the mobile or national ID is typed, other contracts with the same mobile / ID are shown,
   with their details (to fill the form) and their website account (to link the new contract to it).
   ============================================================ */
let ncSame = { key: '', list: [], link: '', chosen: false };
let ncSameTimer = null;
function ncSameClientSoon(){ clearTimeout(ncSameTimer); ncSameTimer = setTimeout(ncSameClientCheck, 450); }
async function ncSameClientCheck(){
  const box = document.getElementById('ncSameClient');
  if(!box) return;
  const phones = [0, 1, 2].map(i => ncVal('client.phones.' + i).replace(/[^\d+]/g, '')).filter(p => p.replace(/\D/g, '').length >= 10);
  const id = ncVal('client.idNumber').replace(/\D/g, '');
  const key = phones.join(',') + '|' + (id.length >= 6 ? id : '');
  if(key === ncSame.key) return;
  ncSame.key = key;
  if(!phones.length && id.length < 6){ ncSame.list = []; ncSameRender(); return; }
  let list = [];
  try{ list = await apiFetch('/contracts/same-client?' + new URLSearchParams({ phones: phones.join(','), id: id.length >= 6 ? id : '' })); }
  catch(err){ list = []; }
  if(key !== ncSame.key) return; // typed more meanwhile
  ncSame.list = list;
  // Suggest the account: the one on a contract with the same national ID (a shared mobile can be family).
  const accounts = ncSameAccounts();
  if(!ncSame.chosen){
    const byId = list.find(x => x.account && x.by.includes('id'));
    ncSame.link = byId ? byId.account.username : '';
  }
  if(ncSame.link && !accounts.some(a => a.username === ncSame.link)) ncSame.link = '';
  ncSameRender();
}
function ncSameAccounts(){
  const seen = new Map();
  ncSame.list.forEach(x => { if(x.account && !seen.has(x.account.username)) seen.set(x.account.username, x.account); });
  return [...seen.values()];
}
function ncSameRender(){
  const box = document.getElementById('ncSameClient');
  if(!box) return;
  const list = ncSame.list;
  box.classList.toggle('hidden', !list.length);
  if(!list.length){ box.innerHTML = ''; ncSame.link = ''; return; }
  const accounts = ncSameAccounts();
  const tag = (b) => `<span class="ns-tag ${b === 'id' ? 'is-id' : ''}">${escapeHtml(t(b === 'id' ? 'ns.byId' : 'ns.byPhone'))}</span>`;
  box.innerHTML = `
    <div class="ns-head">${ico('user')} <b>${escapeHtml(tn(list.length > 1 ? 'ns.titleMany' : 'ns.title', list.length))}</b></div>
    <ul class="ns-list">${list.map((x, i) => `
      <li>
        <div class="ns-main">
          <span class="mono ns-no">${escapeHtml(localizeNumber(x.contractNo))}</span>
          <bdi class="ns-name">${escapeHtml(x.client.name || '—')}</bdi>
          ${x.by.map(tag).join('')}
          <span class="ns-acc">${x.account ? `${atUser(x.account.username)}` : `<span class="ct-muted">${escapeHtml(t('ns.noAccount'))}</span>`}</span>
        </div>
        <button type="button" class="small-btn" onclick="ncUseClient(${i})">⤵ ${escapeHtml(t('ns.useDetails'))}</button>
      </li>`).join('')}</ul>
    ${accounts.length ? `
      <div class="ns-link">
        <b>${escapeHtml(t('ns.linkQ'))}</b>
        ${accounts.map(a => `<label class="ns-opt"><input type="radio" name="ncLinkTo" value="${escapeAttr(a.username)}" ${ncSame.link === a.username ? 'checked' : ''} onchange="ncSame.link = this.value; ncSame.chosen = true">
          ${escapeHtml(t('ns.linkTo'))} <b>${atUser(a.username)}</b> <bdi class="ct-muted">(${escapeHtml(a.name || '')})</bdi></label>`).join('')}
        <label class="ns-opt"><input type="radio" name="ncLinkTo" value="" ${!ncSame.link ? 'checked' : ''} onchange="ncSame.link = ''; ncSame.chosen = true"> ${escapeHtml(t('ns.noLink'))}</label>
        <p class="cd-meta" style="margin:4px 0 0;">${escapeHtml(t('ns.linkHint'))}</p>
      </div>` : ''}`;
}
// Fill the empty client fields with that contract's details (nothing typed is overwritten).
function ncUseClient(i){
  const x = ncSame.list[i];
  if(!x) return;
  const c = x.client || {};
  const put = (path, v) => { const el = ncInput(path); if(el && !el.value.trim() && v != null && v !== '') el.value = String(v); };
  ['name', 'spouseName', 'job', 'nationality', 'idType', 'idNumber', 'email', 'address', 'area'].forEach(k => put('client.' + k, c[k]));
  // mobiles: add the ones not typed yet into the empty boxes
  const typed = [0, 1, 2].map(n => ncVal('client.phones.' + n));
  (c.phones || []).filter(p => !typed.includes(p)).forEach(p => { const n = [0, 1, 2].find(k => !ncVal('client.phones.' + k)); if(n !== undefined) ncInput('client.phones.' + n).value = p; });
  ncDirty = true;
  const flash = document.querySelector('#newContractForm .nc-section:nth-of-type(2)');
  if(flash){ flash.classList.remove('ns-filled'); void flash.offsetWidth; flash.classList.add('ns-filled'); }
  ncSameClientSoon();
}

/* ============================================================
   COLLECTORS — employees marked "Collector" in their access (Staff tab).
   The Collector field on contracts is a dropdown of their names (the name is what's saved,
   so reports grouped by collector keep working). A name saved before stays in the list.
   ============================================================ */
let COLLECTORS = [];
async function loadCollectors(){
  try{ COLLECTORS = await apiFetch('/contracts/collectors'); }catch(e){ /* keep the last list */ }
  return COLLECTORS;
}
function collectorOptionsHtml(current){
  const names = COLLECTORS.map(x => x.name);
  const cur = String(current || '').trim();
  const opts = [...names];
  if(cur && !names.includes(cur)) opts.push(cur);
  return `<option value="">${escapeHtml(t(COLLECTORS.length ? 'coll.choose' : 'coll.none'))}</option>` +
    opts.map(n => `<option value="${escapeAttr(n)}" ${n === cur ? 'selected' : ''}>${escapeHtml(n)}${names.includes(n) ? '' : ' (' + escapeHtml(t('coll.old')) + ')'}</option>`).join('');
}
// After the list arrives: rebuild every Collector dropdown on the page, keeping its choice.
function refreshCollectorSelects(){
  document.querySelectorAll('select.coll-select').forEach(sel => { const v = sel.value; sel.innerHTML = collectorOptionsHtml(v); sel.value = v; });
}

/* ============================================================
   COLLECTION SUPERVISOR ("assignCollector" access)
   Chooses the collector of each contract: in the contract window (Team & office tab), or for many
   contracts at once from the contracts list (tick the rows, or "select all results", then assign).
   ============================================================ */
let ctSel = new Set();
let ctCollLoaded = false;
let ctLastTotal = 0;
function ctToggleSel(no, on){ if(on) ctSel.add(no); else ctSel.delete(no); ctRenderCollBar(); }
function ctSelectPage(on){
  ctLastRows.forEach(r => { if(on) ctSel.add(r.contractNo); else ctSel.delete(r.contractNo); });
  document.querySelectorAll('#ctTable td.ct-selcell input').forEach(i => { i.checked = on; });
  ctRenderCollBar();
}
async function ctSelectAllResults(){
  const params = new URLSearchParams({ sort: ctQuery.sort, idsOnly: '1' });
  ['q','status','office','collector','purchaseType','umrahStatus'].forEach(k => { if(ctQuery[k]) params.set(k, ctQuery[k]); });
  if(ctQuery.q && ctQuery.field && ctQuery.field !== 'all') params.set('field', ctQuery.field);
  if(ctQuery.trip && canFilterByTrip()) params.set('trip', ctQuery.trip);
  if(ctQuery.overdue) params.set('overdue', '1');
  try{
    const d = await apiFetch('/contracts?' + params.toString());
    d.contractNos.forEach(n => ctSel.add(n));
    renderContractTable();
  }catch(err){ alert(err.message); }
}
function ctClearSel(){ ctSel.clear(); renderContractTable(); }
function ctRenderCollBar(total){
  if(total !== undefined) ctLastTotal = total;
  const bar = document.getElementById('ctCollBar');
  if(!bar) return;
  const on = canPower('assignCollector');
  bar.classList.toggle('hidden', !on);
  if(!on) return;
  const n = ctSel.size;
  bar.innerHTML = `
    <span class="cs-title">${ico('receipt')} ${escapeHtml(t('cs.title'))}</span>
    <span class="cs-count ${n ? 'has-sel' : ''}">${escapeHtml(t('cs.selected').replace('{n}', localizeNumber(n)))}</span>
    ${ctLastTotal > 0 && n < ctLastTotal ? `<button type="button" class="rp-link" onclick="ctSelectAllResults()">${escapeHtml(t('cs.selectAll').replace('{n}', localizeNumber(Math.min(ctLastTotal, 5000))))}</button>` : ''}
    ${n ? `<button type="button" class="rp-link" onclick="ctClearSel()">${escapeHtml(t('cs.clear'))}</button>` : ''}
    <span class="cs-assign">
      <select id="csCollector" class="coll-select">${collectorOptionsHtml('')}</select>
      <button type="button" class="btn btn-primary" ${n ? '' : 'disabled'} onclick="ctAssignCollector()">${escapeHtml(t('cs.assign'))}</button>
    </span>
    <span class="da-msg" id="csMsg"></span>`;
  if(!n){ const m = document.getElementById('csMsg'); if(m && ctCollMsg){ m.textContent = ctCollMsg; m.className = 'da-msg is-saved'; ctCollMsg = ''; } }
}
let ctCollMsg = '';
async function ctAssignCollector(){
  const name = document.getElementById('csCollector').value;
  const n = ctSel.size;
  if(!n) return;
  const ask = name ? tn('cs.confirm', (n)).replace('{c}', name) : tn('cs.confirmClear', (n));
  if(!await ffConfirm(ask)) return;
  try{
    const r = await apiFetch('/contracts/collector-bulk', { method: 'POST', body: JSON.stringify({ contractNos: [...ctSel], collector: name }) });
    ctSel.clear();
    ctCollMsg = '✓ ' + tn('cs.done', (r.matched)).replace('{c}', name || t('cs.nobody'));
    await renderContractTable();
  }catch(err){ const m = document.getElementById('csMsg'); if(m){ m.textContent = err.message; m.className = 'da-msg is-error'; } }
}
// Contract window: choose this contract's collector.
function cdCollectorPickHtml(c){
  const cur = (c.team && c.team.collector) || '';
  return `<span class="cs-pick"><select id="cdCollector" class="coll-select">${collectorOptionsHtml(cur)}</select>
    <button type="button" class="small-btn ct-primary" onclick="cdSaveCollector(${jsArg(c.contractNo)})">${escapeHtml(t('ct.save'))}</button>
    <span class="da-msg" id="cdCollMsg"></span></span>`;
}
async function cdSaveCollector(contractNo){
  const msg = document.getElementById('cdCollMsg');
  try{
    await apiFetch('/contracts/' + encodeURIComponent(contractNo) + '/collector', { method: 'PUT', body: JSON.stringify({ collector: document.getElementById('cdCollector').value }) });
    msg.textContent = '✓ ' + t('dd.saved'); msg.className = 'da-msg is-saved';
    renderContractTable();
  }catch(err){ msg.textContent = err.message; msg.className = 'da-msg is-error'; }
}

/* ============================================================
   PHONE APP (App Store / Google Play) — native extras through Capacitor's plugins
   (status bar colour, launch screen, Android back button, no-internet notice).
   ============================================================ */
function nativePlugin(name){ return IS_NATIVE && window.Capacitor.Plugins ? window.Capacitor.Plugins[name] : null; }
function initNativeApp(){
  if(!IS_NATIVE) return;
  const StatusBar = nativePlugin('StatusBar');
  if(StatusBar){
    try{ StatusBar.setStyle({ style: 'LIGHT' }); }catch(e){}            // dark text on the cream bar
    if(NATIVE_PLATFORM === 'android'){ try{ StatusBar.setBackgroundColor({ color: '#f3eee1' }); }catch(e){} }
  }
  // The app always opens on Home (also when logged in); the account tab takes people to their dashboard.
  goSite(); scrollToTop(); appTabActive('home');
  const Splash = nativePlugin('SplashScreen');
  if(Splash){ try{ Splash.hide({ fadeOutDuration: 200 }); }catch(e){} } // the opening animation takes over from here

  // Android back button: close what's open first, then go back to Home, then leave the app.
  const App = nativePlugin('App');
  if(App) App.addListener('backButton', () => {
    const dlg = document.querySelector('.ff-dialog-overlay .ff-dialog-no, .ff-dialog-overlay .ff-dialog-yes');
    if(dlg){ dlg.click(); return; }
    const modal = [...document.querySelectorAll('.modal-overlay')].reverse().find(m => !m.classList.contains('hidden'));
    if(modal){ const x = modal.querySelector('.modal-close'); if(x) x.click(); else modal.classList.add('hidden'); return; }
    const panel = document.getElementById('nbPanel');
    if(panel && !panel.classList.contains('hidden')){ closeBellPanel(); return; }
    const chat = document.getElementById('chatWidgetPanel');
    if(chat && !chat.classList.contains('hidden')){ toggleChatWidget(); return; }
    if(document.getElementById('view-portal').classList.contains('active-view')){ appTab('home'); return; }
    if(window.scrollY > 200){ scrollToTop(); return; }
    App.exitApp();
  });
  // Back from the background: refresh the counters straight away.
  if(App) App.addListener('resume', () => { if(session && session.type !== 'client' && typeof refreshAlerts === 'function') refreshAlerts(); });

  // No internet: a small bar at the top until the connection is back.
  const bar = document.createElement('div');
  bar.className = 'app-offline hidden'; bar.id = 'appOffline'; bar.setAttribute('role', 'status');
  document.body.appendChild(bar);
  const sync = () => { bar.textContent = t('app.offline'); bar.classList.toggle('hidden', navigator.onLine); };
  window.addEventListener('online', sync); window.addEventListener('offline', sync); sync();
}
window.addEventListener('load', initNativeApp);

// App opening animation (#ffIntro, index.html): plays once the page is ready, then fades out
// (about 1.9 s; a tap skips it). Never stays longer than 7 s, even if something is slow.
let ffIntroDone = false;
function ffIntroEnd(){
  const el = document.getElementById('ffIntro');
  if(ffIntroDone || !el) return;
  ffIntroDone = true;
  el.classList.add('is-out');
  document.documentElement.classList.remove('ff-intro-on');
  el.style.display = 'flex'; // keep it on screen while it fades
  setTimeout(() => el.remove(), 600);
}
(function(){
  if(!document.documentElement.classList.contains('ff-intro-on')){ const el = document.getElementById('ffIntro'); if(el) el.remove(); return; }
  const quick = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const codeIntro = () => { const el = document.getElementById('ffIntro'); if(!el) return; el.classList.remove('has-video'); el.classList.add('is-go'); setTimeout(ffIntroEnd, quick ? 600 : 1900); };
  // The logo video plays when the phone can play it (about 3 s: it ends once the words have appeared);
  // otherwise, or with reduced motion, the code animation runs as before.
  const go = () => {
    const el = document.getElementById('ffIntro'), v = document.getElementById('ffIntroVideo');
    if(!el) return;
    if(quick || !v || !v.canPlayType || !v.canPlayType('video/mp4')){ codeIntro(); return; }
    el.classList.add('has-video');
    v.addEventListener('timeupdate', () => { if(v.currentTime >= 3) ffIntroEnd(); });
    v.addEventListener('ended', ffIntroEnd);
    v.addEventListener('error', codeIntro);
    const p = v.play();
    if(p && p.catch) p.catch(codeIntro);
  };
  // Show the video's (cream) first frame from the start, so the old animation never flashes first.
  { const el = document.getElementById('ffIntro'), v = document.getElementById('ffIntroVideo');
    if(el && v && !quick && v.canPlayType && v.canPlayType('video/mp4')) el.classList.add('has-video'); }
  if(document.readyState === 'complete') go(); else window.addEventListener('load', go);
  setTimeout(ffIntroEnd, 7000);
})();

/* ---------- Clients: delete their own account (App Store / Google Play rule) ---------- */
function syncDeleteAccountBox(){
  const box = document.getElementById('deleteAccountBox');
  if(box) box.classList.toggle('hidden', !(session && session.type === 'client'));
}
async function deleteMyAccount(e){
  e.preventDefault();
  const msg = document.getElementById('deleteAccountMsg');
  msg.textContent = '';
  if(!await ffConfirm(t('del.confirm'))) return false;
  try{
    await apiFetch('/me', { method: 'DELETE', body: JSON.stringify({ password: document.getElementById('del-password').value }) });
  }catch(err){ msg.textContent = err.message; return false; }
  closeModal('accountSettingsModal');
  doLogout();
  await ffAlert(t('del.done'));
  return false;
}

/* ---------- Small animations used on the website and in the app ---------- */
// "Saved" messages pop in.
// (Only when "is-saved" is newly added, so adding ff-pop here doesn't set it off again.)
new MutationObserver((list) => {
  list.forEach((m) => {
    const el = m.target;
    if(el.nodeType !== 1 || !el.classList || !el.classList.contains('is-saved') || (m.oldValue || '').split(' ').includes('is-saved')) return;
    if(!el.textContent.trim()) return;
    el.classList.remove('ff-pop'); void el.offsetWidth; el.classList.add('ff-pop');
  });
}).observe(document.body, { attributes: true, attributeFilter: ['class'], attributeOldValue: true, subtree: true });
// A soft ripple where a main button is pressed.
document.addEventListener('pointerdown', (e) => {
  const btn = e.target.closest && e.target.closest('.btn-primary, .cd-btn-gold, .app-tabbar button');
  if(!btn || btn.disabled || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = btn.getBoundingClientRect();
  const d = Math.max(r.width, r.height) * 1.4;
  const s = document.createElement('span');
  s.className = 'ff-ripple';
  s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
  btn.appendChild(s);
  setTimeout(() => s.remove(), 650);
}, { passive: true });
// App tab bar: a round highlight that slides behind the chosen tab.
function appTabIndicator(){
  const bar = document.getElementById('appTabbar');
  if(!bar) return;
  let ind = bar.querySelector('.app-tab-ind');
  if(!ind){ ind = document.createElement('span'); ind.className = 'app-tab-ind'; bar.appendChild(ind); }
  const on = bar.querySelector('button.active');
  if(!on){ ind.style.opacity = '0'; return; }
  ind.style.opacity = '1';
  ind.style.width = on.offsetWidth + 'px';
  ind.style.height = on.offsetHeight + 'px';
  ind.style.transform = `translate(${on.offsetLeft}px, ${on.offsetTop}px)`;
}
new MutationObserver(appTabIndicator).observe(document.getElementById('appTabbar') || document.body, { attributes: true, subtree: true, attributeFilter: ['class'] });
window.addEventListener('resize', appTabIndicator);
// Lists and cards drawn on the dashboards rise in one after another.
const FF_STAGGER_ROOTS = ['clientReservationsBox', 'awaitingBox', 'myPlaceReqBox', 'placeReqCard', 'cdBookingsList', 'scheduleList', 'adminScheduleList', 'clientTripsBox', 'clientContractBox', 'hajjList', 'roomsList'];
function ffStagger(root){
  const kids = [...root.children].filter(k => !k.dataset.ffIn && k.offsetParent !== null);
  if(!kids.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  kids.slice(0, 14).forEach((k, i) => { k.dataset.ffIn = '1'; k.style.animationDelay = (i * 45) + 'ms'; k.classList.add('ff-in'); });
  kids.slice(14).forEach(k => { k.dataset.ffIn = '1'; });
}
window.addEventListener('load', () => {
  FF_STAGGER_ROOTS.map(id => document.getElementById(id)).filter(Boolean).forEach(root => {
    new MutationObserver(() => ffStagger(root)).observe(root, { childList: true });
  });
  // the contracts table: rows fade in when a new page / search is shown
  const ct = document.getElementById('ctTable');
  if(ct) new MutationObserver(() => { const b = ct.querySelector('tbody'); if(b && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) b.classList.add('ff-rows'); }).observe(ct, { childList: true });
  appTabIndicator();
});

/* ============================================================
   STAFF POSITION: department (Customer Service, Sales, Accounting, Collector) + level (Manager, Employee)
   Chosen from lists in the Staff tab; shown in the staff list and the account menu. No effect on access.
   ============================================================ */
const STAFF_DEPTS = ['cs', 'sales', 'accounting', 'collector'];
const STAFF_LEVELS = ['manager', 'employee'];
// "Sales · Manager" in the site's language; older employees: the title typed before.
function staffPosition(s){
  if(!s) return '';
  if(s.department && s.level) return t('dept.' + s.department) + (sep()) + t('lvl.' + s.level);
  return s.jobTitle || '';
}
// Older typed titles: a best guess to pre-fill the lists (the Admin confirms by saving).
function guessPosition(title){
  const x = String(title || '').toLowerCase();
  const department = /collect|تحصيل|محصل|محصّل/.test(x) ? 'collector' : /account|محاسب|حسابات/.test(x) ? 'accounting'
    : /sales|مبيع/.test(x) ? 'sales' : /service|support|خدمة|عملاء/.test(x) ? 'cs' : '';
  const level = /manager|head|supervisor|مدير|مشرف|رئيس/.test(x) ? 'manager' : (department ? 'employee' : '');
  return { department, level };
}
function deptOptionsHtml(cur){
  return `<option value="">${escapeHtml(t('st.chooseDept'))}</option>` + STAFF_DEPTS.map(d => `<option value="${d}" ${d === cur ? 'selected' : ''}>${escapeHtml(t('dept.' + d))}</option>`).join('');
}
function levelOptionsHtml(cur){
  return `<option value="">${escapeHtml(t('st.chooseLevel'))}</option>` + STAFF_LEVELS.map(l => `<option value="${l}" ${l === cur ? 'selected' : ''}>${escapeHtml(t('lvl.' + l))}</option>`).join('');
}
// The "new employee" form's lists (filled again when the language changes, keeping the choice).
function fillStaffPositionSelects(){
  const d = document.getElementById('hr-dept'), l = document.getElementById('hr-level');
  if(d){ const v = d.value; d.innerHTML = deptOptionsHtml(v); }
  if(l){ const v = l.value || 'employee'; l.innerHTML = levelOptionsHtml(v); }
}
window.addEventListener('load', fillStaffPositionSelects);
// Staff list order: by department, managers first, then by name.
function staffOrder(a, b){
  const di = (x) => { const i = STAFF_DEPTS.indexOf(x.department); return i < 0 ? 9 : i; };
  return di(a) - di(b) || (a.level === 'manager' ? 0 : 1) - (b.level === 'manager' ? 0 : 1) || String(a.name || '').localeCompare(String(b.name || ''), 'ar');
}

/* ============================================================
   TRIP FOLLOW-UP (staff tab "Trip follow-up"; Admin, "schedule" or "tripUpdates")
   Statuses ("On the bus to Makkah") and messages for everyone on a trip — sent now or at a set
   time (the server sends them automatically) — and the trip's tour guides.
   ============================================================ */
let tlTripId = '';
let tlData = null;
const tlTime = (d) => d ? new Date(d).toLocaleString(LANG === 'ar' ? 'ar-EG' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
const tlLabel = (u) => (u.label ? (LANG === 'ar' ? u.label.ar : u.label.en) : '') || (u.statusKey ? ddLabel('tripStatus', u.statusKey) : '');
// A date-time box value ("2026-11-05T14:30") for a time from now.
const tlLocalInput = (ms) => { const d = new Date(ms); d.setSeconds(0, 0); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };

async function renderTripLive(){
  const sel = document.getElementById('tlTrip');
  if(!sel) return;
  let trips = [];
  try{ trips = await apiFetch('/trip-live'); }catch(err){ document.getElementById('tlBody').innerHTML = `<p class="empty-state">${escapeHtml(err.message)}</p>`; return; }
  const today = new Date().toLocaleDateString('en-CA');
  const now = trips.filter(x => x.start <= today && x.end >= today);
  if(!tlTripId || !trips.some(x => x._id === tlTripId)) tlTripId = (now[0] || trips.find(x => x.start >= today) || trips[trips.length - 1] || {})._id || '';
  const opt = (x) => `<option value="${escapeAttr(x._id)}" ${x._id === tlTripId ? 'selected' : ''}>${x.start <= today && x.end >= today ? '' : ''}${escapeHtml(loc(x.destination))}${x.tripNo ? ' ⁦#' + escapeHtml(x.tripNo) + '⁩' : ''}${sep()}${fmtDate(x.start)} ${rarr()} ${fmtDate(x.end)}${sep()}${localizeNumber(x.people)}${x.scheduled ? (sep()) + localizeNumber(x.scheduled) : ''}</option>`;
  sel.innerHTML = trips.length ? trips.map(opt).join('') : `<option value="">${escapeHtml(t('tl.noTrips'))}</option>`;
  if(tlTripId) tlOpen(tlTripId); else document.getElementById('tlBody').innerHTML = '';
}

async function tlOpen(id){
  tlTripId = id;
  const body = document.getElementById('tlBody');
  if(!id){ body.innerHTML = ''; return; }
  try{ tlData = await apiFetch('/trip-live/' + encodeURIComponent(id)); }
  catch(err){ body.innerHTML = `<p class="empty-state">${escapeHtml(err.message)}</p>`; return; }
  const d = tlData, tr = d.trip, w = d.travellers;
  const waiting = d.updates.filter(u => u.state === 'scheduled' || u.state === 'sending').sort((a, b) => new Date(a.sendAt) - new Date(b.sendAt));
  const done = d.updates.filter(u => u.state === 'sent');
  const keep = { kind: (document.querySelector('#tlForm [name="kind"]:checked') || {}).value || 'status' };
  body.innerHTML = `
    <div class="tl-stats">
      <span>${ico('users')} ${escapeHtml(tn('tl.people', (w.people)))}</span>
      <span>${ico('receipt')} ${escapeHtml(tn('tl.bookings', (w.bookings)))}</span>
      <span>${ico('phone')} ${escapeHtml(t('tl.accounts').replace('{n}', localizeNumber(w.accounts)))}</span>
      <span class="${w.withNotifications ? 'is-ok' : 'is-warn'}">${ico('bell')} ${escapeHtml(t('tl.withNotif').replace('{n}', localizeNumber(w.withNotifications)))}</span>
    </div>
    <div class="tl-cols">
      <div class="dash-card tl-send">
        <h3>${ico('megaphone')} ${escapeHtml(t('tl.sendTitle'))}</h3>
        <form id="tlForm" onsubmit="return tlSend(event)">
          <div class="tl-kinds">
            <label class="tl-kind"><input type="radio" name="kind" value="status" ${keep.kind === 'status' ? 'checked' : ''} onchange="tlKind()"> ${ico('bus')} ${escapeHtml(t('tl.kStatus'))}</label>
            <label class="tl-kind"><input type="radio" name="kind" value="message" ${keep.kind === 'message' ? 'checked' : ''} onchange="tlKind()"> ${ico('mail')} ${escapeHtml(t('tl.kMessage'))}</label>
          </div>
          <div class="field tl-status-field"><label>${escapeHtml(t('tl.status'))}</label>
            <select name="statusKey"><option value="">${escapeHtml(t('tl.chooseStatus'))}</option>${ddOptionsHtml('tripStatus')}</select></div>
          <div class="field"><label class="tl-text-label">${escapeHtml(t('tl.note'))}</label>
            <textarea name="text" rows="3" maxlength="500" dir="auto" placeholder="${escapeAttr(t('tl.notePh'))}"></textarea></div>
          <div class="tl-when">
            <label><input type="radio" name="when" value="now" checked onchange="tlWhen()"> ${escapeHtml(t('tl.now'))}</label>
            <label><input type="radio" name="when" value="later" onchange="tlWhen()"> ${escapeHtml(t('tl.later'))}</label>
            <input type="datetime-local" name="sendAt" class="hidden" value="${tlLocalInput(Date.now() + 3600000)}">
          </div>
          <p class="cd-meta tl-tz hidden">${escapeHtml(t('tl.tz'))}</p>
          <div class="ct-form-actions"><button type="submit" class="btn btn-primary" id="tlSendBtn">${ico('megaphone')} ${escapeHtml(t('tl.sendNow'))}</button><span class="da-msg" id="tlMsg"></span></div>
        </form>
      </div>
      <div class="dash-card tl-guides">
        <h3>${ico('user')}‍${ico('plane')} ${escapeHtml(t('tl.guides'))}</h3>
        <p class="role-note" style="margin:-8px 0 12px;">${escapeHtml(t('tl.guidesHint'))}</p>
        <div id="tlGuideRows">${(tr.guides.length ? tr.guides : [{}]).map(tlGuideRow).join('')}</div>
        <div class="ct-form-actions"><button type="button" class="small-btn" onclick="tlAddGuide()">+ ${escapeHtml(t('tl.addGuide'))}</button>
          <button type="button" class="btn btn-primary" onclick="tlSaveGuides()">${escapeHtml(t('da.save'))}</button><span class="da-msg" id="tlGuideMsg"></span></div>
      </div>
    </div>
    <div class="dash-card tl-timeline">
      <h3>${ico('clock')} ${escapeHtml(t('tl.waiting'))} <span class="ct-muted">(${localizeNumber(waiting.length)})</span></h3>
      ${waiting.length ? `<ul class="tl-list">${waiting.map(u => tlItem(u, true)).join('')}</ul>` : `<p class="cd-meta">${escapeHtml(t('tl.noWaiting'))}</p>`}
      <h3 style="margin-top:18px;">${ico('check')} ${escapeHtml(t('tl.sent'))} <span class="ct-muted">(${localizeNumber(done.length)})</span></h3>
      ${done.length ? `<ul class="tl-list">${done.map(u => tlItem(u, false)).join('')}</ul>` : `<p class="cd-meta">${escapeHtml(t('tl.noSent'))}</p>`}
    </div>`;
  tlKind(); tlWhen();
}
function tlItem(u, waiting){
  const what = u.kind === 'status' ? `<b>${ico('bus')} ${escapeHtml(tlLabel(u) || t('tl.kStatus'))}</b>${u.text ? ` <span dir="auto">— ${escapeHtml(u.text)}</span>` : ''}` : `<b>${ico('mail')}</b> <span dir="auto">${escapeHtml(u.text || '')}</span>`;
  const meta = waiting
    ? `${escapeHtml(tlTime(u.sendAt))}${u.state === 'sending' ? (sep()) + escapeHtml(t('tl.sending')) : ''}`
    : `${escapeHtml(tlTime(u.sentAt))}${sep()}${escapeHtml(t('tl.reached').replace('{a}', localizeNumber(u.sentTo || 0)).replace('{d}', localizeNumber(u.devices || 0)))}`;
  return `<li class="tl-item ${waiting ? 'is-waiting' : ''}"><div class="tl-what">${what}</div>
    <div class="tl-meta ct-muted">${meta}${u.byName || u.by ? (sep()) + escapeHtml(u.byName || '@' + u.by) : ''}</div>
    ${u.state === 'sending' ? '' : `<button type="button" class="tl-del" title="${escapeAttr(t(waiting ? 'tl.cancel' : 'tl.remove'))}" onclick="tlDelete(${jsArg(u._id)}, ${waiting})">${waiting ? escapeHtml(t('tl.cancel')) : '×'}</button>`}</li>`;
}
function tlGuideRow(g){
  return `<div class="tl-guide"><input type="text" class="tlg-name" maxlength="80" dir="auto" placeholder="${escapeAttr(t('tl.gName'))}" value="${escapeAttr(g.name || '')}">
    <input type="text" class="tlg-role" maxlength="60" dir="auto" placeholder="${escapeAttr(t('tl.gRole'))}" value="${escapeAttr(g.role || '')}">
    <input type="tel" class="tlg-phone" maxlength="30" dir="ltr" placeholder="${escapeAttr(t('tl.gPhone'))}" value="${escapeAttr(g.phone || '')}">
    <button type="button" class="tl-del" onclick="this.closest('.tl-guide').remove()" title="${escapeAttr(t('admin.remove'))}">×</button></div>`;
}
function tlAddGuide(){ document.getElementById('tlGuideRows').insertAdjacentHTML('beforeend', tlGuideRow({})); }
async function tlSaveGuides(){
  const msg = document.getElementById('tlGuideMsg');
  const guides = [...document.querySelectorAll('#tlGuideRows .tl-guide')].map(r => ({ name: r.querySelector('.tlg-name').value, role: r.querySelector('.tlg-role').value, phone: r.querySelector('.tlg-phone').value }));
  try{
    await apiFetch('/trip-live/' + encodeURIComponent(tlTripId) + '/guides', { method: 'PUT', body: JSON.stringify({ guides }) });
    msg.textContent = '✓ ' + t('dd.saved'); msg.className = 'da-msg is-saved';
  }catch(err){ msg.textContent = err.message; msg.className = 'da-msg is-error'; }
}
function tlKind(){
  const f = document.getElementById('tlForm'); if(!f) return;
  const status = f.kind.value === 'status';
  f.querySelector('.tl-status-field').classList.toggle('hidden', !status);
  f.querySelector('.tl-text-label').textContent = t(status ? 'tl.note' : 'tl.message');
  f.text.placeholder = t(status ? 'tl.notePh' : 'tl.messagePh');
}
function tlWhen(){
  const f = document.getElementById('tlForm'); if(!f) return;
  const later = f.when.value === 'later';
  f.sendAt.classList.toggle('hidden', !later);
  f.querySelector('.tl-tz').classList.toggle('hidden', !later);
  document.getElementById('tlSendBtn').textContent = (later ? '' : '') + t(later ? 'tl.schedule' : 'tl.sendNow');
}
async function tlSend(e){
  e.preventDefault();
  const f = e.target, msg = document.getElementById('tlMsg');
  const later = f.when.value === 'later';
  const body = { kind: f.kind.value, statusKey: f.kind.value === 'status' ? f.statusKey.value : '', text: f.text.value.trim() };
  if(later){
    if(!f.sendAt.value){ msg.textContent = t('tl.pickTime'); msg.className = 'da-msg is-error'; return false; }
    const at = new Date(f.sendAt.value);
    if(at.getTime() <= Date.now()){ msg.textContent = t('tl.pastTime'); msg.className = 'da-msg is-error'; return false; }
    body.sendAt = at.toISOString();
  } else {
    const what = body.kind === 'status' ? (body.statusKey ? ddLabel('tripStatus', body.statusKey) : body.text) : body.text;
    if(what && !await ffConfirm(tn('tl.confirmNow', (tlData.travellers.accounts)).replace('{w}', what))) return false;
  }
  const btn = document.getElementById('tlSendBtn'); btn.disabled = true;
  try{
    const u = await apiFetch('/trip-live/' + encodeURIComponent(tlTripId) + '/updates', { method: 'POST', body: JSON.stringify(body) });
    const nextAt = later ? new Date(f.sendAt.value).getTime() + 3600000 : null;
    await tlOpen(tlTripId);
    const m = document.getElementById('tlMsg');
    m.textContent = '✓ ' + (u.state === 'sent' ? t('tl.doneNow').replace('{a}', localizeNumber(u.sentTo || 0)).replace('{d}', localizeNumber(u.devices || 0)) : t('tl.doneLater').replace('{t}', tlTime(u.sendAt)));
    m.className = 'da-msg is-saved';
    // Planning a day: keep "at a time" on, one hour after the last one.
    if(later){ const f2 = document.getElementById('tlForm'); f2.when.value = 'later'; f2.querySelector('[name="when"][value="later"]').checked = true; f2.sendAt.value = tlLocalInput(nextAt); tlWhen(); }
    renderTripLiveList();
  }catch(err){ msg.textContent = err.message; msg.className = 'da-msg is-error'; btn.disabled = false; }
  return false;
}
// Refresh only the trip list's counts (keeps the open trip).
async function renderTripLiveList(){
  try{
    const trips = await apiFetch('/trip-live');
    const sel = document.getElementById('tlTrip');
    const today = new Date().toLocaleDateString('en-CA');
    [...sel.options].forEach(o => { const x = trips.find(tr => tr._id === o.value); if(x) o.textContent = `${x.start <= today && x.end >= today ? '' : ''}${loc(x.destination)}${x.tripNo ? ' ⁦#' + x.tripNo + '⁩' : ''}${sep()}${fmtDate(x.start)} ${rarr()} ${fmtDate(x.end)}${sep()}${localizeNumber(x.people)}${x.scheduled ? (sep()) + localizeNumber(x.scheduled) : ''}`; });
  }catch(e){}
}
async function tlDelete(id, waiting){
  if(!await ffConfirm(t(waiting ? 'tl.cancelConfirm' : 'tl.removeConfirm'))) return;
  try{ await apiFetch(`/trip-live/${encodeURIComponent(tlTripId)}/updates/${encodeURIComponent(id)}`, { method: 'DELETE' }); }
  catch(err){ alert(err.message); return; }
  await tlOpen(tlTripId);
  renderTripLiveList();
}

/* ---------- Client: "My trip now" (status, timeline, tour guides) ---------- */
let tripNowTimer = null;
async function renderClientTripNow(){
  const card = document.getElementById('clientTripNowCard'), box = document.getElementById('clientTripNow');
  if(!card || !session || session.type !== 'client') return;
  let trips = [];
  try{ trips = await apiFetch('/me/trip-now'); }catch(e){ trips = []; }
  card.classList.toggle('hidden', !trips.length);
  clearInterval(tripNowTimer);
  if(!trips.length){ box.innerHTML = ''; return; }
  if(!guidePlaces) await loadGuide(false);
  const ago = (d) => { const m = Math.max(0, Math.round((Date.now() - new Date(d)) / 60000)); return m < 1 ? t('tn.justNow') : m < 60 ? t('tn.minAgo').replace('{n}', localizeNumber(m)) : m < 1440 ? t('tn.hAgo').replace('{n}', localizeNumber(Math.round(m / 60))) : tlTime(d); };
  const lbl = (u) => u.label ? (LANG === 'ar' ? u.label.ar : u.label.en) : '';
  box.innerHTML = trips.map(tr => `
    <div class="tn-trip">
      <div class="tn-head"><b>${escapeHtml(loc(tr.destination))}</b><span class="ct-muted">${fmtDate(tr.start)} ${rarr()} ${fmtDate(tr.end)}</span></div>
      ${tr.status ? `<div class="tn-now"><span class="tn-dot" aria-hidden="true"></span><div><span class="tn-now-l">${escapeHtml(t('tn.now'))}</span>
          <b>${escapeHtml(lbl(tr.status) || t('tl.kStatus'))}</b>${tr.status.text ? `<span class="tn-note" dir="auto">${escapeHtml(tr.status.text)}</span>` : ''}
          <span class="tn-ago">${escapeHtml(ago(tr.status.at))}</span></div></div>`
        : `<p class="cd-meta">${escapeHtml(t('tn.noStatus'))}</p>`}
      ${tr.guides.length ? `<div class="tn-guides"><h4>${escapeHtml(t('tl.guides'))}</h4>${tr.guides.map(g => `
        <div class="tn-guide"><div><b dir="auto">${escapeHtml(g.name)}</b>${g.role ? `<span class="ct-muted" dir="auto">${escapeHtml(g.role)}</span>` : ''}<span class="mono ct-muted" dir="ltr">${escapeHtml(g.phone)}</span></div>
          <div class="tn-guide-acts"><a class="btn btn-ghost tn-call" href="tel:${escapeAttr(g.phone)}">${ico('phone')} ${escapeHtml(t('tn.call'))}</a>
            <a class="btn tn-wa" href="${escapeAttr(waLink(g.phone, t('tn.waHello').replace('{t}', loc(tr.destination))))}" target="_blank" rel="noopener">${escapeHtml(t('tn.wa'))}</a></div></div>`).join('')}</div>` : ''}
      ${tr.timeline.length ? `<details class="tn-timeline" ${tr.timeline.length <= 4 ? 'open' : ''}><summary>${escapeHtml(t('tn.timeline'))} (${localizeNumber(tr.timeline.length)})</summary>
        <ol>${tr.timeline.map(u => `<li><span class="tn-t">${escapeHtml(tlTime(u.at))}</span><span>${u.kind === 'status' ? '<b>' + escapeHtml(lbl(u)) + '</b>' + (u.text ? ' — ' : '') : ''}<span dir="auto">${escapeHtml(u.text || '')}</span></span></li>`).join('')}</ol></details>` : ''}
    </div>`).join('') + guideClientHtml();
  // Keep it fresh while the page is open.
  tripNowTimer = setInterval(() => { if(!document.hidden && document.getElementById('portal-client') && !document.getElementById('portal-client').classList.contains('hidden')) renderClientTripNow(); }, 60000);
}

/* ============================================================
   MAKKAH & MADINAH GUIDE — places to visit, restaurants, hospitals, emergency numbers.
   Everyone: side menu → guide page. Editors (Admin, "schedule", "tripUpdates"): on that page or in the Trip follow-up tab.
   ============================================================ */
const GUIDE_CATS = ['visit', 'restaurant', 'hospital', 'shopping', 'transport'];
const GUIDE_CAT_ICON = { visit: 'landmark', restaurant: 'food', hospital: 'hospital', shopping: 'tag', transport: 'bus', emergency: 'phone' };
const guidePicUrl = (file) => `${API_BASE.replace(/\/api$/, '')}/uploads/guide/${encodeURIComponent(file)}`;

/* ---- The guide page (side menu → Makkah & Madinah guide): filter by city and type, cards with
   the place's photo, logo, description, distance, Directions and Call. ---- */
let gpCity = 'all', gpCat = 'all';
async function openGuidePage(){
  guidePlaces = null; // always the latest places
  guideEditId = null;
  goPortal();
  guidePageOn = true;
  renderPortal();
  window.scrollTo({ top: 0 });
}
async function renderGuidePage(){
  const box = document.getElementById('guidePage');
  if(!box) return;
  const editor = canEditGuide();
  if(!guidePlaces){ box.innerHTML = `<p class="empty-state">…</p>`; await loadGuide(editor); }
  const list = (guidePlaces || []).filter(p => editor || !p.hidden); // hidden places never show to clients
  const emergency = list.filter(p => p.category === 'emergency');
  const inCity = (p) => gpCity === 'all' || p.city === gpCity || p.city === 'both';
  const branchesIn = (p) => (p.branches || []).filter(b => gpCity === 'all' || b.city === gpCity);
  let here = list.filter(p => p.category !== 'emergency' && inCity(p) && (gpCat === 'all' || p.category === gpCat)
    && !(gpCity !== 'all' && p.city === 'both' && (p.branches || []).length && !branchesIn(p).length));
  const nearKm = (p) => { const br = branchesIn(p); const ds = (br.length ? br : [p]).map(kmTo).filter(d => d != null); return ds.length ? Math.min(...ds) : null; };
  if(guideLoc) here = here.map(p => ({ p, d: nearKm(p) })).sort((a, b) => (a.d == null) - (b.d == null) || (a.d || 0) - (b.d || 0)).map(x => x.p);
  const chip = (on, label, click, icon) => `<button type="button" class="gp-chip ${on ? 'is-on' : ''}" aria-pressed="${on}" onclick="${click}">${icon ? ico(icon) : ''}<span>${escapeHtml(label)}</span></button>`;
  const cityLabel = (c) => t(c === 'both' ? 'gd.both' : 'gd.city.' + c);
  const newForm = editor && guideEditId === 'new'
    ? `<div class="gp-formwrap">${guideFormHtml({ city: gpCity === 'all' ? 'makkah' : gpCity, category: gpCat === 'all' ? 'visit' : gpCat, name: {}, about: {} })}</div>` : '';
  box.innerHTML = `
    <div class="gp">
      <p class="gp-lede">${escapeHtml(t('gp.lede'))}</p>
      ${editor ? `<div class="gp-editbar"><button type="button" class="btn btn-primary" onclick="guidePageEdit('new')">${ico('plus')} ${escapeHtml(t('gd.add'))}</button>
        <span class="role-note">${escapeHtml(t('gp.editorNote'))}</span></div>` : ''}
      ${emergency.length ? `<div class="gd-emergency">${emergency.map(p => `<a class="gd-sos" href="tel:${escapeAttr(p.phone || '')}"><b class="mono" dir="ltr">${escapeHtml(p.phone || '')}</b><span>${escapeHtml(gName(p))}</span></a>`).join('')}</div>` : ''}
      <div class="gp-filters">
        <div class="gp-row" role="group" aria-label="${escapeAttr(t('gd.city'))}">${chip(gpCity === 'all', t('gd.allCities'), "gpCity='all'; renderGuidePage()")}${['makkah', 'madinah'].map(c => chip(gpCity === c, t('gd.city.' + c), `gpCity='${c}'; renderGuidePage()`)).join('')}
          <span class="gp-near">${guideLoc ? `<span class="gd-near-on">${ico('pin')} ${escapeHtml(t('gd.sortedNear'))}</span> <button type="button" class="rp-link" onclick="guideNearOff()">${escapeHtml(t('gd.nearOff'))}</button>`
            : `<button type="button" class="btn btn-ghost gd-near" onclick="guideNearMe()">${ico('pin')} ${escapeHtml(t('gd.near'))}</button>`}</span></div>
        <div class="gp-row" role="group" aria-label="${escapeAttr(t('gd.type'))}">${chip(gpCat === 'all', t('gd.allTypes'), "gpCat='all'; renderGuidePage()")}${GUIDE_CATS.map(k => chip(gpCat === k, t('gd.cat.' + k), `gpCat='${k}'; renderGuidePage()`, GUIDE_CAT_ICON[k])).join('')}</div>
        ${guideLocMsg ? `<p class="gd-loc-note">${escapeHtml(guideLocMsg)}</p>` : ''}
      </div>
      ${here.length || newForm ? `<div class="gp-grid">${newForm}${here.map(p => {
        if(editor && guideEditId === p._id) return `<div class="gp-formwrap">${guideFormHtml(p)}</div>`;
        const photos = p.photos || [], br = branchesIn(p), km = guideLoc ? nearKm(p) : null;
        if(photos.length) galleryTrips['g-' + p._id] = { title: gName(p), photos: photos.map(x => ({ ...x, url: guidePicUrl(x.file) })) };
        const cityTag = p.city === 'both' ? (gpCity === 'all' ? cityLabel('both') : cityLabel(gpCity)) : cityLabel(p.city);
        return `<article class="gp-card ${p.hidden ? 'is-hidden' : ''}" data-id="${escapeAttr(p._id)}">
          ${photos.length ? `<button type="button" class="gp-cover" onclick="openTripGallery('g-${p._id}', 0)" aria-label="${escapeAttr(t('ph.view'))}">
              <img src="${escapeAttr(guidePicUrl(photos[0].file))}" alt="" loading="lazy">${photos.length > 1 ? `<span class="gp-more">${ico('camera')} ${escapeHtml(localizeNumber(photos.length))}</span>` : ''}</button>`
            : `<div class="gp-cover is-empty" aria-hidden="true">${ico(GUIDE_CAT_ICON[p.category] || 'map')}</div>`}
          <div class="gp-body">
            <div class="gp-head">
              <span class="gp-logo">${p.logo ? `<img src="${escapeAttr(guidePicUrl(p.logo))}" alt="" loading="lazy">` : ico(GUIDE_CAT_ICON[p.category] || 'map')}</span>
              <div class="gp-name"><h3 dir="auto">${escapeHtml(gName(p))}</h3>
                <span class="gp-tags">${escapeHtml(t('gd.cat.' + p.category))}${sep()}${escapeHtml(cityTag)}${km != null ? sep() + escapeHtml(fmtKm(km)) : ''}</span></div>
            </div>
            ${gAbout(p) ? `<p class="gp-about" dir="auto">${escapeHtml(gAbout(p))}</p>` : ''}
            ${br.length ? `<ul class="gp-branches">${br.map(b => `<li><span dir="auto">${escapeHtml(gBranchLabel(b))}${kmTo(b) != null ? ` <span class="gd-dist">${escapeHtml(fmtKm(kmTo(b)))}</span>` : ''}</span>
                <a class="rp-link" href="${escapeAttr(guideBranchMap(p, b))}" target="_blank" rel="noopener">${ico('pin')} ${escapeHtml(t('gp.directions'))}</a>${b.phone ? ` <a class="rp-link" href="tel:${escapeAttr(b.phone)}">${ico('phone')} ${escapeHtml(t('tn.call'))}</a>` : ''}</li>`).join('')}</ul>`
              : `<div class="gp-acts"><a class="btn btn-primary" href="${escapeAttr(guideMapUrl(p, gpCity === 'all' ? (p.city === 'madinah' ? 'madinah' : 'makkah') : gpCity))}" target="_blank" rel="noopener">${ico('pin')} ${escapeHtml(t('gp.directions'))}</a>
                ${p.phone ? `<a class="btn btn-ghost" href="tel:${escapeAttr(p.phone)}">${ico('phone')} ${escapeHtml(t('tn.call'))}</a>` : ''}</div>`}
            ${editor ? `<div class="gp-edit">${p.hidden ? `<span class="gd-badge gd-badge-off">${escapeHtml(t('gd.hiddenTag'))}</span>` : ''}
              <button type="button" class="small-btn" onclick="guidePageEdit(${jsArg(p._id)})">${ico('pen')} ${escapeHtml(t('admin.edit'))}</button>
              <button type="button" class="small-btn" onclick="guideToggleHidden(${jsArg(p._id)})">${escapeHtml(t(p.hidden ? 'gd.show' : 'gd.hide'))}</button>
              <button type="button" class="tl-del" onclick="guideDelete(${jsArg(p._id)})" title="${escapeAttr(t('admin.remove'))}" aria-label="${escapeAttr(t('admin.remove'))}">×</button></div>` : ''}
          </div></article>`; }).join('')}</div>`
        : `<p class="empty-state">${escapeHtml(t('gp.none'))}</p>`}
    </div>`;
}
const GUIDE_ICON = { visit: '', restaurant: '', hospital: '', shopping: '', transport: '', emergency: '' };
// Who can add and edit places: the Admin, "schedule" and "tripUpdates" (the server checks the same).
const canEditGuide = () => !!session && session.type !== 'client' && (canPower('schedule') || canPower('tripUpdates'));
// Open the editor for one place (or 'new') on the guide page and bring it into view.
async function guidePageEdit(id){
  const card = document.querySelector(`#guidePage .gp-card[data-id="${CSS.escape(id)}"]`);
  const from = card ? card.offsetHeight : 0;
  guideEditId = id;
  await renderGuidePage();
  const f = document.querySelector('#guidePage .gp-formwrap');
  if(!f) return;
  ffGrow(f, from);
  f.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const first = f.querySelector('input[name="nameAr"]'); if(first) first.focus({ preventScroll: true });
}
// Grow an element from a height (the card it replaces, or nothing) to its full height.
function ffGrow(el, fromH){
  if(!el.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const to = el.offsetHeight;
  el.style.overflow = 'hidden';
  el.animate([{ height: (fromH || 0) + 'px', opacity: fromH ? 0.5 : 0 }, { height: to + 'px', opacity: 1 }],
    { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)' }).onfinish = () => { el.style.overflow = ''; };
}
// After a change: redraw where the editor is (the guide page or the Trip follow-up tab).
async function guideRefresh(){
  if(guidePageOn){ await loadGuide(canEditGuide()); return renderGuidePage(); }
  return renderGuideAdmin();
}
let guidePlaces = null, guideCity = 'makkah', guideCat = 'visit';
const gName = (p) => (LANG === 'ar' ? (p.name.ar || p.name.en) : (p.name.en || p.name.ar)) || '';
const gAbout = (p) => (p.about ? (LANG === 'ar' ? (p.about.ar || p.about.en) : (p.about.en || p.about.ar)) : '') || '';
function guideMapUrl(p, city){
  if(p.mapUrl) return p.mapUrl;
  const c = (p.city === 'both' ? city : p.city) === 'madinah' ? 'المدينة المنورة' : 'مكة المكرمة';
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent((p.name.ar || p.name.en) + ' ' + c);
}
async function loadGuide(all){
  try{ guidePlaces = await apiFetch('/guide' + (all ? '?all=1' : '')); }catch(e){ guidePlaces = guidePlaces || []; }
  return guidePlaces;
}
// Client: city switch, type chips, the places with Map / Call buttons; emergency numbers always on top.
function guideClientHtml(){
  const list = guidePlaces || [];
  if(!list.length) return '';
  const emergency = list.filter(p => p.category === 'emergency');
  // A place of both cities that has branches shows only where it has a branch.
  const branchesHere = (p) => (p.branches || []).filter(b => b.city === guideCity);
  let here = list.filter(p => p.category === guideCat && (p.city === guideCity || p.city === 'both')
    && !(p.city === 'both' && (p.branches || []).length && !branchesHere(p).length));
  // "Nearest to me": the nearest first (a place = its nearest branch in this city); places without a location last.
  const nearKm = (p) => { const br = branchesHere(p); const ds = (br.length ? br : [p]).map(kmTo).filter(d => d != null); return ds.length ? Math.min(...ds) : null; };
  if(guideLoc) here = here.map(p => ({ p, d: nearKm(p) })).sort((a, b) => (a.d == null) - (b.d == null) || (a.d || 0) - (b.d || 0)).map(x => x.p);
  return `
    <div class="gd" id="clientGuide">
      <div class="gd-top"><h4 class="gd-title">${ico('map')} ${escapeHtml(t('gd.title'))}</h4>
        ${guideLoc ? `<span class="gd-near-on">${ico('pin')} ${escapeHtml(t('gd.sortedNear'))} <button type="button" class="rp-link" onclick="guideNearOff()">${escapeHtml(t('gd.nearOff'))}</button></span>`
          : `<button type="button" class="btn gd-near" onclick="guideNearMe()">${ico('pin')} ${escapeHtml(t('gd.near'))}</button>`}</div>
      ${guideLocMsg ? `<p class="gd-loc-note">${escapeHtml(guideLocMsg)}</p>` : ''}
      ${emergency.length ? `<div class="gd-emergency">${emergency.map(p => `<a class="gd-sos" href="tel:${escapeAttr(p.phone || '')}"><b class="mono">${escapeHtml(p.phone || '')}</b><span>${escapeHtml(gName(p))}</span></a>`).join('')}</div>` : ''}
      <div class="gd-cities" role="tablist">${['makkah', 'madinah'].map(c => `<button type="button" role="tab" class="gd-city ${c === guideCity ? 'is-on' : ''}" onclick="guideCity='${c}'; guideRedraw()">${escapeHtml(t('gd.city.' + c))}</button>`).join('')}</div>
      <div class="gd-cats">${GUIDE_CATS.map(k => `<button type="button" class="gd-cat ${k === guideCat ? 'is-on' : ''}" onclick="guideCat='${k}'; guideRedraw()">${GUIDE_ICON[k]} ${escapeHtml(t('gd.cat.' + k))}</button>`).join('')}</div>
      ${here.length ? `<ul class="gd-list">${here.map(p => { const br = branchesHere(p); return `<li class="gd-item ${br.length ? 'has-branches' : ''}">
          <div class="gd-info"><b dir="auto">${escapeHtml(gName(p))}</b>${gAbout(p) ? `<span dir="auto">${escapeHtml(gAbout(p))}</span>` : ''}
            ${guideLoc && nearKm(p) != null ? `<span class="gd-dist">${ico('pin')} ${escapeHtml(fmtKm(nearKm(p)))}</span>` : ''}
            ${br.length ? `<span class="gd-count">${escapeHtml(tn('gd.branchesN', (br.length)))}</span>` : ''}</div>
          ${br.length ? '' : `<div class="gd-acts"><a class="btn btn-ghost" href="${escapeAttr(guideMapUrl(p, guideCity))}" target="_blank" rel="noopener">${ico('pin')} ${escapeHtml(t('gd.map'))}</a>
            ${p.phone ? `<a class="btn btn-ghost" href="tel:${escapeAttr(p.phone)}">${ico('phone')} ${escapeHtml(t('tn.call'))}</a>` : ''}</div>`}
          ${br.length ? `<ul class="gd-branches">${(guideLoc ? [...br].sort((a, b) => (kmTo(a) == null) - (kmTo(b) == null) || (kmTo(a) || 0) - (kmTo(b) || 0)) : br).map(b => `<li><span dir="auto">${escapeHtml(gBranchLabel(b))}${kmTo(b) != null ? ` <span class="gd-dist">${ico('pin')} ${escapeHtml(fmtKm(kmTo(b)))}</span>` : ''}</span>
            <span class="gd-acts"><a class="btn btn-ghost" href="${escapeAttr(guideBranchMap(p, b))}" target="_blank" rel="noopener">${ico('pin')} ${escapeHtml(t('gd.map'))}</a>
              ${b.phone || p.phone ? `<a class="btn btn-ghost" href="tel:${escapeAttr(b.phone || p.phone)}">${ico('phone')} ${escapeHtml(t('tn.call'))}</a>` : ''}</span></li>`).join('')}</ul>` : ''}
        </li>`; }).join('')}</ul>`
        : `<p class="cd-meta">${escapeHtml(t('gd.none'))}</p>`}
    </div>`;
}
const gBranchLabel = (b) => (LANG === 'ar' ? (b.label.ar || b.label.en) : (b.label.en || b.label.ar)) || '';
// A branch's own map link, else a Google Maps search for "<place> <branch> <city>".
function guideBranchMap(p, b){
  if(b.mapUrl) return b.mapUrl;
  const c = b.city === 'madinah' ? 'المدينة المنورة' : 'مكة المكرمة';
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([(p.name.ar || p.name.en), (b.label.ar || b.label.en), c].join(' '));
}
function guideRedraw(){
  const el = document.getElementById('clientGuide');
  if(el) el.outerHTML = guideClientHtml();
  if(guidePageOn) renderGuidePage();
}

// ---- editors (Trip follow-up tab) ----
let guideEditId = null, guideAdminCity = '', guideAdminCat = '';
async function renderGuideAdmin(){
  const box = document.getElementById('guideAdmin');
  if(!box) return;
  await loadGuide(true);
  const list = (guidePlaces || []).filter(p => (!guideAdminCity || p.city === guideAdminCity) && (!guideAdminCat || p.category === guideAdminCat));
  const cityName = (c) => t(c === 'both' ? 'gd.both' : 'gd.city.' + c);
  box.innerHTML = `
    <div class="gd-admin-bar">
      <select onchange="guideAdminCity=this.value; renderGuideAdmin()"><option value="">${escapeHtml(t('gd.allCities'))}</option>${['makkah', 'madinah', 'both'].map(c => `<option value="${c}" ${c === guideAdminCity ? 'selected' : ''}>${escapeHtml(cityName(c))}</option>`).join('')}</select>
      <select onchange="guideAdminCat=this.value; renderGuideAdmin()"><option value="">${escapeHtml(t('gd.allTypes'))}</option>${[...GUIDE_CATS, 'emergency'].map(k => `<option value="${k}" ${k === guideAdminCat ? 'selected' : ''}>${GUIDE_ICON[k]} ${escapeHtml(t('gd.cat.' + k))}</option>`).join('')}</select>
      <button type="button" class="btn btn-primary" onclick="guideEditId='new'; renderGuideAdmin()">+ ${escapeHtml(t('gd.add'))}</button>
    </div>
    ${guideEditId === 'new' ? guideFormHtml({ city: guideAdminCity || 'makkah', category: guideAdminCat || 'visit', name: {}, about: {} }) : ''}
    <ul class="gd-admin-list">${list.map(p => guideEditId === p._id ? `<li>${guideFormHtml(p)}</li>` : `
      <li class="gd-admin-item ${p.hidden ? 'is-hidden' : ''}" data-id="${escapeAttr(p._id)}">
        <span class="gd-badge">${GUIDE_ICON[p.category]} ${escapeHtml(t('gd.cat.' + p.category))}</span><span class="gd-badge gd-badge-city">${escapeHtml(cityName(p.city))}</span>
        <div class="gd-info"><b dir="auto">${escapeHtml(p.name.ar || p.name.en)}</b>${p.name.en && p.name.ar ? `<span class="ct-muted">${escapeHtml(p.name.en)}</span>` : ''}${p.phone ? `<span class="mono ct-muted" dir="ltr">${escapeHtml(p.phone)}</span>` : ''}</div>
        ${p.category === 'emergency' ? '' : hasAt(p) || (p.branches || []).some(hasAt) ? `<span class="gd-badge gd-badge-loc" title="${escapeAttr(coordText(p))}">${ico('pin')} ${escapeHtml(t('gd.hasLoc'))}</span>` : `<span class="gd-badge gd-badge-off">${ico('alert')} ${escapeHtml(t('gd.noLoc'))}</span>`}
        ${(p.branches || []).length ? `<span class="gd-badge">${ico('building')} ${escapeHtml(tn('gd.branchesN', (p.branches.length)))}</span>` : ''}
        ${p.hidden ? `<span class="gd-badge gd-badge-off">${escapeHtml(t('gd.hiddenTag'))}</span>` : ''}
        <span class="gd-admin-acts">
          <button type="button" class="small-btn" onclick="guideEditId=${jsArg(p._id)}; renderGuideAdmin()">${ico('pen')} ${escapeHtml(t('admin.edit'))}</button>
          <button type="button" class="small-btn" onclick="guideToggleHidden(${jsArg(p._id)})">${escapeHtml(t(p.hidden ? 'gd.show' : 'gd.hide'))}</button>
          <button type="button" class="tl-del" onclick="guideDelete(${jsArg(p._id)})" title="${escapeAttr(t('admin.remove'))}">×</button>
        </span></li>`).join('') || `<li class="cd-meta">${escapeHtml(t('gd.none'))}</li>`}</ul>`;
}
function guideFormHtml(p){
  const opt = (v, cur, label) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${escapeHtml(label)}</option>`;
  return `<form class="gd-form" onsubmit="return guideSave(event, ${jsArg(p._id || '')})">
    <div class="form-grid">
      <div class="field"><label>${escapeHtml(t('gd.city'))}</label><select name="city">${['makkah', 'madinah', 'both'].map(c => opt(c, p.city, t(c === 'both' ? 'gd.both' : 'gd.city.' + c))).join('')}</select></div>
      <div class="field"><label>${escapeHtml(t('gd.type'))}</label><select name="category">${[...GUIDE_CATS, 'emergency'].map(k => opt(k, p.category, GUIDE_ICON[k] + ' ' + t('gd.cat.' + k))).join('')}</select></div>
      <div class="field"><label>${escapeHtml(t('gd.nameAr'))}</label><input name="nameAr" dir="rtl" maxlength="120" value="${escapeAttr(p.name.ar || '')}"></div>
      <div class="field"><label>${escapeHtml(t('gd.nameEn'))}</label><input name="nameEn" dir="ltr" maxlength="120" value="${escapeAttr(p.name.en || '')}"></div>
      <div class="field"><label>${escapeHtml(t('gd.aboutAr'))}</label><input name="aboutAr" dir="rtl" maxlength="400" value="${escapeAttr((p.about || {}).ar || '')}"></div>
      <div class="field"><label>${escapeHtml(t('gd.aboutEn'))}</label><input name="aboutEn" dir="ltr" maxlength="400" value="${escapeAttr((p.about || {}).en || '')}"></div>
      <div class="field"><label>${escapeHtml(t('gd.phone'))}</label><input name="phone" dir="ltr" maxlength="30" value="${escapeAttr(p.phone || '')}"></div>
      <div class="field"><label>${escapeHtml(t('gd.mapUrl'))}</label><input name="mapUrl" dir="ltr" maxlength="500" placeholder="https://maps.app.goo.gl/…" value="${escapeAttr(p.mapUrl || '')}"><div class="role-note">${escapeHtml(t('gd.mapHint'))}</div></div>
    </div>
    <div class="field gd-loc"><label>${ico('pin')} ${escapeHtml(t('gd.loc'))}</label>
      <div class="gd-loc-row"><input name="coords" dir="ltr" maxlength="60" placeholder="21.4225, 39.8262" value="${escapeAttr(coordText(p))}">
        <button type="button" class="small-btn" onclick="guideCoordsHere(this)">${ico('pin')} ${escapeHtml(t('gd.locHereBtn'))}</button>
        <button type="button" class="small-btn" onclick="guideCoordsFromLink(this)">${ico('link')} ${escapeHtml(t('gd.locLinkBtn'))}</button></div>
      <div class="role-note">${escapeHtml(t('gd.locHint'))} <span class="gd-loc-msg"></span></div></div>
    <div class="gd-br-box">
      <b>${ico('building')} ${escapeHtml(t('gd.branches'))}</b> <span class="role-note">${escapeHtml(t('gd.branchesHint'))}</span>
      <div class="gd-br-rows">${(p.branches || []).map(guideBranchRow).join('')}</div>
      <button type="button" class="small-btn" onclick="this.previousElementSibling.insertAdjacentHTML('beforeend', guideBranchRow({ city: this.closest('form').city.value === 'madinah' ? 'madinah' : 'makkah', label: {} }))">+ ${escapeHtml(t('gd.addBranch'))}</button>
    </div>
    ${guideMediaHtml(p)}
    <div class="ct-form-actions"><button type="submit" class="btn btn-primary">${escapeHtml(t('da.save'))}</button>
      <button type="button" class="btn btn-ghost" onclick="guideEditId=null; guideRefresh()">${escapeHtml(t('ct.cancelEdit'))}</button><span class="da-msg"></span></div>
  </form>`;
}
// The logo and photos of a place (only once the place is saved: they belong to it).
function guideMediaHtml(p){
  if(!p._id) return `<p class="role-note gd-media-note">${ico('camera')} ${escapeHtml(t('gp.saveFirst'))}</p>`;
  const id = jsArg(p._id);
  return `<div class="gd-media">
    <div class="gd-media-col"><b>${escapeHtml(t('gp.logo'))}</b>
      <div class="gd-logo-row"><span class="gp-logo gd-logo-prev">${p.logo ? `<img src="${escapeAttr(guidePicUrl(p.logo))}" alt="">` : ico(GUIDE_CAT_ICON[p.category] || 'map')}</span>
        <label class="small-btn gd-up">${ico('camera')} ${escapeHtml(t(p.logo ? 'gp.changeLogo' : 'gp.addLogo'))}<input type="file" accept="image/jpeg,image/png,image/webp" onchange="guideUpload(${id}, 'logo', this)"></label>
        ${p.logo ? `<button type="button" class="small-btn danger" onclick="guideRemovePic(${id}, 'logo')">${escapeHtml(t('admin.remove'))}</button>` : ''}</div></div>
    <div class="gd-media-col"><b>${escapeHtml(t('gp.photos'))}</b> <span class="role-note">${escapeHtml(t('gp.photosHint'))}</span>
      <div class="gd-thumbs">${(p.photos || []).map(x => `<span class="gd-thumb"><img src="${escapeAttr(guidePicUrl(x.file))}" alt="">
          <button type="button" class="tl-del" onclick="guideRemovePic(${id}, ${jsArg(x._id)})" title="${escapeAttr(t('admin.remove'))}" aria-label="${escapeAttr(t('admin.remove'))}">×</button></span>`).join('')}
        ${(p.photos || []).length < 10 ? `<label class="gd-thumb gd-thumb-add">${ico('plus')}<span>${escapeHtml(t('gp.addPhoto'))}</span><input type="file" accept="image/jpeg,image/png,image/webp" multiple onchange="guideUpload(${id}, 'photos', this)"></label>` : ''}</div></div>
    <span class="da-msg gd-media-msg"></span></div>`;
}
async function guideUpload(id, kind, input){
  const files = [...(input.files || [])];
  const msg = input.closest('.gd-media').querySelector('.gd-media-msg');
  msg.textContent = t('gp.uploading'); msg.className = 'da-msg gd-media-msg';
  try{
    for(const f of (kind === 'logo' ? files.slice(0, 1) : files)){
      const fd = new FormData(); fd.append('file', f);
      await apiFetch('/guide/' + encodeURIComponent(id) + (kind === 'logo' ? '/logo' : '/photos'), { method: kind === 'logo' ? 'PUT' : 'POST', body: fd });
    }
    guideEditId = id; await guideRefresh();
  }catch(err){ msg.textContent = err.message; msg.className = 'da-msg gd-media-msg is-error'; }
}
async function guideRemovePic(id, what){
  if(!await ffConfirm(t('gp.removeConfirm'))) return;
  try{ await apiFetch('/guide/' + encodeURIComponent(id) + (what === 'logo' ? '/logo' : '/photos/' + encodeURIComponent(what)), { method: 'DELETE' }); }
  catch(err){ alert(err.message); return; }
  guideEditId = id; guideRefresh();
}
async function guideSave(e, id){
  e.preventDefault();
  const f = e.target, msg = f.querySelector('.da-msg');
  const cur = id ? (guidePlaces || []).find(p => p._id === id) : null;
  const body = { city: f.city.value, category: f.category.value, name: { ar: f.nameAr.value, en: f.nameEn.value }, about: { ar: f.aboutAr.value, en: f.aboutEn.value },
    phone: f.phone.value, mapUrl: f.mapUrl.value, hidden: !!(cur && cur.hidden),
    branches: [...f.querySelectorAll('.gd-br')].map(r => { const at = parseCoordText(r.querySelector('.gb-coords').value);
      return { label: { ar: r.querySelector('.gb-ar').value, en: r.querySelector('.gb-en').value }, city: r.querySelector('.gb-city').value,
        phone: r.querySelector('.gb-phone').value, mapUrl: r.querySelector('.gb-map').value, lat: at ? at.lat : '', lng: at ? at.lng : '' }; }) };
  const at = parseCoordText(f.coords.value);
  if(f.coords.value.trim() && !at){ msg.textContent = t('gd.badLoc'); msg.className = 'da-msg is-error'; return false; }
  body.lat = at ? at.lat : ''; body.lng = at ? at.lng : '';
  try{
    const saved = await apiFetch('/guide' + (id ? '/' + encodeURIComponent(id) : ''), { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) });
    guideEditId = !id && saved && saved._id ? saved._id : null;
    await guideRefresh();
    if(guideEditId){ const m = document.querySelector('.gd-media'); if(m) m.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    else if(id){ const c = document.querySelector(`.gp-card[data-id="${CSS.escape(id)}"], .gd-admin-item[data-id="${CSS.escape(id)}"]`); if(c) ffPulseEl(c); }
  }catch(err){ msg.textContent = err.message; msg.className = 'da-msg is-error'; }
  return false;
}
async function guideToggleHidden(id){
  const p = (guidePlaces || []).find(x => x._id === id); if(!p) return;
  try{ await apiFetch('/guide/' + encodeURIComponent(id), { method: 'PUT', body: JSON.stringify({ ...p, hidden: !p.hidden }) }); }catch(err){ alert(err.message); }
  guideRefresh();
}
async function guideDelete(id){
  if(!await ffConfirm(t('gd.deleteConfirm'))) return;
  try{ await apiFetch('/guide/' + encodeURIComponent(id), { method: 'DELETE' }); }catch(err){ alert(err.message); }
  if(guideEditId === id) guideEditId = null;
  guideRefresh();
}

// One branch row in the guide editor: name (Arabic / English), city, phone, map link.
function guideBranchRow(b){
  b = b || {}; const l = b.label || {};
  return `<div class="gd-br">
    <input class="gb-ar" dir="rtl" maxlength="120" placeholder="${escapeAttr(t('gd.brAr'))}" value="${escapeAttr(l.ar || '')}">
    <input class="gb-en" dir="ltr" maxlength="120" placeholder="${escapeAttr(t('gd.brEn'))}" value="${escapeAttr(l.en || '')}">
    <select class="gb-city">${['makkah', 'madinah'].map(c => `<option value="${c}" ${c === (b.city || 'makkah') ? 'selected' : ''}>${escapeHtml(t('gd.city.' + c))}</option>`).join('')}</select>
    <input class="gb-phone" dir="ltr" maxlength="30" placeholder="${escapeAttr(t('gd.phone'))}" value="${escapeAttr(b.phone || '')}">
    <input class="gb-map" dir="ltr" maxlength="500" placeholder="${escapeAttr(t('gd.mapUrl'))}" value="${escapeAttr(b.mapUrl || '')}">
    <input class="gb-coords" dir="ltr" maxlength="60" placeholder="${escapeAttr(t('gd.locShort'))}" value="${escapeAttr(coordText(b))}">
    <button type="button" class="tl-del" onclick="this.closest('.gd-br').remove()" title="${escapeAttr(t('admin.remove'))}">×</button></div>`;
}

/* ---------- Guide: "Nearest to me" (the client's location) and locations in the editor ---------- */
let guideLoc = null, guideLocMsg = '';
const CITY_CENTER = { makkah: { lat: 21.4225, lng: 39.8262 }, madinah: { lat: 24.4672, lng: 39.6111 } };
// Distance in km between two points on Earth.
function kmBetween(a, b){
  const R = 6371, r = (x) => x * Math.PI / 180;
  const dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const hasAt = (x) => x && typeof x.lat === 'number' && typeof x.lng === 'number';
const kmTo = (x) => (guideLoc && hasAt(x) ? kmBetween(guideLoc, x) : null);
function fmtKm(km){
  if(km == null) return '';
  if(km < 1) return t('gd.m').replace('{n}', localizeNumber(Math.max(10, Math.round(km * 1000 / 10) * 10)));
  return t('gd.km').replace('{n}', (km < 10 ? km.toFixed(1) : String(Math.round(km))).replace(/\d/g, d => localizeNumber(d)).replace('.', LANG === 'ar' ? '٫' : '.'));
}
function guideNearMe(){
  guideLocMsg = '';
  if(!('geolocation' in navigator)){ guideLocMsg = t('gd.locFail'); guideRedraw(); return; }
  if(!window.isSecureContext && !IS_NATIVE){ guideLocMsg = t('gd.needHttps'); guideRedraw(); return; }
  guideLocMsg = t('gd.locating'); guideRedraw();
  navigator.geolocation.getCurrentPosition((pos) => {
    guideLoc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    guideLocMsg = '';
    // In (or near) Makkah or Madinah: show that city.
    const dMk = kmBetween(guideLoc, CITY_CENTER.makkah), dMd = kmBetween(guideLoc, CITY_CENTER.madinah);
    if(Math.min(dMk, dMd) < 100) guideCity = dMk < dMd ? 'makkah' : 'madinah';
    guideRedraw();
  }, (err) => {
    guideLocMsg = t(err && err.code === 1 ? 'gd.locDenied' : 'gd.locFail');
    guideRedraw();
  }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
}
function guideNearOff(){ guideLoc = null; guideLocMsg = ''; guideRedraw(); }

// Editor: "21.4225, 39.8262" (also with Arabic digits or an Arabic comma) → { lat, lng } / null.
function parseCoordText(v){
  const s = String(v || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.').replace(/،/g, ',');
  const m = s.match(/(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)/);
  if(!m) return null;
  const lat = Number(m[1]), lng = Number(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}
const coordText = (x) => hasAt(x) ? `${x.lat}, ${x.lng}` : '';
function guideCoordsHere(btn){
  const input = btn.closest('.gd-loc').querySelector('[name="coords"]'), msg = btn.closest('.gd-loc').querySelector('.gd-loc-msg');
  if(!('geolocation' in navigator) || (!window.isSecureContext && !IS_NATIVE)){ msg.textContent = t('gd.needHttps'); return; }
  msg.textContent = t('gd.locating');
  navigator.geolocation.getCurrentPosition((pos) => {
    input.value = `${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`;
    msg.textContent = '✓ ' + t('gd.locHere');
  }, (err) => { msg.textContent = t(err && err.code === 1 ? 'gd.locDenied' : 'gd.locFail'); }, { enableHighAccuracy: true, timeout: 15000 });
}
async function guideCoordsFromLink(btn){
  const form = btn.closest('form'), input = btn.closest('.gd-loc').querySelector('[name="coords"]'), msg = btn.closest('.gd-loc').querySelector('.gd-loc-msg');
  const url = form.mapUrl.value.trim();
  if(!url){ msg.textContent = t('gd.pasteLinkFirst'); return; }
  msg.textContent = '…';
  try{
    const at = await apiFetch('/guide/locate', { method: 'POST', body: JSON.stringify({ url }) });
    input.value = `${at.lat}, ${at.lng}`;
    msg.textContent = '✓ ' + t('gd.locFromLink');
  }catch(err){ msg.textContent = err.message; }
}
