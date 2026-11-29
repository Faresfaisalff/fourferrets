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
    gsap.fromTo(view, { autoAlpha: 0, y: 16 }, {
      autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out', clearProps: 'opacity,visibility,transform',
    });
    if (view.id === 'view-portal') {
      requestAnimationFrame(() => {
        const cards = gsap.utils.toArray(view.querySelectorAll('.auth-box, .dash-card, .admin-tabs'))
          .filter((el) => el.offsetParent !== null);
        gsap.from(cards, { y: 26, autoAlpha: 0, duration: 0.55, stagger: 0.08, ease: 'power3.out', clearProps: 'transform' });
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
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } })
      .from('.nav', { y: -30, autoAlpha: 0, duration: 0.6 })
      .from('.hero .eyebrow', { y: 20, autoAlpha: 0, duration: 0.6 }, '-=0.2');
    if (words.length) tl.from(words, { yPercent: 110, duration: 0.8, stagger: 0.05, ease: 'power4.out' }, '-=0.35');
    else tl.from('.hero h1', { y: 40, autoAlpha: 0, duration: 0.9 }, '-=0.35');
    tl
      .from('.hero .lede', { y: 24, autoAlpha: 0, duration: 0.7 }, '-=0.55')
      .from('.hero .hero-ctas > *', { y: 18, autoAlpha: 0, duration: 0.5, stagger: 0.1 }, '-=0.45')
      .from('.globe-wrap', { scale: 0.85, autoAlpha: 0, duration: 1.1, ease: 'power2.out' }, '-=0.9');

    // Gentle parallax: globe drifts as you scroll past the hero.
    gsap.to('.globe-wrap', {
      yPercent: 18,
      rotate: 8,
      ease: 'none',
      scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true },
    });

    // The logo floats gently and leans toward the mouse.
    const core = hero.querySelector('.globe-core');
    const logo = core && core.querySelector('img');
    if (logo) gsap.to(logo, { y: -10, duration: 2.6, ease: 'sine.inOut', yoyo: true, repeat: -1 });
    if (core && window.matchMedia('(pointer: fine)').matches) {
      const moveX = gsap.quickTo(core, 'x', { duration: 0.8, ease: 'power3.out' });
      const moveY = gsap.quickTo(core, 'y', { duration: 0.8, ease: 'power3.out' });
      hero.addEventListener('mousemove', (e) => {
        const r = hero.getBoundingClientRect();
        moveX(((e.clientX - r.left) / r.width - 0.5) * 28);
        moveY(((e.clientY - r.top) / r.height - 0.5) * 28);
      });
      hero.addEventListener('mouseleave', () => { moveX(0); moveY(0); });
    }
  }

  /* ---------------- 2b. Scroll progress bar + nav shadow ---------------- */
  const progress = document.createElement('div');
  progress.className = 'ff-progress';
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

  /* ---------------- 2c. Magnetic hero buttons ---------------- */
  if (window.matchMedia('(pointer: fine)').matches) {
    document.querySelectorAll('.hero-ctas .btn').forEach((btn) => {
      const mx = gsap.quickTo(btn, 'x', { duration: 0.4, ease: 'power3.out' });
      const my = gsap.quickTo(btn, 'y', { duration: 0.4, ease: 'power3.out' });
      btn.addEventListener('mousemove', (e) => {
        const r = btn.getBoundingClientRect();
        mx((e.clientX - r.left - r.width / 2) * 0.25);
        my((e.clientY - r.top - r.height / 2) * 0.35);
      });
      btn.addEventListener('mouseleave', () => { mx(0); my(0); });
    });
  }

  /* ---------------- 3. Stats count-up ---------------- */
  document.querySelectorAll('.stats .stat').forEach((stat, i) => {
    const b = stat.querySelector('b');
    gsap.from(stat, {
      y: 24, autoAlpha: 0, duration: 0.6, delay: i * 0.08, ease: 'power2.out',
      scrollTrigger: { trigger: '.stats', start: 'top 90%', once: true },
    });
    if (!b) return;
    const m = b.textContent.trim().match(/^(\d+(?:\.\d+)?)(.*)$/); // "2011", "5", "4.9★"
    if (!m) return;                                                  // "A" stays as is
    const end = parseFloat(m[1]);
    const decimals = (m[1].split('.')[1] || '').length;
    const suffix = m[2];
    const start = end >= 1000 ? end - 40 : 0; // years count up a little, not from 0
    const counter = { v: start };
    gsap.to(counter, {
      v: end, duration: 1.4, ease: 'power2.out',
      scrollTrigger: { trigger: '.stats', start: 'top 90%', once: true },
      onUpdate: () => { const n = counter.v.toFixed(decimals); b.textContent = (typeof localizeNumber === 'function' ? localizeNumber(n) : n) + suffix; },
    });
  });

  /* ---------------- 4. Section reveals ---------------- */
  gsap.utils.toArray('#view-site .section-head, .about-copy, .contact-grid > *').forEach((el) => {
    gsap.from(el, {
      y: 40, autoAlpha: 0, duration: 0.8, ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 85%', once: true },
    });
  });

  // The About stamp comes down like a passport stamp: big and tilted, then a hard landing.
  const stamp = document.querySelector('.stamp');
  if (stamp) {
    gsap.timeline({ scrollTrigger: { trigger: stamp, start: 'top 80%', once: true } })
      .fromTo(stamp,
        { scale: 2.4, rotation: -30, autoAlpha: 0 },
        { scale: 1, rotation: -8, autoAlpha: 1, duration: 0.45, ease: 'power4.in' })
      .to(stamp, { scale: 0.94, duration: 0.08, ease: 'power1.out' })
      .to(stamp, { scale: 1, duration: 0.5, ease: 'elastic.out(1, 0.4)' });
  }

  /* ---------------- 5. Cards (rendered by app.js, re-rendered on language switch) ---------------- */
  const CARD_SEL = '.loc-card, .testi-card, .offer-card, #publicScheduleList > *, #faqList > details, #aboutList > li';

  function revealCards(root) {
    const fresh = gsap.utils.toArray(root.querySelectorAll(CARD_SEL)).filter((el) => !el.dataset.ffAnim);
    if (!fresh.length) return;
    fresh.forEach((el) => (el.dataset.ffAnim = '1'));

    // Cards already on screen (or above it) just appear, so a language switch never hides content.
    const vh = window.innerHeight;
    const later = fresh.filter((el) => el.getBoundingClientRect().top > vh * 0.92);
    fresh.filter((el) => !later.includes(el)).forEach((el) =>
      gsap.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.35 })
    );
    if (!later.length) return;

    gsap.set(later, { y: 50, autoAlpha: 0 });
    ScrollTrigger.batch(later, {
      start: 'top 92%',
      once: true,
      onEnter: (batch) =>
        gsap.to(batch, { y: 0, autoAlpha: 1, duration: 0.7, stagger: 0.1, ease: 'power3.out', overwrite: true }),
    });
  }

  ['offersGrid', 'locationsGrid', 'testimonialsGrid', 'publicScheduleList', 'faqList', 'aboutList'].forEach((id) => {
    const grid = document.getElementById(id);
    if (!grid) return;
    revealCards(grid);
    new MutationObserver(() => {
      revealCards(grid);
      ScrollTrigger.refresh();
    }).observe(grid, { childList: true });
  });

  // Small lift on card hover.
  document.addEventListener('mouseover', (e) => {
    const card = e.target.closest && e.target.closest('.loc-card, .testi-card, .sched-card, .offer-card');
    if (card && !card.dataset.ffHover) {
      card.dataset.ffHover = '1';
      card.addEventListener('mouseenter', () => gsap.to(card, { y: -6, duration: 0.25, ease: 'power2.out' }));
      card.addEventListener('mouseleave', () => gsap.to(card, { y: 0, duration: 0.3, ease: 'power2.out' }));
      gsap.to(card, { y: -6, duration: 0.25, ease: 'power2.out' });
    }
  });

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
        height: 0, marginTop: 0, autoAlpha: 0, overflow: 'hidden', duration: 0.3, ease: 'power2.in',
        onComplete: () => { item.open = false; done(); },
      });
    } else {
      item.open = true;
      gsap.from(answer, {
        height: 0, marginTop: 0, autoAlpha: 0, overflow: 'hidden', duration: 0.45, ease: 'power3.out',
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
      gsap.fromTo(overlay, { opacity: 0 }, { opacity: 1, duration: 0.25, ease: 'power1.out', clearProps: 'opacity' });
      // In the phone app windows slide up from the bottom (a "sheet"); on the website they pop in.
      const sheet = document.documentElement.classList.contains('is-native') ||
        (document.documentElement.classList.contains('is-app') && window.innerWidth <= 820);
      gsap.fromTo(overlay.querySelector('.modal-box'),
        sheet ? { yPercent: 100, opacity: 1 } : { y: 24, scale: 0.96, opacity: 0 },
        sheet ? { yPercent: 0, duration: 0.42, ease: 'power3.out', clearProps: 'transform' }
          : { y: 0, scale: 1, opacity: 1, duration: 0.4, ease: 'back.out(1.6)', clearProps: 'transform,opacity' });
    });
  });

  const dropdown = document.getElementById('userDropdown');
  onShow(dropdown, () => {
    gsap.fromTo(dropdown, { y: -8, opacity: 0, transformOrigin: 'top right' },
      { y: 0, opacity: 1, duration: 0.22, ease: 'power2.out', clearProps: 'transform,opacity' });
  });

  const chatPanel = document.getElementById('chatWidgetPanel');
  onShow(chatPanel, () => {
    const rtl = document.documentElement.dir === 'rtl';
    gsap.fromTo(chatPanel,
      { scale: 0.85, y: 20, opacity: 0, transformOrigin: rtl ? 'bottom left' : 'bottom right' },
      { scale: 1, y: 0, opacity: 1, duration: 0.4, ease: 'back.out(1.5)', clearProps: 'transform,opacity' });
  });

  // The chat bubble bounces in when it first appears for a logged-in client.
  const chatWidget = document.getElementById('chatWidget');
  onShow(chatWidget, () => {
    gsap.from('#chatWidgetBubble', { scale: 0, rotation: -90, duration: 0.6, ease: 'back.out(2)', delay: 0.4, clearProps: 'transform' });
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
        gsap.from(fresh, { y: 14, scale: 0.92, opacity: 0, duration: 0.35, stagger: 0.08, ease: 'back.out(1.7)', clearProps: 'transform,opacity' });
      }
      lastCount = bubbles.length;
    }).observe(thread, { childList: true });
  });

  // Contracts summary cards rise in one after another each time they're (re)drawn.
  const ctSummary = document.getElementById('ctSummary');
  if (ctSummary) {
    new MutationObserver(() => {
      if (ctSummary.offsetParent === null) return; // tab not visible
      gsap.from(ctSummary.children, { y: 18, opacity: 0, duration: 0.45, stagger: 0.06, ease: 'power3.out', clearProps: 'transform,opacity' });
    }).observe(ctSummary, { childList: true });
  }

  /* ---------------- 8. Tab switches fade in ---------------- */
  [['switchAuthTab', '.auth-panel.active'], ['switchAdminTab', '.admin-panel.active'], ['switchSupportTab', '.support-panel.active']].forEach(([name, sel]) => {
    const orig = window[name];
    if (typeof orig !== 'function') return;
    window[name] = function () {
      const r = orig.apply(this, arguments);
      const panel = document.querySelector(sel);
      if (panel) gsap.fromTo(panel, { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: 'power2.out', clearProps: 'transform,opacity' });
      return r;
    };
  });

  // Recalculate positions once images/fonts finish loading.
  window.addEventListener('load', () => ScrollTrigger.refresh());
})();
