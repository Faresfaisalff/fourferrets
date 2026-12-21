// Settings (every employee): their own details, photo and password. Uses the same server routes as the clients'
// settings (/api/me/profile, /api/me/password, /api/photos/:username), which only ever change the logged-in account.
import { html, render, $, $$ } from '../../../js/core/html.js';
import { tr, lang } from '../../../js/core/i18n.js';
import { api } from '../../../js/core/api.js';
import { getUser, getToken, setAuth } from '../../../js/core/session.js';
import { strongPassword, logoutAll } from '../../../js/core/auth.js';
import { photoBox, fillPhotos, pickPhoto, removePhoto } from '../ui/photo.js';
import { enterSection } from '../motion/staff-motion.js';

function say(f, text, ok, fieldName) {
  const m = $('[data-msg]', f);
  m.className = 'form-msg ' + (ok ? 'is-ok' : 'is-error'); m.textContent = text;
  $$('.field', f).forEach((x) => x.classList.remove('is-error'));
  const input = fieldName && f.elements[fieldName];
  if (input) { input.closest('.field').classList.add('is-error'); input.focus(); }
}

// Extra time card: only owners, managers and the Admin get a team list (the server answers 403 to others).
const cairoTime = (d) => new Date(d).toLocaleTimeString(lang() === 'ar' ? 'ar-EG' : 'en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit' });
const teamCard = (team) => html`<section class="sx-card sx-set-card" data-team><h2>${tr('xt.title')}</h2><p class="hint">${tr('xt.hint')}</p>
  ${team.length ? team.map((m) => html`<form class="auth-form" data-extra="${m.username}" novalidate>
    <p><strong>${m.name}</strong> <span class="hint">${tr('lvl.' + m.level)}${m.workHours ? ` · ${m.workHours.from}–${m.workHours.to}` : ` · ${tr('xt.anyTime')}`}</span></p>
    ${m.extraUntil ? html`<p class="form-msg is-ok">${tr('xt.until').replace('{t}', cairoTime(m.extraUntil))}</p>` : ''}
    <div class="form-grid"><div class="field"><label for="xt-${m.username}">${tr('xt.hours')}</label>
      <select id="xt-${m.username}" name="hours" class="input">${[1, 2, 3, 4, 5, 6, 8, 10, 12].map((h) => html`<option value="${h}">${h}</option>`)}</select></div></div>
    <button type="submit" class="btn btn--primary">${tr('xt.give')}</button>
    ${m.extraUntil ? html`<button type="button" class="btn" data-extra-end>${tr('xt.end')}</button>` : ''}
    <p class="form-msg" role="status" data-msg></p></form>`) : html`<p class="hint">${tr('xt.none')}</p>`}</section>`;

