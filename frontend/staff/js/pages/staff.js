// Staff (the Admin; backups also for those with "backups"; staff-rebuild.md 5.8 items 24-25), one page with tabs:
//   #/staff/employees  employees: access, details, working hours, stop / activate, remove, new employee (Admin)
//   #/staff/lists      the dropdown lists: rename, hide, reorder, add, reset (Admin)
//   #/staff/hotels     hotels in Makkah and Madinah (Admin)
//   #/staff/backups    database backups: make one now, download ("backups")
//   #/staff/log        the security log (Admin)
// Same requests and rules as frontend/staff/js/app.js@before-staff-switch 6831-7108, 7185-7242, 7597-7696, 8008-8052, 8570-8608.
import { html, render, $, $$ } from '../../../js/core/html.js';
import { api, API_BASE } from '../../../js/core/api.js';
import { tr, lang } from '../../../js/core/i18n.js';
import { getToken } from '../../../js/core/session.js';
import { num, sep, rarr } from '../../../js/core/format.js';
import { strongPassword } from '../../../js/core/auth.js';
import { loadLists, defaultLabel } from '../../../js/core/lists.js';
import { icon } from '../../../js/ui/icons.js';
import { can, isAdmin } from '../core/perms.js';
import { confirmBox } from '../ui/dialog.js';
import { busy, errorText, toast, loadError } from '../ui/feedback.js';
import { enterSection, enterItems, flash } from '../motion/staff-motion.js';

export const stay = true;
const SECTIONS = ['client', 'idNumber', 'contract', 'payments', 'nights', 'team', 'cancellation', 'notes', 'account'];
const POWER_GROUPS = [
  ['contracts', ['installments', 'import', 'export', 'link', 'summary', 'collector', 'assignCollector']],
  ['bookings', ['reserve', 'discount', 'payment', 'bookings']],
  ['work', ['chat', 'clients', 'schedule', 'tripUpdates', 'inbox', 'hajj', 'reports']],
  ['manage', ['approve', 'bookingAlerts', 'logins', 'block', 'cancelContract', 'approveDiscount', 'deletePayments', 'prices', 'offers', 'hajjSeasons', 'backups', 'editSheets']]
];
const DEPTS = ['cs', 'sales', 'accounting', 'collector', 'archive'], LEVELS = ['owner', 'manager', 'employee'];
const WH_DAYS = [6, 0, 1, 2, 3, 4, 5]; // Saturday first, as the week runs in Egypt
// The dropdown lists the Admin can change, how each one works, and the site's own options.
const LISTS = {
  payMethod: ['coded', ['cash', 'card', 'transfer', 'other']], clientType: ['coded', ['Contract', 'Individual']], purchaseType: ['fixed', ['installments', 'cash']],
  installmentEvery: ['number', [1, 3, 6, 12]], hotelsLevel: ['number', [3, 4, 5]], nationality: ['text', ['مصري', 'مصرية']], idType: ['text', ['رقم قومي', 'جواز سفر']],
  delivery: ['text', ['مقر الشركة', 'تسليم في فرع المبيعات', 'العميل']], office: ['text', []], age: ['fixed', ['adult', 'child', 'infant']], roomGender: ['fixed', ['men', 'women']],
  hajjIdType: ['fixed', ['national', 'passport']], hajjGender: ['fixed', ['male', 'female']], hajjRelation: ['fixed', ['self', 'spouse', 'parent', 'child', 'sibling', 'mahram', 'other']],
  tripStatus: ['coded', ['office', 'airport', 'flight', 'arrivedJeddah', 'arrivedMadinahAirport', 'busMakkah', 'hotelMakkah', 'umrah', 'haram', 'ziyaratMakkah', 'rest', 'busMadinah', 'hotelMadinah', 'rawdah', 'uhud', 'quba', 'ziyaratMadinah', 'checkout', 'busAirport', 'flightHome', 'arrivedHome']]
};
const TABS = [
  { id: 'employees', label: 'st.title', icon: 'idcard', show: isAdmin },
  { id: 'lists', label: 'dd.title', icon: 'sort', show: isAdmin },
  { id: 'hotels', label: 'ht.title', icon: 'home', show: isAdmin },
  { id: 'backups', label: 'bu.title', icon: 'shield', show: () => can('backups') },
  { id: 'log', label: 'au.title', icon: 'clock', show: isAdmin }
];
const mine = () => TABS.filter((t) => t.show());
const hm = (v) => { if (!v) return ''; const [h, m] = v.split(':').map(Number); return new Date(2000, 0, 1, h, m).toLocaleTimeString(lang() === 'ar' ? 'ar-EG' : 'en-US', { hour: 'numeric', minute: '2-digit' }); };
const hoursText = (wh) => (!wh || !wh.from ? '' : `${hm(wh.from)} ${rarr()} ${hm(wh.to)}${wh.days && wh.days.length && wh.days.length < 7 ? sep() + WH_DAYS.filter((d) => wh.days.includes(d)).map((d) => tr('wh.d' + d)).join(lang() === 'ar' ? '، ' : ', ') : ''}`);
const position = (s) => (s && s.department && s.level ? `${tr('dept.' + s.department)}${sep()}${tr('lvl.' + s.level)}` : (s && s.jobTitle) || '');
const download = async (path, name) => {
  const tk = getToken();
  const res = await fetch(API_BASE + path, { credentials: 'include', headers: tk ? { Authorization: 'Bearer ' + tk } : {} });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || tr('sx.err.generic'));
  const a = document.createElement('a'); a.href = URL.createObjectURL(await res.blob()); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
};

