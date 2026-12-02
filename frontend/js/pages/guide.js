// The Makkah & Madinah guide (#/guide, inventory 5.3 item 21): emergency numbers, places by city and type with
// photo, logo, description, directions and call; "nearest to me" sorts by distance from the phone's location.
// Logged-in clients only (the server requires a login); editing places stays in the staff dashboard.
import { html, render, $$ } from '../core/html.js';
import { tr, L, lang } from '../core/i18n.js';
import { num, sep } from '../core/format.js';
import { api, FILES_BASE } from '../core/api.js';
import { getUser, isStaff, IS_NATIVE } from '../core/session.js';
import { toStaff } from '../core/auth.js';
import { icon } from '../ui/icons.js';
import { page, revealHeads, revealBlocks } from '../motion/motion.js';

const CATS = ['visit', 'restaurant', 'hospital', 'shopping', 'transport'];
const CAT_ICON = { visit: 'landmark', restaurant: 'home', hospital: 'shield', shopping: 'card', transport: 'plane', emergency: 'phone' };
const CENTER = { makkah: { lat: 21.4225, lng: 39.8262 }, madinah: { lat: 24.4672, lng: 39.6111 } };
const pic = (file) => `${FILES_BASE}/uploads/guide/${encodeURIComponent(file)}`;
const name = (p) => (lang() === 'ar' ? (p.name.ar || p.name.en) : (p.name.en || p.name.ar)) || '';
const about = (p) => (p.about ? (lang() === 'ar' ? (p.about.ar || p.about.en) : (p.about.en || p.about.ar)) : '') || '';
const branchLabel = (b) => (lang() === 'ar' ? (b.label.ar || b.label.en) : (b.label.en || b.label.ar)) || '';
const https = (u) => (/^https:\/\//.test(u || '') ? u : '');
function mapUrl(p, city) {
  if (https(p.mapUrl)) return p.mapUrl;
  const c = (p.city === 'both' ? city : p.city) === 'madinah' ? 'المدينة المنورة' : 'مكة المكرمة';
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${p.name.ar || p.name.en} ${c}`);
}
const branchMap = (p, b) => https(b.mapUrl) || 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([p.name.ar || p.name.en, b.label.ar || b.label.en, b.city === 'madinah' ? 'المدينة المنورة' : 'مكة المكرمة'].join(' '));
function km(a, b) {
  const R = 6371, r = (x) => x * Math.PI / 180, dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const hasAt = (x) => x && typeof x.lat === 'number' && typeof x.lng === 'number';
const fmtKm = (d) => (d == null ? '' : d < 1 ? tr('gd.m').replace('{n}', num(Math.max(10, Math.round(d * 100) * 10))) : tr('gd.km').replace('{n}', num(d < 10 ? d.toFixed(1) : Math.round(d))));

export async function mount(main) {
  const u = getUser();
  if (u && isStaff(u)) { toStaff(); return; }
  let places = null, city = 'all', cat = 'all', here = null, note = '', undo = () => {}, open = true;

  const draw = () => {
    undo();
    let body;
    if (!u) body = html`<section class="panel"><p>${tr('nx.guide.signIn')}</p><a class="btn btn--primary" href="#/login?next=${encodeURIComponent('/guide')}" style="justify-self:start">${tr('nav.login')}</a></section>`;
    else if (places === null) body = html`<div class="places">${[1, 2, 3].map(() => html`<div class="place"><div class="place-cover sk"></div><div class="place-body"><div class="sk" style="height:60px"></div></div></div>`)}</div>`;
    else {
      const visible = places.filter((p) => !p.hidden);
      const sos = visible.filter((p) => p.category === 'emergency');
      const inCity = (p) => city === 'all' || p.city === city || p.city === 'both';
      const branchesIn = (p) => (p.branches || []).filter((b) => city === 'all' || b.city === city);
      const dist = (p) => { const ds = (branchesIn(p).length ? branchesIn(p) : [p]).filter(hasAt).map((x) => km(here, x)); return ds.length ? Math.min(...ds) : null; };
      let list = visible.filter((p) => p.category !== 'emergency' && inCity(p) && (cat === 'all' || p.category === cat)
        && !(city !== 'all' && p.city === 'both' && (p.branches || []).length && !branchesIn(p).length));
      if (here) list = list.map((p) => ({ p, d: dist(p) })).sort((a, b) => (a.d == null) - (b.d == null) || (a.d || 0) - (b.d || 0)).map((x) => x.p);
      const chip = (on, label, data) => html`<button type="button" class="chip" aria-pressed="${String(on)}" ${data}>${label}</button>`;
      const cityLabel = (c) => tr(c === 'both' ? 'gd.both' : 'gd.city.' + c);
      body = html`
        <p class="hint" style="margin-bottom:16px">${tr('gp.lede')}</p>
        ${sos.length ? html`<div class="sos">${sos.map((p) => html`<a href="tel:${p.phone || ''}"><b class="ltr">${p.phone || ''}</b><span dir="auto">${name(p)}</span></a>`)}</div>` : ''}
        <div class="filters">
          <div class="chip-row" role="group" aria-label="${tr('gd.city')}">${chip(city === 'all', tr('gd.allCities'), html`data-city="all"`)}${['makkah', 'madinah'].map((c) => chip(city === c, tr('gd.city.' + c), html`data-city="${c}"`))}
            ${here ? html`<span class="hint">${icon('pin')} ${tr('gd.sortedNear')}</span> <button type="button" class="btn btn--quiet" data-near-off>${tr('gd.nearOff')}</button>`
              : html`<button type="button" class="btn btn--line" data-near>${icon('pin')} ${tr('gd.near')}</button>`}</div>
          <div class="chip-row" role="group" aria-label="${tr('gd.type')}">${chip(cat === 'all', tr('gd.allTypes'), html`data-cat="all"`)}${CATS.map((k) => chip(cat === k, tr('gd.cat.' + k), html`data-cat="${k}"`))}</div>
          ${note ? html`<p class="hint">${note}</p>` : ''}
        </div>
        ${list.length ? html`<div class="places">${list.map((p) => {
          const photos = p.photos || [], br = branchesIn(p), d = here ? dist(p) : null;
          const cityTag = p.city === 'both' ? (city === 'all' ? cityLabel('both') : cityLabel(city)) : cityLabel(p.city);
          return html`<article class="place">
            <div class="place-cover">${photos.length ? html`<img src="${pic(photos[0].file)}" alt="" loading="lazy" decoding="async">` : icon(CAT_ICON[p.category] || 'map')}</div>
            <div class="place-body">
              <div class="place-head"><span class="place-logo">${p.logo ? html`<img src="${pic(p.logo)}" alt="" loading="lazy">` : icon(CAT_ICON[p.category] || 'map')}</span>
                <div><h3 dir="auto">${name(p)}</h3><small>${tr('gd.cat.' + p.category)}${sep()}${cityTag}${d != null ? sep() + fmtKm(d) : ''}</small></div></div>
              ${about(p) ? html`<p class="place-about" dir="auto">${about(p)}</p>` : ''}
              ${br.length ? html`<ul class="place-branches">${br.map((b) => html`<li><span dir="auto">${branchLabel(b)}${here && hasAt(b) ? ` · ${fmtKm(km(here, b))}` : ''}</span>
                  <span><a href="${branchMap(p, b)}" target="_blank" rel="noopener">${tr('gp.directions')}</a>${b.phone ? html` · <a href="tel:${b.phone}">${tr('tn.call')}</a>` : ''}</span></li>`)}</ul>`
                : html`<div class="place-acts"><a class="btn btn--primary" href="${mapUrl(p, city === 'all' ? (p.city === 'madinah' ? 'madinah' : 'makkah') : city)}" target="_blank" rel="noopener">${icon('pin')} ${tr('gp.directions')}</a>
                  ${p.phone ? html`<a class="btn btn--line" href="tel:${p.phone}">${icon('phone')} ${tr('tn.call')}</a>` : ''}</div>`}
            </div></article>`;
        })}</div>` : html`<p class="empty">${tr('gp.none')}</p>`}`;
    }
    render(main, html`<section class="section"><div class="wrap">
      <div class="section-head"><h1 style="font-size:var(--fs-2xl)">${tr('gd.title')}</h1></div>${body}</div></section>`);
    undo = page(main, (root) => { revealHeads(root); revealBlocks($$('.place', root)); });
  };

  const nearMe = () => {
    note = '';
    if (!('geolocation' in navigator)) { note = tr('gd.locFail'); draw(); return; }
    if (!window.isSecureContext && !IS_NATIVE) { note = tr('gd.needHttps'); draw(); return; }
    note = tr('gd.locating'); draw();
    navigator.geolocation.getCurrentPosition((pos) => {
      here = { lat: pos.coords.latitude, lng: pos.coords.longitude }; note = '';
      const dMk = km(here, CENTER.makkah), dMd = km(here, CENTER.madinah);
      if (Math.min(dMk, dMd) < 60) city = dMk < dMd ? 'makkah' : 'madinah';
      if (open) draw();
    }, () => { note = tr('gd.locFail'); if (open) draw(); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  };

  draw();
  if (u) api('/guide').then((r) => { places = r || []; }).catch(() => { places = []; }).then(() => { if (open) draw(); });
  const onClick = (e) => {
    const t = e.target;
    const c = t.closest('[data-city]'); if (c) { city = c.dataset.city; draw(); return; }
    const k = t.closest('[data-cat]'); if (k) { cat = k.dataset.cat; draw(); return; }
    if (t.closest('[data-near]')) nearMe();
    if (t.closest('[data-near-off]')) { here = null; draw(); }
  };
  main.addEventListener('click', onClick);
  window.addEventListener('ff:lang', draw);
  return () => { open = false; undo(); main.removeEventListener('click', onClick); window.removeEventListener('ff:lang', draw); };
}
