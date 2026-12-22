// Contracts (staff-rebuild.md 5.2, items 5-9): search by field, filters, sort, pages, the "same contract no. /
// mobile / name" bar, picking many contracts for a collector, and the contract window at #/contracts/<no>
// (opened over the list, so the search and filters are kept). Same requests and rules as the first dashboard
// (frontend/staff/js/app.js@before-staff-switch 3136-3460, 8338-8413).
import { html, render, $, $$ } from '../../../js/core/html.js';
import { api } from '../../../js/core/api.js';
import { tr } from '../../../js/core/i18n.js';
import { num, int, money, date, sep, count } from '../../../js/core/format.js';
import { loadLists, values as listValues, label as listLabel } from '../../../js/core/lists.js';
import { icon } from '../../../js/ui/icons.js';
import { can, isAdmin, canReadPart, canAddContracts } from '../core/perms.js';
import { loadCollectors, collectors, collectorOptions } from '../core/collectors.js';
import { table, skeletonRows } from '../ui/table.js';
import { routeDialog, confirmBox } from '../ui/dialog.js';
import { busy, toast, errorText, loadError } from '../ui/feedback.js';
import { enterSection } from '../motion/staff-motion.js';
import { statusBadge, openContractWindow } from './contract-window.js';

export const stay = true; // #/contracts and #/contracts/<no> are one page: the window opens over the list

const FILTERS = ['status', 'office', 'collector', 'purchaseType', 'umrahStatus', 'trip'];
const canFilterByTrip = () => isAdmin() || can('reserve') || can('discount') || can('bookings');
const FILTERS_KEY = 'ff_ct_filters';

let s = null;        // this visit's state (reset on every mount)
let dlg = null;      // the contract window (routeDialog)
let main = null;
let ac = null;       // this visit's listeners on the shared page area (removed when the page closes)

export async function mount(el, { params, query }) {
  main = el;
  s = {
    q: { q: '', field: 'all', status: '', office: '', collector: '', purchaseType: '', umrahStatus: '', trip: '', overdue: query.overdue === '1', sort: '-contractDate', page: 1 },
    data: null, err: null, loading: true, sel: new Set(), offices: [], trips: [], autoOpened: '', alive: true, collMsg: ''
  };
  try { s.filtersOpen = localStorage.getItem(FILTERS_KEY) === '1' || s.q.overdue; } catch (e) { s.filtersOpen = s.q.overdue; }
  dlg = routeDialog('#/contracts');
  ac = new AbortController();
  frame(true);
  wireMain();
  if (canReadPart('team')) loadCollectors().then(() => { if (s && s.alive) drawCollectorBits(); });
  loadLists();
  // Unused client logins still on the old guessable password: the Admin gets a notice with a one-click fix.
  if (isAdmin()) api('/contracts/logins/guessable').then((r) => { if (s && s.alive) { s.oldLogins = r.count; drawOldLogins(); } }).catch(() => {});
  await load();
  if (params.no) openWindow(params.no, null, { pay: query.pay });
  const onLang = () => { frame(false); drawRows(); if (dlg.open) openWindow(dlg.no, dlg.matches, { redraw: true }); };
  window.addEventListener('ff:lang', onLang);
  window.addEventListener('sx:contract-changed', reloadQuiet);
  return () => {
    s.alive = false;
    ac.abort();
    clearTimeout(timer);
    dlg.hide();
    window.removeEventListener('ff:lang', onLang);
    window.removeEventListener('sx:contract-changed', reloadQuiet);
  };
}

/** The address changed inside this page: a contract window opened, switched or closed. */
export function update({ params, query = {} }) {
  if (!s) return;
  // opened from the list: closing goes one step back (switching contracts inside the window keeps that)
  if (params.no) { if (!dlg.open) dlg.note(true); openWindow(params.no, dlg.open ? dlg.matches : matchesFor(params.no), { pay: query.pay }); }
  else dlg.hide();
}

function openWindow(no, matches, opts = {}) {
  dlg.no = no; dlg.matches = matches || null;
  openContractWindow(dlg, no, { matches: dlg.matches, query: s.q.q, ...opts });
}

function drawOldLogins() {
  const box = $('[data-old-logins]', main);
  if (!box) return;
  render(box, s.oldLogins > 0 ? html`<div class="cw-alert is-gold" role="status">${icon('alert')} <span>${tr('bl.old').replace('{n}', num(s.oldLogins))}</span>
    <button type="button" class="btn btn--primary" data-old-logins-go>${tr('bl.oldBtn')}</button></div>` : '');
}

