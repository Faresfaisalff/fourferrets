// Offers on the website ("offers"; staff-rebuild.md 5.8 item 23): the list with each offer's state (live,
// scheduled, ended, hidden), add / edit in a window (picture, both languages, dates, order, a safe link),
// show / hide, delete. Same requests and rules as frontend/staff/js/app.js@before-staff-switch 6540-6699.
import { html, render, $, $$ } from '../../../js/core/html.js';
import { api, FILES_BASE } from '../../../js/core/api.js';
import { tr, L } from '../../../js/core/i18n.js';
import { date, sep, rarr } from '../../../js/core/format.js';
import { icon } from '../../../js/ui/icons.js';
import { openDialog, confirmBox } from '../ui/dialog.js';
import { busy, errorText, toast, showError, loadError } from '../ui/feedback.js';
import { enterSection, enterItems, flash } from '../motion/staff-motion.js';

const imgUrl = (o) => (o.image ? `${FILES_BASE}/uploads/offers/${encodeURIComponent(o.image)}` : '');
const STATE = { live: 'is-green', scheduled: 'is-gold', ended: 'is-grey', hidden: 'is-grey' };
function stateOf(o) {
  const t0 = new Date().toLocaleDateString('en-CA');
  if (!o.active) return 'hidden';
  if (o.startDate && o.startDate > t0) return 'scheduled';
  if (o.endDate && o.endDate < t0) return 'ended';
  return 'live';
}

