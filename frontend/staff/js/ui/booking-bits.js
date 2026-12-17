// Pieces every bookings screen shares (staff-rebuild.md 5.3): status tags, the travellers summary, the hotel
// picker, what a contract still owes, payments towards a booking's extras, discount requests, and asking the
// Admin for more places on a full trip. Same rules and requests as frontend/staff/js/app.js@before-staff-switch 2541-2636,
// 2369-2425, 2963-2974, 3896-4133, 7867-7933.
import { html, render, $, $$ } from '../../../js/core/html.js';
import { api } from '../../../js/core/api.js';
import { tr, L } from '../../../js/core/i18n.js';
import { num, money, date, sep, rarr, count, plural, nights, today } from '../../../js/core/format.js';
import { loadLists, values as listValues, options as listOptions } from '../../../js/core/lists.js';
import { icon } from '../../../js/ui/icons.js';
import { can, isAdmin } from '../core/perms.js';
import { extrasMoney, hotelNamesOf, travExtras, bookingXInfo } from '../core/booking-money.js';
import { openDialog } from './dialog.js';
import { busy, showError, toast } from './feedback.js';

const RS = { confirmed: ['reservation.confirmed', 'is-green'], rejected: ['reservation.rejected', 'is-grey'], pending: ['reservation.pending', 'is-gold'] };
export const bookingTag = (st) => { const [k, c] = RS[st] || RS.pending; return html`<span class="sx-tag ${c}">${tr(k)}</span>`; };
const at = (u) => html`<bdi dir="ltr">@${u}</bdi>`;

/** "Makkah: Hotel A · Madinah: Hotel B" */
export const hotelsText = (h) => ['makkah', 'madinah'].filter((c) => (h[c] || []).length).map((c, i) => html`${i ? sep() : ''}${tr('city.' + c)}: ${h[c].map((n, j) => html`${j ? ' + ' : ''}<bdi>${n}</bdi>`)}`);

/** A traveller's name, or "name to add later"; staff see whether the passport / photo were brought. */
const travName = (x) => ((x.name || '').trim() ? html`<bdi>${x.name}</bdi>` : html`<span class="sx-muted">${tr('bk.nameLater')}</span>`);
// a paper counts when it was brought to the office or uploaded (by the client or Customer Service)
const brought = (x, i, r) => html`<span class="bk-brought-tag">${['passport', 'photo'].map((k) => {
  const up = (r.documents || []).some((d) => d.person === i && d.kind === k), ok = up || !!(x.brought && x.brought[k]);
  const say = `${tr('bk.brought.' + k)}: ${tr(up ? 'bk.uploaded' : ok ? 'bk.brought.yes' : 'bk.brought.no')}`;
  return html`<span class="${ok ? 'is-ok' : 'is-miss'}" title="${say}" aria-label="${say}">${ok ? '✓' : '✗'}</span>`; })}</span>`;

