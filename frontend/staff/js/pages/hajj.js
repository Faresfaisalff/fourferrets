// Hajj ("hajj", "payment" or "hajjSeasons"; staff-rebuild.md 5.6 item 21): applications by season with filters
// and totals; one application opens in place (people and their papers, decisions, payments, receipts, WhatsApp);
// a new application for a client (with papers); the season editor (packages, lottery, terms). The Ministry runs
// the lottery: results are marked by hand (no draw here, as in the first dashboard).
// Same requests and rules as frontend/staff/js/app.js@before-staff-switch 5608-5958, 6176-6472.
import { html, render, $, $$ } from '../../../js/core/html.js';
import { api } from '../../../js/core/api.js';
import { tr, L } from '../../../js/core/i18n.js';
import { num, int, money, date, sep, rarr, count, plural, today } from '../../../js/core/format.js';
import { loadLists, options as listOptions } from '../../../js/core/lists.js';
import { icon } from '../../../js/ui/icons.js';
import { upload as uploadPaper, uploadAll, view as viewPaper, okSize, ACCEPT } from '../../../js/ui/papers.js';
import { can } from '../core/perms.js';
import { markSeen } from '../ui/bell.js';
import { openDialog, confirmBox } from '../ui/dialog.js';
import { busy, errorText, toast, showError, loadError } from '../ui/feedback.js';
import { waBtn, WA } from '../ui/wa.js';
import { printReceipt } from '../ui/print.js';
import { enterSection, enterItems, countNow, flash } from '../motion/staff-motion.js';

const pkgName = (p) => (p && (L(p.name || p) || (p.name ? p.name.en || p.name.ar : ''))) || '—';
const age = (d) => (d ? Math.floor((Date.now() - new Date(d + 'T00:00:00')) / 31557600000) : '');
const ST = { registered: 'is-gold', won: 'is-green', lost: 'is-grey', booked: 'is-blue', cancelled: 'is-red' };
const badge = (s, type) => html`<span class="sx-tag ${ST[s] || 'is-gold'}">${tr(type === 'direct' && s === 'registered' ? 'hj.st.waitConfirm' : 'hj.st.' + s)}</span>`;
const kinds = (p) => (p.idType === 'passport' ? ['passport', 'photo'] : ['idFront', 'idBack', 'photo']);

