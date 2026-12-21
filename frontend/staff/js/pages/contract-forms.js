// New contract / edit the whole contract (staff-rebuild.md 5.2 item 8). Same fields, checks and requests as the
// first dashboard (frontend/staff/js/app.js@before-staff-switch 4789-5179, 8234-8313): end date and Umrah count worked out until
// typed, cash = deposit is the price, the installment plan must add up, the same client on other contracts
// (to fill the form and link the account), the next Ref, and the server's field errors next to each field.
import { html, render, $, $$ } from '../../../js/core/html.js';
import { api } from '../../../js/core/api.js';
import { tr } from '../../../js/core/i18n.js';
import { getUser } from '../../../js/core/session.js';
import { num, money, date, sep, count } from '../../../js/core/format.js';
import { loadLists, values as listValues, options as listOptions, hidden as listHidden } from '../../../js/core/lists.js';
import { icon } from '../../../js/ui/icons.js';
import { shake } from '../../../js/motion/motion.js';
import { loadCollectors, collectorOptions } from '../core/collectors.js';
import { openDialog, confirmBox } from '../ui/dialog.js';
import { busy, errorText, toast } from '../ui/feedback.js';
import { pop, flash } from '../motion/staff-motion.js';

// Same date rules as the server and the company sheet.
function addMonths(d, months) {
  const [y, m, day] = d.split('-').map(Number);
  const total = (m - 1) + months;
  const year = y + Math.floor(total / 12), month = ((total % 12) + 12) % 12;
  const dd = Math.min(day, new Date(Date.UTC(year, month + 1, 0)).getUTCDate());
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
}
function minusOneDay(d) { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() - 1); return x.toISOString().slice(0, 10); }

