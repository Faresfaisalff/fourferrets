// Trips ("schedule"; staff-rebuild.md 5.4 item 16): every departure (upcoming first, then departed), add / edit /
// delete a trip with its photos, and the requests for more places on full trips. #/trips, #/trips/place-requests.
// Same requests and rules as frontend/staff/js/app.js@before-staff-switch 1614-1752, 5240-5378, 7935-7973.
import { html, raw, render, $, $$ } from '../../../js/core/html.js';
import { api, uploadUrl } from '../../../js/core/api.js';
import { tr, L } from '../../../js/core/i18n.js';
import { num, date, hijri, sep, rarr, count, nights, today } from '../../../js/core/format.js';
import { icon } from '../../../js/ui/icons.js';
import { can } from '../core/perms.js';
import { preqWhat } from '../ui/booking-bits.js';
import { openDialog, confirmBox } from '../ui/dialog.js';
import { busy, errorText, toast, showError, loadError } from '../ui/feedback.js';
import { enterSection, enterItems, flash } from '../motion/staff-motion.js';
import { PROGRAM_RULES, PROGRAM_REPS } from '../ui/print.js';

export const stay = true;
const photoUrl = (file) => uploadUrl('trips', file);
const facts = (t) => [t.tripNights ? nights(t.tripNights) : '', t.tripNo ? `#${t.tripNo}` : '', t.airline || '',
  ...['makkah', 'madinah'].map((c) => (t[c] && t[c].nights ? `${tr('city.' + c)} (${num(t[c].nights)})` : ''))].filter(Boolean).join(sep());

let main = null, ac = null, trips = [], seq = 0;

export function mount(el, { params }) {
  main = el; ac = new AbortController();
  render(main, html`<div class="sx-page"><header class="sx-head"><h1>${tr('admin.tabSchedule')}</h1>
    <div class="sx-head-actions"><button type="button" class="btn btn--primary" data-trip-new>${tr('admin.addDeparture')}</button></div></header>
    <section class="sx-block" id="placeRequests" data-preqs></section>
    <section class="sx-block"><h2 class="sx-h2">${tr('sx.tr.departures')}</h2><div data-trips></div></section></div>`);
  enterSection(main);
  load(); loadRequests().then(() => { if (params.sub === 'place-requests') scrollReq(); });
  wire();
  const onLang = () => { drawTrips(); loadRequests(); };
  window.addEventListener('ff:lang', onLang);
  return () => { ac.abort(); window.removeEventListener('ff:lang', onLang); };
}
export function update({ params }) { if (params.sub === 'place-requests') scrollReq(); }
const scrollReq = () => { const b = $('#placeRequests', main); if (b) { b.scrollIntoView({ behavior: 'smooth', block: 'start' }); flash(b); } };