/* ---------- loading ---------- */
function params(extra = {}) {
  const p = new URLSearchParams({ sort: s.q.sort, page: s.q.page, limit: 50, ...extra });
  ['q', 'status', 'office', 'collector', 'purchaseType', 'umrahStatus'].forEach((k) => { if (s.q[k]) p.set(k, s.q[k]); });
  if (s.q.q && s.q.field && s.q.field !== 'all') p.set('field', s.q.field);
  if (s.q.trip && canFilterByTrip()) p.set('trip', s.q.trip);
  if (s.q.overdue) p.set('overdue', '1');
  return p;
}
let seq = 0;
async function load({ animate = false } = {}) {
  const my = ++seq;
  s.loading = !s.data; s.err = null;
  if (!s.data) drawRows();
  try {
    const d = await api('/contracts?' + params());
    if (my !== seq || !s.alive) return;
    s.data = d; s.offices = d.offices || []; s.trips = d.trips || [];
  } catch (e) { if (my !== seq || !s.alive) return; s.err = e; }
  s.loading = false;
  drawFilters();
  drawRows(animate);
}
// after a save in the window: refresh the list in place (no jump, no animation)
const reloadQuiet = () => { if (s && s.alive) load(); };

/* ---------- the page frame (head, search, filters, bars) ---------- */
function frame(first) {
  const actions = [];
  if (canAddContracts()) actions.push(html`<button type="button" class="btn btn--primary" data-new>${tr('ct.new')}</button>`);
  const tools = [];
  if (can('import')) tools.push(html`<button type="button" class="sx-menu-item" data-import>${tr('ct.import')}</button>`);
  if (can('export')) tools.push(html`<button type="button" class="sx-menu-item" data-export>${tr('ct.export')}</button>`);
  if (isAdmin()) tools.push(html`<button type="button" class="sx-menu-item" data-logins>${tr('bl.title')}</button>`);
  render(main, html`<div class="sx-page sx-contracts">
    <header class="sx-head"><h1>${tr('admin.tabContracts')}</h1>
      <p class="sx-kicker" data-results aria-live="polite"></p>
      <div class="sx-head-actions">${actions}
        ${tools.length ? html`<div class="sx-more"><button type="button" class="btn btn--line" data-tools aria-expanded="false" aria-haspopup="true">${tr('sx.ct.tools')} ${icon('chevron', { cls: 'sx-down' })}</button>
          <div class="sx-more-menu" data-tools-menu hidden>${tools}</div></div>` : ''}</div></header>
    ${isAdmin() ? html`<div data-old-logins></div>` : ''}
    <div class="sx-toolbar" data-enter>
      <div class="sx-search" role="search">
        <div class="sx-seg" role="group" aria-label="${tr('sx.ct.searchIn')}" data-fields></div>
        <label class="sr-only" for="ctQ">${tr('ct.search')}</label>
        <span class="sx-search-box">${icon('search')}<input id="ctQ" type="search" autocomplete="off" data-q value="${s.q.q}"></span>
      </div>
      <button type="button" class="btn btn--line sx-filter-btn" data-filter-btn aria-expanded="${s.filtersOpen}" aria-controls="ctFilters">${icon('sort')} ${tr('ct.filters')} <span class="sx-badge" data-filter-n hidden></span></button>
    </div>
    <div class="sx-filters ${s.filtersOpen ? 'is-open' : ''}" id="ctFilters" data-filters></div>
    <p class="sx-note" data-own hidden>${tr('ct.ownOnlyNote')}</p>
    <div class="sx-dupbar" data-dup hidden></div>
    ${can('assignCollector') ? html`<div class="sx-collbar" data-coll></div>` : ''}
    <div data-rows></div>
  </div>`);
  drawFields();
  drawFilters();
  drawCollectorBits();
  drawOldLogins();
  if (first) enterSection(main);
  wireSearch();
}

