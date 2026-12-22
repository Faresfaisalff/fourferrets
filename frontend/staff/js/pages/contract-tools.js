// Contracts tools (staff-rebuild.md 5.2 item 9): import from Excel (preview first, then import), export to Excel
// (columns by what this employee may read; the server decides), client logins for everyone (Admin) with the
// list of usernames and temporary passwords. Same requests as frontend/staff/js/app.js@before-staff-switch 4644-4787.
import { html, render, $ } from '../../../js/core/html.js';
import { api, API_BASE } from '../../../js/core/api.js';
import { tr } from '../../../js/core/i18n.js';
import { getToken } from '../../../js/core/session.js';
import { num, int } from '../../../js/core/format.js';
import { icon } from '../../../js/ui/icons.js';
import { openDialog, confirmBox } from '../ui/dialog.js';
import { busy, errorText, toast } from '../ui/feedback.js';
import { countNow, enterItems } from '../motion/staff-motion.js';

/** Download a file the server makes (with the login), under the name the server gives. */
async function download(path, fallback) {
  const tk = getToken();
  const res = await fetch(API_BASE + path, { credentials: 'include', headers: tk ? { Authorization: 'Bearer ' + tk } : {} });
  if (!res.ok) { let m = ''; try { m = (await res.json()).error; } catch (e) { /* no body */ } throw Object.assign(new Error(m || tr('sx.err.generic')), { status: res.status }); }
  const blob = await res.blob();
  const name = ((res.headers.get('Content-Disposition') || '').match(/filename="([^"]+)"/) || [])[1] || fallback;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const exportContracts = () => download('/contracts/export', 'contracts.xlsx');

/* ---------- import ---------- */
export function openImport(onDone) {
  const d = openDialog({ title: tr('imp.title'), wide: true, body: html`<form class="ct-import" data-import novalidate>
    <p class="hint">${tr('sx.ct.impHint')}</p>
    <div class="field"><label for="impFile">${tr('sx.ct.impFile')}</label><input id="impFile" name="file" type="file" accept=".xlsx,.xls" required></div>
    <div class="sx-actions is-start"><button type="submit" class="btn btn--primary">${tr('sx.ct.impPreview')}</button></div>
    <div data-report aria-live="polite"></div></form>` });
  const f = $('[data-import]', d.el), box = $('[data-report]', f);
  let checked = null; // the file the preview was made from: only that one is imported
  f.file.addEventListener('change', () => { checked = null; render(box, ''); });
  const send = (dryRun) => {
    const file = dryRun ? f.file.files[0] : checked;
    if (!file) throw new Error(tr('imp.pick'));
    if (dryRun) checked = file;
    const fd = new FormData(); fd.append('file', file);
    return api('/contracts/import' + (dryRun ? '?dryRun=true' : ''), { method: 'POST', body: fd });
  };
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!f.file.files[0]) { f.file.focus(); render(box, html`<p class="form-msg is-error" role="alert">${tr('imp.pick')}</p>`); return; }
    await busy($('button[type="submit"]', f), async () => {
      render(box, html`<p class="cw-meta">${tr('imp.reading')}</p>`);
      try { render(box, report(await send(true), true)); countNow(box, int); }
      catch (x) { render(box, html`<p class="form-msg is-error" role="alert">${errorText(x)}</p>`); }
    });
  });
  box.addEventListener('click', async (e) => {
    const go = e.target.closest('[data-run]');
    if (!go) return;
    await busy(go, async () => {
      try { const r = await send(false); render(box, report(r, false)); countNow(box, int); f.file.value = ''; checked = null; toast(tr('imp.done')); if (onDone) onDone(); }
      catch (x) { render(box, html`${report.last || ''}<p class="form-msg is-error" role="alert">${errorText(x)}</p>`); }
    });
  });
}
function report(r, preview) {
  const stat = (label, n, warn) => html`<div class="sx-stat ${warn ? 'is-warn' : ''}"><span>${label}</span><b class="num" data-count="${n}">${int(n)}</b></div>`;
  const nothing = !r.toCreate.length && !r.toUpdate.length;
  const v = html`${preview ? '' : html`<div class="cw-alert is-green">${icon('check')} ${tr('imp.done')}</div>`}
    <div class="sx-stats">${stat(tr('imp.toCreate'), r.toCreate.length)}${stat(tr('imp.toUpdate'), r.toUpdate.length)}${stat(tr('imp.unchanged'), r.unchanged)}
      ${stat(tr('imp.skipped'), r.skipped.length)}${stat(tr('imp.warnings'), r.warnings.length, r.warnings.length)}</div>
    ${r.warnings.length ? html`<h4 class="cw-sub-h">${tr('imp.warnings')}</h4><div class="cw-scroll"><table class="cw-grid"><thead><tr><th>${tr('imp.row')}</th><th>${tr('ct.col.no')}</th><th>${tr('imp.message')}</th></tr></thead>
      <tbody>${r.warnings.map((w) => html`<tr><td class="sx-mono">${num(w.row)}</td><td class="sx-mono">${w.contractNo || '—'}</td><td dir="ltr">${w.message}</td></tr>`)}</tbody></table></div>` : ''}
    ${r.skipped.length ? html`<h4 class="cw-sub-h">${tr('imp.skipped')}</h4><ul class="ct-imp-list">${r.skipped.map((s) => html`<li>${tr('imp.row')} ${num(s.row)}${s.contractNo ? ` (${s.contractNo})` : ''}: <span dir="ltr">${s.reason}</span></li>`)}</ul>` : ''}
    ${r.toUpdate.length ? html`<h4 class="cw-sub-h">${tr('imp.toUpdate')}</h4><ul class="ct-imp-list">${r.toUpdate.map((u) => html`<li><span class="sx-mono">${u.contractNo}</span>: <span dir="ltr">${u.fields.join(', ')}</span></li>`)}</ul>` : ''}
    ${preview ? html`<div class="sx-actions is-start">${nothing ? html`<p class="hint">${tr('imp.nothing')}</p>` : html`<button type="button" class="btn btn--primary" data-run>${tr('imp.confirm')}</button>`}</div>` : ''}`;
  report.last = v;
  return v;
}

