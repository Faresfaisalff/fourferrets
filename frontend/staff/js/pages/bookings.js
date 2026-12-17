// Bookings (staff-rebuild.md 5.3): one section with a tab per job, each only for those with its power.
//   #/bookings/requests   client requests to approve / decline (approve, bookingAlerts)  [?id= highlights one]
//   #/bookings/mine       my bookings + book a trip + my place requests (reserve)       [#/bookings/place-requests]
//   #/bookings/rooms      rooms of a trip (reserve)
//   #/bookings/unpaid     bookings with extras left to pay (payment)
//   #/bookings/all        every booking, cancel (bookings)
//   #/bookings/discounts  discount requests to decide (approveDiscount)
//   #/bookings/prices     extras and their prices (prices)
// Same requests and rules as frontend/staff/js/app.js@before-staff-switch 1999-2041, 2457-2540, 2638-2653, 4134-4191, 6479-6523,
// 6701-6829, 7911-7933, 7985-8006.
import { html, render, $, $$ } from '../../../js/core/html.js';
import { api } from '../../../js/core/api.js';
import { tr, L } from '../../../js/core/i18n.js';
import { num, int, money, date, sep, rarr, count } from '../../../js/core/format.js';
import { loadLists } from '../../../js/core/lists.js';
import { icon } from '../../../js/ui/icons.js';
import { can, isAdmin } from '../core/perms.js';
import { getUser } from '../../../js/core/session.js';
import { loadCatalog, xName, hotelNamesOf } from '../core/booking-money.js';
import { bookingTag, travelersSummary, hotelPicker, readHotels, hotelsText, preqWhat } from '../ui/booking-bits.js';
import { markSeen, alerts } from '../ui/bell.js';
import { confirmBox } from '../ui/dialog.js';
import { busy, errorText, toast, loadError } from '../ui/feedback.js';
import { waBtn } from '../ui/wa.js';
import { enterSection, enterItems, flash, countNow, drawBars } from '../motion/staff-motion.js';
import { mountRooms } from './bookings-rooms.js';
import { pushBox } from '../ui/push.js';

export const stay = true; // the tabs are addresses of one page

const TABS = [
  { id: 'requests', label: 'aw.title', icon: 'clock', show: () => can('approve') || can('bookingAlerts') || can('bookings'), alerts: ['bookings', 'finalApprovals'] },
  { id: 'mine', label: 'sx.bk.mine', icon: 'ticket', show: () => can('reserve') },
  { id: 'rooms', label: 'sx.bk.rooms', icon: 'home', show: () => can('reserve') },
  { id: 'unpaid', label: 'up.title', icon: 'card', show: () => can('payment') },
  { id: 'all', label: 'sx.bk.all', icon: 'note', show: () => can('bookings') },
  { id: 'discounts', label: 'dr.title', icon: 'tag', show: () => can('approveDiscount'), alerts: ['discounts'] },
  { id: 'prices', label: 'ep.title', icon: 'gear', show: () => can('prices') }
];
const ALIAS = { 'place-requests': 'mine' };
const mine = () => TABS.filter((t) => t.show());

let main = null, ac = null, cur = null, cleanupTab = null, hl = null;

export function mount(el, { params, query }) {
  main = el;
  ac = new AbortController();
  markSeen('reservations');
  frame();
  open(params.sub, query, true);
  window.addEventListener('ff:lang', onLang);
  window.addEventListener('sx:alerts', drawCounts);
  return () => { ac.abort(); if (cleanupTab) cleanupTab(); cleanupTab = null; cur = null; window.removeEventListener('ff:lang', onLang); window.removeEventListener('sx:alerts', drawCounts); };
}
export function update({ params, query }) { open(params.sub, query, false); }
const onLang = () => { frame(); const c = cur; cur = null; open(c, { id: hl }, false); };

