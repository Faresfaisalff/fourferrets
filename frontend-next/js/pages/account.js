// The client area (inventory 5.3 items 13-15, 20, 22, 24): overview, contract, my trip now, notifications,
// settings. Routes: #/account, #/account/contract, #/account/trip-now, #/account/alerts, #/account/settings.
import { html, render, $, $$ } from '../core/html.js';
import { tr, L, lang } from '../core/i18n.js';
import { num, money, date, hijri, plural, daysUntil, sep } from '../core/format.js';
import { api, FILES_BASE } from '../core/api.js';
import { getUser, setAuth, getToken, clearAuth, IS_NATIVE } from '../core/session.js';
import { clientOnly, logout, strongPassword } from '../core/auth.js';
import { icon } from '../ui/icons.js';
import { page, revealBlocks, shake, reduced } from '../motion/motion.js';

const TABS = [['', 'nx.acc.overview', 'home'], ['/contract', 'nx.acc.contract', 'note'], ['/bookings', 'nx.acc.bookings', 'ticket'], ['/hajj', 'nx.acc.hajj', 'landmark'], ['/trip-now', 'nx.acc.tripNow', 'plane'], ['/alerts', 'nx.acc.alerts', 'phone'], ['/settings', 'nx.acc.settings', 'user']];
const STATUS_BADGE = { active: 'badge--green', paid: 'badge--green', finished: '', expired: 'badge--red', cancelled: 'badge--red', gift: 'badge--gold' };

let state = {};
let undoMotion = () => {};
let tripTimer = null;

/* ---------------- shared bits ---------------- */
/** The account page frame (heading, sections menu), also used by the bookings and Hajj pages. */
export function frame(sub, body) {
  const u = getUser() || {};
  return html`<div class="acc"><div class="wrap">
    <div class="acc-head"><div><h1>${tr('nx.acc.hello').replace('{name}', String(u.name || '').split(' ')[0])}</h1><p>${tr('nx.acc.helloSub')}</p></div>
      <button type="button" class="btn btn--line" data-logout>${tr('nx.acc.logout')}</button></div>
    <nav class="acc-nav" aria-label="${tr('portal.sections')}">${TABS.map(([p, k, i]) => html`<a href="#/account${p}" ${sub === p ? html`aria-current="page"` : ''}>${icon(i)} ${tr(k)}</a>`)}</nav>
    ${body}
  </div></div>`;
}
const loading = () => html`<div class="acc-grid"><div class="panel span-7"><div class="sk" style="height:120px"></div></div><div class="panel span-5"><div class="sk" style="height:120px"></div></div></div>`;
const failed = (e) => html`<p class="notice notice--error">${e && e.message ? e.message : tr('nx.loadFail')}</p>`;
const badge = (status) => html`<span class="badge ${STATUS_BADGE[status] || ''}">${tr('ct.status.' + status)}</span>`;

