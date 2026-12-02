// Safe HTML building: every value put into html`` is escaped unless it is marked raw() (our own markup).
const RAW = Symbol('raw');

export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Trusted markup made by our own code (icons, other html`` results). Never pass data from the server. */
export const raw = (s) => ({ [RAW]: true, s: String(s ?? '') });

function part(v) {
  if (v == null || v === false) return '';
  if (Array.isArray(v)) return v.map(part).join('');
  if (typeof v === 'object' && v[RAW]) return v.s;
  return esc(v);
}

/** html`<p>${text}</p>` → a raw() value; arrays are joined; false/null/undefined print nothing. */
export function html(strings, ...values) {
  let out = strings[0];
  values.forEach((v, i) => { out += part(v) + strings[i + 1]; });
  return raw(out);
}

/** Put an html`` result into an element. */
export function render(el, view) {
  if (el) el.innerHTML = view && view[RAW] ? view.s : esc(view);
  return el;
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