/** Travellers, hotels, nights, room, fees, discount, payments, extras; then the names. */
export function travelersSummary(r) {
  const list = r.travelers || [];
  if (!list.length) return '';
  const keys = [...new Set(list.flatMap(travExtras))];
  const counts = keys.map((k) => [k, list.filter((x) => travExtras(x).includes(k)).length]).filter(([, n]) => n);
  const extraPersons = list.filter((x) => x.extraPerson).length;
  const kids = list.filter((x) => x.age === 'child').length, babies = list.filter((x) => x.age === 'infant').length;
  const h = hotelNamesOf(r), m = extrasMoney(r);
  return html`<div class="bk-pills">
      <span class="sx-pill">${icon('users')} ${count('bk.travelersN', list.length)}${kids || babies ? html` <small>(${[kids ? `${num(kids)} ${tr('age.child')}` : '', babies ? `${num(babies)} ${tr('age.infant')}` : ''].filter(Boolean).join(sep())})</small>` : ''}</span>
      ${h.makkah.length || h.madinah.length ? html`<span class="sx-pill">${hotelsText(h)}</span>` : ''}
      ${r.nights ? html`<span class="sx-pill">${nights(r.nights)}${r.extraNights ? ` + ${tr('bk.extraNightsN').replace('{n}', num(r.extraNights))}` : ''}</span>` : ''}
      ${extraPersons ? html`<span class="sx-pill">${count('bk.extraPersonN', extraPersons)}</span>` : ''}
      ${r.room && r.room.number ? html`<span class="sx-pill">${tr('rm.room').replace('{n}', num(r.room.number))}${sep()}${tr('rm.g.' + (r.room.gender || 'men'))}</span>` : ''}
      ${r.extrasTotal ? html`<span class="sx-pill">${tr('bk.totalFees')}: ${r.discountAmount ? html`<s>${money(r.extrasTotal)}</s> ${money(r.extrasTotal - r.discountAmount)}` : money(r.extrasTotal)}</span>` : ''}
      ${r.discountPending || (r.discountRequests || []).some((d) => d.status === 'pending') ? html`<span class="sx-pill is-gold">${icon('clock')} ${tr('dr.pendingShort')}</span>` : ''}
      ${m.due && r.status !== 'rejected' ? html`<span class="sx-pill ${m.done ? 'is-green' : 'is-gold'}">${m.done ? html`✓ ${tr('pay.fullyPaid')}` : html`${tr('pay.paid')} ${money(m.paid)}${sep()}${tr('pay.remaining')} ${money(m.remaining)}`}</span>` : ''}
      ${counts.map(([k, n]) => { const xi = bookingXInfo(r, k); return html`<span class="sx-pill" title="${xi.name}">${xi.icon} ${xi.name} ${num(n)}</span>`; })}
    </div>
    <p class="bk-names">${list.map((x, i) => html`${i ? sep() : ''}${travName(x)}${x.age && x.age !== 'adult' ? html` <small>(${tr('age.' + x.age)})</small>` : ''}${brought(x, i, r)}`)}</p>`;
}

/* ---------- hotels: chosen from the Admin's list (one per city); a hotel saved before always stays ---------- */
export async function hotelPicker(value = {}) {
  await loadLists();
  const pick = (city) => {
    const cur = (value[city] || [])[0] || '';
    const opts = listValues(city === 'makkah' ? 'hotelMakkah' : 'hotelMadinah', cur).map(String);
    return html`<div class="field"><label for="hp-${city}">${tr('bk.hotelIn.' + city)}</label><select id="hp-${city}" data-hcity="${city}">
      <option value="">${tr('hn.choose')}</option>${opts.map((n) => html`<option value="${n}" ${n === cur ? html`selected` : ''}>${n}</option>`)}</select></div>`;
  };
  const none = !listValues('hotelMakkah').length && !listValues('hotelMadinah').length;
  return html`<div class="bk-hotels">${pick('makkah')}${pick('madinah')}${none ? html`<p class="hint">${tr(isAdmin() ? 'hn.emptyAdmin' : 'hn.empty')}</p>` : ''}</div>`;
}
export function readHotels(root) {
  const out = { makkah: [], madinah: [] };
  if (root) $$('[data-hcity]', root).forEach((el) => { const v = el.value.trim(); if (v && !out[el.dataset.hcity].includes(v)) out[el.dataset.hcity].push(v); });
  return out;
}

/** What the contract (or, for a gift guest, the contract the gift comes with) still owes. A warning only. */
export function owedAlert(owed, gift) {
  if (!owed || !owed.any) return '';
  const lines = [];
  if (owed.hasInstallments) lines.push(owed.installments !== undefined
    ? html`${tr('owe.inst').replace('{a}', money(owed.installments))}${owed.overdueCount ? html`${sep()}${tr('owe.overdue').replace('{n}', num(owed.overdueCount)).replace('{a}', money(owed.overdueAmount))}` : ''}`
    : tr('owe.instNoAmount'));
  if (owed.hasExtras) lines.push(owed.extras !== undefined ? tr('owe.extras').replace('{a}', money(owed.extras)) : tr('owe.extrasNoAmount'));
  return html`<div class="cw-alert is-gold" role="alert">${icon('alert')}<div><b>${gift ? tr('owe.titleGift').replace('{no}', owed.contractNo) : tr('owe.title')}</b>
    <ul>${lines.map((l) => html`<li>${l}</li>`)}</ul><span>${tr('owe.hint')}</span></div></div>`;
}