async function load() {
  const my = ++seq;
  const box = $('[data-trips]', main);
  if (!trips.length) render(box, html`<div class="sx-sk">${[1, 2, 3].map(() => html`<div class="sx-sk-row"><span class="sk" style="width:40%"></span></div>`)}</div>`);
  try { const d = await api('/schedule?all=1'); if (my !== seq) return; trips = d || []; } catch (e) { if (my === seq) render(box, loadError(e)); return; }
  drawTrips();
  enterItems($$('[data-key]', box));
}
function drawTrips() {
  const box = main && $('[data-trips]', main);
  if (!box) return;
  const t0 = today();
  const up = trips.filter((s) => s.start >= t0).sort((a, b) => a.start.localeCompare(b.start));
  const gone = trips.filter((s) => s.start < t0).sort((a, b) => b.start.localeCompare(a.start));
  render(box, trips.length ? html`<div class="tr-list">${up.concat(gone).map((s) => html`<article class="tr-card ${s.start < t0 ? 'is-gone' : ''}" data-key="${s._id}">
      ${(s.photos || []).length ? html`<img class="tr-cover" src="${photoUrl(s.photos[0].file)}" alt="" loading="lazy">` : html`<span class="tr-cover is-empty" aria-hidden="true">${icon('plane')}</span>`}
      <div class="tr-body"><b>${L(s.destination)}</b>${s.tripNo ? html` <span class="sx-mono sx-muted" dir="ltr">#${s.tripNo}</span>` : ''}
        <p>${date(s.start)} ${rarr()} ${date(s.end)} <span class="sx-muted">(${hijri(s.start)} ${rarr()} ${hijri(s.end)})</span></p>
        <p class="sx-muted">${facts(s)}</p>
        <p><span class="sx-tag ${(s.seats || 0) <= 0 ? 'is-red' : 'is-green'}">${(s.seats || 0) <= 0 ? tr('dash.soldOut') : `${num(s.seats)} ${tr('admin.seatsLeftLabel')}`}</span>
          ${s.start < t0 ? html` <span class="sx-tag">${tr('admin.departed')}</span>` : ''}${(s.photos || []).length ? html` <span class="sx-tag">${count('ph.count', s.photos.length)}</span>` : ''}</p></div>
      <div class="tr-acts"><button type="button" class="btn btn--line" data-trip-edit="${s._id}">${tr('admin.edit')}</button><button type="button" class="btn btn--line" data-trip-program="${s._id}">${tr('tp.program')}</button><button type="button" class="btn btn--quiet" data-trip-del="${s._id}">${tr('admin.remove')}</button></div></article>`)}</div>`
    : html`<div class="sx-empty">${icon('calendar')}<p>${tr('admin.noDepartures')}</p></div>`);
}

/* ---------- requests for more places on full trips ---------- */
async function loadRequests() {
  const box = main && $('[data-preqs]', main);
  if (!box) return;
  let list = [];
  try { list = await api('/place-requests'); } catch (e) { render(box, loadError(e)); return; }
  render(box, html`<h2 class="sx-h2">${tr('preq.adminTitle')} ${list.length ? html`<span class="sx-badge">${num(list.length)}</span>` : ''}</h2>
    ${list.length ? list.map((r) => html`<article class="bk-card bk-decide" data-key="${r._id}">
      <div><b>${r.destination}</b> <span class="sx-muted">${date(r.start)}${sep()}${count('preq.leftN', Math.max(0, r.seatsLeft || 0))}</span>
        <p class="tr-what">${preqWhat(r)}</p>
        <p class="sx-muted">${tr('preq.by').replace('{u}', '@' + r.requestedBy)}${sep()}${date((r.createdAt || '').slice(0, 10))}${r.contractNo ? html`${sep()}<a class="sx-mono" href="#/contracts/${encodeURIComponent(r.contractNo)}">${tr('ct.col.no')} ${r.contractNo}</a>` : ''}${r.clientName ? html`${sep()}<bdi>${r.clientName}</bdi>` : ''}</p>
        ${r.note ? html`<p class="bk-note" dir="auto">${r.note}</p>` : ''}</div>
      <form class="cw-form" data-preq-answer="${r._id}" novalidate><div class="field"><label for="pa-${r._id}">${tr('preq.addSeats')}</label><input id="pa-${r._id}" class="input" name="seats" type="number" min="1" max="100" value="${r.places}"></div>
        <p class="form-msg cw-wide" data-msg></p><div class="sx-actions cw-wide"><button type="button" class="btn btn--line" data-preq-go="decline">${tr('aw.decline')}</button><button type="button" class="btn btn--primary" data-preq-go="approve">${tr(r.kind === 'room' ? 'preq.approveRoom' : 'preq.approve')}</button></div></form></article>`)
      : html`<p class="hint">${tr('preq.none')}</p>`}`);
}

