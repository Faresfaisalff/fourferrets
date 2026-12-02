// Departure cards ("boarding passes") for the home page and the departures page. Data: GET /api/schedule
// (public: upcoming trips only; prices and tour guides are never in it).
import { html } from '../core/html.js';
import { tr, L } from '../core/i18n.js';
import { date, hijri, count, nights } from '../core/format.js';
import { FILES_BASE } from '../core/api.js';
import { getUser, isClient, isStaff } from '../core/session.js';

const photoUrl = (file) => `${FILES_BASE}/uploads/trips/${encodeURIComponent(file)}`;
// The photos of the cards on screen, for the gallery (trip id → { title, photos }).
export const tripPhotos = new Map();

/** Trip length in nights: the trip's own nights, else the days between its dates. */
function tripNights(s) {
  if (Number(s.tripNights)) return Number(s.tripNights);
  if (Number(s.nights)) return Number(s.nights);
  const a = new Date(s.start + 'T00:00:00'), b = new Date(s.end + 'T00:00:00');
  return Math.max(0, Math.round((b - a) / 86400000));
}

/** One departure card. With a Book button for clients (and a sign-in button for visitors). */
export function ticket(s) {
  const seats = Number(s.seats) || 0;
  const photo = (s.photos || [])[0];
  const n = tripNights(s);
  const desc = L(s.description);
  if (photo) tripPhotos.set(s._id, { title: L(s.destination), photos: s.photos.map((p) => ({ url: photoUrl(p.file), caption: L(p.caption) || p.caption || '' })) });
  return html`
    <article class="ticket">
      ${photo ? html`<button type="button" class="ticket-photo" data-gallery="${s._id}" aria-label="${tr('ph.view')}"><img src="${photoUrl(photo.file)}" alt="" loading="lazy" decoding="async">
        ${(s.photos || []).length > 1 ? html`<span class="badge ticket-count">${count('ph.count', s.photos.length)}</span>` : ''}</button>` : ''}
      <div class="ticket-body">
        <h3 class="ticket-dest" dir="auto">${L(s.destination)}</h3>
        <div class="ticket-dates">
          <div class="ticket-date"><small>${tr('nx.depart')}</small><b>${date(s.start)}</b><small>${hijri(s.start)}</small></div>
          <div class="journey" aria-hidden="true"><span class="journey-line"></span></div>
          <div class="ticket-date"><small>${tr('nx.return')}</small><b>${date(s.end)}</b><small>${hijri(s.end)}</small></div>
        </div>
        ${desc ? html`<p class="ticket-desc" dir="auto">${desc}</p>` : ''}
      </div>
      <div class="ticket-foot">
        <span>${n ? nights(n) : ''}</span>
        <span class="seats ${seats <= 0 ? 'is-out' : seats <= 10 ? 'is-low' : ''}"><span class="seats-dot" aria-hidden="true"></span>${seats <= 0 ? tr('nx.full') : count('nx.seatsN', seats)}</span>
      </div>
      ${bookButton(s, seats)}
    </article>`;
}

function bookButton(s, seats) {
  const u = getUser();
  if (u && isStaff(u)) return '';
  if (seats <= 0) return html`<div class="ticket-book"><button type="button" class="btn btn--line btn--block" disabled>${tr('nx.book.full')}</button></div>`;
  const to = '/account/book/' + s._id;
  return html`<div class="ticket-book"><a class="btn ${isClient(u) ? 'btn--primary' : 'btn--line'} btn--block" href="${isClient(u) ? '#' + to : '#/login?next=' + encodeURIComponent(to)}">${isClient(u) ? tr('dash.reserve') : tr('nx.book.signIn')}</a></div>`;
}

export const ticketSkeleton = () => html`
  <div class="ticket is-skeleton" aria-hidden="true"><div class="ticket-body">
    <div class="sk" style="height:26px; width:60%"></div><div class="sk" style="height:44px"></div><div class="sk" style="height:16px; width:80%"></div>
  </div><div class="ticket-foot"><span class="sk" style="height:14px; width:30%"></span></div></div>`;

/** Upcoming trips sorted by departure date. */
export const sortTrips = (list) => (list || []).slice().sort((a, b) => String(a.start).localeCompare(String(b.start)));
