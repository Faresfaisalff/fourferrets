// Inbox ("inbox"; staff-rebuild.md 5.5 item 20), two tabs:
//  #/inbox           messages sent with the website's contact form, newest first. Opening it starts the
//                    "new messages" count again. Same request as frontend/staff/js/app.js@before-staff-switch 6525-6535.
//  #/inbox/requests  requests for a new contract sent from the client area (people, hotel stars, cash or
//                    installments, years). Customer Service calls the person and marks the request.
import { html, render, $, $$ } from '../../../js/core/html.js';
import { api } from '../../../js/core/api.js';
import { tr, lang } from '../../../js/core/i18n.js';
import { sep, num, count } from '../../../js/core/format.js';
import { icon } from '../../../js/ui/icons.js';
import { markSeen, alerts, refresh } from '../ui/bell.js';
import { loadError, toast, errorText, busy } from '../ui/feedback.js';
import { waBtn } from '../ui/wa.js';
import { enterSection, enterItems } from '../motion/staff-motion.js';

const STATUSES = ['new', 'contacted', 'done', 'declined'];
const TAG = { new: 'is-gold', contacted: 'is-blue', done: 'is-green', declined: 'is-grey' };
const when = (d) => new Date(d).toLocaleString(lang() === 'ar' ? 'ar-EG' : 'en-GB');
const skeleton = () => html`<div class="sx-sk">${[1, 2, 3].map(() => html`<div class="sx-sk-row"><span class="sk" style="width:60%"></span></div>`)}</div>`;

