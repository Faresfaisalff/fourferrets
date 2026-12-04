// Who is logged in. The login itself is a secure cookie the browser keeps (the page can't read it);
// the page keeps only the profile in ff_user (exactly the server's publicUser() shape, shared with the staff
// site). The phone app can't use cookies, so it keeps the login token in ff_token.

export const IS_NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
/** The staff dashboard's address. Inside the phone app a folder address (/staff/) loads the site's own start
 *  page instead of the dashboard, so the app names the file. */
/** An iPhone or iPad (iPads say "Mac" but have a touch screen). */
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
/** The site was added to the home screen and opened from there. */
export const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
/** A phone-app feature (StatusBar, App, FFPrint...), or null on the website. */
export const plugin = (name) => (IS_NATIVE && window.Capacitor.Plugins ? window.Capacitor.Plugins[name] : null);
export const STAFF_HOME = IS_NATIVE ? '/staff/index.html' : '/staff/';

export function getUser() {
  try { return JSON.parse(localStorage.getItem('ff_user') || 'null'); } catch (e) { return null; }
}
export function getToken() {
  try { return localStorage.getItem('ff_token'); } catch (e) { return null; }
}
/** After a login: keep the profile (and the token only in the app). */
export function setAuth(token, user) {
  try {
    if (IS_NATIVE && token) localStorage.setItem('ff_token', token); else localStorage.removeItem('ff_token');
    localStorage.setItem('ff_user', JSON.stringify(user));
  } catch (e) { /* storage blocked: the cookie still works for this visit */ }
  window.dispatchEvent(new CustomEvent('ff:session'));
}
export function clearAuth() {
  try { localStorage.removeItem('ff_token'); localStorage.removeItem('ff_user'); } catch (e) { /* ignore */ }
  window.dispatchEvent(new CustomEvent('ff:session'));
}
export const isClient = (u = getUser()) => !!u && u.role === 'client';
export const isStaff = (u = getUser()) => !!u && u.role !== 'client';