/* ---------------- overview ---------------- */
function overview() {
  const { contract, trips, tripNow } = state;
  const upcoming = (trips || []).filter((t) => daysUntil(t.start) >= 0).sort((a, b) => String(a.start).localeCompare(String(b.start)));
  const next = upcoming[0];
  const d = next ? daysUntil(next.start) : null;
  const c = contract && contract.computed;
  return html`
    <div class="acc-grid">
      ${next ? html`<div class="countdown span-12">
        <div class="countdown-days">${d === 0 ? '✓' : num(d)}</div>
        <div><p>${d === 0 ? tr('nx.acc.today') : `${tr('nx.acc.nextTrip')}${sep()}${plural('nx.acc.daysLeft', d)}`}</p>
          <h2 dir="auto">${next.destination}</h2><p>${date(next.start)} – ${date(next.end)}</p>
          <div class="journey" aria-hidden="true"><span class="journey-line"></span></div></div>
      </div>` : ''}
      ${tripNow && tripNow.length ? html`<a class="panel span-12" href="#/account/trip-now" style="text-decoration:none">
        <div class="panel-title"><h2>${icon('plane')} ${tr('tn.title')}</h2><span class="badge badge--red">${tr('tn.now')}</span></div>
        <p>${tripNow[0].status ? (L(tripNow[0].status.label) || tripNow[0].status.text) : tr('tn.noStatus')}</p></a>` : ''}
      <section class="panel span-7">
        <div class="panel-title"><h2>${tr('dash.contract')}</h2>${contract ? html`<a href="#/account/contract">${tr('nx.acc.seeContract')}</a>` : ''}</div>
        ${contract ? html`
          <div style="display:flex; gap:12px; align-items:center; flex-wrap:wrap"><b class="ltr">${num(contract.contractNo)}</b>${badge(c.status)}</div>
          ${paidBar(contract)}
          <div class="figures">
            <div class="figure"><small>${tr('dash.ct.balance')}</small><b class="${c.overdueCount ? 'is-red' : ''}">${money(c.installmentsBalance)}</b></div>
            <div class="figure"><small>${tr('dash.ct.nextDue')}</small><b>${c.nextDue ? `${money(c.nextDue.amount)}` : '—'}</b>${c.nextDue ? html`<small>${date(c.nextDue.date)}</small>` : ''}</div>
            <div class="figure"><small>${tr('dash.ct.nightsLeft')}</small><b>${num(c.nightsBalance || 0)}</b></div>
          </div>
          ${c.overdueCount && c.status !== 'cancelled' ? html`<p class="notice notice--error">${num(c.overdueCount)} ${tr('dash.ct.overdue')}</p>` : ''}`
        : html`<p class="empty">${tr('dash.noContract')}</p>${linkForm()}`}
      </section>
      <section class="panel span-5">
        <div class="panel-title"><h2>${tr('dash.myTrips')}</h2></div>
        ${(trips || []).length ? html`<div class="rows">${trips.slice().sort((a, b) => String(b.start).localeCompare(String(a.start))).slice(0, 6).map((t) => html`
          <div class="row"><div><b dir="auto">${t.destination}</b><small>${date(t.start)} – ${date(t.end)}</small></div>
            ${daysUntil(t.end) < 0 ? html`<span class="badge">${tr('nx.trip.done')}</span>` : html`<span class="badge badge--gold">${tr('ct.state.upcoming')}</span>`}</div>`)}</div>`
        : html`<p class="empty">${tr('dash.noTrips')}</p><a class="btn btn--line" href="#/trips">${tr('nx.allTrips')}</a>`}
      </section>
      <a class="panel span-6" href="#/trips" style="text-decoration:none; grid-template-columns:auto 1fr; align-items:center">${icon('plane')}<div><b>${tr('nx.allTrips')}</b><p class="hint">${tr('nx.trips.sub')}</p></div></a>
      <a class="panel span-6" href="#/guide" style="text-decoration:none; grid-template-columns:auto 1fr; align-items:center">${icon('map')}<div><b>${tr('gd.title')}</b><p class="hint">${tr('gp.lede')}</p></div></a>
    </div>`;
}

function paidBar(contract) {
  const c = contract.computed || {};
  const pct = Math.max(0, Math.min(100, c.paidPercent || 0));
  return html`<div class="paid">
    <div class="paid-legend"><span>${tr('dash.ct.paidProgress')}</span><b>${num(pct)}%</b></div>
    <div class="paid-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${tr('dash.ct.paidProgress')}"><span style="width:${pct}%" data-paid></span></div>
    <div class="paid-legend"><span>${tr('nx.acc.paid')}: ${money(c.totalPaid)}</span><span>${tr('nx.acc.price')}: ${money(contract.purchasePrice)}</span></div>
  </div>`;
}

