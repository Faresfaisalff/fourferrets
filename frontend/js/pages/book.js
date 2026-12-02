// Booking a trip (#/account/book/<tripId>), with exactly the first site's client rules (inventory 5.3 item 17,
// frontend/js/app.js openClientBooking/cb*): usable contracts only; the first traveller is the contract holder;
// up to maxTravelers (or pax); age per traveller from the Admin's list; extras without prices (gift contracts:
// visa, visaOnly, ticket only; per-night and automatic extras hidden); rooms worked out automatically; men/women
// only for a one-person contract booked alone; send blocked when the contract has too few nights left. No fees
// are shown: Customer Service tells the client. Photos and passports are optional and uploaded after.
import { html, render, $, $$ } from '../core/html.js';
import { tr, L } from '../core/i18n.js';
import { num, date, rarr, sep, nights as nightsWord } from '../core/format.js';
import { api } from '../core/api.js';
import { clientOnly } from '../core/auth.js';
import { loadLists, options } from '../core/lists.js';
import { icon } from '../ui/icons.js';
import { pickTile, uploadAll, okSize } from '../ui/papers.js';
import { frame } from './account.js';
import { page, revealBlocks, shake, openPanel } from '../motion/motion.js';

const KINDS = ['photo', 'passport'];
const GIFT_EXTRAS = ['visa', 'visaOnly', 'ticket'];
let s = null;
let busy = false; // one booking request at a time (no double bookings from a double press)

const contract = () => s.contracts.find((c) => c.contractNo === s.contractNo);
const extraName = (x) => (document.documentElement.lang === 'ar' && x.ar ? x.ar : (x.en || x.key));
const tickable = (gift) => s.catalog.filter((x) => x.active && !x.auto && x.unit !== 'night' && (!gift || GIFT_EXTRAS.includes(x.key)));

/** One room per up to 4 people (infants not counted); above 6 people, rooms of 4. */
function roomPlan() {
  let n = s.people.filter((p) => p.age !== 'infant').length || 1;
  const plan = [0, 0, 0, 0, 0, 0];
  while (n > 0) { const take = n > 6 ? 4 : n; plan[take - 1]++; n -= take; }
  return { makkah: plan, madinah: plan };
}
/** Nights the booking takes from the contract (per room, as the server counts them). */
function nightsNeeded() {
  const c = contract(), trip = s.trip;
  if (!c || !c.nights) return 0;
  const rooms = roomPlan().makkah.reduce((a, v) => a + v, 0) || 1;
  const mk = Number(trip.makkah && trip.makkah.nights) || 0, md = Number(trip.madinah && trip.madinah.nights) || 0;
  return (mk || md) && !Number(trip.nights) ? (mk + md) * rooms : (Number(trip.tripNights) || 0) * rooms;
}

/** Keep what was typed before a redraw (inputs are drawn again from s). */
function read(main) {
  $$('[data-person]', main).forEach((row) => {
    const p = s.people[Number(row.dataset.person)];
    if (!p) return;
    p.name = $('[name="name"]', row).value;
    p.age = $('[name="age"]', row).value;
    $$('input[data-x]', row).forEach((cb) => { p.x[cb.dataset.x] = cb.checked; });
  });
  const g = $('[name="gender"]', main); if (g) s.gender = g.value;
  const n = $('[name="notes"]', main); if (n) s.notes = n.value;
}

