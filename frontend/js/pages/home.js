// Home page: hero, offers, Hajj, departures, about, branches, FAQ, contact (inventory 5.1 items 2-9).
// Section ids are the first site's (offers, hajj, about, locations, schedule, faq, contact), so old links and
// the Admin's offer buttons (#schedule ...) still land on the right place.
import { html, render, $, $$ } from '../core/html.js';
import { tr, L, content, isAr } from '../core/i18n.js';
import { num, money, date, hijri, count, rarr } from '../core/format.js';
import { api, FILES_BASE } from '../core/api.js';
import { LINKS } from '../ui/shell.js';
import { icon } from '../ui/icons.js';
import { ticket, ticketSkeleton, sortTrips } from '../ui/tickets.js';
import { page, heroIntro, revealHeads, revealBlocks, drawRoutes, countUp, stamp, shake, reduced, scrollToEl } from '../motion/motion.js';

const HOME_TRIPS = 6;
let data = { offers: null, hajj: null, trips: null, failed: {} };
let undoMotion = () => {};
let mountedAt = 0;
let alive = 0; // which mount is current: answers for an older one are ignored

/** The headline from its text ("Four journeys.<br>One <em>promise</em>.<br>We handle the rest."): one line each. */
const heroLines = () => tr('hero.title').split(/<br\s*\/?>/i).map((l) => l.replace(/<[^>]+>/g, '').trim()).filter(Boolean);

function hero() {
  return html`
  <section class="hero" aria-labelledby="heroTitle">
    <div class="wrap">
      <div>
        <p class="hero-kicker">${icon('shield')} ${tr('hero.eyebrow')}</p>
        <h1 id="heroTitle">${heroLines().map((l, i) => html`${i ? html`<br>` : ''}${l}`)}</h1>
        <div class="hero-journey journey" aria-hidden="true"><span class="journey-line"></span></div>
        <p class="hero-lede">${tr('hero.lede')}</p>
        <div class="hero-actions">
          <a class="btn btn--primary" href="#schedule">${tr('hero.cta2')} ${icon('arrow', { dir: true })}</a>
          <a class="btn btn--line" href="${LINKS.account}">${tr('hero.cta1')}</a>
        </div>
        <p class="hero-proof"><span><b>${num(5)}</b> ${tr('stats.branches')}</span><span><b>${num('4.5')}</b> ${tr('stats.rating')}</span></p>
      </div>
      <figure class="arch">
        <div class="arch-frame"><img src="assets/hero-makkah-720.webp" srcset="assets/hero-makkah-720.webp 720w, assets/hero-makkah.webp 1200w"
          sizes="(max-width: 900px) 86vw, 470px" width="1200" height="1490" fetchpriority="high" decoding="async" alt="${tr('hero.photoAlt')}"></div>
        <span class="arch-outline" aria-hidden="true"></span>
        <figcaption class="arch-tag"><b>${num(2011)}</b><span>${tr('nx.archTag')}</span></figcaption>
      </figure>
    </div>
  </section>`;
}