/** Open the form: editing = a contract (its full data) or null for a new one. onSaved(contractNo). */
export async function openContractForm(editing, { onSaved, offices = [] } = {}) {
  await loadLists();
  let dirty = false;
  const same = { key: '', list: [], link: '', chosen: false };
  const dlg = openDialog({
    title: editing ? tr('ct.form.editTitle').replace('{n}', num(editing.contractNo)) : tr('ct.form.title'),
    wide: true,
    body: formView(editing, offices),
    beforeClose: () => (dirty ? confirmBox({ title: tr('sx.ct.discardTitle'), text: tr('ct.form.discard'), danger: true, ok: tr('sx.ct.discardOk') }) : true)
  });
  const f = $('form', dlg.el);
  const input = (path) => $(`[data-path="${CSS.escape(path)}"]`, f);
  const val = (path) => { const el = input(path); return el ? el.value.trim() : ''; };
  const n = (path) => { const v = val(path); return v === '' ? null : Number(v); };

  if (editing) fill(f, editing);
  loadCollectors().then(() => { const s = input('team.collector'); if (s) { const cur = s.value || (editing && editing.team && editing.team.collector) || ''; render(s, collectorOptions(cur)); s.value = cur; } });
  if (!editing) {
    api('/contracts/next-ref').then(({ ref }) => {
      const el = input('ref');
      if (!el || el.value || ref == null || ref === '') return;
      el.value = ref; el.dataset.auto = '1';
      el.addEventListener('input', () => { delete el.dataset.auto; }, { once: true });
    }).catch(() => {});
  }
  setType(); recalc();
  setTimeout(() => (editing ? input('client.name') : input('contractNo'))?.focus(), 60);

  function setType() {
    const cash = val('purchaseType') === 'cash';
    f.classList.toggle('is-cash', cash);
    const dep = input('deposit');
    dep.readOnly = cash; dep.required = !cash;
    ['installmentEveryMonths', 'firstDueDate'].forEach((p) => { input(p).required = !cash; });
    if (!cash && !$('[data-plan-rows]', f).children.length) addRow();
    recalc();
  }
  function addRow(c = '', a = '') {
    const rows = $('[data-plan-rows]', f);
    if (rows.children.length >= 10) return;
    const div = document.createElement('div');
    render(div, planRow(c, a));
    const row = div.firstElementChild;
    rows.appendChild(row);
    pop(row);
  }
  // live helpers: the end date, the Umrah count, the cash deposit, the plan check
  function recalc(e) {
    const t = e && e.target;
    if (t && t.dataset && /^client\.(phones\.\d|idNumber)$/.test(t.dataset.path || '') && !editing) sameSoon();
    const errBox = t && t.closest && t.closest('.is-error');
    if (errBox) { errBox.classList.remove('is-error'); $$('.field-err', errBox).forEach((x) => x.remove()); }
    if (t && t.dataset && ['endOfContract', 'umrahCount'].includes(t.dataset.path) && e.type === 'input') t.dataset.touched = t.value ? '1' : '';
    const start = val('contractDate'), years = n('yearsOfContract'), nights = n('nights');
    const end = input('endOfContract');
    if (!end.dataset.touched) end.value = start && years > 0 ? minusOneDay(addMonths(start, Math.round(years * 12))) : '';
    const umrah = input('umrahCount');
    if (!umrah.dataset.touched) umrah.value = nights > 0 ? Math.floor(nights / 9) : '';
    const price = n('purchasePrice') || 0;
    if (f.classList.contains('is-cash')) input('deposit').value = price || '';
    const deposit = n('deposit') || 0;
    const depCol = input('depositCollected');
    if (!depCol.value) depCol.placeholder = deposit ? String(deposit) : '';
    const check = $('[data-plan-check]', f);
    if (f.classList.contains('is-cash')) { check.textContent = ''; check.className = 'cf-check'; return; }
    let total = 0, cnt = 0;
    $$('.cf-plan-row', f).forEach((row) => {
      const c = Number($('[data-plan="count"]', row).value) || 0, a = Number($('[data-plan="amount"]', row).value) || 0;
      const box = $('[data-plan="count"]', row).closest('.field');
      box.classList.toggle('is-error', c > 600);
      total += c * a; cnt += c;
    });
    $('[data-add-row]', f).disabled = $('[data-plan-rows]', f).children.length >= 10;
    const should = price - deposit;
    if (!price && !total) { check.textContent = ''; check.className = 'cf-check'; return; }
    const ok = total === should && total > 0;
    const first = val('firstDueDate'), every = Number(val('installmentEveryMonths')) || 0;
    const info = cnt && first && every ? `${sep()}${tr('ct.form.planInfo').replace('{n}', num(cnt)).replace('{d}', date(addMonths(first, (cnt - 1) * every)))}` : '';
    const was = check.classList.contains('is-ok');
    check.className = 'cf-check ' + (ok ? 'is-ok' : 'is-bad');
    check.textContent = ok ? `✓ ${tr('ct.form.planTotal')}: ${money(total)} = ${tr('ct.form.planShould')}${info}`
      : `${tr('ct.form.planTotal')}: ${money(total)}${sep()}${tr('ct.form.planShould')}: ${money(should)}${info}`;
    if (ok && !was) pop(check);
  }

  /* ---------- the same client on other contracts (new contracts only) ---------- */
  let sameTimer = null;
  function sameSoon() { clearTimeout(sameTimer); sameTimer = setTimeout(sameCheck, 450); }
  async function sameCheck() {
    const phones = [0, 1, 2].map((i) => val('client.phones.' + i).replace(/[^\d+]/g, '')).filter((p) => p.replace(/\D/g, '').length >= 10);
    const id = val('client.idNumber').replace(/\D/g, '');
    const key = phones.join(',') + '|' + (id.length >= 6 ? id : '');
    if (key === same.key) return;
    same.key = key;
    if (!phones.length && id.length < 6) { same.list = []; sameDraw(); return; }
    let list = [];
    try { list = await api('/contracts/same-client?' + new URLSearchParams({ phones: phones.join(','), id: id.length >= 6 ? id : '' })); } catch (e) { list = []; }
    if (key !== same.key) return;
    same.list = list;
    const accounts = sameAccounts();
    // suggest the account on a contract with the same national ID (a shared mobile can be family)
    if (!same.chosen) { const byId = list.find((x) => x.account && x.by.includes('id')); same.link = byId ? byId.account.username : ''; }
    if (same.link && !accounts.some((a) => a.username === same.link)) same.link = '';
    sameDraw();
  }
  function sameAccounts() {
    const seen = new Map();
    same.list.forEach((x) => { if (x.account && !seen.has(x.account.username)) seen.set(x.account.username, x.account); });
    return [...seen.values()];
  }
  function sameDraw() {
    const box = $('[data-same]', f);
    if (!box) return;
    const list = same.list;
    box.hidden = !list.length;
    if (!list.length) { render(box, ''); same.link = ''; return; }
    const accounts = sameAccounts();
    render(box, html`<p class="cf-same-head">${icon('users')} <b>${count(list.length > 1 ? 'ns.titleMany' : 'ns.title', list.length)}</b></p>
      <ul class="cf-same-list">${list.map((x, i) => html`<li><span class="sx-mono">${num(x.contractNo)}</span> <bdi>${(x.client && x.client.name) || '—'}</bdi>
        ${x.by.map((b) => html`<span class="sx-tag ${b === 'id' ? 'is-red' : 'is-gold'}">${tr(b === 'id' ? 'ns.byId' : 'ns.byPhone')}</span>`)}
        <span class="sx-muted">${x.account ? html`<bdi dir="ltr">@${x.account.username}</bdi>` : tr('ns.noAccount')}</span>
        <button type="button" class="btn btn--quiet" data-use-client="${i}">${tr('ns.useDetails')}</button></li>`)}</ul>
      ${accounts.length ? html`<fieldset class="cf-same-link"><legend>${tr('ns.linkQ')}</legend>
        ${accounts.map((a) => html`<label class="sx-check"><input type="radio" name="sameLink" value="${a.username}" ${same.link === a.username ? html`checked` : ''}> ${tr('ns.linkTo')} <b dir="ltr">@${a.username}</b> ${a.name ? html`<bdi class="sx-muted">(${a.name})</bdi>` : ''}</label>`)}
        <label class="sx-check"><input type="radio" name="sameLink" value="" ${!same.link ? html`checked` : ''}> ${tr('ns.noLink')}</label>
        <p class="hint">${tr('ns.linkHint')}</p></fieldset>` : ''}`);
  }
  // fill the empty client fields from that contract (nothing typed is overwritten)
  function useClient(i) {
    const x = same.list[i];
    if (!x) return;
    const c = x.client || {};
    const put = (path, v) => { const el = input(path); if (el && !el.value.trim() && v != null && v !== '') el.value = String(v); };
    ['name', 'spouseName', 'job', 'nationality', 'idType', 'idNumber', 'email', 'address', 'area'].forEach((k) => put('client.' + k, c[k]));
    const typed = [0, 1, 2].map((k) => val('client.phones.' + k));
    (c.phones || []).filter((p) => !typed.includes(p)).forEach((p) => { const k = [0, 1, 2].find((j) => !val('client.phones.' + j)); if (k !== undefined) input('client.phones.' + k).value = p; });
    dirty = true;
    flash($('[data-client-section]', f));
    sameSoon();
  }

  /* ---------- reading, checking, saving ---------- */
  function collect() {
    const out = {};
    $$('[data-path]', f).forEach((el) => {
      const keys = el.dataset.path.split('.');
      let o = out;
      keys.forEach((k, i) => {
        const last = i === keys.length - 1, nextIdx = !last && /^\d+$/.test(keys[i + 1]);
        if (last) o[k] = el.value.trim();
        else { if (o[k] === undefined) o[k] = nextIdx ? [] : {}; o = o[k]; }
      });
    });
    out.installmentPlan = out.purchaseType === 'cash' ? [] : $$('.cf-plan-row', f).map((row) => ({ count: $('[data-plan="count"]', row).value.trim(), amount: $('[data-plan="amount"]', row).value.trim() }));
    return out;
  }
  function clearErrors() {
    $$('.is-error', f).forEach((el) => el.classList.remove('is-error'));
    $$('.field-err', f).forEach((el) => el.remove());
    const m = $('[data-msg]', f); m.textContent = ''; m.className = 'form-msg';
  }
  function fieldError(path, message) {
    let box;
    const plan = path.match(/^installmentPlan\.(\d+)\.(count|amount)$/);
    if (plan) { const row = $$('.cf-plan-row', f)[Number(plan[1])]; box = row && $(`[data-plan="${plan[2]}"]`, row).closest('.field'); }
    else { const el = input(path); box = el && el.closest('.field'); }
    if (!path.startsWith('installmentPlan') || plan) { /* ok */ }
    if (!box && path === 'installmentPlan') box = $('[data-plan-field]', f);
    if (!box) return null;
    box.classList.add('is-error');
    const p = document.createElement('p'); p.className = 'field-err'; p.textContent = message;
    box.appendChild(p);
    const ctl = $('input, select, textarea', box);
    if (ctl) ctl.setAttribute('aria-invalid', 'true');
    return box;
  }
  f.addEventListener('input', (e) => { dirty = true; recalc(e); });
  f.addEventListener('change', (e) => {
    if (e.target.dataset.path === 'purchaseType') setType();
    if (e.target.name === 'sameLink') { same.link = e.target.value; same.chosen = true; return; }
    recalc(e);
  });
  f.addEventListener('click', (e) => {
    if (e.target.closest('[data-add-row]')) { addRow(); dirty = true; recalc(); return; }
    const rm = e.target.closest('[data-remove-row]'); if (rm) { rm.closest('.cf-plan-row').remove(); dirty = true; recalc(); return; }
    const use = e.target.closest('[data-use-client]'); if (use) useClient(Number(use.dataset.useClient));
    if (e.target.closest('[data-form-cancel]')) dlg.el.dispatchEvent(new Event('cancel', { cancelable: true }));
  });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearErrors();
    // quick checks here first (the server checks everything again)
    let first = null;
    $$('[data-path][required]', f).forEach((el) => { if (!el.value.trim()) { const b = fieldError(el.dataset.path, tr('ct.form.required')); first = first || b; } });
    if (!f.classList.contains('is-cash')) $$('[data-plan="count"]', f).forEach((el, i) => { if (Number(el.value) > 600) { const b = fieldError(`installmentPlan.${i}.count`, tr('ct.form.planCountBig')); first = first || b; } });
    const msg = $('[data-msg]', f);
    if (first) { msg.textContent = tr('ct.form.fix'); msg.className = 'form-msg is-error'; shake(first); $('input, select, textarea', first)?.focus(); return; }
    await busy($('button[type="submit"]', f), async () => {
      try {
        const saved = editing
          ? await api('/contracts/' + encodeURIComponent(editing.contractNo) + '/full', { method: 'PUT', body: collect() })
          : await api('/contracts', { method: 'POST', body: Object.assign(collect(), { refAuto: input('ref').dataset.auto === '1', linkUsername: same.link || undefined }) });
        dirty = false;
        dlg.close();
        toast(tr(editing ? 'sx.ct.saved' : 'sx.ct.added'));
        if (onSaved) onSaved(saved.contractNo);
      } catch (err) {
        msg.textContent = errorText(err); msg.className = 'form-msg is-error'; msg.setAttribute('role', 'alert');
        let box = null;
        Object.entries((err.data && err.data.fields) || {}).forEach(([path, m]) => { const b = fieldError(path, m); box = box || b; });
        if (box) { shake(box); $('input, select, textarea', box)?.focus(); }
      }
    });
  });
}

