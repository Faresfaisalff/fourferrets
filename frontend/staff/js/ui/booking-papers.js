// A booking's papers (each traveller's 4x6 photo and passport page), uploaded by the client from their account or by
// Customer Service here. Pictures show as thumbnails that can be dragged out (to the desktop, WhatsApp...), and every
// paper can be opened, saved to the computer or printed. Same rules as the server (routes/bookingDocs.js):
// seeing them needs the "ID number" section (or the Admin); uploading needs "book trips".
import { html, render, $ } from '../../../js/core/html.js';
import { api } from '../../../js/core/api.js';
import { IS_NATIVE } from '../../../js/core/session.js';
import { tr } from '../../../js/core/i18n.js';
import { icon } from '../../../js/ui/icons.js';
import { upload, fetchPaper, view, download, printPaper, okSize, ACCEPT } from '../../../js/ui/papers.js';
import { can, isAdmin, canReadPart } from '../core/perms.js';
import { openDialog } from './dialog.js';
import { toast, errorText } from './feedback.js';

const KINDS = ['photo', 'passport'];
export const canSeePapers = () => isAdmin() || ((can('reserve') || can('bookings')) && canReadPart('idNumber'));
export const canAddPapers = () => can('reserve');

/** r = the booking ({ _id, travelers, status, contractNo }). */
export async function papersDialog(r) {
  const url = '/booking-docs/' + encodeURIComponent(r._id);
  const thumbs = new Map(); // docId → object URL of the picture (freed when the window closes)
  let list;
  try { list = await api(url); } catch (x) { toast(errorText(x), 'error'); return; }
  const d = openDialog({ title: `${tr('bk.papers')}${r.contractNo ? ' · ' + r.contractNo : ''}`, wide: true, body: html`<div data-papers></div>`, onClose: () => thumbs.forEach((u) => URL.revokeObjectURL(u)) });
  const box = $('[data-papers]', d.el);
  const seeing = canSeePapers(), adding = canAddPapers() && r.status !== 'rejected';
  const fileName = (i, k) => `${r.contractNo || 'booking'} - ${(r.travelers[i] || {}).name || i + 1} - ${tr('hj.doc.' + k)}`;
  const draw = () => render(box, html`<p class="hint">${tr(seeing ? (IS_NATIVE ? 'bk.papersHintApp' : 'bk.papersHint') : 'bk.papersNoView')}</p>
    ${(r.travelers || []).map((x, i) => html`<section class="bk-papers"><h3><bdi>${x.name || tr('bk.noName')}</bdi></h3><div class="bk-papers-row">
      ${KINDS.map((k) => { const doc = list.documents.find((p) => p.person === i && p.kind === k);
        const src = doc && thumbs.get(doc._id);
        return html`<figure class="bk-paper ${doc ? 'is-done' : 'is-missing'}">
          ${src ? html`<img src="${src}" alt="${tr('hj.doc.' + k)}: ${x.name || ''}" draggable="true" title="${IS_NATIVE ? '' : tr('bk.dragOut')}">`
            : html`<span class="bk-paper-ph">${icon(doc ? 'note' : 'idcard')}</span>`}
          <figcaption><b>${doc ? '✓ ' : ''}${tr('hj.doc.' + k)}</b>${doc ? '' : html` <small class="sx-neg">${tr('bk.paperMissing')}</small>`}</figcaption>
          <span class="sx-actions is-start">
            ${doc && seeing ? html`<button type="button" class="btn btn--quiet" data-p-open="${doc._id}">${tr('hj.view')}</button>
              <button type="button" class="btn btn--quiet" data-p-save="${doc._id}|${i}|${k}">${tr(IS_NATIVE ? 'bk.openIn' : 'bk.download')}</button>
              <button type="button" class="btn btn--quiet" data-p-print="${doc._id}">${tr('bk.print')}</button>` : ''}
            ${adding ? html`<label class="btn btn--quiet">${tr(doc ? 'hj.replace' : 'hj.upload')}<input type="file" class="sr-only" accept="${ACCEPT}" data-p-up="${i}|${k}"></label>` : ''}
          </span></figure>`; })}</div></section>`)}`);
  // thumbnails for the pictures (PDFs show an icon)
  const loadThumbs = async () => {
    if (!seeing) return;
    for (const doc of list.documents) {
      if (thumbs.has(doc._id) || !/^image\//.test(doc.mime || '')) continue;
      try { thumbs.set(doc._id, URL.createObjectURL(await fetchPaper(`${url}/${encodeURIComponent(doc._id)}`))); } catch (e) { /* the buttons still work */ }
    }
    if (box.isConnected) draw();
  };
  draw(); loadThumbs();
  box.addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.pOpen) view(`${url}/${encodeURIComponent(t.dataset.pOpen)}`);
    else if (t.dataset.pSave) { const [id, i, k] = t.dataset.pSave.split('|'); download(`${url}/${encodeURIComponent(id)}`, fileName(Number(i), k)); }
    else if (t.dataset.pPrint) printPaper(`${url}/${encodeURIComponent(t.dataset.pPrint)}`);
  });
  box.addEventListener('change', async (e) => {
    const t = e.target; if (!t.matches('[data-p-up]')) return;
    const file = t.files && t.files[0]; if (!file || !okSize(file)) { t.value = ''; return; }
    const [i, k] = t.dataset.pUp.split('|');
    try { list = await upload(url, i, k, file); toast(tr('sx.hj.paperSaved')); draw(); loadThumbs(); } catch (x) { toast(errorText(x), 'error'); t.value = ''; }
  });
}