let main = null, cur = null, cleanupTab = null;
export function mount(el, { params }) {
  main = el;
  frame();
  open(params.sub);
  const onLang = () => { frame(); const c = cur; cur = null; open(c); };
  window.addEventListener('ff:lang', onLang);
  return () => { if (cleanupTab) cleanupTab(); cleanupTab = null; cur = null; window.removeEventListener('ff:lang', onLang); };
}
export function update({ params }) { open(params.sub); }
function frame() {
  render(main, html`<div class="sx-page"><header class="sx-head"><h1>${tr('admin.tabStaff')}</h1></header>
    <nav class="sx-subtabs" aria-label="${tr('admin.tabStaff')}">${mine().map((t) => html`<a href="#/staff/${t.id}" data-sub="${t.id}">${icon(t.icon)}<span>${tr(t.label)}</span></a>`)}<span class="sx-subink" aria-hidden="true"></span></nav>
    <section data-sub-page></section></div>`);
  enterSection(main);
}
function open(sub) {
  const tabs = mine();
  if (!tabs.some((t) => t.id === sub)) { if (tabs[0]) location.replace('#/staff/' + tabs[0].id); return; }
  $$('[data-sub]', main).forEach((a) => { const on = a.dataset.sub === sub; a.classList.toggle('is-on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  const nav = $('.sx-subtabs', main), onEl = nav && $('a.is-on', nav), bar = nav && $('.sx-subink', nav);
  if (onEl && bar) { bar.style.width = onEl.offsetWidth + 'px'; bar.style.transform = `translateX(${onEl.offsetLeft}px)`; }
  if (cur === sub) return;
  if (cleanupTab) cleanupTab();
  cur = sub;
  const box = document.createElement('div');
  $('[data-sub-page]', main).replaceChildren(box);
  cleanupTab = ({ employees, lists, hotels, backups, log })[sub](box) || null;
}

/* ---------- employees ---------- */
function employees(box) {
  const ac = new AbortController(), on = { signal: ac.signal };
  let list = [], openAcc = null, openDet = null, alive = true;
  const summary = (p) => { const out = [];
    if (p.read) out.push(tr('da.sum.read').replace('{n}', num((p.sections || []).length)).replace('{t}', num(SECTIONS.length)));
    if (p.add) out.push(tr('da.sum.add'));
    if (p.edit && p.edit !== 'none') out.push(tr('da.sum.edit.' + p.edit));
    POWER_GROUPS.flatMap((g) => g[1]).forEach((k) => { if (p[k]) out.push(tr('da.sum.x.' + k)); });
    return out; };
  const editor = (key, p, isNew) => html`<div class="st-acc" data-acc="${key}">
    <fieldset class="st-block"><legend>${tr('st.contracts')}</legend><div class="st-row-ctl">
      <label class="sx-check"><input type="checkbox" class="da-read" ${p.read ? html`checked` : ''}> ${tr('da.read')}</label>
      <label class="sx-check"><input type="checkbox" class="da-add" ${p.add ? html`checked` : ''}> ${tr('da.add')}</label>
      <label class="field st-edit"><span>${tr('da.edit')}</span><select class="da-edit">${['none', 'own', 'all'].map((v) => html`<option value="${v}" ${p.edit === v ? html`selected` : ''}>${tr('da.edit.' + v)}</option>`)}</select></label></div>
      <div class="da-sections"><p class="cw-label">${tr('da.canRead')}</p><div class="st-grid">${SECTIONS.map((x) => html`<label class="sx-check"><input type="checkbox" class="da-sec" value="${x}" ${(p.sections || []).includes(x) ? html`checked` : ''}> ${tr('da.sec.' + x)}</label>`)}</div>
        <p class="hint">${tr('da.always')}</p></div></fieldset>
    ${POWER_GROUPS.map(([g, keys]) => html`<fieldset class="st-block"><legend>${tr('st.group.' + g)}</legend><div class="st-grid">${keys.map((x) => html`<label class="sx-check"><input type="checkbox" class="da-extra" value="${x}" ${p[x] ? html`checked` : ''}> ${tr('da.x.' + x)}</label>`)}</div></fieldset>`)}
    <p class="hint">${tr('st.adminOnly')}</p>
    ${isNew ? '' : html`<p class="form-msg" data-msg></p><div class="sx-actions is-start"><button type="button" class="btn btn--line" data-acc-close>${tr('ct.cancelEdit')}</button><button type="button" class="btn btn--primary" data-acc-save="${key}">${tr('da.save')}</button></div>`}</div>`;
  // keep the boxes consistent while the Admin clicks (same rules as the server)
  const sync = (card, changed) => {
    if (!card) return;
    const read = $('.da-read', card), edit = $('.da-edit', card), secs = $$('.da-sec', card), x = (k) => $(`.da-extra[value="${k}"]`, card);
    const editAll = edit.value === 'all', linkOn = x('link').checked || x('logins').checked;
    const needsRead = ['export', 'reserve', 'discount', 'payment', 'reports', 'block', 'cancelContract', 'deletePayments', 'assignCollector'].some((k) => x(k).checked);
    if (editAll) { read.checked = true; secs.forEach((sx) => { sx.checked = true; }); }
    if (linkOn || needsRead) read.checked = true;
    const acc = secs.find((sx) => sx.value === 'account'); if (linkOn && acc) acc.checked = true;
    read.disabled = editAll || linkOn || needsRead;
    secs.forEach((sx) => { sx.disabled = editAll || !read.checked || (linkOn && sx.value === 'account'); });
    $('.da-sections', card).classList.toggle('is-off', !read.checked);
    if (changed) { const m = $('[data-msg]', card); if (m) { m.textContent = tr('da.unsaved'); m.className = 'form-msg is-error'; } }
  };
  const readAcc = (card) => { const b = { read: $('.da-read', card).checked, add: $('.da-add', card).checked, edit: $('.da-edit', card).value, sections: $('.da-read', card).checked ? $$('.da-sec', card).filter((x) => x.checked).map((x) => x.value) : [] }; // no reading, no parts (same rule as the server)
    $$('.da-extra', card).forEach((x) => { b[x.value] = x.checked; }); return b; };
  const hours = (wh) => { wh = wh || {}; const on_ = (d) => !wh.days || !wh.days.length || wh.days.includes(d);
    return html`<fieldset class="st-block st-hours"><legend>${tr('wh.title')}</legend><p class="hint">${tr('wh.hint')}</p>
      <div class="st-row-ctl"><label class="field"><span>${tr('wh.from')}</span><input type="time" class="input wh-from" value="${wh.from || ''}"></label><label class="field"><span>${tr('wh.to')}</span><input type="time" class="input wh-to" value="${wh.to || ''}"></label></div>
      <div class="st-grid">${WH_DAYS.map((d) => html`<label class="sx-check"><input type="checkbox" class="wh-day" value="${d}" ${on_(d) ? html`checked` : ''}> ${tr('wh.d' + d)}</label>`)}</div></fieldset>`; };
  const readHours = (el) => ({ from: $('.wh-from', el).value, to: $('.wh-to', el).value, days: $$('.wh-day', el).filter((x) => x.checked).map((x) => Number(x.value)) });
  const sel = (name, opts, cur_, first) => html`<select class="input" name="${name}" required><option value="">${first}</option>${opts.map(([v, l]) => html`<option value="${v}" ${v === cur_ ? html`selected` : ''}>${l}</option>`)}</select>`;
  const details = (s) => html`<form class="cw-form st-details" data-details="${s.username}" novalidate>
    <div class="field"><label>${tr('portal.fullname')}<input class="input" name="name" value="${s.name || ''}" required></label></div>
    <div class="field"><label>${tr('st.department')}${sel('department', DEPTS.map((d) => [d, tr('dept.' + d)]), s.department, tr('st.chooseDept'))}</label>${!s.department && s.jobTitle ? html`<p class="hint">${tr('st.oldTitle').replace('{t}', s.jobTitle)}</p>` : ''}</div>
    <div class="field"><label>${tr('st.level')}${sel('level', LEVELS.map((l) => [l, tr('lvl.' + l)]), s.level, tr('st.chooseLevel'))}</label></div>
    <div class="field"><label>${tr('portal.email')}<input class="input" name="email" type="email" dir="ltr" value="${s.email || ''}" required></label></div>
    <div class="field"><label>${tr('portal.phone')}<input class="input" name="phone" dir="ltr" inputmode="tel" value="${s.phone || ''}" required></label></div>
    <div class="field"><label>${tr('portal.address')}<input class="input" name="address" value="${s.address || ''}"></label></div>
    <div class="field"><label>${tr('st.newPassword')}<input class="input" name="password" type="password" autocomplete="new-password" placeholder="${tr('st.newPasswordPh')}"></label></div>
    <div class="cw-wide">${hours(s.workHours)}</div>
    <p class="form-msg cw-wide" data-msg></p><div class="sx-actions cw-wide is-start"><button type="button" class="btn btn--line" data-det-close>${tr('ct.cancelEdit')}</button><button type="submit" class="btn btn--primary">${tr('da.save')}</button></div></form>`;
  const order = (a, b) => { const di = (x) => { const i = DEPTS.indexOf(x.department); return i < 0 ? 9 : i; };
    return di(a) - di(b) || (a.level === 'manager' ? 0 : 1) - (b.level === 'manager' ? 0 : 1) || String(a.name || '').localeCompare(String(b.name || ''), 'ar'); };
  const draw = () => {
    if (!alive) return;
    render($('[data-st-list]', box), html`<article class="sx-card st-person is-admin"><div class="st-who"><b>${tr('admin.bootstrapAccount')}</b><span class="sx-tag is-ink">${tr('menu.roleAdmin')}</span></div><p class="sx-muted">${tr('st.adminAll')}</p></article>
      ${list.length ? [...list].sort(order).map((s) => { const sum = summary(s.access || {});
        return html`<article class="sx-card st-person ${s.active ? '' : 'is-stopped'}" data-key="${s.username}">
          <div class="st-who"><b>${s.name || s.username}</b> <span class="sx-muted" dir="ltr">@${s.username}</span><span class="sx-tag ${s.level === 'manager' ? 'is-ink' : ''}">${position(s) || tr('st.noPosition')}</span>
            ${s.builtIn ? html`<span class="sx-tag">${tr('st.builtIn')}</span>` : ''}${s.active ? '' : html`<span class="sx-tag is-red">${tr('st.stopped')}</span>`}${s.workHours && s.workHours.from ? html`<span class="sx-muted">${icon('clock')} ${hoursText(s.workHours)}</span>` : ''}${s.extraUntil ? html`<span class="sx-tag">${tr('xt.until').replace('{t}', new Date(s.extraUntil).toLocaleTimeString(lang() === 'ar' ? 'ar-EG' : 'en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit' }))}</span>` : ''}</div>
          <div class="st-sum">${sum.length ? sum.map((x) => html`<span class="sx-pill">${x}</span>`) : html`<span class="sx-muted">${tr('da.sum.none')}</span>`}</div>
          <div class="sx-actions is-start"><button type="button" class="btn btn--primary" data-acc-open="${s.username}" aria-expanded="${openAcc === s.username}">${tr('st.access')}</button>
            ${s.builtIn ? '' : html`<button type="button" class="btn btn--line" data-det-open="${s.username}" aria-expanded="${openDet === s.username}">${tr('st.details')}</button>
              <button type="button" class="btn btn--line" data-active="${s.username}">${tr(s.active ? 'st.stop' : 'st.activate')}</button>
              <button type="button" class="btn btn--quiet sx-neg" data-st-del="${s.username}">${tr('admin.remove')}</button>`}</div>
          ${openAcc === s.username ? editor(s.username, s.access || {}, false) : ''}${openDet === s.username ? details(s) : ''}</article>`; }) : html`<p class="hint">${tr('admin.noStaff')}</p>`}`);
    if (openAcc) sync($(`[data-acc="${CSS.escape(openAcc)}"]`, box), false);
  };
  const load = async (flashKey) => {
    try { list = await api('/staff'); } catch (e) { render($('[data-st-list]', box), loadError(e)); return; }
    draw(); enterItems($$('[data-key]', box));
    if (flashKey) flash($(`[data-key="${CSS.escape(flashKey)}"]`, box));
  };
  render(box, html`<div class="st-cols"><section><h2 class="sx-h2">${tr('st.title')}</h2><div data-st-list><div class="sx-sk"><div class="sx-sk-row"><span class="sk" style="width:60%"></span></div></div></div></section>
    <form class="sx-card st-new" data-st-new novalidate><h2 class="sx-h2">${tr('admin.createStaffBtn')}</h2><div class="cw-form">
      <div class="field"><label>${tr('portal.fullname')}<input class="input" name="name" required></label></div>
      <div class="field"><label>${tr('st.department')}${sel('department', DEPTS.map((d) => [d, tr('dept.' + d)]), '', tr('st.chooseDept'))}</label></div>
      <div class="field"><label>${tr('st.level')}${sel('level', LEVELS.map((l) => [l, tr('lvl.' + l)]), 'employee', tr('st.chooseLevel'))}</label></div>
      <div class="field"><label>${tr('portal.username')}<input class="input" name="username" dir="ltr" autocomplete="off" required></label></div>
      <div class="field"><label>${tr('portal.password')}<input class="input" name="password" type="password" autocomplete="new-password" required></label><p class="hint">${tr('portal.passwordHint')}</p></div>
      <div class="field"><label>${tr('portal.email')}<input class="input" name="email" type="email" dir="ltr" required></label></div>
      <div class="field"><label>${tr('portal.phone')}<input class="input" name="phone" dir="ltr" inputmode="tel" required></label></div></div>
      ${hours(null)}<h3 class="sx-h2">${tr('st.accessTitle')}</h3><p class="hint">${tr('st.accessHint')}</p>${editor('__new__', {}, true)}
      <p class="form-msg" data-msg></p><div class="sx-actions is-start"><button type="submit" class="btn btn--primary">${tr('admin.createStaffBtn')}</button></div></form></div>`);
  sync($('[data-acc="__new__"]', box), false);
  box.addEventListener('change', (e) => { const card = e.target.closest('[data-acc]'); if (card) sync(card, card.dataset.acc !== '__new__'); }, on);
  box.addEventListener('click', async (e) => {
    const t = e.target;
    const ao = t.closest('[data-acc-open]'); if (ao) { openAcc = openAcc === ao.dataset.accOpen ? null : ao.dataset.accOpen; openDet = null; draw(); return; }
    const dop = t.closest('[data-det-open]'); if (dop) { openDet = openDet === dop.dataset.detOpen ? null : dop.dataset.detOpen; openAcc = null; draw(); return; }
    if (t.closest('[data-acc-close], [data-det-close]')) { openAcc = null; openDet = null; draw(); return; }
    const sv = t.closest('[data-acc-save]');
    if (sv) { const key = sv.dataset.accSave, card = $(`[data-acc="${CSS.escape(key)}"]`, box);
      await busy(sv, async () => { try { await api('/staff/' + encodeURIComponent(key) + '/access', { method: 'PUT', body: readAcc(card) }); openAcc = null; toast(tr('da.saved')); load(key); }
        catch (x) { const m = $('[data-msg]', card); m.textContent = errorText(x); m.className = 'form-msg is-error'; } }); return; }
    const act = t.closest('[data-active]');
    if (act) { const s = list.find((x) => x.username === act.dataset.active);
      if (!(await confirmBox({ title: act.textContent.trim(), text: tr(s.active ? 'st.stopConfirm' : 'st.activateConfirm'), danger: s.active, ok: act.textContent.trim() }))) return;
      await busy(act, async () => { try { await api('/staff/' + encodeURIComponent(s.username), { method: 'PATCH', body: { active: !s.active } }); load(s.username); } catch (x) { toast(errorText(x), 'error'); } }); return; }
    const dl = t.closest('[data-st-del]');
    if (dl) { if (!(await confirmBox({ title: tr('admin.remove'), text: tr('st.removeConfirm'), danger: true, ok: tr('admin.remove') }))) return;
      await busy(dl, async () => { try { await api('/staff/' + encodeURIComponent(dl.dataset.stDel), { method: 'DELETE' }); toast(tr('sx.st.removed')); load(); } catch (x) { toast(errorText(x), 'error'); } }); }
  }, on);
  box.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, msg = $('[data-msg]', f), btn = $('button[type="submit"]', f);
    const fail = (text) => { msg.textContent = text; msg.className = 'form-msg is-error'; msg.setAttribute('role', 'alert'); };
    if (f.matches('[data-details]')) {
      if (!f.department.value || !f.level.value) { fail(tr('st.positionNeeded')); return; }
      const body = { name: f.name.value.trim(), department: f.department.value, level: f.level.value, email: f.email.value.trim(), phone: f.phone.value.trim(), address: f.address.value.trim(), workHours: readHours(f) };
      if (f.password.value) { if (!strongPassword(f.password.value)) { fail(tr('err.weakPassword')); return; } body.password = f.password.value; }
      await busy(btn, async () => { try { await api('/staff/' + encodeURIComponent(f.dataset.details), { method: 'PATCH', body }); openDet = null; toast(tr('da.saved')); load(f.dataset.details); } catch (x) { fail(errorText(x)); } });
      return;
    }
    if (!f.matches('[data-st-new]')) return;
    if (!f.reportValidity()) return;
    if (!strongPassword(f.password.value)) { fail(tr('err.weakPassword')); return; }
    if (!f.department.value || !f.level.value) { fail(tr('st.positionNeeded')); return; }
    const access = readAcc($('[data-acc="__new__"]', f));
    const anything = access.read || access.add || access.edit !== 'none' || Object.values(access).some((v) => v === true);
    if (!anything && !(await confirmBox({ title: tr('admin.createStaffBtn'), text: tr('st.noAccessConfirm'), ok: tr('admin.createStaffBtn') }))) return;
    await busy(btn, async () => {
      try {
        const made = await api('/staff', { method: 'POST', body: { name: f.name.value.trim(), username: f.username.value.trim(), password: f.password.value, department: f.department.value, level: f.level.value,
          email: f.email.value.trim(), phone: f.phone.value.trim(), workHours: readHours($('.st-hours', f)), access } });
        toast(tr('st.createdWithAccess').replace('{u}', made.username));
        // a fresh, empty form for the next person: this tab's listeners go, a new copy of the tab takes over
        ac.abort(); alive = false; cleanupTab = employees(box);
        flash($(`[data-key="${CSS.escape(made.username)}"]`, box));
      } catch (x) { fail(errorText(x)); }
    });
  }, on);
  load();
  return () => { alive = false; ac.abort(); };
}

/* ---------- dropdown lists ---------- */
function lists(box) {
  const ac = new AbortController(), on = { signal: ac.signal };
  const st = { key: 'payMethod', rows: [], dirty: false, all: {} };
  const copy = (key) => JSON.parse(JSON.stringify(st.all[key] || LISTS[key][1].map((v) => ({ value: v, en: '', ar: '', hidden: false, builtIn: true }))));
  const load = async () => { try { st.all = (await api('/lists')) || {}; } catch (e) { render(box, loadError(e)); return false; } st.rows = copy(st.key); st.dirty = false; return true; };
  const draw = (note) => {
    const [kind] = LISTS[st.key], named = kind !== 'text';
    const valueHead = kind === 'text' ? tr('dd.option') : kind === 'number' ? tr('dd.number') : tr('dd.default');
    const ph = (o, l) => ((o.builtIn || kind === 'number') && o.value !== '' && o.value != null ? defaultLabel(st.key, o.value, l) : '');
    render(box, html`<div class="sx-card st-lists"><div class="field st-pick"><label for="ddPick">${tr('dd.list')}</label><select id="ddPick" data-dd-pick>${Object.keys(LISTS).map((k) => html`<option value="${k}" ${k === st.key ? html`selected` : ''}>${tr('dd.l.' + k)}</option>`)}</select></div>
      <p class="hint">${tr('dd.w.' + st.key)}<br>${tr('dd.k.' + kind)}</p>
      <div class="cw-scroll"><table class="cw-grid bk-ep"><thead><tr><th><span class="sr-only">${tr('dd.up')}</span></th><th>${valueHead}</th>${named ? html`<th>${tr('dd.nameEn')}</th><th>${tr('dd.nameAr')}</th>` : ''}<th>${tr('dd.show')}</th><th><span class="sr-only">${tr('admin.remove')}</span></th></tr></thead>
        <tbody>${st.rows.map((o, i) => { const editValue = kind === 'text' || kind === 'number';
          return html`<tr class="${o.hidden ? 'is-off' : ''}" data-i="${i}"><td class="st-move"><button type="button" class="icon-btn" data-dd-move="-1" ${i === 0 ? html`disabled` : ''} aria-label="${tr('dd.up')}">↑</button><button type="button" class="icon-btn" data-dd-move="1" ${i === st.rows.length - 1 ? html`disabled` : ''} aria-label="${tr('dd.down')}">↓</button></td>
            <td>${editValue ? html`<input class="input" data-dd="value" ${kind === 'number' ? html`type="number" min="1" step="1"` : html`maxlength="60" dir="auto"`} value="${o.value ?? ''}" aria-label="${valueHead}">` : o.isNew ? html`<span class="sx-tag">${tr('dd.new')}</span>` : o.builtIn ? defaultLabel(st.key, o.value) : o.ar || o.en || o.value}</td>
            ${named ? html`<td><input class="input" data-dd="en" maxlength="60" dir="ltr" value="${o.en || ''}" placeholder="${ph(o, 'en')}" aria-label="${tr('dd.nameEn')}"></td><td><input class="input" data-dd="ar" maxlength="60" dir="rtl" value="${o.ar || ''}" placeholder="${ph(o, 'ar')}" aria-label="${tr('dd.nameAr')}"></td>` : ''}
            <td><input type="checkbox" data-dd="hidden" ${o.hidden ? '' : html`checked`} aria-label="${tr('dd.show')}"></td>
            <td>${editValue || o.isNew ? html`<button type="button" class="btn btn--quiet" data-dd-rm>${tr('admin.remove')}</button>` : ''}</td></tr>`; })}</tbody></table></div>
      ${kind !== 'fixed' ? html`<button type="button" class="btn btn--line" data-dd-add>${tr('dd.add')}</button>` : ''}
      <p class="form-msg ${st.dirty ? 'is-error' : 'is-ok'}" data-msg aria-live="polite">${note || (st.dirty ? tr('dd.unsaved') : '')}</p>
      <div class="sx-actions is-start"><button type="button" class="btn btn--quiet" data-dd-reset>${tr('dd.reset')}</button><button type="button" class="btn btn--primary" data-dd-save>${tr('dd.save')}</button></div></div>`);
  };
  const dirty = () => { st.dirty = true; const m = $('[data-msg]', box); m.textContent = tr('dd.unsaved'); m.className = 'form-msg is-error'; };
  box.addEventListener('input', (e) => { const f = e.target.dataset.dd, row = e.target.closest('[data-i]'); if (!f || !row) return; const o = st.rows[Number(row.dataset.i)];
    if (f === 'hidden') { o.hidden = !e.target.checked; row.classList.toggle('is-off', o.hidden); } else o[f] = e.target.value; dirty(); }, on);
  box.addEventListener('change', async (e) => {
    if (e.target.matches('[data-dd="hidden"]')) { e.target.dispatchEvent(new Event('input', { bubbles: true })); return; }
    if (!e.target.matches('[data-dd-pick]')) return;
    if (st.dirty && !(await confirmBox({ title: tr('dd.title'), text: tr('dd.leave'), ok: tr('sx.ct.discardOk') }))) { e.target.value = st.key; return; }
    st.key = e.target.value; st.rows = copy(st.key); st.dirty = false; draw();
  }, on);
  box.addEventListener('click', async (e) => {
    const t = e.target, row = t.closest('[data-i]'), i = row ? Number(row.dataset.i) : -1;
    const mv = t.closest('[data-dd-move]'); if (mv) { const j = i + Number(mv.dataset.ddMove); [st.rows[i], st.rows[j]] = [st.rows[j], st.rows[i]]; st.dirty = true; draw(); $(`[data-i="${j}"] [data-dd-move]`, box)?.focus(); return; }
    if (t.closest('[data-dd-rm]')) { st.rows.splice(i, 1); st.dirty = true; draw(); return; }
    if (t.closest('[data-dd-add]')) { st.rows.push({ value: LISTS[st.key][0] === 'coded' ? null : '', en: '', ar: '', hidden: false, builtIn: false, isNew: true }); st.dirty = true; draw(); $$('tbody tr:last-child input:not([type="checkbox"])', box)[0]?.focus(); return; }
    const sv = t.closest('[data-dd-save]');
    if (sv) { const kind = LISTS[st.key][0];
      const options = st.rows.map((o) => ({ value: kind === 'number' ? Number(o.value) : o.value, en: (o.en || '').trim(), ar: (o.ar || '').trim(), hidden: !!o.hidden }));
      await busy(sv, async () => { try { await api('/lists/' + encodeURIComponent(st.key), { method: 'PUT', body: { options } }); await load(); draw(tr('dd.saved')); toast(tr('dd.saved')); }
        catch (x) { const m = $('[data-msg]', box); m.textContent = errorText(x); m.className = 'form-msg is-error'; } }); return; }
    if (t.closest('[data-dd-reset]')) {
      if (!(await confirmBox({ title: tr('dd.reset'), text: tr('dd.resetAsk'), danger: true, ok: tr('dd.reset') }))) return;
      try { await api('/lists/' + encodeURIComponent(st.key), { method: 'DELETE' }); await load(); draw(tr('dd.saved')); } catch (x) { toast(errorText(x), 'error'); }
    }
  }, on);
  load().then((ok) => { if (ok) { draw(); enterItems([box.firstElementChild]); } });
  return () => ac.abort();
}

/* ---------- hotels (two of the dropdown lists) ---------- */
function hotels(box) {
  const ac = new AbortController(), on = { signal: ac.signal };
  const KEY = { makkah: 'hotelMakkah', madinah: 'hotelMadinah' };
  let all = {};
  const names = (city) => (all[KEY[city]] || []).filter((o) => !o.hidden).map((o) => String(o.value));
  const draw = () => render(box, html`<div class="st-hotels">${['makkah', 'madinah'].map((c) => html`<section class="sx-card"><h2 class="sx-h2">${tr('dd.l.' + KEY[c])} <span class="sx-muted">(${num(names(c).length)})</span></h2>
      <ul class="st-hotel-list">${names(c).length ? names(c).map((n) => html`<li><bdi>${n}</bdi><button type="button" class="icon-btn" data-ht-del="${c}" data-name="${n}" aria-label="${tr('admin.remove')}: ${n}">${icon('close')}</button></li>`) : html`<li class="hint">${tr('ht.none')}</li>`}</ul>
      <form class="cw-inline" data-ht-add="${c}" novalidate><label class="sr-only" for="ht-${c}">${tr('ht.addPh')}</label><input id="ht-${c}" class="input" name="name" maxlength="60" dir="auto" required placeholder="${tr('ht.addPh')}"><button type="submit" class="btn btn--primary">${tr('ht.add')}</button></form></section>`)}</div>`);
  const save = async (city, values, btn) => busy(btn, async () => {
    try { await api('/lists/' + KEY[city], { method: 'PUT', body: { options: values.map((v) => ({ value: v })) } }); all = (await api('/lists')) || {}; draw(); toast(tr('dd.saved')); } catch (x) { toast(errorText(x), 'error'); }
  });
  box.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, city = f.dataset.htAdd, name = f.name.value.replace(/\s+/g, ' ').trim();
    if (!name) { f.name.focus(); return; }
    if (names(city).some((v) => v.toLowerCase() === name.toLowerCase())) { toast(tr('ht.exists'), 'error'); return; }
    await save(city, [...names(city), name], $('button', f));
    $(`#ht-${city}`, box)?.focus();
  }, on);
  box.addEventListener('click', async (e) => {
    const d = e.target.closest('[data-ht-del]'); if (!d) return;
    if (!(await confirmBox({ title: tr('admin.remove'), text: tr('ht.removeAsk').replace('{n}', d.dataset.name), danger: true, ok: tr('admin.remove') }))) return;
    await save(d.dataset.htDel, names(d.dataset.htDel).filter((v) => v !== d.dataset.name), d);
  }, on);
  (async () => { try { all = (await api('/lists')) || {}; draw(); enterItems($$('.sx-card', box)); await loadLists(); } catch (e) { render(box, loadError(e)); } })();
  return () => ac.abort();
}