function form() {
  const trip = s.trip, c = contract();
  const max = (c && (c.maxTravelers || c.pax)) || 1;
  const items = tickable(c && c.gift);
  const need = nightsNeeded();
  const short = c && c.nights && c.nights.total > 0 && need > c.nights.balance;
  const pickGender = c && c.pax === 1 && !c.gift && s.people.length === 1;
  return html`<div class="flow">
    <div class="flow-trip"><span class="badge badge--gold" style="justify-self:start">${tr('cb.title')}</span>
      <h2 dir="auto">${L(trip.destination)}</h2><p>${date(trip.start)} ${rarr()} ${date(trip.end)}</p>
      <div class="journey" aria-hidden="true" style="max-width:320px"><span class="journey-line"></span></div></div>
    <form data-book novalidate>
      <section class="step"><div class="step-head"><span class="step-num">${num(1)}</span><h3>${tr('cb.contract')}</h3></div>
        <div class="field"><label for="bkC">${tr('cb.contract')}</label><select id="bkC" name="contractNo">${s.contracts.map((x) => html`
          <option value="${x.contractNo}" ${x.contractNo === s.contractNo ? 'selected' : ''}>${num(x.contractNo)}${x.nights ? `${sep()}${tr('bk.nightsLeft').replace('{n}', num(x.nights.balance)).replace('{t}', nightsWord(x.nights.total))}` : ''}</option>`)}</select></div>
        ${pickGender ? html`<div class="field"><label for="bkG">${tr('sr.who')}</label><span class="hint">${tr('sr.hint')}</span>
          <select id="bkG" name="gender"><option value=""></option>${options('roomGender', s.gender || c.roomGender).map((o) => html`<option value="${o.value}" ${(s.gender || c.roomGender || '') === o.value ? 'selected' : ''}>${o.label}</option>`)}</select></div>` : ''}
      </section>
      <section class="step"><div class="step-head"><span class="step-num">${num(2)}</span><div><h3>${tr('cb.people')} <span class="hint">(${tr('cb.upTo').replace('{n}', num(max))})</span></h3><p>${tr('cb.photoHint')}</p></div></div>
        ${s.people.map((p, i) => html`
        <div class="person" data-person="${i}">
          <div class="person-head"><b>${tr('hj.personN').replace('{n}', num(i + 1))}</b>${i > 0 ? html`<button type="button" class="btn btn--quiet" data-remove="${i}">${tr('nx.remove')}</button>` : ''}</div>
          <div class="form-grid">
            <div class="field"><label for="bkN${i}">${tr('cb.nameAsPassport')}</label><input id="bkN${i}" name="name" maxlength="100" dir="auto" value="${p.name}" required></div>
            <div class="field"><label for="bkA${i}">${tr('bk.age')}</label><select id="bkA${i}" name="age" data-redraw>${options('age', p.age).map((o) => html`<option value="${o.value}" ${o.value === p.age ? 'selected' : ''}>${o.label}</option>`)}</select></div>
          </div>
          ${items.length ? html`<div class="checks">${items.map((it) => html`<label class="check"><input type="checkbox" data-x="${it.key}" ${p.x[it.key] ? 'checked' : ''}>${it.icon || ''} ${extraName(it)}</label>`)}</div>` : ''}
          <div class="papers">${KINDS.map((k) => pickTile(tr('cb.doc.' + k), p.files[k], html`data-file="${i}:${k}"`))}</div>
        </div>`)}
        ${s.people.length < max ? html`<button type="button" class="btn btn--line" data-add style="justify-self:start">${icon('users')} ${tr('hj.addPerson')}</button>` : ''}
      </section>
      <section class="step"><div class="step-head"><span class="step-num">${num(3)}</span><h3>${tr('nx.book.review')}</h3></div>
        <div class="field"><label for="bkNotes">${tr('nx.book.notes')}</label><textarea id="bkNotes" name="notes" maxlength="500" dir="auto" placeholder="${tr('bk.notesPh')}">${s.notes}</textarea></div>
        <div class="summary"><span>${icon('users')} ${num(s.people.length)}</span>
          ${need ? html`<span>${tr('bk.nightsUse').replace('{n}', nightsWord(need))}</span>` : ''}
          ${short ? html`<span class="warn">${tr(c.nights.balance > 0 ? 'bk.nightsNotEnough' : 'bk.contractFinished').replace('{n}', num(c.nights.balance)).replace('{t}', num(need))}</span>` : ''}</div>
        <p class="hint">${tr('cr.feesByCs')}</p>
        <div class="flow-actions"><button type="submit" class="btn btn--primary" ${short ? 'disabled' : ''}>${tr('cb.submit')}</button>
          <a class="btn btn--quiet" href="#/trips">${tr('nx.book.back')}</a></div>
        <p class="form-msg" role="alert" data-msg></p>
      </section>
    </form></div>`;
}

function doneView(made, failed, missing) {
  return html`<div class="flow"><section class="step done">
    <div class="done-check">${icon('ticket')}</div><h2 style="font-size:var(--fs-xl)">${tr('cb.done')}</h2>
    <p>${L(s.trip.destination)}${sep()}${date(made.start)}${sep()}${num((made.travelers || []).length)}</p>
    <p class="hint">${tr('cb.waitApproval')}</p>
    ${failed.length ? html`<p class="notice notice--error">${failed.join('\n')}<br>${tr('cb.uploadLater')}</p>` : missing ? html`<p class="hint">${tr('cb.photosLater')}</p>` : ''}
    <a class="btn btn--primary" href="#/account/bookings">${tr('nx.book.seeBookings')}</a></section></div>`;
}