function drawFields() {
  const box = $('[data-fields]', main);
  if (!box) return;
  if (s.q.field === 'phone' && !canReadPart('client')) s.q.field = 'all';
  const fields = ['all', 'contractNo', 'ref', 'name', ...(canReadPart('client') ? ['phone'] : [])];
  render(box, html`${fields.map((f) => html`<button type="button" data-field="${f}" aria-pressed="${s.q.field === f}" class="${s.q.field === f ? 'is-on' : ''}">${tr(f === 'all' ? 'sx.ct.all' : 'ct.what.' + f)}</button>`)}`);
  const input = $('[data-q]', main);
  input.placeholder = tr(s.q.field === 'all' ? (canReadPart('client') ? 'ct.search' : 'ct.searchNoPhone') : 'ct.searchBy.' + s.q.field);
  input.inputMode = ['phone', 'contractNo', 'ref'].includes(s.q.field) ? 'numeric' : 'text';
}

function drawFilters() {
  const box = $('[data-filters]', main);
  if (!box) return;
  const sel = (key, label, opts, show = true) => (show ? html`<div class="field"><label for="ctf-${key}">${label}</label><select id="ctf-${key}" data-filter="${key}">
    ${opts.map(([v, l]) => html`<option value="${v}" ${String(s.q[key]) === String(v) ? html`selected` : ''}>${l}</option>`)}</select></div>` : '');
  const collNames = collectors().map((x) => x.name);
  if (s.q.collector && s.q.collector !== '__none' && !collNames.includes(s.q.collector)) collNames.push(s.q.collector);
  const today = new Date().toLocaleDateString('en-CA');
  const trips = s.q.trip && !['any', 'none'].includes(s.q.trip) && !s.trips.some((x) => x._id === s.q.trip) ? [...s.trips, { _id: s.q.trip, destination: '…', start: '', contracts: 0 }] : s.trips;
  render(box, html`<div class="sx-filter-grid">
    ${sel('status', tr('ct.col.status'), [['', tr('ct.allStatuses')], ...['active', 'paid', 'finished', 'expired', 'cancelled', 'gift', 'blocked', 'archived'].map((v) => [v, tr('ct.status.' + v)])])}
    ${sel('office', tr('ct.col.office'), [['', tr('ct.allOffices')], ...s.offices.map((o) => [o, o])], canReadPart('team'))}
    ${sel('collector', tr('ct.f.collector'), [['', tr('cs.allCollectors')], ['__none', tr('cs.noCollector')], ...collNames.map((n) => [n, n])], canReadPart('team'))}
    ${sel('purchaseType', tr('ct.col.type'), [['', tr('ct.allTypes')], ...listValues('purchaseType').map((v) => [v, listLabel('purchaseType', v)])], canReadPart('payments'))}
    ${sel('umrahStatus', tr('ct.col.umrah'), [['', tr('ct.allUmrah')], ['booked', tr('ct.umrah.booked')], ['used', tr('ct.umrah.used')]], canReadPart('nights'))}
    ${sel('trip', tr('pr.trip'), [['', tr('ct.allTrips')], ['any', tr('ct.tripAny')], ['none', tr('ct.tripNone')],
      ...trips.map((x) => [x._id, `${x.destination}${sep()}${x.start ? date(x.start) : ''}${x.start && x.start < today ? ' (' + tr('ct.tripDeparted') + ')' : ''} — ${count('ct.tripContracts', x.contracts)}`])], canFilterByTrip())}
    ${canReadPart('payments') ? html`<label class="sx-check"><input type="checkbox" data-filter="overdue" ${s.q.overdue ? html`checked` : ''}> ${tr('ct.overdueOnly')}</label>` : ''}
    <button type="button" class="btn btn--quiet" data-clear-filters>${tr('sx.ct.clearFilters')}</button>
  </div>`);
  const n = FILTERS.filter((k) => s.q[k]).length + (s.q.overdue ? 1 : 0);
  const b = $('[data-filter-n]', main);
  if (b) { b.textContent = num(n); b.hidden = !n; }
}

function drawCollectorBits() {
  const bar = $('[data-coll]', main);
  if (!bar) return;
  const n = s.sel.size, total = s.data ? s.data.total : 0;
  render(bar, html`<span class="sx-collbar-title">${icon('users')} ${tr('cs.title')}</span>
    <span class="sx-collbar-n ${n ? 'is-on' : ''}" aria-live="polite">${tr('cs.selected').replace('{n}', num(n))}</span>
    ${total > 0 && n < total ? html`<button type="button" class="btn btn--quiet" data-sel-all>${tr('cs.selectAll').replace('{n}', num(Math.min(total, 5000)))}</button>` : ''}
    ${n ? html`<button type="button" class="btn btn--quiet" data-sel-clear>${tr('cs.clear')}</button>` : ''}
    <span class="sx-collbar-go"><label class="sr-only" for="csColl">${tr('ct.f.collector')}</label><select id="csColl" data-coll-name>${collectorOptions('')}</select>
      <button type="button" class="btn btn--primary" data-assign ${n ? '' : html`disabled`}>${tr('cs.assign')}</button></span>
    ${s.collMsg ? html`<span class="form-msg is-ok">${s.collMsg}</span>` : ''}`);
  bar.classList.toggle('has-sel', !!n);
}