export function mount(main) {
  const u = getUser();
  let profile = null, builtIn = false, loadErr = '', team = null;
  // the profile form stays locked until the saved details arrive, so nothing typed early is overwritten
  const off = () => (builtIn || !profile ? 'disabled' : '');
  const draw = (first, keepTyped) => {
    const p = profile || {};
    const typed = keepTyped ? $$('input', main).map((i) => [i.id, i.value]) : [];   // a language switch keeps what was typed
    render(main, html`<div class="sx-page"><header class="sx-head"><h1>${tr('sn.settings')}</h1></header>
      <div class="sx-settings" data-enter>
        <section class="sx-card sx-set-card"><h2>${tr('nx.acc.profile')}</h2>
          ${builtIn ? html`<p class="hint">${tr('sx.builtInAdmin')}</p>` : ''}
          <form class="auth-form" data-profile novalidate>${loadErr ? html`<p class="form-msg is-error" role="alert">${loadErr}</p>` : ''}
            <div class="field"><label for="sfName">${tr('portal.fullname')}</label><input id="sfName" name="name" value="${p.name || ''}" maxlength="120" required ${off()}></div>
            <div class="form-grid">
              <div class="field"><label for="sfEmail">${tr('portal.email')}</label><input id="sfEmail" name="email" type="email" dir="ltr" value="${p.email || ''}" maxlength="200" required ${off()}></div>
              <div class="field"><label for="sfPhone">${tr('portal.phone')}</label><input id="sfPhone" name="phone" type="tel" dir="ltr" value="${p.phone || ''}" maxlength="40" required ${off()}></div>
            </div>
            <div class="field"><label for="sfAddr">${tr('portal.address')} <span class="hint">${tr('sx.optional')}</span></label><input id="sfAddr" name="address" value="${p.address || ''}" maxlength="300" ${off()}></div>
            <div class="field"><label for="sfPw">${tr('em.pw')}</label><input id="sfPw" name="currentPassword" type="password" autocomplete="current-password" ${off()}><span class="hint">${tr('em.pwHint')}</span></div>
            <button type="submit" class="btn btn--primary" ${off()}>${tr('settings.saveProfile')}</button><p class="form-msg" role="status" data-msg></p>
          </form></section>
        <section class="sx-card sx-set-card"><h2>${tr('pf.title')}</h2><div data-photo-slot>${photoBox(u.username, u.name)}</div><p class="form-msg" role="status" data-photo-msg></p></section>
        <section class="sx-card sx-set-card"><h2>${tr('settings.changePassword')}</h2>
          <form class="auth-form" data-password novalidate>
            <div class="field"><label for="spCur">${tr('settings.currentPassword')}</label><input id="spCur" name="currentPassword" type="password" autocomplete="current-password" required ${builtIn ? 'disabled' : ''}></div>
            <div class="field"><label for="spNew">${tr('settings.newPassword')}</label><input id="spNew" name="newPassword" type="password" autocomplete="new-password" required ${builtIn ? 'disabled' : ''}><span class="hint">${tr('portal.passwordHint')}</span></div>
            <div class="field"><label for="spNew2">${tr('nx.acc.passwordAgain')}</label><input id="spNew2" name="newPassword2" type="password" autocomplete="new-password" required ${builtIn ? 'disabled' : ''}></div>
            <button type="submit" class="btn btn--primary" ${builtIn ? 'disabled' : ''}>${tr('settings.changePasswordBtn')}</button><p class="form-msg" role="status" data-msg></p>
          </form></section>
        ${builtIn ? '' : html`<section class="sx-card sx-set-card"><h2>${tr('la.title')}</h2><p class="hint">${tr('la.hint')}</p>
          <button type="button" class="btn btn--line" data-logout-all>${tr('la.btn')}</button><p class="form-msg" role="status" data-la-msg></p></section>`}
        ${team ? teamCard(team) : ''}
      </div></div>`);
    typed.forEach(([id, v]) => { const i = id && main.querySelector('#' + id); if (i) i.value = v; });
    fillPhotos(main);
    if (first) enterSection(main);
  };
  draw(true);
  api('/me/profile').then((p) => { profile = p; builtIn = !!p.builtIn; draw(false); })
    .catch((err) => { loadErr = err.message; draw(false, true); });   // say so, never show an empty form as if the details were gone
  const loadTeam = () => api('/staff/team').then((t) => { team = t; draw(false, true); }).catch(() => {});   // 403 = not an owner or manager: no card
  loadTeam();
  const giveExtra = async (f, hours) => {
    try { await api(`/staff/team/${encodeURIComponent(f.dataset.extra)}/extra`, { method: 'PUT', body: { hours } }); await loadTeam(); }
    catch (err) { say(f, err.message, false); }
  };

  const photoMsg = (text) => { const m = $('[data-photo-msg]', main); if (m) { m.className = 'form-msg is-error'; m.textContent = text; } };
  // only the photo is redrawn: details typed in the forms stay
  const photoSaved = () => { window.dispatchEvent(new Event('ff:photo')); const slot = $('[data-photo-slot]', main); if (slot) fillPhotos(render(slot, photoBox(u.username, u.name))); };
  const onClick = async (e) => {
    if (e.target.closest('[data-photo-pick]')) {
      try { if (await pickPhoto(u.username)) photoSaved(); } catch (x) { photoMsg(x.message); }
    } else if (e.target.closest('[data-logout-all]')) {
      logoutAll($('[data-la-msg]', main));
    } else if (e.target.closest('[data-extra-end]')) {
      giveExtra(e.target.closest('[data-extra]'), 0);
    } else if (e.target.closest('[data-photo-remove]')) {
      if (!confirm(tr('pf.removeConfirm'))) return;
      try { await removePhoto(u.username); photoSaved(); } catch (x) { photoMsg(x.message); }
    }
  };
  const onSubmit = async (e) => {
    const f = e.target; e.preventDefault();
    if (f.matches('[data-extra]')) return giveExtra(f, Number(f.elements.hours.value));
    const v = Object.fromEntries(new FormData(f));
    const btn = $('button[type="submit"]', f);
    try {
      if (f.matches('[data-profile]')) {
        const miss = ['name', 'email', 'phone'].find((k) => !String(v[k] || '').trim());
        if (miss) return say(f, tr('v.required'), false, miss);
        btn.disabled = true;
        const p = await api('/me/profile', { method: 'PUT', body: { name: v.name.trim(), email: v.email.trim(), phone: v.phone.trim(), address: String(v.address || '').trim(), currentPassword: v.currentPassword || undefined } });
        f.elements.currentPassword.value = '';
        profile = p; setAuth(getToken(), { ...getUser(), name: p.name });
        say(f, tr('settings.profileSuccess'), true); btn.disabled = false;
      } else if (f.matches('[data-password]')) {
        if (!v.currentPassword) return say(f, tr('v.required'), false, 'currentPassword');
        if (v.newPassword !== v.newPassword2) return say(f, tr('fp.mismatch'), false, 'newPassword2');
        if (!strongPassword(v.newPassword)) return say(f, tr('err.weakPassword'), false, 'newPassword');
        btn.disabled = true;
        const r = await api('/me/password', { method: 'PUT', body: { currentPassword: v.currentPassword, newPassword: v.newPassword } });
        if (r && r.token) setAuth(r.token, getUser());   // this device stays logged in; the others are logged out
        f.reset(); say(f, tr('settings.passwordSuccess'), true); btn.disabled = false;
      }
    } catch (err) { if (btn) btn.disabled = false; say(f, err.message, false, err.field); }
  };
  const onLang = () => draw(false, true);
  main.addEventListener('click', onClick);
  main.addEventListener('submit', onSubmit);
  window.addEventListener('ff:lang', onLang);
  return () => { main.removeEventListener('click', onClick); main.removeEventListener('submit', onSubmit); window.removeEventListener('ff:lang', onLang); };
}