/* link a contract: number, the owner's name (two names at least), the mobile written in the contract */
function linkForm() {
  return html`<form class="auth-form" data-link novalidate style="margin-top:8px">
    <h3 style="font-size:var(--fs-lg)">${tr('cl.linkTitle')}</h3><p class="hint">${tr('cl.linkHint')}</p>
    <div class="form-grid">
      <div class="field"><label for="lcNo">${tr('cl.linkNo')}</label><input id="lcNo" name="contractNo" dir="ltr" inputmode="numeric" maxlength="60" required></div>
      <div class="field"><label for="lcPhone">${tr('cl.linkPhone')}</label><input id="lcPhone" name="phone" type="tel" dir="ltr" maxlength="20" placeholder="01xxxxxxxxx" required></div>
    </div>
    <div class="field"><label for="lcName">${tr('cl.linkName')}</label><input id="lcName" name="ownerName" maxlength="200" required></div>
    <button type="submit" class="btn btn--primary">${tr('cl.linkBtn')}</button><p class="form-msg" role="alert" data-msg></p>
  </form>`;
}

/* ---------------- contract ---------------- */
function contractPage() {
  const ct = state.contract;
  if (!ct) return html`<section class="panel"><p class="empty">${tr('dash.noContract')}</p>${linkForm()}</section>`;
  const c = ct.computed || {};
  const rows = c.schedule || [];
  return html`<div class="acc-grid">
    <section class="panel span-12">
      <div class="panel-title"><h2><span class="ltr">${num(ct.contractNo)}</span></h2>${badge(c.status)}</div>
      ${paidBar(ct)}
      <div class="figures">
        <div class="figure"><small>${tr('dash.ct.balance')}</small><b class="${c.overdueCount ? 'is-red' : ''}">${money(c.installmentsBalance)}</b></div>
        <div class="figure"><small>${tr('dash.ct.nextDue')}</small><b>${c.nextDue ? money(c.nextDue.amount) : '—'}</b>${c.nextDue ? html`<small>${date(c.nextDue.date)}</small>` : ''}</div>
        <div class="figure"><small>${tr('dash.ct.nightsLeft')}</small><b>${num(c.nightsBalance || 0)}</b><small>${tr('dash.ct.of').replace('{n}', num(ct.nights || 0))}</small></div>
        <div class="figure"><small>${tr('dash.ct.ends')}</small><b>${date(ct.endOfContract)}</b><small>${hijri(ct.endOfContract)}</small></div>
      </div>
      ${c.overdueCount && c.status !== 'cancelled' ? html`<p class="notice notice--error">${num(c.overdueCount)} ${tr('dash.ct.overdue')}</p>`
        : ct.purchaseType === 'installments' && !c.nextDue ? html`<p class="notice notice--ok">${tr('dash.ct.allPaid')}</p>` : ''}
    </section>
    ${rows.length ? html`<section class="panel span-12"><div class="panel-title"><h2>${tr('nx.acc.schedule')}</h2></div>
      <div class="table-wrap"><table class="table"><thead><tr><th>${tr('nx.acc.no')}</th><th>${tr('nx.acc.due')}</th><th>${tr('nx.acc.amount')}</th><th>${tr('nx.acc.paidCol')}</th><th>${tr('nx.acc.state')}</th></tr></thead>
      <tbody>${rows.map((r) => html`<tr class="${r.state === 'overdue' ? 'is-overdue' : ''}"><td>${num(r.no)}</td><td>${date(r.dueDate)}</td><td>${money(r.amount)}</td><td>${money(r.paid)}</td>
        <td><span class="badge ${r.state === 'paid' ? 'badge--green' : r.state === 'overdue' ? 'badge--red' : r.state === 'partial' ? 'badge--gold' : ''}">${tr('ct.state.' + r.state)}</span></td></tr>`)}</tbody></table></div></section>` : ''}
    <details class="panel span-12"><summary style="cursor:pointer; font-weight:600">${tr('nx.acc.linkAnother')}</summary>${linkForm()}</details>
  </div>`;
}

