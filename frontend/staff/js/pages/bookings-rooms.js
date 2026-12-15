// Rooms of a trip ("reserve"; staff-rebuild.md 5.3 item 13): shared rooms (one-person contracts, gift guests;
// men's / women's) and private rooms (a contract's own booking). Same requests and rules as
// frontend/staff/js/app.js@before-staff-switch 2043-2456 and 7805-7865.
import { html, render, $, $$ } from '../../../js/core/html.js';
import { api } from '../../../js/core/api.js';
import { tr, L } from '../../../js/core/i18n.js';
import { num, money, date, sep, rarr, count, plural } from '../../../js/core/format.js';
import { loadLists, options as listOptions } from '../../../js/core/lists.js';
import { icon } from '../../../js/ui/icons.js';
import { can } from '../core/perms.js';
import { loadCatalog, xName, hotelNamesOf, bookingXInfo } from '../core/booking-money.js';
import { hotelPicker, readHotels, hotelsText, owedAlert, bookingTag, preqButton, openPlaceRequest } from '../ui/booking-bits.js';
import { confirmBox } from '../ui/dialog.js';
import { busy, errorText, toast } from '../ui/feedback.js';
import { enterItems, flash } from '../motion/staff-motion.js';

export function mountRooms(box) {
  const s = { qSeq: 0, trips: [], trip: '', size: 4, rooms: [], priv: [], addFor: null, pick: null, results: [], searched: false, guest: false, moveFor: null, hotelEdit: null, catalog: [], alive: true, seq: 0 };
  const ac = new AbortController(), on = { signal: ac.signal };
  const tickable = (gift) => s.catalog.filter((x) => x.active && !x.auto && x.unit !== 'night' && (!gift || ['visa', 'visaOnly', 'ticket'].includes(x.key)));

  async function loadTrips() {
    let trips = [];
    try { trips = await api('/schedule?staff=1'); } catch (e) { trips = []; }
    trips.sort((a, b) => a.start.localeCompare(b.start));
    s.trips = trips;
    if (!trips.some((x) => x._id === s.trip)) s.trip = trips[0] ? trips[0]._id : '';
  }
  async function load({ quiet = false } = {}) {
    const my = ++s.seq, trip = s.trip;
    if (!trip) { draw(); return; }
    try {
      const d = await api('/rooms?trip=' + encodeURIComponent(trip));
      if (my !== s.seq || !s.alive || trip !== s.trip) return;
      s.size = d.size; s.rooms = d.rooms; s.priv = d.privateRooms || [];
    } catch (e) { if (my === s.seq && s.alive) render(box, html`<div class="sx-empty is-error">${icon('alert')}<p>${errorText(e)}</p></div>`); return; }
    await draw();
    if (!quiet) enterItems($$('.rm-room', box));
  }

  async function draw() {
    if (!s.alive) return;
    const trip = s.trips.find((x) => x._id === s.trip);
    const rooms = s.rooms, priv = s.priv;
    const people = rooms.reduce((a, r) => a + r.members.length, 0), places = rooms.reduce((a, r) => a + r.capacity, 0);
    const privCount = priv.reduce((a, b) => a + (b.rooms || 1), 0), usedShared = rooms.filter((r) => r.members.length).length;
    const g = (x) => rooms.filter((r) => r.gender === x).length;
    const hotelEditor = s.hotelEdit ? await hotelPicker(hotelNamesOf(rooms.find((r) => r._id === s.hotelEdit) || {})) : '';
    render(box, html`<div class="rm">
      <div class="rm-bar">
        <div class="field"><label for="rmTrip">${tr('pr.trip')}</label><select id="rmTrip" data-rm-trip>${s.trips.length ? s.trips.map((x) => html`<option value="${x._id}" ${x._id === s.trip ? html`selected` : ''}>${L(x.destination)}${sep()}${date(x.start)} ${rarr()} ${date(x.end)}${sep()}${count('rm.seatsLeft', x.seats)}</option>`) : html`<option value="">${tr('rm.noTrips')}</option>`}</select></div>
        <div class="rm-new"><div class="field"><label for="rmBeds">${tr('rm.beds')}</label><select id="rmBeds" data-rm-beds>${Array.from({ length: 10 }, (_, i) => i + 1).map((n) => html`<option value="${n}" ${n === s.size ? html`selected` : ''}>${count('rm.bedsN', n)}</option>`)}</select></div>
          <button type="button" class="btn btn--line" data-rm-new="men" ${s.trip ? '' : html`disabled`}>${tr('rm.newMen')}</button><button type="button" class="btn btn--line" data-rm-new="women" ${s.trip ? '' : html`disabled`}>${tr('rm.newWomen')}</button></div>
        ${can('prices') ? html`<form class="rm-size" data-rm-size><label for="rmSize">${tr('rm.sizeLabel')}</label><input id="rmSize" name="size" type="number" min="1" max="10" value="${s.size}"><button type="submit" class="btn btn--line">${tr('ct.save')}</button></form>` : ''}
      </div>
      <p class="hint">${tr('rm.hint').replace('{n}', num(s.size))}</p>
      ${trip && (trip.seats || 0) <= 0 ? html`<div class="cw-alert is-red">${icon('alert')} ${tr('preq.tripFull')} ${preqButton(trip._id, { kind: 'room', need: s.size })}</div>` : ''}
      ${rooms.length || priv.length ? html`<div class="rm-sum"><span><b>${num(privCount + usedShared)}</b> ${tr('rm.totalRooms')}</span><span><b>${num(privCount)}</b> ${tr('rm.privateShort')}</span>
        <span><b>${num(usedShared)}</b> ${tr('rm.sharedShort')}</span><span><b>${num(people)}</b> / ${num(places)} ${tr('rm.placesFilled')}</span>
        <span class="sx-tag is-blue">${tr('rm.g.men')} ${num(g('men'))}</span><span class="sx-tag is-red">${tr('rm.g.women')} ${num(g('women'))}</span>
        ${places - people ? html`<span class="sx-tag is-green">${count('rm.freeN', places - people)}</span>` : ''}</div>` : ''}
      ${!s.trip ? html`<p class="hint">${tr('rm.noTrips')}</p>` : html`<div class="rm-grid">${rooms.length ? rooms.map((r) => room(r, hotelEditor)) : html`<p class="hint">${tr('rm.none')}</p>`}</div>
      <h3 class="cw-sub-h">${tr('rm.privateTitle')} <span class="sx-muted">${tr('rm.privateHint')}</span></h3>
      ${priv.length ? html`<div class="rm-grid">${priv.map(privateRoom)}</div>` : html`<p class="hint">${tr('rm.noPrivate')}</p>`}`}
    </div>`);
  }

  function room(r, hotelEditor) {
    const full = r.members.length >= r.capacity;
    const slots = r.members.map((m) => html`<div class="rm-member">
      <a class="rm-name" href="#/contracts/${encodeURIComponent(m.contractNo)}"><bdi>${m.clientName || m.contractNo}</bdi> <small class="sx-muted sx-mono">${tr('ct.col.no')} ${num(m.contractNo)}</small></a>
      <span class="rm-extras">${m.age && m.age !== 'adult' ? html`<span class="sx-tag">${tr('age.' + m.age)}</span>` : ''}${(m.extras || []).map((k) => { const xi = bookingXInfo(null, k); return html`<span title="${xi.name}">${xi.icon}</span>`; })}</span>
      ${m.status ? bookingTag(m.status) : ''}${m.due ? html`<span class="sx-pill ${m.paid >= m.due ? 'is-green' : 'is-gold'}">${money(m.paid)} / ${money(m.due)}</span>` : ''}
      <button type="button" class="icon-btn" data-rm-move="${r._id}|${m.contractNo}" aria-label="${tr('rm.move')}: ${m.clientName || m.contractNo}" title="${tr('rm.move')}">${icon('sort')}</button>
      <button type="button" class="icon-btn" data-rm-remove="${r._id}|${m.contractNo}" aria-label="${tr('rm.remove')}: ${m.clientName || m.contractNo}" title="${tr('rm.remove')}">${icon('close')}</button>
      ${s.moveFor === r._id + '|' + m.contractNo ? moveBox(r, m) : ''}</div>`);
    for (let i = r.members.length; i < r.capacity; i++) {
      slots.push(i === r.members.length && s.addFor === r._id ? addBox(r)
        : html`<button type="button" class="rm-empty" data-rm-add="${r._id}" ${i !== r.members.length ? html`tabindex="-1"` : ''}>+ ${tr('rm.addClient')}</button>`);
    }
    const h = hotelNamesOf(r);
    return html`<article class="rm-room is-${r.gender} ${full ? 'is-full' : ''}" data-room="${r._id}">
      <div class="rm-head"><b>${tr('rm.room').replace('{n}', num(r.number))}</b><span class="sx-tag ${r.gender === 'women' ? 'is-red' : 'is-blue'}">${tr('rm.g.' + r.gender)}</span>
        <span class="rm-count">${num(r.members.length)} / ${num(r.capacity)}${full ? html`${sep()}${tr('rm.full')}` : ''}</span>
        <label class="rm-beds"><span class="sr-only">${tr('rm.beds')}</span><select data-rm-cap="${r._id}">${Array.from({ length: 10 }, (_, i) => i + 1).map((n) => html`<option value="${n}" ${n === r.capacity ? html`selected` : ''} ${n < r.members.length ? html`disabled` : ''}>${count('rm.bedsN', n)}</option>`)}</select></label>
        ${r.members.length ? '' : html`<button type="button" class="icon-btn" data-rm-del="${r._id}" aria-label="${tr('rm.deleteRoom')}" title="${tr('rm.deleteRoom')}">${icon('close')}</button>`}</div>
      ${s.hotelEdit === r._id ? html`<div class="rm-hotel-edit" data-rm-hotels="${r._id}">${hotelEditor}<div class="sx-actions"><button type="button" class="btn btn--line" data-rm-hotel-close>${tr('ct.cancelEdit')}</button><button type="button" class="btn btn--primary" data-rm-hotel-save="${r._id}">${tr('hn.save')}</button></div><p class="hint">${tr('hn.roomNote')}</p></div>`
        : html`<p class="rm-hotels sx-muted">${h.makkah.length || h.madinah.length ? hotelsText(h) : tr('hn.none')} <button type="button" class="btn btn--quiet" data-rm-hotel="${r._id}">${tr('hn.edit')}</button></p>`}
      <div class="rm-slots">${slots}</div><p class="form-msg" data-rm-msg></p></article>`;
  }

  function addBox(r) {
    const p = s.pick;
    if (s.guest) return html`<form class="rm-add rm-guest" data-rm-guest novalidate><b>${tr('gift.newTitle')}</b><p class="hint">${tr('gift.newHint')}</p>
      ${['name', 'phone', 'nationality', 'note'].map((k) => html`<div class="field"><label for="rg-${k}">${tr('gift.' + k)}</label><input id="rg-${k}" name="${k}" ${k === 'name' ? html`required maxlength="200"` : k === 'phone' ? html`dir="ltr" inputmode="tel" maxlength="20"` : html`maxlength="300"`}></div>`)}
      <div class="field rm-owner"><label for="rg-of">${tr('gift.ofSearch')}</label><input id="rg-of" name="giftOf" maxlength="40" autocomplete="off" data-gift-of><div class="rm-owner-list" data-owner-list></div><p class="hint" data-owner-chosen></p></div>
      <p class="form-msg" data-msg></p><div class="sx-actions"><button type="button" class="btn btn--line" data-rm-guest-close>${tr('ct.cancelEdit')}</button><button type="submit" class="btn btn--primary">${tr('gift.save')}</button></div></form>`;
    if (p) return html`<div class="rm-add rm-pick"><b><bdi>${p.clientName}</bdi></b> <small class="sx-muted sx-mono">${tr('ct.col.no')} ${num(p.contractNo)}${p.phone ? html`${sep()}<span dir="ltr">${p.phone}</span>` : ''}</small>
      ${owedAlert(p.owed, p.gift)}
      <div class="field"><label for="rpAge">${tr('bk.age')}</label><select id="rpAge" data-pick-age>${listOptions('age').map((o) => html`<option value="${o.value}">${o.label}</option>`)}</select></div>
      <fieldset class="rm-x"><legend class="sr-only">${tr('bk.fees')}</legend>${tickable(!!p.gift).map((it) => html`<label class="sx-check"><input type="checkbox" data-pick-x="${it.key}"> ${it.icon} ${xName(it)}${it.prices.adult ? html` <small>(${money(it.prices.adult)})</small>` : ''}</label>`)}</fieldset>
      <div class="sx-actions"><button type="button" class="btn btn--line" data-rm-other>${tr('rm.other')}</button><button type="button" class="btn btn--primary" data-rm-put="${r._id}">${tr('rm.addToRoom')}</button></div></div>`;
    return html`<div class="rm-add"><label class="sr-only" for="rmQ">${tr('rm.searchPh')}</label><input id="rmQ" type="search" class="input" placeholder="${tr('rm.searchPh')}" autocomplete="off" data-rm-q>
      <div class="rm-results" data-rm-results>${results()}</div>
      <button type="button" class="btn btn--quiet" data-rm-guest-open>${tr('gift.addBtn')}</button>
      <button type="button" class="btn btn--quiet" data-rm-add-close>${tr('ct.cancelEdit')}</button></div>`;
  }
  const results = () => html`${s.results.map((c, i) => html`<button type="button" class="bk-opt" data-rm-cand="${i}"><bdi>${c.clientName}</bdi> <small class="sx-muted sx-mono">${tr('ct.col.no')} ${num(c.contractNo)}${c.phone ? html`${sep()}<span dir="ltr">${c.phone}</span>` : ''}</small></button>`)}
    ${s.searched && !s.results.length ? html`<p class="hint">${tr('rm.noCandidates')}</p>` : ''}`;

  function moveBox(r, m) {
    const others = s.rooms.filter((o) => o._id !== r._id && o.gender === r.gender);
    if (!others.length) return html`<p class="hint rm-move">${tr('rm.noOther').replace('{g}', tr('rm.g.' + r.gender))}</p>`;
    const free = others.filter((o) => o.members.length < o.capacity), full = others.filter((o) => o.members.length >= o.capacity);
    return html`<div class="rm-move"><label for="rmMv">${tr('rm.moveTitle').replace('{name}', m.clientName || m.contractNo)}</label><select id="rmMv" data-rm-move-to>
      ${free.map((o) => html`<option value="${o._id}">${tr('rm.moveTo').replace('{n}', num(o.number)).replace('{f}', num(o.capacity - o.members.length))}</option>`)}
      ${full.length ? html`<optgroup label="${tr('rm.swapGroup')}">${full.flatMap((o) => o.members.map((x) => html`<option value="${o._id}|${x.contractNo}">${tr('rm.swapWith').replace('{name}', x.clientName || x.contractNo).replace('{n}', num(o.number))}</option>`))}</optgroup>` : ''}</select>
      <div class="sx-actions"><button type="button" class="btn btn--line" data-rm-move="${r._id}|${m.contractNo}">${tr('ct.cancelEdit')}</button><button type="button" class="btn btn--primary" data-rm-move-go="${r._id}|${m.contractNo}">${tr('rm.doMove')}</button></div></div>`;
  }

  function privateRoom(b) {
    const lines = ['makkah', 'madinah'].map((c) => { const a = b.roomPlan && b.roomPlan[c]; if (!a || !a.some((n) => n > 0)) return '';
      return html`<span>${tr('city.' + c)}: ${a.map((n, i) => (n ? tr('rm.planLine').replace('{n}', num(n)).replace('{b}', num(i + 1)) : '')).filter(Boolean).join(sep())}</span>`; }).filter(Boolean);
    const h = hotelNamesOf(b);
    return html`<article class="rm-room is-private"><div class="rm-head"><span class="sx-tag is-ink">${tr('rm.privateLabel')}</span><b>${count('rm.roomsN', b.rooms || 1)}</b>${bookingTag(b.status)}<span class="rm-count">${count('rm.travN', b.seats)}</span></div>
      <a class="rm-name" href="#/contracts/${encodeURIComponent(b.contractNo)}"><bdi>${b.clientName}</bdi> <small class="sx-muted sx-mono">${tr('ct.col.no')} ${num(b.contractNo)}</small></a>
      ${b.travelers.length ? html`<p class="bk-names">${b.travelers.map((x, i) => html`${i ? sep() : ''}<bdi>${x.name || '—'}</bdi>${x.age && x.age !== 'adult' ? html` <small>(${tr('age.' + x.age)})</small>` : ''}`)}</p>` : ''}
      <p class="rm-plan">${lines.length ? lines.map((l, i) => html`${i ? html`<br>` : ''}${l}`) : tr('rm.noPlan')}</p>
      ${h.makkah.length || h.madinah.length ? html`<p class="sx-muted">${hotelsText(h)}</p>` : ''}</article>`;
  }

  /* ---------- actions ---------- */
  const fail = (card, x) => { const m = card && $('[data-rm-msg]', card); if (m) { m.textContent = errorText(x); m.className = 'form-msg is-error'; } else toast(errorText(x), 'error'); };
  const roomOf = (el) => el.closest('[data-room]');
  let qTimer = null, oTimer = null, oSeq = 0, owners = [];
  box.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.matches('[data-rm-trip]')) { s.trip = t.value; s.addFor = null; s.pick = null; s.moveFor = null; s.catalog = await loadCatalog(s.trip); load(); return; }
    const cap = t.closest('[data-rm-cap]');
    if (cap) { await busy(cap, async () => { try { await api('/rooms/' + encodeURIComponent(cap.dataset.rmCap), { method: 'PATCH', body: { beds: Number(cap.value) } }); } catch (x) { fail(roomOf(cap), x); } }); load({ quiet: true }); }
  }, on);
  box.addEventListener('input', (e) => {
    const t = e.target;
    if (t.matches('[data-rm-q]')) {
      clearTimeout(qTimer);
      qTimer = setTimeout(async () => {
        const q = t.value.trim();
        if (q.length < 2) { s.results = []; s.searched = false; }
        else {
          const my = ++s.qSeq, trip = s.trip;
          let res = [];
          try { res = await api(`/rooms/candidates?trip=${encodeURIComponent(trip)}&q=${encodeURIComponent(q)}`); } catch (x) { res = []; }
          if (!s.alive || my !== s.qSeq || trip !== s.trip) return; // an older search, another trip, or the tab closed
          s.results = res; s.searched = true;
        }
        const rb = $('[data-rm-results]', box); if (rb) render(rb, results()); // only the results: the box keeps its text and focus
      }, 300);
      return;
    }
    if (t.matches('[data-gift-of]')) {
      const list = $('[data-owner-list]', box), chosen = $('[data-owner-chosen]', box);
      chosen.textContent = ''; delete t.dataset.chosen;
      clearTimeout(oTimer);
      const q = t.value.trim();
      if (!q) { render(list, ''); return; }
      oTimer = setTimeout(async () => {
        const my = ++oSeq;
        let rows = [];
        try { rows = await api('/rooms/gift-owners?q=' + encodeURIComponent(q)); } catch (x) { render(list, html`<p class="sx-neg">${errorText(x)}</p>`); return; }
        if (my !== oSeq) return;
        owners = rows;
        render(list, rows.length ? html`${rows.map((r, i) => { const full = r.used >= r.allowed;
          return html`<button type="button" class="bk-opt" data-owner="${i}" ${full ? html`disabled` : ''}><span class="sx-mono">${num(r.contractNo)}</span> <bdi>${r.clientName}</bdi>${r.phone ? html` <span dir="ltr" class="sx-muted">${r.phone}</span>` : ''}
            <span class="sx-tag ${full ? 'is-red' : 'is-gold'}">${full ? tr(r.allowed ? 'gift.allUsed' : 'gift.none') : plural('gift.usedOf', r.allowed).replace('{u}', num(r.used)).replace('{n}', num(r.allowed))}</span></button>`; })}` : html`<p class="hint">${tr('gift.noMatch')}</p>`);
      }, 250);
    }
  }, on);
  box.addEventListener('click', async (e) => {
    const t = e.target;
    const nw = t.closest('[data-rm-new]');
    if (nw) {
      await busy(nw, async () => {
        try {
          const r = await api('/rooms', { method: 'POST', body: { scheduleId: s.trip, gender: nw.dataset.rmNew, beds: Number($('[data-rm-beds]', box).value) || undefined } });
          s.hotelEdit = r._id; s.addFor = r._id; s.pick = null; s.results = []; s.searched = false; s.guest = false; // type the room's hotels right away
          await load({ quiet: true });
          const el = $(`[data-room="${CSS.escape(r._id)}"]`, box); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); flash(el); }
        } catch (x) { toast(errorText(x), 'error'); }
      });
      return;
    }
    const add = t.closest('[data-rm-add]'); if (add) { s.addFor = add.dataset.rmAdd; s.pick = null; s.results = []; s.searched = false; s.guest = false; await draw(); $('[data-rm-q]', box)?.focus(); return; }
    if (t.closest('[data-rm-add-close]')) { s.addFor = null; s.pick = null; s.guest = false; draw(); return; }
    const cand = t.closest('[data-rm-cand]');
    if (cand) {
      const p = s.pick = s.results[Number(cand.dataset.rmCand)];
      await draw();
      try { const info = await api('/reservations/contract-info/' + encodeURIComponent(p.contractNo)); p.owed = info.owed; } catch (x) { return; }
      if (s.pick === p && p.owed && p.owed.any) draw();
      return;
    }
    if (t.closest('[data-rm-other]')) { s.pick = null; await draw(); $('[data-rm-q]', box)?.focus(); return; }
    const put = t.closest('[data-rm-put]');
    if (put) {
      const card = roomOf(put);
      await busy(put, async () => {
        try {
          await api(`/rooms/${encodeURIComponent(put.dataset.rmPut)}/members`, { method: 'POST', body: { contractNo: s.pick.contractNo, age: $('[data-pick-age]', card).value, extras: $$('[data-pick-x]:checked', card).map((i) => i.dataset.pickX) } });
          const r = s.rooms.find((x) => x._id === put.dataset.rmPut);
          if (!r || r.members.length + 1 >= r.capacity) s.addFor = null; // keep adding to the same room until it's full
          s.pick = null; s.results = []; s.searched = false;
          await loadTrips(); await load({ quiet: true });
          $('[data-rm-q]', box)?.focus();
        } catch (x) { fail(card, x); }
      });
      return;
    }
    const rm = t.closest('[data-rm-remove]');
    if (rm) {
      if (!(await confirmBox({ title: tr('rm.remove'), text: tr('rm.removeConfirm'), danger: true, ok: tr('rm.remove') }))) return;
      const [rid, no] = rm.dataset.rmRemove.split('|');
      if (!rm.isConnected) return;
      await busy(rm, async () => { try { await api(`/rooms/${encodeURIComponent(rid)}/members/${encodeURIComponent(no)}`, { method: 'DELETE' }); await loadTrips(); load({ quiet: true }); } catch (x) { toast(errorText(x), 'error'); } });
      return;
    }
    const mv = t.closest('[data-rm-move]'); if (mv) { s.moveFor = s.moveFor === mv.dataset.rmMove ? null : mv.dataset.rmMove; draw(); return; }
    const go = t.closest('[data-rm-move-go]');
    if (go) {
      const [rid, no] = go.dataset.rmMoveGo.split('|');
      const [toRoom, swapWith] = $('[data-rm-move-to]', go.closest('.rm-move')).value.split('|');
      await busy(go, async () => { try { await api(`/rooms/${encodeURIComponent(rid)}/members/${encodeURIComponent(no)}/move`, { method: 'POST', body: { toRoom, swapWith: swapWith || undefined } }); s.moveFor = null; load({ quiet: true }); } catch (x) { fail(roomOf(go), x); } });
      return;
    }
    const del = t.closest('[data-rm-del]'); if (del) { await busy(del, async () => { try { await api('/rooms/' + encodeURIComponent(del.dataset.rmDel), { method: 'DELETE' }); load({ quiet: true }); } catch (x) { fail(roomOf(del), x); } }); return; }
    const he = t.closest('[data-rm-hotel]'); if (he) { s.hotelEdit = he.dataset.rmHotel; draw(); return; }
    if (t.closest('[data-rm-hotel-close]')) { s.hotelEdit = null; draw(); return; }
    const hs = t.closest('[data-rm-hotel-save]');
    if (hs) { await busy(hs, async () => { try { await api('/rooms/' + encodeURIComponent(hs.dataset.rmHotelSave), { method: 'PATCH', body: { hotels: readHotels($(`[data-rm-hotels="${CSS.escape(hs.dataset.rmHotelSave)}"]`, box)) } }); s.hotelEdit = null; load({ quiet: true }); } catch (x) { fail(roomOf(hs), x); } }); return; }
    if (t.closest('[data-rm-guest-open]')) { s.guest = true; await draw(); $('[data-rm-guest] [name="name"]', box)?.focus(); return; }
    if (t.closest('[data-rm-guest-close]')) { s.guest = false; await draw(); $('[data-rm-q]', box)?.focus(); return; }
    const ow = t.closest('[data-owner]');
    if (ow) {
      const r = owners[Number(ow.dataset.owner)]; if (!r) return;
      const input = $('[data-gift-of]', box); input.value = r.contractNo; input.dataset.chosen = r.contractNo;
      render($('[data-owner-list]', box), '');
      $('[data-owner-chosen]', box).textContent = `✓ ${r.contractNo}${sep()}${r.clientName}${sep()}${tr('gift.afterThis').replace('{u}', num(r.used + 1)).replace('{n}', num(r.allowed))}`;
      return;
    }
    const pq = t.closest('[data-preq]');
    if (pq) { const trip = s.trips.find((x) => x._id === pq.dataset.preq) || {}; openPlaceRequest(trip, { kind: pq.dataset.preqKind, need: Number(pq.dataset.preqNeed) || 1 }); }
  }, on);
  box.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    if (f.matches('[data-rm-size]')) { await busy($('button', f), async () => { try { await api('/rooms/settings', { method: 'PUT', body: { size: Number(f.size.value) } }); toast(tr('sx.ct.saved')); load({ quiet: true }); } catch (x) { toast(errorText(x), 'error'); } }); return; }
    if (f.matches('[data-rm-guest]')) {
      if (!f.reportValidity()) return;
      await busy($('button[type="submit"]', f), async () => {
        try {
          const guest = await api('/rooms/guests', { method: 'POST', body: { name: f.name.value.trim(), phone: f.phone.value.trim(), nationality: f.nationality.value.trim(), note: f.note.value.trim(), giftOf: f.giftOf.value.trim() } });
          s.guest = false; s.pick = guest; draw(); // a gift guest (GIFT-000n), picked for this room right away
        } catch (x) { const m = $('[data-msg]', f); m.textContent = errorText(x); m.className = 'form-msg is-error'; }
      });
    }
  }, on);

  (async () => {
    render(box, html`<div class="sx-sk">${[1, 2, 3].map(() => html`<div class="sx-sk-row"><span class="sk" style="width:40%"></span><span class="sk" style="width:20%"></span></div>`)}</div>`);
    await Promise.all([loadTrips(), loadLists()]);
    s.catalog = await loadCatalog(s.trip);
    load();
  })();
  const onLang = () => draw();
  window.addEventListener('ff:lang', onLang);
  return () => { s.alive = false; ac.abort(); clearTimeout(qTimer); clearTimeout(oTimer); window.removeEventListener('ff:lang', onLang); };
}