export function mount(main) {
  const s = { seasons: [], season: '', f: { type: '', status: '', package: '', q: '' }, data: null, open: null, payOpen: null, seq: 0, alive: true };
  const ac = new AbortController(), on = { signal: ac.signal };
  markSeen('hajj');

  async function loadSeasons() {
    try { s.seasons = await api('/hajj/seasons'); } catch (e) { render(main, html`<div class="sx-page">${loadError(e)}</div>`); return false; }
    if (!s.seasons.some((x) => x._id === s.season)) s.season = s.seasons[0] ? s.seasons[0]._id : '';
    return true;
  }
  const season = () => s.seasons.find((x) => x._id === s.season);
  function frame() {
    const se = season();
    render(main, html`<div class="sx-page"><header class="sx-head"><h1>${tr('hj.tab')}</h1>
      <div class="sx-head-actions">${can('hajj') ? html`<button type="button" class="btn btn--primary" data-hj-new ${se ? '' : html`disabled`}>${tr('hj.registerBtn')}</button>` : ''}
        ${can('hajjSeasons') ? html`<button type="button" class="btn btn--line" data-hj-edit ${se ? '' : html`disabled`}>${tr('hj.editSeason')}</button><button type="button" class="btn btn--line" data-hj-season-new>${tr('hj.newSeason')}</button>` : ''}</div></header>
      <div class="sx-toolbar hj-tools"><div class="field"><label for="hjS">${tr('hj.season')}</label><select id="hjS" data-hj-season>${s.seasons.length ? s.seasons.map((x) => html`<option value="${x._id}" ${x._id === s.season ? html`selected` : ''}>${x.year}${L(x.title) ? sep() + L(x.title) : ''}${x.active ? '' : ` (${tr('hj.hidden')})`}</option>`) : html`<option value="">${tr('hj.noSeasonStaff')}</option>`}</select></div>
        <div class="field"><label for="hjT">${tr('hj.way')}</label><select id="hjT" data-hj-f="type"><option value="">${tr('hj.allWays')}</option><option value="lottery">${tr('hj.lottery')}</option><option value="direct">${tr('hj.direct')}</option></select></div>
        <div class="field"><label for="hjSt">${tr('ct.col.status')}</label><select id="hjSt" data-hj-f="status"><option value="">${tr('ct.allStatuses')}</option>${['registered', 'won', 'lost', 'booked', 'cancelled'].map((x) => html`<option value="${x}" ${s.f.status === x ? html`selected` : ''}>${tr('hj.st.' + x)}</option>`)}</select></div>
        <div class="field"><label for="hjP">${tr('hj.package')}</label><select id="hjP" data-hj-f="package"><option value="">${tr('hj.allPackages')}</option>${((se && se.packages) || []).map((p) => html`<option value="${p._id}" ${s.f.package === p._id ? html`selected` : ''}>${pkgName(p)}</option>`)}</select></div>
        <span class="sx-search-box sx-search">${icon('search')}<label class="sr-only" for="hjQ">${tr('hj.searchPh')}</label><input id="hjQ" type="search" placeholder="${tr('hj.searchPh')}" value="${s.f.q}" data-hj-q></span></div>
      ${se ? seasonInfo(se) : ''}<div data-hj></div></div>`);
    enterSection(main);
  }
  const seasonInfo = (se) => { const l = se.lottery || {};
    return html`<p class="hj-info"><span class="sx-tag ${se.lotteryOpen ? 'is-green' : ''}">${tr(l.enabled ? (se.lotteryOpen ? 'hj.open' : 'hj.closed') : 'hj.noLottery')}</span>
      ${l.enabled && (l.opensAt || l.closesAt) ? html`<span>${l.opensAt ? date(l.opensAt) : '…'} ${rarr()} ${l.closesAt ? date(l.closesAt) : '…'}</span>` : ''}
      ${l.drawDate ? html`<span>${tr('hj.drawDate')}: ${date(l.drawDate)}</span>` : ''}<span class="sx-tag">${tr(se.direct && se.direct.enabled ? 'hj.directOn' : 'hj.directOff')}</span>
      ${(se.packages || []).map((p) => html`<span class="sx-pill">${pkgName(p)}: ${num(Math.max(0, p.seatsLeft))}/${num(p.seats)}</span>`)}</p>`; };

  async function load() {
    const box = $('[data-hj]', main), se = season();
    if (!box) return;
    if (!se) { render(box, html`<div class="sx-empty">${icon('landmark')}<p>${tr('hj.noSeasonStaff')}</p></div>`); return; }
    const my = ++s.seq;
    const p = new URLSearchParams({ season: se._id }); Object.entries(s.f).forEach(([k, v]) => { if (v) p.set(k, v); });
    if (!s.data) render(box, html`<div class="sx-sk">${[1, 2, 3, 4].map(() => html`<div class="sx-sk-row"><span class="sk" style="width:50%"></span></div>`)}</div>`);
    try { const d = await api('/hajj/applications?' + p); if (!s.alive || my !== s.seq) return; s.data = d; } catch (e) { if (s.alive && my === s.seq) render(box, loadError(e)); return; }
    draw(true);
  }
  function draw(first) {
    const box = $('[data-hj]', main), d = s.data;
    if (!box || !d) return;
    const tot = d.totals;
    render(box, html`<div class="sx-stats hj-tiles">${[['hj.t.waiting', tot.registered], ['hj.t.won', tot.won], ['hj.t.lost', tot.lost], ['hj.t.booked', tot.booked]].map(([k, v]) => html`<div class="sx-stat"><span>${tr(k)}</span><b class="num" data-count="${v}">${int(v)}</b></div>`)}
        <div class="sx-stat"><span>${tr('pay.due')}</span><b class="num">${money(tot.due)}</b></div><div class="sx-stat"><span>${tr('pay.paid')}</span><b class="num">${money(tot.paid)}</b></div><div class="sx-stat is-warn"><span>${tr('pay.remaining')}</span><b class="num">${money(tot.remaining)}</b></div></div>
      ${d.rows.length ? html`<div class="hj-apps">${d.rows.map((a) => html`<article class="sx-card hj-app ${s.open === a._id ? 'is-open' : ''}" data-key="${a._id}">
          <button type="button" class="hj-app-head" data-hj-open="${a._id}" aria-expanded="${s.open === a._id}" aria-controls="hjd-${a._id}">
            <span class="sx-mono">${a.appNo}</span><b><bdi>${a.applicants[0] ? a.applicants[0].name : '—'}</bdi>${a.persons > 1 ? html` <span class="sx-muted">+${num(a.persons - 1)}</span>` : ''}</b>
            <span>${tr(a.type === 'lottery' ? 'hj.lottery' : 'hj.direct')}${sep()}${pkgName(a.packageName)}</span>${badge(a.status, a.type)}
            ${a.status !== 'cancelled' && a.idCheck ? html`<span class="sx-tag is-gold" title="${tr('hj.idCheckHint')}">${tr('hj.idCheck')}</span>` : ''}
            ${a.status !== 'cancelled' ? (a.docsMissing ? html`<span class="sx-tag is-gold">${plural('hj.papersMissing', a.docsMissing).replace('{n}', num(a.docsMissing))}</span>` : html`<span class="sx-tag is-green">${tr('hj.papersDone')}</span>`) : ''}
            <span class="hj-money">${money(a.paid)} / ${money(a.due)}</span><span class="sx-muted">${date(String(a.createdAt).slice(0, 10))}${sep()}${a.source === 'client' ? tr('hj.online') : '@' + (a.createdBy || '')}</span>
            ${icon('chevron', { cls: 'hj-chev' })}</button>
          ${s.open === a._id ? html`<div class="hj-detail" id="hjd-${a._id}">${detail(a, d)}</div>` : ''}</article>`)}</div>
        ${d.count > d.rows.length ? html`<p class="hint">${tr('up.more').replace('{n}', num(d.rows.length)).replace('{t}', num(d.count))}</p>` : ''}`
        : html`<div class="sx-empty">${icon('landmark')}<p>${tr('hj.noApps')}</p></div>`}`);
    countNow(box, int);
    if (first) enterItems($$('[data-key]', box));
  }
  function detail(a, d) {
    const acts = [];
    if (d.canEdit && a.type === 'direct' && a.status === 'registered') acts.push(html`<button type="button" class="btn btn--primary" data-hj-act="confirm">${tr('hj.confirm')}</button>`);
    if (d.canEdit && a.type === 'lottery') {
      if (a.status === 'registered' || a.status === 'lost') acts.push(html`<button type="button" class="btn btn--primary" data-hj-act="won">${tr('hj.markWon')}</button>`);
      if (a.status === 'registered' || a.status === 'won') acts.push(html`<button type="button" class="btn btn--line" data-hj-act="lost">${tr('hj.markLost')}</button>`);
      if (a.status === 'won' || a.status === 'lost') acts.push(html`<button type="button" class="btn btn--line" data-hj-act="reopen">${tr('hj.reopen')}</button>`);
    }
    if (d.canEdit && a.status !== 'cancelled') acts.push(html`<button type="button" class="btn btn--quiet sx-neg" data-hj-act="cancel">${tr('hj.cancel')}</button>`);
    const phone = (a.applicants.find((p) => p.phone) || {}).phone;
    if (phone && a.status !== 'cancelled') acts.push(waBtn(phone, WA.hajj(a)));
    const canPay = d.canPay && a.status !== 'cancelled' && a.remaining > 0;
    return html`<div class="cw-scroll"><table class="cw-grid"><thead><tr><th>${tr('hj.fullName')}</th><th>${tr('hj.idNo')}</th><th>${tr('hj.age')}</th><th>${tr('hj.gender')}</th><th>${tr('hj.relation')}</th><th>${tr('hj.mobile')}</th><th>${tr('hj.papers')}</th></tr></thead>
      <tbody>${a.applicants.map((p, i) => html`<tr><td><bdi>${p.name}</bdi></td><td class="sx-mono" dir="ltr">${p.idNumber || ''}${p.idType === 'passport' ? html` <small>(${tr('hj.passport')})</small>` : ''}</td>
        <td>${p.birthDate ? num(age(p.birthDate)) : p.ageYears != null ? num(p.ageYears) : '—'}</td><td>${p.gender ? tr('hj.' + p.gender) : '—'}</td><td>${tr('hj.rel.' + (p.relation || 'other'))}</td><td dir="ltr">${p.phone || '—'}</td>
        <td><div class="hj-docs">${kinds(p).map((k) => { const doc = (a.documents || []).find((x) => x.person === i && x.kind === k);
          return html`<span class="hj-doc ${doc ? 'is-done' : ''}"><span>${doc ? '✓' : '○'} ${tr('hj.doc.' + k)}</span>
            ${doc && d.showIds ? html`<button type="button" class="btn btn--quiet" data-doc-view="${doc._id}">${tr('hj.view')}</button>` : ''}
            ${d.canEdit && a.status !== 'cancelled' ? html`<label class="btn btn--quiet">${tr(doc ? 'hj.replace' : 'hj.upload')}<input type="file" class="sr-only" accept="${ACCEPT}" data-doc-up="${i}|${k}"></label>` : ''}
            ${doc && d.canEdit && a.status !== 'cancelled' ? html`<button type="button" class="icon-btn" data-doc-del="${doc._id}" aria-label="${tr('admin.remove')}: ${tr('hj.doc.' + k)}">${icon('close')}</button>` : ''}</span>`; })}</div></td></tr>`)}</tbody></table></div>
      <p class="hj-meta">${a.performedBefore ? html`<span>✓ ${tr('hj.performedBefore')}</span>` : ''}${a.username ? html`<span dir="ltr">@${a.username}</span>` : ''}
        ${a.contractNo ? html`<a class="sx-mono" href="#/contracts/${encodeURIComponent(a.contractNo)}">${tr('ct.col.no')} ${a.contractNo}</a>` : ''}${a.notes ? html`<span dir="auto">${a.notes}</span>` : ''}
        ${a.decidedBy ? html`<span class="sx-muted">${tr('hj.decidedBy').replace('{u}', '@' + a.decidedBy)}</span>` : ''}${a.status === 'cancelled' ? html`<span class="sx-neg">${a.cancelReason || ''}${sep()}@${a.cancelledBy || ''}</span>` : ''}
        ${!d.showIds ? html`<span class="sx-muted">${tr('hj.idsHidden')}</span>` : ''}</p>
      ${acts.length ? html`<div class="sx-actions is-start">${acts}</div>` : ''}
      <div class="bk-pay"><b>${icon('card')} ${tr('hj.payments')}</b>
        ${(a.payments || []).length ? html`<table class="cw-grid"><thead><tr><th>${tr('pay.date')}</th><th class="is-num">${tr('pay.amount')}</th><th>${tr('pay.method')}</th><th>${tr('pay.receipt')}</th><th>${tr('pay.by')}</th><th><span class="sr-only">${tr('sx.ct.actions')}</span></th></tr></thead>
          <tbody>${a.payments.map((p) => html`<tr><td>${date(p.date)}</td><td class="is-num"><b>${money(p.amount)}</b></td><td>${tr('pay.m.' + (p.method || 'cash'))}</td><td class="sx-mono">${p.receiptNo || '—'}</td><td class="sx-muted" dir="ltr">@${p.recordedBy || ''}</td>
            <td class="cw-row-acts"><button type="button" class="btn btn--quiet" data-hj-rc="${p._id}">${tr('rc.print')}</button>${can('deletePayments') ? html`<button type="button" class="icon-btn" data-hj-pdel="${p._id}" aria-label="${tr('pay.delete')}">${icon('close')}</button>` : ''}</td></tr>`)}</tbody></table>`
          : html`<p class="hint">${tr(a.due ? 'hj.noPayments' : 'hj.nothingDue')}</p>`}
        ${canPay ? (s.payOpen === a._id ? html`<form class="cw-form" data-hj-pay novalidate>
            <div class="field"><label for="hpA">${tr('pay.amount')}</label><div class="cw-money"><input id="hpA" name="amount" type="number" min="0.01" max="${a.remaining}" step="any" required placeholder="${a.remaining}"><span>${tr('ct.currency')}</span></div><button type="button" class="btn btn--quiet" data-hj-all="${a.remaining}">${tr('pay.allLeft').replace('{n}', money(a.remaining))}</button></div>
            <div class="field"><label for="hpD">${tr('pay.date')}</label><input id="hpD" name="date" type="date" value="${today()}" max="${today()}" required></div>
            <div class="field"><label for="hpM">${tr('pay.method')}</label><select id="hpM" name="method">${listOptions('payMethod').map((o) => html`<option value="${o.value}">${o.label}</option>`)}</select></div>
            <div class="field"><label for="hpR">${tr('pay.receipt')}</label><input id="hpR" name="receiptNo" maxlength="40" dir="ltr"></div>
            <p class="form-msg cw-wide" data-msg></p><div class="sx-actions cw-wide"><button type="button" class="btn btn--line" data-hj-pay-close>${tr('ct.cancelEdit')}</button><button type="submit" class="btn btn--primary">${tr('pay.save')}</button></div></form>`
          : html`<button type="button" class="btn btn--line" data-hj-pay-open>${tr('pay.add')}</button>`) : ''}</div>`;
  }
  const appOf = (el) => s.data && s.data.rows.find((x) => x._id === el.closest('[data-key]').dataset.key);
  const refresh = async (keepOpen = true) => { const o = s.open; await loadSeasons(); if (!s.alive) return; s.open = keepOpen ? o : null; frame(); await load(); };

  main.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.matches('[data-hj-season]')) { s.season = t.value; s.f.package = ''; s.open = null; s.data = null; frame(); load(); return; }
    if (t.matches('[data-hj-f]')) { s.f[t.dataset.hjF] = t.value; s.open = null; load(); return; }
    if (t.matches('[data-doc-up]')) {
      const file = t.files && t.files[0]; if (!file || !okSize(file)) { t.value = ''; return; }
      const a = appOf(t), [i, k] = t.dataset.docUp.split('|');
      try { await uploadPaper(`/hajj/applications/${encodeURIComponent(a._id)}/documents`, i, k, file); toast(tr('sx.hj.paperSaved')); load(); } catch (x) { toast(errorText(x), 'error'); }
    }
  }, on);
  let qt = null;
  main.addEventListener('input', (e) => { if (e.target.matches('[data-hj-q]')) { clearTimeout(qt); qt = setTimeout(() => { s.f.q = e.target.value.trim(); load(); }, 250); } }, on);
  main.addEventListener('click', async (e) => {
    const t = e.target;
    const op = t.closest('[data-hj-open]'); if (op) { s.open = s.open === op.dataset.hjOpen ? null : op.dataset.hjOpen; s.payOpen = null; draw(false); if (s.open) $(`[data-key="${CSS.escape(s.open)}"]`, main)?.scrollIntoView({ block: 'nearest' }); return; }
    if (t.closest('[data-hj-new]')) { newApplication(); return; }
    if (t.closest('[data-hj-edit]')) { seasonEditor(season()); return; }
    if (t.closest('[data-hj-season-new]')) { seasonEditor(null); return; }
    const act = t.closest('[data-hj-act]');
    if (act) {
      const a = appOf(act), action = act.dataset.hjAct;
      let reason = '';
      if (action === 'cancel') { reason = await confirmBox({ title: tr('hj.cancel'), text: tr('hj.cancelReason'), reason: true, danger: true, ok: tr('hj.cancel') }); if (reason === null) return; }
      else if (!(await confirmBox({ title: a.appNo, text: tr('hj.confirm.' + action), ok: act.textContent.trim() }))) return;
      await busy(act, async () => { try { await api('/hajj/applications/' + encodeURIComponent(a._id), { method: 'PATCH', body: { action, reason } }); await refresh(); flash($(`[data-key="${CSS.escape(a._id)}"]`, main)); } catch (x) { toast(errorText(x), 'error'); } });
      return;
    }
    const dv = t.closest('[data-doc-view]'); if (dv) { const a = appOf(dv); viewPaper(`/hajj/applications/${encodeURIComponent(a._id)}/documents/${encodeURIComponent(dv.dataset.docView)}`); return; }
    const dd = t.closest('[data-doc-del]');
    if (dd) { const a = appOf(dd); if (!(await confirmBox({ title: tr('admin.remove'), text: tr('hj.docDeleteConfirm'), danger: true, ok: tr('admin.remove') }))) return;
      try { await api(`/hajj/applications/${encodeURIComponent(a._id)}/documents/${encodeURIComponent(dd.dataset.docDel)}`, { method: 'DELETE' }); load(); } catch (x) { toast(errorText(x), 'error'); } return; }
    if (t.closest('[data-hj-pay-open]')) { s.payOpen = appOf(t)._id; draw(false); $('[data-hj-pay] input', main)?.focus(); return; }
    if (t.closest('[data-hj-pay-close]')) { s.payOpen = null; draw(false); return; }
    const all = t.closest('[data-hj-all]'); if (all) { all.closest('form').amount.value = all.dataset.hjAll; return; }
    const rc = t.closest('[data-hj-rc]');
    if (rc) { const a = appOf(rc), p = (a.payments || []).find((x) => x._id === rc.dataset.hjRc);
      if (p) printReceipt(() => ({ receiptNo: p.receiptNo, date: p.date, amount: p.amount, method: p.method, recordedBy: p.recordedBy, client: a.applicants[0] && a.applicants[0].name, contractNo: a.contractNo,
        forWhat: `${tr('rc.forHajj')} ${a.seasonYear || ''} — ${a.appNo}${sep()}${pkgName(a.packageName)}`, remaining: a.remaining })); return; }
    const pd = t.closest('[data-hj-pdel]');
    if (pd) { const a = appOf(pd); if (!(await confirmBox({ title: tr('pay.delete'), text: tr('pay.deleteConfirm'), danger: true, ok: tr('pay.delete') }))) return;
      await busy(pd, async () => { try { await api(`/hajj/applications/${encodeURIComponent(a._id)}/payments/${encodeURIComponent(pd.dataset.hjPdel)}`, { method: 'DELETE' }); load(); } catch (x) { toast(errorText(x), 'error'); } }); }
  }, on);
  main.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    if (!f.matches('[data-hj-pay]')) return;
    if (!f.reportValidity()) return;
    const a = appOf(f);
    await busy($('button[type="submit"]', f), async () => {
      try { await api('/hajj/applications/' + encodeURIComponent(a._id) + '/payments', { method: 'POST', body: { amount: Number(f.amount.value), date: f.date.value, method: f.method.value, receiptNo: f.receiptNo.value.trim() } });
        s.payOpen = null; toast(tr('sx.ct.paySaved')); load(); } catch (x) { showError(f, x); }
    });
  }, on);

  /* ---------- a new application for a client (papers chosen in the form, sent after it is saved) ---------- */
  function newApplication() {
    const se = season();
    const st = { type: (se.lottery && se.lottery.enabled) ? 'lottery' : 'direct', packageId: '', people: [{ name: '', idType: 'national', idNumber: '', birthDate: '', gender: '', phone: '', relation: 'self', files: {} }], performedBefore: false, contractNo: '', username: '', notes: '' };
    const d = openDialog({ title: `${tr('hj.formTitle')} ${se.year}`, wide: true, body: '' });
    const read = () => {
      const f = $('[data-hj-form]', d.el); if (!f) return;
      st.packageId = (f.packageId && f.packageId.value) || st.packageId; st.performedBefore = f.performedBefore.checked; st.contractNo = f.contractNo.value; st.username = f.username.value; st.notes = f.notes.value;
      $$('[data-person]', f).forEach((row, i) => $$('[data-p]', row).forEach((el) => { st.people[i][el.dataset.p] = el.value; }));
    };
    const draw_ = () => {
      const pk = (se.packages || []).filter((p) => p.active !== false && (st.type === 'lottery' ? p.forLottery : p.forDirect));
      const n = st.people.length;
      if (!pk.some((p) => p._id === st.packageId)) st.packageId = (pk.find((p) => st.type === 'lottery' || p.seatsLeft >= n) || pk[0] || {})._id || '';
      const pkg = pk.find((p) => p._id === st.packageId), fee = (se.lottery && se.lottery.fee) || 0;
      d.setBody(html`<form class="hj-form" data-hj-form novalidate>
        <fieldset class="bk-radio"><legend class="cw-label">${tr('hj.way')}</legend>${se.lottery && se.lottery.enabled ? html`<label class="sx-check"><input type="radio" name="type" value="lottery" ${st.type === 'lottery' ? html`checked` : ''}> ${tr('hj.lottery')}</label>` : ''}
          ${se.direct && se.direct.enabled ? html`<label class="sx-check"><input type="radio" name="type" value="direct" ${st.type === 'direct' ? html`checked` : ''}> ${tr('hj.direct')}</label>` : ''}</fieldset>
        ${st.type === 'lottery' && !se.lotteryOpen ? html`<p class="sx-neg">${tr('hj.closedStaff')}</p>` : ''}
        <fieldset class="hj-pkgs"><legend class="cw-label">${tr('hj.pickPackage')}</legend>${pk.length ? pk.map((p) => { const full = st.type === 'direct' && p.seatsLeft < n;
          return html`<label class="bk-trip ${p._id === st.packageId ? 'is-on' : ''} ${full ? 'is-full' : ''}"><input type="radio" name="packageId" value="${p._id}" ${p._id === st.packageId ? html`checked` : ''} ${full ? html`disabled` : ''}>
            <b>${pkgName(p)}</b>${p.level ? html`<span class="sx-muted">${p.level}</span>` : ''}<span>${money(p.price)} ${tr('hj.perPerson')}</span><span class="sx-muted">${count('hj.seatsLeftN', Math.max(0, p.seatsLeft || 0))}</span></label>`; }) : html`<p class="hint">${tr('hj.noPackages')}</p>`}</fieldset>
        <p class="cw-label">${tr('hj.people')}</p><p class="hint">${tr('hj.peopleHint')}</p>
        ${st.people.map((p, i) => html`<fieldset class="sx-card hj-person" data-person="${i}"><legend><b>${tr('hj.personN').replace('{n}', num(i + 1))}</b></legend>
          ${i ? html`<button type="button" class="btn btn--quiet hj-rm" data-p-rm="${i}">${tr('admin.remove')}</button>` : ''}
          <div class="cw-form">
            <div class="field cw-wide"><label for="hn${i}">${tr('hj.fullName')}</label><input id="hn${i}" class="input" data-p="name" maxlength="120" dir="auto" value="${p.name}" placeholder="${tr('hj.fullNamePh')}"></div>
            <div class="field"><label for="ht${i}">${tr('hj.idType')}</label><select id="ht${i}" data-p="idType" data-redraw>${listOptions('hajjIdType', p.idType).map((o) => html`<option value="${o.value}" ${o.value === p.idType ? html`selected` : ''}>${o.label}</option>`)}</select></div>
            <div class="field"><label for="hi${i}">${tr(p.idType === 'passport' ? 'hj.passportNo' : 'hj.nationalIdNo')}</label><input id="hi${i}" class="input" data-p="idNumber" maxlength="20" dir="ltr" value="${p.idNumber}"></div>
            ${p.idType === 'passport' ? html`<div class="field"><label for="hb${i}">${tr('hj.birthDate')}</label><input id="hb${i}" class="input" type="date" data-p="birthDate" value="${p.birthDate}"></div>
              <div class="field"><label for="hg${i}">${tr('hj.gender')}</label><select id="hg${i}" data-p="gender"><option value=""></option>${listOptions('hajjGender', p.gender).map((o) => html`<option value="${o.value}" ${o.value === p.gender ? html`selected` : ''}>${o.label}</option>`)}</select></div>` : ''}
            <div class="field"><label for="hm${i}">${tr('hj.mobile')}${i ? ` (${tr('hj.optional')})` : ''}</label><input id="hm${i}" class="input" data-p="phone" inputmode="tel" maxlength="20" dir="ltr" value="${p.phone}"></div>
            <div class="field"><label for="hr${i}">${tr('hj.relation')}</label><select id="hr${i}" data-p="relation">${listOptions('hajjRelation', p.relation).map((o) => html`<option value="${o.value}" ${o.value === p.relation ? html`selected` : ''}>${o.label}</option>`)}</select></div></div>
          <div class="hj-docs" data-docs="${i}"><span class="cw-label">${tr('hj.papers')}</span>${kinds(p).map((k) => html`<label class="hj-doc ${p.files[k] ? 'is-done' : ''}"><span>${p.files[k] ? '✓' : '○'} ${tr('hj.doc.' + k)}</span><small>${p.files[k] ? p.files[k].name.slice(0, 28) : tr('hj.chooseFile')}</small>
            <input type="file" class="sr-only" accept="${ACCEPT}" data-pick="${i}|${k}"></label>`)}</div></fieldset>`)}
        ${n < 10 ? html`<button type="button" class="btn btn--line" data-p-add>${tr('hj.addPerson')}</button>` : ''}
        <label class="sx-check"><input type="checkbox" name="performedBefore" ${st.performedBefore ? html`checked` : ''}> ${tr('hj.performedBefore')}</label>
        <div class="cw-form"><div class="field"><label for="hC">${tr('hj.contractNo')} (${tr('hj.optional')})</label><input id="hC" class="input" name="contractNo" maxlength="40" dir="ltr" value="${st.contractNo}"></div>
          <div class="field"><label for="hU">${tr('hj.clientAccount')} (${tr('hj.optional')})</label><input id="hU" class="input" name="username" maxlength="60" dir="ltr" value="${st.username}"></div></div>
        <label class="sr-only" for="hNo">${tr('hj.notesPh')}</label><textarea id="hNo" class="bk-notes" name="notes" rows="2" maxlength="500" dir="auto" placeholder="${tr('hj.notesPh')}">${st.notes}</textarea>
        ${pkg ? html`<p class="bk-sum"><b>${pkgName(pkg)}</b>${sep()}${count('bk.travelersN', n)}<span class="bk-sum-fees">${st.type === 'lottery' ? html`${tr('hj.feeNow')}: <b>${fee ? money(fee * n) : tr('hj.free')}</b>${sep()}${tr('hj.ifWin')}: <b>${money(pkg.price * n)}</b>` : html`${tr('hj.total')}: <b>${money(pkg.price * n)}</b>`}</span></p>` : ''}
        <p class="form-msg" data-msg></p>
        <div class="sx-actions"><button type="button" class="btn btn--line" data-dlg-close>${tr('ct.cancelEdit')}</button><button type="submit" class="btn btn--primary" ${pkg ? '' : html`disabled`}>${tr(st.type === 'lottery' ? 'hj.submitLottery' : 'hj.submitDirect')}</button></div></form>`);
    };
    draw_();
    d.el.addEventListener('change', (e) => {
      const t = e.target;
      if (t.name === 'type') { read(); st.type = t.value; draw_(); return; }
      if (t.name === 'packageId' || t.matches('[data-redraw]')) { read(); draw_(); return; }
      if (t.matches('[data-pick]')) { const file = t.files && t.files[0]; if (file && !okSize(file)) return; read(); const [i, k] = t.dataset.pick.split('|'); st.people[i].files[k] = file || null; draw_(); }
    });
    d.el.addEventListener('click', (e) => {
      if (e.target.closest('[data-p-add]')) { read(); st.people.push({ name: '', idType: 'national', idNumber: '', birthDate: '', gender: '', phone: '', relation: 'spouse', files: {} }); draw_(); return; }
      const rm = e.target.closest('[data-p-rm]'); if (rm) { read(); st.people.splice(Number(rm.dataset.pRm), 1); draw_(); }
    });
    d.el.addEventListener('submit', async (e) => {
      e.preventDefault(); read();
      const f = e.target, msg = $('[data-msg]', f);
      // every person's papers must be chosen before applying
      const miss = st.people.findIndex((p) => kinds(p).some((k) => !p.files[k]));
      if (miss >= 0) { msg.textContent = tr('hj.papersRequired').replace('{n}', num(miss + 1)); msg.className = 'form-msg is-error'; $(`[data-docs="${miss}"]`, f)?.scrollIntoView({ block: 'center' }); return; }
      await busy($('button[type="submit"]', f), async () => {
        try {
          const made = await api('/hajj/applications', { method: 'POST', body: { seasonId: se._id, type: st.type, packageId: st.packageId,
            applicants: st.people.map(({ files, ...p }) => ({ ...p, name: p.name.trim(), idNumber: p.idNumber.trim() })), performedBefore: st.performedBefore, notes: st.notes.trim(),
            contractNo: st.contractNo.trim(), username: st.username.trim() } });
          const jobs = []; st.people.forEach((p, i) => kinds(p).forEach((k) => { if (p.files[k]) jobs.push({ person: i, kind: k, file: p.files[k], who: p.name, label: tr('hj.doc.' + k) }); }));
          const up = await uploadAll(`/hajj/applications/${encodeURIComponent(made._id)}/documents`, jobs);
          d.setBody(html`<div class="bk-done"><span class="bk-check" aria-hidden="true">${icon('check')}</span><h3>${tr(made.type === 'lottery' ? 'hj.doneLottery' : 'hj.doneDirect')}</h3>
            <p>${tr('hj.doneNo').replace('{n}', made.appNo)}</p><p class="hint">${up.sent ? plural('hj.papersSent', up.sent).replace('{n}', num(up.sent)) : tr('hj.papersLater')}</p>
            ${up.failed.length ? html`<p class="sx-neg">${up.failed.map((l, i) => html`${i ? html`<br>` : ''}${l}`)}</p>` : ''}
            <div class="sx-actions is-center"><button type="button" class="btn btn--primary" data-dlg-close>${tr('nx.close')}</button></div></div>`);
          refresh(false);
        } catch (x) {
          msg.textContent = errorText(x); msg.className = 'form-msg is-error';
          const dd = x.data || {};
          if (typeof dd.index === 'number') { const el = $(`[data-person="${dd.index}"] [data-p="${dd.field || 'name'}"]`, f); if (el) { el.closest('.field').classList.add('is-error'); el.focus(); } }
        }
      });
    });
  }

  /* ---------- the season editor (packages, lottery, terms) ---------- */
  function seasonEditor(src) {
    const se = src ? JSON.parse(JSON.stringify(src)) : { year: '', title: { en: '', ar: '' }, active: true, terms: { en: '', ar: '' }, lottery: { enabled: true, opensAt: '', closesAt: '', drawDate: '', places: 0, fee: 0 }, direct: { enabled: true },
      packages: [{ name: { en: '', ar: '' }, level: '', description: { en: '', ar: '' }, price: 0, seats: 0, seatsLeft: 0, forLottery: true, forDirect: true, active: true }] };
    const d = openDialog({ title: tr(se._id ? 'hj.editSeason' : 'hj.newSeason'), wide: true, body: '' });
    const read = () => {
      const f = $('[data-season]', d.el); if (!f) return;
      se.year = f.year.value; se.title = { en: f.titleEn.value, ar: f.titleAr.value }; se.active = f.active.checked;
      se.lottery = { enabled: f.lotteryOn.checked, opensAt: f.opensAt.value, closesAt: f.closesAt.value, drawDate: f.drawDate.value, places: f.places.value, fee: f.fee.value };
      se.direct = { enabled: f.directOn.checked }; se.terms = { en: f.termsEn.value, ar: f.termsAr.value };
      $$('[data-pk]', f).forEach((row) => { const p = se.packages[Number(row.dataset.pk)], g = (k) => $(`[data-k="${k}"]`, row);
        Object.assign(p, { active: g('active').checked, forLottery: g('forLottery').checked, forDirect: g('forDirect').checked, name: { en: g('nameEn').value, ar: g('nameAr').value },
          description: { en: g('descEn').value, ar: g('descAr').value }, level: g('level').value, price: g('price').value, seats: g('seats').value }); });
    };
    const field = (name, label, val, attrs = {}) => html`<div class="field"><label for="se-${name}">${label}</label><input id="se-${name}" class="input" name="${name}" value="${val ?? ''}" ${Object.entries(attrs).map(([k, v]) => html` ${k}="${v}"`)}></div>`;
    const draw_ = () => { const l = se.lottery || {};
      d.setBody(html`<form class="hj-season" data-season novalidate><div class="cw-form">
        ${field('year', tr('hj.year'), se.year, { required: 'required', maxlength: '40', placeholder: '1448 / 2027' })}${field('titleEn', tr('hj.titleEn'), se.title && se.title.en, { maxlength: '120' })}${field('titleAr', tr('hj.titleAr'), se.title && se.title.ar, { maxlength: '120', dir: 'rtl' })}
        <label class="sx-check"><input type="checkbox" name="active" ${se.active ? html`checked` : ''}> ${tr('hj.showOnSite')}</label></div>
        <fieldset class="sx-card"><legend><label class="sx-check"><input type="checkbox" name="lotteryOn" ${l.enabled ? html`checked` : ''}> ${tr('hj.lottery')}</label></legend><div class="cw-form">
          ${field('opensAt', tr('hj.opensAt'), l.opensAt, { type: 'date' })}${field('closesAt', tr('hj.closesAt'), l.closesAt, { type: 'date' })}${field('drawDate', tr('hj.drawDate'), l.drawDate, { type: 'date' })}
          ${field('places', tr('hj.lotteryPlaces'), l.places, { type: 'number', min: '0' })}${field('fee', tr('hj.feePerPerson'), l.fee, { type: 'number', min: '0', step: 'any' })}</div></fieldset>
        <label class="sx-check"><input type="checkbox" name="directOn" ${se.direct && se.direct.enabled ? html`checked` : ''}> ${tr('hj.directAllowed')}</label>
        <h3 class="sx-h2">${tr('hj.packages')}</h3><div class="cw-scroll"><table class="cw-grid bk-ep"><thead><tr><th>${tr('ep.on')}</th><th>${tr('ep.nameEn')}</th><th>${tr('ep.nameAr')}</th><th>${tr('hj.level')}</th><th class="is-num">${tr('hj.pricePerPerson')}</th><th class="is-num">${tr('hj.seats')}</th><th>${tr('hj.lottery')}</th><th>${tr('hj.direct')}</th><th><span class="sr-only">${tr('sx.ct.actions')}</span></th></tr></thead>
          <tbody>${se.packages.map((p, i) => html`<tr data-pk="${i}" class="${p.active === false ? 'is-off' : ''}"><td><input type="checkbox" data-k="active" ${p.active !== false ? html`checked` : ''} aria-label="${tr('ep.on')}"></td>
            <td><input class="input" data-k="nameEn" maxlength="80" value="${(p.name && p.name.en) || ''}" aria-label="${tr('ep.nameEn')}"><input class="input" data-k="descEn" maxlength="500" placeholder="${tr('hj.descEn')}" value="${(p.description && p.description.en) || ''}" aria-label="${tr('hj.descEn')}"></td>
            <td><input class="input" data-k="nameAr" maxlength="80" dir="rtl" value="${(p.name && p.name.ar) || ''}" aria-label="${tr('ep.nameAr')}"><input class="input" data-k="descAr" maxlength="500" dir="rtl" placeholder="${tr('hj.descAr')}" value="${(p.description && p.description.ar) || ''}" aria-label="${tr('hj.descAr')}"></td>
            <td><input class="input" data-k="level" maxlength="60" value="${p.level || ''}" aria-label="${tr('hj.level')}"></td>
            <td><input class="input" type="number" data-k="price" min="0" step="any" value="${p.price ?? 0}" aria-label="${tr('hj.pricePerPerson')}"></td>
            <td><input class="input" type="number" data-k="seats" min="0" value="${p.seats ?? 0}" aria-label="${tr('hj.seats')}">${p._id ? html`<small class="sx-sub">${tr('hj.takenN').replace('{n}', num((p.seats || 0) - (p.seatsLeft || 0)))}</small>` : ''}</td>
            <td><input type="checkbox" data-k="forLottery" ${p.forLottery !== false ? html`checked` : ''} aria-label="${tr('hj.lottery')}"></td><td><input type="checkbox" data-k="forDirect" ${p.forDirect !== false ? html`checked` : ''} aria-label="${tr('hj.direct')}"></td>
            <td>${p._id ? '' : html`<button type="button" class="icon-btn" data-pk-del="${i}" aria-label="${tr('admin.remove')}">${icon('close')}</button>`}</td></tr>`)}</tbody></table></div>
        <button type="button" class="btn btn--line" data-pk-add>${tr('hj.addPackage')}</button>
        <div class="cw-form"><div class="field cw-wide"><label for="se-tEn">${tr('hj.termsEn')}</label><textarea id="se-tEn" name="termsEn" rows="3" maxlength="3000">${(se.terms && se.terms.en) || ''}</textarea></div>
          <div class="field cw-wide"><label for="se-tAr">${tr('hj.termsAr')}</label><textarea id="se-tAr" name="termsAr" rows="3" maxlength="3000" dir="rtl">${(se.terms && se.terms.ar) || ''}</textarea></div></div>
        <p class="form-msg" data-msg></p>
        <div class="sx-actions">${se._id ? html`<button type="button" class="btn btn--quiet sx-neg" data-season-del>${tr('hj.deleteSeason')}</button>` : ''}<button type="button" class="btn btn--line" data-dlg-close>${tr('ct.cancelEdit')}</button><button type="submit" class="btn btn--primary">${tr('ep.save')}</button></div></form>`); };
    draw_();
    d.el.addEventListener('click', async (e) => {
      if (e.target.closest('[data-pk-add]')) { read(); se.packages.push({ name: { en: '', ar: '' }, level: '', description: { en: '', ar: '' }, price: 0, seats: 0, forLottery: true, forDirect: true, active: true }); draw_(); return; }
      const del = e.target.closest('[data-pk-del]'); if (del) { read(); se.packages.splice(Number(del.dataset.pkDel), 1); draw_(); return; }
      if (e.target.closest('[data-season-del]')) {
        if (!(await confirmBox({ title: tr('hj.deleteSeason'), text: tr('hj.deleteConfirm'), danger: true, ok: tr('hj.deleteSeason') }))) return;
        try { await api('/hajj/seasons/' + encodeURIComponent(se._id), { method: 'DELETE' }); d.close(); s.season = ''; refresh(false); } catch (x) { toast(errorText(x), 'error'); }
      }
    });
    d.el.addEventListener('submit', async (e) => {
      e.preventDefault(); read();
      const f = e.target;
      if (!f.reportValidity()) return;
      await busy($('button[type="submit"]', f), async () => {
        try { const saved = await api('/hajj/seasons' + (se._id ? '/' + encodeURIComponent(se._id) : ''), { method: se._id ? 'PUT' : 'POST', body: se }); d.close(); s.season = saved._id; toast(tr('sx.ct.saved')); refresh(false); }
        catch (x) { showError(f, x); }
      });
    });
  }

  (async () => {
    render(main, html`<div class="sx-page"><div class="sx-sk"><div class="sx-sk-row"><span class="sk" style="width:40%"></span></div></div></div>`);
    await loadLists();
    if (!(await loadSeasons()) || !s.alive) return;
    frame(); load();
  })();
  const onLang = () => { frame(); draw(false); };
  window.addEventListener('ff:lang', onLang);
  return () => { s.alive = false; ac.abort(); clearTimeout(qt); window.removeEventListener('ff:lang', onLang); };
}