export function mount(main, { params = {} } = {}) {
  const tab = params.sub === 'requests' ? 'requests' : 'messages';
  let list = null, err = null, alive = true, filter = 'new', counts = null;

  const tabs = () => html`<nav class="sx-subtabs" aria-label="${tr('admin.tabInbox')}">
    <a href="#/inbox" class="${tab === 'messages' ? 'is-on' : ''}" ${tab === 'messages' ? html`aria-current="page"` : ''}>${icon('mail')}<span>${tr('cr.messagesTab')}</span></a>
    <a href="#/inbox/requests" class="${tab === 'requests' ? 'is-on' : ''}" ${tab === 'requests' ? html`aria-current="page"` : ''}>${icon('note')}<span>${tr('cr.tab')}</span>
      <span class="sx-badge" data-req-n ${alerts().contractRequests ? '' : html`hidden`}>${num(alerts().contractRequests || 0)}</span></a></nav>`;

  const messages = () => (list.length ? html`<div class="ib-list">${list.map((m) => html`<article class="sx-card ib-msg" data-key="${m._id || m.createdAt}">
      <header><b><bdi>${m.name}</bdi></b> <span class="sx-muted">${when(m.createdAt)}</span></header>
      <p class="sx-muted"><a href="mailto:${m.email}">${m.email}</a>${m.phone ? html`${sep()}<a href="tel:${m.phone}" dir="ltr">${m.phone}</a> ${waBtn(m.phone, '')}` : ''}</p>
      <p class="ib-text" dir="auto">${m.message}</p></article>`)}</div>`
    : html`<div class="sx-empty">${icon('mail')}<p>${tr('admin.noMessages')}</p></div>`);

  const initials = (r) => String(r.name || r.username || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  const actions = (r) => {
    const b = (status, label, primary) => html`<button type="button" class="btn ${primary ? 'btn--primary' : 'btn--line'}" data-req="${r._id}" data-to="${status}">${tr(label)}</button>`;
    if (r.status === 'new') return html`${b('contacted', 'cr.markContacted', true)}${b('done', 'cr.markDone')}${b('declined', 'cr.markDeclined')}`;
    if (r.status === 'contacted') return html`${b('done', 'cr.markDone', true)}${b('declined', 'cr.markDeclined')}${b('new', 'cr.reopen')}`;
    return b('new', 'cr.reopen');
  };
  // one request: who (initials, name, when), what they asked for (four facts with icons), how to reach them, what to do
  const card = (r) => html`<article class="sx-card ib-req" data-key="${r._id}">
    <header class="ib-req-head"><span class="ib-av" aria-hidden="true">${initials(r)}</span>
      <div class="ib-req-who"><b><bdi>${r.name || '@' + r.username}</bdi></b><small>${when(r.createdAt)}${r.handledBy ? html`${sep()}${tr('cr.by').replace('{u}', r.handledBy)}` : ''}</small></div>
      <span class="sx-tag ${TAG[r.status]}">${tr('cr.sst.' + r.status)}</span></header>
    <ul class="ib-facts">
      <li>${icon('users')}<span>${count('cr.personsN', r.persons)}</span></li>
      <li>${icon('star')}<span>${tr('cr.starsN').replace('{n}', num(r.stars))}</span></li>
      <li>${icon('card')}<span>${tr(r.payment === 'cash' ? 'cr.cash' : 'cr.inst')}</span></li>
      <li>${icon('calendar')}<span>${count('cr.yearsN', r.years)}</span></li></ul>
    ${r.phone || r.email ? html`<ul class="ib-contact">${r.phone ? html`<li>${icon('phone')}<a href="tel:${r.phone}" dir="ltr">${r.phone}</a></li>` : ''}${r.email ? html`<li>${icon('mail')}<a href="mailto:${r.email}" dir="ltr">${r.email}</a></li>` : ''}</ul>` : ''}
    <footer class="ib-req-foot">
      ${r.phone ? html`<div class="ib-reach"><a class="btn btn--line" href="tel:${r.phone}">${icon('phone')} ${tr('cr.call')}</a>${waBtn(r.phone, '')}</div>` : html`<span></span>`}
      <div class="sx-actions">${actions(r)}</div></footer></article>`;
  const requests = () => html`
    <div class="sx-seg ib-filter" role="group" aria-label="${tr('cr.tab')}">${[...STATUSES, 'all'].map((st) => html`<button type="button" data-filter="${st}" aria-pressed="${String(filter === st)}">${tr(st === 'all' ? 'cr.all' : 'cr.sst.' + st)}${counts ? html` <span class="ib-n">${num(counts[st] || 0)}</span>` : ''}</button>`)}</div>
    ${list.length ? html`<div class="ib-list">${list.map(card)}</div>`
    : filter === 'new' ? html`<div class="sx-empty ib-empty">${icon('check')}<b>${tr('cr.emptyNew')}</b><p>${tr('cr.emptyNewText')}</p></div>`
    : html`<div class="sx-empty">${icon('note')}<p>${tr('cr.staffNone')}</p></div>`}`;

  const draw = () => {
    render(main, html`<div class="sx-page"><header class="sx-head"><h1>${tr('admin.tabInbox')}</h1></header>${tabs()}
      ${err ? loadError(err) : !list ? skeleton() : tab === 'messages' ? messages() : requests()}</div>`);
  };
  const load = () => {
    err = null; list = null; draw();
    const url = tab === 'messages' ? '/messages' : '/contract-requests' + (filter === 'all' ? '' : '?status=' + filter);
    if (tab === 'requests') api('/contract-requests/counts').then((c) => { counts = c; if (alive && list) draw(); }).catch(() => {});
    api(url).then((d) => { list = d || []; }).catch((e) => { err = e; }).then(() => {
      if (!alive) return;
      draw(); enterItems($$('[data-key]', main));
      if (!err && tab === 'messages') markSeen('inbox');
    });
  };
  load(); enterSection(main);

  const ac = new AbortController();
  main.addEventListener('click', async (e) => {
    if (e.target.closest('[data-retry]')) { load(); return; }
    const f = e.target.closest('[data-filter]');
    if (f) { filter = f.dataset.filter; load(); return; }
    const b = e.target.closest('[data-req]');
    if (b) {
      await busy(b, async () => {
        try {
          await api('/contract-requests/' + encodeURIComponent(b.dataset.req), { method: 'PATCH', body: { status: b.dataset.to } });
          toast(tr('cr.sst.' + b.dataset.to));
          refresh(); load();
        } catch (x) { toast(errorText(x), 'error'); }
      });
    }
  }, { signal: ac.signal });
  // the "new requests" count on the tab follows the alerts
  const onAlerts = () => { const n = $('[data-req-n]', main); if (n) { const c = alerts().contractRequests || 0; n.textContent = num(c); n.hidden = !c; } };
  window.addEventListener('sx:alerts', onAlerts, { signal: ac.signal });
  window.addEventListener('ff:lang', draw, { signal: ac.signal });
  return () => { alive = false; ac.abort(); };
}
