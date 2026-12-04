// Makkah & Madinah guide (everyone; editing for the Admin, "schedule" and "tripUpdates" — the server checks the
// same; staff-rebuild.md 5.9 item 28): places by city and type, emergency numbers on top, each place with its
// photo, logo, about, branches, Directions and Call. Editors add / edit (both languages, location from this
// phone or from a Google Maps link, branches, logo and photos), hide / show and remove places.
// Same requests and rules as frontend/staff/js/app.js@before-staff-switch 8802-9138.
import { html, render, $, $$ } from '../../../js/core/html.js';
import { api, FILES_BASE } from '../../../js/core/api.js';
import { tr, isAr } from '../../../js/core/i18n.js';
import { num, sep } from '../../../js/core/format.js';
import { IS_NATIVE } from '../../../js/core/session.js';
import { icon } from '../../../js/ui/icons.js';
import { can, isAdmin } from '../core/perms.js';
import { openDialog, confirmBox } from '../ui/dialog.js';
import { busy, errorText, toast, showError, loadError } from '../ui/feedback.js';
import { enterSection, enterItems, flash } from '../motion/staff-motion.js';

const CATS = ['visit', 'restaurant', 'hospital', 'shopping', 'transport'];
const CAT_ICON = { visit: 'landmark', restaurant: 'home', hospital: 'shield', shopping: 'tag', transport: 'bus', emergency: 'phone' };
const pic = (file) => `${FILES_BASE}/uploads/guide/${encodeURIComponent(file)}`;
const gName = (p) => (isAr() ? p.name.ar || p.name.en : p.name.en || p.name.ar) || '';
const gAbout = (p) => (p.about ? (isAr() ? p.about.ar || p.about.en : p.about.en || p.about.ar) : '') || '';
const brLabel = (b) => (isAr() ? b.label.ar || b.label.en : b.label.en || b.label.ar) || '';
const safeUrl = (u) => (/^https:\/\//i.test(u || '') ? u : '');
const mapOf = (p, city) => safeUrl(p.mapUrl) || 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${p.name.ar || p.name.en} ${(p.city === 'both' ? city : p.city) === 'madinah' ? 'المدينة المنورة' : 'مكة المكرمة'}`);
const brMap = (p, b) => safeUrl(b.mapUrl) || 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([p.name.ar || p.name.en, b.label.ar || b.label.en, b.city === 'madinah' ? 'المدينة المنورة' : 'مكة المكرمة'].join(' '));
const hasAt = (x) => x && typeof x.lat === 'number' && typeof x.lng === 'number';
const coordText = (x) => (hasAt(x) ? `${x.lat}, ${x.lng}` : '');
// "21.4225, 39.8262" (also with Arabic digits or an Arabic comma) → { lat, lng } / null
function parseCoords(v) {
  const s = String(v || '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.').replace(/،/g, ',');
  const m = s.match(/(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)/);
  if (!m) return null;
  const lat = Number(m[1]), lng = Number(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

export function mount(main) {
  const editor = isAdmin() || can('schedule') || can('tripUpdates');
  const s = { places: null, err: null, city: 'all', cat: 'all', alive: true };
  const ac = new AbortController(), on = { signal: ac.signal };
  const load = async (flashId) => {
    try { s.places = await api('/guide' + (editor ? '?all=1' : '')); s.err = null; } catch (e) { s.err = e; }
    if (!s.alive) return;
    draw(); enterItems($$('[data-key]', main));
    if (flashId) flash($(`[data-key="${CSS.escape(flashId)}"]`, main));
  };
  function draw(first) {
    const list = (s.places || []).filter((p) => editor || !p.hidden);
    const sos = list.filter((p) => p.category === 'emergency');
    const inCity = (p) => s.city === 'all' || p.city === s.city || p.city === 'both';
    const brIn = (p) => (p.branches || []).filter((b) => s.city === 'all' || b.city === s.city);
    const here = list.filter((p) => p.category !== 'emergency' && inCity(p) && (s.cat === 'all' || p.category === s.cat) && !(s.city !== 'all' && p.city === 'both' && (p.branches || []).length && !brIn(p).length));
    const chip = (onn, label, data, ic) => html`<button type="button" class="rp-pick ${onn ? 'is-on' : ''}" aria-pressed="${onn}" ${data}>${ic ? icon(ic) : ''} ${label}</button>`;
    const cityLabel = (c) => tr(c === 'both' ? 'gd.both' : 'gd.city.' + c);
    render(main, html`<div class="sx-page gd-page"><header class="sx-head"><h1>${tr('gd.title')}</h1><p class="sx-kicker">${tr('gp.lede')}</p>
        ${editor ? html`<div class="sx-head-actions"><button type="button" class="btn btn--primary" data-gd-new>${tr('gd.add')}</button></div>` : ''}</header>
      ${editor ? html`<p class="hint">${tr('gp.editorNote')}</p>` : ''}
      ${sos.length ? html`<div class="gd-sos">${sos.map((p) => html`<a class="gd-sos-n" href="tel:${p.phone || ''}"><b dir="ltr">${p.phone || ''}</b><span>${gName(p)}</span></a>`)}</div>` : ''}
      <div class="gd-filters"><div class="sx-actions is-start" role="group" aria-label="${tr('gd.city')}">${chip(s.city === 'all', tr('gd.allCities'), html`data-city="all"`)}${['makkah', 'madinah'].map((c) => chip(s.city === c, tr('gd.city.' + c), html`data-city="${c}"`))}</div>
        <div class="sx-actions is-start" role="group" aria-label="${tr('gd.type')}">${chip(s.cat === 'all', tr('gd.allTypes'), html`data-cat="all"`)}${CATS.map((k) => chip(s.cat === k, tr('gd.cat.' + k), html`data-cat="${k}"`, CAT_ICON[k]))}</div></div>
      ${s.err ? loadError(s.err) : !s.places ? html`<div class="sx-sk">${[1, 2, 3].map(() => html`<div class="sx-sk-row"><span class="sk" style="width:50%"></span></div>`)}</div>`
        : here.length ? html`<div class="gd-grid">${here.map((p) => { const photos = p.photos || [], br = brIn(p);
          return html`<article class="sx-card gd-card ${p.hidden ? 'is-hidden' : ''}" data-key="${p._id}">
            ${photos.length ? html`<img class="gd-cover" src="${pic(photos[0].file)}" alt="" loading="lazy">` : html`<span class="gd-cover is-empty" aria-hidden="true">${icon(CAT_ICON[p.category] || 'map')}</span>`}
            <div class="gd-body"><div class="gd-head"><span class="gd-logo">${p.logo ? html`<img src="${pic(p.logo)}" alt="" loading="lazy">` : icon(CAT_ICON[p.category] || 'map')}</span>
              <div><h2 dir="auto">${gName(p)}</h2><span class="sx-muted">${tr('gd.cat.' + p.category)}${sep()}${p.city === 'both' ? cityLabel(s.city === 'all' ? 'both' : s.city) : cityLabel(p.city)}${photos.length > 1 ? html`${sep()}${num(photos.length)} ${icon('note')}` : ''}</span></div></div>
              ${gAbout(p) ? html`<p dir="auto">${gAbout(p)}</p>` : ''}
              ${br.length ? html`<ul class="gd-branches">${br.map((b) => html`<li><span dir="auto">${brLabel(b)}</span><a href="${brMap(p, b)}" target="_blank" rel="noopener">${icon('pin')} ${tr('gp.directions')}</a>${b.phone ? html` <a href="tel:${b.phone}">${icon('phone')} ${tr('tn.call')}</a>` : ''}</li>`)}</ul>`
                : html`<div class="sx-actions is-start"><a class="btn btn--primary" href="${mapOf(p, s.city === 'all' ? (p.city === 'madinah' ? 'madinah' : 'makkah') : s.city)}" target="_blank" rel="noopener">${icon('pin')} ${tr('gp.directions')}</a>${p.phone ? html`<a class="btn btn--line" href="tel:${p.phone}">${icon('phone')} ${tr('tn.call')}</a>` : ''}</div>`}
              ${editor ? html`<div class="sx-actions is-start gd-edit">${p.hidden ? html`<span class="sx-tag">${tr('gd.hiddenTag')}</span>` : ''}<button type="button" class="btn btn--line" data-gd-edit="${p._id}">${tr('admin.edit')}</button>
                <button type="button" class="btn btn--line" data-gd-hide="${p._id}">${tr(p.hidden ? 'gd.show' : 'gd.hide')}</button><button type="button" class="btn btn--quiet sx-neg" data-gd-del="${p._id}">${tr('admin.remove')}</button></div>` : ''}</div></article>`; })}</div>`
        : html`<div class="sx-empty">${icon('map')}<p>${tr('gp.none')}</p></div>`}</div>`);
    if (first) enterSection(main);
  }

  function form(src) {
    let p = src ? JSON.parse(JSON.stringify(src)) : { city: s.city === 'all' ? 'makkah' : s.city, category: s.cat === 'all' ? 'visit' : s.cat, name: {}, about: {}, branches: [] };
    const d = openDialog({ title: tr(p._id ? 'admin.edit' : 'gd.add'), wide: true, body: '' });
    const opt = (v, cur, label) => html`<option value="${v}" ${v === cur ? html`selected` : ''}>${label}</option>`;
    const brRow = (b) => { b = b || {}; const l = b.label || {};
      return html`<div class="gd-br"><input class="input" data-b="ar" dir="rtl" maxlength="120" placeholder="${tr('gd.brAr')}" aria-label="${tr('gd.brAr')}" value="${l.ar || ''}"><input class="input" data-b="en" dir="ltr" maxlength="120" placeholder="${tr('gd.brEn')}" aria-label="${tr('gd.brEn')}" value="${l.en || ''}">
        <select class="input" data-b="city" aria-label="${tr('gd.city')}">${['makkah', 'madinah'].map((c) => opt(c, b.city || 'makkah', tr('gd.city.' + c)))}</select>
        <input class="input" data-b="phone" dir="ltr" maxlength="30" placeholder="${tr('gd.phone')}" aria-label="${tr('gd.phone')}" value="${b.phone || ''}"><input class="input" data-b="map" dir="ltr" maxlength="500" placeholder="${tr('gd.mapUrl')}" aria-label="${tr('gd.mapUrl')}" value="${b.mapUrl || ''}">
        <input class="input" data-b="coords" dir="ltr" maxlength="60" placeholder="${tr('gd.locShort')}" aria-label="${tr('gd.locShort')}" value="${coordText(b)}"><button type="button" class="icon-btn" data-br-rm aria-label="${tr('admin.remove')}">${icon('close')}</button></div>`; };
    const media = () => (!p._id ? html`<p class="hint">${tr('gp.saveFirst')}</p>` : html`<div class="gd-media" data-media>
      <div><span class="cw-label">${tr('gp.logo')}</span><div class="cw-inline"><span class="gd-logo">${p.logo ? html`<img src="${pic(p.logo)}" alt="">` : icon(CAT_ICON[p.category] || 'map')}</span>
        <label class="btn btn--line">${tr(p.logo ? 'gp.changeLogo' : 'gp.addLogo')}<input type="file" class="sr-only" accept="image/jpeg,image/png,image/webp" data-up="logo"></label>
        ${p.logo ? html`<button type="button" class="btn btn--quiet" data-pic-rm="logo">${tr('admin.remove')}</button>` : ''}</div></div>
      <div><span class="cw-label">${tr('gp.photos')}</span> <span class="hint">${tr('gp.photosHint')}</span><div class="tr-photos">${(p.photos || []).map((x) => html`<figure><img src="${pic(x.file)}" alt=""><button type="button" class="icon-btn" data-pic-rm="${x._id}" aria-label="${tr('admin.remove')}">${icon('close')}</button></figure>`)}</div>
        ${(p.photos || []).length < 10 ? html`<label class="btn btn--line">${tr('gp.addPhoto')}<input type="file" class="sr-only" accept="image/jpeg,image/png,image/webp" multiple data-up="photos"></label>` : ''}</div>
      <p class="form-msg" data-media-msg aria-live="polite"></p></div>`);
    const fill = () => d.setBody(html`<form class="cw-form gd-form" data-gd-form novalidate>
      <div class="field"><label for="gf-city">${tr('gd.city')}</label><select id="gf-city" class="input" name="city">${['makkah', 'madinah', 'both'].map((c) => opt(c, p.city, tr(c === 'both' ? 'gd.both' : 'gd.city.' + c)))}</select></div>
      <div class="field"><label for="gf-cat">${tr('gd.type')}</label><select id="gf-cat" class="input" name="category">${[...CATS, 'emergency'].map((k) => opt(k, p.category, tr('gd.cat.' + k)))}</select></div>
      <div class="field"><label for="gf-nar">${tr('gd.nameAr')}</label><input id="gf-nar" class="input" name="nameAr" dir="rtl" maxlength="120" value="${p.name.ar || ''}"></div>
      <div class="field"><label for="gf-nen">${tr('gd.nameEn')}</label><input id="gf-nen" class="input" name="nameEn" dir="ltr" maxlength="120" value="${p.name.en || ''}"></div>
      <div class="field"><label for="gf-aar">${tr('gd.aboutAr')}</label><input id="gf-aar" class="input" name="aboutAr" dir="rtl" maxlength="400" value="${(p.about || {}).ar || ''}"></div>
      <div class="field"><label for="gf-aen">${tr('gd.aboutEn')}</label><input id="gf-aen" class="input" name="aboutEn" dir="ltr" maxlength="400" value="${(p.about || {}).en || ''}"></div>
      <div class="field"><label for="gf-ph">${tr('gd.phone')}</label><input id="gf-ph" class="input" name="phone" dir="ltr" maxlength="30" value="${p.phone || ''}"></div>
      <div class="field"><label for="gf-map">${tr('gd.mapUrl')}</label><input id="gf-map" class="input" name="mapUrl" dir="ltr" maxlength="500" placeholder="https://maps.app.goo.gl/…" value="${p.mapUrl || ''}"><p class="hint">${tr('gd.mapHint')}</p></div>
      <div class="field cw-wide"><label for="gf-loc">${tr('gd.loc')}</label><div class="cw-inline"><input id="gf-loc" class="input" name="coords" dir="ltr" maxlength="60" placeholder="21.4225, 39.8262" value="${coordText(p)}">
        <button type="button" class="btn btn--line" data-loc-here>${icon('pin')} ${tr('gd.locHereBtn')}</button><button type="button" class="btn btn--line" data-loc-link>${tr('gd.locLinkBtn')}</button></div>
        <p class="hint">${tr('gd.locHint')} <span data-loc-msg aria-live="polite"></span></p></div>
      <fieldset class="cw-wide sx-card gd-brs"><legend><b>${tr('gd.branches')}</b></legend><p class="hint">${tr('gd.branchesHint')}</p><div data-brs>${(p.branches || []).map(brRow)}</div>
        <button type="button" class="btn btn--line" data-br-add>${tr('gd.addBranch')}</button></fieldset>
      <div class="cw-wide">${media()}</div>
      <p class="form-msg cw-wide" data-msg></p>
      <div class="sx-actions cw-wide"><button type="button" class="btn btn--line" data-dlg-close>${tr('ct.cancelEdit')}</button><button type="submit" class="btn btn--primary">${tr('da.save')}</button></div></form>`);
    fill();
    const fm = () => $('[data-gd-form]', d.el);
    const refreshMedia = async () => { const all = await api('/guide?all=1'); s.places = all; p = JSON.parse(JSON.stringify(all.find((x) => x._id === p._id) || p)); render($('[data-media]', d.el).parentElement, media()); draw(); };
    d.el.addEventListener('click', async (e) => {
      const t = e.target;
      if (t.closest('[data-br-add]')) { const w = document.createElement('div'); render(w, brRow({ city: fm().city.value === 'madinah' ? 'madinah' : 'makkah', label: {} })); $('[data-brs]', d.el).appendChild(w.firstElementChild); return; }
      const rm = t.closest('[data-br-rm]'); if (rm) { rm.closest('.gd-br').remove(); return; }
      const lm = $('[data-loc-msg]', d.el);
      if (t.closest('[data-loc-here]')) {
        if (!('geolocation' in navigator) || (!window.isSecureContext && !IS_NATIVE)) { lm.textContent = tr('gd.needHttps'); return; }
        lm.textContent = tr('gd.locating');
        navigator.geolocation.getCurrentPosition((pos) => { const f = fm(); if (!f || !lm.isConnected) return; f.coords.value = `${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`; lm.textContent = '✓ ' + tr('gd.locHere'); },
          (er) => { if (lm.isConnected) lm.textContent = tr(er && er.code === 1 ? 'gd.locDenied' : 'gd.locFail'); }, { enableHighAccuracy: true, timeout: 15000 }); // the window may have closed meanwhile
        return;
      }
      const ll = t.closest('[data-loc-link]');
      if (ll) { const url = fm().mapUrl.value.trim(); if (!url) { lm.textContent = tr('gd.pasteLinkFirst'); return; }
        await busy(ll, async () => { try { const at = await api('/guide/locate', { method: 'POST', body: { url } }); fm().coords.value = `${at.lat}, ${at.lng}`; lm.textContent = '✓ ' + tr('gd.locFromLink'); } catch (x) { lm.textContent = errorText(x); } }); return; }
      const pr = t.closest('[data-pic-rm]');
      if (pr) { if (!(await confirmBox({ title: tr('admin.remove'), text: tr('gp.removeConfirm'), danger: true, ok: tr('admin.remove') }))) return;
        try { await api('/guide/' + encodeURIComponent(p._id) + (pr.dataset.picRm === 'logo' ? '/logo' : '/photos/' + encodeURIComponent(pr.dataset.picRm)), { method: 'DELETE' }); await refreshMedia(); } catch (x) { toast(errorText(x), 'error'); } }
    });
    d.el.addEventListener('change', async (e) => {
      const up = e.target.closest('[data-up]'); if (!up || !p._id) return;
      const files = [...(up.files || [])], msg = $('[data-media-msg]', d.el), kind = up.dataset.up;
      msg.textContent = tr('gp.uploading'); msg.className = 'form-msg';
      try { for (const f of kind === 'logo' ? files.slice(0, 1) : files) { const fd = new FormData(); fd.append('file', f); await api('/guide/' + encodeURIComponent(p._id) + (kind === 'logo' ? '/logo' : '/photos'), { method: kind === 'logo' ? 'PUT' : 'POST', body: fd }); }
        await refreshMedia(); } catch (x) { msg.textContent = errorText(x); msg.className = 'form-msg is-error'; }
    });
    d.el.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = fm(), at = parseCoords(f.coords.value);
      if (f.coords.value.trim() && !at) { showError(f, { field: 'coords', message: tr('gd.badLoc') }); return; }
      const body = { city: f.city.value, category: f.category.value, name: { ar: f.nameAr.value, en: f.nameEn.value }, about: { ar: f.aboutAr.value, en: f.aboutEn.value }, phone: f.phone.value, mapUrl: f.mapUrl.value,
        hidden: !!p.hidden, lat: at ? at.lat : '', lng: at ? at.lng : '',
        branches: $$('.gd-br', f).map((r) => { const g = (k) => $(`[data-b="${k}"]`, r).value, c = parseCoords(g('coords'));
          return { label: { ar: g('ar'), en: g('en') }, city: g('city'), phone: g('phone'), mapUrl: g('map'), lat: c ? c.lat : '', lng: c ? c.lng : '' }; }) };
      await busy($('button[type="submit"]', f), async () => {
        try {
          const saved = await api('/guide' + (p._id ? '/' + encodeURIComponent(p._id) : ''), { method: p._id ? 'PUT' : 'POST', body });
          toast(tr('sx.ct.saved'));
          if (!p._id && saved && saved._id) { p = saved; fill(); await load(); $('[data-media]', d.el)?.scrollIntoView({ block: 'center' }); return; } // new place: add its logo and photos now
          d.close(); load(p._id);
        } catch (x) { showError(f, x); }
      });
    });
  }

  main.addEventListener('click', async (e) => {
    const t = e.target;
    const c = t.closest('[data-city]'); if (c) { s.city = c.dataset.city; draw(); return; }
    const k = t.closest('[data-cat]'); if (k) { s.cat = k.dataset.cat; draw(); return; }
    if (t.closest('[data-gd-new]')) { form(null); return; }
    const ed = t.closest('[data-gd-edit]'); if (ed) { form(s.places.find((x) => x._id === ed.dataset.gdEdit)); return; }
    const hd = t.closest('[data-gd-hide]');
    if (hd) { const p = s.places.find((x) => x._id === hd.dataset.gdHide);
      await busy(hd, async () => { try { await api('/guide/' + encodeURIComponent(p._id), { method: 'PUT', body: { ...p, hidden: !p.hidden } }); load(p._id); } catch (x) { toast(errorText(x), 'error'); } }); return; }
    const dl = t.closest('[data-gd-del]');
    if (dl) { if (!(await confirmBox({ title: tr('admin.remove'), text: tr('gd.deleteConfirm'), danger: true, ok: tr('admin.remove') }))) return;
      await busy(dl, async () => { try { await api('/guide/' + encodeURIComponent(dl.dataset.gdDel), { method: 'DELETE' }); load(); } catch (x) { toast(errorText(x), 'error'); } }); return; }
    if (t.closest('[data-retry]')) { s.err = null; s.places = null; draw(); load(); }
  }, on);
  draw(true); load();
  const onLang = () => draw();
  window.addEventListener('ff:lang', onLang);
  return () => { s.alive = false; ac.abort(); window.removeEventListener('ff:lang', onLang); };
}