/* ---------- client logins for everyone (Admin) ---------- */
// guessable: only new passwords for unused logins still on the old "@ + contract number" password.
export function openBulkLogins({ guessable = false, onDone } = {}) {
  let running = false;
  const title = tr(guessable ? 'bl.oldTitle' : 'bl.title'), startText = tr(guessable ? 'bl.oldStart' : 'bl.start');
  const d = openDialog({ title, body: html`<div class="ct-bulk">
    ${guessable ? html`<p class="hint">${tr('bl.oldHint')}</p>`
      : html`<p class="hint">${tr('bl.hint')}</p><ul><li>${tr('bl.p1')}</li><li>${tr('bl.p2')}</li><li>${tr('bl.p3')}</li></ul>
    <label class="sx-check"><input type="checkbox" data-reset> ${tr('bl.reset')}</label>`}
    <div class="cw-alert is-gold">${icon('alert')} ${tr('bl.warn')}</div>
    <div class="sx-actions"><button type="button" class="btn btn--line" data-dlg-close>${tr('ct.cancelEdit')}</button><button type="button" class="btn btn--primary" data-start>${startText}</button></div>
    <div data-progress aria-live="polite"></div></div>`,
  beforeClose: () => !running || confirmBox({ title, text: tr('sx.ct.bulkRunning'), ok: tr('sx.ok') }) });
  const box = $('[data-progress]', d.el), start = $('[data-start]', d.el);
  start.addEventListener('click', async () => {
    if (!(await confirmBox({ title, text: tr(guessable ? 'bl.oldConfirm' : 'bl.confirm'), ok: startText }))) return;
    start.disabled = true;
    let job;
    try { job = await api('/contracts/logins/bulk', { method: 'POST', body: guessable ? { guessable: true } : { resetUnused: $('[data-reset]', d.el).checked } }); }
    catch (x) { render(box, html`<p class="form-msg is-error" role="alert">${errorText(x)}</p>`); start.disabled = false; return; }
    running = true;
    const tick = async () => {
      if (!d.el.isConnected) { running = false; return; }
      let s;
      try { s = await api('/contracts/logins/bulk/' + job.jobId); } catch (x) { running = false; render(box, html`<p class="form-msg is-error">${errorText(x)}</p>`); return; }
      const pct = s.total ? Math.round((s.done / s.total) * 100) : 0;
      if (!s.finished) { render(box, html`<p>${tr('bl.working')} ${num(s.done)} / ${s.total ? num(s.total) : '…'}</p><span class="sx-bar"><i style="width:${pct}%"></i></span>`); setTimeout(tick, 1000); return; }
      running = false;
      if (s.error) { render(box, html`<p class="form-msg is-error">${s.error}</p>`); return; }
      if (onDone) onDone();
      render(box, html`<div class="cw-alert is-green">${icon('check')} <b>${tr('bl.done').replace('{a}', num(s.accounts)).replace('{n}', num(s.created)).replace('{r}', num(s.reset))}</b></div>
        <div class="sx-actions is-start"><button type="button" class="btn btn--primary" data-file>${tr('bl.download')}</button></div><p class="hint">${tr('bl.keep')}</p>`);
      enterItems(box.children);
      const get = () => download('/contracts/logins/bulk/' + encodeURIComponent(job.jobId) + '/file', 'client-logins.xlsx').catch((x) => toast(errorText(x), 'error'));
      $('[data-file]', box).addEventListener('click', get);
      get();
    };
    tick();
  });
}