export function mount(main) {
  let list = null, err = null, alive = true;
  const ac = new AbortController(), on = { signal: ac.signal };
  const draw = (first) => {
    render(main, html`<div class="sx-page"><header class="sx-head"><h1>${tr('admin.tabOffers')}</h1><p class="sx-kicker">${tr('of.hint')}</p>
      <div class="sx-head-actions"><button type="button" class="btn btn--primary" data-of-new>${tr('of.new')}</button></div></header>
      ${err ? loadError(err) : !list ? html`<div class="sx-sk">${[1, 2, 3].map(() => html`<div class="sx-sk-row"><span class="sk" style="width:50%"></span></div>`)}</div>`
        : list.length ? html`<div class="of-list">${list.map((o) => { const st = stateOf(o), img = imgUrl(o);
            return html`<article class="sx-card of-row" data-key="${o._id}">${img ? html`<img class="of-thumb" src="${img}" alt="" loading="lazy">` : html`<span class="of-thumb is-empty" aria-hidden="true">${icon('tag')}</span>`}
              <div class="of-info"><b dir="auto">${L(o.title) || o.title.en || o.title.ar}</b><span class="sx-muted">${[L(o.badge), o.startDate ? `${date(o.startDate)} ${rarr()}` : '', o.endDate ? `${o.startDate ? '' : rarr() + ' '}${date(o.endDate)}` : ''].filter(Boolean).join(sep())}</span></div>
              <span class="sx-tag ${STATE[st]}">${tr('of.state.' + st)}</span>
              <div class="sx-actions"><button type="button" class="btn btn--line" data-of-edit="${o._id}">${tr('admin.edit')}</button>
                <button type="button" class="btn btn--line" data-of-toggle="${o._id}">${tr(o.active ? 'of.hide' : 'of.show')}</button>
                <button type="button" class="btn btn--quiet" data-of-del="${o._id}">${tr('admin.remove')}</button></div></article>`; })}</div>`
        : html`<div class="sx-empty">${icon('tag')}<p>${tr('of.none')}</p><button type="button" class="btn btn--primary" data-of-new>${tr('of.new')}</button></div>`}</div>`);
    if (first) enterSection(main);
  };
  const load = async (flashId) => {
    try { list = await api('/offers/all'); err = null; } catch (e) { err = e; }
    if (!alive) return;
    draw(false); enterItems($$('[data-key]', main));
    if (flashId) flash($(`[data-key="${CSS.escape(flashId)}"]`, main));
  };

  function form(o) {
    const v = (k, lang) => (o && o[k] ? o[k][lang] || '' : '');
    const f = (name, label, value, attrs = '') => html`<div class="field"><label for="of-${name}">${label}</label><input id="of-${name}" class="input" name="${name}" value="${value || ''}" ${attrs === 'rtl' ? html`dir="rtl"` : ''}></div>`;
    const d = openDialog({ title: tr(o ? 'of.edit' : 'of.new'), wide: true, body: html`<form class="cw-form" data-of-form novalidate enctype="multipart/form-data">
      ${f('titleEn', tr('of.titleEn'), v('title', 'en'))}${f('titleAr', tr('of.titleAr'), v('title', 'ar'), 'rtl')}
      <div class="field"><label for="of-textEn">${tr('of.textEn')}</label><textarea id="of-textEn" name="textEn" rows="3">${v('text', 'en')}</textarea></div>
      <div class="field"><label for="of-textAr">${tr('of.textAr')}</label><textarea id="of-textAr" name="textAr" rows="3" dir="rtl">${v('text', 'ar')}</textarea></div>
      ${f('badgeEn', tr('of.badgeEn'), v('badge', 'en'))}${f('badgeAr', tr('of.badgeAr'), v('badge', 'ar'), 'rtl')}
      ${f('ctaTextEn', tr('of.ctaEn'), v('ctaText', 'en'))}${f('ctaTextAr', tr('of.ctaAr'), v('ctaText', 'ar'), 'rtl')}
      <div class="field cw-wide"><label for="of-link">${tr('of.link')}</label><input id="of-link" class="input" name="ctaLink" dir="ltr" value="${(o && o.ctaLink) || ''}"><p class="hint">${tr('of.linkHint')}</p></div>
      <div class="field cw-wide of-image"><span class="cw-label">${tr('of.image')}</span><div class="of-preview" data-preview>${o && o.image ? html`<img src="${imgUrl(o)}" alt="">` : html`<span>${tr('of.noImage')}</span>`}</div>
        <label class="btn btn--line">${tr('of.image')}<input type="file" name="image" accept="image/jpeg,image/png,image/webp" class="sr-only"></label>
        ${o && o.image ? html`<label class="sx-check"><input type="checkbox" name="removeImage" value="true"> ${tr('of.removeImage')}</label>` : ''}</div>
      <div class="field"><label for="of-start">${tr('of.start')}</label><input id="of-start" class="input" type="date" name="startDate" value="${(o && o.startDate) || ''}"></div>
      <div class="field"><label for="of-end">${tr('of.end')}</label><input id="of-end" class="input" type="date" name="endDate" value="${(o && o.endDate) || ''}"></div>
      <div class="field"><label for="of-order">${tr('of.order')}</label><input id="of-order" class="input" type="number" name="order" value="${(o && o.order) || 0}"></div>
      <label class="sx-check"><input type="checkbox" name="active" ${!o || o.active ? html`checked` : ''}> ${tr('of.state.live')}</label>
      <p class="form-msg cw-wide" data-msg></p>
      <div class="sx-actions cw-wide"><button type="button" class="btn btn--line" data-dlg-close>${tr('ct.cancelEdit')}</button><button type="submit" class="btn btn--primary">${tr('ct.save')}</button></div></form>` });
    const fm = $('[data-of-form]', d.el);
    let preview = null;
    fm.addEventListener('change', (e) => {
      if (e.target.name !== 'image' && e.target.name !== 'removeImage') return;
      const file = fm.image.files[0], box = $('[data-preview]', fm), rm = fm.removeImage && fm.removeImage.checked;
      if (preview) URL.revokeObjectURL(preview);
      preview = file ? URL.createObjectURL(file) : null;
      render(box, file ? html`<img src="${preview}" alt="">` : o && o.image && !rm ? html`<img src="${imgUrl(o)}" alt="">` : html`<span>${tr('of.noImage')}</span>`);
    });
    fm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(fm);
      fd.set('active', fm.active.checked ? 'true' : 'false');
      if (!fm.removeImage || !fm.removeImage.checked) fd.delete('removeImage');
      if (!fm.image.files[0]) fd.delete('image');
      await busy($('button[type="submit"]', fm), async () => {
        try { const saved = await api(o ? '/offers/' + encodeURIComponent(o._id) : '/offers', { method: o ? 'PUT' : 'POST', body: fd }); d.close(); toast(tr('of.saved')); load(saved && saved._id); }
        catch (x) { showError(fm, x); }
      });
    });
    d.el.addEventListener('close', () => { if (preview) URL.revokeObjectURL(preview); });
  }

  main.addEventListener('click', async (e) => {
    const t = e.target;
    if (t.closest('[data-of-new]')) { form(null); return; }
    const ed = t.closest('[data-of-edit]'); if (ed) { form(list.find((x) => x._id === ed.dataset.ofEdit)); return; }
    const tg = t.closest('[data-of-toggle]');
    if (tg) { const o = list.find((x) => x._id === tg.dataset.ofToggle);
      await busy(tg, async () => { try { await api('/offers/' + encodeURIComponent(o._id) + '/active', { method: 'PATCH', body: { active: !o.active } }); load(o._id); } catch (x) { toast(errorText(x), 'error'); } }); return; }
    const dl = t.closest('[data-of-del]');
    if (dl) { if (!(await confirmBox({ title: tr('admin.remove'), text: tr('of.deleteConfirm'), danger: true, ok: tr('admin.remove') }))) return;
      await busy(dl, async () => { try { await api('/offers/' + encodeURIComponent(dl.dataset.ofDel), { method: 'DELETE' }); toast(tr('sx.of.deleted')); load(); } catch (x) { toast(errorText(x), 'error'); } }); return; }
    if (t.closest('[data-retry]')) { err = null; list = null; draw(false); load(); }
  }, on);
  draw(true); load();
  const onLang = () => draw(false);
  window.addEventListener('ff:lang', onLang);
  return () => { alive = false; ac.abort(); window.removeEventListener('ff:lang', onLang); };
}
