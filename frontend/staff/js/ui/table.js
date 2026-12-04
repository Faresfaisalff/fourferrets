// Lists of records (contracts, bookings, clients...): a real table on a laptop that turns into cards on a phone
// (each cell shows its column name), sortable headers, paging, optional row selection with a bulk bar.
// Rows are matched by data-key so a sort or filter the person asked for slides rows to their new places.
import { html, render, $, $$ } from '../../../js/core/html.js';
import { tr } from '../../../js/core/i18n.js';
import { num } from '../../../js/core/format.js';
import { icon } from '../../../js/ui/icons.js';
import { flipRows, enterItems } from '../motion/staff-motion.js';

/**
 * table(el, {
 *   columns: [{ key, label, cell(row) → html``|text, sort: true, num: true, hideSm: true, primary: true }],
 *   rows, key(row) → string, sort: { key, dir: 'asc'|'desc' }, onSort(key, dir),
 *   page, pages, total, onPage(n), selectable: true, selected: Set, onSelect(set),
 *   onOpen(row, el), empty: text, caption: text (for screen readers)
 * })
 * Returns { update(partialOptions, { animate }) }.
 */
export function table(el, opts) {
  let o = { ...opts };
  const draw = (animate) => {
    const play = animate ? flipRows(el) : null;
    const before = animate ? null : new Set($$('[data-key]', el).map((r) => r.dataset.key));
    render(el, view(o));
    if (play) play();
    else if (before && before.size) enterItems($$('[data-key]', el).filter((r) => !before.has(r.dataset.key)));
  };
  el.addEventListener('click', (e) => {
    const s = e.target.closest('[data-sort]');
    if (s) {
      const k = s.dataset.sort;
      const dir = o.sort && o.sort.key === k && o.sort.dir === 'asc' ? 'desc' : 'asc';
      o.sort = { key: k, dir };
      if (o.onSort) o.onSort(k, dir);
      return;
    }
    const pg = e.target.closest('[data-page]');
    if (pg) { if (o.onPage) o.onPage(Number(pg.dataset.page)); return; }
    if (e.target.closest('input[type="checkbox"], a, button, label')) return;
    const row = e.target.closest('[data-key]');
    if (row && o.onOpen) o.onOpen(o.rows.find((r) => String(o.key(r)) === row.dataset.key), row);
  });
  el.addEventListener('keydown', (e) => {
    const row = e.target.closest('tr[data-key]');
    if (row && e.target === row && (e.key === 'Enter' || e.key === ' ') && o.onOpen) { e.preventDefault(); o.onOpen(o.rows.find((r) => String(o.key(r)) === row.dataset.key), row); }
  });
  el.addEventListener('change', (e) => {
    if (!o.selectable) return;
    const sel = o.selected || new Set();
    const cb = e.target;
    if (cb.matches('[data-select-all]')) o.rows.forEach((r) => (cb.checked ? sel.add(String(o.key(r))) : sel.delete(String(o.key(r)))));
    else if (cb.matches('[data-select]')) cb.checked ? sel.add(cb.value) : sel.delete(cb.value);
    else return;
    o.selected = sel;
    draw(false);
    if (o.onSelect) o.onSelect(sel);
  });
  draw(false);
  return { update(next, { animate = false } = {}) { o = { ...o, ...next }; draw(animate); } };
}

function view(o) {
  const cols = o.columns;
  if (!o.rows.length) return html`<div class="sx-empty">${icon('search')}<p>${o.empty || tr('sx.noResults')}</p></div>`;
  const sel = o.selected || new Set();
  const allOn = o.rows.length && o.rows.every((r) => sel.has(String(o.key(r))));
  const sortAttr = (c) => (o.sort && o.sort.key === c.key ? (o.sort.dir === 'asc' ? 'ascending' : 'descending') : 'none');
  return html`<div class="sx-table-wrap"><table class="sx-table">
    ${o.caption ? html`<caption class="sr-only">${o.caption}</caption>` : ''}
    <thead><tr>
      ${o.selectable ? html`<th class="is-check" scope="col"><input type="checkbox" data-select-all aria-label="${tr('sx.selectPage')}" ${allOn ? html`checked` : ''}></th>` : ''}
      ${cols.map((c) => html`<th scope="col" class="${c.num ? 'is-num' : ''} ${c.hideSm ? 'hide-sm' : ''} ${c.hideMd ? 'hide-md' : ''}" ${c.sort ? html`aria-sort="${sortAttr(c)}"` : ''}>
        ${c.sort ? html`<button type="button" class="sx-sort" data-sort="${c.key}">${c.label}${icon('sort')}</button>` : c.label}</th>`)}
    </tr></thead>
    <tbody>${o.rows.map((r) => {
      const k = String(o.key(r));
      return html`<tr data-key="${k}" class="${sel.has(k) ? 'is-selected' : ''}" ${o.onOpen ? html`tabindex="0"` : ''}>
        ${o.selectable ? html`<td class="is-check"><input type="checkbox" data-select value="${k}" aria-label="${tr('sx.selectRow')}" ${sel.has(k) ? html`checked` : ''}></td>` : ''}
        ${cols.map((c) => html`<td class="${c.num ? 'is-num' : ''} ${c.primary ? 'is-primary' : ''} ${c.hideSm ? 'hide-sm' : ''} ${c.hideMd ? 'hide-md' : ''}" data-label="${c.primary ? '' : c.label}"><span class="sx-cell">${c.cell ? c.cell(r) : r[c.key] ?? ''}</span></td>`)}
      </tr>`;
    })}</tbody></table></div>
    ${o.pages > 1 ? pager(o) : ''}`;
}

function pager(o) {
  const p = o.page || 1, n = o.pages;
  const nums = [...new Set([1, p - 1, p, p + 1, n])].filter((x) => x >= 1 && x <= n).sort((a, b) => a - b);
  return html`<nav class="sx-pager" aria-label="${tr('sx.pages')}">
    <button type="button" class="btn btn--quiet" data-page="${p - 1}" ${p <= 1 ? html`disabled` : ''} aria-label="${tr('sx.prev')}">${icon('chevron', { cls: 'is-back' })}</button>
    ${nums.map((x, i) => html`${i && x - nums[i - 1] > 1 ? html`<span aria-hidden="true">…</span>` : ''}<button type="button" class="btn btn--quiet ${x === p ? 'is-on' : ''}" data-page="${x}" ${x === p ? html`aria-current="page"` : ''}>${num(x)}</button>`)}
    <button type="button" class="btn btn--quiet" data-page="${p + 1}" ${p >= n ? html`disabled` : ''} aria-label="${tr('sx.next')}">${icon('chevron')}</button>
    ${o.total != null ? html`<span class="sx-pager-total">${tr('sx.total').replace('{n}', num(o.total))}</span>` : ''}
  </nav>`;
}

/** Placeholder rows shaped like the real ones while a list loads. */
export const skeletonRows = (rows = 8, cols = 5) => html`<div class="sx-sk" aria-hidden="true">${Array.from({ length: rows }, () =>
  html`<div class="sx-sk-row">${Array.from({ length: cols }, (_, i) => html`<span class="sk" style="width:${[30, 18, 14, 12, 16, 10][i % 6] + 6}%"></span>`)}</div>`)}</div>`;