/* ---------------- my trip now ---------------- */
function tripNowPage() {
  const list = state.tripNow || [];
  if (!list.length) return html`<section class="panel"><p class="empty">${tr('nx.acc.noTripNow')}</p></section>`;
  const ago = (at) => {
    const m = Math.round((Date.now() - new Date(at)) / 60000);
    if (m < 1) return tr('tn.justNow');
    if (m < 60) return tr('tn.minAgo').replace('{n}', num(m));
    if (m < 24 * 60) return tr('tn.hAgo').replace('{n}', num(Math.round(m / 60)));
    return date(String(at).slice(0, 10));
  };
  const wa = (phone, trip) => `https://wa.me/${String(phone).replace(/\D/g, '').replace(/^0/, '20')}?text=${encodeURIComponent(tr('tn.waHello').replace('{t}', L(trip.destination)))}`;
  return html`<div class="acc-grid">${list.map((t) => html`
    <section class="panel span-7">
      <div class="panel-title"><h2 dir="auto">${L(t.destination)}</h2><span class="badge badge--red">${tr('tn.now')}</span></div>
      <p class="hint">${date(t.start)} – ${date(t.end)}</p>
      ${t.timeline.length ? html`<div class="stages">${t.timeline.map((u, i) => html`
        <div class="stage ${i === 0 ? 'is-now' : ''}"><b dir="auto">${u.label ? L(u.label) : tr('tn.timeline')}</b>${u.text ? html`<span dir="auto">${u.text}</span>` : ''}<small>${ago(u.at)}</small></div>`)}</div>`
        : html`<p class="empty">${tr('tn.noStatus')}</p>`}
    </section>
    <section class="panel span-5"><div class="panel-title"><h2>${tr('tl.guides')}</h2></div>
      ${(t.guides || []).length ? html`<div class="guides">${t.guides.map((g) => html`
        <div class="guide"><div><b dir="auto">${g.name}</b>${g.role ? html`<small class="hint" style="display:block">${g.role}</small>` : ''}</div>
          ${g.phone ? html`<div class="guide-acts"><a class="btn btn--line" href="tel:${g.phone}">${icon('phone')} ${tr('tn.call')}</a>
            <a class="btn btn--line" href="${wa(g.phone, t)}" target="_blank" rel="noopener">${icon('whatsapp')} ${tr('tn.wa')}</a></div>` : ''}</div>`)}</div>`
        : html`<p class="empty">—</p>`}
    </section>`)}</div>`;
}

/* ---------------- notifications on this device ---------------- */
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const pushOk = () => !IS_NATIVE && window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
async function pushState() {
  if (!window.isSecureContext) return 'needHttps';
  if (isIOS() && !installed()) return 'iosInstall';
  if (!pushOk()) return 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = reg ? await reg.pushManager.getSubscription().catch(() => null) : null;
  return sub ? 'on' : 'off';
}
const ptext = (k) => (tr('push.c.' + k) !== 'push.c.' + k ? tr('push.c.' + k) : tr('push.' + k));
function alertsPage() {
  const s = state.push || 'off';
  return html`<section class="panel alert-box ${s === 'on' ? 'is-on' : ''}">
    <div><h2 style="font-size:var(--fs-xl)">${icon('phone')} ${tr('push.c.title')}</h2><p class="hint" style="margin-top:6px">${ptext('st.' + s)}</p>
      <p class="form-msg ${state.pushErr ? 'is-error' : 'is-ok'}" role="status">${state.pushMsg || ''}</p></div>
    <div class="alert-acts">
      ${s === 'off' ? html`<button type="button" class="btn btn--primary" data-push="on">${tr('push.on')}</button>` : ''}
      ${s === 'on' ? html`<button type="button" class="btn btn--line" data-push="test">${tr('push.test')}</button><button type="button" class="btn btn--line" data-push="off">${tr('push.off')}</button>` : ''}
    </div></section>`;
}
async function pushAction(what) {
  state.pushMsg = ''; state.pushErr = false;
  try {
    if (what === 'on') {
      if (!pushOk()) throw new Error(tr('push.st.' + (window.isSecureContext ? 'unsupported' : 'needHttps')));
      if (await Notification.requestPermission() !== 'granted') throw new Error(tr('push.st.blocked'));
      const reg = await navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready);
      const { key } = await api('/push/key');
      const pad = '='.repeat((4 - key.length % 4) % 4);
      const bytes = Uint8Array.from(atob((key + pad).replace(/-/g, '+').replace(/_/g, '/')), (ch) => ch.charCodeAt(0));
      const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
      const ua = navigator.userAgent;
      const device = [/Android/.test(ua) ? 'Android' : isIOS() ? 'iPhone' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Device', /Edg\//.test(ua) ? 'Edge' : /Chrome/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : ''].filter(Boolean).join(' · ');
      await api('/push/subscribe', { method: 'POST', body: { subscription: sub.toJSON(), lang: lang(), device } });
      state.pushMsg = tr('push.c.done');
    } else if (what === 'off') {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = reg && await reg.pushManager.getSubscription();
      if (sub) { await api('/push/unsubscribe', { method: 'POST', body: { endpoint: sub.endpoint } }).catch(() => {}); await sub.unsubscribe(); }
    } else { await api('/push/test', { method: 'POST' }); state.pushMsg = tr('push.testSent'); }
  } catch (e) { state.pushMsg = e.message || tr('push.fail'); state.pushErr = true; }
  state.push = await pushState();
}

