// Log in, sign up, forgot password, reset password (email link), first login with a temporary username.
// Routes: #/login, #/signup, #/forgot, #/reset?t=<token>, #/first-login (inventory 5.2, item 12).
import { html, render, raw, $, $$ } from '../core/html.js';
import { tr, lang } from '../core/i18n.js';
import { api } from '../core/api.js';
import { getUser, setAuth, isStaff, getToken } from '../core/session.js';
import { afterLogin, login, toStaff, strongPassword, offHoursText } from '../core/auth.js';
import { shake, openPanel } from '../motion/motion.js';

const MODE = { '/login': 'login', '/signup': 'signup', '/forgot': 'forgot', '/reset': 'reset', '/first-login': 'first' };
let offHoursMsg = '';
// Logged out by the server (outside working hours, account stopped ...): shown on the login page.
window.addEventListener('ff:loggedout', (e) => {
  const d = e.detail || {};
  offHoursMsg = d.offHours ? offHoursText(d.workHours, tr, lang()) : (d.error || '');
  if (!location.hash.startsWith('#/login')) location.hash = '#/login';
});
window.addEventListener('ff:mustChangeLogin', () => { if (location.hash !== '#/first-login') location.hash = '#/first-login'; });

const field = (id, label, attrs, hint) => html`<div class="field"><label for="${id}">${label}</label><input id="${id}" ${attrs}>${hint ? html`<span class="hint">${hint}</span>` : ''}</div>`;
const msgBox = () => html`<p class="form-msg" role="alert" data-msg></p>`;

function side() {
  return html`<aside class="auth-side">
    <img src="assets/hero-makkah-720.webp" alt="" loading="lazy" decoding="async">
    <div class="journey" aria-hidden="true"><span class="journey-line"></span></div>
    <h2>${tr('nx.auth.sideTitle')}</h2><p>${tr('nx.auth.sideText')}</p>
  </aside>`;
}
const tabs = (mode) => html`<nav class="auth-tabs" aria-label="${tr('portal.defaultTitle')}">
  <a href="#/login" ${mode === 'login' ? html`aria-current="page"` : ''}>${tr('portal.loginTab')}</a>
  <a href="#/signup" ${mode === 'signup' ? html`aria-current="page"` : ''}>${tr('portal.signupTab')}</a></nav>`;

function form(mode, query) {
  if (mode === 'login') return html`
    ${tabs(mode)}
    <div><h1>${tr('portal.welcome')}</h1><p class="sub">${tr('nx.auth.loginSub')}</p></div>
    ${offHoursMsg ? html`<p class="notice notice--error">${offHoursMsg}</p>` : ''}
    <form class="auth-form" data-form="login" novalidate data-testid="login-form">
      ${field('liUser', tr('portal.username'), raw`name="username" dir="ltr" autocomplete="username" autocapitalize="none" required`)}
      ${field('liPass', tr('portal.password'), raw`name="password" type="password" autocomplete="current-password" required`)}
      <button type="submit" class="btn btn--primary btn--block">${tr('portal.loginBtn')}</button>${msgBox()}
    </form>
    <div class="auth-links"><a href="#/forgot">${tr('fp.link')}</a><a href="#/signup">${tr('portal.signupTab')}</a></div>`;
  if (mode === 'signup') return html`
    ${tabs(mode)}
    <div><h1>${tr('portal.signupTab')}</h1><p class="sub">${tr('nx.auth.signupSub')}</p></div>
    <form class="auth-form" data-form="signup" novalidate>
      ${field('suName', tr('portal.fullname'), raw`name="name" autocomplete="name" maxlength="120" required`)}
      ${field('suUser', tr('portal.username'), raw`name="username" dir="ltr" autocomplete="username" autocapitalize="none" maxlength="30" required`, tr('fl.usernameHint'))}
      ${field('suPass', tr('portal.password'), raw`name="password" type="password" autocomplete="new-password" required`, tr('portal.passwordHint'))}
      <div class="form-grid">
        ${field('suEmail', tr('portal.email'), raw`name="email" type="email" dir="ltr" autocomplete="email" maxlength="200" required`)}
        ${field('suPhone', tr('portal.phone'), raw`name="phone" type="tel" dir="ltr" autocomplete="tel" maxlength="40" required`)}
      </div>
      ${field('suAddr', tr('portal.address'), raw`name="address" autocomplete="street-address" maxlength="300" required`)}
      <p class="hint">${tr('portal.clientOnlyNote')}</p>
      <button type="submit" class="btn btn--primary btn--block">${tr('portal.signupBtn')}</button>${msgBox()}
    </form>`;
  if (mode === 'forgot') return html`
    <div><h1>${tr('fp.title')}</h1><p class="sub">${tr('fp.hint')}</p></div>
    <form class="auth-form" data-form="forgot" novalidate>
      ${field('fpEmail', tr('portal.email'), raw`name="email" type="email" dir="ltr" autocomplete="email" required`)}
      <button type="submit" class="btn btn--primary btn--block">${tr('fp.send')}</button>${msgBox()}
    </form>
    <div class="auth-links"><a href="#/login">${tr('nx.auth.toLogin')}</a></div>`;
  if (mode === 'reset') return /^[a-f0-9]{64}$/.test(query.t || '') ? html`
    <div><h1>${tr('fp.newTitle')}</h1></div>
    <form class="auth-form" data-form="reset" novalidate>
      ${field('rpPass', tr('settings.newPassword'), raw`name="password" type="password" autocomplete="new-password" required`, tr('portal.passwordHint'))}
      ${field('rpPass2', tr('fp.repeat'), raw`name="password2" type="password" autocomplete="new-password" required`)}
      <button type="submit" class="btn btn--primary btn--block">${tr('fp.save')}</button>${msgBox()}
    </form>` : html`<p class="notice notice--error">${tr('nx.auth.resetBad')}</p><div class="auth-links"><a href="#/forgot">${tr('fp.link')}</a></div>`;
  return html`
    <div><h1>${tr('fl.title')}</h1><p class="sub">${tr('fl.hint')}</p></div>
    <form class="auth-form" data-form="first" novalidate>
      ${field('flUser', tr('fl.username'), raw`name="username" dir="ltr" autocomplete="username" autocapitalize="none" maxlength="30" required`, tr('fl.usernameHint'))}
      ${field('flPass', tr('fl.password'), raw`name="password" type="password" autocomplete="new-password" required`, tr('portal.passwordHint'))}
      ${field('flPass2', tr('fl.password2'), raw`name="password2" type="password" autocomplete="new-password" required`)}
      <button type="submit" class="btn btn--primary btn--block">${tr('fl.save')}</button>${msgBox()}
    </form>`;
}