/* ---------- the trip form (a window) ---------- */
function tripForm(s) {
  const d = s ? s.destination || {} : {}, ds = s ? s.description || {} : {};
  const f = (id, label, attrs = '', val = '') => html`<div class="field"><label for="tf-${id}">${label}</label><input id="tf-${id}" class="input" name="${id}" value="${val ?? ''}" ${attrs ? raw(attrs) : ''}></div>`;
  return html`<form class="cw-form tr-form" data-trip-form novalidate>
    ${f('dest', tr('sc.destEn'), 'required maxlength="120"', d.en || d.ar)}${f('destAr', tr('sc.destAr'), 'dir="rtl" maxlength="120"', d.ar && d.ar !== d.en ? d.ar : '')}
    ${f('desc', tr('sc.descEn'), 'maxlength="300"', ds.en || ds.ar)}${f('descAr', tr('sc.descAr'), 'dir="rtl" maxlength="300"', ds.ar && ds.ar !== ds.en ? ds.ar : '')}
    ${f('start', tr('admin.departDate'), 'type="date" required', s && s.start)}
    <div class="field"><label for="tf-nights">${tr('sc.tripLength')}</label><select id="tf-nights" name="nights" required><option value="">${tr('sc.pickLength')}</option>
      ${[9, 18].map((n) => html`<option value="${n}" ${s && Number(s.tripNights) === n ? html`selected` : ''}>${tr('sc.nights' + n)}</option>`)}</select></div>
    ${f('end', tr('admin.returnDate'), 'type="date" readonly tabindex="-1"', s && s.end)}
    ${f('seats', tr('admin.seatsLeft'), 'type="number" min="0"', s ? s.seats || 0 : 10)}
    <p class="hint cw-wide" data-hijri></p>
    ${f('tripNo', tr('sc.tripNo'), 'maxlength="30"', s && s.tripNo)}${f('airline', tr('sc.airline'), 'maxlength="60" list="tfAir"', s && s.airline)}
    <datalist id="tfAir"><option value="EgyptAir"></option><option value="Saudia"></option><option value="Flynas"></option><option value="Nile Air"></option></datalist>
    ${f('level', tr('sc.level'), 'type="number" min="0" max="7" step="1"', s && s.hotelsLevel)}
    <div class="field cw-wide"><label for="tf-flight">${tr('sc.flight')}</label><input id="tf-flight" class="input" name="flight" maxlength="200" value="${(s && s.flight) || ''}"></div>
    ${['makkah', 'madinah'].map((c) => html`<fieldset class="tr-city"><legend>${tr('city.' + c)}</legend>
      ${f(c + 'Nights', tr('sc.nights'), 'type="number" min="0" max="60"', s && s[c] && s[c].nights)}${f(c + 'From', tr('sc.checkIn'), 'type="date"', s && s[c] && s[c].from)}</fieldset>`)}
    <div class="cw-wide"><span class="cw-label">${tr('ph.title')}</span><div data-photos>${photos(s)}</div></div>
    <p class="form-msg cw-wide" data-msg></p>
    <div class="sx-actions cw-wide"><button type="button" class="btn btn--line" data-dlg-close>${tr('ct.cancelEdit')}</button><button type="submit" class="btn btn--primary">${tr(s ? 'admin.saveDeparture' : 'admin.addToSchedule')}</button></div></form>`;
}
const photos = (s) => (!s ? html`<p class="hint">${tr('ph.saveFirst')}</p>`
  : html`<div class="tr-photos">${(s.photos || []).map((p) => html`<figure><img src="${photoUrl(p.file)}" alt="${p.caption || ''}" loading="lazy">${p.caption ? html`<figcaption dir="auto">${p.caption}</figcaption>` : ''}
      <button type="button" class="icon-btn" data-photo-del="${p._id}" aria-label="${tr('admin.remove')}">${icon('close')}</button></figure>`)}</div>
    ${(s.photos || []).length < 20 ? html`<div class="tr-photo-add"><label class="btn btn--line">${tr('ph.add')}<input type="file" accept="image/jpeg,image/png,image/webp" multiple data-photo-add class="sr-only"></label>
      <label class="sr-only" for="tfCap">${tr('ph.captionPh')}</label><input id="tfCap" class="input" maxlength="120" placeholder="${tr('ph.captionPh')}" data-photo-cap></div>` : ''}
    <p class="form-msg" data-photo-msg aria-live="polite"></p>`);