/* ---------- the rows ---------- */
let tbl = null;
function columns() {
  const S = canReadPart;
  const d = s.data || { rows: [] };
  const exact = d.rows.filter((r) => r.exact);
  const dups = exact.length > 1;
  return [
    { key: 'contractNo', label: tr('ct.col.no'), sort: true, primary: true, cell: (r) => html`<span class="sx-mono">${num(r.contractNo)}</span>${r.username ? html` <span class="sx-linked" role="img" title="@${r.username}" aria-label="${tr('sx.ct.linked')}"></span>` : ''}${r.ref ? html`<small class="sx-sub">${tr('ct.refShort')} ${num(r.ref)}</small>` : ''}` },
    { key: 'clientName', label: tr('ct.col.client'), sort: true, cell: (r) => html`<b class="sx-name"><bdi>${r.clientName || '—'}</bdi></b>${r.phone ? html`<small class="sx-sub" dir="ltr">${r.phone}</small>` : ''}
      ${dups && r.exact ? html`<span class="sx-dup-tags">${(r.exactBy || []).map((f) => html`<span class="sx-dup">= ${tr('ct.field.' + f)}</span>`)}</span>` : ''}` },
    S('team') && { key: 'office', label: tr('ct.col.office'), sort: true, hideSm: true, cell: (r) => html`<bdi>${r.office || '—'}</bdi>` },
    S('team') && { key: 'collector', label: tr('ct.f.collector'), hideSm: true, hideMd: true, cell: (r) => (r.collector ? html`<bdi>${r.collector}</bdi>` : html`<span class="sx-muted">—</span>`) },
    S('payments') && { key: 'purchaseType', label: tr('ct.col.type'), hideSm: true, hideMd: true, cell: (r) => (r.purchaseType ? tr('ct.type.' + r.purchaseType) : '—') },
    S('payments') && { key: 'purchasePrice', label: tr('ct.col.price'), sort: true, num: true, cell: (r) => money(r.purchasePrice) },
    S('payments') && { key: 'paidPercent', label: tr('ct.col.paid'), sort: true, num: true, cell: (r) => html`<span class="sx-paid"><i style="width:${Math.max(0, Math.min(100, r.paidPercent || 0))}%"></i></span>${num(r.paidPercent ?? 0)}%` },
    S('payments') && { key: 'balance', label: tr('ct.col.balance'), sort: true, num: true, cell: (r) => html`${money(r.balance)}${r.overdueCount ? html`<small class="sx-overdue">${tr('ct.overdueN').replace('{n}', num(r.overdueCount))}</small>` : ''}` },
    S('nights') && { key: 'nightsBalance', label: tr('ct.col.nights'), sort: true, num: true, cell: (r) => html`<span class="${r.nightsBalance < 0 ? 'sx-neg' : ''}">${int(r.nightsBalance)}</span>` },
    S('nights') && { key: 'umrahStatus', label: tr('ct.col.umrah'), hideSm: true, hideMd: true, cell: (r) => (r.umrahStatus ? tr('ct.umrah.' + r.umrahStatus) : '—') },
    S('contract') && { key: 'endOfContract', label: tr('ct.col.end'), sort: true, hideSm: true, cell: (r) => date(r.endOfContract) },
    { key: 'status', label: tr('ct.col.status'), sort: true, cell: (r) => html`${statusBadge(r.status)}${r.blocked ? html` <span class="sx-tag is-red">${tr('blk.badge')}</span>` : ''}${r.archived ? html` <span class="sx-tag">${tr('arc.badge')}</span>` : ''}` }
  ].filter(Boolean);
}

