// Talking to the server (contract: docs/designs/frontend-rebuild.md 7.2, same rules as the first site).
import { IS_NATIVE, getToken, getUser, setAuth, clearAuth } from './session.js';

// On this computer or the office network the server is port 5000; in the phone app, FF_APP_SERVER.
const host = location.hostname || 'localhost';
const LOCAL = /^(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(host);
export const API_BASE = IS_NATIVE ? String(window.FF_APP_SERVER || 'https://fourferrets.net').replace(/\/+$/, '') + '/api'
  : (LOCAL || ['3000', '3001'].includes(location.port) || location.protocol === 'file:') ? `http://${host}:5000/api`
  : location.origin + '/api';
export const FILES_BASE = API_BASE.replace(/\/api$/, '');

/** GET/POST/PUT/PATCH/DELETE to /api. Returns the JSON answer; throws an Error with .status/.data/.field. */
/** The address of an uploaded public picture: uploadUrl('trips', 'abc.jpg'). */
export const uploadUrl = (area, file) => `${FILES_BASE}/uploads/${area}/${encodeURIComponent(file)}`;

export async function api(path, { method = 'GET', body, headers = {} } = {}) {
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  const h = { ...headers };
  if (body != null && !isForm) h['Content-Type'] = 'application/json';
  // "From our own site": the server refuses changes sent with the login cookie without it (CSRF guard).
  if (!/^(GET|HEAD)$/i.test(method)) h['X-FF-Request'] = '1';
  const tk = getToken();
  if (tk) h.Authorization = 'Bearer ' + tk;

  let res;
  try {
    res = await fetch(API_BASE + path, { method, headers: h, credentials: 'include',
      body: body == null ? undefined : isForm ? body : JSON.stringify(body) });
  } catch (e) {
    throw Object.assign(new Error(window.t ? window.t('api.offline') : 'Could not reach the server.'), { status: 0 });
  }
  let data = null;
  try { data = await res.json(); } catch (e) { /* no body */ }

  if (res.status === 401 && getUser()) {
    clearAuth();
    window.dispatchEvent(new CustomEvent('ff:loggedout', { detail: data || {} })); // off-hours text, go to login
  }
  if (res.status === 403 && data && data.mustChangeLogin) {
    const u = getUser();
    if (u && !u.mustChangeLogin) setAuth(tk, { ...u, mustChangeLogin: true });
    window.dispatchEvent(new CustomEvent('ff:mustChangeLogin'));
  }
  if (!res.ok) {
    const err = new Error((data && data.error) || `Request failed (${res.status})`);
    Object.assign(err, { status: res.status, data, field: data && data.field, index: data && data.index });
    throw err;
  }
  return data;
}

/** A login saved by the older site (token in the browser) moves to the secure cookie once. Not in the app. */
export async function moveLegacyToken() {
  const tk = getToken();
  if (IS_NATIVE || !tk) return;
  try {
    const r = await fetch(API_BASE + '/auth/session', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'text/plain' }, body: tk });
    if (r.ok || r.status === 401) localStorage.removeItem('ff_token');
    if (r.status === 401) clearAuth();
  } catch (e) { /* try again next visit */ }
}
