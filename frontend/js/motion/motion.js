// Motion for the whole site: one system, ported from the first site's js/animations.js (same durations,
// easing and reduced-motion rule). GSAP + ScrollTrigger + Lenis are the files in vendor/ (globals).
// Each page builds its motion inside a context (page()) that is undone when the page closes.
/* global gsap, ScrollTrigger, Lenis */

const EASE = 'power3.out';
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const ready = () => !!(window.gsap && window.ScrollTrigger);
let lenis = null;

/** Smooth scrolling, the reading line, the header's shadow. Once, at start. */
export function initMotion() {
  const header = document.querySelector('.header');
  const progress = document.querySelector('.progress');
  const onScroll = () => {
    const y = window.scrollY;
    if (header) header.classList.toggle('is-scrolled', y > 8);
    if (progress) {
      const max = document.documentElement.scrollHeight - innerHeight;
      progress.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  if (!ready() || reduced()) return;
  gsap.registerPlugin(ScrollTrigger);
  gsap.defaults({ ease: EASE, duration: 0.45 });
  if (window.Lenis) {
    lenis = new Lenis({ duration: 1.1, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
    lenis.on('scroll', ScrollTrigger.update);
    document.addEventListener('ff:page', () => lenis.resize()); // a new page: its own length
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }
}
/** Pause smooth scrolling while a window (dialog, side menu) is open. */
export const lockScroll = (on) => { if (lenis) on ? lenis.stop() : lenis.start(); };
/** Scroll smoothly to an element (under the sticky header). */
export function scrollToEl(el) {
  if (!el) return;
  const offset = -(document.querySelector('.header')?.offsetHeight || 68) - 12;
  // re-measure first: right after a page change the smooth scroller still knows the old page's length and
  // would stop short (Contact from the Trips page stopped half way down the home page)
  if (lenis) { lenis.resize(); lenis.scrollTo(el, { offset }); } else window.scrollTo({ top: el.getBoundingClientRect().top + scrollY + offset, behavior: reduced() ? 'auto' : 'smooth' });
}
/** Back to the top of the page (the tab of the page already open was tapped again). */
export function scrollToTop() {
  if (lenis) { lenis.resize(); lenis.scrollTo(0); } else window.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' });
}

/** Wrap each word of an element so it can rise from behind a mask. Returns the inner spans. */
function splitWords(el) {
  if (el.dataset.split) return el.querySelectorAll('.w-in');
  el.dataset.split = '1';
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach((node) => {
    const frag = document.createDocumentFragment();
    node.textContent.split(/(\s+)/).forEach((part) => {
      if (!part) return;
      if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
      const o = document.createElement('span'); o.className = 'w';
      const i = document.createElement('span'); i.className = 'w-in'; i.textContent = part;
      o.appendChild(i); frag.appendChild(o);
    });
    node.parentNode.replaceChild(frag, node);
  });
  return el.querySelectorAll('.w-in');
}

/** Run page motion inside a GSAP context; returns a function that undoes it all. */
export function page(root, build) {
  if (!ready() || reduced()) return () => {};
  const ctx = gsap.context(() => build(root), root);
  requestAnimationFrame(() => ScrollTrigger.refresh());
  return () => ctx.revert();
}

/* ---------------- presets (call inside page()) ---------------- */

/** The hero: words rise, the journey line draws, the photo uncovers from its centre. */
export function heroIntro(hero) {
  const h1 = hero.querySelector('h1');
  const words = h1 ? splitWords(h1) : [];
  const rtl = document.documentElement.dir === 'rtl';
  const tl = gsap.timeline();
  tl.from(hero.querySelector('.hero-kicker'), { y: 8 })
    .from(words, { yPercent: 108, duration: 0.7, stagger: 0.04 }, '-=0.2')
    .fromTo(hero.querySelector('.hero-journey .journey-line'),
      { clipPath: rtl ? 'inset(-6px 0 -6px 100%)' : 'inset(-6px 100% -6px 0)' },
      { clipPath: 'inset(-6px 0% -6px 0%)', duration: 0.9, ease: 'power2.inOut', clearProps: 'clipPath' }, '-=0.35')
    .from(hero.querySelectorAll('.hero-lede, .hero-actions > *, .hero-proof'), { y: 14, stagger: 0.06 }, '-=0.6');
  const frame = hero.querySelector('.arch-frame');
  if (frame) {
    tl.fromTo(frame, { clipPath: 'inset(18% 14% 18% 14% round 999px 999px 20px 20px)' },
      { clipPath: 'inset(0% 0% 0% 0% round 999px 999px 20px 20px)', duration: 1.1, ease: 'power3.inOut', clearProps: 'clipPath' }, 0.1)
      .from(frame.querySelector('img'), { scale: 1.14, duration: 1.4, clearProps: 'transform' }, 0.1)
      .from(hero.querySelector('.arch-outline'), { autoAlpha: 0, scale: 0.96, duration: 0.8 }, 0.6)
      .from(hero.querySelector('.arch-tag'), { y: 16, autoAlpha: 0 }, 0.9);
    // the photo drifts a little slower than the page (depth), wide screens only
    if (matchMedia('(min-width: 901px)').matches) {
      gsap.to(frame, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
    }
  }
}

/** Section headings rise word by word, their intro line fades up after. */
export function revealHeads(root) {
  root.querySelectorAll('.section-head').forEach((head) => {
    const h = head.querySelector('h2');
    const words = h ? splitWords(h) : [];
    const tl = gsap.timeline({ scrollTrigger: { trigger: head, start: 'top 85%', once: true } });
    if (words.length) tl.from(words, { yPercent: 108, duration: 0.6, stagger: 0.035 });
    const p = head.querySelectorAll(':scope > p');
    if (p.length) tl.from(p, { y: 12, autoAlpha: 0, duration: 0.5 }, words.length ? '-=0.35' : 0);
  });
}

/** Blocks fade up as they come into view (max 8 staggered together). */
export function revealBlocks(nodes) {
  const items = gsap.utils.toArray(nodes);
  if (!items.length) return;
  gsap.set(items, { y: 18, autoAlpha: 0 });
  ScrollTrigger.batch(items, { start: 'top 90%', once: true, batchMax: 8,
    onEnter: (b) => gsap.to(b, { y: 0, autoAlpha: 1, duration: 0.55, stagger: 0.07, overwrite: true }) });
}

/** A departure card's route line draws from departure to return date once it is shown. */
export function drawRoutes(root) {
  const rtl = document.documentElement.dir === 'rtl';
  root.querySelectorAll('.ticket .journey-line').forEach((line) => {
    gsap.fromTo(line, { clipPath: rtl ? 'inset(-6px 0 -6px 100%)' : 'inset(-6px 100% -6px 0)' },
      { clipPath: 'inset(-6px 0% -6px 0%)', duration: 0.8, ease: 'power2.inOut', clearProps: 'clipPath',
        scrollTrigger: { trigger: line, start: 'top 92%', once: true } });
  });
}

/** Numbers count up once they come into view ("2011" counts from 1971, "4.5" from 0). */
export function countUp(root, format) {
  root.querySelectorAll('[data-count]').forEach((el) => {
    const end = parseFloat(el.dataset.count);
    if (!isFinite(end)) return;
    const decimals = (el.dataset.count.split('.')[1] || '').length;
    const o = { v: end >= 1000 ? end - 40 : 0 };
    gsap.to(o, { v: end, duration: 1.3, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true },
      onUpdate: () => { el.textContent = format(o.v.toFixed(decimals)); } });
  });
}

/** The About stamp settles onto the page with a small turn, like a stamp being set down. */
export function stamp(el) {
  if (!el) return;
  gsap.fromTo(el, { scale: 1.12, rotation: -16, autoAlpha: 0 },
    { scale: 1, rotation: -8, autoAlpha: 1, duration: 0.55, ease: 'back.out(1.6)', scrollTrigger: { trigger: el, start: 'top 85%', once: true } });
}

/** A window or the chat opening: pops in (desktop) or slides up (phones). */
export function openPanel(el, { sheet = false } = {}) {
  if (!ready() || reduced() || !el) return;
  gsap.fromTo(el, sheet ? { yPercent: 100 } : { y: 10, scale: 0.98, autoAlpha: 0 },
    sheet ? { yPercent: 0, duration: 0.38, clearProps: 'transform' } : { y: 0, scale: 1, autoAlpha: 1, duration: 0.28, clearProps: 'transform,opacity,visibility' });
}

/** A field with a problem shakes once. */
export function shake(el) {
  if (!el || reduced()) return;
  el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
}