function frame() {
  const tabs = mine();
  render(main, html`<div class="sx-page sx-bookings">
    <header class="sx-head"><h1>${tr('admin.tabReservations')}</h1>
      ${can('reserve') ? html`<div class="sx-head-actions"><a class="btn btn--primary" href="#/bookings/new">${tr('bk.bookTrip')}</a></div>` : ''}</header>
    <nav class="sx-subtabs" aria-label="${tr('admin.tabReservations')}">${tabs.map((t) => html`<a href="#/bookings/${t.id}" data-sub="${t.id}">${icon(t.icon)}<span>${tr(t.label)}</span><span class="sx-badge" data-sub-n="${t.id}" hidden></span></a>`)}<span class="sx-subink" aria-hidden="true"></span></nav>
    <section class="sx-subpage" data-sub-page aria-live="polite"></section></div>`);
  enterSection(main);
  drawCounts();
}
// the counters on the tabs (booking requests, discount requests), updated in place
function drawCounts() {
  const al = alerts();
  TABS.forEach((t) => { const b = main && $(`[data-sub-n="${t.id}"]`, main); if (!b) return; const n = (t.alerts || []).reduce((x, k) => x + (al[k] || 0), 0); b.textContent = num(n); b.hidden = !n; });
}

function open(sub, query = {}, first) {
  const tabs = mine();
  sub = ALIAS[sub] || sub;
  if (!tabs.some((t) => t.id === sub)) { const go = tabs[0] ? tabs[0].id : null; if (go) location.replace('#/bookings/' + go); return; }
  hl = query.id || null;
  const scrollMine = location.hash.includes('place-requests');
  $$('[data-sub]', main).forEach((a) => { const on = a.dataset.sub === sub; a.classList.toggle('is-on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  ink();
  if (cur === sub) { if (hl) highlight(); return; }
  if (cleanupTab) cleanupTab();
  cleanupTab = null;
  cur = sub;
  // each tab gets a fresh area: its listeners go away with it when another tab opens
  const box = document.createElement('div');
  $('[data-sub-page]', main).replaceChildren(box);
  const fns = { requests, mine: myBookings, rooms: (b) => mountRooms(b), unpaid, all: allBookings, discounts, prices };
  cleanupTab = fns[sub](box, { first, scrollMine }) || null;
}
function ink() {
  const nav = $('.sx-subtabs', main), on = nav && $('a.is-on', nav), bar = nav && $('.sx-subink', nav);
  if (!on || !bar) return;
  bar.style.width = on.offsetWidth + 'px'; bar.style.transform = `translateX(${on.offsetLeft}px)`;
}
function highlight() {
  if (!hl) return;
  const el = $(`[data-key="${CSS.escape(hl)}"]`, main);
  if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); flash(el); }
}
const loading = (box) => render(box, html`<div class="sx-sk">${[1, 2, 3, 4].map(() => html`<div class="sx-sk-row"><span class="sk" style="width:35%"></span><span class="sk" style="width:20%"></span><span class="sk" style="width:15%"></span></div>`)}</div>`);
const contractLink = (no) => (no ? html`<a class="sx-mono" href="#/contracts/${encodeURIComponent(no)}">${tr('ct.col.no')} ${num(no)}</a>` : '');
const bookingHead = (r) => html`<div class="bk-row"><div><b>${r.destination}</b> <span class="sx-muted">${date(r.start)} ${rarr()} ${date(r.end)}</span></div>
  <div><bdi>${r.clientName}</bdi> <span class="sx-muted">${contractLink(r.contractNo)}${r.username ? html`${sep()}<bdi dir="ltr">@${r.username}</bdi>` : ''}</span></div>
  <span class="sx-muted">${date((r.createdAt || '').slice(0, 10))}</span>${bookingTag(r.status)}</div>`;

/** A tab whose list comes from one request: loading, error with "Try again", then draw(data). */
function listTab(box, url, draw) {
  let alive = true, seq = 0;
  const go = async () => {
    const my = ++seq;
    loading(box);
    let d;
    try { d = await api(url()); } catch (e) { if (alive && my === seq) render(box, loadError(e)); return; }
    if (!alive || my !== seq) return; // left the tab, or a newer load is on its way
    draw(d);
    enterItems($$('[data-key], .sx-stat', box));
    countNow(box, int); drawBars(box);
    highlight();
  };
  box.addEventListener('click', (e) => { if (e.target.closest('[data-retry]')) go(); }, { signal: ac.signal });
  go();
  return { reload: go, stop: () => { alive = false; } };
}

/* ---------- requests waiting for approval ---------- */
function requests(box) {
  // two approvals: Customer Service ("approve") first, then the reservations administration ("see every booking") — another person
  const me = getUser()?.username;
  const canDecideOf = (r) => (r.csApprovedBy ? (isAdmin() || can('bookings')) && r.csApprovedBy !== me : can('approve'));
  const canDecide = can('approve') || can('bookings');
  const canHotels = can('reserve') || can('approve');
  let editing = null, list = [];
  const draw = async () => {
    if (!list.length) { render(box, html`<div data-push-box></div><div class="sx-empty">${icon('check')}<p>${tr('nb.none')}</p></div>`); pushBox($('[data-push-box]', box)); return; }
    const editor = editing ? await hotelPicker(hotelNamesOf(list.find((r) => r._id === editing) || {})) : '';
    render(box, html`<div data-push-box></div><p class="hint">${tr(canDecide ? 'aw.hint' : 'aw.viewOnly')}</p>${list.map((r) => {
      const h = hotelNamesOf(r), shown = h.makkah.length || h.madinah.length;
      return html`<article class="bk-card" data-key="${r._id}">${bookingHead(r)}
        ${r.clientPhone ? html`<p class="sx-muted"><span dir="ltr">${r.clientPhone}</span> ${waBtn(r.clientPhone, '')}</p>` : ''}
        ${travelersSummary(r)}${r.notes ? html`<p class="bk-note" dir="auto">${r.notes}</p>` : ''}
        ${r.room && r.room.roomId ? (shown ? html`<p class="sx-muted">${hotelsText(h)}</p>` : '')
          : editing === r._id ? html`<div class="bk-hotel-edit" data-hotels-for="${r._id}">${editor}<div class="sx-actions"><button type="button" class="btn btn--line" data-h-close>${tr('ct.cancelEdit')}</button><button type="button" class="btn btn--primary" data-h-save="${r._id}">${tr('hn.save')}</button></div></div>`
          : html`<p>${shown ? html`<span class="sx-muted">${hotelsText(h)}</span>` : html`<span class="sx-neg">${tr('hn.notSet')}</span>`} ${canHotels ? html`<button type="button" class="btn btn--quiet" data-h-edit="${r._id}">${tr(shown ? 'hn.edit' : 'hn.addHotels')}</button>` : ''}</p>`}
        <p class="aw-stage">${r.csApprovedBy ? html`<span class="badge badge--gold">${tr('aw.stage2')}</span> <span class="sx-muted">${tr('aw.csOk').replace('{u}', '@' + r.csApprovedBy)}</span>` : html`<span class="badge">${tr('aw.stage1')}</span>`}</p>
        ${canDecideOf(r) ? html`<div class="sx-actions is-start"><button type="button" class="btn btn--primary" data-approve="${r._id}">${tr(r.csApprovedBy ? 'aw.approveFinal' : 'aw.approve')}</button><button type="button" class="btn btn--line" data-decline="${r._id}">${tr('aw.decline')}</button></div>`
          : r.csApprovedBy === me ? html`<p class="sx-muted">${tr('aw.notYou')}</p>` : ''}
        <p class="form-msg" data-msg></p></article>`;
    })}`);
    pushBox($('[data-push-box]', box));
  };
  const t = listTab(box, () => '/reservations/awaiting', (d) => { list = d; draw(); });
  box.addEventListener('click', async (e) => {
    const x = e.target;
    const msgOf = (el) => $('[data-msg]', el.closest('[data-key]'));
    const ap = x.closest('[data-approve]');
    if (ap) { await busy(ap, async () => { try { const done = await api('/reservations/' + encodeURIComponent(ap.dataset.approve) + '/approve', { method: 'PATCH' }); toast(tr(done.status === 'confirmed' ? 'sx.bk.approved' : 'aw.sentOn')); refreshBell(); t.reload(); } catch (er) { const m = msgOf(ap); m.textContent = errorText(er); m.className = 'form-msg is-error'; } }); return; }
    const dc = x.closest('[data-decline]');
    if (dc) {
      const reason = await confirmBox({ title: tr('aw.decline'), text: tr('aw.declineAsk'), reason: true, danger: true, ok: tr('aw.decline') });
      if (reason === null) return;
      if (!dc.isConnected) return;
      await busy(dc, async () => { try { await api('/reservations/' + encodeURIComponent(dc.dataset.decline) + '/decline', { method: 'PATCH', body: { reason } }); refreshBell(); t.reload(); } catch (er) { const m = msgOf(dc); m.textContent = errorText(er); m.className = 'form-msg is-error'; } });
      return;
    }
    const he = x.closest('[data-h-edit]'); if (he) { editing = he.dataset.hEdit; draw(); return; }
    if (x.closest('[data-h-close]')) { editing = null; draw(); return; }
    const hs = x.closest('[data-h-save]');
    if (hs) { await busy(hs, async () => { try { await api('/reservations/' + encodeURIComponent(hs.dataset.hSave) + '/hotels', { method: 'PATCH', body: { hotels: readHotels($(`[data-hotels-for="${CSS.escape(hs.dataset.hSave)}"]`, box)) } }); editing = null; t.reload(); } catch (er) { toast(errorText(er), 'error'); } }); }
  }, { signal: ac.signal });
  return t.stop;
}
const refreshBell = () => import('../ui/bell.js').then((b) => b.refresh());

/* ---------- my bookings and my place requests ---------- */
function myBookings(box, { scrollMine }) {
  const t = listTab(box, () => '/reservations/mine', async (list) => {
    let reqs = [];
    try { reqs = await api('/place-requests/mine'); } catch (e) { reqs = []; }
    const PS = { done: 'is-green', declined: 'is-grey', open: 'is-gold' };
    render(box, html`${reqs.length ? html`<section class="bk-preq" id="myPlaceReq"><h2 class="sx-h2">${tr('preq.mineTitle')}</h2>${reqs.map((r) => html`<div class="bk-card"><div class="cw-h-row"><div><b>${r.destination}</b> <span class="sx-muted">${date(r.start)}</span>
        <br><span class="sx-muted">${preqWhat(r)}${r.clientName ? html`${sep()}<bdi>${r.clientName}</bdi>` : ''}</span></div><span class="sx-tag ${PS[r.status] || 'is-gold'}">${tr('preq.st.' + r.status)}</span></div>
        ${r.reply ? html`<p class="bk-note" dir="auto">${icon('chat')} ${r.reply}</p>` : ''}</div>`)}</section>` : ''}
      <h2 class="sx-h2">${tr('sx.bk.mine')}</h2>
      ${list.length ? list.map((r) => html`<article class="bk-card" data-key="${r._id}">${bookingHead(r)}${travelersSummary(r)}</article>`)
        : html`<div class="sx-empty">${icon('ticket')}<p>${tr('bk.none')}</p><a class="btn btn--primary" href="#/bookings/new">${tr('bk.bookTrip')}</a></div>`}`);
    if (scrollMine) $('#myPlaceReq', box)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  loadCatalog();
  return t.stop;
}

/* ---------- extras left to pay ---------- */
function unpaid(box) {
  const q = { sort: 'start', q: '', trip: '' };
  render(box, html`<div class="sx-toolbar bk-tools"><span class="sx-search-box sx-search">${icon('search')}<label class="sr-only" for="upQ">${tr('up.search')}</label><input id="upQ" type="search" placeholder="${tr('up.search')}" data-up-q></span>
    <div class="field"><label for="upT">${tr('pr.trip')}</label><select id="upT" data-up-trip><option value="">${tr('up.allTrips')}</option></select></div>
    <div class="field"><label for="upS">${tr('sx.bk.sortBy')}</label><select id="upS" data-up-sort><option value="start">${tr('up.sort.start')}</option><option value="remaining">${tr('up.sort.remaining')}</option><option value="last">${tr('up.sort.last')}</option></select></div></div>
    <div data-up></div>`);
  const out = $('[data-up]', box);
  const t = listTab(out, () => '/reservations/unpaid?' + new URLSearchParams({ sort: q.sort, ...(q.q ? { q: q.q } : {}), ...(q.trip ? { trip: q.trip } : {}) }), (d) => {
    const sel = $('[data-up-trip]', box);
    render(sel, html`<option value="">${tr('up.allTrips')}</option>${d.trips.map((x) => html`<option value="${x._id}" ${x._id === q.trip ? html`selected` : ''}>${x.destination}${sep()}${date(x.start)} (${num(x.count)})</option>`)}`);
    render(out, html`<div class="sx-stats"><div class="sx-stat"><span>${tr('up.bookings')}</span><b class="num" data-count="${d.count}">${int(d.count)}</b></div>
      <div class="sx-stat"><span>${tr('pay.due')}</span><b class="num">${money(d.totals.due)}</b></div><div class="sx-stat"><span>${tr('pay.paid')}</span><b class="num">${money(d.totals.paid)}</b></div>
      <div class="sx-stat is-warn"><span>${tr('pay.remaining')}</span><b class="num">${money(d.totals.remaining)}</b>${d.departedCount ? html`<small>${count('up.departedN', d.departedCount)}</small>` : ''}</div></div>
      ${d.rows.length ? html`<div class="sx-table-wrap"><table class="sx-table"><caption class="sr-only">${tr('up.title')}</caption><thead><tr><th>${tr('ct.col.client')}</th><th>${tr('pr.trip')}</th><th class="is-num">${tr('pay.due')}</th><th class="is-num">${tr('pay.paid')}</th><th class="is-num">${tr('pay.remaining')}</th><th>${tr('up.lastPayment')}</th><th><span class="sr-only">${tr('sx.ct.actions')}</span></th></tr></thead>
        <tbody>${d.rows.map((r) => { const pct = r.due ? Math.min(100, Math.round((r.paid / r.due) * 100)) : 0;
          return html`<tr data-key="${r._id}" class="${r.departed ? 'is-dup' : ''}"><td data-label="${tr('ct.col.client')}"><b><bdi>${r.clientName}</bdi></b><small class="sx-sub">${tr('ct.col.no')} ${num(r.contractNo)}${r.phone ? html`${sep()}<span dir="ltr">${r.phone}</span>` : ''}</small></td>
            <td data-label="${tr('pr.trip')}">${r.destination}<small class="sx-sub">${date(r.start)}${sep()}${count('bk.travelersN', r.travelers)}${r.departed ? html` <span class="sx-tag is-red">${tr('up.departed')}</span>` : ''}</small></td>
            <td class="is-num" data-label="${tr('pay.due')}">${money(r.due)}</td><td class="is-num" data-label="${tr('pay.paid')}">${money(r.paid)}<span class="sx-paid"><i style="width:${pct}%"></i></span></td>
            <td class="is-num" data-label="${tr('pay.remaining')}"><b>${money(r.remaining)}</b></td><td data-label="${tr('up.lastPayment')}">${r.lastPayment ? date(r.lastPayment) : html`<span class="sx-muted">${tr('up.never')}</span>`}</td>
            <td><a class="btn btn--line" href="#/contracts/${encodeURIComponent(r.contractNo)}?pay=${encodeURIComponent(r._id)}">${tr('pay.add')}</a> ${r.phone ? waBtn(r.phone, remind(r)) : ''}</td></tr>`; })}</tbody></table></div>
        ${d.count > d.rows.length ? html`<p class="hint">${tr('up.more').replace('{n}', num(d.rows.length)).replace('{t}', num(d.count))}</p>` : ''}`
        : html`<div class="sx-empty">${icon('check')}<p>${tr(q.q || q.trip ? 'up.noMatch' : 'up.none')}</p></div>`}`);
  });
  let timer = null;
  box.addEventListener('input', (e) => { if (e.target.matches('[data-up-q]')) { clearTimeout(timer); timer = setTimeout(() => { q.q = e.target.value.trim(); t.reload(); }, 300); } }, { signal: ac.signal });
  box.addEventListener('change', (e) => { if (e.target.matches('[data-up-trip]')) { q.trip = e.target.value; t.reload(); } if (e.target.matches('[data-up-sort]')) { q.sort = e.target.value; t.reload(); } }, { signal: ac.signal });
  return () => { t.stop(); clearTimeout(timer); };
}
const remind = (r) => `السلام عليكم ${r.clientName ? String(r.clientName).split(/\s+/)[0] : ''}، معك فور فيرتس.\nتذكير: متبقٍ ${Math.round(Number(r.remaining) || 0).toLocaleString('ar-EG')} ج.م من إضافات رحلتك (${r.destination}) يوم ${r.start ? new Date(r.start + 'T00:00:00').toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }) : ''}. برجاء السداد في أقرب فرع.`;

/* ---------- every booking ---------- */
function allBookings(box) {
  const t = listTab(box, () => '/reservations', (list) => {
    render(box, list.length ? html`${list.map((r) => html`<article class="bk-card" data-key="${r._id}">${bookingHead(r)}
      ${r.createdBy ? html`<p class="cw-meta">${tr('bk.bookedBy').replace('{u}', '@' + r.createdBy)}</p>` : ''}${r.notes ? html`<p class="bk-note" dir="auto">${r.notes}</p>` : ''}${travelersSummary(r)}
      ${r.status !== 'rejected' ? html`<div class="sx-actions is-start"><button type="button" class="btn btn--line" data-cancel-bk="${r._id}">${tr('admin.cancelBooking')}</button></div>` : ''}</article>`)}`
      : html`<div class="sx-empty">${icon('ticket')}<p>${tr('admin.noReservations')}</p></div>`);
  });
  loadCatalog();
  box.addEventListener('click', async (e) => {
    const c = e.target.closest('[data-cancel-bk]');
    if (!c) return;
    const reason = await confirmBox({ title: tr('admin.cancelBooking'), text: tr('admin.cancelConfirm'), reason: true, reasonLabel: tr('admin.cancelReasonAsk'), danger: true, ok: tr('admin.cancelBooking') });
    if (reason === null) return;
    if (!c.isConnected) return;
    await busy(c, async () => { try { await api('/reservations/' + encodeURIComponent(c.dataset.cancelBk) + '/cancel', { method: 'PATCH', body: { reason } }); toast(tr('sx.bk.cancelled')); t.reload(); } catch (er) { toast(errorText(er), 'error'); } });
  }, { signal: ac.signal });
  return t.stop;
}

/* ---------- discount requests to decide ---------- */
function discounts(box) {
  const t = listTab(box, () => '/reservations/discount-requests', (list) => {
    render(box, list.length ? html`${list.map((x) => { const d = x.request;
      return html`<article class="bk-card bk-decide" data-key="${x.requestId}" data-res="${x.reservationId}">
        <div><b><bdi>${x.clientName}</bdi></b> ${contractLink(x.contractNo)}<br><span class="sx-muted">${x.destination}${sep()}${date(x.start)} ${rarr()} ${date(x.end)}${sep()}${count('bk.travelersN', x.travelers.length)}</span>
          <p class="bk-pills"><span class="sx-pill">${tr('bk.totalFees')}: <b>${money(x.extrasTotal)}</b></span><span class="sx-pill is-gold">${tr('dr.asked')}: <b>${d.kind === 'percent' ? `${num(d.value)}% = ` : ''}${money(d.amount)}</b></span>${x.discountAmount ? html`<span class="sx-pill">${tr('dr.current')}: ${money(x.discountAmount)}</span>` : ''}</p>
          <blockquote class="bk-note" dir="auto">${d.reason}</blockquote><span class="cw-meta">${tr('dr.askedBy').replace('{u}', '@' + (d.requestedBy || '?'))}${sep()}${date((d.requestedAt || '').slice(0, 10))}</span></div>
        <form class="cw-form" data-decide novalidate><div class="field"><label for="dA-${x.requestId}">${tr('dr.approveAmount')}</label><div class="cw-money"><input id="dA-${x.requestId}" name="amount" type="number" min="0" max="${x.extrasTotal}" step="any" value="${d.amount}"><span>${tr('ct.currency')}</span></div></div>
          <div class="field"><label for="dN-${x.requestId}">${tr('sx.bk.note')}</label><input id="dN-${x.requestId}" name="note" maxlength="500" placeholder="${tr('dr.notePh')}"></div>
          <p class="form-msg cw-wide" data-msg></p><div class="sx-actions cw-wide"><button type="button" class="btn btn--line" data-dr-decide="reject">${tr('dr.reject')}</button><button type="button" class="btn btn--primary" data-dr-decide="approve">${tr('dr.approve')}</button></div></form></article>`; })}`
      : html`<div class="sx-empty">${icon('check')}<p>${tr('dr.none')}</p></div>`);
  });
  box.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-dr-decide]');
    if (!b) return;
    const card = b.closest('[data-key]'), f = $('[data-decide]', card);
    await busy(b, async () => {
      try { await api(`/reservations/${encodeURIComponent(card.dataset.res)}/discount-request/${encodeURIComponent(card.dataset.key)}`, { method: 'PATCH', body: { decision: b.dataset.drDecide, amount: f.amount.value, note: f.note.value.trim() } });
        toast(tr(b.dataset.drDecide === 'approve' ? 'sx.bk.discountOk' : 'sx.bk.discountNo')); refreshBell(); t.reload(); }
      catch (er) { const m = $('[data-msg]', f); m.textContent = errorText(er); m.className = 'form-msg is-error'; }
    });
  }, { signal: ac.signal });
  return t.stop;
}

