// "Today": where the dashboard opens. What waits for this employee (live counters), the money summary for
// those with the "summary" power, and shortcuts to their sections. Nothing here shows more than the server sent.
import { html, render, $ } from '../../../js/core/html.js';
import { api } from '../../../js/core/api.js';
import { tr, isAr } from '../../../js/core/i18n.js';
import { getUser } from '../../../js/core/session.js';
import { num, int, money, date, hijri, sep, count } from '../../../js/core/format.js';
import { icon } from '../../../js/ui/icons.js';
import { can, mySections, hasAnyAccess } from '../core/perms.js';
import { alerts } from '../ui/bell.js';
import { enterSection, countNow, tickTo, drawBars } from '../motion/staff-motion.js';
import { loadError } from '../ui/feedback.js';

// What can wait, which section it opens, who sees it (the server only counts what this person may see).
const WAITING = [
  ['bookings', 'ticket', '#/bookings/requests'], ['discounts', 'tag', '#/bookings/discounts'], ['chat', 'chat', '#/chat'],
  ['placeRequests', 'users', '#/trips/place-requests'], ['hajj', 'landmark', '#/hajj'], ['inbox', 'mail', '#/inbox'], ['contractRequests', 'note', '#/inbox/requests']
];

function greeting() {
  const h = new Date().getHours();
  return tr(h < 12 ? 'sx.morning' : h < 18 ? 'sx.afternoon' : 'sx.evening');
}