/* ---------------- settings ---------------- */
function settingsPage() {
  const p = state.profile || {};
  return html`<div class="acc-grid">
    <section class="panel span-7"><div class="panel-title"><h2>${tr('nx.acc.profile')}</h2></div>
      <form class="auth-form" data-profile novalidate>
        <div class="field"><label for="pfName">${tr('portal.fullname')}</label><input id="pfName" name="name" value="${p.name || ''}" maxlength="120" required></div>
        <div class="form-grid">
          <div class="field"><label for="pfEmail">${tr('portal.email')}</label><input id="pfEmail" name="email" type="email" dir="ltr" value="${p.email || ''}" maxlength="200" required></div>
          <div class="field"><label for="pfPhone">${tr('portal.phone')}</label><input id="pfPhone" name="phone" type="tel" dir="ltr" value="${p.phone || ''}" maxlength="40" required></div>
        </div>
        <div class="field"><label for="pfAddr">${tr('portal.address')}</label><input id="pfAddr" name="address" value="${p.address || ''}" maxlength="300" required></div>
        <button type="submit" class="btn btn--primary">${tr('settings.saveProfile')}</button><p class="form-msg" role="status" data-msg></p>
      </form></section>
    <section class="panel span-5"><div class="panel-title"><h2>${tr('nx.acc.photo')}</h2></div>
      <div class="photo-row"><div class="avatar">${state.photoUrl ? html`<img src="${state.photoUrl}" alt="">` : icon('user')}</div>
        <label class="btn btn--line file-btn">${tr(state.photoUrl ? 'nx.acc.photoChange' : 'nx.acc.photoAdd')}<input type="file" accept="image/jpeg,image/png,image/webp" data-photo></label>
        ${state.photoUrl ? html`<button type="button" class="btn btn--quiet" data-photo-remove>${tr('nx.acc.photoRemove')}</button>` : ''}</div>
      <p class="form-msg" role="status" data-photo-msg></p></section>
    <section class="panel span-7"><div class="panel-title"><h2>${tr('settings.changePassword')}</h2></div>
      <form class="auth-form" data-password novalidate>
        <div class="field"><label for="pwCur">${tr('settings.currentPassword')}</label><input id="pwCur" name="currentPassword" type="password" autocomplete="current-password" required></div>
        <div class="field"><label for="pwNew">${tr('settings.newPassword')}</label><input id="pwNew" name="newPassword" type="password" autocomplete="new-password" required><span class="hint">${tr('portal.passwordHint')}</span></div>
        <div class="field"><label for="pwNew2">${tr('nx.acc.passwordAgain')}</label><input id="pwNew2" name="newPassword2" type="password" autocomplete="new-password" required></div>
        <button type="submit" class="btn btn--primary">${tr('settings.changePasswordBtn')}</button><p class="form-msg" role="status" data-msg></p>
      </form></section>
    <section class="panel span-5 danger-zone"><div class="panel-title"><h2>${tr('del.title')}</h2></div><p class="hint">${tr('del.hint')}</p>
      <form class="auth-form" data-delete novalidate>
        <div class="field"><label for="delPw">${tr('nx.acc.deletePassword')}</label><input id="delPw" name="password" type="password" autocomplete="current-password" required></div>
        <button type="submit" class="btn btn--danger">${tr('del.btn')}</button><p class="form-msg" role="status" data-msg></p>
      </form></section>
  </div>`;
}