/* ---------- payments towards a booking's extras ---------- */
/** The box: should pay / paid / left, the payments, and (with "payment") a form to add one. */
export function paymentsBox(r, { open = false } = {}) {
  const m = extrasMoney(r);
  const pays = r.extraPayments || [];
  if (!m.due && !pays.length) return '';
  const canPay = can('payment') && r.status !== 'rejected' && m.remaining > 0;
  const pct = m.due ? Math.min(100, Math.round((m.paid / m.due) * 100)) : 0;
  return html`<div class="bk-pay ${m.done ? 'is-done' : ''}" data-booking="${r._id}">
    <div class="cw-h-row"><b>${icon('card')} ${tr('pay.title')}</b>${canPay && !open ? html`<button type="button" class="btn btn--line" data-bpay-open="${r._id}">${tr('pay.add')}</button>` : ''}</div>
    <div class="bk-pay-stats"><div><span>${tr('pay.due')}</span><b>${money(m.due)}</b>${r.discountAmount ? html`<small>${tr('dr.discount')} − ${money(r.discountAmount)}</small>` : ''}</div>
      <div class="is-paid"><span>${tr('pay.paid')}</span><b>${money(m.paid)}</b></div>
      <div class="${m.remaining > 0 ? 'is-left' : 'is-clear'}"><span>${tr('pay.remaining')}</span><b>${m.done ? '✓ ' : ''}${money(m.remaining)}</b></div></div>
    <span class="sx-bar"><i data-bar style="width:${pct}%"></i></span>
    ${open ? html`<form class="cw-form" data-bpay-form="${r._id}" novalidate>
      <div class="field"><label for="bpA-${r._id}">${tr('pay.amount')}</label><div class="cw-money"><input id="bpA-${r._id}" name="amount" type="number" min="0.01" max="${m.remaining}" step="any" inputmode="decimal" required placeholder="${m.remaining}"><span>${tr('ct.currency')}</span></div>
        <button type="button" class="btn btn--quiet" data-bpay-all="${m.remaining}">${tr('pay.allLeft').replace('{n}', money(m.remaining))}</button></div>
      <div class="field"><label for="bpD-${r._id}">${tr('pay.date')}</label><input id="bpD-${r._id}" name="date" type="date" value="${today()}" max="${today()}" required></div>
      <div class="field"><label for="bpM-${r._id}">${tr('pay.method')}</label><select id="bpM-${r._id}" name="method">${listOptions('payMethod').map((o) => html`<option value="${o.value}">${o.label}</option>`)}</select></div>
      <div class="field"><label for="bpR-${r._id}">${tr('pay.receipt')}</label><input id="bpR-${r._id}" name="receiptNo" maxlength="40" dir="ltr" placeholder="${tr('pay.receiptPh')}"></div>
      <div class="field cw-wide"><label for="bpN-${r._id}">${tr('pay.note')}</label><input id="bpN-${r._id}" name="note" maxlength="300" placeholder="${tr('pay.notePh')}"></div>
      <p class="form-msg cw-wide" data-msg></p>
      <div class="sx-actions cw-wide"><button type="button" class="btn btn--line" data-bpay-close>${tr('ct.cancelEdit')}</button><button type="submit" class="btn btn--primary">${tr('pay.save')}</button></div></form>` : ''}
    ${pays.length ? html`<div class="cw-scroll"><table class="cw-grid"><thead><tr><th>${tr('pay.date')}</th><th class="is-num">${tr('pay.amount')}</th><th>${tr('pay.method')}</th><th>${tr('pay.receipt')}</th><th>${tr('pay.note')}</th><th>${tr('pay.by')}</th><th><span class="sr-only">${tr('sx.ct.actions')}</span></th></tr></thead>
      <tbody>${pays.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).map((p) => html`<tr><td>${date(p.date)}</td><td class="is-num"><b>${money(p.amount)}</b></td><td>${tr('pay.m.' + (p.method || 'cash'))}</td>
        <td class="sx-mono">${p.receiptNo || '—'}</td><td dir="auto">${p.note || ''}</td><td class="sx-muted">${at(p.recordedBy || '?')}</td>
        <td class="cw-row-acts"><button type="button" class="btn btn--quiet" data-bk-receipt="${r._id}|${p._id}">${tr('rc.print')}</button>
          ${can('deletePayments') ? html`<button type="button" class="icon-btn" data-bpay-del="${r._id}|${p._id}" aria-label="${tr('pay.delete')}">${icon('close')}</button>` : ''}</td></tr>`)}</tbody></table></div>` : ''}
  </div>`;
}
export const savePayment = (id, f) => api('/reservations/' + encodeURIComponent(id) + '/payments', { method: 'POST',
  body: { amount: Number(f.amount.value), date: f.date.value, method: f.method.value, receiptNo: f.receiptNo.value.trim(), note: f.note.value.trim() } });
