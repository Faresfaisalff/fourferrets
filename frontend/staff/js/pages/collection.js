// Collection sheets (كشف تحصيل): every contract payment a person records goes on their sheet for the day.
// Printing closes a sheet for new payments (it can be printed again); later payments start a new sheet.
// The Admin, "editSheets" and "reports" people see every collector's sheets. Installments on a sheet stay pending
// (not counted as paid) until it is printed; "editSheets" people may remove a payment (it leaves the contract too).
import { html, render } from '../../../js/core/html.js';
import { api } from '../../../js/core/api.js';
import { tr, lang } from '../../../js/core/i18n.js';
import { money, date } from '../../../js/core/format.js';
import { icon } from '../../../js/ui/icons.js';
import { errorText, loadError, toast } from '../ui/feedback.js';
import { printCollectionSheet } from '../ui/print.js';
import { enterSection } from '../motion/staff-motion.js';
import { can, isAdmin } from '../core/perms.js';
import { confirmBox } from '../ui/dialog.js';
import { loadLists, label } from '../../../js/core/lists.js';

const today = () => new Date().toLocaleDateString('en-CA');
const sheetNo = (n) => String(n).padStart(5, '0');

export function mount(main) {
  const s = { day: today(), collector: '', data: null, err: null, seq: 0 };
  const ac = new AbortController(), on = { signal: ac.signal };

  const mayEdit = () => isAdmin() || can('editSheets');
  const dueText = (i) => (i.dues && i.dues.length ? i.dues.map((d) => date(d.dueDate)).join(lang() === 'ar' ? '، ' : ', ') : tr('cpay.k.' + i.kind));
  const sheetCard = (sh) => html`<section class="sx-card cs-card" data-sheet="${sh._id}">
    <h2 class="cw-h-row">${tr('cs.sheetNo').replace('{n}', sheetNo(sh.no))} <span class="sx-tag">${label('payMethod', sh.method || 'cash')}</span>
      ${sh.open ? html`<span class="sx-tag is-green">${tr('cs.open')}</span>` : html`<span class="sx-tag is-grey">${tr('cs.closed')}${sh.printCount > 1 ? ` · ${tr('cs.printedN').replace('{n}', sh.printCount)}` : ''}</span>`}</h2>
    <p class="cw-meta">${tr('cs.collector')}: <bdi>${sh.collectorName || sh.collector}</bdi></p>
    <div class="sx-table-wrap"><table class="sx-table"><caption class="sr-only">${tr('cs.sheetNo').replace('{n}', sheetNo(sh.no))}</caption>
      <thead><tr><th>${tr('cs.n')}</th><th>${tr('cs.clientNo')}</th><th>${tr('cs.clientName')}</th><th class="is-num">${tr('cs.amount')}</th><th>${tr('cs.dueDate')}</th><th>${tr('pay.receipt')}</th>${mayEdit() ? html`<th><span class="sr-only">${tr('sx.ct.actions')}</span></th>` : ''}</tr></thead>
      <tbody>${sh.items.map((i, k) => html`<tr><td>${k + 1}</td><td class="sx-mono"><a href="#/contracts/${encodeURIComponent(i.contractNo)}">${i.contractNo}</a></td><td><bdi>${i.clientName || '—'}</bdi></td>
        <td class="is-num">${money(i.amount)}</td><td>${dueText(i)}</td><td><span class="sx-mono" dir="ltr">${i.receiptNo || '—'}</span>${i.manual ? html` <span class="sx-tag is-gold">${tr('cs.manual')}</span>` : ''}</td>
        ${mayEdit() ? html`<td class="cw-row-acts">${i.kind !== 'extension' ? html`<button type="button" class="icon-btn" data-cs-remove="${sh._id}|${i.paymentId}" aria-label="${tr('cs.remove')} ${i.contractNo}">${icon('close')}</button>` : ''}</td>` : ''}</tr>`)}</tbody>
      <tfoot><tr><td colspan="3"><b>${tr('cs.total')}</b></td><td class="is-num"><b>${money(sh.total)}</b></td><td colspan="${mayEdit() ? 3 : 2}"></td></tr></tfoot></table></div>
    <div class="sx-actions"><button type="button" class="btn btn--primary" data-print="${sh._id}" ${sh.items.length ? '' : 'disabled'}>${icon('note')} ${sh.open ? tr('cs.printClose') : tr('cs.printAgain')}</button></div>
    ${sh.open ? html`<p class="hint">${tr('cs.printHint')}</p>` : ''}</section>`;

  function draw() {
    const d = s.data;
    render(main, html`<div class="sx-page"><header class="sx-head"><h1>${tr('cs.tab')}</h1></header>
      <div class="sx-toolbar" data-enter>
        <div class="field"><label for="csDay">${tr('cs.day')}</label><input id="csDay" type="date" class="input" value="${s.day}" max="${today()}" data-day></div>
        ${d && d.collectors.length > 1 || s.collector ? html`<div class="field"><label for="csWho">${tr('cs.collector')}</label><select id="csWho" class="input" data-who>
          <option value="">${tr('cs.everyone')}</option>${d.collectors.map((c) => html`<option value="${c}" ${c === s.collector ? 'selected' : ''}>${c}</option>`)}</select></div>` : ''}
      </div>
      <div data-enter>${s.err ? loadError(s.err) : !d ? html`<p class="cw-meta">${tr('rp.loading')}</p>`
        : d.sheets.length ? d.sheets.map(sheetCard) : html`<div class="sx-empty">${icon('note')}<p>${tr('cs.empty')}</p></div>`}</div></div>`);
  }

  async function load() {
    const n = ++s.seq;
    try {
      const q = new URLSearchParams({ day: s.day, ...(s.collector ? { collector: s.collector } : {}) });
      const [d] = await Promise.all([api('/collection-sheets?' + q), loadLists()]);
      if (n === s.seq) { s.data = d; s.err = null; draw(); }
    } catch (x) { if (n === s.seq) { s.err = x; draw(); } }
  }

  main.addEventListener('change', (e) => {
    if (e.target.matches('[data-day]')) { s.day = e.target.value || today(); s.collector = ''; load(); }
    if (e.target.matches('[data-who]')) { s.collector = e.target.value; load(); }
  }, on);
  main.addEventListener('click', async (e) => {
    if (e.target.closest('[data-retry]')) { load(); return; }
    const rm = e.target.closest('[data-cs-remove]');
    if (rm) {
      const [id, pid] = rm.dataset.csRemove.split('|');
      if (!(await confirmBox({ title: tr('cs.remove'), text: tr('cs.removeConfirm'), danger: true, ok: tr('cs.remove') }))) return;
      try { await api(`/collection-sheets/${encodeURIComponent(id)}/items/${encodeURIComponent(pid)}`, { method: 'DELETE' }); toast(tr('cs.removed')); await load(); }
      catch (x) { toast(errorText(x), 'error'); }
      return;
    }
    const b = e.target.closest('[data-print]');
    if (!b) return;
    b.disabled = true;
    try { const sh = await api(`/collection-sheets/${encodeURIComponent(b.dataset.print)}/print`, { method: 'POST' }); await printCollectionSheet(sh); await load(); }
    catch (x) { toast(errorText(x), 'error'); b.disabled = false; }
  }, on);
  window.addEventListener('ff:lang', draw, on);

  draw(); enterSection(main); load();
  return () => ac.abort();
}
