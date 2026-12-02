// All upcoming departures (#/trips): the same public list as the home section, every trip.
import { html, render, $$ } from '../core/html.js';
import { tr } from '../core/i18n.js';
import { api } from '../core/api.js';
import { ticket, ticketSkeleton, sortTrips } from '../ui/tickets.js';
import { page, revealHeads, revealBlocks, drawRoutes } from '../motion/motion.js';

export async function mount(main) {
  let trips = null, failed = false, undo = () => {};
  const draw = () => {
    undo();
    render(main, html`
      <section class="section" aria-labelledby="tTitle"><div class="wrap">
        <div class="section-head section-head--split"><h1 id="tTitle" style="font-size:var(--fs-2xl)">${tr('nx.trips.title')}</h1><p>${tr('nx.trips.sub')}</p></div>
        ${trips === null ? html`<div class="tickets">${[1, 2, 3, 4, 5, 6].map(ticketSkeleton)}</div>`
          : failed ? html`<div class="tickets-empty">${tr('nx.loadFail')}</div>`
          : !trips.length ? html`<div class="tickets-empty">${tr('admin.noDepartures')}</div>`
          : html`<div class="tickets">${sortTrips(trips).map(ticket)}</div>`}
      </div></section>`);
    undo = page(main, (root) => { revealHeads(root); revealBlocks($$('.ticket', root)); drawRoutes(root); });
  };
  draw();
  api('/schedule').then((r) => { trips = r || []; }).catch(() => { trips = []; failed = true; }).then(draw);
  window.addEventListener('ff:lang', draw);
  return () => { undo(); window.removeEventListener('ff:lang', draw); };
}
