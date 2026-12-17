// The contract window (staff-rebuild.md 5.2 item 7): what this employee may see of one contract, in tabs, with
// its actions. Same content, rules and requests as the first dashboard (frontend/staff/js/app.js@before-staff-switch 3458-4643,
// 8054-8147, 8399-8413, 488-541). The server leaves out the parts this employee may not see; the window only
// shows what came. Booking actions (payments towards extras, discounts, hotels, names) come with Stage 3.
/* global gsap */
import { html, render, raw, esc, $, $$ } from '../../../js/core/html.js';
import { api } from '../../../js/core/api.js';
import { tr, lang } from '../../../js/core/i18n.js';
import { getUser } from '../../../js/core/session.js';
import { num, int, money, date, hijri, sep, rarr, count, plural, today } from '../../../js/core/format.js';
import { loadLists, options as listOptions } from '../../../js/core/lists.js';
import { icon } from '../../../js/ui/icons.js';
import { can, isAdmin, canEditAll } from '../core/perms.js';
import { loadCollectors, collectorOptions } from '../core/collectors.js';
import { extrasMoney, hotelNamesOf, travExtras, bookingXInfo, loadCatalog } from '../core/booking-money.js';
import { confirmBox, openDialog } from '../ui/dialog.js';
import { travelersSummary, paymentsBox, discountBox, discountPreview, savePayment, deletePayment, sendDiscount, hotelPicker, readHotels, bookingTag } from '../ui/booking-bits.js';
import { busy, toast, errorText, showError, doneTick } from '../ui/feedback.js';
import { waBtn, WA } from '../ui/wa.js';
import { photoBox, avatar, fillPhotos, pickPhoto, removePhoto } from '../ui/photo.js';
import { printContract, printReceipt, printLoginSlip, printPayOrders, printRefundReceipt, printProgram, programFor, PROGRAM_RULES } from '../ui/print.js';
import { countNow, drawBars, reduced } from '../motion/staff-motion.js';

const SECTIONS = ['client', 'idNumber', 'contract', 'payments', 'nights', 'team', 'cancellation', 'notes', 'account'];
const STATUS = { finished: 'is-ink', active: 'is-green', paid: 'is-blue', expired: 'is-grey', cancelled: 'is-red', gift: 'is-gold', blocked: 'is-red', archived: 'is-grey' };
const STATE = { paid: 'is-green', overdue: 'is-red', partial: 'is-gold', upcoming: 'is-grey' };
export const statusBadge = (st) => (st ? html`<span class="sx-tag ${STATUS[st] || 'is-grey'}">${tr('ct.status.' + st)}</span>` : '');
const changed = () => window.dispatchEvent(new CustomEvent('sx:contract-changed'));
const at = (u) => html`<bdi dir="ltr">@${u}</bdi>`;
/** What a contract payment was for, as printed on its receipt. An extension names its dates. */
function receiptFor(c, p) {
  if (p.kind === 'upgrade') {
    const u = (c.upgrades || []).find((x) => x.paymentId === p._id);
    return u ? tr('rc.upFor').replace('{from}', levelText(u.from)).replace('{to}', levelText(u.to)) + (u.note ? ' — ' + u.note : '') : tr('cpay.k.upgrade') + (p.note ? ' — ' + p.note : '');
  }
  if (p.kind !== 'extension') return tr('cpay.k.' + p.kind) + (p.note ? ' — ' + p.note : '');
  const x = (c.extensions || []).find((e) => e.paymentId === p._id);
  if (!x) return tr('cpay.k.extension');
  return tr('rc.extFor').replace('{from}', date(x.fromEnd)).replace('{to}', date(x.toEnd)) + (x.note ? ' — ' + x.note : '');
}

/** A contract's level in one line: stars, nights, years. */
const levelText = (x) => [x && x.hotelsLevel ? '★'.repeat(Math.min(5, x.hotelsLevel)) : '', x && x.nights !== undefined && x.nights !== null ? `${num(x.nights)} ${tr('cup.nightsShort')}` : '',
  x && x.yearsOfContract ? `${num(x.yearsOfContract)} ${tr('cup.yearsShort')}` : ''].filter(Boolean).join(sep());

/**
 * The installments (number and due date) one website installment payment paid. Money is applied to the
 * schedule in order, as the server does: first what was collected before (Excel) and discounts, then the
 * website payments in the order they were recorded.
 */
export function installmentsPaidBy(c, p) {
  const rows = (c.computed || {}).schedule || [];
  if (p.kind !== 'installment' || !rows.length) return [];
  const web = (c.payments || []).filter((x) => x.kind === 'installment');
  const sum = (list) => list.reduce((s, x) => s + (Number(x.amount) || 0), 0);
  const counted = web.filter((x) => !x.pending); // pending ones are not in installmentsCollected yet
  const i = web.findIndex((x) => x._id === p._id);
  if (i < 0) return [];
  const before = (Number(c.computed.installmentsCollected) || 0) - sum(counted) + (Number(c.discounts) || 0) + (Number(c.computed.downgradeCredit) || 0) + sum(web.slice(0, i));
  const after = before + (Number(p.amount) || 0);
  let start = 0;
  // each row it touched, with part: true when it paid only part of that installment
  return rows.map((r) => { const s = start; start += Number(r.amount) || 0; return { ...r, part: Math.min(start, after) - Math.max(s, before) < (Number(r.amount) || 0) - 0.005, hit: s < after - 0.005 && start > before + 0.005 }; })
    .filter((r) => r.hit);
}
const whenOf = (iso) => (iso ? `${date(String(iso).slice(0, 10))} ${new Date(iso).toLocaleTimeString(lang() === 'ar' ? 'ar-EG' : 'en-GB', { hour: '2-digit', minute: '2-digit' })}` : '');

// The window's state, per contract: kept while switching tabs, cleared for another contract.
let w = { no: null, tab: 'overview', payOpen: false, extOpen: false, upOpen: false, cancelOpen: false, editing: false, login: null, c: null, bookings: null, accounts: [], seq: 0, dlg: null, matches: null };

/** Open (or refresh) the window for a contract inside a routeDialog. */
export async function openContractWindow(dlg, no, { matches, redraw, pay } = {}) {
  if (w.no !== no) w = { no, tab: w.no && matches ? w.tab : 'overview', payOpen: false, extOpen: false, upOpen: false, cancelOpen: false, editing: false, login: null, c: null, bookings: null, accounts: [], seq: w.seq, dlg, matches };
  if (!dlg.open) Object.assign(w, { payOpen: false, extOpen: false, upOpen: false, cancelOpen: false, editing: false, login: null, bk: {} }); // opened again: forms closed
  w.dlg = dlg; w.matches = matches;
  if (pay) { w.tab = 'bookings'; w.bk = { pay }; } // from "Unpaid extras": that booking's payment form, open
  if (!w.bk) w.bk = {};
  const d = dlg.show({ title: `${tr('ct.col.no')} ${num(no)}`, body: w.c && redraw ? '' : skeleton(), wide: true });
  wireOnce(d.el);
  await load();
}

const skeleton = () => html`<div class="cw cw-sk" aria-hidden="true"><div class="cw-hero"><span class="sk" style="width:30%;height:14px"></span><span class="sk" style="width:55%;height:30px;margin-top:10px"></span></div>
  <div class="cw-tiles">${[1, 2, 3, 4].map(() => html`<div class="cw-tile"><span class="sk" style="width:50%;height:12px"></span><span class="sk" style="width:70%;height:24px;margin-top:8px"></span></div>`)}</div></div>`;

async function load({ keepScroll = false } = {}) {
  const my = ++w.seq, no = w.no;
  let c;
  try { c = await api('/contracts/' + encodeURIComponent(no)); }
  catch (e) { if (my === w.seq && w.dlg.current) w.dlg.current.setBody(html`<div class="sx-empty is-error">${icon('alert')}<p>${errorText(e)}</p></div>`); return; }
  if (my !== w.seq || !w.dlg.current) return;
  w.c = c;
  if (can('link') && vis(c).includes('account') && !c.linkedAccount) { try { w.accounts = await api('/contracts/link-accounts'); } catch (e) { w.accounts = []; } }
  if (my !== w.seq || !w.dlg.current) return;
  const body = w.dlg.current.body;
  const y = keepScroll ? body.scrollTop : 0;
  draw();
  body.scrollTop = y;
  if (!keepScroll) animateIn();
}
// The parts this employee may see (a gift guest has no price, installments or nights).
const vis = (c) => (c.visibleSections || SECTIONS).filter((x) => !(c.gift && ['payments', 'nights'].includes(x)));

/* ---------- drawing ---------- */
function draw() {
  const c = w.c, d = w.dlg.current;
  if (!c || !d) return;
  $('h2', d.el).textContent = `${tr(c.gift ? 'gift.no' : 'ct.col.no')} ${num(c.contractNo)}`;
  if (w.editing) { d.setBody(quickEditForm(c)); fillCollectors(d.el); return; }
  const comp = c.computed || {}, cl = c.client || {};
  const show = (x) => vis(c).includes(x);
  const perms = c.permissions || { quickEdit: false, fullEdit: false };
  const pct = Math.max(0, Math.min(100, comp.paidPercent || 0));
  const tabs = tabList(c, comp, show);
  if (!tabs.some((x) => x.id === w.tab)) w.tab = 'overview';

  const tiles = [];
  if (show('payments')) {
    tiles.push(html`<div class="cw-tile cw-tile--ring"><svg viewBox="0 0 44 44" class="sx-ring" aria-hidden="true"><circle cx="22" cy="22" r="18"/><circle cx="22" cy="22" r="18" class="is-val" data-ring="${pct / 100}"/></svg>
      <div><span>${tr('ct.col.paid')}</span><b class="num"><span data-count="${pct}">${num(pct)}</span>%</b><small>${money(comp.totalPaid)} / ${money(c.purchasePrice)}</small></div></div>`);
    tiles.push(html`<div class="cw-tile ${comp.overdueCount ? 'is-warn' : ''}"><span>${tr('ct.f.balance')}</span><b class="num">${money(comp.installmentsBalance)}</b>
      <small>${comp.overdueCount ? html`${tr('ct.overdueN').replace('{n}', num(comp.overdueCount))}${sep()}${money(comp.overdueAmount)}` : tr('ct.noOverdueShort')}</small></div>`);
    tiles.push(html`<div class="cw-tile"><span>${tr('ct.f.nextDue')}</span><b>${comp.nextDue ? date(comp.nextDue.date) : '—'}</b>
      <small>${comp.nextDue ? money(comp.nextDue.amount) : tr(c.purchaseType === 'cash' ? 'ct.type.cash' : 'ct.state.paid')}</small></div>`);
  }
  if (show('nights')) tiles.push(html`<div class="cw-tile"><span>${tr('ct.f.nightsBalance')}</span><b class="num ${comp.nightsBalance < 0 ? 'sx-neg' : ''}"><span data-count="${comp.nightsBalance || 0}">${int(comp.nightsBalance)}</span></b>
    <small>${tr('dash.ct.of').replace('{n}', num(c.nights || 0))}${sep()}${c.umrahStatus ? tr('ct.umrah.' + c.umrahStatus) : '—'}</small></div>`);
  if (show('contract') && !c.gift) tiles.push(html`<div class="cw-tile"><span>${tr('ct.f.end')}</span><b>${date(c.endOfContract)}</b><small>${c.yearsOfContract ? count('ct.yearsN', c.yearsOfContract) : ''}</small></div>`);

  const acts = [];
  if (can('reserve')) acts.push(html`<a class="btn btn--primary" href="#/bookings/new?contract=${encodeURIComponent(c.contractNo)}">${tr('bk.bookTrip')}</a>`);
  if (isAdmin()) acts.push(html`<button type="button" class="btn btn--line" data-print>${tr('pr.print')}</button>`);
  if (can('block') && !c.gift) acts.push(html`<button type="button" class="btn btn--line" data-block="${c.blocked && c.blocked.at ? 'off' : 'on'}">${tr(c.blocked && c.blocked.at ? 'blk.unblock' : 'blk.block')}</button>`);
  if (can('block')) acts.push(html`<button type="button" class="btn btn--line" data-archive="${c.archived && c.archived.at ? 'off' : 'on'}">${tr(c.archived && c.archived.at ? 'arc.restore' : 'arc.archive')}</button>`);
  if (perms.fullEdit) acts.push(html`<button type="button" class="btn btn--line" data-full-edit>${tr(perms.quickEdit ? 'ct.editAll' : 'ct.edit')}</button>`);
  if (perms.quickEdit) acts.push(html`<button type="button" class="btn btn--primary" data-quick-edit>${tr(perms.fullEdit ? 'ct.quickEdit' : 'ct.edit')}</button>`);

  d.setBody(html`<div class="cw">
    ${matchesBar()}
    <header class="cw-hero">
      <div class="cw-ids" data-in>${c.ref ? html`<span class="sx-chip">${tr('ct.refShort')} <b class="sx-mono">${num(c.ref)}</b></span>` : ''}${statusBadge(comp.status)}
        ${c.noContractNo ? html`<span class="sx-tag is-gold">${tr('cd.noContractNo')}</span>` : ''}
        ${c.blocked && c.blocked.at ? html`<span class="sx-tag is-red">${tr('blk.badge')}</span>` : ''}${c.archived && c.archived.at ? html`<span class="sx-tag">${tr('arc.badge')}</span>` : ''}</div>
      <h3 class="cw-name" data-in><bdi>${cl.name || '—'}</bdi></h3>
      <p class="cw-sub" data-in>${[show('team') && c.office ? html`<bdi>${c.office}</bdi>` : '', show('contract') && c.contractDate ? html`${date(c.contractDate)} <span class="sx-muted">(${hijri(c.contractDate)})</span>` : '', show('contract') && c.hotelsLevel ? '★'.repeat(Math.min(5, c.hotelsLevel)) : ''].filter(Boolean).map((x, i) => html`${i ? sep() : ''}${x}`)}</p>
      ${acts.length ? html`<div class="cw-actions" data-in>${acts}</div>` : ''}
    </header>
    ${c.blocked && c.blocked.at ? html`<div class="cw-alert is-red">${icon('alert')} <b>${tr('blk.isBlocked')}</b>${c.blocked.reason ? html`: <span dir="auto">${c.blocked.reason}</span>` : ''} <span class="sx-muted">${sep()}${at(c.blocked.by || '')}${sep()}${date(String(c.blocked.at).slice(0, 10))}</span></div>` : ''}
    ${tiles.length ? html`<div class="cw-tiles">${tiles}</div>` : ''}
    <div class="cw-tabs" role="tablist" aria-label="${tr('sx.ct.parts')}">${tabs.map((x) => html`<button type="button" role="tab" id="cwt-${x.id}" aria-controls="cwp-${x.id}" aria-selected="${x.id === w.tab}" tabindex="${x.id === w.tab ? '0' : '-1'}" class="cw-tab ${x.id === w.tab ? 'is-on' : ''} ${x.alert ? 'has-alert' : ''}" data-tab="${x.id}">${x.label}</button>`)}<span class="cw-ink" aria-hidden="true"></span></div>
    ${tabs.map((x) => html`<section class="cw-panel" role="tabpanel" id="cwp-${x.id}" aria-labelledby="cwt-${x.id}" data-panel="${x.id}" ${x.id === w.tab ? '' : html`hidden`}>${panel(x.id, c, comp, show)}</section>`)}
  </div>`);
  fillPhotos(d.el);
  fillCollectors(d.el);
  requestAnimationFrame(moveInk);
  if (tabs.some((x) => x.id === 'bookings')) loadBookings();
  if (w.cancelOpen && tabs.some((x) => x.id === 'cancel')) loadCancelInfo();
}