export const deletePayment = (id, pid) => api(`/reservations/${encodeURIComponent(id)}/payments/${encodeURIComponent(pid)}`, { method: 'DELETE' });

/* ---------- discount requests on a booking's extras ---------- */
const DR = { pending: 'is-gold', approved: 'is-green', rejected: 'is-grey' };
export function discountRequest(d) {
  const asked = d.kind === 'percent' ? html`${num(d.value)}% (${money(d.amount)})` : money(d.amount);
  return html`<div class="bk-dr"><div class="cw-h-row"><b>${d.status === 'approved' ? money(d.amount) : asked}</b><span class="sx-tag ${DR[d.status]}">${tr('dr.state.' + d.status)}</span></div>
    <p dir="auto">${d.reason}</p><span class="cw-meta">${tr('dr.askedBy').replace('{u}', '@' + (d.requestedBy || '?'))}${sep()}${date((d.requestedAt || '').slice(0, 10))}${d.decidedBy ? html`${sep()}${tr('dr.decidedBy').replace('{u}', '@' + d.decidedBy)}` : ''}</span>
    ${d.note ? html`<p class="bk-dr-note" dir="auto">${icon('chat')} ${d.note}</p>` : ''}</div>`;
}
/** The discount box on a booking (asking needs "discount", extras, and nothing already waiting). */
export function discountBox(r, { open = false } = {}) {
  const reqs = r.discountRequests || [];
  const canAsk = can('discount') && r.status !== 'rejected' && (r.extrasTotal || 0) > 0 && !reqs.some((d) => d.status === 'pending');
  if (!reqs.length && !canAsk) return '';
  return html`<div class="bk-drbox"><div class="cw-h-row"><b>${icon('tag')} ${tr('dr.onExtras')}</b>${canAsk && !open ? html`<button type="button" class="btn btn--line" data-dr-open="${r._id}">${tr('dr.ask')}</button>` : ''}</div>
    ${open ? html`<form class="cw-form" data-dr-form="${r._id}" data-total="${r.extrasTotal || 0}" novalidate>
      <div class="field"><label for="drV-${r._id}">${tr('dr.value')}</label><div class="cw-money"><input id="drV-${r._id}" name="value" type="number" min="0" step="any" inputmode="decimal" required>
        <select name="kind" aria-label="${tr('dr.value')}"><option value="amount">${tr('ct.currency')}</option><option value="percent">%</option></select></div></div>
      <p class="hint" data-dr-preview aria-live="polite">${tr('dr.extrasAre').replace('{n}', money(r.extrasTotal))}</p>
      <div class="field cw-wide"><label for="drR-${r._id}">${tr('dr.reason')}</label><textarea id="drR-${r._id}" name="reason" rows="2" maxlength="500" required placeholder="${tr('dr.reasonPh')}"></textarea></div>
      <p class="form-msg cw-wide" data-msg></p>
      <div class="sx-actions cw-wide"><button type="button" class="btn btn--line" data-dr-close>${tr('ct.cancelEdit')}</button><button type="submit" class="btn btn--primary">${tr('dr.send')}</button></div></form>` : ''}
    ${reqs.slice().reverse().map(discountRequest)}</div>`;
}
/** "= 450 EGP off · client pays 1,050 EGP" while the discount is typed. */
export function discountPreview(f) {
  const total = Number(f.dataset.total) || 0, v = Number(f.value.value) || 0;
  const off = f.kind.value === 'percent' ? Math.round((total * v) / 100) : v;
  const el = $('[data-dr-preview]', f);
  el.classList.toggle('sx-neg', off > total);
  el.textContent = !v ? tr('dr.extrasAre').replace('{n}', money(total)) : off > total ? tr('dr.tooMuch').replace('{n}', money(total)) : tr('dr.previewTxt').replace('{off}', money(off)).replace('{pay}', money(total - off));
}
export const sendDiscount = (id, f) => api('/reservations/' + encodeURIComponent(id) + '/discount-request', { method: 'POST', body: { kind: f.kind.value, value: Number(f.value.value), reason: f.reason.value.trim() } });

