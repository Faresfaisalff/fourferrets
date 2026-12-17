// Alerts (staff-rebuild.md 5.9 item 26): every 30 s the server counts what waits for this employee
// (GET /api/alerts, only what they may see). The counts go on the side menu, the bell and the page title.
// A new client booking request (for those with "booking alerts") rings the bell, plays a short sound, shows a
// card, and a system notification when the dashboard is in the background. Same rules and the same
// "already seen" times (ff_seen_<user>_<tab>) as the first dashboard (frontend/staff/js/app.js@before-staff-switch 7282-7363).
import { html, render, $ } from '../../../js/core/html.js';
import { api } from '../../../js/core/api.js';
import { tr } from '../../../js/core/i18n.js';
import { getUser } from '../../../js/core/session.js';
import { count, date, num, rarr, sep } from '../../../js/core/format.js';
import { icon } from '../../../js/ui/icons.js';
import { bookingAlertsOn } from '../core/perms.js';
import { ring, dropIn, pop } from '../motion/staff-motion.js';

export const SEEN = ['inbox', 'hajj', 'reservations'];
// the kinds of waiting things that add up on the bell and in the page title
const KINDS = ['chat', 'discounts', 'inbox', 'contractRequests', 'hajj', 'bookings', 'placeRequests', 'staffBookings', 'finalApprovals'];
const seenKey = (tab) => `ff_seen_${getUser()?.username}_${tab}`;
const getSeen = (tab) => { try { return localStorage.getItem(seenKey(tab)) || ''; } catch (e) { return ''; } };
/** The employee opened that section: its "new since" count starts again. */
export function markSeen(tab) { try { localStorage.setItem(seenKey(tab), new Date().toISOString()); } catch (e) { /* ignore */ } refresh(); }

let last = {};
let timer = null;
let baseTitle = '';
export const alerts = () => last;

/** Start checking (once, after the access is known). */
export function startAlerts() {
  baseTitle = baseTitle || document.title;
  stopAlerts();
  refresh();
  timer = setInterval(refresh, 30000);
}
export function stopAlerts() { if (timer) clearInterval(timer); timer = null; }

export async function refresh() {
  if (!getUser() || getUser().role === 'client') return;
  const q = new URLSearchParams();
  SEEN.forEach((tab) => { const v = getSeen(tab); if (v) q.set(tab, v); });
  const popOn = bookingAlertsOn();
  if (popOn) { if (!getSeen('bookingsPop')) { try { localStorage.setItem(seenKey('bookingsPop'), new Date().toISOString()); } catch (e) { /* ignore */ } } q.set('bookingsSince', getSeen('bookingsPop')); }
  let a;
  try { a = await api('/alerts?' + q); } catch (e) { return; }
  const was = last;
  last = a || {};
  if (popOn && (last.newBookings || []).length) {
    try { localStorage.setItem(seenKey('bookingsPop'), new Date(last.newBookings[0].createdAt).toISOString()); } catch (e) { /* ignore */ }
    announce(last.newBookings);
  }
  const total = KINDS.reduce((s, k) => s + (last[k] || 0), 0);
  document.title = (total ? `(${total}) ` : '') + baseTitle;
  drawBell(total, was);
  window.dispatchEvent(new CustomEvent('sx:alerts', { detail: { alerts: last, previous: was } }));
}

/** The sentence for one kind of alert: "3 conversations waiting for an answer". */
export const alertText = (k, n) => (k === 'placeRequests' ? tr('al.placeRequests').replace('{n}', num(n)) : count('al.' + k, n));

function drawBell(total, was) {
  const btn = $('[data-bell]');
  if (!btn) return;
  const c = $('[data-bell-count]', btn);
  const n = total > 99 ? '99+' : num(total);
  if (c.textContent !== n) { c.textContent = n; if (total) pop(c); }
  c.hidden = !total;
  btn.setAttribute('aria-label', tr('sn.notifications') + (total ? ` (${num(total)})` : ''));
  const before = KINDS.reduce((s, k) => s + (was[k] || 0), 0);
  if (total > before && Object.keys(was).length) ring(btn);
  if ($('[data-bell-panel]:not([hidden])')) drawPanel();
}

/* ---------- the bell's panel: booking requests (newest first) and the other waiting things ---------- */
const SECTION_OF = { finalApprovals: '#/bookings/requests', staffBookings: '#/bookings', chat: '#/chat', discounts: '#/bookings/discounts', inbox: '#/inbox', contractRequests: '#/inbox/requests', hajj: '#/hajj', bookings: '#/bookings/requests', placeRequests: '#/trips/place-requests' };
const ICON_OF = { finalApprovals: 'check', staffBookings: 'ticket', chat: 'chat', discounts: 'tag', inbox: 'mail', contractRequests: 'note', hajj: 'landmark', bookings: 'ticket', placeRequests: 'users' };