/* ---------- extras and their prices (general, or one trip's own) ---------- */
function prices(box) {
  const AGES = ['adult', 'child', 'infant'];
  const s = { trip: '', trips: [], rows: [], dirty: false, seq: 0, alive: true };
  const load = async () => {
    const my = ++s.seq;
    loading(box);
    try {
      const [trips, cat] = await Promise.all([api('/schedule?staff=1').catch(() => []), api('/reservations/extra-prices' + (s.trip ? '?trip=' + encodeURIComponent(s.trip) : ''))]);
      if (!s.alive || my !== s.seq) return undefined;
      s.trips = trips || [];
      if (s.trip && !s.trips.some((x) => x._id === s.trip)) { s.trip = ''; return load(); }
      s.rows = JSON.parse(JSON.stringify(cat.catalog || []));
      s.dirty = false;
      draw();
    } catch (e) { if (s.alive && my === s.seq) render(box, loadError(e)); }
    return undefined;
  };
  const draw = () => {
    const picker = html`<div class="field bk-ep-pick"><label for="epT">${tr('ep.pricesFor')}</label><select id="epT" data-ep-trip><option value="">${tr('ep.allTrips')}</option>
      ${s.trips.map((x) => html`<option value="${x._id}" ${x._id === s.trip ? html`selected` : ''}>${L(x.destination)}${sep()}${date(x.start)}${x.tripNo ? `${sep()}#${x.tripNo}` : ''}</option>`)}</select><p class="hint">${tr(s.trip ? 'ep.tripHint' : 'ep.allHint')}</p></div>`;
    const body = s.trip
      ? html`<div class="cw-scroll"><table class="cw-grid bk-ep"><thead><tr><th></th><th>${tr('ep.extra')}</th>${AGES.map((a) => html`<th class="is-num">${tr('age.' + a)}</th>`)}</tr></thead>
        <tbody>${s.rows.map((x, i) => [x, i]).filter(([x]) => x.active).map(([x, i]) => html`<tr data-i="${i}"><td>${x.icon}</td><td>${xName(x)}${x.unit === 'night' ? html` <span class="sx-muted">(${tr('ep.perNight')})</span>` : ''}</td>
          ${AGES.map((a) => { const own = x.tripPrices && x.tripPrices[a] != null; return html`<td><input class="input ${own ? 'is-own' : ''}" type="number" min="0" step="any" inputmode="decimal" data-f="tprice" data-age="${a}" value="${own ? x.tripPrices[a] : ''}" placeholder="${Math.round((x.general || x.prices)[a] || 0)}" aria-label="${xName(x)}: ${tr('age.' + a)}"></td>`; })}</tr>`)}</tbody></table></div>`
      : html`<div class="cw-scroll"><table class="cw-grid bk-ep"><thead><tr><th>${tr('ep.on')}</th><th>${tr('ep.icon')}</th><th>${tr('ep.nameEn')}</th><th>${tr('ep.nameAr')}</th><th>${tr('ep.unit')}</th>${AGES.map((a) => html`<th class="is-num">${tr('age.' + a)}</th>`)}<th><span class="sr-only">${tr('sx.ct.actions')}</span></th></tr></thead>
        <tbody>${s.rows.map((x, i) => html`<tr data-i="${i}" class="${x.active ? '' : 'is-off'}"><td><input type="checkbox" data-f="active" ${x.active ? html`checked` : ''} aria-label="${tr('ep.on')}: ${xName(x)}"></td>
          <td><input class="input bk-ep-icon" data-f="icon" maxlength="4" value="${x.icon}" aria-label="${tr('ep.icon')}"></td>
          <td><input class="input" data-f="en" maxlength="60" value="${x.en}" aria-label="${tr('ep.nameEn')}">${x.auto ? html`<small class="sx-sub">${tr('ep.autoHint')}</small>` : ''}</td>
          <td><input class="input" data-f="ar" maxlength="60" dir="rtl" value="${x.ar}" aria-label="${tr('ep.nameAr')}"></td>
          <td><select data-f="unit" ${x.auto ? html`disabled` : ''} aria-label="${tr('ep.unit')}"><option value="trip" ${x.unit === 'trip' ? html`selected` : ''}>${tr('ep.perTrip')}</option><option value="night" ${x.unit === 'night' ? html`selected` : ''}>${tr('ep.perNight')}</option></select></td>
          ${AGES.map((a) => html`<td><input class="input" type="number" min="0" step="any" inputmode="decimal" data-f="price" data-age="${a}" value="${x.prices[a] ?? 0}" aria-label="${xName(x)}: ${tr('age.' + a)}"></td>`)}
          <td>${x.builtIn ? '' : html`<button type="button" class="icon-btn" data-ep-del="${i}" aria-label="${tr('ep.delete')}">${icon('close')}</button>`}</td></tr>`)}</tbody></table></div>
        <button type="button" class="btn btn--line" data-ep-add>${tr('ep.add')}</button>`;
    render(box, html`<form class="bk-ep-form" data-ep-form novalidate>${picker}${body}<p class="form-msg" data-msg aria-live="polite">${s.dirty ? tr('da.unsaved') : ''}</p>
      <div class="sx-actions is-start"><button type="submit" class="btn btn--primary">${tr('ct.save')}</button></div></form>`);
  };
  const unsaved = () => { s.dirty = true; const m = $('[data-msg]', box); if (m) { m.textContent = tr('da.unsaved'); m.className = 'form-msg is-error'; } };
  box.addEventListener('input', (e) => {
    const el = e.target, row = el.closest('[data-i]');
    if (!row || !el.dataset.f) return;
    const x = s.rows[Number(row.dataset.i)], f = el.dataset.f;
    if (f === 'active') { x.active = el.checked; row.classList.toggle('is-off', !el.checked); }
    else if (f === 'price') x.prices[el.dataset.age] = Number(el.value) || 0;
    else if (f === 'tprice') { x.tripPrices = x.tripPrices || {}; if (el.value === '') delete x.tripPrices[el.dataset.age]; else x.tripPrices[el.dataset.age] = Number(el.value) || 0; el.classList.toggle('is-own', el.value !== ''); }
    else x[f] = el.value;
    unsaved();
  }, { signal: ac.signal });
  box.addEventListener('change', async (e) => {
    if (e.target.matches('[data-f="active"], [data-f="unit"]')) { e.target.dispatchEvent(new Event('input', { bubbles: true })); return; }
    if (!e.target.matches('[data-ep-trip]')) return;
    if (s.dirty && !(await confirmBox({ title: tr('ep.title'), text: tr('ep.leaveUnsaved'), ok: tr('sx.ct.discardOk') }))) { e.target.value = s.trip; return; }
    s.trip = e.target.value; load();
  }, { signal: ac.signal });
  box.addEventListener('click', (e) => {
    const d = e.target.closest('[data-ep-del]'); if (d) { s.rows.splice(Number(d.dataset.epDel), 1); draw(); unsaved(); return; }
    if (e.target.closest('[data-ep-add]')) { s.rows.push({ key: 'x' + Date.now().toString(36), en: '', ar: '', icon: '•', unit: 'trip', prices: { adult: 0, child: 0, infant: 0 }, active: true, builtIn: false }); draw(); unsaved(); $$('[data-f="en"]', box).pop()?.focus(); }
  }, { signal: ac.signal });
  box.addEventListener('submit', async (e) => {
    e.preventDefault();
    const m = $('[data-msg]', box), btn = $('button[type="submit"]', box);
    if (!s.trip) { const unnamed = s.rows.find((x) => !x.builtIn && !(x.en || '').trim() && !(x.ar || '').trim()); if (unnamed) { m.textContent = tr('ep.needName'); m.className = 'form-msg is-error'; return; } }
    await busy(btn, async () => {
      try {
        if (s.trip) {
          const pr = {}; s.rows.forEach((x) => { if (x.tripPrices && Object.keys(x.tripPrices).length) pr[x.key] = x.tripPrices; });
          s.rows = JSON.parse(JSON.stringify((await api('/reservations/extra-prices/trip/' + encodeURIComponent(s.trip), { method: 'PUT', body: { prices: pr } })).catalog || []));
        } else s.rows = JSON.parse(JSON.stringify((await api('/reservations/extra-prices', { method: 'PUT', body: { catalog: s.rows } })).catalog || []));
        s.dirty = false; draw(); loadCatalog(); toast(tr('da.saved'));
      } catch (er) { m.textContent = errorText(er); m.className = 'form-msg is-error'; }
    });
  }, { signal: ac.signal });
  loadLists();
  load();
  return () => { s.alive = false; };
}