/* ---------- more places on a full trip ---------- */
export const preqWhat = (r) => (r.kind === 'room' ? plural('preq.whatRoom', r.places).replace('{g}', tr('rm.g.' + r.gender)).replace('{n}', num(r.places)) : count('preq.whatSeats', r.places));
export const preqButton = (tripId, { kind = '', need = 0, contractNo = '' } = {}) => html`<button type="button" class="btn btn--quiet bk-preq" data-preq="${tripId}" data-preq-kind="${kind}" data-preq-need="${need}" data-preq-contract="${contractNo}">${icon('mail')} ${tr('preq.ask')}</button>`;

/** Ask the Admin for more seats or a new shared room on a trip. onSent() after it was sent. */
export function openPlaceRequest(trip, { kind = '', need = 1, contractNo = '', onSent } = {}) {
  const d = openDialog({ title: tr('preq.title'), body: html`<form class="sx-confirm" data-preq-form novalidate>
    <p class="hint">${tr('preq.hint')}</p>
    <p><b>${L(trip.destination) || ''}</b> <span class="sx-muted">${trip.start ? html`${date(trip.start)} ${rarr()} ${date(trip.end)}` : ''}</span> <span class="sx-neg">${count('preq.leftN', Math.max(0, trip.seats || 0))}</span></p>
    <fieldset class="bk-radio"><legend class="sr-only">${tr('preq.title')}</legend>
      <label class="sx-check"><input type="radio" name="kind" value="seats" ${kind !== 'room' ? html`checked` : ''}> ${tr('preq.kind.seats')}</label>
      <label class="sx-check"><input type="radio" name="kind" value="room" ${kind === 'room' ? html`checked` : ''}> ${tr('preq.kind.room')}</label></fieldset>
    <div class="field" data-preq-gender ${kind === 'room' ? '' : html`hidden`}><label for="pqG">${tr('preq.gender')}</label><select id="pqG" name="gender"><option value="men">${tr('rm.g.men')}</option><option value="women">${tr('rm.g.women')}</option></select></div>
    <div class="field"><label for="pqP">${tr('preq.places')}</label><input id="pqP" name="places" type="number" min="1" max="50" value="${Math.max(1, need)}" required></div>
    <div class="field"><label for="pqC">${tr('preq.contract')}</label><input id="pqC" name="contractNo" maxlength="40" value="${contractNo}" dir="ltr"></div>
    <div class="field"><label for="pqN">${tr('preq.note')}</label><textarea id="pqN" name="note" maxlength="300" rows="2"></textarea></div>
    <p class="form-msg" data-msg></p>
    <div class="sx-actions"><button type="button" class="btn btn--line" data-dlg-close>${tr('sx.cancel')}</button><button type="submit" class="btn btn--primary">${tr('preq.send')}</button></div></form>` });
  const f = $('[data-preq-form]', d.el);
  f.addEventListener('change', (e) => { if (e.target.name === 'kind') $('[data-preq-gender]', f).hidden = e.target.value !== 'room'; });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!f.reportValidity()) return;
    await busy($('button[type="submit"]', f), async () => {
      try {
        await api('/place-requests', { method: 'POST', body: { scheduleId: trip._id, kind: f.kind.value, gender: f.gender.value, places: Number(f.places.value), contractNo: f.contractNo.value.trim(), note: f.note.value.trim() } });
        d.close(); toast(tr('preq.sent')); if (onSent) onSent();
      } catch (x) { showError(f, x); }
    });
  });
}