function openTrip(s) {
  let trip = s ? JSON.parse(JSON.stringify(s)) : null;
  const d = openDialog({ title: tr(s ? 'admin.editDeparture' : 'admin.addDeparture'), wide: true, body: tripForm(trip) });
  const f = $('[data-trip-form]', d.el);
  const ends = () => {
    const st = f.start.value, n = Number(f.nights.value);
    if (st && (n === 9 || n === 18)) { const x = new Date(st + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); f.end.value = x.toISOString().slice(0, 10); } else f.end.value = '';
    $('[data-hijri]', f).textContent = [st ? hijri(st) : '', f.end.value ? hijri(f.end.value) : ''].filter(Boolean).join(` ${rarr()} `);
  };
  ends();
  f.addEventListener('input', (e) => { if (['start', 'nights'].includes(e.target.name)) ends(); });
  f.addEventListener('change', async (e) => {
    if (e.target.name === 'nights') ends();
    if (!e.target.matches('[data-photo-add]') || !trip) return;
    const files = [...(e.target.files || [])], msg = $('[data-photo-msg]', f), cap = ($('[data-photo-cap]', f) || {}).value || '';
    let last = null;
    for (let k = 0; k < files.length; k++) {
      msg.textContent = tr('ph.uploading').replace('{i}', num(k + 1)).replace('{n}', num(files.length)); msg.className = 'form-msg';
      const fd = new FormData(); fd.append('file', files[k]); if (cap) fd.append('caption', cap);
      try { last = await api('/schedule/' + encodeURIComponent(trip._id) + '/photos', { method: 'POST', body: fd }); }
      catch (x) { msg.textContent = `${files[k].name}: ${errorText(x)}`; msg.className = 'form-msg is-error'; break; }
    }
    if (last) { trip = last; render($('[data-photos]', f), photos(trip)); load(); }
  });
  f.addEventListener('click', async (e) => {
    const del = e.target.closest('[data-photo-del]');
    if (!del || !trip) return;
    if (!(await confirmBox({ title: tr('admin.remove'), text: tr('ph.deleteConfirm'), danger: true, ok: tr('admin.remove') }))) return;
    try { trip = await api(`/schedule/${encodeURIComponent(trip._id)}/photos/${encodeURIComponent(del.dataset.photoDel)}`, { method: 'DELETE' }); render($('[data-photos]', f), photos(trip)); load(); } catch (x) { toast(errorText(x), 'error'); }
  });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!f.reportValidity()) return;
    const v = (n) => f.elements[n].value.trim();
    const body = { destination: { en: v('dest'), ar: v('destAr') || v('dest') }, description: { en: v('desc'), ar: v('descAr') || v('desc') }, // Arabic left empty = same as English
      start: v('start'), end: v('end'), seats: Number(v('seats') || 0), tripNo: v('tripNo'), airline: v('airline'), flight: v('flight'), hotelsLevel: v('level'),
      makkah: { nights: v('makkahNights'), from: v('makkahFrom') }, madinah: { nights: v('madinahNights'), from: v('madinahFrom') }, nights: v('nights') };
    // editing: the seats shown when the form opened, so the server applies only the change (seats booked meanwhile stay booked)
    if (s) body.seatsWas = s.seats || 0;
    await busy($('button[type="submit"]', f), async () => {
      try {
        const saved = await api('/schedule' + (s ? '/' + encodeURIComponent(s._id) : ''), { method: s ? 'PUT' : 'POST', body });
        toast(tr('sx.ct.saved'));
        if (!s && saved && saved._id) { d.close(); await load(); openTrip(trips.find((x) => x._id === saved._id) || saved); return; } // new trip: add its photos now
        d.close(); load();
      } catch (x) { showError(f, x); }
    });
  });
}

