// Motion for the staff dashboard (docs/designs/staff-rebuild.md 8 and 8.1 item 7).
// Rich, but never in the way: transform/opacity only, short (150-400 ms), interruptible, nothing loops while
// someone reads, data someone is looking at never moves by itself. Reduced motion: all of it off.
/* global gsap */
import { reduced } from '../../../js/motion/motion.js';

export { reduced };
const on = () => !!window.gsap && !reduced();
const EASE = 'power3.out';

/** A section opens: its head rises, the toolbar follows, then the cards/rows on screen arrive in a stagger. */
export function enterSection(root) {
  if (!on() || !root) return;
  const head = root.querySelectorAll('.sx-head > *');
  const items = [...root.querySelectorAll('[data-enter]')].filter(inView).slice(0, 24);
  const tl = gsap.timeline({ defaults: { ease: EASE } });
  if (head.length) tl.from(head, { y: 14, autoAlpha: 0, duration: 0.4, stagger: 0.05, clearProps: 'all' });
  if (items.length) tl.from(items, { y: 16, autoAlpha: 0, duration: 0.42, stagger: 0.035, clearProps: 'all' }, head.length ? '-=0.25' : 0);
}
const inView = (el) => { const r = el.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; };

/** New rows/cards that arrived later (a second page, a live refresh adding an item): slide in once. */
export function enterItems(nodes) {
  if (!on()) return;
  const list = [...nodes].filter(inView).slice(0, 24);
  if (list.length) gsap.from(list, { y: 10, autoAlpha: 0, duration: 0.32, stagger: 0.03, ease: EASE, clearProps: 'all' });
}

/** Numbers count to their value now (the "today" page): <b data-count="1234"> with a formatter. */
export function countNow(root, format) {
  root.querySelectorAll('[data-count]').forEach((el) => {
    const end = parseFloat(el.dataset.count);
    if (!isFinite(end)) return;
    if (!on()) { el.textContent = format(end); return; }
    const o = { v: 0 };
    gsap.to(o, { v: end, duration: 1.1, ease: 'power2.out', onUpdate: () => { el.textContent = format(Math.round(o.v)); } });
  });
}

/** A number already on screen changed (a live counter): it ticks to the new value and pops once. */
export function tickTo(el, value, format) {
  if (!el) return;
  const from = parseFloat(el.dataset.now ?? el.dataset.count ?? '0') || 0;
  el.dataset.now = value;
  if (!on() || from === value) { el.textContent = format(value); return; }
  const o = { v: from };
  gsap.to(o, { v: value, duration: 0.6, ease: 'power2.out', onUpdate: () => { el.textContent = format(Math.round(o.v)); } });
  pop(el);
}

/** A small badge or figure pops (a counter that changed). */
export function pop(el) {
  if (!on() || !el) return;
  gsap.fromTo(el, { scale: 1.35 }, { scale: 1, duration: 0.45, ease: 'back.out(3)', clearProps: 'transform' });
}

/** Bars and rings draw to their value: [data-bar] uses --v (0-1) as width; [data-ring] the stroke. */
export function drawBars(root) {
  root.querySelectorAll('[data-bar]').forEach((el) => {
    if (!on()) return;
    gsap.from(el, { scaleX: 0, transformOrigin: document.documentElement.dir === 'rtl' ? 'right' : 'left', duration: 0.9, ease: 'power2.out', clearProps: 'transform' });
  });
  root.querySelectorAll('[data-ring]').forEach((el) => {
    const len = el.getTotalLength ? el.getTotalLength() : 100;
    const v = Math.max(0, Math.min(1, parseFloat(el.dataset.ring) || 0));
    el.style.strokeDasharray = `${len}`;
    const end = len * (1 - v);
    if (!on()) { el.style.strokeDashoffset = `${end}`; return; }
    gsap.fromTo(el, { strokeDashoffset: len }, { strokeDashoffset: end, duration: 1.2, ease: 'power2.out' });
  });
}

/** The side menu's highlight glides to the chosen item. */
export function glide(marker, target) {
  if (!marker) return;
  if (!target) { marker.style.opacity = '0'; return; }
  const y = target.offsetTop, h = target.offsetHeight;
  marker.style.opacity = '1';
  if (!on() || !marker.dataset.placed) { marker.style.transform = `translateY(${y}px)`; marker.style.height = `${h}px`; marker.dataset.placed = '1'; return; }
  gsap.to(marker, { y, height: h, duration: 0.42, ease: 'power3.inOut', overwrite: true });
}

/** The bell rings (something new arrived). */
export function ring(el) {
  if (!el) return;
  el.classList.remove('is-ringing'); void el.offsetWidth;
  if (!reduced()) el.classList.add('is-ringing');
}

/** A row that was just saved or opened from a link flashes once. */
export function flash(el) {
  if (!el) return;
  el.classList.remove('sx-flash'); void el.offsetWidth; el.classList.add('sx-flash');
  setTimeout(() => el.classList.remove('sx-flash'), 1700);
}

/** A panel or menu drops open (bell panel, user menu). */
export function dropIn(el) {
  if (!on() || !el) return;
  gsap.fromTo(el, { y: -8, scale: 0.97, autoAlpha: 0 }, { y: 0, scale: 1, autoAlpha: 1, duration: 0.24, ease: EASE, clearProps: 'all' });
}

/** A window grows out of the row/button it was opened from (or rises, when opened from a link). */
export function growFrom(box, origin) {
  if (!on() || !box) return;
  if (!origin) { gsap.fromTo(box, { y: 18, scale: 0.98, autoAlpha: 0 }, { y: 0, scale: 1, autoAlpha: 1, duration: 0.32, ease: EASE, clearProps: 'all' }); return; }
  const a = origin.getBoundingClientRect(), b = box.getBoundingClientRect();
  if (!b.width || !b.height) return;
  gsap.fromTo(box, {
    x: (a.left + a.width / 2) - (b.left + b.width / 2), y: (a.top + a.height / 2) - (b.top + b.height / 2),
    scaleX: Math.max(0.2, a.width / b.width), scaleY: Math.max(0.05, a.height / b.height), autoAlpha: 0.4
  }, { x: 0, y: 0, scaleX: 1, scaleY: 1, autoAlpha: 1, duration: 0.42, ease: 'power3.out', clearProps: 'all' });
}

/** Rows move to their new places after a sort or filter the person asked for (FLIP).
    measure() before the change, then play() after it. Rows are matched by data-key. */
export function flipRows(container) {
  const first = new Map();
  if (on() && container) container.querySelectorAll('[data-key]').forEach((el) => first.set(el.dataset.key, el.getBoundingClientRect().top));
  return function play() {
    if (!on() || !container) return;
    const moved = [], fresh = [];
    container.querySelectorAll('[data-key]').forEach((el) => {
      if (!inView(el)) return;
      const was = first.get(el.dataset.key);
      if (was == null) { fresh.push(el); return; }
      const dy = was - el.getBoundingClientRect().top;
      if (Math.abs(dy) > 1) moved.push([el, dy]);
    });
    moved.slice(0, 40).forEach(([el, dy]) => gsap.fromTo(el, { y: dy }, { y: 0, duration: 0.45, ease: 'power3.out', clearProps: 'transform' }));
    if (fresh.length) gsap.from(fresh.slice(0, 24), { autoAlpha: 0, y: 8, duration: 0.3, stagger: 0.02, clearProps: 'all' });
  };
}
