// Logging in and out, the staff hand-off, and who may open the account pages
// (docs/designs/frontend-rebuild.md 7.2 and 7.4).
import { api, API_BASE } from './api.js';
import { tr } from './i18n.js';
import { getUser, getToken, setAuth, clearAuth, isStaff, STAFF_HOME } from './session.js';

/** After a login answer: keep the profile, then go where this person belongs. */
export function afterLogin(data, next) {
  setAuth(data.token, data.user);
  if (isStaff(data.user)) return toStaff();
  if (data.user.mustChangeLogin) { location.hash = '#/first-login'; return; }
  // back to the page that asked for the login (only our own pages: no outside addresses)
  location.hash = next && /^\/(account|hajj|guide)(\/|$|\?)/.test(next) ? '#' + next : '#/account';
}

/** Staff work in the staff portal (/staff/): it opens on the dashboard because ff_view says so. */
export function toStaff() {
  try { sessionStorage.setItem('ff_view', JSON.stringify({ v: 'portal' })); } catch (e) { /* ignore */ }
  location.href = STAFF_HOME;
}

export const login = (username, password) => api('/auth/login', { method: 'POST', body: { username, password } });

/** Log out: this device stops getting notifications first, then the login cookie is removed. */
export async function logout() {
  const headers = { 'Content-Type': 'application/json', 'X-FF-Request': '1' };
  const tk = getToken();
  if (tk) headers.Authorization = 'Bearer ' + tk;
  try {
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
    const sub = reg && reg.pushManager ? await reg.pushManager.getSubscription() : null;
    if (sub) {
      await fetch(API_BASE + '/push/unsubscribe', { method: 'POST', credentials: 'include', headers, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
      sub.unsubscribe().catch(() => {});
    }
  } catch (e) { /* no notifications on this device */ }
  await fetch(API_BASE + '/auth/logout', { method: 'POST', credentials: 'include', headers }).catch(() => {});
  clearAuth();
  location.hash = '#/';
}

/** Log out on every device: the server ends all of this account's logins and notifications, then this
 *  browser is logged out like a normal logout. msg: where to show an error. */
export async function logoutAll(msg) {
  if (!confirm(tr('la.confirm'))) return;
  try { await api('/me/logout-all', { method: 'POST' }); }
  catch (e) { if (msg) { msg.className = 'form-msg is-error'; msg.textContent = e.message; } return; }
  await logout(); // this device too: notifications off, cookie gone
  location.href = '/'; // the home page (also from the staff site)
}

/** For account pages: true when a client may see it; otherwise sends the person to the right place. */
export function clientOnly(path) {
  const u = getUser();
  if (!u) { location.replace('#/login?next=' + encodeURIComponent(path)); return false; }
  if (isStaff(u)) { toStaff(); return false; }
  if (u.mustChangeLogin && path !== '/first-login') { location.replace('#/first-login'); return false; }
  return true;
}

/** The password rule the server uses (8+ characters, upper and lower case, a number, a symbol). */
export const strongPassword = (pw) => /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(pw || '');

/** "Your working hours are 9:00 AM to 5:00 PM..." for a staff login outside them. */
export function offHoursText(wh, t, lang) {
  if (!wh || !wh.from) return t('wh.offPlain');
  const hm = (v) => { const [h, m] = String(v).split(':').map(Number); return new Date(2000, 0, 1, h, m).toLocaleTimeString(lang === 'ar' ? 'ar-EG' : 'en-US', { hour: 'numeric', minute: '2-digit' }); };
  return t('wh.off').replace('{from}', hm(wh.from)).replace('{to}', hm(wh.to));
}