function say(f, text, ok, fieldName) {
  const m = $('[data-msg]', f);
  m.className = 'form-msg ' + (ok ? 'is-ok' : 'is-error'); m.textContent = text;
  $$('.field', f).forEach((x) => x.classList.remove('is-error'));
  const input = fieldName && f.elements[fieldName];
  if (input) { const b = input.closest('.field'); b.classList.add('is-error'); shake(b); input.focus(); }
}

async function onSubmit(e, sub, redraw) {
  const f = e.target;
  if (!f.matches('[data-link], [data-profile], [data-password], [data-delete]')) return;
  e.preventDefault();
  const v = Object.fromEntries(new FormData(f));
  const btn = $('[type="submit"]', f);
  try {
    if (f.matches('[data-link]')) {
      const phone = String(v.phone || '').replace(/\D/g, '');
      if (!String(v.contractNo || '').trim()) return say(f, tr('v.required'), false, 'contractNo');
      if (!/^01\d{9}$/.test(phone)) return say(f, tr('cl.linkHint'), false, 'phone');
      if (String(v.ownerName || '').trim().split(/\s+/).length < 2) return say(f, tr('cl.linkHint'), false, 'ownerName');
      btn.disabled = true;
      const r = await api('/me/link-contract', { method: 'POST', body: { contractNo: v.contractNo.trim(), ownerName: v.ownerName.trim(), phone } });
      say(f, tr('nx.acc.linked').replace('{n}', num(r.contractNo)), true);
      await load(sub); redraw();
    } else if (f.matches('[data-profile]')) {
      const miss = ['name', 'email', 'phone', 'address'].find((k) => !String(v[k] || '').trim());
      if (miss) return say(f, tr('v.required'), false, miss);
      btn.disabled = true;
      const p = await api('/me/profile', { method: 'PUT', body: { name: v.name.trim(), email: v.email.trim(), phone: v.phone.trim(), address: v.address.trim() } });
      state.profile = p; setAuth(getToken(), { ...getUser(), name: p.name, email: p.email, phone: p.phone, address: p.address });
      say(f, tr('settings.profileSuccess'), true); btn.disabled = false;
    } else if (f.matches('[data-password]')) {
      if (!v.currentPassword) return say(f, tr('v.required'), false, 'currentPassword');
      if (v.newPassword !== v.newPassword2) return say(f, tr('fp.mismatch'), false, 'newPassword2');
      if (!strongPassword(v.newPassword)) return say(f, tr('err.weakPassword'), false, 'newPassword');
      btn.disabled = true;
      const r = await api('/me/password', { method: 'PUT', body: { currentPassword: v.currentPassword, newPassword: v.newPassword } });
      if (r && r.token) setAuth(r.token, getUser()); // the app keeps its new login; the website's cookie was renewed
      f.reset(); say(f, tr('settings.passwordSuccess'), true); btn.disabled = false;
    } else {
      if (!v.password) return say(f, tr('v.required'), false, 'password');
      if (!confirm(tr('del.confirm'))) return;
      btn.disabled = true;
      await api('/me', { method: 'DELETE', body: { password: v.password } });
      clearAuth(); alert(tr('del.done')); location.hash = '#/';
    }
  } catch (err) { if (btn) btn.disabled = false; say(f, err.message, false, err.field); }
}