/** Show a message under the form; mark and shake the field it is about. */
function say(f, text, { ok = false, field: name } = {}) {
  const m = $('[data-msg]', f);
  m.className = 'form-msg ' + (ok ? 'is-ok' : 'is-error');
  m.textContent = text;
  $$('.field', f).forEach((x) => x.classList.remove('is-error'));
  const input = name && f.elements[name];
  if (input) { const box = input.closest('.field'); box.classList.add('is-error'); shake(box); input.focus(); }
  else if (!ok) shake(m);
}

async function submit(f, mode, query) {
  const v = Object.fromEntries(new FormData(f));
  const btn = $('[type="submit"]', f);
  const need = (names) => names.find((n) => !String(v[n] || '').trim());
  try {
    if (mode === 'login') {
      const miss = need(['username', 'password']); if (miss) return say(f, tr('v.required'), { field: miss });
      btn.disabled = true;
      offHoursMsg = '';
      const data = await login(v.username.trim(), v.password);
      return afterLogin(data, query.next);
    }
    if (mode === 'signup') {
      const miss = need(['name', 'username', 'password', 'email', 'phone', 'address']); if (miss) return say(f, tr('v.required'), { field: miss });
      if (!strongPassword(v.password)) return say(f, tr('err.weakPassword'), { field: 'password' });
      btn.disabled = true;
      const data = await api('/auth/signup', { method: 'POST', body: { name: v.name.trim(), username: v.username.trim().toLowerCase(), password: v.password, email: v.email.trim(), phone: v.phone.trim(), address: v.address.trim() } });
      return afterLogin(data, query.next);
    }
    if (mode === 'forgot') {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email || '')) return say(f, tr('v.email'), { field: 'email' });
      btn.disabled = true;
      await api('/auth/forgot', { method: 'POST', body: { email: v.email.trim() } });
      return say(f, tr('fp.sent'), { ok: true });
    }
    if (mode === 'reset') {
      if (v.password !== v.password2) return say(f, tr('fp.mismatch'), { field: 'password2' });
      if (!strongPassword(v.password)) return say(f, tr('err.weakPassword'), { field: 'password' });
      btn.disabled = true;
      await api('/auth/reset', { method: 'POST', body: { token: query.t, password: v.password } });
      history.replaceState(null, '', location.pathname + '#/login');
      say(f, tr('fp.done'), { ok: true });
      setTimeout(() => { location.hash = '#/login'; }, 1600);
      return;
    }
    // first login: choose your own username and password
    if (v.password !== v.password2) return say(f, tr('fl.mismatch'), { field: 'password2' });
    if (!strongPassword(v.password)) return say(f, tr('err.weakPassword'), { field: 'password' });
    btn.disabled = true;
    const data = await api('/me/first-login', { method: 'POST', body: { username: v.username.trim().toLowerCase(), password: v.password } });
    setAuth(data.token || getToken(), data.user);
    say(f, tr('fl.done').replace('{u}', data.user.username), { ok: true });
    setTimeout(() => { location.hash = '#/account'; }, 1400);
  } catch (e) {
    btn.disabled = false;
    const text = e.data && e.data.offHours ? offHoursText(e.data.workHours, tr, lang()) : e.message;
    say(f, text, { field: e.field });
  }
}

export async function mount(main, { query }) {
  const mode = MODE[location.hash.slice(1).split('?')[0]] || 'login';
  const u = getUser();
  // Already logged in: go to the right place (first login is for logged-in clients only).
  if (mode === 'first') { if (!u) { location.replace('#/login'); return; } }
  else if (u && mode !== 'reset') { if (isStaff(u)) { toStaff(); return; } location.replace(u.mustChangeLogin ? '#/first-login' : '#/account'); return; }

  const draw = () => {
    render(main, html`<div class="auth">${side()}<div class="auth-main"><div class="auth-box">${form(mode, query)}</div></div></div>`);
    openPanel($('.auth-box', main));
    const first = $('input', main); if (first && matchMedia('(min-width: 861px)').matches) first.focus({ preventScroll: true });
  };
  draw();
  const onSubmit = (e) => { const f = e.target.closest('[data-form]'); if (f) { e.preventDefault(); submit(f, mode, query); } };
  main.addEventListener('submit', onSubmit);
  window.addEventListener('ff:lang', draw);
  return () => { main.removeEventListener('submit', onSubmit); window.removeEventListener('ff:lang', draw); };
}
