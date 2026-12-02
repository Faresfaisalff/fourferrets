/* ============================================================
   Four Ferrets — smooth scrolling (Lenis) + animations (GSAP)
   Load AFTER gsap, ScrollTrigger, lenis and js/app.js.
   ============================================================ */
(function () {
  if (!window.gsap || !window.ScrollTrigger || !window.Lenis) {
    console.warn('[animations] GSAP, ScrollTrigger or Lenis not loaded — skipping.');
    return;
  }

  gsap.registerPlugin(ScrollTrigger);

  // One motion system for the whole site: one easing curve, a few durations, small distances.
  // Short for feedback, a little longer for things that enter. Nothing loops unless it is "live".
  const EASE = 'power3.out';                       // close to cubic-bezier(0.22, 1, 0.36, 1)
  const T = { fast: 0.16, menu: 0.2, enter: 0.45 }; // seconds
  const RISE = 10;                                 // px an element rises when it enters
  const STAGGER = 0.05;                            // s between items (only the first few)
  gsap.defaults({ ease: EASE, duration: T.enter });

  // Respect users who turned off motion in their OS settings.
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) return;

  /* ---------------- 1. Lenis smooth scrolling ---------------- */
  // Lenis needs native smooth scrolling off (style.css sets html{scroll-behavior:smooth}).
  document.documentElement.style.scrollBehavior = 'auto';

  const lenis = new Lenis({
    duration: 1.15,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
  });
  window.lenis = lenis;

  // Drive Lenis from GSAP's ticker so ScrollTrigger stays in sync.
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  // Stop page scrolling behind open modals / the chat panel.
  const MODAL_IDS = ['accountSettingsModal', 'privacyModal', 'contractModal', 'importModal', 'newContractModal', 'reserveModal'];
  const lockTargets = MODAL_IDS
    .map((id) => document.getElementById(id))
    .filter(Boolean);
  const syncLock = () => {
    const anyOpen = lockTargets.some((el) => !el.classList.contains('hidden'));
    anyOpen ? lenis.stop() : lenis.start();
  };
  lockTargets.forEach((el) =>
    new MutationObserver(syncLock).observe(el, { attributes: true, attributeFilter: ['class'] })
  );
  // Let inner scroll areas (chat thread, modals, schedule scroller) scroll normally.
  ['.modal-box', '.chat-thread', '.chat-widget-panel', '.sched-scroller'].forEach((sel) =>
    document.querySelectorAll(sel).forEach((el) => el.setAttribute('data-lenis-prevent', ''))
  );

  // Route the app's own scroll helpers (nav links, back-to-top, portal) through Lenis.
  const NAV_OFFSET = -((document.querySelector('.nav') || {}).offsetHeight || 72);
  if (typeof window.goSiteAnchor === 'function') {
    window.goSiteAnchor = function (id) {
      if (typeof window.goSite === 'function') window.goSite();
      setTimeout(() => {
        const el = document.getElementById(id);
        if (el) lenis.scrollTo(el, { offset: NAV_OFFSET });
        ScrollTrigger.refresh();
      }, 30);
    };
  }
  if (typeof window.scrollToTop === 'function') {
    window.scrollToTop = () => lenis.scrollTo(0);
  }
  const activeViewId = () => (document.querySelector('.view.active-view') || {}).id;
  ['goSite', 'goPortal'].forEach((name) => {
    const orig = window[name];
    if (typeof orig !== 'function') return;
    window[name] = function () {
      const before = activeViewId();
      const r = orig.apply(this, arguments);
      if (name === 'goPortal') lenis.scrollTo(0, { immediate: true });
      if (activeViewId() !== before) fadeInView(document.querySelector('.view.active-view'));
      requestAnimationFrame(() => ScrollTrigger.refresh());
      return r;
    };
  });

  // Soft fade when switching between the public site and the portal.
  function fadeInView(view) {
    if (!view) return;
    gsap.fromTo(view, { autoAlpha: 0 }, { autoAlpha: 1, duration: T.enter, clearProps: 'opacity,visibility' });
    if (view.id === 'view-portal') {
      requestAnimationFrame(() => {
        const cards = gsap.utils.toArray(view.querySelectorAll('.auth-box, .dash-card'))
          .filter((el) => el.offsetParent !== null).slice(0, 6);
        gsap.from(cards, { y: RISE, autoAlpha: 0, stagger: STAGGER, clearProps: 'transform' });
      });
    }
  }

  /* ---------------- 2. Hero intro ---------------- */
  // Wrap each word of the headline so it can slide up from behind a mask.
  // (setLang() rewrites the heading later, which simply removes the wrappers.)
  function splitWords(el) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((node) => {
      const frag = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
        const outer = document.createElement('span');
        outer.className = 'ff-word';
        const inner = document.createElement('span');
        inner.className = 'ff-word-in';
        inner.textContent = part;
        outer.appendChild(inner);
        frag.appendChild(outer);
      });
      node.parentNode.replaceChild(frag, node);
    });
    return el.querySelectorAll('.ff-word-in');
  }

  const hero = document.querySelector('.hero');
  if (hero) {
    const heroTitle = hero.querySelector('h1');
    const words = heroTitle ? splitWords(heroTitle) : [];
    // One entrance: the headline's words rise from behind a mask, then the text, buttons and globe settle in.
    const tl = gsap.timeline({ defaults: { ease: EASE } })
      .from('.hero .eyebrow', { y: 8, autoAlpha: 0, duration: T.enter });
    if (words.length) tl.from(words, { yPercent: 105, duration: 0.6, stagger: 0.035 }, '-=0.25');
    else tl.from('.hero h1', { y: RISE, autoAlpha: 0 }, '-=0.25');
    tl
      .from('.hero .lede', { y: RISE, autoAlpha: 0 }, '-=0.35')
      .from('.hero .hero-ctas > *', { y: 8, autoAlpha: 0, stagger: STAGGER }, '-=0.3')
      .from('.globe-wrap', { scale: 0.97, autoAlpha: 0, duration: 0.6 }, '-=0.5');
    // The photo is uncovered from its centre outwards (a mask), while the picture settles from a slight zoom.
    if (document.querySelector('.hero-photo')) {
      tl.fromTo('.hero-photo', { clipPath: 'inset(16% 12% 16% 12% round 16px)' },
          { clipPath: 'inset(0% 0% 0% 0% round 16px)', duration: 1.0, ease: 'power3.inOut', clearProps: 'clipPath' }, 0.1)
        .from('.hero-photo img', { scale: 1.12, duration: 1.3, ease: 'power3.out', clearProps: 'transform' }, 0.1);
    }
  }


  // While the hero scrolls away, its photo drifts a little slower than the page (a quiet sense of depth).
  if (document.querySelector('.hero-photo') && window.matchMedia('(min-width: 901px)').matches) {
    gsap.to('.hero-photo', { yPercent: 8, ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  }

  /* ---------------- 2b. Reading progress line + nav shadow ---------------- */
  const progress = document.createElement('div');
  progress.className = 'ff-progress';
  progress.setAttribute('aria-hidden', 'true');
  document.body.appendChild(progress);
  gsap.set(progress, { scaleX: 0 });
  const nav = document.querySelector('.nav');
  ScrollTrigger.create({
    start: 0,
    end: 'max',
    onUpdate: (self) => {
      gsap.set(progress, { scaleX: self.progress });
      if (nav) nav.classList.toggle('is-scrolled', self.scroll() > 12);
    },
  });

  /* ---------------- 3. Stats: rise one after another and count up ---------------- */
  document.querySelectorAll('.stats .stat').forEach((stat, i) => {
    const b = stat.querySelector('b');
    gsap.from(stat, {
      y: 12, autoAlpha: 0, delay: i * 0.08, duration: 0.5, ease: 'power2.out',
      scrollTrigger: { trigger: '.stats', start: 'top 90%', once: true },
    });
    if (!b) return;
    const m = b.textContent.trim().match(/^(\d+(?:\.\d+)?)(.*)$/); // "2011", "5", "4.5"
    if (!m) return;                                                  // "A" stays as is
    const end = parseFloat(m[1]);
    const decimals = (m[1].split('.')[1] || '').length;
    const suffix = m[2];
    const start = end >= 1000 ? end - 40 : 0; // years count up a little, not from 0
    const counter = { v: start };
    gsap.to(counter, {
      v: end, duration: 1.2,
      scrollTrigger: { trigger: '.stats', start: 'top 90%', once: true },
      onUpdate: () => { const n = counter.v.toFixed(decimals); b.textContent = (typeof localizeNumber === 'function' ? localizeNumber(n) : n) + suffix; },
    });
  });

  /* ---------------- 4. Section reveals ---------------- */
  // Each section heading rises word by word from behind a mask (like the hero headline, but quicker),
  // then its intro line fades up. Text that is replaced later (language switch) simply shows as it is.
  gsap.utils.toArray('#view-site .section-head').forEach((head) => {
    const h2 = head.querySelector('h2');
    const words = h2 ? splitWords(h2) : [];
    const tl = gsap.timeline({ scrollTrigger: { trigger: head, start: 'top 85%', once: true } });
    if (words.length) tl.from(words, { yPercent: 105, duration: 0.55, stagger: 0.03, ease: 'power3.out' });
    const sub = head.querySelector(':scope > p');
    if (sub) tl.from(sub, { y: 12, autoAlpha: 0, duration: 0.5, ease: 'power2.out' }, words.length ? '-=0.35' : 0);
  });
  gsap.utils.toArray('.about-copy, .contact-grid > *').forEach((el, i) => {
    gsap.from(el, {
      y: 16, autoAlpha: 0, duration: 0.55, ease: 'power2.out', delay: el.matches('.contact-grid > *') ? (i % 2) * 0.1 : 0,
      scrollTrigger: { trigger: el, start: 'top 85%', once: true },
    });
  });

  // The About stamp settles onto the page with a small turn, like a stamp being set down.
  const stamp = document.querySelector('.stamp');
  if (stamp) {
    gsap.fromTo(stamp, { scale: 1.08, rotation: -14, autoAlpha: 0 },
      { scale: 1, rotation: -8, autoAlpha: 1, duration: 0.5, scrollTrigger: { trigger: stamp, start: 'top 85%', once: true } });
  }

  /* ---------------- 5. Cards (rendered by app.js, re-rendered on language switch) ---------------- */
  const CARD_SEL = '.loc-card, .offer-card, #publicScheduleList > *, #faqList > details, #aboutList > li';
  const rtl = () => document.documentElement.dir === 'rtl';

  // A departure card draws its route line from the start date to the end date once it is shown.
  function drawRoute(card) {
    const route = card.querySelector && card.querySelector('.route');
    if (!route) return;
    gsap.fromTo(route,
      { clipPath: rtl() ? 'inset(-4px 0 -4px 100%)' : 'inset(-4px 100% -4px 0)' },
      { clipPath: 'inset(-4px 0% -4px 0%)', duration: 0.7, ease: 'power2.inOut', delay: 0.15, clearProps: 'clipPath' });
  }

  let cardTriggers = [];
  // Cards removed by a re-render (language switch) drop their waiting scroll triggers.
  function dropRemovedTriggers() {
    cardTriggers = cardTriggers.filter((st) => (st.trigger && st.trigger.isConnected) || (st.kill(), false));
  }

  function revealCards(root) {
    const fresh = gsap.utils.toArray(root.querySelectorAll(CARD_SEL)).filter((el) => !el.dataset.ffAnim);
    if (!fresh.length) return;
    fresh.forEach((el) => (el.dataset.ffAnim = '1'));

    // Cards already on screen (or above it) just appear, so a language switch never hides content.
    const vh = window.innerHeight;
    const later = fresh.filter((el) => el.getBoundingClientRect().top > vh * 0.92);
    fresh.filter((el) => !later.includes(el)).forEach((el) =>
      gsap.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: T.menu })
    );
    if (!later.length) return;

    gsap.set(later, { y: 16, autoAlpha: 0 });
    cardTriggers = cardTriggers.concat(ScrollTrigger.batch(later, {
      start: 'top 92%',
      once: true,
      batchMax: 8,
      onEnter: (batch) => {
        gsap.to(batch, { y: 0, autoAlpha: 1, duration: 0.5, ease: 'power2.out', stagger: 0.07, overwrite: true });
        batch.forEach(drawRoute);
      },
    }));
  }

  ['offersGrid', 'locationsGrid', 'publicScheduleList', 'faqList', 'aboutList'].forEach((id) => {
    const grid = document.getElementById(id);
    if (!grid) return;
    revealCards(grid);
    new MutationObserver(() => {
      dropRemovedTriggers();
      revealCards(grid);
      ScrollTrigger.refresh();
    }).observe(grid, { childList: true });
  });

  // Cards lift a little under the mouse (not on touch screens, where there is no hover).
  if (window.matchMedia('(hover: hover)').matches) {
    document.addEventListener('mouseover', (e) => {
      const card = e.target.closest && e.target.closest('.loc-card, .sched-card, .offer-card');
      if (card && !card.dataset.ffHover) {
        card.dataset.ffHover = '1';
        card.addEventListener('mouseenter', () => gsap.to(card, { y: -3, duration: 0.25, ease: 'power2.out', overwrite: 'auto' }));
        card.addEventListener('mouseleave', () => gsap.to(card, { y: 0, duration: 0.2, ease: 'power2.in', overwrite: 'auto' }));
        gsap.to(card, { y: -3, duration: 0.25, ease: 'power2.out', overwrite: 'auto' });
      }
    });
  }

  /* ---------------- 6. FAQ: smooth open / close ---------------- */
  document.addEventListener('click', (e) => {
    const summary = e.target.closest && e.target.closest('#faqList summary');
    if (!summary) return;
    const item = summary.parentElement;
    const answer = item.querySelector('p');
    if (!answer) return;
    e.preventDefault();
    if (item.dataset.ffBusy) return;
    item.dataset.ffBusy = '1';
    const done = () => {
      gsap.set(answer, { clearProps: 'height,opacity,visibility,marginTop,overflow' });
      delete item.dataset.ffBusy;
      ScrollTrigger.refresh();
    };
    if (item.open) {
      gsap.to(answer, {
        height: 0, marginTop: 0, autoAlpha: 0, overflow: 'hidden', duration: T.menu, ease: 'power2.in',
        onComplete: () => { item.open = false; done(); },
      });
    } else {
      item.open = true;
      gsap.from(answer, {
        height: 0, marginTop: 0, autoAlpha: 0, overflow: 'hidden', duration: 0.32,
        onComplete: done,
      });
    }
  });

  /* ---------------- 7. Pop-ins: modals, user menu, chat ---------------- */
  // Runs a callback whenever an element loses its "hidden" class (i.e. is shown).
  function onShow(el, fn) {
    if (!el) return;
    let wasHidden = el.classList.contains('hidden');
    new MutationObserver(() => {
      const hidden = el.classList.contains('hidden');
      if (wasHidden && !hidden) fn();
      wasHidden = hidden;
    }).observe(el, { attributes: true, attributeFilter: ['class'] });
  }

  MODAL_IDS.forEach((id) => {
    const overlay = document.getElementById(id);
    onShow(overlay, () => {
      gsap.fromTo(overlay, { opacity: 0 }, { opacity: 1, duration: T.menu, clearProps: 'opacity' });
      // In the phone app windows slide up from the bottom (a "sheet"); on the website they pop in.
      const sheet = document.documentElement.classList.contains('is-native') ||
        (document.documentElement.classList.contains('is-app') && window.innerWidth <= 820);
      gsap.fromTo(overlay.querySelector('.modal-box'),
        sheet ? { yPercent: 100, opacity: 1 } : { y: 12, scale: 0.985, opacity: 0 },
        sheet ? { yPercent: 0, duration: 0.38, clearProps: 'transform' }
          : { y: 0, scale: 1, opacity: 1, duration: 0.3, clearProps: 'transform,opacity' });
    });
  });

  const dropdown = document.getElementById('userDropdown');
  onShow(dropdown, () => {
    gsap.fromTo(dropdown, { y: -6, opacity: 0 }, { y: 0, opacity: 1, duration: T.menu, clearProps: 'transform,opacity' });
  });

  const chatPanel = document.getElementById('chatWidgetPanel');
  onShow(chatPanel, () => {
    const rtl = document.documentElement.dir === 'rtl';
    gsap.fromTo(chatPanel,
      { scale: 0.98, y: 8, opacity: 0, transformOrigin: rtl ? 'bottom left' : 'bottom right' },
      { scale: 1, y: 0, opacity: 1, duration: 0.24, clearProps: 'transform,opacity' });
  });

  // The chat button fades in when it first appears for a logged-in client.
  const chatWidget = document.getElementById('chatWidget');
  onShow(chatWidget, () => {
    gsap.from('#chatWidgetBubble', { scale: 0.9, autoAlpha: 0, duration: 0.3, delay: 0.3, clearProps: 'transform,opacity,visibility' });
  });

  // New chat messages slide in. The threads are re-rendered every few seconds,
  // so only bubbles beyond the previous count are animated.
  ['widgetChatThread', 'supportChatThread'].forEach((id) => {
    const thread = document.getElementById(id);
    if (!thread) return;
    let lastCount = 0;
    new MutationObserver(() => {
      const bubbles = thread.querySelectorAll('.chat-bubble');
      const added = bubbles.length - lastCount;
      if (lastCount > 0 && added > 0 && added <= 3) {
        const fresh = Array.from(bubbles).slice(-added);
        gsap.from(fresh, { y: 8, opacity: 0, duration: 0.28, stagger: STAGGER, clearProps: 'transform,opacity' });
      }
      lastCount = bubbles.length;
    }).observe(thread, { childList: true });
  });

  // Contracts summary cards rise in one after another each time they're (re)drawn.
  const ctSummary = document.getElementById('ctSummary');
  if (ctSummary) {
    new MutationObserver(() => {
      if (ctSummary.offsetParent === null) return; // tab not visible
      gsap.from([...ctSummary.children].slice(0, 6), { y: 8, opacity: 0, duration: 0.35, stagger: STAGGER, clearProps: 'transform,opacity' });
    }).observe(ctSummary, { childList: true });
  }

  /* ---------------- 8. Tab switches fade in ---------------- */
  [['switchAuthTab', '.auth-panel.active'], ['switchAdminTab', '.admin-panel.active'], ['switchSupportTab', '.support-panel.active']].forEach(([name, sel]) => {
    const orig = window[name];
    if (typeof orig !== 'function') return;
    window[name] = function () {
      const r = orig.apply(this, arguments);
      const panel = document.querySelector(sel);
      if (panel) gsap.fromTo(panel, { y: 6, opacity: 0 }, { y: 0, opacity: 1, duration: 0.28, clearProps: 'transform,opacity' });
      return r;
    };
  });

  // Recalculate positions once images/fonts finish loading.
  window.addEventListener('load', () => ScrollTrigger.refresh());
})();