async function onPhoto(input, redraw) {
  const file = input.files && input.files[0];
  const msg = $('[data-photo-msg]');
  if (!file) return;
  const fd = new FormData(); fd.append('file', file);
  try { await api('/photos/' + encodeURIComponent(getUser().username), { method: 'PUT', body: fd }); await loadPhoto(); redraw(); }
  catch (e) { if (msg) { msg.className = 'form-msg is-error'; msg.textContent = e.message; } }
}
async function loadPhoto() {
  if (state.photoUrl) URL.revokeObjectURL(state.photoUrl);
  state.photoUrl = '';
  // The photo is private: fetched with the login, shown from memory (never a public link).
  const tk = getToken();
  const r = await fetch(FILES_BASE + '/api/photos/' + encodeURIComponent(getUser().username), { credentials: 'include', headers: tk ? { Authorization: 'Bearer ' + tk } : {} }).catch(() => null);
  if (r && r.status === 200) state.photoUrl = URL.createObjectURL(await r.blob());
}

/* ---------------- data, drawing, page life ---------------- */
/** Load one page's data into st (its own state object, so a slow answer never lands in another page). */
async function load(sub, st = state) {
  const get = (p) => api(p).catch((e) => { st.error = e; return null; });
  if (sub === '') { [st.contract, st.trips, st.tripNow] = await Promise.all([get('/me/contract'), get('/me/trips'), get('/me/trip-now')]); }
  if (sub === '/contract') st.contract = await get('/me/contract');
  if (sub === '/trip-now') st.tripNow = await get('/me/trip-now');
  if (sub === '/alerts') st.push = await pushState();
  if (sub === '/settings') { st.profile = await get('/me/profile'); if (st === state) await loadPhoto(); }
}

const BODY = { '': overview, '/contract': contractPage, '/trip-now': tripNowPage, '/alerts': alertsPage, '/settings': settingsPage };

export async function mount(main) {
  const path = location.hash.slice(1).split('?')[0];
  if (!clientOnly(path)) return;
  const sub = path.replace(/^\/account/, '');
  const st = state = { loaded: false };
  const draw = () => {
    undoMotion();
    render(main, frame(sub, state.loaded ? (state.error && !state.contract && sub === '' ? failed(state.error) : BODY[sub]()) : loading()));
    if (!state.loaded) return;
    undoMotion = page(main, (root) => {
      revealBlocks($$('.panel, .countdown, .stage', root));
      const bar = $('[data-paid]', root);
      if (bar) gsap.from(bar, { width: 0, duration: 1.1, ease: 'power2.out', delay: 0.2 });
    });
  };
  let open = true;
  draw();
  // The data arrives after the page is shown (a loading shape meanwhile), so page changes never wait.
  load(sub, st).then(() => {
    if (!open || st !== state) return;
    state.loaded = true;
    draw();
    // My trip now refreshes every minute while it is open
    if (sub === '/trip-now') tripTimer = setInterval(async () => { if (!document.hidden) { state.tripNow = await api('/me/trip-now').catch(() => state.tripNow); if (open) draw(); } }, 60000);
  });

  const onClick = async (e) => {
    if (e.target.closest('[data-logout]')) logout();
    const pb = e.target.closest('[data-push]');
    if (pb) { pb.disabled = true; await pushAction(pb.dataset.push); draw(); }
    if (e.target.closest('[data-photo-remove]')) {
      await api('/photos/' + encodeURIComponent(getUser().username), { method: 'DELETE' }).catch(() => {});
      await loadPhoto(); draw();
    }
  };
  const onSub = (e) => onSubmit(e, sub, draw);
  const onChange = (e) => { if (e.target.matches('[data-photo]')) onPhoto(e.target, draw); };
  main.addEventListener('click', onClick);
  main.addEventListener('submit', onSub);
  main.addEventListener('change', onChange);
  window.addEventListener('ff:lang', draw);
  return () => {
    open = false; undoMotion(); clearInterval(tripTimer); tripTimer = null;
    if (state.photoUrl) URL.revokeObjectURL(state.photoUrl);
    main.removeEventListener('click', onClick); main.removeEventListener('submit', onSub); main.removeEventListener('change', onChange);
    window.removeEventListener('ff:lang', draw);
  };
}