/* ---------- offers ---------- */
const safeLink = (l) => (/^(https?:\/\/[^\s]+|#[A-Za-z][\w-]*)$/.test(l || '') ? l : '');
function offer(o) {
  const link = safeLink(o.ctaLink);
  const external = /^https?:/.test(link);
  const title = L(o.title), text = L(o.text), badge = L(o.badge);
  const cta = L(o.ctaText) || (link ? tr('offers.more') : '');
  const img = o.image ? `${FILES_BASE}/uploads/offers/${encodeURIComponent(o.image)}` : '';
  return html`
    <article class="offer">
      <div class="offer-media">${img ? html`<img src="${img}" alt="" loading="lazy" decoding="async">` : icon('plane')}
        ${badge ? html`<span class="badge badge--gold offer-badge">${badge}</span>` : ''}</div>
      <div class="offer-body">
        <h3 dir="auto">${title}</h3>
        ${text ? html`<p dir="auto">${text}</p>` : ''}
        ${link && cta ? html`<a class="btn btn--primary" href="${link}" ${external ? html`target="_blank" rel="noopener"` : ''}>${cta} ${icon('arrow', { dir: true })}</a>` : ''}
      </div>
    </article>`;
}
function offersSection() {
  const list = data.offers || [];
  if (!list.length) return '';
  return html`
  <section class="section" id="offers" aria-labelledby="offersTitle">
    <div class="wrap">
      <div class="section-head"><h2 id="offersTitle">${tr('offers.heading')}</h2><p>${tr('offers.sub')}</p></div>
      <div class="offers ${list.length === 1 ? 'is-single' : ''}">${list.map(offer)}</div>
    </div>
  </section>`;
}

/* ---------- Hajj (shown only when a season is open) ---------- */
function hajjSection() {
  const seasons = data.hajj || [];
  if (!seasons.length) return '';
  return html`
  <section class="section section--raised" id="hajj" aria-labelledby="hajjTitle">
    <div class="wrap">
      <div class="section-head section-head--split"><h2 id="hajjTitle">${tr('hj.heading')}</h2><p>${tr('hj.sub')}</p></div>
      ${seasons.map((s) => {
        const l = s.lottery || {};
        const pk = s.packages || [];
        return html`
        <div class="hajj-season">
          <div class="hajj-season-title"><span class="badge badge--gold">${tr('hj.season')} ${num(s.year)}</span>${L(s.title) ? html`<h3>${L(s.title)}</h3>` : ''}</div>
          <div class="hajj-ways">
            ${l.enabled ? html`
            <div class="way way--lottery">
              <h4>${tr('hj.lottery')}</h4><p>${tr('hj.lotteryText')}</p>
              <ul>
                ${l.opensAt || l.closesAt ? html`<li>${icon('calendar')} <span>${tr('hj.registration')}: ${l.opensAt ? date(l.opensAt) : '…'} ${rarr()} ${l.closesAt ? date(l.closesAt) : '…'}</span></li>` : ''}
                ${l.drawDate ? html`<li>${icon('note')} <span>${tr('hj.drawDate')}: ${date(l.drawDate)} <small>${hijri(l.drawDate)}</small></span></li>` : ''}
                ${l.places ? html`<li>${icon('users')} <span>${count('hj.placesN', l.places)}</span></li>` : ''}
                <li>${icon('card')} <span>${tr('hj.fee')}: ${l.fee ? `${money(l.fee)} ${tr('hj.perPerson')}` : tr('hj.free')}</span></li>
              </ul>
              <span class="badge ${l.open ? 'badge--green' : ''}">${tr(l.open ? 'hj.open' : 'hj.closed')}</span>
              <a class="btn btn--primary ${l.open && pk.some((p) => p.forLottery) ? '' : 'is-disabled'}" href="#/hajj" ${l.open && pk.some((p) => p.forLottery) ? '' : html`aria-disabled="true"`}>${tr('hj.enterLottery')}</a>
            </div>` : ''}
            ${s.direct && s.direct.enabled ? html`
            <div class="way">
              <h4>${tr('hj.direct')}</h4><p>${tr('hj.directText')}</p>
              <a class="btn btn--line" href="#/hajj">${tr('hj.bookDirect')}</a>
            </div>` : ''}
          </div>
          ${pk.length ? html`<div class="packages">${pk.map((p) => html`
            <div class="package"><b dir="auto">${L(p.name)}</b>${L(p.description) ? html`<small dir="auto">${L(p.description)}</small>` : ''}
              ${p.price ? html`<span class="price">${money(p.price)}</span>` : ''}<small>${count('hj.seatsLeftN', p.seatsLeft || 0)}</small></div>`)}</div>` : ''}
        </div>`;
      })}
    </div>
  </section>`;
}

/* ---------- departures ---------- */
function tripsSection() {
  const trips = data.trips;
  const body = trips === null
    ? html`<div class="tickets">${[1, 2, 3].map(ticketSkeleton)}</div>`
    : data.failed.trips ? html`<div class="tickets-empty">${tr('nx.loadFail')} <button type="button" class="btn btn--line" data-retry>${tr('nx.retry')}</button></div>`
    : !trips.length ? html`<div class="tickets-empty">${tr('admin.noDepartures')}</div>`
    : html`<div class="tickets">${sortTrips(trips).slice(0, HOME_TRIPS).map(ticket)}</div>
        ${trips.length > HOME_TRIPS ? html`<div class="more-link"><a class="btn btn--line" href="#/trips">${tr('nx.allTrips')} ${icon('arrow', { dir: true })}</a></div>` : ''}`;
  return html`
  <section class="section" id="schedule" aria-labelledby="tripsTitle">
    <div class="wrap">
      <div class="section-head section-head--split"><h2 id="tripsTitle">${tr('schedule.heading')}</h2><p>${tr('schedule.sub')}</p></div>
      ${body}
    </div>
  </section>`;
}

/* ---------- about ---------- */
function aboutSection() {
  const { about } = content();
  return html`
  <section class="section section--raised" id="about" aria-labelledby="aboutTitle">
    <div class="wrap about">
      <div class="about-copy">
        <div class="section-head" style="margin:0"><h2 id="aboutTitle">${tr('about.heading')}</h2></div>
        <p>${tr('about.p1')}</p>
        <p>${tr('about.p2')}</p>
        <ul class="about-points">${about.map((i) => html`<li>${L(i)}</li>`)}</ul>
      </div>
      <div class="about-side">
        <div class="stamp" aria-hidden="true"><b>Four Ferrets</b><span>${tr('about.stampLine')}</span></div>
        <dl class="facts">
          <div class="fact"><dt class="sr-only">${tr('stats.founded')}</dt><dd><b data-count="2011">${num(2011)}</b><span>${tr('stats.founded')}</span></dd></div>
          <div class="fact"><dt class="sr-only">${tr('stats.branches')}</dt><dd><b data-count="5">${num(5)}</b><span>${tr('stats.branches')}</span></dd></div>
          <div class="fact"><dt class="sr-only">${tr('stats.license')}</dt><dd><b>${tr('stats.licenseValue')}</b><span>${tr('stats.license')}</span></dd></div>
          <div class="fact"><dt class="sr-only">${tr('stats.rating')}</dt><dd><b data-count="4.5">${num('4.5')}</b><span>${tr('stats.rating')}</span></dd></div>
        </dl>
      </div>
    </div>
  </section>`;
}

/* ---------- branches ---------- */
const mapUrl = (l) => (/^https:\/\//.test(l.mapUrl || '') && l.mapUrl) || ('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${L(l.addr)} ${L(l.name)}`));
function branchesSection() {
  const [main, ...rest] = content().locations;
  return html`
  <section class="section" id="locations" aria-labelledby="locTitle">
    <div class="wrap">
      <div class="section-head section-head--split"><h2 id="locTitle">${tr('locations.heading')}</h2><p>${tr('locations.sub')}</p></div>
      <div class="branches">
        <article class="branch-main">
          <div><span class="label">${L(main.pin)}</span><h3 dir="auto">${L(main.name)}</h3></div>
          <p dir="auto">${L(main.addr)}</p>
          <a class="btn btn--line" href="${mapUrl(main)}" target="_blank" rel="noopener">${icon('pin')} ${tr('locations.openMap')}</a>
        </article>
        <div class="branch-list">${rest.map((l) => html`
          <article class="branch">
            <div><span class="label">${L(l.pin)}</span><h3 dir="auto">${L(l.name)}</h3><p dir="auto">${L(l.addr)}</p></div>
            <a class="btn btn--quiet" href="${mapUrl(l)}" target="_blank" rel="noopener" aria-label="${tr('locations.openMap')}: ${L(l.name)}">${icon('pin')}<span class="hide-xs">${tr('locations.openMap')}</span></a>
          </article>`)}</div>
      </div>
    </div>
  </section>`;
}

/* ---------- FAQ ---------- */
function faqSection() {
  return html`
  <section class="section section--raised" id="faq" aria-labelledby="faqTitle">
    <div class="wrap faq">
      <div class="section-head"><h2 id="faqTitle">${tr('faq.heading')}</h2>
        <p><a href="https://wa.me/201033221266" target="_blank" rel="noopener">${tr('nx.faqMore')}</a></p></div>
      <div class="faq-list">${content().faqs.map((f) => html`
        <details class="qa"><summary><span>${L(f.q)}</span><span class="qa-icon" aria-hidden="true"></span></summary>
          <div class="qa-answer"><p>${L(f.a)}</p></div></details>`)}</div>
    </div>
  </section>`;
}

/* ---------- contact ---------- */
function contactSection() {
  return html`
  <section class="section contact" id="contact" aria-labelledby="contactTitle">
    <div class="wrap">
      <div>
        <h2 id="contactTitle">${tr('contact.heading')}</h2>
        <p class="lead">${tr('contact.sub')}</p>
        <div class="contact-list">
          <div><span class="label">${tr('contact.phone')}</span><a href="tel:+201033221266"><span class="ltr">+20 103 322 1266</span></a></div>
          <div><span class="label">${tr('contact.whatsapp')}</span><a href="https://wa.me/201033221266" target="_blank" rel="noopener"><span class="ltr">+20 103 322 1266</span></a></div>
          <div><span class="label">${tr('contact.email')}</span><a href="mailto:info@fourferrets.net"><span class="ltr">info@fourferrets.net</span></a></div>
          <div><span class="label">${tr('contact.headoffice')}</span><span class="val">${tr('contact.headofficeAddr')}</span></div>
        </div>
        <div class="socials">
          <a href="https://www.facebook.com/four.ferrets.travels/" target="_blank" rel="noopener">${icon('facebook')} Facebook</a>
          <a href="https://www.tiktok.com/@four.ferrets" target="_blank" rel="noopener">${icon('tiktok')} TikTok</a>
        </div>
      </div>
      <form class="contact-form" data-contact novalidate>
        <div class="field"><label for="cfName">${tr('contact.formName')}</label><input id="cfName" name="name" required maxlength="120" autocomplete="name"></div>
        <div class="field"><label for="cfEmail">${tr('contact.formEmail')}</label><input id="cfEmail" name="email" type="email" dir="ltr" required maxlength="200" autocomplete="email"></div>
        <div class="field"><label for="cfPhone">${tr('contact.formPhone')}</label><input id="cfPhone" name="phone" type="tel" dir="ltr" maxlength="40" autocomplete="tel"></div>
        <div class="field"><label for="cfMsg">${tr('contact.formMessage')}</label><textarea id="cfMsg" name="message" required maxlength="4000" placeholder="${tr('contact.formPlaceholder')}"></textarea></div>
        <button type="submit" class="btn btn--primary btn--block">${tr('contact.formSend')}</button>
        <p class="form-msg" role="status" data-cf-msg></p>
      </form>
    </div>
  </section>`;
}

/* ---------- drawing, data and behaviour ---------- */
const BLOCKS = '.ticket, .offer, .way, .package, .branch-main, .branch, .qa, .about-points li, .fact, .contact-form';
const SLOTS = { offers: offersSection, hajj: hajjSection, trips: tripsSection };
let undoSlots = [];

/** The whole page (the hero animates once). The data parts are slots filled in when they arrive. */
function draw(main) {
  undoMotion(); undoSlots.forEach((u) => u()); undoSlots = [];
  render(main, html`${hero()}<div data-slot="offers">${offersSection()}</div><div data-slot="hajj">${hajjSection()}</div><div data-slot="trips">${tripsSection()}</div>${aboutSection()}${branchesSection()}${faqSection()}${contactSection()}`);
  $$('[data-nav-hajj]').forEach((a) => a.classList.toggle('hidden', !(data.hajj || []).length));
  undoMotion = page(main, (root) => {
    heroIntro($('.hero', root));
    revealHeads(root);
    revealBlocks($$(BLOCKS, root));
    drawRoutes(root);
    countUp(root, (v) => num(v));
    stamp($('.stamp', root));
  });
}

/** Fill one data slot and give its new content the same motion. */
function fill(main, key) {
  const slot = $(`[data-slot="${key}"]`, main);
  if (!slot) return;
  render(slot, SLOTS[key]());
  if (key === 'hajj') $$('[data-nav-hajj]').forEach((a) => a.classList.toggle('hidden', !(data.hajj || []).length));
  undoSlots.push(page(slot, (root) => { revealHeads(root); revealBlocks($$(BLOCKS, root)); drawRoutes(root); }));
  // Opened with a section link (#locations, #offers ...): data arriving above it moves it down, so aim again
  // (only in the first seconds, so it never pulls back someone who is already reading elsewhere).
  const want = location.hash.slice(1);
  if (want && !want.startsWith('/') && Date.now() - mountedAt < 4000) scrollToEl(document.getElementById(want));
}

function load(main) {
  const me = alive;
  const get = (path, key) => api(path).then((r) => { data[key] = r || []; }).catch(() => { data[key] = []; data.failed[key] = true; })
    .then(() => { if (me === alive) fill(main, key); });
  return Promise.all([get('/offers', 'offers'), get('/hajj/public', 'hajj'), get('/schedule', 'trips')]);
}

function onContact(form) {
  const msg = $('[data-cf-msg]', form);
  const v = Object.fromEntries(new FormData(form));
  const bad = ['name', 'email', 'message'].find((k) => !String(v[k] || '').trim()) || (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email || '') ? 'email' : '');
  $$('.field', form).forEach((f) => f.classList.remove('is-error'));
  if (bad) {
    const f = form.elements[bad].closest('.field'); f.classList.add('is-error'); shake(f); form.elements[bad].focus();
    msg.className = 'form-msg is-error'; msg.textContent = tr(bad === 'email' ? 'v.email' : 'v.required');
    return;
  }
  const btn = $('[type="submit"]', form); btn.disabled = true;
  api('/messages', { method: 'POST', body: { name: v.name.trim(), email: v.email.trim(), phone: (v.phone || '').trim(), message: v.message.trim() } })
    .then(() => { form.reset(); msg.className = 'form-msg is-ok'; msg.textContent = tr('contact.formSuccess'); })
    .catch((e) => { msg.className = 'form-msg is-error'; msg.textContent = e.message; })
    .finally(() => { btn.disabled = false; });
}

/** Smooth FAQ: the answer grows open and folds shut (details/summary stays the accessible base). */
function onFaq(e) {
  const summary = e.target.closest('.qa summary');
  if (!summary || reduced() || !window.gsap) return;
  const d = summary.parentElement, a = $('.qa-answer', d);
  e.preventDefault();
  if (d.open) gsap.to(a, { height: 0, opacity: 0, duration: 0.22, ease: 'power2.in', onComplete: () => { d.open = false; gsap.set(a, { clearProps: 'all' }); } });
  else { d.open = true; gsap.from(a, { height: 0, opacity: 0, duration: 0.34, clearProps: 'all' }); }
}

export async function mount(main) {
  mountedAt = Date.now();
  const me = ++alive;
  data = { offers: null, hajj: null, trips: null, failed: {} };
  draw(main);
  load(main);
  const onSubmit = (e) => { if (e.target.matches('[data-contact]')) { e.preventDefault(); onContact(e.target); } };
  const onClick = (e) => { if (e.target.closest('[data-retry]')) { data.failed = {}; data.trips = null; fill(main, 'trips'); load(main); } onFaq(e); };
  const onLang = () => { draw(main); ['offers', 'hajj', 'trips'].forEach((k) => fill(main, k)); };
  main.addEventListener('submit', onSubmit);
  main.addEventListener('click', onClick);
  window.addEventListener('ff:lang', onLang);
  return () => { if (alive === me) alive++; undoMotion(); undoSlots.forEach((u) => u()); undoSlots = []; main.removeEventListener('submit', onSubmit); main.removeEventListener('click', onClick); window.removeEventListener('ff:lang', onLang); };
}
