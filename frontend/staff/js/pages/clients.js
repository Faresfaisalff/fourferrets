// Client accounts ("clients"; staff-rebuild.md 5.5 item 18): the list (searchable), and one client: photo,
// contact, linked contracts (open / unlink), suggested contracts (link), link by contract no., the client's own
// trips (add / remove). #/clients and #/clients/<username>. Same requests as frontend/staff/js/app.js@before-staff-switch 1762-1906.
import { html, render, $, $$ } from '../../../js/core/html.js';
import { api } from '../../../js/core/api.js';
import { tr } from '../../../js/core/i18n.js';
import { num, money, date, sep, rarr } from '../../../js/core/format.js';
import { icon } from '../../../js/ui/icons.js';
import { confirmBox } from '../ui/dialog.js';
import { busy, errorText, toast, loadError } from '../ui/feedback.js';
import { photoBox, fillPhotos, pickPhoto, removePhoto } from '../ui/photo.js';
import { statusBadge } from './contract-window.js';
import { enterSection, enterItems, flash } from '../motion/staff-motion.js';

export const stay = true;
let main = null, ac = null, list = [], cur = null, q = '', dseq = 0, timer = null;
const SHOW = 200; // rows drawn at once (there are thousands of client accounts): search finds the rest
/** On a phone the list and the open client take turns (one column): mark which one shows. */
const sides = () => { const c = main && $('.cl-cols', main); if (c) c.classList.toggle('has-open', !!cur); };

export function mount(el, { params }) {
  main = el; ac = new AbortController(); cur = params.id || null; q = '';
  render(main, html`<div class="sx-page"><header class="sx-head"><h1>${tr('admin.tabClients')}</h1></header>
    <div class="cl-cols"><aside class="sx-card cl-list"><span class="sx-search-box">${icon('search')}<label class="sr-only" for="clQ">${tr('sx.cl.search')}</label><input id="clQ" type="search" placeholder="${tr('sx.cl.search')}" data-cl-q></span>
      <div data-cl-list></div></aside><section class="cl-detail" data-cl-detail aria-live="polite"></section></div></div>`);
  enterSection(main);
  sides(); loadList(); detail();
  wire();
  const onLang = () => { drawList(); detail(); };
  window.addEventListener('ff:lang', onLang);
  return () => { ac.abort(); clearTimeout(timer); window.removeEventListener('ff:lang', onLang); };
}
export function update({ params }) {
  cur = params.id || null; sides(); drawList(); detail();
  if (cur && matchMedia('(max-width:900px)').matches) window.scrollTo(0, 0); // the client's page starts at its top
}

async function loadList() {
  const box = $('[data-cl-list]', main);
  try { list = await api('/clients'); } catch (e) { render(box, loadError(e)); return; }
  drawList(); enterItems($$('[data-key]', box));
}
function drawList() {
  const box = main && $('[data-cl-list]', main);
  if (!box) return;
  const ql = q.toLowerCase();
  const all = list.filter((c) => !ql || `${c.name} ${c.username}`.toLowerCase().includes(ql)), rows = all.slice(0, SHOW);
  render(box, rows.length ? html`${all.length > rows.length ? html`<p class="hint cl-more">${tr('sx.cl.more').replace('{n}', num(rows.length)).replace('{t}', num(all.length))}</p>` : ''}${rows.map((c) => html`<a class="cl-row ${cur === c.username ? 'is-on' : ''}" href="#/clients/${encodeURIComponent(c.username)}" data-key="${c.username}" ${cur === c.username ? html`aria-current="true"` : ''}>
      <b><bdi>${c.name}</bdi></b><small class="sx-muted" dir="ltr">@${c.username}</small></a>`)}`
    : html`<p class="hint">${tr(list.length ? 'sx.noResults' : 'admin.noClients')}</p>`);
}
async function detail() {
  const box = main && $('[data-cl-detail]', main);
  if (!box) return;
  if (!cur) { render(box, html`<div class="sx-empty">${icon('users')}<p>${tr('sx.cl.pick')}</p></div>`); return; }
  const my = ++dseq, who = cur;
  let p;
  try { p = await api('/clients/' + encodeURIComponent(who)); } catch (e) { if (my === dseq) render(box, loadError(e)); return; }
  if (my !== dseq || who !== cur) return; // another client was opened meanwhile
  const u = p.user, linked = p.contracts || [], sugg = p.suggestedContracts || [];
  const crow = (c, suggested) => html`<div class="cl-contract" data-key="${c.contractNo}"><div><a class="sx-mono" href="#/contracts/${encodeURIComponent(c.contractNo)}">${num(c.contractNo)}</a>
      <span class="sx-muted">${c.clientName || ''}${sep()}${c.office || '—'}${sep()}${money(c.balance)}</span> ${statusBadge(c.status)}</div>
    ${suggested ? html`<button type="button" class="btn btn--line" data-link="${c.contractNo}">${tr('admin.linkBtn')}</button>` : html`<button type="button" class="btn btn--quiet" data-unlink="${c.contractNo}">${tr('admin.unlink')}</button>`}</div>`;
  render(box, html`<a class="cl-back" href="#/clients">${icon('arrow', { dir: true })} ${tr('sx.cl.back')}</a><article class="sx-card cl-card"><header class="cl-head">${u ? photoBox(u.username, u.name) : ''}<div><h2>${u ? u.name : who}</h2><p class="sx-muted" dir="ltr">@${who}</p>
      <p class="sx-muted">${u && u.email ? u.email : '—'}${sep()}<span dir="ltr">${u && u.phone ? u.phone : '—'}</span>${sep()}${u && u.address ? u.address : '—'}</p></div></header>
    ${p.contracts === undefined ? '' : html`<h3 class="sx-h2">${tr('admin.linkedContracts')}</h3>${linked.length ? linked.map((c) => crow(c, false)) : html`<p class="hint">${tr('admin.noLinked')}</p>`}
      ${sugg.length ? html`<h3 class="sx-h2">${tr('admin.suggestedContracts')}</h3>${sugg.map((c) => crow(c, true))}` : ''}
      <form class="cw-inline cl-link" data-link-form novalidate><label for="clNo">${tr('admin.linkByNo')}</label><input id="clNo" class="input" name="no" placeholder="${tr('admin.contractNoPh')}" required><button type="submit" class="btn btn--primary">${tr('admin.linkBtn')}</button></form>`}
    <h3 class="sx-h2">${tr('admin.existingTrips')}</h3>
    ${p.trips.length ? p.trips.map((t) => html`<div class="cl-contract" data-key="${t._id}"><div><b>${t.destination}</b> <span class="sx-muted">${date(t.start)} ${rarr()} ${date(t.end)}</span></div>
      <button type="button" class="btn btn--quiet" data-trip-del="${t._id}">${tr('admin.remove')}</button></div>`) : html`<p class="hint">${tr('admin.noTrips')}</p>`}
    <form class="cw-form" data-trip-form novalidate><h3 class="sx-h2 cw-wide">${tr('admin.addTrip')}</h3>
      <div class="field"><label for="ctD">${tr('admin.destination')}</label><input id="ctD" class="input" name="destination" required></div>
      <div class="field"><label for="ctN">${tr('admin.notesOptional')}</label><input id="ctN" class="input" name="notes"></div>
      <div class="field"><label for="ctS">${tr('admin.tripStart')}</label><input id="ctS" class="input" type="date" name="start" required></div>
      <div class="field"><label for="ctE">${tr('admin.tripEnd')}</label><input id="ctE" class="input" type="date" name="end" required></div>
      <p class="form-msg cw-wide" data-msg></p><div class="sx-actions cw-wide is-start"><button type="submit" class="btn btn--line">${tr('admin.addTripBtn')}</button></div></form></article>`);
  fillPhotos(box);
  enterItems([box.firstElementChild]);
}