function drawRows(animate = false) {
  const box = $('[data-rows]', main);
  if (!box) return;
  const results = $('[data-results]', main);
  if (s.err) { render(box, loadError(s.err)); tbl = null; return; }
  if (s.loading || !s.data) { render(box, skeletonRows(10, 6)); tbl = null; return; }
  const d = s.data;
  if (results) results.textContent = count('ct.results', d.total);
  const own = $('[data-own]', main); if (own) own.hidden = !d.ownOnly;
  // several contracts with exactly the same contract no. / Ref / mobile / name: say so and offer to compare
  const exact = d.rows.filter((r) => r.exact);
  const dup = $('[data-dup]', main);
  if (dup) {
    dup.hidden = exact.length < 2;
    if (exact.length > 1) render(dup, html`<span>${icon('alert')} ${count('ct.dupFound', exact.length).replace('{what}', matchWhat(exact))}</span>
      <a class="btn btn--line" href="#/contracts/${encodeURIComponent(exact[0].contractNo)}">${tr('ct.dupCompare')}</a>`);
  }
  const anyFilter = s.q.q || FILTERS.some((k) => s.q[k]) || s.q.overdue;
  const [sk, dir] = s.q.sort.startsWith('-') ? [s.q.sort.slice(1), 'desc'] : [s.q.sort, 'asc'];
  const opts = {
    columns: columns(), rows: d.rows, key: (r) => r.contractNo, sort: { key: sk, dir },
    page: d.page, pages: d.pages, total: d.total, caption: tr('admin.tabContracts'),
    empty: tr(anyFilter ? 'ct.noResults' : 'ct.noContracts'),
    selectable: can('assignCollector'), selected: s.sel,
    onSort: (k, dr) => { s.q.sort = (dr === 'desc' ? '-' : '') + k; s.q.page = 1; load({ animate: true }); },
    onPage: (p) => { s.q.page = p; load(); main.scrollIntoView({ block: 'start' }); },
    onSelect: () => drawCollectorBits(),
    onOpen: (r) => { location.hash = '#/contracts/' + encodeURIComponent(r.contractNo); }
  };
  if (tbl && box.querySelector('.sx-table, .sx-empty')) tbl.update(opts, { animate });
  else tbl = table(box, opts);
  // rows the same as the search (exact match): tinted
  if (exact.length > 1) exact.forEach((r) => { const tr_ = box.querySelector(`tr[data-key="${CSS.escape(String(r.contractNo))}"]`); if (tr_) tr_.classList.add('is-dup'); });
}

// "mobile number" / "name" / ... when every match shares the same thing, otherwise "search".
function matchWhat(rows) {
  const common = ['phone', 'name', 'contractNo', 'ref'].find((f) => rows.every((r) => (r.exactBy || []).includes(f)));
  return tr(common ? 'ct.what.' + common : 'ct.what.search');
}
// The contracts the window can step through: the exact matches it belongs to, else this page's results.
function matchesFor(no) {
  if (!s.data || !s.q.q) return null;
  const rows = s.data.rows;
  const exact = rows.filter((r) => r.exact);
  const pool = exact.length > 1 && exact.some((r) => r.contractNo === no) ? exact : rows;
  if (pool.length < 2 || !pool.some((r) => r.contractNo === no)) return null;
  return { q: s.q.q, exact: pool === exact, what: pool === exact ? matchWhat(exact) : '', list: pool.map((r) => ({ contractNo: r.contractNo, clientName: r.clientName })) };
}

/* ---------- what the person does ---------- */
let timer = null;
/** The search box (drawn again with the frame). */
function wireSearch() {
  const input = $('[data-q]', main);
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      s.q.q = input.value.trim(); s.q.page = 1;
      await load({ animate: true }); // typing only lists the matches; Enter opens the first one (owner's choice)
    }, 350);
  });
  input.addEventListener('keydown', async (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault(); clearTimeout(timer);
    const q = input.value.trim();
    if (q !== s.q.q) { s.q.q = q; s.q.page = 1; await load(); }
    if (s.data && s.data.rows.length) { s.autoOpened = q; location.hash = '#/contracts/' + encodeURIComponent(s.data.rows[0].contractNo); }
  });
}