/* ---------- the form ---------- */
function formView(editing, offices) {
  const req = html` <span class="cf-req" aria-hidden="true">*</span>`;
  const field = (path, label, { type = 'text', required = false, attrs = {}, hint = '', list = '', full = false } = {}) => {
    const id = 'cf-' + path.replace(/\./g, '-');
    return html`<div class="field ${full ? 'cf-full' : ''}"><label for="${id}">${label}${required ? req : ''}</label>
      <input id="${id}" type="${type}" data-path="${path}" ${type === 'tel' || type === 'email' ? html`dir="ltr"` : ''} ${required ? html`required aria-required="true"` : ''} ${list ? html`list="${list}"` : ''}
        ${Object.entries(attrs).map(([k, v]) => html` ${k}="${v}"`)}>${hint ? html`<p class="hint">${hint}</p>` : ''}</div>`;
  };
  const select = (path, label, opts, { required = false } = {}) => {
    const id = 'cf-' + path.replace(/\./g, '-');
    return html`<div class="field"><label for="${id}">${label}${required ? req : ''}</label><select id="${id}" data-path="${path}" ${required ? html`required` : ''}>
      ${opts.map((o) => html`<option value="${o.value}">${o.label}</option>`)}</select></div>`;
  };
  const listOf = (key, cur) => listOptions(key, cur);
  const money_ = { type: 'number', attrs: { min: '0', step: 'any', inputmode: 'decimal' } };
  const whole = { type: 'number', attrs: { min: '0', step: '1', inputmode: 'numeric' } };
  const auto = tr('ct.form.autoHint');
  const datalist = (id, vals) => html`<datalist id="${id}">${vals.map((v) => html`<option value="${v}"></option>`)}</datalist>`;
  const officeVals = [...new Set([...listValues('office'), ...offices.filter((o) => !listHidden('office', o))])];
  const e = editing || {};
  return html`<form class="cf" novalidate>
    <p class="hint">${tr('ct.form.sub')}${editing ? ' ' + tr('ct.form.noLocked') : ''}</p>
    ${datalist('cfOffices', officeVals)}${datalist('cfNationalities', listValues('nationality'))}${datalist('cfIdTypes', listValues('idType'))}${datalist('cfDelivery', listValues('delivery'))}
    <fieldset class="cf-sec"><legend>${tr('ct.sec.contract')}</legend><div class="cf-grid">
      ${field('contractNo', tr('ct.f.contractNo'), { required: true, attrs: { maxlength: '30', autocomplete: 'off', ...(editing ? { readonly: 'readonly' } : {}) } })}
      ${field('ref', tr('ct.f.ref'), { attrs: { maxlength: '30', inputmode: 'numeric' }, hint: editing ? '' : tr('ct.f.refHint') })}
      ${field('contractDate', tr('ct.f.contractDate'), { type: 'date', required: true })}
      ${field('yearsOfContract', tr('ct.f.years'), { ...whole, required: true, attrs: { min: '1', max: '30', step: '1', inputmode: 'numeric' } })}
      ${field('endOfContract', tr('ct.f.end'), { type: 'date', hint: auto })}
      ${field('nights', tr('ct.f.nights'), { ...whole, required: true, attrs: { min: '1', step: '1', inputmode: 'numeric' } })}
      ${field('umrahCount', tr('ct.f.umrahCount'), { ...whole, hint: auto })}
      ${select('hotelsLevel', tr('ct.f.hotels'), [{ value: '', label: '—' }, ...listOf('hotelsLevel', e.hotelsLevel)])}
      ${field('pax', tr('ct.f.pax'), { ...whole, attrs: { min: '1', step: '1', inputmode: 'numeric' } })}
      ${field('giftsAllowed', tr('ct.f.gifts'), { ...whole, attrs: { min: '0', max: '20', step: '1', value: '0', inputmode: 'numeric' }, hint: tr('ct.f.giftsHint') })}
      ${select('clientType', tr('ct.f.clientType'), listOf('clientType', e.clientType))}
      ${field('reportNo', tr('ct.f.reportNo'))}
      ${field('reportDate', tr('ct.f.reportDate'), { type: 'date' })}
      ${field('delivery.method', tr('ct.f.delivery'), { list: 'cfDelivery' })}
      ${field('delivery.date', tr('ct.f.deliveryDate'), { type: 'date' })}
    </div></fieldset>
    <fieldset class="cf-sec" data-client-section><legend>${tr('ct.sec.client')}</legend><div class="cf-grid">
      ${field('client.name', tr('ct.f.name'), { required: true, attrs: { dir: 'auto' }, full: true })}
      ${field('client.spouseName', tr('ct.f.spouse'), { attrs: { dir: 'auto' } })}
      ${field('client.job', tr('ct.f.job'), { attrs: { dir: 'auto' } })}
      ${field('client.nationality', tr('ct.f.nationality'), { list: 'cfNationalities', attrs: { dir: 'auto' } })}
      ${field('client.idType', tr('ct.f.idType'), { list: 'cfIdTypes', attrs: { dir: 'auto' } })}
      ${field('client.idNumber', tr('ct.f.idNumber'), { attrs: { inputmode: 'numeric' } })}
      ${field('client.phones.0', tr('ct.f.phone1'), { type: 'tel', required: true, attrs: { inputmode: 'tel', placeholder: '01xxxxxxxxx' } })}
      ${field('client.phones.1', tr('ct.f.phone2'), { type: 'tel', attrs: { inputmode: 'tel', placeholder: '01xxxxxxxxx' } })}
      ${field('client.phones.2', tr('ct.f.phone3'), { type: 'tel', attrs: { inputmode: 'tel', placeholder: '01xxxxxxxxx' } })}
      ${field('client.email', tr('ct.f.email'), { type: 'email' })}
      ${field('client.address', tr('ct.f.address'), { attrs: { dir: 'auto' }, full: true })}
      ${field('client.area', tr('ct.f.area'), { attrs: { dir: 'auto' } })}
    </div>${editing ? '' : html`<div class="cf-same" data-same aria-live="polite" hidden></div>`}</fieldset>
    <fieldset class="cf-sec"><legend>${tr('ct.sec.payments')}</legend><div class="cf-grid">
      ${select('purchaseType', tr('ct.f.type'), listOf('purchaseType', e.purchaseType), { required: true })}
      ${field('purchasePrice', tr('ct.f.price'), { ...money_, required: true })}
      ${field('deposit', tr('ct.f.deposit'), { ...money_, required: true })}
      ${field('depositCollected', tr('ct.f.depositCollected'), { ...money_, hint: tr('ct.form.depColHint') })}
    </div>
    <p class="hint cf-cash-note">${tr('ct.form.cashNote')}</p>
    <div class="cf-inst">
      <div class="field" data-plan-field><span class="cw-label">${tr('ct.f.plan')}${req}</span><div data-plan-rows class="cf-plan"></div>
        <button type="button" class="btn btn--line" data-add-row>${tr('ct.form.addRow')}</button></div>
      <p class="cf-check" data-plan-check aria-live="polite"></p>
      <div class="cf-grid">
        ${select('installmentEveryMonths', tr('ct.f.every'), listOf('installmentEvery', e.installmentEveryMonths), { required: true })}
        ${field('firstDueDate', tr('ct.f.firstDue'), { type: 'date', required: true })}
        ${field('installmentsCollected', tr('ct.f.instCollected'), money_)}
        ${field('installmentsPaidCount', tr('ct.f.paidCount'), whole)}
        ${field('discounts', tr('ct.f.discounts'), money_)}
      </div></div></fieldset>
    <fieldset class="cf-sec"><legend>${tr('ct.sec.team')}</legend><div class="cf-grid">
      ${field('office', tr('ct.f.office'), { required: true, list: 'cfOffices', attrs: { dir: 'auto' } })}
      ${field('csOffice', tr('ct.f.csOffice'), { attrs: { dir: 'auto' } })}
      ${field('team.collectionSupervisor', tr('ct.f.supervisor'), { attrs: { dir: 'auto' } })}
      <div class="field"><label for="cf-team-collector">${tr('ct.f.collector')}</label><select id="cf-team-collector" data-path="team.collector"><option value="${(e.team && e.team.collector) || ''}">${(e.team && e.team.collector) || '…'}</option></select><p class="hint">${tr('coll.hint')}</p></div>
      ${field('team.sales', tr('ct.f.sales'), { attrs: { dir: 'auto' } })}
      ${field('accountOwner', tr('ct.f.owner'), { attrs: { placeholder: getUser()?.username || '' }, hint: tr('ct.form.ownerHint') })}
    </div>
    <div class="field"><label for="cf-remarks">${tr('ct.f.remarks')}</label><textarea id="cf-remarks" data-path="remarks" rows="3" dir="auto" maxlength="2000"></textarea></div></fieldset>
    <p class="form-msg" data-msg></p>
    <div class="sx-actions cf-actions"><button type="button" class="btn btn--line" data-form-cancel>${tr('ct.cancelEdit')}</button>
      <button type="submit" class="btn btn--primary">${tr(editing ? 'ct.save' : 'ct.form.save')}</button></div>
  </form>`;
}

