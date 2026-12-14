// Reports ("reports"; staff-rebuild.md 5.7 item 22): pick a report, set its filters, see it, print it or download
// it for Excel. Every report comes back as columns + rows + totals, and each employee only sees the contract parts
// they may read (the server decides). Same requests and wording as frontend/staff/js/app.js@before-staff-switch 5382-5607.
import { html, render, raw, $, $$ } from '../../../js/core/html.js';
import { api } from '../../../js/core/api.js';
import { tr, L, lang } from '../../../js/core/i18n.js';
import { num, money, date, sep, rarr, count, plural, toArabicDigits } from '../../../js/core/format.js';
import { icon } from '../../../js/ui/icons.js';
import { errorText, loadError } from '../ui/feedback.js';
import { printPage } from '../ui/print.js';
import { enterSection, enterItems, countNow } from '../motion/staff-motion.js';

const GROUPS = ['contracts', 'money', 'trips', 'hajj'];
const n1 = (v) => (v === null || v === undefined || v === '' || isNaN(v) ? '—' : Number(v).toLocaleString(lang() === 'ar' ? 'ar-EG' : 'en-US', { maximumFractionDigits: 1 }));

export function mount(main) {
  const s = { list: [], trips: [], seasons: [], id: '', filters: {}, filtersFor: '', data: null, run: 0, alive: true };
  const ac = new AbortController(), on = { signal: ac.signal };
  const rep = () => s.list.find((r) => r.id === s.id);

  function defaults(r) {
    const t0 = new Date().toLocaleDateString('en-CA'), f = {};
    if (r.filters.includes('groupBy')) f.groupBy = r.groupBy[0];
    if (r.filters.includes('days')) f.days = '90';
    if (r.filters.includes('months')) f.months = '12';
    if (r.filters.includes('trip') && !r.filters.includes('from')) { const next = s.trips.filter((x) => x.start >= t0).sort((a, b) => a.start.localeCompare(b.start))[0] || s.trips[0]; f.trip = next ? next._id : ''; }
    if (r.id === 'payments') { f.from = t0.slice(0, 8) + '01'; f.to = t0; }
    if (r.filters.includes('season')) f.season = s.seasons[0] ? s.seasons[0]._id : '';
    if (r.id === 'trips') f.from = t0;
    return f;
  }
  // a value as people read it (statuses, methods, months... in words)
  function text(key, v, groupKey) {
    if (v === null || v === undefined || v === '') return '';
    const k = key === 'group' ? groupKey : key;
    if (v === '—') return '—';
    if (k === 'status') return tr(['registered', 'won', 'lost', 'booked'].includes(v) ? 'hj.st.' + v : ['pending', 'approved', 'rejected', 'confirmed'].includes(v) ? 'rp.st.' + v : 'ct.status.' + v);
    if (k === 'hajjType') return tr(v === 'lottery' ? 'hj.lottery' : 'hj.direct');
    const map = { gender: 'hj.', relation: 'hj.rel.', flag: 'rp.flag.', method: 'pay.m.', city: 'city.', age: 'age.', visaBy: 'rp.visaBy.', umrahStatus: 'ct.umrah.', purchaseType: 'ct.type.' };
    if (map[k]) return tr(map[k] + v);
    if (k === 'gift') return v === 'yes' ? tr('ct.status.gift') : '';
    if (k === 'month' || k === 'endMonth' || (key === 'group' && groupKey === 'month')) {
      if (v === 'overdue') return tr('rp.overdue');
      const d = new Date(v + '-01T00:00:00');
      if (!isNaN(d)) { const t = d.toLocaleDateString(lang() === 'ar' ? 'ar-EG' : 'en-US', { month: 'long', year: 'numeric' }); return lang() === 'ar' ? toArabicDigits(t) : t; }
    }
    if (k === 'day') return date(v);
    if (k === 'staff' && v === 'client') return tr('rp.byClient');
    return String(v);
  }
  const head = (c, d) => (c.key === 'group' ? tr('rp.g.' + (d.groupKey || 'group')) : tr('rp.c.' + c.key));
  const isNum = (c) => ['money', 'num', 'pct'].includes(c.type);
  function cell(c, r, d) {
    const v = r[c.key];
    if (c.type === 'money') return money(v || 0);
    if (c.type === 'num') return v === undefined || v === null ? '—' : n1(v);
    if (c.type === 'pct') return `${n1(v || 0)}%`;
    if (c.type === 'date') return v ? date(v) : '—';
    if (c.key === 'contractNo' && v) return html`<a class="sx-mono" href="#/contracts/${encodeURIComponent(v)}">${v}</a>`;
    if (c.key === 'phone' && v) return html`<span dir="ltr">${v}</span>`;
    if (c.key === 'extra') return html`${r.icon || ''} ${lang() === 'ar' && r.extraAr ? r.extraAr : v}${r.unit === 'night' ? html` <small class="sx-muted">(${tr('ep.perNight')})</small>` : ''}`;
    return html`<span dir="auto">${text(c.key, v, d.groupKey)}</span>`;
  }
  function table(d) {
    const cols = d.columns || [], tot = cols.some((c) => d.totals && d.totals[c.key] !== undefined);
    return html`${(d.summary || []).length ? html`<div class="sx-stats">${d.summary.map((x) => html`<div class="sx-stat"><span>${tr('rp.c.' + x.key)}</span><b class="num">${x.type === 'money' ? money(x.value) : n1(x.value)}</b></div>`)}</div>` : ''}
      ${d.rows.length ? html`<p class="hint">${count('rp.rowsN', d.rows.length)}${d.truncated ? html`${sep()}${tr('rp.truncated')}` : ''}</p>
        <div class="sx-table-wrap rp-wrap" tabindex="0" role="region" aria-label="${tr('rp.r.' + d.id)}"><table class="sx-table rp-table"><caption class="sr-only">${tr('rp.r.' + d.id)}</caption><thead><tr>${cols.map((c) => html`<th scope="col" class="${isNum(c) ? 'is-num' : ''}">${head(c, d)}</th>`)}</tr></thead>
          <tbody>${d.rows.map((r) => html`<tr>${cols.map((c) => html`<td class="${isNum(c) ? 'is-num' : ''}" data-label="${head(c, d)}">${cell(c, r, d)}</td>`)}</tr>`)}</tbody>
          ${tot ? html`<tfoot><tr>${cols.map((c, i) => { const v = d.totals[c.key]; return html`<td class="${v !== undefined ? 'is-num' : ''}">${v !== undefined ? (c.type === 'money' ? money(v) : c.type === 'pct' ? `${n1(v)}%` : n1(v)) : i === 0 ? html`<b>${tr('rp.total')}</b>` : ''}</td>`; })}</tr></tfoot>` : ''}</table></div>`
        : html`<div class="sx-empty">${icon('chart')}<p>${tr('rp.empty')}</p></div>`}`;
  }
  function filterText() {
    const r = rep(), f = s.filters, bits = [];
    if (f.trip) { const x = s.trips.find((y) => y._id === f.trip); if (x) bits.push(`${tr('rp.f.trip')}: ${L(x.destination)} ${x.start}`); }
    if (f.season) { const x = s.seasons.find((y) => y._id === f.season); if (x) bits.push(`${tr('hj.season')}: ${x.year}`); }
    if (f.from || f.to) bits.push(`${f.from || '…'} ${rarr()} ${f.to || '…'}`);
    if (f.status) bits.push(tr('ct.status.' + f.status));
    if (f.days) bits.push(plural(Number(f.days) > 0 ? 'rp.f.nextDays' : 'rp.f.pastDays', Math.abs(f.days)).replace('{n}', Math.abs(f.days)));
    if (f.months) bits.push(plural('rp.f.nextMonths', f.months).replace('{n}', f.months));
    if (f.groupBy && r) bits.push(`${tr('rp.f.groupBy')}: ${tr('rp.g.' + f.groupBy)}`);
    return bits.join(sep());
  }

  function frame() {
    render(main, html`<div class="sx-page"><header class="sx-head"><h1>${tr('rp.title')}</h1><p class="sx-kicker">${tr('rp.hint')}</p></header>
      <nav class="rp-picker" aria-label="${tr('rp.title')}">${GROUPS.map((g) => { const l = s.list.filter((r) => r.group === g); if (!l.length) return '';
        return html`<div class="rp-group"><span class="cw-label">${tr('rp.grp.' + g)}</span><div>${l.map((r) => html`<button type="button" class="rp-pick ${r.id === s.id ? 'is-on' : ''}" data-rp="${r.id}" aria-pressed="${r.id === s.id}">${tr('rp.r.' + r.id)}</button>`)}</div></div>`; })}</nav>
      <section class="sx-card rp-box"><div data-rp-filters></div><div data-rp-out aria-live="polite"></div></section></div>`);
    enterSection(main);
    drawFilters();
  }
  function drawFilters() {
    const box = $('[data-rp-filters]', main), r = rep();
    if (!box) return;
    if (!r) { render(box, ''); render($('[data-rp-out]', main), html`<div class="sx-empty">${icon('chart')}<p>${tr('rp.none')}</p></div>`); return; }
    if (s.filtersFor !== r.id) { s.filters = defaults(r); s.filtersFor = r.id; }
    const f = s.filters, sel = (k, label, opts) => html`<div class="field"><label for="rf-${k}">${label}</label><select id="rf-${k}" data-f="${k}">${opts.map(([v, l]) => html`<option value="${v}" ${String(f[k] || '') === String(v) ? html`selected` : ''}>${l}</option>`)}</select></div>`;
    const parts = [];
    if (r.filters.includes('trip')) parts.push(sel('trip', tr('rp.f.trip'), [...(r.filters.includes('from') || r.id === 'remaining' ? [['', tr('rp.f.allTrips')]] : []), ...s.trips.map((x) => [x._id, `${L(x.destination)}${sep()}${date(x.start)}${x.tripNo ? `${sep()}#${x.tripNo}` : ''}`])]));
    if (r.filters.includes('season')) parts.push(sel('season', tr('hj.season'), [['', tr('hj.allSeasons')], ...s.seasons.map((x) => [x._id, x.year])]));
    if (r.filters.includes('from')) parts.push(html`<div class="field"><label for="rf-from">${tr(r.id === 'contracts' ? 'rp.f.contractFrom' : r.id === 'revenue' ? 'rp.f.endFrom' : r.id === 'usage' ? 'rp.f.usedFrom' : 'rp.f.from')}</label><input id="rf-from" class="input" type="date" data-f="from" value="${f.from || ''}"></div>
      <div class="field"><label for="rf-to">${tr('rp.f.to')}</label><input id="rf-to" class="input" type="date" data-f="to" value="${f.to || ''}"></div>`);
    if (r.filters.includes('status')) parts.push(sel('status', tr('ct.col.status'), [['', tr('ct.allStatuses')], ...['active', 'paid', 'finished', 'expired', 'cancelled'].map((x) => [x, tr('ct.status.' + x)])]));
    if (r.filters.includes('days')) parts.push(sel('days', tr('rp.f.days'), ['30', '60', '90', '180', '365', '-30', '-90', '-365'].map((d) => [d, count(Number(d) > 0 ? 'rp.f.nextDays' : 'rp.f.pastDays', Math.abs(d))])));
    if (r.filters.includes('months')) parts.push(sel('months', tr('rp.f.months'), ['3', '6', '12', '24'].map((m) => [m, count('rp.f.nextMonths', m)])));
    if (r.filters.includes('groupBy')) parts.push(sel('groupBy', tr('rp.f.groupBy'), r.groupBy.map((g) => [g, tr('rp.g.' + g)])));
    render(box, html`<p class="rp-desc">${tr('rp.d.' + r.id)}</p><div class="rp-filters">${parts}
      <span class="sx-actions"><button type="button" class="btn btn--line" data-rp-print>${tr('pr.print')}</button><button type="button" class="btn btn--primary" data-rp-dl>${tr('rp.download')}</button></span></div>`);
  }
  async function run() {
    const r = rep(), out = $('[data-rp-out]', main);
    if (!r || !out) return;
    const p = new URLSearchParams(); Object.entries(s.filters).forEach(([k, v]) => { if (v) p.set(k, v); });
    const my = ++s.run;
    render(out, html`<div class="sx-sk">${[1, 2, 3, 4, 5].map(() => html`<div class="sx-sk-row"><span class="sk" style="width:30%"></span><span class="sk" style="width:15%"></span><span class="sk" style="width:20%"></span></div>`)}</div>`);
    let d;
    try { d = await api(`/reports/${encodeURIComponent(r.id)}?${p}`); } catch (e) { if (my === s.run && s.alive) render(out, loadError(e)); return; }
    if (my !== s.run || !s.alive) return; // a newer report was asked for meanwhile
    s.data = d;
    render(out, table(d));
    countNow(out, n1);
    enterItems($$('.sx-stat, tbody tr', out));
  }
  // a CSV file that opens in Excel (Arabic kept)
  function download() {
    const d = s.data; if (!d) return;
    // text that starts like a formula (= + - @) is kept as text, so Excel never runs it
    const safe = (x) => (/^[=+\-@\t\r]/.test(x) ? "'" + x : x);
    const cols = d.columns, q = (x) => { x = safe(String(x)); return /[",\n\r]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
    const val = (c, r) => { const v = r[c.key]; if (isNum(c)) return v === undefined || v === null ? '' : String(Number(v)); if (c.key === 'extra') return lang() === 'ar' && r.extraAr ? r.extraAr : v || ''; return text(c.key, v, d.groupKey); };
    const lines = [cols.map((c) => q(head(c, d))).join(',')];
    d.rows.forEach((r) => lines.push(cols.map((c) => (isNum(c) ? val(c, r) : q(val(c, r)))).join(',')));
    if (cols.some((c) => d.totals && d.totals[c.key] !== undefined)) lines.push(cols.map((c, i) => (d.totals[c.key] !== undefined ? String(d.totals[c.key]) : i === 0 ? q(tr('rp.total')) : '')).join(','));
    (d.summary || []).forEach((x) => lines.push(q(tr('rp.c.' + x.key)) + ',' + Number(x.value)));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = `report-${d.id}-${new Date().toLocaleDateString('en-CA')}.csv`;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  main.addEventListener('click', (e) => {
    const p = e.target.closest('[data-rp]');
    if (p) { s.id = p.dataset.rp; s.data = null; $$('[data-rp]', main).forEach((b) => { const onn = b.dataset.rp === s.id; b.classList.toggle('is-on', onn); b.setAttribute('aria-pressed', String(onn)); }); drawFilters(); run(); return; }
    if (e.target.closest('[data-rp-print]') && s.data) printPage(tr('rp.r.' + s.data.id), filterText(), html`<div class="rp-print">${table(s.data)}</div>`);
    if (e.target.closest('[data-rp-dl]')) download();
    if (e.target.closest('[data-retry]')) run();
  }, on);
  main.addEventListener('change', (e) => { const el = e.target.closest('[data-f]'); if (el) { s.filters[el.dataset.f] = el.value; run(); } }, on);

  (async () => {
    render(main, html`<div class="sx-page"><div class="sx-sk"><div class="sx-sk-row"><span class="sk" style="width:40%"></span></div></div></div>`);
    let d;
    try { d = await api('/reports'); } catch (e) { if (s.alive) render(main, html`<div class="sx-page">${loadError(e)}</div>`); return; }
    if (!s.alive) return;
    s.list = d.reports || []; s.trips = d.trips || []; s.seasons = d.seasons || [];
    if (!s.list.some((r) => r.id === s.id)) s.id = s.list[0] ? s.list[0].id : '';
    frame(); run();
  })();
  const onLang = () => { if (!s.list.length) return; frame(); if (s.data) { render($('[data-rp-out]', main), table(s.data)); } };
  window.addEventListener('ff:lang', onLang);
  return () => { s.alive = false; ac.abort(); window.removeEventListener('ff:lang', onLang); };
}
