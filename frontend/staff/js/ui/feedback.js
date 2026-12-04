// Feedback that is the same everywhere (staff-rebuild.md 8.1 item 4): a save button can't be pressed twice,
// errors keep what was typed and show where they belong, short notes (toasts) confirm what happened.
import { html, render, $ } from '../../../js/core/html.js';
import { tr } from '../../../js/core/i18n.js';
import { icon } from '../../../js/ui/icons.js';
import { shake } from '../../../js/motion/motion.js';

/** The words to show for a failed request (never a raw technical message for "no connection"). */
export function errorText(err) {
  if (!err) return tr('sx.err.generic');
  if (err.status === 0) return tr('api.offline');
  if (err.status === 403) return err.message && !/^Request failed/.test(err.message) ? err.message : tr('sx.err.forbidden');
  if (err.status === 409) return tr('sx.err.conflict');
  return err.message && !/^Request failed/.test(err.message) ? err.message : tr('sx.err.generic');
}

/** Run a save: the button is disabled and shows it is working until the answer arrives. Returns fn's result. */
export async function busy(btn, fn) {
  if (btn && btn.dataset.busy) return undefined;
  if (btn) { btn.dataset.busy = '1'; btn.disabled = true; btn.classList.add('is-busy'); btn.setAttribute('aria-busy', 'true'); }
  try { return await fn(); }
  finally { if (btn && btn.isConnected) { delete btn.dataset.busy; btn.disabled = false; btn.classList.remove('is-busy'); btn.removeAttribute('aria-busy'); } }
}

/** A saved button briefly turns into a check. */
export function doneTick(btn) {
  if (!btn) return;
  btn.classList.remove('is-done'); void btn.offsetWidth; btn.classList.add('is-done');
  setTimeout(() => btn.classList.remove('is-done'), 1200);
}

/** Show an error inside a form: next to the field the server named (err.field), else in the form's message box. */
export function showError(form, err) {
  const text = errorText(err);
  form.querySelectorAll('.field.is-error').forEach((f) => f.classList.remove('is-error'));
  form.querySelectorAll('.field-err').forEach((e) => e.remove());
  const input = err && err.field ? form.querySelector(`[name="${CSS.escape(err.field)}"]`) : null;
  const field = input && input.closest('.field');
  if (field) {
    field.classList.add('is-error');
    const p = document.createElement('p');
    p.className = 'field-err'; p.id = 'err-' + Math.random().toString(36).slice(2);
    p.textContent = text;
    field.appendChild(p);
    input.setAttribute('aria-describedby', p.id);
    input.setAttribute('aria-invalid', 'true');
    input.focus();
    shake(field);
    return;
  }
  const box = form.querySelector('[data-msg]');
  if (box) { box.textContent = text; box.className = 'form-msg is-error'; box.setAttribute('role', 'alert'); shake(box); }
  else toast(text, 'error');
}

/** A short note at the bottom of the screen. kind: 'ok' | 'error' | 'info'. */
export function toast(text, kind = 'ok') {
  let host = $('#sxToasts');
  if (!host) {
    host = document.createElement('div');
    host.id = 'sxToasts'; host.className = 'sx-toasts';
    host.setAttribute('role', 'status'); host.setAttribute('aria-live', 'polite');
    document.body.appendChild(host);
  }
  const t = document.createElement('div');
  t.className = `sx-toast is-${kind}`;
  render(t, html`${icon(kind === 'error' ? 'alert' : kind === 'ok' ? 'check' : 'bell')}<span>${text}</span>`);
  host.appendChild(t);
  requestAnimationFrame(() => t.classList.add('is-in'));
  setTimeout(() => { t.classList.remove('is-in'); setTimeout(() => t.remove(), 300); }, kind === 'error' ? 6000 : 3200);
}

/** A whole area that failed to load: the reason and a "Try again" button. */
export const loadError = (err) => html`<div class="sx-empty is-error" role="alert">${icon('alert')}<p>${errorText(err)}</p>
  <button type="button" class="btn btn--line" data-retry>${tr('sx.retry')}</button></div>`;

/** Nothing to show (an invitation, not a dead end). */
export const empty = (text, action) => html`<div class="sx-empty">${icon('check')}<p>${text}</p>${action || ''}</div>`;
