// Windows (contract details, forms, confirmations). Built on <dialog>: the browser keeps the keyboard inside
// and Escape closes it. A window with its own address (#/contracts/123) is opened and closed through the
// address, so back (browser or Android) closes it and a refresh opens it again (staff-rebuild.md 8.1 item 1).
import { html, render, $ } from '../../../js/core/html.js';
import { tr } from '../../../js/core/i18n.js';
import { icon } from '../../../js/ui/icons.js';
import { growFrom } from '../motion/staff-motion.js';

let lastOrigin = null;
// Remember what was clicked, so a window opened by that click can grow out of it.
document.addEventListener('click', (e) => { lastOrigin = e.target.closest('[data-key], button, a') || null; }, true);

/**
 * Open a window. Returns { el, body, close, setBody }.
 *   title: text · body: html`` · wide: true for big windows · onClose(): called once after it closed
 *   origin: the element it grows from (default: the element just clicked)
 *   beforeClose(): async, false keeps it open (a form with unsaved changes asks first)
 */
export function openDialog({ title, body, wide = false, onClose, origin, label, beforeClose } = {}) {
  const d = document.createElement('dialog');
  d.className = 'sx-dialog' + (wide ? ' is-wide' : '');
  const titleId = 'dlg-' + Math.random().toString(36).slice(2);
  d.setAttribute('aria-labelledby', titleId);
  render(d, html`<div class="sx-dialog-box">
    <div class="sx-dialog-head"><h2 id="${titleId}">${title || label || ''}</h2>
      <button type="button" class="icon-btn" data-dlg-close aria-label="${tr('nx.close')}">${icon('close')}</button></div>
    <div class="sx-dialog-body" data-dlg-body>${body || ''}</div></div>`);
  document.body.appendChild(d);
  let closed = false;
  const close = () => { if (!closed && d.open) d.close(); };
  // the person asked to close (×, backdrop, Escape): ask the form first when it has unsaved changes
  const askClose = async () => { if (beforeClose && !(await beforeClose())) return; close(); };
  d.addEventListener('cancel', (e) => { if (beforeClose) { e.preventDefault(); askClose(); } });
  d.addEventListener('close', () => {
    if (closed) return; closed = true;
    d.classList.add('is-leaving');
    setTimeout(() => d.remove(), 200);
    if (onClose) onClose();
  });
  d.addEventListener('click', (e) => {
    if (e.target === d || e.target.closest('[data-dlg-close]')) askClose(); // the dimmed backdrop or the ×
  });
  d.showModal();
  document.documentElement.classList.add('sx-modal-open');
  d.addEventListener('close', () => { if (!document.querySelector('dialog.sx-dialog[open]')) document.documentElement.classList.remove('sx-modal-open'); });
  growFrom($('.sx-dialog-box', d), origin === undefined ? lastOrigin : origin);
  return { el: d, body: $('[data-dlg-body]', d), close, setBody: (v) => render($('[data-dlg-body]', d), v) };
}

/** Ask before a serious action. Resolves true (go ahead) or false. With reason: resolves the typed reason or null. */
export function confirmBox({ title, text, ok, danger = false, reason = false, reasonLabel } = {}) {
  return new Promise((resolve) => {
    let answer = reason ? null : false;
    const dlg = openDialog({
      title,
      body: html`<form class="sx-confirm" data-confirm novalidate>
        ${text ? html`<p>${text}</p>` : ''}
        ${reason ? html`<div class="field"><label for="cfReason">${reasonLabel || tr('sx.reason')}</label><textarea id="cfReason" name="reason" required></textarea></div>` : ''}
        <p class="form-msg" data-msg></p>
        <div class="sx-actions"><button type="button" class="btn btn--line" data-dlg-close>${tr('sx.cancel')}</button>
          <button type="submit" class="btn ${danger ? 'btn--danger' : 'btn--primary'}">${ok || tr('sx.ok')}</button></div></form>`,
      onClose: () => resolve(answer)
    });
    const form = $('[data-confirm]', dlg.el);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (reason) {
        const v = form.reason.value.trim();
        if (!v) { const m = $('[data-msg]', form); m.textContent = tr('sx.reasonNeeded'); m.className = 'form-msg is-error'; form.reason.focus(); return; }
        answer = v;
      } else answer = true;
      dlg.close();
    });
    (reason ? form.reason : $('button[type="submit"]', form)).focus();
  });
}

/**
 * A window that belongs to an address under a list: routeDialog('#/contracts').
 *   show(build): opens (or refreshes) the window; build(dialog) fills it
 *   hide(): closes it without changing the address (the address already moved on)
 * Closing it by ×, Escape or the backdrop goes back to the list: one step back when the list opened it,
 * otherwise (a link, a refresh) the list's address replaces the window's.
 */
export function routeDialog(listHash) {
  let dlg = null;
  let fromList = false;
  let leaving = false;
  return {
    /** Call when the page's address changes; wasList = the address before was the list. */
    note(wasList) { fromList = wasList; },
    show(opts) {
      if (dlg) { if (opts.title) $('h2', dlg.el).textContent = opts.title; dlg.setBody(opts.body || ''); return dlg; }
      dlg = openDialog({ ...opts, onClose: () => {
        dlg = null;
        if (leaving) { leaving = false; return; }
        if (fromList && history.length > 1) history.back(); else location.replace(listHash);
      } });
      return dlg;
    },
    hide() { if (dlg) { leaving = true; dlg.close(); } },
    get open() { return !!dlg; },
    get current() { return dlg; }
  };
}