/* ---------- the printed trip program: same for every client on the trip (printed from each booking) ---------- */
function openProgram(s) {
  const p = s.program || {};
  const reps = [...((p.reps || []).length ? p.reps : PROGRAM_REPS), {}, {}, {}, {}].slice(0, 4);
  const d = openDialog({ title: `${tr('tp.program')}${sep()}${L(s.destination)} ${date(s.start)}`, wide: true, body: html`<form class="cw-form" data-program-form novalidate>
    <p class="hint cw-wide">${tr('tp.hint')}</p>
    <div class="field cw-wide"><label for="tpRules">${tr('tp.rules')}</label><textarea id="tpRules" name="rules" rows="8" dir="rtl" lang="ar">${((p.rules || []).length ? p.rules : PROGRAM_RULES).join('\n')}</textarea></div>
    ${reps.map((r, i) => html`<div class="field"><label for="tpRn${i}">${tr('tp.repName').replace('{n}', num(i + 1))}</label><input id="tpRn${i}" class="input" name="rn${i}" maxlength="60" dir="auto" value="${r.name || ''}"></div>
      <div class="field"><label for="tpRp${i}">${tr('tp.repPhone').replace('{n}', num(i + 1))}</label><input id="tpRp${i}" class="input" name="rp${i}" maxlength="30" dir="ltr" inputmode="tel" value="${r.phone || ''}"></div>`)}
    <div class="field cw-wide"><label for="tpNotes">${tr('tp.notes')}</label><textarea id="tpNotes" name="notes" rows="2" maxlength="500" dir="auto">${p.notes || ''}</textarea></div>
    <p class="form-msg cw-wide" data-msg></p>
    <div class="sx-actions cw-wide"><button type="button" class="btn btn--line" data-dlg-close>${tr('ct.cancelEdit')}</button><button type="submit" class="btn btn--primary">${tr('tp.save')}</button></div></form>` });
  const f = $('[data-program-form]', d.el);
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = { rules: f.rules.value.split('\n').map((x) => x.trim()).filter(Boolean), notes: f.notes.value,
      reps: [0, 1, 2, 3].map((i) => ({ name: f['rn' + i].value, phone: f['rp' + i].value })) };
    await busy($('button[type="submit"]', f), async () => {
      try { await api(`/schedule/${encodeURIComponent(s._id)}/program`, { method: 'PUT', body }); toast(tr('sx.ct.saved')); d.close(); load(); } catch (x) { showError(f, x); }
    });
  });
}

function wire() {
  const on = { signal: ac.signal };
  main.addEventListener('click', async (e) => {
    const t = e.target;
    if (t.closest('[data-trip-new]')) { openTrip(null); return; }
    const pg = t.closest('[data-trip-program]'); if (pg) { openProgram(trips.find((x) => x._id === pg.dataset.tripProgram)); return; }
    const ed = t.closest('[data-trip-edit]'); if (ed) { openTrip(trips.find((x) => x._id === ed.dataset.tripEdit)); return; }
    const del = t.closest('[data-trip-del]');
    if (del) {
      const s = trips.find((x) => x._id === del.dataset.tripDel);
      if (!(await confirmBox({ title: tr('admin.remove'), text: tr('sx.tr.deleteConfirm').replace('{t}', s ? `${L(s.destination)} ${date(s.start)}` : ''), danger: true, ok: tr('admin.remove') }))) return;
      await busy(del, async () => { try { await api('/schedule/' + encodeURIComponent(del.dataset.tripDel), { method: 'DELETE' }); toast(tr('sx.tr.deleted')); load(); } catch (x) { toast(errorText(x), 'error'); } });
      return;
    }
    const go = t.closest('[data-preq-go]');
    if (go) {
      const f = go.closest('form'), id = f.dataset.preqAnswer, action = go.dataset.preqGo;
      let reply = '';
      if (action === 'decline') { reply = await confirmBox({ title: tr('aw.decline'), text: tr('preq.declineAsk'), reason: true, danger: true, ok: tr('aw.decline') }); if (reply === null) return; }
      if (!f.isConnected || !go.isConnected) return; // the list changed while the question was open
      await busy(go, async () => {
        try { await api('/place-requests/' + encodeURIComponent(id), { method: 'PATCH', body: { action, seats: Number(f.seats.value), reply } }); toast(tr(action === 'approve' ? 'sx.tr.placesAdded' : 'sx.tr.declined'));
          loadRequests(); load(); import('../ui/bell.js').then((b) => b.refresh()); }
        catch (x) { const m = $('[data-msg]', f); m.textContent = errorText(x); m.className = 'form-msg is-error'; }
      });
    }
  }, on);
}
