// My bookings (#/account/bookings): each booking with its status, travellers, chosen extras (no fees: the
// server leaves them out) and the travellers' photo and passport: view, upload or replace until departure.
import { html, render, $$ } from '../core/html.js';
import { tr, lang } from '../core/i18n.js';
import { num, date, rarr, count, today } from '../core/format.js';
import { api } from '../core/api.js';
import { clientOnly } from '../core/auth.js';
import { loadLists, label } from '../core/lists.js';
import { icon } from '../ui/icons.js';
import { savedTile, upload, view, okSize } from '../ui/papers.js';
import { frame } from './account.js';
import { page, revealBlocks } from '../motion/motion.js';

const KINDS = ['photo', 'passport'];
const STATUS = { confirmed: ['reservation.confirmed', 'badge--green'], rejected: ['reservation.rejected', ''], pending: ['reservation.pending', 'badge--gold'] };
const extraName = (r, k) => { const p = r.extraPrices && r.extraPrices[k]; return (p && typeof p === 'object' && (lang() === 'ar' ? (p.ar || p.en) : (p.en || p.ar))) || tr('bk.x.' + k); };

function booking(r) {
  // a request Customer Service approved waits for the second approval
  const [key, cls] = r.status === 'pending' && r.csApprovedAt ? ['reservation.pending2', 'badge--gold'] : STATUS[r.status] || STATUS.pending;
  const docs = r.documents || [];
  const canUpload = r.status !== 'rejected' && !(r.start < today());
  const missing = (r.travelers || []).reduce((a, _x, i) => a + KINDS.filter((k) => !docs.some((d) => d.person === i && d.kind === k)).length, 0);
  return html`<section class="panel booking">
    <div class="booking-head"><div><h2 dir="auto">${r.destination}</h2><p class="hint">${date(r.start)} ${rarr()} ${date(r.end)}${r.contractNo ? html` · <span class="ltr">${num(r.contractNo)}</span>` : ''}</p></div>
      <span class="badge ${cls}">${tr(key)}</span></div>
    ${r.status === 'rejected' ? html`<p class="notice">${r.declineReason ? html`<b>${tr('cr.declineReason')}</b> <span dir="auto">${r.declineReason}</span>` : tr('cr.declineNoReason')}</p>` : ''}
    ${(r.travelers || []).length ? html`<div class="travellers">${r.travelers.map((x, i) => html`
      <div class="traveller"><b dir="auto">${x.name}</b>
        <div class="chips">${x.age && x.age !== 'adult' ? html`<span class="badge">${label('age', x.age)}</span>` : ''}${(x.extras || []).map((k) => html`<span class="badge badge--gold">${extraName(r, k)}</span>`)}</div>
        ${r.status !== 'rejected' ? html`<div class="papers">${KINDS.map((k) => {
          const d = docs.find((y) => y.person === i && y.kind === k);
          return savedTile(tr('cb.doc.' + k), d, { view: d ? html`data-view="${r._id}:${d._id}"` : null, upload: canUpload ? html`data-upload="${r._id}:${i}:${k}"` : null });
        })}</div>` : ''}
      </div>`)}</div>` : ''}
    ${r.status !== 'rejected' ? html`<p class="hint">${icon('note')} ${missing ? count('cb.missingN', missing) : tr('cb.allPhotos')}${(r.travelers || []).some((x) => (x.extras || []).length) ? ` · ${tr('cr.feesByCs')}` : ''}</p>` : ''}
  </section>`;
}

export async function mount(main) {
  const path = location.hash.slice(1).split('?')[0];
  if (!clientOnly(path)) return;
  let list = null, err = '', undo = () => {}, open = true;
  const draw = () => {
    undo();
    const body = list === null ? html`<div class="panel"><div class="sk" style="height:140px"></div></div>`
      : err ? html`<p class="notice notice--error">${err}</p>`
      : !list.length ? html`<section class="panel"><p class="empty">${tr('nx.book.none')}</p><a class="btn btn--primary" href="#/trips" style="justify-self:start">${tr('nx.allTrips')}</a></section>`
      : html`<div style="display:grid; gap:20px">${list.map(booking)}</div>`;
    render(main, frame('/bookings', body));
    undo = page(main, (root) => revealBlocks($$('.panel', root)));
  };
  const load = async () => {
    try { const [r] = await Promise.all([api('/me/reservations'), loadLists()]); list = (r || []).slice().sort((a, b) => String(b.start).localeCompare(String(a.start))); err = ''; }
    catch (e) { list = []; err = e.message; }
    if (open) draw();
  };
  draw(); load();
  const onClick = (e) => { const v = e.target.closest('[data-view]'); if (v) { const [id, doc] = v.dataset.view.split(':'); view(`/booking-docs/${encodeURIComponent(id)}/${encodeURIComponent(doc)}`); } };
  const onChange = async (e) => {
    const t = e.target.closest('[data-upload]');
    if (!t) return;
    const file = t.files && t.files[0];
    if (!file || !okSize(file)) return;
    const [id, person, kind] = t.dataset.upload.split(':');
    try { await upload('/booking-docs/' + encodeURIComponent(id), person, kind, file); } catch (x) { alert(x.message); }
    load();
  };
  main.addEventListener('click', onClick); main.addEventListener('change', onChange);
  window.addEventListener('ff:lang', draw);
  return () => { open = false; undo(); main.removeEventListener('click', onClick); main.removeEventListener('change', onChange); window.removeEventListener('ff:lang', draw); };
}
