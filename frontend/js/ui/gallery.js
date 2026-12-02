// Trip photo gallery: a departure card with several photos opens them full screen (arrows, keys, swipe).
import { html, render, $ } from '../core/html.js';
import { tr } from '../core/i18n.js';
import { num } from '../core/format.js';
import { icon } from './icons.js';
import { openPanel } from '../motion/motion.js';

let photos = [], i = 0, title = '';

function draw() {
  const d = $('#gallery');
  const p = photos[i];
  render(d, html`<div class="gallery-box">
    <div class="gallery-head"><b dir="auto">${title}</b><span class="hint">${num(i + 1)} / ${num(photos.length)}</span>
      <button type="button" class="icon-btn" data-g-close aria-label="${tr('nx.close')}">${icon('close')}</button></div>
    <figure><img src="${p.url}" alt="${p.caption || title}">${p.caption ? html`<figcaption dir="auto">${p.caption}</figcaption>` : ''}</figure>
    ${photos.length > 1 ? html`<button type="button" class="gallery-nav is-prev" data-g="-1" aria-label="‹">${icon('arrow', { cls: 'is-back' })}</button>
      <button type="button" class="gallery-nav is-next" data-g="1" aria-label="›">${icon('arrow')}</button>` : ''}
  </div>`);
}

/** Open the gallery: list = [{ url, caption }]. */
export function openGallery(list, name, start = 0) {
  photos = list; title = name; i = start;
  let d = $('#gallery');
  if (!d) {
    d = document.createElement('dialog');
    d.id = 'gallery'; d.className = 'sheet gallery';
    d.setAttribute('aria-label', tr('ph.title'));
    document.body.appendChild(d);
    const step = (n) => { i = (i + n + photos.length) % photos.length; draw(); };
    d.addEventListener('click', (e) => {
      if (e.target === d || e.target.closest('[data-g-close]')) d.close();
      const g = e.target.closest('[data-g]'); if (g) step(Number(g.dataset.g) * (document.documentElement.dir === 'rtl' ? -1 : 1));
    });
    d.addEventListener('keydown', (e) => {
      const rtl = document.documentElement.dir === 'rtl';
      if (e.key === 'ArrowRight') step(rtl ? -1 : 1);
      if (e.key === 'ArrowLeft') step(rtl ? 1 : -1);
    });
    let x0 = null;
    d.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    d.addEventListener('touchend', (e) => {
      if (x0 == null) return;
      const dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 50) step((dx < 0 ? 1 : -1) * (document.documentElement.dir === 'rtl' ? -1 : 1));
    });
  }
  draw();
  d.showModal();
  openPanel($('.gallery-box', d));
}