export async function drawPanel(p = $('[data-bell-panel]'), { page = false } = {}) {
  if (!p) return;
  const a = last;
  let requests = [];
  if (bookingAlertsOn() && a.bookings) { try { requests = await api('/reservations/awaiting'); } catch (e) { /* the counts still show */ } }
  const newest = requests.slice().sort((x, y) => String(y.createdAt).localeCompare(String(x.createdAt))).slice(0, 6);
  const byStaff = a.staffBookingList || []; // trips employees booked: each opens its contract (that marks it seen)
  const rows = Object.keys(SECTION_OF).filter((k) => a[k] && !(k === 'bookings' && newest.length) && !(k === 'staffBookings' && byStaff.length));
  if (!p.isConnected) return; // the page changed while the list was loading
  render(p, html`${page ? '' : html`<div class="sx-bell-head"><b>${tr('sn.notifications')}</b><a href="#/notifications" data-bell-close>${tr('sx.seeAll')}</a></div>`}
    ${newest.map((r) => html`<a class="sx-bell-row is-booking" href="#/bookings/requests?id=${encodeURIComponent(r._id)}" data-bell-close>
      ${icon('ticket')}<span><b><bdi>${r.clientName || ''}</bdi>${sep()}${r.destination || ''}</b>
      <small>${date(r.start)} ${rarr()} ${date(r.end)}${sep()}${count('nb.seats', r.seats || 1)}${sep()}${ago(r.createdAt)}</small></span></a>`)}
    ${byStaff.map((r) => html`<a class="sx-bell-row is-booking" href="#/contracts/${encodeURIComponent(r.contractNo)}" data-bell-close>
      ${icon('ticket')}<span><b>${tr('sb.booked').replace('{u}', '@' + r.by)} <bdi>${r.clientName || ''}</bdi>${sep()}${r.destination || ''}</b>
      <small>${date(r.start)}${sep()}${count('nb.seats', r.seats || 1)}${sep()}${ago(r.createdAt)}</small></span></a>`)}
    ${rows.map((k) => html`<a class="sx-bell-row" href="${SECTION_OF[k]}" data-bell-close aria-label="${alertText(k, a[k])}">${icon(ICON_OF[k])}<span><b>${tr('sx.wait.' + k)}</b></span>
      <span class="sx-count">${num(a[k])}</span></a>`)}
    ${!newest.length && !rows.length && !byStaff.length ? html`<p class="sx-bell-none">${icon('check')} ${tr('nf.none')}</p>` : ''}`);
}

const ago = (d) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(d)) / 60000));
  return m < 60 ? tr('sx.agoMin').replace('{n}', num(m)) : m < 1440 ? tr('sx.agoHour').replace('{n}', num(Math.round(m / 60))) : date(d);
};

export function initBell() {
  const btn = $('[data-bell]');
  const panel = $('[data-bell-panel]');
  if (!btn || !panel) return;
  const close = () => { panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!panel.hidden) { close(); return; }
    panel.hidden = false; btn.setAttribute('aria-expanded', 'true');
    render(panel, html`<p class="sx-bell-none">…</p>`);
    dropIn(panel);
    drawPanel();
  });
  panel.addEventListener('click', (e) => { if (e.target.closest('[data-bell-close]')) close(); });
  document.addEventListener('click', (e) => { if (!panel.hidden && !panel.contains(e.target) && !btn.contains(e.target)) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { close(); btn.focus(); } });
  window.addEventListener('ff:lang', () => { if (!panel.hidden) drawPanel(); drawBell(KINDS.reduce((s, k) => s + (last[k] || 0), 0), last); });
}

/* ---------- a new client booking request ---------- */
function announce(list) {
  ring($('[data-bell]'));
  // a short two-note sound (only after the employee has used the page: browsers block sound before that)
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.18].forEach((d, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = i ? 880 : 660;
      g.gain.setValueAtTime(0.08, ctx.currentTime + d);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + d + 0.25);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + d); o.stop(ctx.currentTime + d + 0.26);
    });
  } catch (e) { /* no sound */ }
  const r = list[0];
  // a card that slides in at the corner
  const card = document.createElement('div');
  card.className = 'sx-popup';
  card.setAttribute('role', 'alert');
  render(card, html`${icon('ticket')}<div><b>${list.length > 1 ? count('nb.titleMany', list.length) : tr('nb.title')}</b>
    <span><bdi>${r.clientName || ''}</bdi>${sep()}${r.destination || ''} (${date(r.start)})</span>
    <a class="btn btn--primary" href="#/bookings/requests?id=${encodeURIComponent(r.id)}" data-popup-close>${tr('nb.open')}</a></div>
    <button type="button" class="icon-btn" data-popup-close aria-label="${tr('nx.close')}">${icon('close')}</button>`);
  document.body.appendChild(card);
  requestAnimationFrame(() => card.classList.add('is-in'));
  const remove = () => { card.classList.remove('is-in'); setTimeout(() => card.remove(), 350); };
  card.addEventListener('click', (e) => { if (e.target.closest('[data-popup-close]')) remove(); });
  setTimeout(remove, 15000);
  if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
    try {
      const n = new Notification(tr('nb.title'), { body: `${r.clientName} — ${r.destination} (${r.start})`, tag: 'ff-booking' });
      n.onclick = () => { window.focus(); location.hash = '#/bookings/requests'; n.close(); };
    } catch (e) { /* not allowed */ }
  }
}