async function submit(main, draw) {
  if (busy) return;
  read(main);
  const f = $('[data-book]', main), msg = $('[data-msg]', f), btn = $('[type="submit"]', f);
  const blank = s.people.findIndex((p) => !p.name.trim());
  if (blank >= 0) { msg.className = 'form-msg is-error'; msg.textContent = tr('bk.namesNeeded'); const box = $(`[data-person="${blank}"] .field`, main); box.classList.add('is-error'); shake(box); $('input', box).focus(); return; }
  btn.disabled = true; busy = true;
  try {
    const made = await api('/me/reservations', { method: 'POST', body: {
      contractNo: s.contractNo, scheduleId: s.trip._id, notes: (s.notes || '').trim(), roomPlan: roomPlan(),
      gender: s.gender || (contract() && contract().roomGender) || undefined,
      travelers: s.people.map((p) => ({ name: p.name.trim(), age: p.age, extras: Object.keys(p.x).filter((k) => p.x[k]) }))
    } });
    btn.textContent = tr('hj.uploading');
    const jobs = [];
    s.people.forEach((p, i) => KINDS.forEach((k) => { if (p.files[k]) jobs.push({ person: i, kind: k, file: p.files[k], who: p.name, label: tr('cb.doc.' + k) }); }));
    const { failed } = await uploadAll('/booking-docs/' + encodeURIComponent(made._id), jobs);
    const missing = s.people.some((p) => KINDS.some((k) => !p.files[k]));
    s.done = { made, failed, missing };
    draw();
  } catch (e) {
    btn.disabled = false;
    msg.className = 'form-msg is-error'; msg.textContent = e.message; shake(msg);
  } finally { busy = false; }
}

export async function mount(main, { params }) {
  const path = location.hash.slice(1).split('?')[0];
  if (!clientOnly(path)) return;
  s = null;
  let undo = () => {}, open = true;
  const draw = () => {
    if (!open) return; // a request that finished after leaving the page never draws over the next one
    undo();
    const body = !s ? html`<div class="panel"><div class="sk" style="height:160px"></div></div>`
      : s.error ? html`<p class="notice notice--error">${s.error}</p><a class="btn btn--line" href="#/trips">${tr('nx.book.back')}</a>`
      : s.done ? doneView(s.done.made, s.done.failed, s.done.missing)
      : !s.contracts.length ? html`<section class="panel"><p>${tr('cb.needContract')}</p><a class="btn btn--primary" href="#/account/contract">${tr('cl.linkTitle')}</a></section>`
      : form();
    render(main, frame('/bookings', body));
    undo = page(main, (root) => revealBlocks($$('.step, .flow-trip', root)));
  };
  draw();
  try {
    const [trips, contracts, prices] = await Promise.all([api('/schedule'), api('/me/contracts'), api('/reservations/extra-prices?trip=' + encodeURIComponent(params.id)).catch(() => ({ catalog: [] })), loadLists()]);
    if (!open) return;
    const trip = (trips || []).find((t) => t._id === params.id);
    if (!trip) s = { error: tr('bk.noTrips') };
    else {
      const usable = (contracts || []).filter((c) => !c.blocked && c.status !== 'cancelled');
      s = { trip, contracts: usable, contractNo: usable[0] ? usable[0].contractNo : '', catalog: (prices && prices.catalog) || [], notes: '', gender: '',
        people: usable[0] ? [{ name: usable[0].clientName || '', age: 'adult', x: {}, files: {} }] : [] };
    }
  } catch (e) { s = { error: e.message }; }
  draw();

  const onClick = (e) => {
    if (!s || s.done) return;
    if (e.target.closest('[data-add]')) { read(main); s.people.push({ name: '', age: 'adult', x: {}, files: {} }); draw(); openPanel($(`[data-person="${s.people.length - 1}"]`, main)); }
    const rm = e.target.closest('[data-remove]');
    if (rm) { read(main); s.people.splice(Number(rm.dataset.remove), 1); draw(); }
  };
  const onChange = (e) => {
    if (!s || s.done) return;
    const t = e.target;
    if (t.matches('[name="contractNo"]')) { read(main); s.contractNo = t.value; const c = contract(); s.people = s.people.slice(0, (c && (c.maxTravelers || c.pax)) || 1); draw(); }
    else if (t.matches('[data-redraw], input[data-x]')) { read(main); draw(); }
    else if (t.matches('[data-file]')) {
      const [i, k] = t.dataset.file.split(':'); const file = t.files && t.files[0];
      if (!okSize(file)) return;
      read(main); s.people[Number(i)].files[k] = file || null; draw();
    }
  };
  const onSubmit = (e) => { if (e.target.matches('[data-book]')) { e.preventDefault(); submit(main, draw); } };
  const onLang = () => { if (s && !s.done && s.trip) read(main); draw(); };
  main.addEventListener('click', onClick); main.addEventListener('change', onChange); main.addEventListener('submit', onSubmit);
  window.addEventListener('ff:lang', onLang);
  return () => { open = false; undo(); main.removeEventListener('click', onClick); main.removeEventListener('change', onChange); main.removeEventListener('submit', onSubmit); window.removeEventListener('ff:lang', onLang); };
}