function wire() {
  const on = { signal: ac.signal };
  main.addEventListener('input', (e) => { if (e.target.matches('[data-cl-q]')) { clearTimeout(timer); timer = setTimeout(() => { q = e.target.value.trim(); drawList(); }, 150); } }, on);
  const linkTo = async (no, btn) => busy(btn, async () => { try { await api('/clients/' + encodeURIComponent(cur) + '/contract', { method: 'PUT', body: { contractNo: no } }); toast(tr('sx.cl.linked')); await detail(); flash($(`[data-key="${CSS.escape(no)}"]`, main)); } catch (x) { toast(errorText(x), 'error'); } });
  main.addEventListener('click', async (e) => {
    const t = e.target;
    const l = t.closest('[data-link]'); if (l) { await linkTo(l.dataset.link, l); return; }
    const u = t.closest('[data-unlink]');
    if (u) {
      if (!(await confirmBox({ title: tr('admin.unlink'), text: tr('ct.unlinkConfirm'), danger: true, ok: tr('admin.unlink') }))) return;
      await busy(u, async () => { try { await api('/clients/' + encodeURIComponent(cur) + '/contract/' + encodeURIComponent(u.dataset.unlink), { method: 'DELETE' }); detail(); } catch (x) { toast(errorText(x), 'error'); } });
      return;
    }
    const td = t.closest('[data-trip-del]');
    if (td) {
      if (!(await confirmBox({ title: tr('admin.remove'), text: tr('sx.cl.tripDel'), danger: true, ok: tr('admin.remove') }))) return;
      await busy(td, async () => { try { await api('/clients/' + encodeURIComponent(cur) + '/trips/' + encodeURIComponent(td.dataset.tripDel), { method: 'DELETE' }); detail(); } catch (x) { toast(errorText(x), 'error'); } });
      return;
    }
    const pp = t.closest('[data-photo-pick]'); if (pp) { try { if (await pickPhoto(pp.dataset.photoPick)) fillPhotos(main); } catch (x) { toast(errorText(x), 'error'); } return; }
    const pr = t.closest('[data-photo-remove]');
    if (pr) { if (!(await confirmBox({ title: tr('pf.remove'), text: tr('pf.removeConfirm'), danger: true, ok: tr('pf.remove') }))) return; try { await removePhoto(pr.dataset.photoRemove); fillPhotos(main); } catch (x) { toast(errorText(x), 'error'); } }
  }, on);
  main.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    if (f.matches('[data-link-form]')) { const no = f.no.value.trim(); if (!no) { f.no.focus(); return; } await linkTo(no, $('button', f)); return; }
    if (f.matches('[data-trip-form]')) {
      if (!f.reportValidity()) return;
      await busy($('button[type="submit"]', f), async () => {
        try { await api('/clients/' + encodeURIComponent(cur) + '/trips', { method: 'POST', body: { destination: f.destination.value.trim(), notes: f.notes.value.trim(), start: f.start.value, end: f.end.value } }); toast(tr('sx.ct.saved')); detail(); }
        catch (x) { const m = $('[data-msg]', f); m.textContent = errorText(x); m.className = 'form-msg is-error'; }
      });
    }
  }, on);
}