function tabList(c, comp, show) {
  const tabs = [{ id: 'overview', label: tr('cd.tab.overview') }];
  if (show('client') || show('idNumber')) tabs.push({ id: 'client', label: tr('ct.sec.client') });
  if (show('payments')) tabs.push({ id: 'payments', label: tr('ct.sec.payments') });
  if (show('nights')) tabs.push({ id: 'nights', label: tr('ct.sec.nights') });
  if (show('team')) tabs.push({ id: 'team', label: tr('ct.sec.team') });
  if (show('notes') && (c.remarks || c.sheetNotes)) tabs.push({ id: 'notes', label: tr('ct.sec.notes') });
  if (!c.gift && (comp.status === 'cancelled' ? show('cancellation') || can('cancelContract') : can('cancelContract'))) tabs.push({ id: 'cancel', label: tr('ct.sec.cancel'), alert: comp.status === 'cancelled' });
  if (can('reserve') || can('discount') || can('payment')) tabs.push({ id: 'bookings', label: tr('cd.tab.bookings') });
  tabs.push({ id: 'comments', label: tr('cm.tab') + ((c.comments || []).length ? ` (${num(c.comments.length)})` : '') });
  if (show('account')) tabs.push({ id: 'account', label: tr('cd.tab.account') });
  if ((c.sheet || []).length) tabs.push({ id: 'sheet', label: tr('cd.tab.sheet') });
  return tabs;
}

/* small builders */
const row = (label, value) => html`<tr><th scope="row">${label}</th><td>${value === '' || value === undefined || value === null ? html`<span class="sx-muted">—</span>` : value}</td></tr>`;
const block = (title, rows) => html`<div class="cw-block">${title ? html`<h4>${title}</h4>` : ''}<table class="cw-kv"><tbody>${rows}</tbody></table></div>`;
const txt = (v) => (v === undefined || v === null || v === '' ? '' : html`<bdi>${v}</bdi>`);
const yesNo = (v) => html`<span class="sx-tag ${v ? 'is-green' : 'is-grey'}">${tr(v ? 'ct.yes' : 'ct.no')}</span>`;

function phonesOf(c) {
  const ph = (c.client || {}).phones || [];
  return ph.length ? html`${ph.map((p) => html`<a class="sx-mono" href="tel:${p}" dir="ltr">${p}</a> `)}${waBtn(ph[0], WA.contract(c))}` : '';
}