/* ---------- backups ---------- */
function backups(box) {
  const ac = new AbortController(), on = { signal: ac.signal };
  const size = (b) => (b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.round(b / 1024) + ' KB');
  const load = async () => {
    let d;
    try { d = await api('/backups'); } catch (e) { render($('[data-bu]', box), loadError(e)); return; }
    render($('[data-bu]', box), d.backups.length ? html`<table class="cw-grid"><thead><tr><th>${tr('bu.date')}</th><th>${tr('bu.size')}</th><th><span class="sr-only">${tr('bu.download')}</span></th></tr></thead>
      <tbody>${d.backups.map((b) => html`<tr><td>${new Date(b.createdAt).toLocaleString(lang() === 'ar' ? 'ar-EG' : 'en-GB')}</td><td dir="ltr">${size(b.size)}</td><td><button type="button" class="btn btn--line" data-bu-get="${b.file}">${tr('bu.download')}</button></td></tr>`)}</tbody></table>`
      : html`<p class="hint">${tr('bu.none')}</p>`);
  };
  render(box, html`<section class="sx-card st-backups"><h2 class="sx-h2">${tr('bu.title')}</h2><p class="hint">${tr('bu.hint')}</p>
    <div class="sx-actions is-start"><button type="button" class="btn btn--primary" data-bu-now>${tr('bu.now')}</button></div><div data-bu><div class="sx-sk"><div class="sx-sk-row"><span class="sk" style="width:50%"></span></div></div></div></section>`);
  box.addEventListener('click', async (e) => {
    const now = e.target.closest('[data-bu-now]');
    if (now) { await busy(now, async () => { try { await api('/backups', { method: 'POST' }); toast(tr('bu.done')); load(); } catch (x) { toast(errorText(x), 'error'); } }); return; }
    const g = e.target.closest('[data-bu-get]');
    if (g) await busy(g, () => download('/backups/' + encodeURIComponent(g.dataset.buGet), g.dataset.buGet).catch((x) => toast(errorText(x), 'error')));
  }, on);
  load();
  return () => ac.abort();
}