export function mount(main) {
  let alive = true;
  let summary = null, summaryErr = null;
  const u = getUser();
  const today = new Date().toLocaleDateString('en-CA');

  const waitingView = () => {
    const a = alerts();
    const list = WAITING.filter(([k]) => k in a);
    if (!list.length) return '';
    return html`<section class="sx-block" aria-labelledby="tdWait"><h2 id="tdWait" class="sx-h2">${tr('sx.waiting')}</h2>
      <div class="sx-tiles">${list.map(([k, ic, href]) => html`<a class="sx-tile ${a[k] ? 'is-hot' : ''}" href="${href}" data-enter data-wait="${k}">
        <span class="sx-tile-ico">${icon(ic)}</span>
        <b class="sx-tile-num num" data-count="${a[k] || 0}" data-now="${a[k] || 0}">${int(a[k] || 0)}</b>
        <span class="sx-tile-label">${tr('sx.wait.' + k)}</span></a>`)}</div></section>`;
  };

  const summaryView = () => {
    if (!can('summary')) return '';
    if (summaryErr) return html`<section class="sx-block">${loadError(summaryErr)}</section>`;
    if (!summary) return html`<section class="sx-block"><div class="sx-tiles">${[1, 2, 3, 4].map(() => html`<div class="sx-tile"><span class="sk" style="width:60%"></span><span class="sk sk--big" style="width:80%"></span></div>`)}</div></section>`;
    const s = summary, st = s.byStatus || {};
    const pct = s.purchasePrice ? Math.round((s.collected / s.purchasePrice) * 100) : 0;
    const nightsPct = s.nights ? s.nightsBalance / s.nights : 0;
    return html`<section class="sx-block" aria-labelledby="tdSum"><h2 id="tdSum" class="sx-h2">${tr('sx.contractsNow')}</h2>
      <div class="sx-stats">
        <div class="sx-stat" data-enter><span>${tr('ct.total')}</span><b class="num" data-count="${s.count}">${int(s.count)}</b>
          <small>${int(st.active || 0)} ${tr('ct.status.active')}${sep()}${int(st.paid || 0)} ${tr('ct.status.paid')}${sep()}${int(st.cancelled || 0)} ${tr('ct.status.cancelled')}</small></div>
        <div class="sx-stat" data-enter><span>${tr('ct.sold')}</span><b class="num">${money(s.purchasePrice)}</b><small>${tr('ct.deposits')}: ${money(s.deposits)}</small></div>
        <div class="sx-stat sx-stat--ring" data-enter><svg viewBox="0 0 44 44" class="sx-ring" aria-hidden="true"><circle cx="22" cy="22" r="18"/><circle cx="22" cy="22" r="18" class="is-val" data-ring="${pct / 100}"/></svg>
          <div><span>${tr('ct.collected')}</span><b class="num">${money(s.collected)}</b><small>${num(pct)}% ${tr('ct.ofSold')}</small></div></div>
        <a class="sx-stat ${s.overdueContracts ? 'is-warn' : ''}" href="#/contracts?overdue=1" data-enter><span>${tr('ct.outstanding')}</span><b class="num">${money(s.balance)}</b>
          <small>${s.overdueContracts ? html`${count('ct.overdueContracts', s.overdueContracts)}${sep()}${money(s.overdueAmount)}` : tr('ct.noOverdue')}</small></a>
        <div class="sx-stat" data-enter><span>${tr('ct.nights')}</span><b class="num"><span data-count="${s.nightsBalance}">${int(s.nightsBalance)}</span> <small>/ ${int(s.nights)}</small></b>
          <span class="sx-bar"><i data-bar style="width:${Math.round(nightsPct * 100)}%"></i></span><small>${tr('ct.nightsUsed')}: ${int(s.nightsUsed)}</small></div>
      </div></section>`;
  };

  const shortcuts = () => html`<section class="sx-block" aria-labelledby="tdGo"><h2 id="tdGo" class="sx-h2">${tr('sx.yourSections')}</h2>
    <div class="sx-shortcuts">${mySections().filter((s) => s.key !== 'today').map((s) => html`<a class="sx-shortcut" href="#${s.path}" data-enter>
      <span class="sx-tile-ico">${icon(s.icon)}</span><span>${tr(s.label)}</span>${icon('chevron', { cls: 'sx-go' })}</a>`)}</div></section>`;

  const draw = (first) => {
    if (!alive) return;
    render(main, html`<div class="sx-page sx-today">
      <header class="sx-head"><p class="sx-kicker">${date(today, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}${sep()}${hijri(today)}</p>
        <h1>${greeting()}${isAr() ? '، ' : ', '}<span dir="auto">${(u && (u.name || u.username) || '').split(/\s+/)[0]}</span></h1></header>
      ${hasAnyAccess() ? html`${waitingView()}${summaryView()}${shortcuts()}`
        : html`<div class="sx-empty sx-noaccess" data-enter>${icon('shield')}<p>${tr('st.noAccess')}</p></div>`}
    </div>`);
    if (first) enterSection(main);
    countNow(main, int);
    drawBars(main);
  };

  // live counters: tick to the new number in place (no redraw, nothing jumps)
  const onAlerts = () => {
    const a = alerts();
    const tiles = main.querySelectorAll('[data-wait]');
    const want = WAITING.filter(([k]) => k in a).length;
    if (tiles.length !== want) { draw(false); return; }
    tiles.forEach((t) => {
      const k = t.dataset.wait, n = a[k] || 0;
      tickTo($('[data-count]', t), n, int);
      t.classList.toggle('is-hot', !!n);
    });
  };

  draw(true);
  if (can('summary')) {
    api('/contracts/summary').then((s) => { summary = s; }).catch((e) => { summaryErr = e; }).then(() => draw(false));
  }
  const retry = (e) => { if (e.target.closest('[data-retry]')) { summaryErr = null; draw(false); api('/contracts/summary').then((s) => { summary = s; }).catch((x) => { summaryErr = x; }).then(() => draw(false)); } };
  main.addEventListener('click', retry);
  const onLang = () => draw(false);
  window.addEventListener('sx:alerts', onAlerts);
  window.addEventListener('ff:lang', onLang);
  return () => { alive = false; main.removeEventListener('click', retry); window.removeEventListener('sx:alerts', onAlerts); window.removeEventListener('ff:lang', onLang); };
}