const planRow = (c = '', a = '') => html`<div class="cf-plan-row">
  <div class="field"><label>${tr('ct.form.planCount')}<input type="number" data-plan="count" min="1" max="600" step="1" inputmode="numeric" value="${c}"></label></div>
  <span class="cf-times" aria-hidden="true">×</span>
  <div class="field"><label>${tr('ct.form.planAmount')}<input type="number" data-plan="amount" min="1" step="any" inputmode="decimal" value="${a}"></label></div>
  <button type="button" class="icon-btn" data-remove-row aria-label="${tr('ct.form.removeRow')}">${icon('close')}</button></div>`;

// Put an existing contract's values into the form.
function fill(f, c) {
  const get = (path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), c);
  $$('[data-path]', f).forEach((el) => { const v = get(el.dataset.path); if (v !== undefined && v !== null) el.value = String(v); });
  if (c.giftsAllowed == null) { const g = $('[data-path="giftsAllowed"]', f); if (g) g.value = String(c.giftsLimit ?? 3); } // older contracts: 3
  ['endOfContract', 'umrahCount'].forEach((p) => { const el = $(`[data-path="${p}"]`, f); if (el.value) el.dataset.touched = '1'; }); // keep the saved ones
  const rows = $('[data-plan-rows]', f);
  render(rows, html`${(c.installmentPlan || []).map((p) => planRow(p.count, p.amount))}`);
}