/** Clicks, changes and keys on the page (once per visit). */
function wireMain() {
  const on = { signal: ac.signal };
  main.addEventListener('click', async (e) => {
    const t = e.target;
    const f = t.closest('[data-field]');
    if (f) { s.q.field = f.dataset.field; s.q.page = 1; s.autoOpened = ''; drawFields(); $('[data-q]', main).focus(); if (s.q.q) load({ animate: true }); return; }
    if (t.closest('[data-filter-btn]')) {
      s.filtersOpen = !s.filtersOpen;
      $('[data-filters]', main).classList.toggle('is-open', s.filtersOpen);
      t.closest('[data-filter-btn]').setAttribute('aria-expanded', String(s.filtersOpen));
      try { localStorage.setItem(FILTERS_KEY, s.filtersOpen ? '1' : '0'); } catch (x) { /* ignore */ }
      if (s.filtersOpen) $('[data-filters] select', main)?.focus();
      return;
    }
    if (t.closest('[data-clear-filters]')) { FILTERS.forEach((k) => { s.q[k] = ''; }); s.q.overdue = false; s.q.page = 1; drawFilters(); load({ animate: true }); return; }
    if (t.closest('[data-retry]')) { load(); return; }
    const tools = t.closest('[data-tools]');
    const menu = $('[data-tools-menu]', main);
    if (tools && menu) { menu.hidden = !menu.hidden; tools.setAttribute('aria-expanded', String(!menu.hidden)); if (!menu.hidden) $('button', menu).focus(); return; }
    if (menu && !menu.hidden && !t.closest('[data-tools-menu]')) { menu.hidden = true; $('[data-tools]', main).setAttribute('aria-expanded', 'false'); }
    if (t.closest('[data-new]')) { (await import('./contract-forms.js')).openContractForm(null, { offices: s.offices, onSaved: (no) => { s.q = { ...s.q, q: '', status: '', office: '', purchaseType: '', umrahStatus: '', overdue: false, page: 1 }; frame(false); load(); location.hash = '#/contracts/' + encodeURIComponent(no); } }); return; }
    if (t.closest('[data-import]')) { if (menu) menu.hidden = true; (await import('./contract-tools.js')).openImport(() => load()); return; }
    if (t.closest('[data-export]')) { if (menu) menu.hidden = true; busy(t.closest('[data-export]'), () => import('./contract-tools.js').then((m) => m.exportContracts())).catch((x) => toast(errorText(x), 'error')); return; }
    if (t.closest('[data-old-logins-go]')) { (await import('./contract-tools.js')).openBulkLogins({ guessable: true, onDone: () => api('/contracts/logins/guessable').then((r) => { if (s && s.alive) { s.oldLogins = r.count; drawOldLogins(); } }).catch(() => {}) }); return; }
    if (t.closest('[data-logins]')) { if (menu) menu.hidden = true; (await import('./contract-tools.js')).openBulkLogins(); return; }
    // collector bar
    if (t.closest('[data-sel-all]')) {
      try { const d = await api('/contracts?' + params({ idsOnly: '1' })); d.contractNos.forEach((n) => s.sel.add(n)); drawRows(); drawCollectorBits(); } catch (x) { toast(errorText(x), 'error'); }
      return;
    }
    if (t.closest('[data-sel-clear]')) { s.sel.clear(); drawRows(); drawCollectorBits(); return; }
    const go = t.closest('[data-assign]');
    if (go) {
      const name = $('[data-coll-name]', main).value, n = s.sel.size;
      if (!n) return;
      const ok = await confirmBox({ title: tr('cs.title'), text: name ? count('cs.confirm', n).replace('{c}', name) : count('cs.confirmClear', n), ok: tr('cs.assign') });
      if (!ok) return;
      await busy(go, async () => {
        try {
          const r = await api('/contracts/collector-bulk', { method: 'POST', body: { contractNos: [...s.sel], collector: name } });
          s.sel.clear();
          s.collMsg = '✓ ' + count('cs.done', r.matched).replace('{c}', name || tr('cs.nobody'));
          await load(); drawCollectorBits();
          setTimeout(() => { if (s) { s.collMsg = ''; drawCollectorBits(); } }, 5000);
        } catch (x) { toast(errorText(x), 'error'); }
      });
    }
  }, on);
  main.addEventListener('change', (e) => {
    const f = e.target.closest('[data-filter]');
    if (!f) return;
    const k = f.dataset.filter;
    s.q[k] = k === 'overdue' ? f.checked : f.value;
    s.q.page = 1;
    drawFilters();
    load({ animate: true });
  }, on);
  main.addEventListener('keydown', (e) => {
    const menu = $('[data-tools-menu]', main);
    if (e.key === 'Escape' && menu && !menu.hidden) { menu.hidden = true; $('[data-tools]', main).focus(); }
  }, on);
}
