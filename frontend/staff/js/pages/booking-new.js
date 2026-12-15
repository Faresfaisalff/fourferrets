// Book a trip on a contract (staff with "reserve"; staff-rebuild.md 5.3 item 10). #/bookings/new?contract=<no>.
// Same steps, rules and request as frontend/staff/js/app.js@before-staff-switch 2655-3134: the contract (nights left, what it owes,
// blocked), travellers with age and extras (fees per row and in total), the trip (too few seats → ask for more
// places), hotels and rooms (a one-person contract booked alone goes into a shared men's / women's room), notes.
/* global gsap */
import { html, render, $, $$ } from '../../../js/core/html.js';
import { api } from '../../../js/core/api.js';
import { tr, L } from '../../../js/core/i18n.js';
import { num, money, date, hijri, sep, count, plural, nights } from '../../../js/core/format.js';
import { loadLists, options as listOptions, values as listValues } from '../../../js/core/lists.js';
import { icon } from '../../../js/ui/icons.js';
import { can } from '../core/perms.js';
import { loadCatalog, xName } from '../core/booking-money.js';
import { hotelPicker, readHotels, hotelsText, owedAlert, preqButton, openPlaceRequest } from '../ui/booking-bits.js';
import { busy, errorText, toast } from '../ui/feedback.js';
import { statusBadge } from './contract-window.js';
import { enterSection, pop, reduced } from '../motion/staff-motion.js';

const AGES = ['adult', 'child', 'infant'];
let catalog = [];
const tickable = (gift) => catalog.filter((x) => x.active && !x.auto && (!gift || ['visa', 'visaOnly', 'ticket'].includes(x.key)));
const extraPersonItem = () => catalog.find((x) => x.key === 'extraPerson' && x.active);
const newTraveler = (name = '') => ({ name, age: 'adult', x: {}, extraPerson: false, brought: { passport: false, photo: false } });