/* ---------- the security log ---------- */
function log(box) {
  const ac = new AbortController(), on = { signal: ac.signal };
  const KINDS = ['', 'login', 'password', 'staff', 'data'];
  let kind = '', seq = 0;
  const when = (d) => new Date(d).toLocaleString(lang() === 'ar' ? 'ar-EG' : 'en-GB', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const bad = (a) => /^login\.(fail|locked|offHours)$/.test(a);
  const load = async () => {
    const my = ++seq;
    render(box, html`<section class="sx-card st-log"><h2 class="sx-h2">${tr('au.title')}</h2><div class="sx-actions is-start" role="group" aria-label="${tr('au.title')}">${KINDS.map((k) => html`<button type="button" class="rp-pick ${k === kind ? 'is-on' : ''}" aria-pressed="${k === kind}" data-au="${k}">${tr('au.k.' + (k || 'all'))}</button>`)}</div><div data-au-list><div class="sx-sk"><div class="sx-sk-row"><span class="sk" style="width:60%"></span></div></div></div></section>`);
    let rows;
    try { rows = await api('/audit' + (kind ? '?kind=' + kind : '')); } catch (e) { if (my === seq) render($('[data-au-list]', box), loadError(e)); return; }
    if (my !== seq) return;
    render($('[data-au-list]', box), rows.length ? html`<div class="cw-scroll st-log-wrap"><table class="cw-grid"><thead><tr><th>${tr('au.when')}</th><th>${tr('au.what')}</th><th>${tr('au.who')}</th><th>${tr('au.target')}</th><th>${tr('au.detail')}</th><th>${tr('au.ip')}</th></tr></thead>
      <tbody>${rows.map((r) => html`<tr class="${bad(r.action) ? 'is-bad' : ''}"><td class="sx-mono">${when(r.at)}</td><td>${tr('au.a.' + r.action) !== 'au.a.' + r.action ? tr('au.a.' + r.action) : r.action}</td>
        <td><bdi>${r.by || '—'}</bdi></td><td><bdi>${r.target || '—'}</bdi></td><td><bdi>${r.detail || ''}</bdi></td><td class="sx-mono sx-muted"><bdi>${r.ip || ''}</bdi></td></tr>`)}</tbody></table></div>` : html`<p class="hint">${tr('au.none')}</p>`);
  };
  box.addEventListener('click', (e) => { const b = e.target.closest('[data-au]'); if (b) { kind = b.dataset.au; load(); } if (e.target.closest('[data-retry]')) load(); }, on);
  load();
  return () => ac.abort();
}
