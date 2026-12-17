// Trip follow-up ("schedule" or "tripUpdates"; staff-rebuild.md 5.4 item 17): statuses ("On the bus to Makkah")
// and messages to everyone on a trip, now or at a set time (the server sends them), and the trip's tour guides.
// Same requests and rules as frontend/staff/js/app.js@before-staff-switch 8609-8769.
import { html, render, $, $$ } from '../../../js/core/html.js';
import { api } from '../../../js/core/api.js';
import { tr, L, lang } from '../../../js/core/i18n.js';
import { num, date, sep, rarr, count } from '../../../js/core/format.js';
import { loadLists, label as listLabel, options as listOptions } from '../../../js/core/lists.js';
import { icon } from '../../../js/ui/icons.js';
import { confirmBox, openDialog } from '../ui/dialog.js';
import { programHtml, printProgram } from '../ui/print.js';
import { programDialog } from '../ui/program-dialog.js';
import { busy, errorText, toast, loadError } from '../ui/feedback.js';
import { enterSection, enterItems } from '../motion/staff-motion.js';

const when = (d) => (d ? new Date(d).toLocaleString(lang() === 'ar' ? 'ar-EG' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
const labelOf = (u) => (u.label ? (lang() === 'ar' ? u.label.ar : u.label.en) : '') || (u.statusKey ? listLabel('tripStatus', u.statusKey) : '');
const localInput = (ms) => { const d = new Date(ms); d.setSeconds(0, 0); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };

export function mount(main) {
  const s = { trips: [], id: '', data: null, kind: 'status', later: false, sendAt: localInput(Date.now() + 3600000), seq: 0, alive: true };
  const ac = new AbortController(), on = { signal: ac.signal };
  const tripText = (x) => { const t0 = new Date().toLocaleDateString('en-CA');
    return `${x.start <= t0 && x.end >= t0 ? '● ' : ''}${L(x.destination)}${x.tripNo ? ` #${x.tripNo}` : ''}${sep()}${date(x.start)} ${rarr()} ${date(x.end)}${sep()}${count('tl.people', x.people)}${x.scheduled ? `${sep()}${count('sx.tl.scheduledN', x.scheduled)}` : ''}`; };

  async function loadTrips() {
    try { s.trips = await api('/trip-live'); } catch (e) { render(main, html`<div class="sx-page">${loadError(e)}</div>`); return false; }
    const t0 = new Date().toLocaleDateString('en-CA');
    const now = s.trips.filter((x) => x.start <= t0 && x.end >= t0);
    if (!s.id || !s.trips.some((x) => x._id === s.id)) s.id = (now[0] || s.trips.find((x) => x.start >= t0) || s.trips[s.trips.length - 1] || {})._id || '';
    return true;
  }
  async function open() {
    const my = ++s.seq;
    if (!s.id) { s.data = null; draw(); return; }
    try { const d = await api('/trip-live/' + encodeURIComponent(s.id)); if (my !== s.seq || !s.alive) return; s.data = d; } catch (e) { if (my === s.seq) render($('[data-tl]', main), loadError(e)); return; }
    draw();
    enterItems($$('.tl-item, .sx-stat', main));
  }
  function frame() {
    render(main, html`<div class="sx-page"><header class="sx-head"><h1>${tr('tl.title')}</h1></header>
      <div class="field tl-pick"><label for="tlTrip">${tr('pr.trip')}</label><select id="tlTrip" data-tl-trip>${s.trips.length ? s.trips.map((x) => html`<option value="${x._id}" ${x._id === s.id ? html`selected` : ''}>${tripText(x)}</option>`) : html`<option value="">${tr('tl.noTrips')}</option>`}</select></div>
      <div data-tl></div></div>`);
    enterSection(main);
  }
  function draw() {
    const box = $('[data-tl]', main);
    if (!box || !s.alive) return;
    if (!s.data) { render(box, s.trips.length ? '' : html`<div class="sx-empty">${icon('bus')}<p>${tr('tl.noTrips')}</p></div>`); return; }
    const d = s.data, w = d.travellers;
    const waiting = d.updates.filter((u) => u.state === 'scheduled' || u.state === 'sending').sort((a, b) => new Date(a.sendAt) - new Date(b.sendAt));
    const done = d.updates.filter((u) => u.state === 'sent');
    const item = (u, wait) => html`<li class="tl-item ${wait ? 'is-waiting' : ''}" data-key="${u._id}"><span class="tl-dot" aria-hidden="true"></span><div>
      ${u.kind === 'status' ? html`<b>${labelOf(u) || tr('tl.kStatus')}</b>${u.text ? html` <span dir="auto">— ${u.text}</span>` : ''}` : html`<span dir="auto">${u.text || ''}</span>`}
      <p class="cw-meta">${wait ? html`${when(u.sendAt)}${u.state === 'sending' ? html`${sep()}${tr('tl.sending')}` : ''}` : html`${when(u.sentAt)}${sep()}${tr('tl.reached').replace('{a}', num(u.sentTo || 0)).replace('{d}', num(u.devices || 0))}`}${u.byName || u.by ? html`${sep()}${u.byName || '@' + u.by}` : ''}</p></div>
      ${u.state === 'sending' ? '' : html`<button type="button" class="btn btn--quiet" data-tl-del="${u._id}" data-wait="${wait ? '1' : ''}">${tr(wait ? 'tl.cancel' : 'tl.remove')}</button>`}</li>`;
    render(box, html`<div class="sx-stats tl-stats"><div class="sx-stat"><span>${count('tl.people', w.people)}</span></div><div class="sx-stat"><span>${count('tl.bookings', w.bookings)}</span></div>
        <div class="sx-stat"><span>${tr('tl.accounts').replace('{n}', num(w.accounts))}</span></div><div class="sx-stat ${w.withNotifications ? '' : 'is-warn'}"><span>${tr('tl.withNotif').replace('{n}', num(w.withNotifications))}</span></div></div>
      <div class="tl-cols">
        <form class="sx-card tl-send" data-tl-form novalidate><h2 class="sx-h2">${tr('tl.sendTitle')}</h2>
          <fieldset class="bk-radio"><legend class="sr-only">${tr('tl.sendTitle')}</legend>
            <label class="sx-check"><input type="radio" name="kind" value="status" ${s.kind === 'status' ? html`checked` : ''}> ${icon('bus')} ${tr('tl.kStatus')}</label>
            <label class="sx-check"><input type="radio" name="kind" value="message" ${s.kind === 'message' ? html`checked` : ''}> ${icon('mail')} ${tr('tl.kMessage')}</label></fieldset>
          ${s.kind === 'status' ? html`<div class="field"><label for="tlS">${tr('tl.status')}</label><select id="tlS" name="statusKey"><option value="">${tr('tl.chooseStatus')}</option>${listOptions('tripStatus').map((o) => html`<option value="${o.value}">${o.label}</option>`)}</select></div>` : ''}
          <div class="field"><label for="tlT">${tr(s.kind === 'status' ? 'tl.note' : 'tl.message')}</label><textarea id="tlT" name="text" rows="3" maxlength="500" dir="auto" placeholder="${tr(s.kind === 'status' ? 'tl.notePh' : 'tl.messagePh')}"></textarea></div>
          <fieldset class="bk-radio"><legend class="sr-only">${tr('tl.later')}</legend>
            <label class="sx-check"><input type="radio" name="when" value="now" ${s.later ? '' : html`checked`}> ${tr('tl.now')}</label>
            <label class="sx-check"><input type="radio" name="when" value="later" ${s.later ? html`checked` : ''}> ${tr('tl.later')}</label></fieldset>
          ${s.later ? html`<div class="field"><label for="tlAt">${tr('tl.later')}</label><input id="tlAt" class="input" type="datetime-local" name="sendAt" value="${s.sendAt}"><p class="hint">${tr('tl.tz')}</p></div>` : ''}
          <p class="form-msg" data-msg aria-live="polite"></p>
          <div class="sx-actions is-start"><button type="submit" class="btn btn--primary">${tr(s.later ? 'tl.schedule' : 'tl.sendNow')}</button></div></form>
        <form class="sx-card tl-guides" data-tl-guides novalidate><h2 class="sx-h2">${tr('tl.guides')}</h2><p class="hint">${tr('tl.guidesHint')}</p>
          <div data-g-rows>${(d.trip.guides.length ? d.trip.guides : [{}]).map(guideRow)}</div>
          <p class="form-msg" data-msg></p>
          <div class="sx-actions is-start"><button type="button" class="btn btn--line" data-g-add>${tr('tl.addGuide')}</button><button type="submit" class="btn btn--primary">${tr('da.save')}</button></div></form></div>
      <section class="sx-card tl-time"><h2 class="sx-h2">${tr('tl.waiting')} <span class="sx-muted">(${num(waiting.length)})</span></h2>
        ${waiting.length ? html`<ul class="tl-list">${waiting.map((u) => item(u, true))}</ul>` : html`<p class="hint">${tr('tl.noWaiting')}</p>`}
        <h2 class="sx-h2">${tr('tl.sent')} <span class="sx-muted">(${num(done.length)})</span></h2>
        ${done.length ? html`<ul class="tl-list">${done.map((u) => item(u, false))}</ul>` : html`<p class="hint">${tr('tl.noSent')}</p>`}</section>
      ${d.programs ? html`<section class="sx-card tl-time" data-tp-list><h2 class="sx-h2">${tr('tp.printed')} <span class="sx-muted">(${num(d.programs.length)})</span></h2>
        ${d.programs.length ? html`<ul class="tl-list">${d.programs.map((c) => html`<li class="tl-item" data-key="${c.reservationId}"><span class="tl-dot" aria-hidden="true"></span>
          <div><b><bdi>${c.clientName || '—'}</bdi></b> <span class="sx-mono sx-muted" dir="ltr">${c.contractNo}</span>
            <p class="cw-meta">${tr('tp.latest')}: ${printLine(c.latest)}</p>
            ${c.earlier.length ? html`<details class="tp-earlier"><summary>${count('tp.earlierN', c.earlier.length)}</summary><ul>${c.earlier.map((x) => html`<li>${printLine(x)}
              <button type="button" class="btn btn--quiet" data-tp-open="${c.reservationId}|${x._id}">${tr('tp.open')}</button></li>`)}</ul></details>` : ''}</div>
          <span class="sx-actions"><button type="button" class="btn btn--line" data-tp-open="${c.reservationId}|${c.latest._id}">${tr('tp.open')}</button>
            ${d.canEditPrograms ? html`<button type="button" class="btn btn--primary" data-tp-edit="${c.reservationId}">${tr('tp.editBtn')}</button>` : ''}</span></li>`)}</ul>`
          : html`<p class="hint">${tr('tp.noneYet')}</p>`}</section>` : ''}`);
  }
  const printLine = (x) => html`${when(x.at)}${x.by ? html`${sep()}@${x.by}` : ''}${x.data && x.data.go && x.data.go.no ? html`${sep()}<span dir="ltr">${x.data.go.no}</span>` : ''}`;
  const guideRow = (g) => html`<div class="tl-guide"><input class="input" data-g="name" maxlength="80" dir="auto" placeholder="${tr('tl.gName')}" aria-label="${tr('tl.gName')}" value="${g.name || ''}">
    <input class="input" data-g="role" maxlength="60" dir="auto" placeholder="${tr('tl.gRole')}" aria-label="${tr('tl.gRole')}" value="${g.role || ''}">
    <input class="input" data-g="phone" type="tel" maxlength="30" dir="ltr" placeholder="${tr('tl.gPhone')}" aria-label="${tr('tl.gPhone')}" value="${g.phone || ''}">
    <button type="button" class="icon-btn" data-g-del aria-label="${tr('admin.remove')}">${icon('close')}</button></div>`;

  main.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.matches('[data-tl-trip]')) { s.id = t.value; s.data = null; render($('[data-tl]', main), ''); open(); return; }
    // keep what was typed while the form changes shape
    if (t.name === 'kind' || t.name === 'when') { const f = t.form, text = f.text.value, at = f.sendAt ? f.sendAt.value : s.sendAt; s.kind = f.kind.value; s.later = f.when.value === 'later'; s.sendAt = at; draw(); $('[data-tl-form]', main).text.value = text; }
  }, on);
  main.addEventListener('click', async (e) => {
    const t = e.target;
    if (t.closest('[data-g-add]')) { const r = document.createElement('div'); render(r, guideRow({})); $('[data-g-rows]', main).appendChild(r.firstElementChild); return; }
    const gd = t.closest('[data-g-del]'); if (gd) { gd.closest('.tl-guide').remove(); return; }
    const po = t.closest('[data-tp-open]');
    if (po) {
      const [rid, pid] = po.dataset.tpOpen.split('|');
      const c = s.data.programs.find((x) => String(x.reservationId) === rid);
      const p = c && [c.latest, ...c.earlier].find((x) => String(x._id) === pid);
      if (!p) return;
      // the program as it was printed: the client's name and contract number come from the booking
      const f = { go: {}, back: {}, makkah: {}, madinah: {}, rules: [], reps: [], ...p.data, contractNo: c.contractNo, client: c.clientName, printedAt: p.at };
      const dl = openDialog({ title: `${tr('tp.program')}${sep()}${c.clientName || c.contractNo}`, wide: true, body: html`<p class="cw-meta">${p === c.latest ? html`<b>${tr('tp.latest')}</b>${sep()}` : ''}${printLine(p)}</p>
        <div class="tp-view" dir="rtl" lang="ar">${programHtml(f)}</div>
        <div class="sx-actions"><button type="button" class="btn btn--line" data-dlg-close>${tr('nx.close')}</button><button type="button" class="btn btn--primary" data-tp-reprint>${tr('tp.printAgain')}</button></div>` });
      $('[data-tp-reprint]', dl.el).addEventListener('click', () => printProgram(f));
      return;
    }
    const pe = t.closest('[data-tp-edit]');
    if (pe) {
      const c = s.data.programs.find((x) => String(x.reservationId) === pe.dataset.tpEdit);
      // starts as the client's latest program; printing it keeps it as their new latest
      if (c) programDialog({ _id: c.reservationId, contractNo: c.contractNo, clientName: c.clientName, start: c.start, end: c.end }, { prev: c.latest, onSaved: open });
      return;
    }
    const del = t.closest('[data-tl-del]');
    if (del) {
      const wait = !!del.dataset.wait;
      if (!(await confirmBox({ title: tr(wait ? 'tl.cancel' : 'tl.remove'), text: tr(wait ? 'tl.cancelConfirm' : 'tl.removeConfirm'), danger: true, ok: tr(wait ? 'tl.cancel' : 'tl.remove') }))) return;
      await busy(del, async () => { try { await api(`/trip-live/${encodeURIComponent(s.id)}/updates/${encodeURIComponent(del.dataset.tlDel)}`, { method: 'DELETE' }); open(); } catch (x) { toast(errorText(x), 'error'); } });
    }
  }, on);
  main.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, btn = $('button[type="submit"]', f), msg = $('[data-msg]', f);
    msg.textContent = ''; msg.className = 'form-msg';
    if (f.matches('[data-tl-guides]')) {
      const guides = $$('.tl-guide', f).map((r) => ({ name: $('[data-g="name"]', r).value, role: $('[data-g="role"]', r).value, phone: $('[data-g="phone"]', r).value }));
      await busy(btn, async () => { try { await api('/trip-live/' + encodeURIComponent(s.id) + '/guides', { method: 'PUT', body: { guides } }); toast(tr('dd.saved')); } catch (x) { msg.textContent = errorText(x); msg.className = 'form-msg is-error'; } });
      return;
    }
    const body = { kind: f.kind.value, statusKey: f.kind.value === 'status' ? f.statusKey.value : '', text: f.text.value.trim() };
    if (s.later) {
      if (!f.sendAt.value) { msg.textContent = tr('tl.pickTime'); msg.className = 'form-msg is-error'; return; }
      const at = new Date(f.sendAt.value);
      if (at.getTime() <= Date.now()) { msg.textContent = tr('tl.pastTime'); msg.className = 'form-msg is-error'; return; }
      body.sendAt = at.toISOString();
    } else {
      const what = body.kind === 'status' ? (body.statusKey ? listLabel('tripStatus', body.statusKey) : body.text) : body.text;
      if (!what) { msg.textContent = tr('sx.tl.empty'); msg.className = 'form-msg is-error'; return; }
      // sending now reaches everyone on the trip: ask first, with what and how many
      if (!(await confirmBox({ title: tr('tl.sendNow'), text: count('tl.confirmNow', s.data.travellers.accounts).replace('{w}', what), ok: tr('tl.sendNow') }))) return;
    }
    await busy(btn, async () => {
      try {
        const u = await api('/trip-live/' + encodeURIComponent(s.id) + '/updates', { method: 'POST', body });
        if (s.later) s.sendAt = localInput(new Date(f.sendAt.value).getTime() + 3600000); // planning a day: the next one an hour later
        toast(u.state === 'sent' ? tr('tl.doneNow').replace('{a}', num(u.sentTo || 0)).replace('{d}', num(u.devices || 0)) : tr('tl.doneLater').replace('{t}', when(u.sendAt)));
        await open();
      } catch (x) { msg.textContent = errorText(x); msg.className = 'form-msg is-error'; }
    });
  }, on);

  (async () => {
    render(main, html`<div class="sx-page"><div class="sx-sk"><div class="sx-sk-row"><span class="sk" style="width:40%"></span></div></div></div>`);
    await loadLists();
    if (!(await loadTrips()) || !s.alive) return;
    frame(); open();
  })();
  const onLang = () => { frame(); draw(); };
  window.addEventListener('ff:lang', onLang);
  return () => { s.alive = false; ac.abort(); window.removeEventListener('ff:lang', onLang); };
}