export function mount(main, { query }) {
  if (!can('reserve')) { location.replace('#/bookings'); return undefined; }
  const s = { trips: [], contract: null, trav: [], plan: null, gender: '', hotels: { makkah: [], madinah: [] }, extraNights: 0, trip: null, done: null, alive: true, searchSeq: 0 };
  const gift = () => !!(s.contract && s.contract.gift);
  const single = () => !!(s.contract && s.contract.singleRoom && s.trav.length === 1);
  const maxTrav = () => (s.contract && (s.contract.maxTravelers || s.contract.pax)) || 10;
  const rowFee = (x) => {
    let sum = 0;
    tickable(gift()).forEach((it) => { if (x.x[it.key]) sum += (it.prices[x.age] || 0) * (it.unit === 'night' ? s.extraNights : 1); });
    const ep = extraPersonItem(); if (x.extraPerson && ep) sum += ep.prices[x.age] || 0;
    return sum;
  };
  const total = () => s.trav.reduce((a, x) => a + rowFee(x), 0);
  const needsNights = () => tickable(gift()).some((it) => it.unit === 'night' && s.trav.some((x) => x.x[it.key]));
  const markExtra = () => { const pax = s.contract && s.contract.pax; s.trav.forEach((x, i) => { x.extraPerson = !!(pax && i >= pax); }); };
  const suggest = () => { let n = s.trav.filter((x) => x.age !== 'infant').length || 1; const p = [0, 0, 0, 0, 0, 0]; while (n > 0) { const t = n > 6 ? 4 : n; p[t - 1]++; n -= t; } return p; };
  // nights this booking takes from the contract: each city's nights × its rooms (same rule as the server)
  const nightsNeeded = () => {
    const t = s.trip;
    if (!t || !s.contract || s.contract.gift) return 0;
    const p = s.plan || {}, sum = (a) => (a || []).reduce((x, n) => x + (Number(n) || 0), 0);
    const mkR = Math.max(1, sum(p.makkah)), mdR = Math.max(1, sum(p.same ? p.makkah : p.madinah));
    const mk = Number(t.makkah && t.makkah.nights) || 0, md = Number(t.madinah && t.madinah.nights) || 0;
    if ((mk || md) && !Number(t.nights)) return mk * mkR + md * mdR;
    return (t.tripNights || 0) * Math.max(mkR, mdR);
  };

  /* ---------- the page ---------- */
  const frame = () => {
    render(main, html`<div class="sx-page bk-new">
      <header class="sx-head"><p class="sx-kicker"><a href="#/bookings/mine">${tr('admin.tabReservations')}</a></p><h1>${tr('bk.modalTitle')}</h1></header>
      <form class="bk-form" data-bk-form novalidate>
        <section class="bk-step" data-enter><h2><span class="bk-num">1</span>${tr('bk.pickContract')}</h2><div data-contract></div></section>
        <section class="bk-step" data-enter><h2><span class="bk-num">2</span>${tr('bk.travelers')}</h2><div data-trav></div></section>
        <section class="bk-step" data-enter><h2><span class="bk-num">3</span>${tr('bk.pickTrip')}</h2><div class="bk-trips" data-trips role="radiogroup" aria-label="${tr('bk.pickTrip')}"></div></section>
        <section class="bk-step" data-enter><h2><span class="bk-num">4</span>${tr('bk.hotelsRooms')}</h2><div data-hotels></div><div data-rooms></div></section>
        <section class="bk-step" data-enter><h2><span class="bk-num">5</span>${tr('bk.notes')}</h2>
          <label class="sr-only" for="bkNotes">${tr('bk.notes')}</label><textarea id="bkNotes" class="bk-notes" rows="2" maxlength="500" dir="auto" placeholder="${tr('bk.notesPh')}"></textarea></section>
        <div class="bk-bar"><div class="bk-sum" data-sum aria-live="polite"></div>
          <p class="form-msg" data-msg></p>
          <div class="sx-actions"><a class="btn btn--line" href="#/bookings/mine">${tr('ct.cancelEdit')}</a><button type="submit" class="btn btn--primary" data-submit disabled>${tr('bk.confirm')}</button></div></div>
      </form></div>`);
    enterSection(main);
  };

  const drawContract = () => {
    const box = $('[data-contract]', main);
    if (!box) return;
    const c = s.contract;
    if (c) {
      render(box, html`<div class="bk-chosen ${c.blocked ? 'is-blocked' : ''}"><span class="sx-photo" aria-hidden="true">${(c.clientName || '?').trim().charAt(0).toUpperCase()}</span>
        <div><b><bdi>${c.clientName}</bdi></b><br><span class="sx-muted sx-mono">${tr('ct.col.no')} ${c.contractNo}${c.ref ? html`${sep()}${tr('ct.refShort')} ${c.ref}` : ''}${c.phone ? html`${sep()}<span dir="ltr">${c.phone}</span>` : ''}</span>
          ${c.nights ? html`<p class="bk-left ${c.nights.balance <= 0 ? 'sx-neg' : ''}">${tr('bk.nightsLeft').replace('{n}', num(c.nights.balance)).replace('{t}', nights(c.nights.total))}</p>` : ''}
          ${c.blocked ? html`<p class="sx-neg">${tr('blk.isBlocked')}${c.blocked.reason ? html`: <span dir="auto">${c.blocked.reason}</span>` : ''}</p>` : ''}
          ${c.hasAccount ? '' : html`<p class="hint">${tr('bk.noAccountNote')}</p>`}</div>
        <button type="button" class="btn btn--line" data-change>${tr('bk.change')}</button></div>${owedAlert(c.owed, c.gift)}`);
      return;
    }
    render(box, html`<div class="sx-search-box bk-search">${icon('search')}<label class="sr-only" for="bkQ">${tr('bk.searchContract')}</label>
      <input id="bkQ" type="search" autocomplete="off" placeholder="${tr('bk.searchContract')}" data-cq></div><div class="bk-results" data-results><p class="hint">${tr('bk.typeToSearch')}</p></div>`);
    setTimeout(() => $('[data-cq]', main)?.focus(), 60);
  };

  const drawTrav = () => {
    const box = $('[data-trav]', main);
    if (!box) return;
    const c = s.contract;
    if (!c) { render(box, html`<p class="hint">${tr('bk.pickContractFirst')}</p>`); return; }
    const max = maxTrav(), items = tickable(gift()), ep = extraPersonItem();
    const allOn = (k) => s.trav.length && s.trav.every((x) => x.x[k]);
    render(box, html`<div class="bk-trav-head"><span class="cw-label" id="bkCountL">${tr('bk.howMany')}</span>
        <span class="bk-stepper" role="group" aria-labelledby="bkCountL"><button type="button" class="icon-btn" data-count="-1" ${s.trav.length <= 1 ? html`disabled` : ''} aria-label="−">−</button>
          <b aria-live="polite">${num(s.trav.length)}</b><button type="button" class="icon-btn" data-count="1" ${s.trav.length >= max ? html`disabled` : ''} aria-label="+">+</button></span>
        <span class="hint">${c.pax ? plural('bk.contractCovers', c.pax).replace('{c}', c.contractNo).replace('{n}', num(c.pax)) : count('bk.noContract', max)}${c.pax && ep && max > c.pax ? ` ${tr('bk.extraPersonHint').replace('{p}', Math.round(ep.prices.adult || 0))}` : ''}</span></div>
      <div class="cw-scroll bk-trav-wrap"><table class="cw-grid bk-trav">
        <thead><tr><th>#</th><th>${tr('bk.travName')}</th><th>${tr('bk.age')}</th>
          ${items.map((it) => html`<th class="bk-x"><label title="${AGES.map((a) => `${tr('age.' + a)}: ${Math.round(it.prices[a] || 0)}`).join(sep())}${it.unit === 'night' ? sep() + tr('ep.perNight') : ''}">
            <span>${it.icon} ${xName(it)}</span><small>+${money(it.prices.adult || 0)}${it.unit === 'night' ? ` / ${tr('ep.night')}` : ''}</small>
            <input type="checkbox" data-all="${it.key}" ${allOn(it.key) ? html`checked` : ''} aria-label="${tr('bk.allOf').replace('{x}', xName(it))}"></label></th>`)}
          <th class="is-num">${tr('bk.fees')}</th></tr></thead>
        <tbody>${s.trav.map((x, i) => html`<tr data-row="${i}" class="${x.extraPerson ? 'is-extra' : ''}"><td class="sx-mono">${num(i + 1)}</td>
          <td><label class="sr-only" for="bkT${i}">${tr('bk.travNamePh').replace('{n}', num(i + 1))}</label><input id="bkT${i}" class="input" data-name maxlength="100" dir="auto" value="${x.name}" placeholder="${tr('bk.travNamePh').replace('{n}', num(i + 1))}">
            ${x.extraPerson ? html`<span class="sx-tag is-gold">${tr('bk.extraPerson')}</span>` : ''}
            <span class="bk-brought">${['passport', 'photo'].map((k) => html`<label class="sx-check"><input type="checkbox" data-brought="${k}" ${x.brought[k] ? html`checked` : ''}> ${tr('bk.brought.' + k)}</label>`)}</span></td>
          <td><label class="sr-only" for="bkA${i}">${tr('bk.age')}</label><select id="bkA${i}" data-age>${listOptions('age', x.age).map((o) => html`<option value="${o.value}" ${o.value === x.age ? html`selected` : ''}>${o.label}</option>`)}</select></td>
          ${items.map((it) => html`<td class="bk-x"><input type="checkbox" data-x="${it.key}" ${x.x[it.key] ? html`checked` : ''} aria-label="${xName(it)} – ${x.name || num(i + 1)}"></td>`)}
          <td class="is-num" data-fee>${money(rowFee(x))}</td></tr>`)}</tbody>
        <tfoot><tr><td colspan="${items.length + 3}">${tr('bk.totalFees')}</td><td class="is-num"><b data-total>${money(total())}</b></td></tr></tfoot></table></div>
      <div class="field bk-xnights" ${needsNights() ? '' : html`hidden`}><label for="bkXN">${tr('bk.extraNights')}</label><input id="bkXN" type="number" min="0" max="60" step="1" value="${s.extraNights}" data-xnights></div>`);
  };

  const drawTrips = () => {
    const box = $('[data-trips]', main);
    if (!box) return;
    const need = Math.max(1, s.trav.length);
    render(box, s.trips.length ? html`${s.trips.map((t) => {
      const seats = Number(t.seats) || 0, few = seats < need;
      const facts = [t.tripNights ? nights(t.tripNights) : '', t.tripNo ? `#${t.tripNo}` : '', t.airline ? (t.airline === 'egyptair' ? tr('air.egyptair') : t.airline === 'saudia' ? tr('air.saudia') : t.airline) : '',
        ...['makkah', 'madinah'].map((c) => (t[c] && t[c].nights ? `${tr('city.' + c)} (${num(t[c].nights)})` : ''))].filter(Boolean);
      return html`<label class="bk-trip ${few ? 'is-full' : ''} ${s.trip && s.trip._id === t._id ? 'is-on' : ''}"><input type="radio" name="trip" value="${t._id}" ${few ? html`disabled` : ''} ${s.trip && s.trip._id === t._id ? html`checked` : ''}>
        <b>${L(t.destination) || '—'}</b><span>${date(t.start)} → ${date(t.end)}</span><span class="sx-muted">${hijri(t.start)}</span>
        ${facts.length ? html`<small class="sx-muted">${facts.join(sep())}</small>` : ''}
        <span class="bk-seats">${seats <= 0 ? html`<b class="sx-neg">${tr('dash.soldOut')}</b>` : html`${num(seats)} ${tr('admin.seatsLeftLabel')}${few ? html`${sep()}<b class="sx-neg">${tr('bk.notEnough')}</b>` : ''}`}</span>
        ${few ? preqButton(t._id, { need: need - Math.max(0, seats), contractNo: s.contract ? s.contract.contractNo : '' }) : ''}</label>`;
    })}` : html`<p class="hint">${tr('bk.noTrips')}</p>`);
  };

  const drawRooms = () => {
    const box = $('[data-rooms]', main);
    if (!box) return;
    if (!s.contract) { render(box, html`<p class="hint">${tr('bk.pickContractFirst')}</p>`); return; }
    if (!s.plan) { const g = suggest(); s.plan = { makkah: g, madinah: [...g], same: true, touched: false }; }
    if (single()) {
      render(box, html`<fieldset class="bk-single"><legend><b>${tr('sr.title')}</b></legend><p class="hint">${tr('sr.hint')}</p>
        ${listValues('roomGender', s.gender).map((g) => html`<label class="sx-check bk-g ${s.gender === g ? 'is-on' : ''}"><input type="radio" name="gender" value="${g}" ${s.gender === g ? html`checked` : ''}> ${tr('rm.g.' + g)}</label>`)}
        ${s.contract.roomGender ? html`<p class="hint">${tr('sr.fromId')}</p>` : ''}</fieldset>`);
      return;
    }
    const p = s.plan;
    const places = (c) => p[c].reduce((a, v, i) => a + v * (i + 1), 0);
    const row = (c) => html`<tr><th scope="row">${tr('city.' + c)}</th>${p[c].map((v, i) => html`<td><input type="number" class="input" min="0" max="50" step="1" value="${v}" data-plan="${c}" data-beds="${i}" ${c === 'madinah' && p.same ? html`disabled` : ''} aria-label="${tr('city.' + c)}: ${count('rm.bedsN', i + 1)}"></td>`)}
      <td class="is-num" data-places="${c}">${num(places(c))}</td></tr>`;
    const need = s.trav.filter((x) => x.age !== 'infant').length;
    const short = ['makkah', 'madinah'].filter((c) => places(c) < need);
    render(box, html`<div class="cw-scroll"><table class="cw-grid bk-roomplan"><thead><tr><th></th>${[1, 2, 3, 4, 5, 6].map((n) => html`<th>${count('rm.bedsN', n)}</th>`)}<th class="is-num">${tr('bk.places')}</th></tr></thead>
      <tbody>${row('makkah')}${row('madinah')}</tbody></table></div>
      <label class="sx-check"><input type="checkbox" data-same ${p.same ? html`checked` : ''}> ${tr('bk.sameRooms')}</label>
      <p class="sx-neg" data-rooms-warn aria-live="polite">${short.length ? tr('bk.roomsShort').replace('{c}', short.map((c) => tr('city.' + c)).join(', ')) : ''}</p>`);
  };

  const drawSum = () => {
    const box = $('[data-sum]', main);
    if (!box) return;
    const c = s.contract, t = s.trip;
    const need = nightsNeeded();
    const blocked = !!(c && c.blocked);
    const short = c && c.nights && c.nights.total > 0 && t && need > c.nights.balance;
    $('[data-submit]', main).disabled = !(c && t) || blocked || short;
    render(box, c || t ? html`${c ? html`<b><bdi>${c.clientName}</bdi></b> <span class="sx-muted">(${tr('ct.col.no')} ${c.contractNo}${sep()}${count('bk.travelersN', s.trav.length)})</span>` : html`<span class="sx-muted">${tr('bk.pickContract')}</span>`}
      <span aria-hidden="true">→</span> ${t ? html`<b>${L(t.destination)}</b> <span class="sx-muted">${date(t.start)}</span>` : html`<span class="sx-muted">${tr('bk.pickTrip')}</span>`}
      ${c ? html`<span class="bk-sum-fees">${tr('bk.totalFees')}: <b data-sum-total>${money(total())}</b></span>` : ''}
      ${s.hotels.makkah.length || s.hotels.madinah.length ? html`<span class="sx-muted">${hotelsText(s.hotels)}</span>` : ''}
      ${c && c.owed && c.owed.any ? html`<span class="sx-neg">${tr(c.gift ? 'owe.shortGift' : 'owe.short')}</span>` : ''}
      ${c && !s.trav.every((x) => (x.name || '').trim()) ? html`<span class="sx-muted">${tr('bk.namesLaterNote')}</span>` : ''}
      ${blocked ? html`<span class="sx-neg">${tr('blk.cantBook')}</span>` : ''}
      ${t && need ? html`<span class="sx-muted">${tr('bk.nightsUse').replace('{n}', nights(need))}</span>` : ''}
      ${short ? html`<span class="sx-neg">${tr(c.nights.balance > 0 ? 'bk.nightsNotEnough' : 'bk.contractFinished').replace('{n}', num(c.nights.balance)).replace('{t}', num(need))}</span>` : ''}` : '');
  };

  // the fees in place (no redraw): each row, the total (which pops when it changes), the extra-nights box
  const fees = () => {
    $$('[data-row]', main).forEach((row) => { const x = s.trav[Number(row.dataset.row)]; if (x) $('[data-fee]', row).textContent = money(rowFee(x)); });
    const tot = $('[data-total]', main);
    if (tot && tot.textContent !== money(total())) { tot.textContent = money(total()); pop(tot); }
    const xn = $('.bk-xnights', main); if (xn) xn.hidden = !needsNights();
  };
  const readTrav = () => {
    $$('[data-row]', main).forEach((row) => {
      const x = s.trav[Number(row.dataset.row)];
      if (!x) return;
      x.name = $('[data-name]', row).value;
      x.age = $('[data-age]', row).value;
      x.brought = { passport: $('[data-brought="passport"]', row).checked, photo: $('[data-brought="photo"]', row).checked };
      $$('[data-x]', row).forEach((cb) => { x.x[cb.dataset.x] = cb.checked; });
    });
    const xn = $('[data-xnights]', main); if (xn) s.extraNights = Math.max(0, Math.min(60, parseInt(xn.value, 10) || 0));
  };
  const all = () => { drawContract(); drawTrav(); drawTrips(); drawRooms(); drawSum(); };

  let pickSeq = 0, tripSeq = 0;
  async function pick(no) {
    const my = ++pickSeq;
    let c;
    try { c = await api('/reservations/contract-info/' + encodeURIComponent(no)); }
    catch (e) { if (my === pickSeq) toast(errorText(e), 'error'); return; }
    if (!s.alive || my !== pickSeq) return; // another contract was chosen meanwhile
    s.contract = c;
    s.trav = Array.from({ length: s.contract.pax || 1 }, (_, i) => newTraveler(i === 0 ? s.contract.clientName || '' : ''));
    s.plan = null; s.gender = s.contract.roomGender || '';
    markExtra();
    all();
  }
  function setCount(n) {
    readTrav();
    n = Math.max(1, Math.min(maxTrav(), n));
    while (s.trav.length < n) s.trav.push(newTraveler());
    s.trav.length = n;
    markExtra();
    if (!s.plan || !s.plan.touched) s.plan = null; // suggest rooms again for the new number
    drawTrav(); drawTrips(); drawRooms(); drawSum();
    const last = $('[data-row]:last-child', main);
    if (last && !reduced() && window.gsap) gsap.from(last, { autoAlpha: 0, y: -6, duration: 0.25, clearProps: 'all' });
  }

  /* ---------- start ---------- */
  frame();
  render($('[data-contract]', main), html`<div class="sx-sk"><div class="sx-sk-row"><span class="sk" style="width:50%"></span></div></div>`);
  (async () => {
    try {
      const [trips] = await Promise.all([api('/schedule?staff=1'), loadCatalog().then((c) => { catalog = c; }), loadLists()]);
      const t0 = new Date().toLocaleDateString('en-CA');
      s.trips = (trips || []).filter((t) => t.start >= t0).sort((a, b) => a.start.localeCompare(b.start));
    } catch (e) { render(main, html`<div class="sx-page"><div class="sx-empty is-error">${icon('alert')}<p>${errorText(e)}</p></div></div>`); return; }
    if (!s.alive) return;
    render($('[data-hotels]', main), await hotelPicker(s.hotels));
    if (query.contract) await pick(query.contract); else all();
  })();

  /* ---------- what the employee does ---------- */
  const ac = new AbortController(), on = { signal: ac.signal };
  let qTimer = null;
  main.addEventListener('input', (e) => {
    const t = e.target;
    if (t.matches('[data-cq]')) {
      clearTimeout(qTimer);
      qTimer = setTimeout(async () => {
        const q = t.value.trim(), box = $('[data-results]', main), my = ++s.searchSeq;
        if (!q) { render(box, html`<p class="hint">${tr('bk.typeToSearch')}</p>`); return; }
        let d;
        try { d = await api('/contracts?' + new URLSearchParams({ q, limit: 12, sort: 'contractNo' })); } catch (x) { render(box, html`<p class="sx-neg">${errorText(x)}</p>`); return; }
        if (my !== s.searchSeq || !box.isConnected) return;
        render(box, d.rows.length ? html`${d.rows.map((r) => html`<button type="button" class="bk-opt" data-pick="${r.contractNo}"><span class="sx-photo" aria-hidden="true">${(r.clientName || '?').trim().charAt(0).toUpperCase()}</span>
          <span><bdi>${r.clientName || '—'}</bdi><br><small class="sx-muted sx-mono">${tr('ct.col.no')} ${r.contractNo}${r.phone ? html`${sep()}<span dir="ltr">${r.phone}</span>` : ''}</small></span>
          ${r.blocked ? html`<span class="sx-tag is-red">${tr('blk.badge')}</span>` : ''}${statusBadge(r.status)}</button>`)}` : html`<p class="hint">${tr('ct.noResults')}</p>`);
      }, 250);
      return;
    }
    if (t.matches('[data-name]')) { readTrav(); drawSum(); return; }
    if (t.matches('[data-xnights]')) { readTrav(); fees(); drawSum(); return; }
    if (t.matches('[data-plan]')) {
      const c = t.dataset.plan, i = Number(t.dataset.beds);
      s.plan[c][i] = Math.max(0, Math.min(50, parseInt(t.value, 10) || 0)); s.plan.touched = true;
      if (s.plan.same && c === 'makkah') { s.plan.madinah = [...s.plan.makkah]; const m = $(`[data-plan="madinah"][data-beds="${i}"]`, main); if (m) m.value = s.plan.madinah[i]; }
      ['makkah', 'madinah'].forEach((cc) => { const el = $(`[data-places="${cc}"]`, main); if (el) el.textContent = num(s.plan[cc].reduce((a, v, j) => a + v * (j + 1), 0)); });
      const need = s.trav.filter((x) => x.age !== 'infant').length;
      const short = ['makkah', 'madinah'].filter((cc) => s.plan[cc].reduce((a, v, j) => a + v * (j + 1), 0) < need);
      $('[data-rooms-warn]', main).textContent = short.length ? tr('bk.roomsShort').replace('{c}', short.map((cc) => tr('city.' + cc)).join(', ')) : '';
      drawSum();
    }
  }, on);
  main.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.matches('[data-all]')) { readTrav(); s.trav.forEach((x) => { x.x[t.dataset.all] = t.checked; }); $$(`[data-x="${CSS.escape(t.dataset.all)}"]`, main).forEach((cb) => { cb.checked = t.checked; }); fees(); drawSum(); return; }
    if (t.matches('[data-x], [data-age], [data-brought]')) {
      readTrav();
      tickable(gift()).forEach((it) => { const a = $(`[data-all="${CSS.escape(it.key)}"]`, main); if (a) a.checked = s.trav.length > 0 && s.trav.every((x) => x.x[it.key]); });
      fees(); if (t.matches('[data-age]')) { if (!s.plan || !s.plan.touched) { s.plan = null; drawRooms(); } } drawSum(); return;
    }
    if (t.name === 'trip') {
      s.trip = s.trips.find((x) => x._id === t.value) || null;
      $$('.bk-trip', main).forEach((l) => l.classList.toggle('is-on', l.contains(t)));
      const my = ++tripSeq;
      const cat = await loadCatalog(s.trip && s.trip._id); // a trip can have its own extras prices
      if (!s.alive || my !== tripSeq) return; // another trip was chosen meanwhile
      catalog = cat;
      if (s.contract) { readTrav(); drawTrav(); }
      drawSum(); return;
    }
    if (t.name === 'gender') { s.gender = t.value; drawRooms(); drawSum(); return; }
    if (t.matches('[data-same]')) { s.plan.same = t.checked; if (t.checked) s.plan.madinah = [...s.plan.makkah]; drawRooms(); drawSum(); return; }
    if (t.matches('[data-hcity]')) { s.hotels = readHotels($('[data-hotels]', main)); drawSum(); }
  }, on);
  main.addEventListener('click', (e) => {
    const t = e.target;
    const p = t.closest('[data-pick]'); if (p) { pick(p.dataset.pick); return; }
    if (t.closest('[data-change]')) { s.contract = null; s.trav = []; s.plan = null; all(); return; }
    const c = t.closest('[data-count]'); if (c) { setCount(s.trav.length + Number(c.dataset.count)); return; }
    const pq = t.closest('[data-preq]');
    if (pq) { e.preventDefault(); const trip = s.trips.find((x) => x._id === pq.dataset.preq) || {}; openPlaceRequest(trip, { kind: pq.dataset.preqKind, need: Number(pq.dataset.preqNeed) || 1, contractNo: pq.dataset.preqContract }); }
    if (t.closest('[data-again]')) {
      // a new booking from scratch: nothing from the one just made is kept
      Object.assign(s, { contract: null, trav: [], plan: null, trip: null, gender: '', hotels: { makkah: [], madinah: [] }, extraNights: 0, done: null });
      pickSeq++; tripSeq++;
      history.replaceState(null, '', '#/bookings/new');
      frame();
      loadCatalog().then((c) => { catalog = c; });
      hotelPicker(s.hotels).then((v) => { if (s.alive) { render($('[data-hotels]', main), v); all(); } });
    }
  }, on);
  main.addEventListener('submit', async (e) => {
    e.preventDefault();
    readTrav();
    const msg = $('[data-msg]', main);
    msg.textContent = ''; msg.className = 'form-msg';
    if (single() && !s.gender) { msg.textContent = tr('sr.needGender'); msg.className = 'form-msg is-error'; $('[data-rooms]', main).scrollIntoView({ block: 'center' }); return; }
    await busy($('[data-submit]', main), async () => {
      try {
        const no = s.contract.contractNo;
        const made = await api('/reservations/for-contract', { method: 'POST', body: {
          contractNo: no, scheduleId: s.trip._id, notes: $('#bkNotes', main).value.trim(), extraNights: needsNights() ? s.extraNights : 0, hotels: s.hotels,
          gender: single() ? s.gender : undefined,
          roomPlan: s.plan ? { makkah: s.plan.makkah, madinah: s.plan.same ? s.plan.makkah : s.plan.madinah } : undefined,
          travelers: s.trav.map((x) => ({ name: x.name.trim(), age: x.age, brought: x.brought, extras: Object.keys(x.x).filter((k) => x.x[k]) }))
        } });
        render(main, html`<div class="sx-page"><div class="bk-done"><span class="bk-check" aria-hidden="true">${icon('check')}</span><h1>${tr('bk.doneTitle')}</h1><p>${tr('bk.doneText')}</p>
          ${(made.warnings || []).length ? html`<p class="sx-neg">${tr('bk.nightsWent').replace('{n}', nights(made.nightsLeft))}</p>` : ''}
          <div class="sx-actions is-center"><a class="btn btn--primary" href="#/contracts/${encodeURIComponent(no)}">${tr('bk.backToContract')}</a><button type="button" class="btn btn--line" data-again>${tr('bk.another')}</button><a class="btn btn--line" href="#/bookings/mine">${tr('admin.tabReservations')}</a></div></div></div>`);
        if (!reduced() && window.gsap) gsap.from($('.bk-check', main), { scale: 0, rotation: -90, duration: 0.6, ease: 'back.out(2)' });
        window.dispatchEvent(new CustomEvent('sx:contract-changed'));
      } catch (x) {
        msg.textContent = errorText(x); msg.className = 'form-msg is-error'; msg.setAttribute('role', 'alert');
        if (x.data && typeof x.data.traveler === 'number') { const row = $(`[data-row="${x.data.traveler}"]`, main); if (row) { row.classList.add('is-error'); row.scrollIntoView({ block: 'center' }); } }
      }
    });
  }, on);
  const onLang = () => { if (!$('[data-bk-form]', main)) return; readTrav(); const notes = $('#bkNotes', main).value; frame(); $('#bkNotes', main).value = notes; hotelPicker(s.hotels).then((v) => { render($('[data-hotels]', main), v); all(); }); };
  window.addEventListener('ff:lang', onLang);
  return () => { s.alive = false; ac.abort(); clearTimeout(qTimer); window.removeEventListener('ff:lang', onLang); };
}