function panel(id, c, comp, show) {
  const cl = c.client || {};
  switch (id) {
    case 'overview': {
      const ov = [row(tr('ct.col.no'), html`<span class="sx-mono">${num(c.contractNo)}</span>`), row(tr('ct.f.ref'), c.ref ? html`<span class="sx-mono">${num(c.ref)}</span>` : ''), row(tr('ct.f.name'), txt(cl.name))];
      if (show('contract')) ov.push(row(tr('ct.f.pax'), c.pax ? html`<b>${num(c.pax)}</b>${c.pax === 1 ? html` <span class="sx-muted">${sep()}${tr('cd.paxSingle')}</span>` : ''}` : ''));
      if (c.gift) ov.push(row(tr('gift.label'), html`<span class="sx-tag is-gold">${tr('ct.status.gift')}</span>${c.giftNote ? html` <span dir="auto">${c.giftNote}</span>` : ''}${c.giftOf ? html`${sep()}${tr('gift.withContract')} <a class="sx-mono" href="#/contracts/${encodeURIComponent(c.giftOf)}">${c.giftOf}</a>` : ''}${c.createdBy ? html` <span class="sx-muted">${sep()}${at(c.createdBy)}</span>` : ''}`));
      if (!c.gift && ((c.giftGuests || []).length || c.giftsLimit || canEditAll())) {
        const used = (c.giftGuests || []).length, lim = c.giftsLimit || 0;
        ov.push(row(tr('gift.guestsOf'), html`<span class="sx-tag ${used >= lim ? 'is-red' : 'is-gold'}">${plural('gift.usedOf', lim).replace('{u}', num(used)).replace('{n}', num(lim))}</span>
          ${canEditAll() ? html` <button type="button" class="btn btn--quiet" data-gifts="${lim}">${tr('gift.change')}</button>` : ''}
          ${(c.giftGuests || []).map((g) => html` <a href="#/contracts/${encodeURIComponent(g.contractNo)}"><bdi>${g.name || g.contractNo}</bdi> <span class="sx-mono sx-muted">${g.contractNo}</span></a>`)}`));
      }
      ov.push(row(tr('ct.col.status'), statusBadge(comp.status)));
      if (show('client')) ov.push(row(tr('ct.f.phones'), phonesOf(c)));
      if (show('contract')) ov.push(row(tr('ct.f.contractDate'), date(c.contractDate)), row(tr('ct.f.hotels'), c.hotelsLevel ? '★'.repeat(Math.min(5, c.hotelsLevel)) : ''));
      if (show('payments')) ov.push(row(tr('ct.f.type'), c.purchaseType ? tr('ct.type.' + c.purchaseType) : ''), row(tr('ct.f.price'), money(c.purchasePrice)));
      if (show('nights')) ov.push(row(tr('ct.f.nights'), html`${int(c.nights)} <span class="sx-muted">(${tr('ct.f.umrahCount')}: ${num(c.umrahCount ?? 0)})</span>`));
      if (show('team')) ov.push(row(tr('ct.f.office'), txt(c.office)));
      const meta = [];
      if (c.source === 'manual') meta.push(html`${tr('ct.addedBy').replace('{u}', '@' + (c.createdBy || '?'))}${sep()}${date((c.createdAt || '').slice(0, 10))}`);
      if (c.updatedBy) meta.push(html`${tr('ct.editedBy').replace('{u}', '@' + c.updatedBy)}${sep()}${date((c.updatedAt || '').slice(0, 10))}`);
      return html`${show('payments') && comp.overdueCount ? html`<div class="cw-alert is-red">${icon('alert')} ${count('cd.overdueAlert', comp.overdueCount)}${sep()}${money(comp.overdueAmount)}</div>` : ''}
        ${comp.status === 'cancelled' ? html`<div class="cw-alert is-red">${icon('alert')} ${tr('cd.cancelAlert')}</div>` : ''}
        ${comp.nightsUsedUp && !c.gift && !['finished', 'cancelled'].includes(comp.status) ? html`<div class="cw-alert is-gold">${icon('alert')} ${tr('owe.nightsUsed')}${show('payments') && comp.installmentsBalance > 0 ? html`${sep()}${money(comp.installmentsBalance)}` : ''}</div>` : ''}
        ${block('', ov)}${meta.length ? html`<p class="cw-meta">${meta.map((m, i) => html`${i ? html`<br>` : ''}${m}`)}</p>` : ''}`;
    }
    case 'client': {
      const personal = [row(tr('ct.f.name'), txt(cl.name))];
      if (show('client')) personal.push(row(tr('ct.f.spouse'), txt(cl.spouseName)), row(tr('ct.f.job'), txt(cl.job)), row(tr('ct.f.nationality'), txt(cl.nationality)));
      if (show('idNumber')) personal.push(row(tr('ct.f.idType'), txt(cl.idType)), row(tr('ct.f.idNumber'), cl.idNumber ? html`<span class="sx-mono">${cl.idNumber}</span>` : ''));
      const contact = show('client') ? [row(tr('ct.f.phones'), phonesOf(c)), row(tr('ct.f.email'), cl.email ? html`<a href="mailto:${cl.email}">${cl.email}</a>` : ''), row(tr('ct.f.address'), txt(cl.address)), row(tr('ct.f.area'), txt(cl.area))] : null;
      return html`<div class="cw-cols">${block(tr('cd.personal'), personal)}${contact ? block(tr('cd.contact'), contact) : ''}</div>`;
    }
    case 'payments': return paymentsPanel(c, comp);
    case 'nights': return html`<div class="cw-cols">${block(tr('cd.nights'), [row(tr('ct.f.nights'), int(c.nights)), row(tr('ct.f.nightsUsed'), int(c.nightsUsed)),
      row(tr('ct.f.websiteNights'), c.websiteNights ? int(c.websiteNights) : ''), row(tr('ct.f.nightsBalance'), html`<b class="${comp.nightsBalance < 0 ? 'sx-neg' : ''}">${int(comp.nightsBalance)}</b>`), row(tr('ct.f.reserved'), int(c.reservedNights))])}
      ${block(tr('cd.trips'), [row(tr('ct.f.umrahCount'), num(c.umrahCount ?? 0)), row(tr('ct.f.umrahStatus'), c.umrahStatus ? html`<span class="sx-tag ${c.umrahStatus === 'used' ? 'is-grey' : 'is-green'}">${tr('ct.umrah.' + c.umrahStatus)}</span>` : ''),
        row(tr('ct.f.lastTrip'), lastTrip(c)), row(tr('ct.f.lastUse'), c.lastUse ? date(c.lastUse) : ''),
        row(tr('ct.f.umrahFees'), c.umrahFees && (c.umrahFees.total || c.umrahFees.paid) ? `${money(c.umrahFees.paid)} / ${money(c.umrahFees.total)}` : ''),
        row(tr('ct.f.hajj'), c.hajj && (c.hajj.used || c.hajj.balance) ? `${num(c.hajj.used)} / ${num(c.hajj.balance)}` : ''), row(tr('ct.f.hajjType'), txt(c.hajjType))])}</div>`;
    case 'team': {
      const flags = Object.entries(c.flags || {}).filter(([, v]) => v).map(([k]) => html`<span class="sx-tag">${k}</span> `);
      const coll = can('assignCollector') && !c.gift
        ? html`<form class="cw-inline" data-collector-form><label class="sr-only" for="cwColl">${tr('ct.f.collector')}</label><select id="cwColl" name="collector" data-coll-select data-current="${(c.team && c.team.collector) || ''}"></select>
            <button type="submit" class="btn btn--primary">${tr('ct.save')}</button></form>` : txt(c.team && c.team.collector);
      return html`<div class="cw-cols">${block(tr('cd.office'), [row(tr('ct.f.office'), txt(c.office)), row(tr('ct.f.csOffice'), txt(c.csOffice)), row(tr('ct.f.owner'), txt(c.accountOwner))])}
        ${block(tr('cd.people'), [row(tr('ct.f.supervisor'), txt(c.team && c.team.collectionSupervisor)), row(tr('ct.f.collector'), coll), row(tr('ct.f.sales'), txt(c.team && c.team.sales))])}
        ${block(tr('cd.status'), [row(tr('ct.f.active'), yesNo(c.isActive)), row(tr('ct.f.sentToAlex'), yesNo(c.sentToAlex)), row(tr('ct.f.flags'), flags.length ? flags : '')])}</div>`;
    }
    case 'notes': return html`${c.remarks ? html`<div class="cw-note"><h4>${tr('ct.f.remarks')}</h4><p dir="auto">${c.remarks}</p></div>` : ''}${c.sheetNotes ? html`<div class="cw-note"><h4>${tr('ct.f.sheetNotes')}</h4><p dir="auto">${c.sheetNotes}</p></div>` : ''}`;
    case 'cancel': return cancelPanel(c, comp, show);
    case 'bookings': return html`<p class="cw-meta">${tr('cd.bookingsHint')}</p>${oldTrips(c, show)}<h4 class="cw-sub-h">${icon('plane')} ${tr('cd.websiteTrips')}</h4><div data-bookings>${loadingRow()}</div>
      ${can('reserve') ? html`<a class="btn btn--primary" href="#/bookings/new?contract=${encodeURIComponent(c.contractNo)}">${tr('bk.bookTrip')}</a>` : ''}`;
    case 'comments': return commentsPanel(c);
    case 'account': return accountPanel(c);
    case 'sheet': return html`<div class="cw-sheet-head"><p class="cw-meta">${count('cd.sheetHint', c.sheet.length)}</p>
      <label class="sr-only" for="cwSheetQ">${tr('cd.sheetSearch')}</label><input id="cwSheetQ" type="search" class="input" placeholder="${tr('cd.sheetSearch')}" data-sheet-q></div>
      <div class="cw-scroll"><table class="cw-grid"><thead><tr><th>${tr('cd.sheetCol')}</th><th>${tr('cd.sheetVal')}</th></tr></thead>
      <tbody>${c.sheet.map((x) => html`<tr><td class="sx-mono">${x.h}</td><td dir="auto">${x.v}</td></tr>`)}</tbody></table></div>`;
    default: return '';
  }
}
const loadingRow = () => html`<div class="sx-sk"><div class="sx-sk-row"><span class="sk" style="width:40%"></span><span class="sk" style="width:20%"></span></div></div>`;
const lastTrip = (c) => (c.lastTrip && (c.lastTrip.no || c.lastTrip.date) ? html`${c.lastTrip.no ? html`<bdi>#${num(c.lastTrip.no)}</bdi>${sep()}` : ''}${date(c.lastTrip.date)}` : '');
function oldTrips(c, show) {
  if (!show('nights') || !(lastTrip(c) || c.lastUse || c.nightsUsed)) return '';
  return html`<div class="cw-old">${block(tr('cd.oldTrips'), [row(tr('ct.f.lastTrip'), lastTrip(c)), row(tr('ct.f.lastUse'), c.lastUse ? date(c.lastUse) : ''), row(tr('ct.f.nightsUsed'), int(c.nightsUsed)),
    row(tr('ct.f.umrahStatus'), c.umrahStatus ? tr('ct.umrah.' + c.umrahStatus) : '')])}<p class="cw-meta">${tr('cd.oldTripsHint')}</p></div>`;
}

/* ---------- payments: amounts, installments, the website's payments, extensions, plan, schedule ---------- */
function paymentsPanel(c, comp) {
  const plan = c.installmentPlan || [], schedule = comp.schedule || [];
  const pct = Math.max(0, Math.min(100, comp.paidPercent || 0));
  const mon = [row(tr('ct.f.type'), c.purchaseType ? tr('ct.type.' + c.purchaseType) : ''), row(tr('ct.f.price'), money(c.purchasePrice)), row(tr('ct.f.deposit'), money(c.deposit)),
    row(tr('ct.f.depositCollected'), money(comp.depositCollected ?? c.depositCollected)), row(tr('ct.f.totalPaid'), html`<b>${money(comp.totalPaid)}</b>`),
    row(tr('cup.balance'), comp.upgradeBalance > 0 ? html`<b>${money(comp.upgradeBalance)}</b>` : ''), row(tr('cup.refund'), comp.refundDue > 0 ? html`<b>${money(comp.refundDue)}</b>` : '')];
  const inst = c.purchaseType === 'installments' ? [row(tr('ct.f.totalInst'), money(comp.totalInstallments)),
    row(tr('ct.f.instCollected'), html`${money(comp.installmentsCollected ?? c.installmentsCollected)} <span class="sx-muted">(${num(comp.installmentsPaidCount ?? c.installmentsPaidCount ?? 0)} / ${num(comp.installmentsCount ?? 0)})</span>`),
    row(tr('ct.f.discounts'), money(c.discounts)), row(tr('ct.f.balance'), html`<b>${money(comp.installmentsBalance)}</b>`),
    row(tr('ct.f.every'), c.installmentEveryMonths ? count('ct.everyN', c.installmentEveryMonths) : ''), row(tr('ct.f.firstDue'), date(c.firstDueDate)), row(tr('ct.f.lastDue'), date(comp.lastDueDate))] : null;
  const counts = schedule.reduce((a, r) => { a[r.state] = (a[r.state] || 0) + 1; return a; }, {});
  return html`<div class="cw-progress"><div><span>${tr('ct.f.totalPaid')}</span><b>${num(pct)}%</b></div><span class="sx-bar"><i data-bar style="width:${pct}%"></i></span></div>
    <div class="cw-cols">${block(tr('cd.amounts'), mon)}${inst ? block(tr('cd.installments'), inst) : ''}</div>
    ${websitePayments(c, comp)}${extensions(c, comp)}${upgrades(c, comp)}
    ${plan.length ? html`<div class="cw-block"><h4>${tr('ct.f.plan')}</h4><table class="cw-grid"><thead><tr><th>${tr('ct.form.planCount')}</th><th class="is-num">${tr('ct.form.planAmount')}</th><th class="is-num">${tr('cd.subtotal')}</th></tr></thead>
      <tbody>${plan.map((p) => html`<tr><td>${num(p.count)}</td><td class="is-num">${money(p.amount)}</td><td class="is-num">${money(p.count * p.amount)}</td></tr>`)}</tbody>
      <tfoot><tr><td>${num(comp.installmentsCount ?? 0)}</td><td></td><td class="is-num"><b>${money(comp.totalInstallments)}</b></td></tr></tfoot></table></div>` : ''}
    ${schedule.length ? html`<div class="cw-block"><h4>${tr('ct.f.schedule')} <span class="cw-legend">${['paid', 'overdue', 'partial', 'upcoming'].filter((x) => counts[x]).map((x) => html`<span class="sx-tag ${STATE[x]}">${tr('ct.state.' + x)} ${num(counts[x])}</span>`)}</span></h4>
      <div class="cw-scroll"><table class="cw-grid cw-schedule"><thead><tr><th>#</th><th>${tr('ct.sched.due')}</th><th class="is-num">${tr('ct.sched.amount')}</th><th class="is-num">${tr('ct.sched.paid')}</th><th>${tr('ct.sched.state')}</th></tr></thead>
      <tbody>${schedule.map((r) => html`<tr class="${comp.nextDue && r.dueDate === comp.nextDue.date && r.state !== 'paid' ? 'is-next' : ''}"><td class="sx-mono">${num(r.no)}</td><td>${date(r.dueDate)}</td><td class="is-num">${money(r.amount)}</td><td class="is-num">${money(r.paid)}</td><td><span class="sx-tag ${STATE[r.state]}">${tr('ct.state.' + r.state)}</span></td></tr>`)}</tbody></table></div></div>` : ''}`;
}

/** Installments get a system receipt number unless a manual (paper) receipt is ticked: then the number is typed. */
function receiptBoxes(f) {
  const auto = f.kind.value === 'installment' && !f.manualReceipt.checked;
  $('[data-receipt-box]', f).hidden = auto; $('[data-receipt-auto]', f).hidden = !auto;
  f.receiptNo.required = f.manualReceipt.checked;
}
const methodOptions = () => listOptions('payMethod').map((o) => html`<option value="${o.value}">${o.label}</option>`);
function websitePayments(c, comp) {
  const pays = (c.payments || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const okToAdd = can('installments') && comp.status !== 'cancelled';
  const depLeft = Math.max(0, Math.round(((c.deposit || 0) - (comp.depositCollected || 0)) * 100) / 100);
  const instLeft = Math.max(0, (comp.installmentsBalance || 0) - (comp.pendingInstallments || 0)), upLeft = Math.max(0, comp.upgradeBalance || 0);
  const first = instLeft > 0 ? 'installment' : upLeft > 0 ? 'upgrade' : 'deposit';
  return html`<div class="cw-block"><h4 class="cw-h-row">${icon('card')} ${tr('cpay.title')}
      ${okToAdd && !w.payOpen && (depLeft > 0 || instLeft > 0 || upLeft > 0) ? html`<button type="button" class="btn btn--line" data-pay-open>${tr('cpay.add')}</button>` : ''}</h4>
    ${w.payOpen ? html`<form class="cw-form" data-pay-form novalidate>
      <div class="field"><label for="cpKind">${tr('cpay.kind')}</label><select id="cpKind" name="kind" data-left-installment="${instLeft}" data-left-deposit="${depLeft}" data-left-upgrade="${upLeft}">
        ${instLeft > 0 ? html`<option value="installment">${tr('cpay.k.installment')} (${tr('pay.remaining')} ${money(instLeft)})</option>` : ''}
        ${upLeft > 0 ? html`<option value="upgrade">${tr('cpay.k.upgrade')} (${tr('pay.remaining')} ${money(upLeft)})</option>` : ''}
        ${depLeft > 0 ? html`<option value="deposit">${tr('cpay.k.deposit')} (${tr('pay.remaining')} ${money(depLeft)})</option>` : ''}</select></div>
      <div class="field"><label for="cpAmount">${tr('pay.amount')}</label><div class="cw-money"><input id="cpAmount" name="amount" type="number" min="0.01" max="${{ installment: instLeft, upgrade: upLeft, deposit: depLeft }[first]}" step="any" inputmode="decimal" required><span>${tr('ct.currency')}</span></div>
        <button type="button" class="btn btn--quiet" data-pay-all>${tr('cpay.allLeft')}</button></div>
      <div class="field"><label for="cpDate">${tr('pay.date')}</label><input id="cpDate" name="date" type="date" value="${today()}" max="${today()}" required></div>
      <div class="field"><label for="cpMethod">${tr('pay.method')}</label><select id="cpMethod" name="method">${methodOptions()}</select></div>
      <div class="field" data-receipt-box ${first === 'installment' ? 'hidden' : ''}><label for="cpReceipt">${tr('pay.receipt')}</label><input id="cpReceipt" name="receiptNo" maxlength="40" dir="ltr"></div>
      <p class="hint cw-wide" data-receipt-auto ${first === 'installment' ? '' : 'hidden'}>${tr('cpay.receiptAuto')}</p>
      <label class="sx-check cw-wide"><input type="checkbox" name="manualReceipt" data-manual> ${tr('cpay.manual')}</label>
      <div class="field cw-wide"><label for="cpNote">${tr('pay.note')}</label><input id="cpNote" name="note" maxlength="300"></div>
      <p class="form-msg cw-wide" data-msg></p>
      <div class="sx-actions cw-wide"><button type="button" class="btn btn--line" data-pay-close>${tr('ct.cancelEdit')}</button><button type="submit" class="btn btn--primary">${tr('pay.save')}</button></div></form>` : ''}
    ${pays.length ? html`<div class="cw-scroll"><table class="cw-grid"><thead><tr><th>${tr('pay.date')}</th><th>${tr('cpay.kind')}</th><th class="is-num">${tr('pay.amount')}</th><th>${tr('pay.method')}</th><th>${tr('pay.receipt')}</th><th>${tr('pay.by')}</th><th><span class="sr-only">${tr('sx.ct.actions')}</span></th></tr></thead>
      <tbody>${pays.map((p) => html`<tr data-key="${p._id}"><td>${date(p.date)}</td><td>${tr('cpay.k.' + p.kind)}${p.pending ? html` <span class="sx-tag is-gold" title="${tr('cpay.pendingHint')}">${tr('cpay.pending')}</span>` : ''}</td><td class="is-num"><b>${money(p.amount)}</b></td><td>${tr('pay.m.' + (p.method || 'cash'))}</td>
        <td class="sx-mono">${p.receiptNo || '—'}</td><td class="sx-muted">${at(p.recordedBy || '')}</td>
        <td class="cw-row-acts"><button type="button" class="btn btn--quiet" data-receipt="${p._id}">${tr('rc.print')}</button>
          ${can('deletePayments') && p.kind !== 'extension' ? html`<button type="button" class="icon-btn" data-pay-del="${p._id}" aria-label="${tr('pay.delete')}">${icon('close')}</button>` : ''}</td></tr>`)}</tbody></table></div>`
      : html`<p class="cw-meta">${tr('cpay.none')}</p>`}</div>`;
}

function extensions(c, comp) {
  const okToAdd = can('installments') && comp.status !== 'cancelled';
  const exts = c.extensions || [];
  if (!okToAdd && !exts.length) return '';
  const base = c.endOfContract && c.endOfContract > today() ? c.endOfContract : today();
  const d = new Date(base + 'T00:00:00'); d.setFullYear(d.getFullYear() + 1);
  const nextYear = d.toLocaleDateString('en-CA');
  return html`<div class="cw-block"><h4 class="cw-h-row">${icon('calendar')} ${tr('cext.title')}
      ${okToAdd && !w.extOpen ? html`<button type="button" class="btn btn--line" data-ext-open>${tr('cext.btn')}</button>` : ''}</h4>
    ${w.extOpen ? html`<form class="cw-form" data-ext-form novalidate>
      <div class="field"><label for="ceEnd">${tr('cext.newEnd')}</label><input id="ceEnd" name="newEnd" type="date" value="${nextYear}" min="${c.endOfContract || ''}" required></div>
      <div class="field"><label for="ceFee">${tr('cext.fee')}</label><div class="cw-money"><input id="ceFee" name="fee" type="number" min="0" step="any" inputmode="decimal" required><span>${tr('ct.currency')}</span></div></div>
      <div class="field"><label for="ceDate">${tr('pay.date')}</label><input id="ceDate" name="date" type="date" value="${today()}" max="${today()}"></div>
      <div class="field"><label for="ceMethod">${tr('pay.method')}</label><select id="ceMethod" name="method">${methodOptions()}</select></div>
      <div class="field"><label for="ceReceipt">${tr('pay.receipt')}</label><input id="ceReceipt" name="receiptNo" maxlength="40" dir="ltr"></div>
      <div class="field cw-wide"><label for="ceNote">${tr('pay.note')}</label><input id="ceNote" name="note" maxlength="300"></div>
      <p class="form-msg cw-wide" data-msg></p>
      <div class="sx-actions cw-wide"><button type="button" class="btn btn--line" data-ext-close>${tr('ct.cancelEdit')}</button><button type="submit" class="btn btn--primary">${tr('cext.save')}</button></div></form>` : ''}
    ${exts.length ? html`<table class="cw-grid"><thead><tr><th>${tr('cext.from')}</th><th>${tr('cext.to')}</th><th class="is-num">${tr('cext.fee')}</th><th>${tr('pay.by')}</th><th><span class="sr-only">${tr('sx.ct.actions')}</span></th></tr></thead>
      <tbody>${exts.map((x) => html`<tr><td>${date(x.fromEnd)}</td><td><b>${date(x.toEnd)}</b></td><td class="is-num">${money(x.fee || 0)}</td><td class="sx-muted">${at(x.by || '')}</td>
        <td class="cw-row-acts">${x.paymentId && (c.payments || []).some((p) => p._id === x.paymentId) ? html`<button type="button" class="btn btn--quiet" data-receipt="${x.paymentId}">${tr('rc.print')}</button>` : ''}</td></tr>`)}</tbody></table>
      ${can('deletePayments') ? html`<button type="button" class="btn btn--quiet" data-ext-undo>${tr('cext.undo')}</button>` : ''}` : html`<p class="cw-meta">${tr('cext.none')}</p>`}</div>`;
}

function upgrades(c, comp) {
  const okToAdd = can('installments') && canEditAll() && comp.status !== 'cancelled';   // it changes the price
  const ups = c.upgrades || [];
  if (!okToAdd && !ups.length) return '';
  const lv = c.hotelsLevel || 0;
  return html`<div class="cw-block"><h4 class="cw-h-row">${icon('star')} ${tr('cup.title')}
      ${okToAdd && !w.upOpen ? html`<button type="button" class="btn btn--line" data-up-open>${tr('cup.btn')}</button>` : ''}</h4>
    ${w.upOpen ? html`<form class="cw-form" data-up-form novalidate>
      <div class="field"><label for="cuType">${tr('cup.type')}</label><select id="cuType" name="type"><option value="upgrade">${tr('cup.t.upgrade')}</option><option value="downgrade">${tr('cup.t.downgrade')}</option></select></div>
      <div class="field"><label for="cuLevel">${tr('ct.f.hotels')}</label><select id="cuLevel" name="hotelsLevel">${lv ? '' : html`<option value="">—</option>`}${[1, 2, 3, 4, 5].map((s) => html`<option value="${s}" ${s === lv ? 'selected' : ''}>${'★'.repeat(s)}</option>`)}</select></div>
      <div class="field"><label for="cuNights">${tr('ct.f.nights')}</label><input id="cuNights" name="nights" type="number" min="0" step="1" inputmode="numeric" value="${c.nights ?? ''}"></div>
      <div class="field"><label for="cuYears">${tr('ct.f.years')}</label><input id="cuYears" name="yearsOfContract" type="number" min="1" max="99" step="1" inputmode="numeric" value="${c.yearsOfContract ?? ''}"></div>
      <div class="field"><label for="cuPrice">${tr('cup.newPrice')}</label><div class="cw-money"><input id="cuPrice" name="newPrice" type="number" min="0" step="any" inputmode="decimal" value="${c.purchasePrice ?? ''}" required><span>${tr('ct.currency')}</span></div>
        <span class="hint">${tr('cup.priceNow').replace('{p}', money(c.purchasePrice || 0))}</span></div>
      <div class="field" data-up-pay><label for="cuPaid">${tr('cup.paidNow')}</label><div class="cw-money"><input id="cuPaid" name="paidNow" type="number" min="0" step="any" inputmode="decimal" value="0"><span>${tr('ct.currency')}</span></div><span class="hint">${tr('cup.paidNowHint')}</span></div>
      <div class="field" data-up-pay><label for="cuDate">${tr('pay.date')}</label><input id="cuDate" name="date" type="date" value="${today()}" max="${today()}"></div>
      <div class="field" data-up-pay><label for="cuMethod">${tr('pay.method')}</label><select id="cuMethod" name="method">${methodOptions()}</select></div>
      <div class="field" data-up-pay><label for="cuReceipt">${tr('pay.receipt')}</label><input id="cuReceipt" name="receiptNo" maxlength="40" dir="ltr"></div>
      <div class="field cw-wide"><label for="cuNote">${tr('pay.note')}</label><input id="cuNote" name="note" maxlength="300"></div>
      <p class="form-msg cw-wide" data-msg></p>
      <div class="sx-actions cw-wide"><button type="button" class="btn btn--line" data-up-close>${tr('ct.cancelEdit')}</button><button type="submit" class="btn btn--primary">${tr('cup.save')}</button></div></form>` : ''}
    ${ups.length ? html`<div class="cw-scroll"><table class="cw-grid"><thead><tr><th>${tr('cup.type')}</th><th>${tr('cup.from')}</th><th>${tr('cup.to')}</th><th class="is-num">${tr('cup.diff')}</th><th>${tr('pay.by')}</th><th><span class="sr-only">${tr('sx.ct.actions')}</span></th></tr></thead>
      <tbody>${ups.map((u) => html`<tr><td><span class="sx-tag ${u.type === 'upgrade' ? 'is-green' : 'is-gold'}">${tr('cup.t.' + u.type)}</span></td><td>${levelText(u.from)}</td><td><b>${levelText(u.to)}</b></td>
        <td class="is-num">${money(u.diff || 0)}</td><td class="sx-muted">${at(u.by || '')}</td>
        <td class="cw-row-acts">${u.paymentId && (c.payments || []).some((p) => p._id === u.paymentId) ? html`<button type="button" class="btn btn--quiet" data-receipt="${u.paymentId}">${tr('rc.print')}</button>` : ''}</td></tr>`)}</tbody></table></div>
      ${can('deletePayments') ? html`<button type="button" class="btn btn--quiet" data-up-undo>${tr('cup.undo')}</button>` : ''}` : html`<p class="cw-meta">${tr('cup.none')}</p>`}</div>`;
}

/* ---------- cancellation ---------- */
function cancelPanel(c, comp, show) {
  const x = c.cancellation;
  if (comp.status === 'cancelled') {
    if (!x) return html`<div class="cw-alert is-red">${icon('alert')} ${tr('cx.hidden')}</div>`;
    return html`${block(tr('ct.sec.cancel'), [row(tr('ct.col.status'), statusBadge('cancelled')), row(tr('cx.date'), x.date ? date(x.date) : x.at ? date(String(x.at).slice(0, 10)) : ''),
      row(tr('cx.reason'), txt(x.reason)), row(tr('cx.paid'), money(x.totalPaid || 0)), row(tr('cx.fees'), money(x.fees || 0)), row(tr('cx.usedNightsCost'), money(x.usedNightsCost || 0)),
      row(tr('cx.refund'), html`<b class="sx-neg">${money(x.refunded || 0)}</b>`), ...(x.bookingsCancelled ? [row(tr('cx.bookingsCancelled'), num(x.bookingsCancelled))] : []),
      row(tr('cx.by'), x.by ? at(x.by) : '')])}
      ${(x.refundPlan || []).length ? html`<div class="cw-block"><h4 class="cw-h-row">${icon('card')} ${tr('cx.plan')}
          <button type="button" class="btn btn--line" data-refund-print>${tr('cx.printOrders')}</button></h4>
        <table class="cw-grid"><thead><tr><th>${tr('cx.orderNo')}</th><th>${tr('cx.payOn')}</th><th class="is-num">${tr('pay.amount')}</th><th>${tr('cx.paidOut')}</th><th><span class="sr-only">${tr('sx.ct.actions')}</span></th></tr></thead>
        <tbody>${x.refundPlan.map((p) => html`<tr><td>${num(p.no)}</td><td>${date(p.date)}</td><td class="is-num"><b>${money(p.amount)}</b></td>
          <td>${p.paidDate ? html`<b>${date(p.paidDate)}</b>` : html`<span class="cw-meta">${tr('cx.notPaid')}</span>`}</td>
          <td class="cw-row-acts"><button type="button" class="btn btn--quiet" data-refund-print="${p.no}">${tr('cx.printOne')}</button>
            ${p.paidDate ? html`<button type="button" class="btn btn--line" data-refund-receipt="${p.no}">${tr('cx.printReceipt')}</button>
              ${can('deletePayments') ? html`<button type="button" class="btn btn--quiet" data-refund-unpaid="${p.no}">${tr('cx.unpaid')}</button>` : ''}`
            : can('cancelContract') ? html`<button type="button" class="btn btn--line" data-refund-paid="${p.no}">${tr('cx.markPaid')}</button>` : ''}</td></tr>`)}</tbody></table></div>` : ''}
      ${x.by || x.at ? '' : html`<p class="cw-meta">${tr('cx.fromSheet')}</p>`}
      ${isAdmin() ? html`<button type="button" class="btn btn--line" data-cancel-undo>${tr('cx.undo')}</button>` : ''}`;
  }
  if (!can('cancelContract')) return '';
  if (!w.cancelOpen) return html`<div class="cw-intro"><p>${tr('cx.notCancelled')}</p><button type="button" class="btn btn--danger" data-cancel-open>${tr('cx.start')}</button></div>`;
  const paid = comp.totalPaid || 0;
  return html`<form class="cw-form is-danger" data-cancel-form novalidate>
    <h4 class="cw-wide">${tr('cx.title')} <span class="sx-mono">${num(c.contractNo)}</span></h4>
    <div class="field"><span class="cw-label">${tr('cx.paid')}</span><b data-cx-paid="${paid}">${money(paid)}</b></div>
    <div class="field"><span class="cw-label">${tr('cx.nights')}</span><b>${int((c.nightsUsed || 0) + (c.websiteNights || 0))} / ${int(c.nights || 0)}</b></div>
    <div class="field"><label for="cxDate">${tr('cx.date')}</label><input id="cxDate" name="date" type="date" value="${today()}" max="${today()}" required></div>
    <div class="field"><label for="cxFees">${tr('cx.fees')}</label><div class="cw-money"><input id="cxFees" name="fees" type="number" min="0" step="any" inputmode="decimal" value="0" data-cx-calc><span>${tr('ct.currency')}</span></div></div>
    <div class="field"><label for="cxNightsCost">${tr('cx.usedNightsCost')}</label><div class="cw-money"><input id="cxNightsCost" name="usedNightsCost" type="number" min="0" step="any" inputmode="decimal" value="0" data-cx-calc><span>${tr('ct.currency')}</span></div></div>
    <div class="field"><label for="cxRefund">${tr('cx.refund')}</label><div class="cw-money"><input id="cxRefund" name="refunded" type="number" min="0" max="${paid}" step="any" inputmode="decimal" value="${paid}"><span>${tr('ct.currency')}</span></div><p class="hint">${tr('cx.refundHint')}</p></div>
    <div class="field"><label for="cxParts">${tr('cx.parts')}</label><input id="cxParts" name="parts" type="number" min="1" max="60" step="1" inputmode="numeric" value="1" required></div>
    <div class="field"><label for="cxFirst">${tr('cx.firstDate')}</label><input id="cxFirst" name="firstDate" type="date" value="${today()}" min="${today()}" required></div>
    <div class="field"><label for="cxEvery">${tr('cx.every')}</label><input id="cxEvery" name="everyMonths" type="number" min="1" max="12" step="1" inputmode="numeric" value="1" required></div>
    <div class="field cw-wide"><label for="cxReason">${tr('cx.reason')}</label><textarea id="cxReason" name="reason" rows="2" maxlength="500" dir="auto" required placeholder="${tr('cx.reasonPh')}"></textarea></div>
    <div class="cw-wide" data-cx-info><span class="cw-meta">…</span></div>
    <p class="form-msg cw-wide" data-msg></p>
    <div class="sx-actions cw-wide"><button type="button" class="btn btn--line" data-cancel-close>${tr('cx.back')}</button><button type="submit" class="btn btn--danger">${tr('cx.save')}</button></div></form>`;
}
async function loadCancelInfo() {
  const no = w.no;
  const box = $('[data-cx-info]', w.dlg.current.el);
  if (!box) return;
  try {
    const info = await api('/contracts/' + encodeURIComponent(no) + '/cancel-info');
    if (w.no !== no || !box.isConnected) return; // another contract is open now
    const paidEl = $('[data-cx-paid]', w.dlg.current.el);
    if (paidEl && Number(paidEl.dataset.cxPaid) !== info.totalPaid) { paidEl.dataset.cxPaid = info.totalPaid; paidEl.textContent = money(info.totalPaid); cxRefund(); }
    render(box, info.bookings.length
      ? html`<div class="cw-alert is-gold">${icon('alert')} <b>${tr('cx.bookingsWarn')}</b><ul>${info.bookings.map((b) => html`<li><bdi>${b.destination || ''}</bdi>${sep()}${date(b.start)} ${rarr()} ${date(b.end)}${sep()}${count('nb.seats', b.seats || 1)}</li>`)}</ul></div>`
      : html`<span class="cw-meta">${tr('cx.noBookings')}</span>`);
  } catch (e) { if (w.no === no && box.isConnected) render(box, html`<span class="sx-neg">${errorText(e)}</span>`); }
}
// refund = paid − fees − used nights, until the person types their own amount
function cxRefund() {
  const el = w.dlg.current && w.dlg.current.el;
  const f = el && $('[data-cancel-form]', el);
  if (!f || f.refunded.dataset.touched) return;
  const paid = Number($('[data-cx-paid]', el).dataset.cxPaid) || 0;
  f.refunded.value = Math.max(0, Math.round((paid - (Number(f.fees.value) || 0) - (Number(f.usedNightsCost.value) || 0)) * 100) / 100);
}

/* ---------- bookings on this contract: payments towards extras, discounts, hotels, names ---------- */
async function loadBookings() {
  const no = w.no;
  let list;
  try { [list] = await Promise.all([api('/reservations/by-contract/' + encodeURIComponent(no)), loadCatalog(), loadLists()]); }
  catch (e) { const b = w.dlg.current && $('[data-bookings]', w.dlg.current.el); if (b) render(b, html`<p class="sx-neg">${errorText(e)}</p>`); return; }
  if (w.no !== no || !w.dlg.current) return;
  w.bookings = list;
  await drawBookings(true);
  if (w.bk.pay) { const f = $(`[data-bpay-form="${CSS.escape(w.bk.pay)}"] input[name="amount"]`, w.dlg.current.el); if (f) { f.closest('.cw-booking').scrollIntoView({ block: 'center' }); f.focus(); } }
}
async function drawBookings(animate) {
  const el = w.dlg.current && w.dlg.current.el;
  const box = el && $('[data-bookings]', el);
  if (!box || !w.bookings) return;
  const phone = ((w.c.client || {}).phones || [])[0];
  const hotelsFor = w.bk.hotels ? await hotelPicker(hotelNamesOf(w.bookings.find((r) => r._id === w.bk.hotels) || {})) : '';
  const live = (r) => can('reserve') && r.status !== 'rejected';
  render(box, w.bookings.length ? html`${w.bookings.map((r) => html`<article class="cw-booking" data-key="${r._id}">
      <div class="cw-booking-top"><div><b>${r.destination}</b> <span class="sx-muted">${sep()}${date(r.start)} ${rarr()} ${date(r.end)}</span></div>${bookingTag(r.status)}</div>
      ${travelersSummary(r)}
      ${live(r) && !(r.room && r.room.roomId) ? (w.bk.hotels === r._id
        ? html`<div class="bk-hotel-edit" data-bk-hotels-for="${r._id}">${hotelsFor}<div class="sx-actions"><button type="button" class="btn btn--line" data-bk-hotels-close>${tr('ct.cancelEdit')}</button><button type="button" class="btn btn--primary" data-bk-hotels-save="${r._id}">${tr('hn.save')}</button></div></div>`
        : html`<button type="button" class="btn btn--quiet" data-bk-hotels="${r._id}">${tr(hotelNamesOf(r).makkah.length || hotelNamesOf(r).madinah.length ? 'hn.edit' : 'hn.addHotels')}</button>`) : ''}
      ${live(r) && (r.travelers || []).length ? (w.bk.names === r._id
        ? html`<form class="cw-form" data-bk-names-form="${r._id}" novalidate>${r.travelers.map((x, i) => html`<div class="field cw-wide bk-name-row"><label for="bkn-${i}">${tr('bk.travNamePh').replace('{n}', num(i + 1))}</label>
            <input id="bkn-${i}" class="input" name="n${i}" maxlength="100" dir="auto" value="${x.name || ''}">
            <span class="bk-brought">${['passport', 'photo'].map((k) => html`<label class="sx-check"><input type="checkbox" data-brought="${k}" data-i="${i}" ${x.brought && x.brought[k] ? html`checked` : ''}> ${tr('bk.brought.' + k)}</label>`)}</span></div>`)}
            <p class="form-msg cw-wide" data-msg></p><div class="sx-actions cw-wide"><button type="button" class="btn btn--line" data-bk-names-close>${tr('ct.cancelEdit')}</button><button type="submit" class="btn btn--primary">${tr('bk.saveNames')}</button></div></form>`
        : html`<button type="button" class="btn btn--quiet ${r.travelers.some((x) => !(x.name || '').trim() || !(x.brought && x.brought.passport && x.brought.photo)) ? 'sx-neg' : ''}" data-bk-names="${r._id}">${tr(r.travelers.some((x) => !(x.name || '').trim()) ? 'bk.addNames' : 'bk.editNames')}</button>`) : ''}
      <p class="cw-meta">${r.createdBy ? html`${tr('bk.bookedBy').replace('{u}', '@' + r.createdBy)}${sep()}` : ''}${date((r.createdAt || '').slice(0, 10))}${r.notes ? html`${sep()}<span dir="auto">${r.notes}</span>` : ''}</p>
      ${phone && r.status !== 'rejected' ? waBtn(phone, WA.booking(r)) : ''}
      ${r.status !== 'rejected' && r.scheduleId ? html`<button type="button" class="btn btn--line" data-bk-program="${r._id}">${tr('tp.print')}</button>` : ''}
      ${paymentsBox(r, { open: w.bk.pay === r._id })}
      ${discountBox(r, { open: w.bk.dr === r._id })}
    </article>`)}` : html`<p class="cw-meta">${tr('cd.noBookings')}</p>`);
  drawBars(box);
  if (animate && !reduced() && window.gsap && !$('[data-panel="bookings"]', el).hidden) gsap.from(box.children, { y: 12, autoAlpha: 0, duration: 0.35, stagger: 0.05, ease: 'power3.out', clearProps: 'all' });
}
const putBooking = (updated) => { w.bookings = w.bookings.map((x) => (x._id === updated._id ? updated : x)); };

/* ---------- comments ---------- */
function commentsPanel(c) {
  const me = getUser()?.username;
  const list = (c.comments || []).slice().reverse();
  return html`<form class="cw-comment" data-comment-form novalidate><label class="sr-only" for="cmText">${tr('cm.ph')}</label>
      <textarea id="cmText" name="text" rows="3" maxlength="1000" dir="auto" placeholder="${tr('cm.ph')}" required></textarea>
      <p class="form-msg" data-msg></p><div class="sx-actions"><button type="submit" class="btn btn--primary">${tr('cm.add')}</button></div></form>
    ${list.length ? html`<ul class="cw-comments">${list.map((m) => html`<li data-key="${m._id}"><p dir="auto">${m.text}</p>
      <span class="cw-meta">${m.byName || ''} ${at(m.by || '?')}${sep()}${whenOf(m.at)}
      ${isAdmin() || me === m.by ? html` <button type="button" class="btn btn--quiet" data-comment-del="${m._id}">${tr('admin.remove')}</button>` : ''}</span></li>`)}</ul>`
      : html`<p class="cw-meta">${tr('cm.none')}</p>`}`;
}

/* ---------- the client's website account ---------- */
function accountPanel(c) {
  const r = w.login && w.login.contractNo === c.contractNo ? w.login : null;
  const name = c.client && c.client.name;
  const result = r ? (r.linkedTo ? html`<div class="cw-alert is-green">${icon('check')} ${tr('lg.linkedTo').replace('{u}', '@' + r.linkedTo)}</div>`
    : html`<div class="cw-login" role="status"><b>${icon('check')} ${tr('lg.ready')}</b>
      <dl><dt>${tr('fl.usernameShort')}</dt><dd><code dir="ltr">${r.username}</code></dd><dt>${tr('lg.tempPassword')}</dt><dd><code dir="ltr">${r.password}</code></dd></dl>
      <p class="cw-meta">${tr('lg.onceNote')}</p>
      <div class="sx-actions">${r.phone ? waBtn(r.phone, WA.login(r, name)) : ''}<button type="button" class="btn btn--line" data-login-copy>${tr('lg.copy')}</button><button type="button" class="btn btn--line" data-login-print>${tr('lg.print')}</button></div></div>`) : '';
  const loginBtns = !r && can('logins') && !c.gift ? (c.linkedAccount
    ? html`<div class="sx-actions is-start"><button type="button" class="btn btn--line" data-login="reset">${tr('lg.reset')}</button></div>`
    : html`<div class="cw-intro"><p>${tr('lg.createHint')}</p><button type="button" class="btn btn--primary" data-login="create">${tr('lg.create')}</button></div>`) : '';
  const a = c.linkedAccount;
  return html`${result}${loginBtns}${a ? html`<div class="cw-account">
      ${can('clients') || can('link') || can('logins') ? photoBox(a.username, a.name) : avatar(a.username, a.name)}
      <div><b>${a.name}</b><br>${at(a.username)}<br><span class="sx-muted">${a.phone || ''}${a.email ? html`${sep()}${a.email}` : ''}</span></div>
      ${can('link') ? html`<button type="button" class="btn btn--line" data-unlink>${tr('admin.unlink')}</button>` : ''}</div>`
    : html`<p class="cw-meta">${tr('ct.notLinked')}</p>
      ${can('link') ? html`${(c.suggestedAccounts || []).length ? html`<div class="cw-suggest"><span class="sx-muted">${tr('ct.suggested')}</span>
          ${c.suggestedAccounts.map((s) => html`<button type="button" class="btn btn--line" data-link-to="${s.username}">${s.name}${sep()}@${s.username}</button>`)}</div>` : ''}
        <form class="cw-inline" data-link-form><label class="sr-only" for="cwLink">${tr('ct.pickAccount')}</label><select id="cwLink" name="username"><option value="">${tr('ct.pickAccount')}</option>
          ${w.accounts.map((x) => html`<option value="${x.username}">${x.name}${sep()}@${x.username}${x.phone ? sep() + x.phone : ''}</option>`)}</select>
          <button type="submit" class="btn btn--primary">${tr('admin.linkBtn')}</button></form>` : ''}`}`;
}

/* ---------- quick edit (in the window) ---------- */
function quickEditForm(c) {
  const cl = c.client || {};
  const f = (name, label, value, attrs = '') => html`<div class="field"><label for="qe-${name}">${label}</label><input id="qe-${name}" name="${name}" value="${value ?? ''}" ${raw(attrs)}></div>`;
  return html`<form class="cw-form cw-edit" data-quick-form novalidate>
    <h3 class="cw-wide">${tr('ct.edit')}${sep()}<span class="sx-mono">${num(c.contractNo)}</span></h3>
    ${f('client.name', tr('ct.f.name'), cl.name, 'dir="auto" required')}
    ${f('client.phones', tr('ct.f.phones'), (cl.phones || []).join(', '), `dir="ltr" placeholder="${tr('ct.phonesHint').replace(/"/g, '&quot;')}"`)}
    ${f('client.address', tr('ct.f.address'), cl.address, 'dir="auto"')}
    ${f('client.area', tr('ct.f.area'), cl.area, 'dir="auto"')}
    ${f('endOfContract', tr('ct.f.end'), c.endOfContract, 'type="date"')}
    ${f('office', tr('ct.f.office'), c.office, 'dir="auto"')}
    <div class="field"><label for="qe-coll">${tr('ct.f.collector')}</label><select id="qe-coll" name="team.collector" data-coll-select data-current="${(c.team && c.team.collector) || ''}"></select></div>
    ${f('depositCollected', tr('ct.f.depositCollected'), c.depositCollected, 'type="number" min="0" step="any"')}
    ${f('installmentsCollected', tr('ct.f.instCollected'), c.installmentsCollected, 'type="number" min="0" step="any"')}
    ${f('installmentsPaidCount', tr('ct.f.paidCount'), c.installmentsPaidCount, 'type="number" min="0" step="1"')}
    ${f('discounts', tr('ct.f.discounts'), c.discounts, 'type="number" min="0" step="any"')}
    ${f('nightsUsed', tr('ct.f.nightsUsed'), c.nightsUsed, 'type="number" step="1"')}
    ${f('reservedNights', tr('ct.f.reserved'), c.reservedNights, 'type="number" min="0" step="1"')}
    ${f('hajjType', tr('ct.f.hajjType'), c.hajjType, 'maxlength="60"')}
    <div class="field"><label for="qe-umrah">${tr('ct.f.umrahStatus')}</label><select id="qe-umrah" name="umrahStatus">
      <option value="" ${!c.umrahStatus ? html`selected` : ''}>—</option><option value="booked" ${c.umrahStatus === 'booked' ? html`selected` : ''}>${tr('ct.umrah.booked')}</option><option value="used" ${c.umrahStatus === 'used' ? html`selected` : ''}>${tr('ct.umrah.used')}</option></select></div>
    <div class="field cw-wide"><label for="qe-remarks">${tr('ct.f.remarks')}</label><textarea id="qe-remarks" name="remarks" rows="2" dir="auto">${c.remarks || ''}</textarea></div>
    <div class="field cw-wide"><label for="qe-notes">${tr('ct.f.sheetNotes')}</label><textarea id="qe-notes" name="sheetNotes" rows="2" dir="auto">${c.sheetNotes || ''}</textarea></div>
    <label class="sx-check"><input type="checkbox" name="isActive" ${c.isActive ? html`checked` : ''}> ${tr('ct.f.active')}</label>
    <label class="sx-check"><input type="checkbox" name="flags.CXL" ${c.flags && c.flags.CXL ? html`checked` : ''}> ${tr('ct.f.markCancelled')}</label>
    <p class="hint cw-wide">${tr('ct.importOverwrites')}</p><p class="form-msg cw-wide" data-msg></p>
    <div class="sx-actions cw-wide"><button type="button" class="btn btn--line" data-quick-close>${tr('ct.cancelEdit')}</button><button type="submit" class="btn btn--primary">${tr('ct.save')}</button></div></form>`;
}
// Collector selects: filled once the collectors list arrives, keeping the current name.
function fillCollectors(el) {
  const sels = $$('[data-coll-select]', el);
  if (!sels.length) return;
  loadCollectors().then(() => sels.forEach((s) => { if (s.isConnected) render(s, collectorOptions(s.dataset.current)); }));
}

/* ---------- matches bar: step through the contracts the search found ---------- */
function matchesBar() {
  const m = w.matches;
  if (!m || m.list.length < 2) return '';
  const i = m.list.findIndex((x) => String(x.contractNo) === String(w.no));
  if (i < 0) return '';
  const prev = m.list[(i - 1 + m.list.length) % m.list.length], next = m.list[(i + 1) % m.list.length];
  const title = m.exact ? count('ct.dupFound', m.list.length).replace('{what}', m.what) : count('ct.matchesFor', m.list.length).replace('{q}', m.q);
  return html`<nav class="cw-matches ${m.exact ? 'is-dup' : ''}" aria-label="${title}"><div class="cw-matches-top"><span>${title}</span>
    <span><button type="button" class="icon-btn" data-match="${prev.contractNo}" aria-label="${tr('ct.prev')}">${icon('chevron', { cls: 'is-back' })}</button><b>${num(i + 1)} / ${num(m.list.length)}</b>
    <button type="button" class="icon-btn" data-match="${next.contractNo}" aria-label="${tr('ct.next')}">${icon('chevron')}</button></span></div>
    <div class="cw-matches-list">${m.list.map((x) => html`<button type="button" class="${String(x.contractNo) === String(w.no) ? 'is-on' : ''}" data-match="${x.contractNo}" ${String(x.contractNo) === String(w.no) ? html`aria-current="true"` : ''}><span class="sx-mono">${num(x.contractNo)}</span> <bdi>${x.clientName || '—'}</bdi></button>`)}</div></nav>`;
}

/* ---------- motion ---------- */
function moveInk() {
  const el = w.dlg.current && w.dlg.current.el;
  const nav = el && $('.cw-tabs', el), on = nav && $('.cw-tab.is-on', nav), ink = nav && $('.cw-ink', nav);
  if (!on || !ink) return;
  ink.style.width = on.offsetWidth + 'px';
  ink.style.transform = `translateX(${on.offsetLeft}px)`;
  const l = on.offsetLeft, r = l + on.offsetWidth;
  if (l < nav.scrollLeft || r > nav.scrollLeft + nav.clientWidth) nav.scrollTo({ left: l - 16, behavior: reduced() ? 'auto' : 'smooth' });
}
function animateIn() {
  const el = w.dlg.current && w.dlg.current.el;
  if (!el) return;
  countNow(el, (v) => int(v));
  drawBars(el);
  if (reduced() || !window.gsap) return;
  gsap.from($$('[data-in]', el), { y: 12, autoAlpha: 0, duration: 0.45, stagger: 0.06, ease: 'power3.out', clearProps: 'all' });
  gsap.from($$('.cw-tile', el), { y: 16, autoAlpha: 0, scale: 0.97, duration: 0.45, stagger: 0.06, delay: 0.1, ease: 'back.out(1.6)', clearProps: 'all' });
  animatePanel($('.cw-panel:not([hidden])', el));
}
function animatePanel(p, dir = 0) {
  if (!p || reduced() || !window.gsap) return;
  if (dir) gsap.fromTo(p, { x: 24 * dir, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.32, ease: 'power3.out', clearProps: 'all' });
  gsap.from($$('.cw-block, .cw-alert, .cw-note, .cw-account', p), { y: 12, autoAlpha: 0, duration: 0.4, stagger: 0.05, ease: 'power3.out', clearProps: 'all' });
  const rows = $$('.cw-schedule tbody tr', p).slice(0, 40);
  if (rows.length) gsap.from(rows, { x: document.documentElement.dir === 'rtl' ? -12 : 12, autoAlpha: 0, duration: 0.3, stagger: 0.02, delay: 0.1, clearProps: 'all' });
}
function switchTab(id) {
  const el = w.dlg.current.el;
  if (id === w.tab) return;
  const tabs = $$('.cw-tab', el);
  const from = tabs.findIndex((b) => b.dataset.tab === w.tab), to = tabs.findIndex((b) => b.dataset.tab === id);
  w.tab = id;
  tabs.forEach((b) => { const on = b.dataset.tab === id; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
  $$('.cw-panel', el).forEach((p) => { p.hidden = p.dataset.panel !== id; });
  moveInk();
  const p = $(`[data-panel="${id}"]`, el);
  drawBars(p);
  animatePanel(p, (to > from ? 1 : -1) * (document.documentElement.dir === 'rtl' ? -1 : 1));
  if (id === 'cancel' && w.cancelOpen) loadCancelInfo();
}

/* ---------- what the employee does in the window ---------- */
const wired = new WeakSet();
function wireOnce(el) {
  if (wired.has(el)) return;
  wired.add(el);
  const enc = () => encodeURIComponent(w.no);
  const after = async () => { changed(); await load({ keepScroll: true }); };
  el.addEventListener('click', async (e) => {
    const t = e.target;
    const tab = t.closest('[data-tab]'); if (tab) { switchTab(tab.dataset.tab); return; }
    if (await bookingClick(t)) return;
    const m = t.closest('[data-match]'); if (m) { location.replace('#/contracts/' + encodeURIComponent(m.dataset.match)); return; }
    if (t.closest('[data-print]')) { busy(t.closest('[data-print]'), () => printContract(w.c)); return; }
    const blk = t.closest('[data-block]');
    if (blk) {
      const on = blk.dataset.block === 'on';
      const ans = on ? await confirmBox({ title: tr('blk.block'), text: tr('blk.reasonPrompt'), reason: true, danger: true, ok: tr('blk.block') })
        : await confirmBox({ title: tr('blk.unblock'), text: tr('blk.unblockConfirm'), ok: tr('blk.unblock') });
      if (!ans) return;
      await busy(blk, async () => { try { await api(`/contracts/${enc()}/block`, on ? { method: 'POST', body: { reason: ans } } : { method: 'DELETE' }); await after(); } catch (x) { toast(errorText(x), 'error'); } });
      return;
    }
    const arc = t.closest('[data-archive]');
    if (arc) {
      const on = arc.dataset.archive === 'on';
      if (!(await confirmBox({ title: tr(on ? 'arc.archive' : 'arc.restore'), text: tr(on ? 'arc.confirm' : 'arc.restoreConfirm'), ok: tr(on ? 'arc.archive' : 'arc.restore') }))) return;
      await busy(arc, async () => { try { await api(`/contracts/${enc()}/archive`, { method: on ? 'POST' : 'DELETE' }); await after(); } catch (x) { toast(errorText(x), 'error'); } });
      return;
    }
    if (t.closest('[data-full-edit]')) { (await import('./contract-forms.js')).openContractForm(w.c, { onSaved: () => after() }); return; }
    if (t.closest('[data-quick-edit]')) { w.editing = true; draw(); $('input', el)?.focus(); return; }
    if (t.closest('[data-quick-close]')) { w.editing = false; draw(); return; }
    if (t.closest('[data-pay-open]')) { w.payOpen = true; draw(); $('[data-pay-form] input[name="amount"]', el)?.focus(); return; }
    if (t.closest('[data-pay-close]')) { w.payOpen = false; draw(); return; }
    if (t.closest('[data-pay-all]')) { const f = $('[data-pay-form]', el); f.amount.value = f.amount.max; return; }
    const rc = t.closest('[data-receipt]');
    if (rc) {
      const p = (w.c.payments || []).find((x) => x._id === rc.dataset.receipt);
      if (p) printReceipt(() => ({ receiptNo: p.receiptNo, date: p.date, amount: p.amount, method: p.method, recordedBy: p.recordedBy, client: w.c.client && w.c.client.name, contractNo: w.c.contractNo,
        forWhat: p.kind === 'installment' && installmentsPaidBy(w.c, p).some((r) => r.part) ? tr('rc.partInst') + (p.note ? ' — ' + p.note : '') : receiptFor(w.c, p), remaining: p.kind === 'installment' ? ((w.c.computed || {}).installmentsBalance || 0) - ((w.c.computed || {}).pendingInstallments || 0) : p.kind === 'upgrade' ? (w.c.computed || {}).upgradeBalance : undefined,
        installments: installmentsPaidBy(w.c, p).map((r) => tr('rc.instDue').replace('{n}', num(r.no)).replace('{d}', date(r.dueDate))).join(lang() === 'ar' ? '، ' : ', ') }));
      return;
    }
    const brc = t.closest('[data-bk-receipt]');
    if (brc) {
      const [rid, pid] = brc.dataset.bkReceipt.split('|');
      const r = (w.bookings || []).find((x) => x._id === rid), p = r && (r.extraPayments || []).find((x) => x._id === pid);
      if (p) printReceipt(() => ({ receiptNo: p.receiptNo, date: p.date, amount: p.amount, method: p.method, recordedBy: p.recordedBy, client: r.clientName, contractNo: r.contractNo, forWhat: `${tr('rc.forExtras')} — ${r.destination} ${date(r.start)}`, remaining: extrasMoney(r).remaining }));
      return;
    }
    const pd = t.closest('[data-pay-del]');
    if (pd) {
      if (!(await confirmBox({ title: tr('pay.delete'), text: tr('pay.deleteConfirm'), danger: true, ok: tr('pay.delete') }))) return;
      try { await api(`/contracts/${enc()}/payments/${encodeURIComponent(pd.dataset.payDel)}`, { method: 'DELETE' }); toast(tr('sx.ct.deleted')); await after(); } catch (x) { toast(errorText(x), 'error'); }
      return;
    }
    if (t.closest('[data-ext-open]')) { w.extOpen = true; draw(); $('[data-ext-form] input', el)?.focus(); return; }
    if (t.closest('[data-ext-close]')) { w.extOpen = false; draw(); return; }
    if (t.closest('[data-ext-undo]')) {
      if (!(await confirmBox({ title: tr('cext.undo'), text: tr('cext.undoConfirm'), danger: true, ok: tr('cext.undo') }))) return;
      try { await api(`/contracts/${enc()}/extend`, { method: 'DELETE' }); await after(); } catch (x) { toast(errorText(x), 'error'); }
      return;
    }
    if (t.closest('[data-up-open]')) { w.upOpen = true; draw(); $('[data-up-form] select', el)?.focus(); return; }
    if (t.closest('[data-up-close]')) { w.upOpen = false; draw(); return; }
    if (t.closest('[data-up-undo]')) {
      if (!(await confirmBox({ title: tr('cup.undo'), text: tr('cup.undoConfirm'), danger: true, ok: tr('cup.undo') }))) return;
      try { await api(`/contracts/${enc()}/upgrade`, { method: 'DELETE' }); await after(); } catch (x) { toast(errorText(x), 'error'); }
      return;
    }
    const rp = t.closest('[data-refund-print]');
    if (rp) { const x = w.c.cancellation || {}, plan = (x.refundPlan || []).filter((p) => !rp.dataset.refundPrint || p.no === Number(rp.dataset.refundPrint));
      printPayOrders({ contractNo: w.c.contractNo, client: w.c.client && w.c.client.name, issued: x.date, parts: plan }); return; }
    const rr = t.closest('[data-refund-receipt]');
    if (rr) { const p = (w.c.cancellation.refundPlan || []).find((q) => q.no === Number(rr.dataset.refundReceipt));
      if (p) printRefundReceipt({ contractNo: w.c.contractNo, client: w.c.client && w.c.client.name, part: p, of: w.c.cancellation.refundPlan.length }); return; }
    const rpd = t.closest('[data-refund-paid]');
    if (rpd) { const no = Number(rpd.dataset.refundPaid), p = w.c.cancellation.refundPlan.find((q) => q.no === no);
      if (!(await confirmBox({ title: tr('cx.markPaid'), text: tr('cx.markPaidConfirm').replace('{n}', num(no)).replace('{amount}', money(p.amount)), ok: tr('cx.markPaid') }))) return;
      try { await api(`/contracts/${enc()}/refund/${no}/paid`, { method: 'POST', body: {} }); await after();
        const q = (w.c.cancellation.refundPlan || []).find((r) => r.no === no);
        if (q) printRefundReceipt({ contractNo: w.c.contractNo, client: w.c.client && w.c.client.name, part: q, of: w.c.cancellation.refundPlan.length });
      } catch (x) { toast(errorText(x), 'error'); }
      return; }
    const rpu = t.closest('[data-refund-unpaid]');
    if (rpu) {
      if (!(await confirmBox({ title: tr('cx.unpaid'), text: tr('cx.unpaidConfirm'), danger: true, ok: tr('cx.unpaid') }))) return;
      try { await api(`/contracts/${enc()}/refund/${rpu.dataset.refundUnpaid}/paid`, { method: 'DELETE' }); await after(); } catch (x) { toast(errorText(x), 'error'); }
      return; }
    if (t.closest('[data-cancel-open]')) { w.cancelOpen = true; draw(); return; }
    if (t.closest('[data-cancel-close]')) { w.cancelOpen = false; draw(); return; }
    if (t.closest('[data-cancel-undo]')) {
      if (!(await confirmBox({ title: tr('cx.undo'), text: tr('cx.undoConfirm'), ok: tr('cx.undo') }))) return;
      try { await api(`/contracts/${enc()}/cancel`, { method: 'DELETE' }); await after(); } catch (x) { toast(errorText(x), 'error'); }
      return;
    }
    const cd = t.closest('[data-comment-del]');
    if (cd) {
      if (!(await confirmBox({ title: tr('admin.remove'), text: tr('cm.delConfirm'), danger: true, ok: tr('admin.remove') }))) return;
      try { await api(`/contracts/${enc()}/comments/${encodeURIComponent(cd.dataset.commentDel)}`, { method: 'DELETE' }); await load({ keepScroll: true }); } catch (x) { toast(errorText(x), 'error'); }
      return;
    }
    const lg = t.closest('[data-login]');
    if (lg) {
      const reset = lg.dataset.login === 'reset';
      if (reset && !(await confirmBox({ title: tr('lg.reset'), text: tr('lg.resetConfirm'), ok: tr('lg.reset') }))) return;
      await busy(lg, async () => {
        try {
          const out = await api(`/contracts/${enc()}/${reset ? 'reset-login' : 'create-login'}`, { method: 'POST' });
          w.login = out.linkedTo ? { contractNo: w.no, linkedTo: out.linkedTo } : { contractNo: w.no, username: out.username, password: out.password, phone: out.phone };
          await after();
        } catch (x) { toast(errorText(x), 'error'); }
      });
      return;
    }
    if (t.closest('[data-login-copy]')) {
      const text = WA.login(w.login, w.c.client && w.c.client.name);
      try { await navigator.clipboard.writeText(text); toast(tr('lg.copied')); } catch (x) { toast(errorText(x), 'error'); }
      return;
    }
    if (t.closest('[data-login-print]')) { printLoginSlip(w.login, w.c.client && w.c.client.name); return; }
    const lt = t.closest('[data-link-to]'); if (lt) { await link(lt.dataset.linkTo, lt); return; }
    if (t.closest('[data-unlink]')) { if (await confirmBox({ title: tr('admin.unlink'), text: tr('ct.unlinkConfirm'), danger: true, ok: tr('admin.unlink') })) await link('', t.closest('[data-unlink]')); return; }
    const pp = t.closest('[data-photo-pick]');
    if (pp) { try { if (await pickPhoto(pp.dataset.photoPick)) fillPhotos(el); } catch (x) { toast(errorText(x), 'error'); } return; }
    const pr = t.closest('[data-photo-remove]');
    if (pr) { if (!(await confirmBox({ title: tr('pf.remove'), text: tr('pf.removeConfirm'), danger: true, ok: tr('pf.remove') }))) return; try { await removePhoto(pr.dataset.photoRemove); fillPhotos(el); } catch (x) { toast(errorText(x), 'error'); } return; }
    const g = t.closest('[data-gifts]'); if (g) { giftsDialog(Number(g.dataset.gifts) || 0); }
  });
  el.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, btn = $('button[type="submit"]', f);
    if (await bookingSubmit(f, btn)) return;
    const msg = $('[data-msg]', f);
    if (msg) { msg.textContent = ''; msg.className = 'form-msg'; }
    if (f.matches('[data-comment-form]')) {
      const text = f.text.value.trim(); if (!text) { f.text.focus(); return; }
      await busy(btn, async () => { try { await api(`/contracts/${enc()}/comments`, { method: 'POST', body: { text } }); w.tab = 'comments'; await load({ keepScroll: true }); } catch (x) { showError(f, x); } });
    } else if (f.matches('[data-pay-form]')) {
      if (!f.reportValidity()) return;
      await busy(btn, async () => {
        try { await api(`/contracts/${enc()}/payments`, { method: 'POST', body: { kind: f.kind.value, amount: Number(f.amount.value), date: f.date.value, method: f.method.value, receiptNo: f.receiptNo.value.trim(), manualReceipt: f.manualReceipt.checked, note: f.note.value.trim() } });
          w.payOpen = false; toast(tr('sx.ct.paySaved')); await after(); } catch (x) { showError(f, x); }
      });
    } else if (f.matches('[data-ext-form]')) {
      if (!f.reportValidity()) return;
      await busy(btn, async () => {
        try { await api(`/contracts/${enc()}/extend`, { method: 'POST', body: { newEnd: f.newEnd.value, fee: Number(f.fee.value), date: f.date.value, method: f.method.value, receiptNo: f.receiptNo.value.trim(), note: f.note.value.trim() } });
          w.extOpen = false; await after(); } catch (x) { showError(f, x); }
      });
    } else if (f.matches('[data-up-form]')) {
      if (!f.reportValidity()) return;
      const up = f.type.value === 'upgrade';
      await busy(btn, async () => {
        try { await api(`/contracts/${enc()}/upgrade`, { method: 'POST', body: { type: f.type.value, hotelsLevel: f.hotelsLevel.value, nights: f.nights.value, yearsOfContract: f.yearsOfContract.value, newPrice: f.newPrice.value,
            paidNow: up ? Number(f.paidNow.value) || 0 : 0, date: f.date.value, method: f.method.value, receiptNo: f.receiptNo.value.trim(), note: f.note.value.trim() } });
          w.upOpen = false; toast(tr('sx.ct.saved')); await after(); } catch (x) { showError(f, x); }
      });
    } else if (f.matches('[data-cancel-form]')) {
      if (!f.reportValidity()) return;
      if (!(await confirmBox({ title: tr('cx.title'), text: tr('cx.confirm').replace('{n}', w.no), danger: true, ok: tr('cx.save') }))) return;
      await busy(btn, async () => {
        try { await api(`/contracts/${enc()}/cancel`, { method: 'POST', body: { date: f.date.value, reason: f.reason.value.trim(), fees: f.fees.value, usedNightsCost: f.usedNightsCost.value, refunded: f.refunded.value,
            parts: f.parts.value, firstDate: f.firstDate.value, everyMonths: f.everyMonths.value } });
          w.cancelOpen = false; await after(); } catch (x) { showError(f, x); }
      });
    } else if (f.matches('[data-collector-form]')) {
      await busy(btn, async () => { try { await api(`/contracts/${enc()}/collector`, { method: 'PUT', body: { collector: f.collector.value } }); doneTick(btn); changed(); } catch (x) { toast(errorText(x), 'error'); } });
    } else if (f.matches('[data-link-form]')) {
      if (!f.username.value) { f.username.focus(); return; }
      await link(f.username.value, btn);
    } else if (f.matches('[data-quick-form]')) {
      const v = (n) => f.elements[n].value.trim();
      const body = {};
      ['client.name', 'client.phones', 'client.address', 'client.area', 'endOfContract', 'office', 'team.collector', 'depositCollected', 'installmentsCollected', 'installmentsPaidCount',
        'discounts', 'nightsUsed', 'reservedNights', 'hajjType', 'umrahStatus', 'remarks', 'sheetNotes'].forEach((n) => { body[n] = v(n); });
      body.isActive = f.elements.isActive.checked; body['flags.CXL'] = f.elements['flags.CXL'].checked;
      if (!body['client.name']) { showError(f, { field: 'client.name', message: tr('ct.form.required') }); return; }
      await busy(btn, async () => { try { await api(`/contracts/${enc()}`, { method: 'PUT', body }); w.editing = false; toast(tr('sx.ct.saved')); await after(); } catch (x) { showError(f, x); } });
    }
  });
  el.addEventListener('input', (e) => {
    if (e.target.matches('[data-cx-calc]')) cxRefund();
    const drf = e.target.closest('[data-dr-form]'); if (drf) discountPreview(drf);
    if (e.target.name === 'refunded' || e.target.name === 'firstDate') e.target.dataset.touched = '1';
    // the first refund follows the cancellation date until staff pick their own
    if (e.target.id === 'cxDate' && e.target.value) { const fd = e.target.form.firstDate; fd.min = e.target.value; if (!fd.dataset.touched) fd.value = e.target.value; }
    if (e.target.matches('[data-sheet-q]')) { const q = e.target.value.trim().toLowerCase(); $$('.cw-grid tbody tr', e.target.closest('.cw-panel')).forEach((r) => { r.hidden = !!q && !r.textContent.toLowerCase().includes(q); }); }
  });
  el.addEventListener('change', (e) => {
    if (e.target.name === 'kind' && e.target.closest('[data-pay-form]')) { const f = e.target.form, k = e.target.value; f.amount.max = e.target.dataset['left' + k[0].toUpperCase() + k.slice(1)];
      receiptBoxes(f); }
    if (e.target.matches('[data-manual]')) receiptBoxes(e.target.form);
    if (e.target.name === 'type' && e.target.closest('[data-up-form]')) $$('[data-up-pay]', e.target.form).forEach((x) => { x.hidden = e.target.value !== 'upgrade'; });
  });
  // arrow keys move between the tabs (the usual tab-list keyboard)
  el.addEventListener('keydown', (e) => {
    const t = e.target.closest('.cw-tab');
    if (!t || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    const tabs = $$('.cw-tab', el), i = tabs.indexOf(t), rtl = document.documentElement.dir === 'rtl';
    const step = e.key === 'ArrowRight' ? (rtl ? -1 : 1) : e.key === 'ArrowLeft' ? (rtl ? 1 : -1) : 0;
    const n = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + step + tabs.length) % tabs.length;
    e.preventDefault(); tabs[n].focus(); switchTab(tabs[n].dataset.tab);
  });
}
window.addEventListener('resize', () => { if (w.dlg && w.dlg.current) moveInk(); }); // once for every window

async function bookingClick(t) {
  const redraw = () => drawBookings(false);
  const o = t.closest('[data-bpay-open]'); if (o) { w.bk = { pay: o.dataset.bpayOpen }; await redraw(); $(`[data-bpay-form="${CSS.escape(o.dataset.bpayOpen)}"] input`, w.dlg.current.el)?.focus(); return true; }
  if (t.closest('[data-bpay-close], [data-bk-hotels-close], [data-bk-names-close], [data-dr-close]')) { w.bk = {}; await redraw(); return true; }
  const all = t.closest('[data-bpay-all]'); if (all) { all.closest('form').amount.value = all.dataset.bpayAll; return true; }
  const del = t.closest('[data-bpay-del]');
  if (del) {
    if (!(await confirmBox({ title: tr('pay.delete'), text: tr('pay.deleteConfirm'), danger: true, ok: tr('pay.delete') }))) return true;
    const [rid, pid] = del.dataset.bpayDel.split('|');
    try { putBooking(await deletePayment(rid, pid)); toast(tr('sx.ct.deleted')); changed(); await redraw(); } catch (x) { toast(errorText(x), 'error'); }
    return true;
  }
  const dro = t.closest('[data-dr-open]'); if (dro) { w.bk = { dr: dro.dataset.drOpen }; await redraw(); $(`[data-dr-form="${CSS.escape(dro.dataset.drOpen)}"] input`, w.dlg.current.el)?.focus(); return true; }
  const ho = t.closest('[data-bk-hotels]'); if (ho) { w.bk = { hotels: ho.dataset.bkHotels }; await redraw(); return true; }
  const hs = t.closest('[data-bk-hotels-save]');
  if (hs) {
    const id = hs.dataset.bkHotelsSave;
    await busy(hs, async () => { try { const out = await api('/reservations/' + encodeURIComponent(id) + '/hotels', { method: 'PATCH', body: { hotels: readHotels($(`[data-bk-hotels-for="${CSS.escape(id)}"]`, w.dlg.current.el)) } });
      w.bookings = w.bookings.map((x) => (x._id === id ? { ...x, hotelNames: out.hotelNames } : x)); w.bk = {}; await redraw(); } catch (x) { toast(errorText(x), 'error'); } });
    return true;
  }
  const no = t.closest('[data-bk-names]'); if (no) { w.bk = { names: no.dataset.bkNames }; await redraw(); $(`[data-bk-names-form] input`, w.dlg.current.el)?.focus(); return true; }
  const pg = t.closest('[data-bk-program]'); if (pg) { await busy(pg, () => programDialog((w.bookings || []).find((x) => x._id === pg.dataset.bkProgram))); return true; }
  return false;
}
/** Print the trip program for a booking: the stays and flights are checked here (filled from the booking and trip), the rest comes from them as is. */
async function programDialog(r) {
  let trip;
  try { trip = ((await api('/schedule?staff=1&all=1')) || []).find((s) => s._id === String(r.scheduleId)); } catch (x) { toast(errorText(x), 'error'); return; }
  if (!trip) { toast(tr('tp.noTrip'), 'error'); return; }
  const pf = programFor(r, trip);
  const city = (c) => html`<h3 class="cw-wide">${tr('city.' + c)}</h3>
    ${row(c + 'Hotel', tr('tp.hotel'), `maxlength="120" dir="auto" value="${esc(pf[c].hotel)}"`)}${row(c + 'From', tr('tp.from'), `type="date" value="${pf[c].from}"`)}${row(c + 'Nights', tr('tp.nights'), `type="number" min="0" max="60" step="1" value="${pf[c].nights || ''}"`)}`;
  const row = (k, label, attrs) => html`<div class="field"><label for="tpf-${k}">${label}</label><input id="tpf-${k}" class="input" name="${k}" ${raw(attrs)}></div>`;
  const d = openDialog({ title: tr('tp.print'), wide: true, body: html`<form class="cw-form" data-tp-form novalidate>
    ${trip.flight ? html`<p class="hint cw-wide">${tr('sc.flight')}: <span dir="auto">${trip.flight}</span></p>` : ''}
    <h3 class="cw-wide">${tr('tp.go')}</h3>
    ${row('airline', tr('sc.airline'), `maxlength="60" dir="auto" list="tpAir" value="${esc(pf.airline)}"`)}<datalist id="tpAir"><option value="مصر للطيران"></option><option value="السعودية"></option><option value="طيران ناس"></option><option value="النيل للطيران"></option></datalist>
    ${row('hall', tr('tp.hall'), 'maxlength="20" dir="auto" required')}
    ${row('goDate', tr('tp.day'), `type="date" value="${String(r.start || '').slice(0, 10)}"`)}${row('goNo', tr('tp.flightNo'), 'maxlength="20" dir="ltr" required')}${row('goTime', tr('tp.time'), 'type="time"')}
    ${city('makkah')}${city('madinah')}
    <h3 class="cw-wide">${tr('tp.back')}</h3>
    ${row('backFrom', tr('tp.backFrom'), 'maxlength="40" dir="auto" value="جدة"')}${row('backDate', tr('tp.day'), `type="date" value="${String(r.end || '').slice(0, 10)}"`)}${row('backNo', tr('tp.flightNo'), 'maxlength="20" dir="ltr"')}${row('backTime', tr('tp.time'), 'type="time"')}
    <h3 class="cw-wide">${tr('tp.reps')}</h3>
    ${pf.reps.map((x, i) => html`${row('rn' + i, tr('tp.repName').replace('{n}', num(i + 1)), `maxlength="60" dir="auto" value="${esc(x.name)}"`)}${row('rp' + i, tr('tp.repPhone').replace('{n}', num(i + 1)), `maxlength="30" dir="ltr" inputmode="tel" value="${esc(x.phone)}"`)}`)}
    <div class="sx-actions cw-wide"><button type="button" class="btn btn--line" data-dlg-close>${tr('ct.cancelEdit')}</button><button type="submit" class="btn btn--primary">${tr('tp.printNow')}</button></div></form>` });
  const f = $('[data-tp-form]', d.el);
  f.goNo.focus();
  // Madinah check-in follows the end of the Makkah stay until it is typed by hand.
  f.madinahFrom.addEventListener('input', () => { f.madinahFrom.dataset.touched = '1'; });
  f.addEventListener('input', (e) => {
    if (!['makkahFrom', 'makkahNights'].includes(e.target.name) || f.madinahFrom.dataset.touched || !f.makkahFrom.value) return;
    const x = new Date(f.makkahFrom.value + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + (Number(f.makkahNights.value) || 0));
    f.madinahFrom.value = x.toISOString().slice(0, 10);
  });
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!f.reportValidity()) return;
    const v = (n) => f[n].value.trim();
    d.close();
    const stay = (c) => ({ hotel: v(c + 'Hotel'), from: v(c + 'From'), nights: Number(v(c + 'Nights')) || 0 });
    const reps = pf.reps.map((x, i) => ({ name: v('rn' + i), phone: v('rp' + i) })).filter((x) => x.name || x.phone);
    // the hall goes into the brackets of the Cairo airport line, الصالة (      ); a trip whose lines have none gets that line added
    const hall = /الصالة\s*\([^)]*\)/, withHall = (x) => x.replace(hall, `الصالة ( ${v('hall')} )`);
    const rules = pf.rules.some((x) => hall.test(x)) ? pf.rules.map(withHall) : [...pf.rules, withHall(PROGRAM_RULES.find((x) => hall.test(x)) || 'برجاء التواجد بمطار القاهرة الصالة () قبل السفر')];
    const prog = { ...pf, rules, airline: v('airline'), reps, makkah: stay('makkah'), madinah: stay('madinah'), go: { date: v('goDate'), no: v('goNo'), time: v('goTime') }, back: { airport: v('backFrom'), date: v('backDate'), no: v('backNo'), time: v('backTime') } };
    // kept on the booking so Trip follow-up can show it again; the paper is printed even if that fails
    const { contractNo, client, ...data } = prog;
    api('/reservations/' + encodeURIComponent(r._id) + '/programs', { method: 'POST', body: { data } }).catch((x) => toast(tr('tp.notKept') + ' ' + errorText(x), 'error'));
    printProgram(prog);
  });
}
async function bookingSubmit(f, btn) {
  const redraw = () => drawBookings(false);
  const pay = f.getAttribute('data-bpay-form'), dr = f.getAttribute('data-dr-form'), names = f.getAttribute('data-bk-names-form');
  if (pay) {
    if (!f.reportValidity()) return true;
    await busy(btn, async () => { try { putBooking(await savePayment(pay, f)); w.bk = {}; toast(tr('sx.ct.paySaved')); changed(); await redraw(); } catch (x) { showError(f, x); } });
    return true;
  }
  if (dr) {
    if (!f.reportValidity()) return true;
    await busy(btn, async () => { try { putBooking(await sendDiscount(dr, f)); w.bk = {}; toast(tr('sx.bk.discountSent')); await redraw(); } catch (x) { showError(f, x); } });
    return true;
  }
  if (names) {
    const r = w.bookings.find((x) => x._id === names);
    const body = { names: r.travelers.map((_, i) => f.elements['n' + i].value.trim()),
      brought: r.travelers.map((_, i) => ({ passport: $(`[data-brought="passport"][data-i="${i}"]`, f).checked, photo: $(`[data-brought="photo"][data-i="${i}"]`, f).checked })) };
    await busy(btn, async () => { try { const out = await api('/reservations/' + encodeURIComponent(names) + '/travelers', { method: 'PATCH', body });
      w.bookings = w.bookings.map((x) => (x._id === names ? { ...x, travelers: out.travelers } : x)); w.bk = {}; toast(tr('sx.ct.saved')); await redraw(); } catch (x) { showError(f, x); } });
    return true;
  }
  return false;
}

async function link(username, btn) {
  await busy(btn, async () => {
    try { await api(`/contracts/${encodeURIComponent(w.no)}/link`, { method: 'POST', body: { username } }); changed(); await load({ keepScroll: true }); }
    catch (x) { toast(errorText(x), 'error'); }
  });
}

// How many gift guests this contract can bring (0-20).
function giftsDialog(current) {
  const d = openDialog({ title: tr('gift.change'), body: html`<form class="sx-confirm" data-gifts-form novalidate>
    <div class="field"><label for="gfN">${tr('gift.changeAsk')}</label><input id="gfN" name="n" type="number" min="0" max="20" step="1" value="${current}" required></div>
    <p class="form-msg" data-msg></p><div class="sx-actions"><button type="button" class="btn btn--line" data-dlg-close>${tr('sx.cancel')}</button><button type="submit" class="btn btn--primary">${tr('ct.save')}</button></div></form>` });
  const f = $('[data-gifts-form]', d.el);
  f.n.select();
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const n = Number(f.n.value);
    if (!Number.isInteger(n) || n < 0 || n > 20) { showError(f, { field: 'n', message: tr('gift.changeBad') }); return; }
    await busy($('button[type="submit"]', f), async () => {
      try { await api('/contracts/' + encodeURIComponent(w.no), { method: 'PUT', body: { giftsAllowed: n } }); d.close(); changed(); await load({ keepScroll: true }); } catch (x) { showError(f, x); }
    });
  });
}
