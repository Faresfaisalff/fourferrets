# Critic report: docs/designs/frontend-rebuild.md (sections 1-10)

Reviewer: EGM Goldfish, Design Critic and Structural personas, REVIEW mode.
Standard: feature-spec-standard.md (Problem, Goals/Non-goals, Architecture, Alternatives Considered, Risks & Mitigations).
Scope: sections 1-10. Section 11 is cited only where it contradicts the spec.
Evidence: read-only checks against `frontend/js/app.js`, `frontend/sw.js`, `frontend/index.html`, `app/build-www.js`,
`backend/lib/security.js`, `backend/lib/push.js`, `backend/lib/tripUpdates.js`, `backend/routes/me.js`,
`backend/routes/offers.js`, `backend/routes/auth.js`, `backend/server.js`, `backend/test/i18n.test.js`,
`deploy/nginx-fourferrets.conf`, `deploy/nginx-headers.inc`. No secrets, uploads, imports, backups or database were touched.

Severity counts: 3 Blocker, 11 Major, 7 Nit.

---

## Blockers

### B1. No "Alternatives considered" section (standard failure)
- Location: whole document. No section covers it.
- Problem: The standard's Alternatives Rule says a spec "fails this standard if it proposes a single path without proving
  that other viable designs were considered and rejected". The document records owner decisions (full rebuild,
  side-by-side preview, no framework, hash routes, ES modules without a bundler, GSAP + Lenis), but it never compares
  them with anything. Realistic alternatives that need a written rejection:
  (a) refactor in place: split `app.js` into modules and delete duplicate CSS, with no new site;
  (b) rebuild the public site only and leave the client area for later;
  (c) a small build step (esbuild, one binary, no framework) for fingerprinting and bundling, which bears directly on
  B3/M5/M6;
  (d) History API routes instead of hash routes. Nginx already has `try_files ... /index.html`, so the
  "need no server rules" reason is weak;
  (e) dropping Lenis and keeping native scroll on phones.
- Suggested change: add a section "Alternatives considered". Give each option one concrete technical or scope reason
  for rejecting it (cost, risk, performance). "The owner chose it" is not enough on its own.

### B2. No "Risks & mitigations" section (standard failure)
- Location: whole document.
- Problem: The standard requires failure modes, security implications, scalability limits and mitigations. Several are
  real and unaddressed. They are listed below as M1-M11 (staff push routing, the staff portal in the phone app, CSP
  shared with `/staff/`, cache skew, offer links, session hand-off). Rollback appears only in section 11, as "move the
  folders back". That does not cover the phone app, whose `www` is bundled into a store build and cannot be rolled
  back by moving folders, or a service worker that has already updated.
- Suggested change: add a section "Risks & mitigations" in a fixed format: risk, likelihood/impact, mitigation, owner.
  Move rollback into it and cover web and app rollback separately.

### B3. The parity checklist (section 5) describes client features that do not exist and that the API deliberately hides
- Location: section 5, items 15 and 16; section 8, "Booking steps … totals count to the new value"; section 6,
  `#/account/book/<tripId>` steps "rooms & extras".
- Problem: Section 2 makes section 5 the acceptance baseline ("Every feature … keeps working (section 5 is the
  checklist)"), but items 15 and 16 do not match the current client UI:
  - Item 15 says client bookings show "discount, payments". `GET /api/me/reservations` strips `extrasTotal`,
    `discountAmount`, `extrasPaid`, `extraPayments`, `feeLines` and `discountRequests`, with the comment
    "all fees stay hidden: Customer Service tells the client the fees" (`backend/routes/me.js:272`).
    `clientReservationHtml` shows the extras only and adds the note `cr.feesByCs`.
  - Item 16 lists "rooms per city, hotels, extra nights, totals". The current client window (`drawClientBooking`,
    `app.js:6030`) has none of these. The room plan is computed automatically (`cbRoomPlan`), per-night items are
    filtered out, no hotels are chosen, and no money total is shown. The summary shows people and **nights used
    against the contract's nights balance**, and submit is disabled when the balance is short. Item 16 leaves out
    that rule. It also leaves out the 6 MB file limit, the note that papers are optional and can be uploaded later,
    and the "link another contract" form inside the window.
  - The list reads like the staff booking window. Building from it would either add new business behaviour, which
    breaks the section 2 non-goal, or show fees to clients, which breaks a deliberate business and privacy rule. It
    would also fail "same backend API, unchanged", because the fields are not returned.
- Suggested change: rewrite items 15 and 16 from the real client code. State the rules outright: no fees or discounts
  shown to clients; nights balance gates submit; automatic room plan; shared-room gender only for single-pax,
  non-gift contracts. Remove "totals count" from section 8, or change it to "nights used". Section 11, Stage 3 repeats
  the error ("hotels, extra nights, totals"), so fix it there too.

---

## Major

### M1. Push notification links: list of old anchors is incomplete; staff notifications will land on the new public site
- Location: section 6, last paragraph; section 7, Staff bullet.
- Problem: `backend/lib/push.js` and `routes/placeRequests.js` send `./#my-trips` (client "trip added"),
  `./#booking-requests`, `./#place-requests` and `./#my-place-requests` (staff). None of these is in the mapping list.
  `sw.js` resolves the URL against `self.registration.scope`, which is the root. After the switch the root is the new
  client site, so every staff notification opens the public site, which has no staff screens. Existing push
  subscriptions are bound to the root service worker registration. A `sw.js` registered from `/staff/` would be a
  second registration with its own subscriptions.
- Suggested change: list every URL the server emits (grep `url: './#`). Map `#my-trips` to a client route. Decide
  whether staff anchors (a) redirect from the new root to `/staff/#...` or (b) get absolute `/staff/` URLs in
  `push.js`, which is a backend change and must be named as one. State which service worker owns push after the
  switch and how existing staff subscriptions move over.

### M2. The phone app loses the staff portal
- Location: section 7, "Staff" and "Phone app" bullets; section 3, staff row ("desktop").
- Problem: Today the Capacitor app bundles the whole `frontend/`, and staff can log in inside the app: `app.js` has no
  native-only staff block. After the switch, `build-www.js` copies only the new client site. In the app, "goes to the
  staff portal at `/staff/`" has no meaning: the files are local, and the login is a Bearer token in `localStorage`,
  not the `/api` cookie, so "the cookie carries over" does not apply.
- Suggested change: choose one option and record it as a decision: staff are not supported in the app (show a "use
  the website" message), or the app build also bundles `staff/` and routes to it locally. Add the phone-app staff
  login to the section 5 checklist.

### M3. The CSP goal conflicts with the staff portal sharing the same headers
- Location: section 7, "Security headers".
- Problem: `deploy/nginx-headers.inc` sets one CSP at server level for every location. The staff frontend that moves
  to `/staff/` uses inline `onclick` handlers throughout, and `index.html` has inline `<script>` blocks. Dropping
  `'unsafe-inline'` site-wide breaks the staff portal. `app/build-www.js` also injects an inline
  `<script>window.FF_APP_SERVER=…</script>`, which conflicts with a no-inline policy if a meta CSP is ever used in the
  app. `backend/lib/security.js` keeps a copy of the same CSP ("Same as deploy/nginx-headers.inc") that must stay in
  step.
- Suggested change: say the CSP is per location: strict for `/`, current policy for `/staff/`. Name both files that
  change. Replace the inline injection with a small `js/config.js` written by `build-www.js`.

### M4. `build-www.js` and the i18n test depend on the old page shape
- Location: section 7, "Text" and "Phone app" bullets.
- Problem: `build-www.js` throws unless `index.html` contains exactly `<script src="js/i18n.js"></script>`.
  `backend/test/i18n.test.js` runs `i18n.js` in `vm.runInNewContext` and expects the globals `STRINGS`, `ABOUT_LIST`,
  `LOCATIONS` and `FAQS`. The spec says everything is ES modules. If `i18n.js` becomes a module with `export`, both
  break. "Injects as today" is therefore not true without changes. The vendored GSAP, ScrollTrigger and Lenis files are
  UMD globals (`window.gsap`), not ES modules, so `js/motion/` cannot `import` them either.
- Suggested change: state that `i18n.js` and the vendor scripts stay classic scripts loaded before the module entry,
  or list the changes to `build-www.js` and `i18n.test.js` as in scope.

### M5. Unbundled ES modules and the "under 3 s on 4G" target, with no budget
- Location: section 2, performance goal; section 7, "Plain ES modules … no bundler"; section 9, Performance.
- Problem: Without a bundler, each `import` level is another round trip. A route module that imports `ui/*`, which
  imports `core/*`, makes a waterfall that on 4G (about 150 ms RTT) can use most of the 3 s budget before GSAP,
  ScrollTrigger, Lenis (about 100 KB min), fonts (Fraunces, Instrument Sans, Cairo) and the logo video. "First view
  usable" is not a measurable metric.
- Suggested change: set measurable targets: LCP ≤ 2.5 s and INP ≤ 200 ms on a named device profile (Lighthouse
  "Moto G Power, Slow 4G"), and a JS budget (for example ≤ 120 KB gzip before the first route). Require
  `<link rel="modulepreload">` for the home route's graph and a maximum import depth. Load motion libraries after
  first paint.

### M6. Cache version skew between many unversioned files
- Location: section 7 (no fingerprinting); section 9.
- Problem: Nginx serves `*.js`/`*.css` with `expires 7d; Cache-Control: public`. Only `index.html` and `sw.js` are
  `no-cache`. The service worker's "network first" `fetch(req)` still goes through the HTTP cache, so a returning
  phone can mix new `index.html` with week-old modules. With one `app.js` that was one stale file. With dozens of
  modules, a changed export name breaks the page.
- Suggested change: add a version query or folder to module URLs (`/v123/js/...`, rewritten by a deploy script), or
  serve `js/` and `css/` `no-cache` with ETags. Record the choice. Also give the new `sw.js` a new `SHELL` list: today's
  list names `js/app.js` and `css/style.css`.

### M7. Offer links entered by the Admin cannot target the new routes
- Location: section 5, item 3 ("external or in-page links"); section 2 ("same backend API, unchanged").
- Problem: `backend/routes/offers.js:61` accepts only `https?://…` or `#[A-Za-z][\w-]*`. The new routes (`#/trips`,
  `#/hajj`) are rejected, and stored offers already hold old anchors such as `#schedule`.
- Suggested change: either add every in-page anchor that offers may use to the old-anchor map and keep the old form,
  or change the validator (a backend change, which the spec should list).

### M8. Session hand-off to the staff portal is under-specified, and breaks during the preview
- Location: section 7, "Staff" bullet.
- Problem: The old frontend builds `session` from `localStorage.ff_user` (`role, username, name, position, department,
  level`) at start-up. The cookie alone is not enough to render the staff portal. During the preview, port 3001 and
  port 3000 are different origins, so `localStorage` is not shared. Staff redirected to `:3000/#portal` will look
  logged out, although the cookie, which is not port-scoped, is valid. After the switch, `/` and `/staff/` share
  `localStorage` (`ff_user`, `ff_lang`, `ff_token`), so the new site must keep the same keys and shape, or the two will
  corrupt each other.
- Suggested change: name the `localStorage` contract (keys and shape) as an interface the new site must keep. For the
  preview, either pass through a hand-off (the old site calls a profile endpoint when `ff_user` is missing) or accept
  and record the limitation.

### M9. How the owner opens the preview "on the phone" is not specified
- Location: section 7 ("served locally on port 3001"); section 11 ("preview the owner can open (computer and phone)").
- Problem: A localhost static server cannot be reached from the owner's phone unless it is on the office LAN. On the
  LAN it runs over http, where push, geolocation and service workers need a secure context. Production CORS
  (`server.js`) allows only listed origins, so a hosted preview would need a `CORS_ORIGIN` change.
- Suggested change: say where the preview runs (LAN IP over http with these limits, or a password-protected
  `preview.` subdomain with its CORS entry), and which features are expected not to work there.

### M10. Lenis smooth scroll and heavy motion versus the main audience
- Location: section 8; section 3 ("many older pilgrims"; mid-range Android).
- Problem: Lenis replaces native scrolling. On low-end Android it adds main-thread work on every frame. It can disturb
  screen-reader and find-in-page scrolling and keyboard focus scroll-into-view. The motion list is long (word-by-word
  reveals, staggers, count-ups, parallax, a reading line, View Transitions, a field shake), and nothing says what is
  turned off on low-end devices. `prefers-reduced-motion` alone does not cover that.
- Suggested change: disable Lenis on touch devices; the current code already turns some effects off below 901 px.
  Add a "low-power" condition (`navigator.hardwareConcurrency <= 4` or `saveData`) that uses the reduced-motion path.
  Keep the intro video off the critical path for LCP and allow skipping it.

### M11. Route table does not cover several inventory items and multi-contract
- Location: section 6 versus section 5.
- Problem: there is no route for item 14 "My trips", item 17 "Departures inside the account" (only `#/trips`, which
  is public), first login (`/api/me/first-login`, item 11) or the chat (item 22, a widget, but `#chat` must open it).
  `#/account/contract` is singular, but item 13 says "several contracts". There is no way to link to a specific one.
- Suggested change: add `#/account/trips`, `#/account/contract/<no>`, `#/first-login` (or say it is a state of
  `#/login`), and a rule for `#chat`. Also say whether `#/trips` shows "Book" buttons to logged-in clients, so item 17
  does not get a separate page.

---

## Nit

### N1. The contract card fields in item 13 are incomplete
- Location: section 5, item 13.
- Problem: today's card also shows nights left out of total, Umrah trip count, hotel level (stars), contract end date,
  last trip, contract date, pax, purchase type, price, and deposit collected out of deposit. A parity walk built on the
  list will miss them.
- Suggested change: list the fields, or point to `renderClientDashboard` (`app.js:1258`) as the reference.

### N2. Goal "looks and feels made for Four Ferrets" has no acceptance criterion
- Location: section 1 and section 2.
- Suggested change: name the owner sign-off step and what is checked (for example, screenshots at 390/1440 in both
  languages approved per stage).

### N3. Font loading is ambiguous
- Location: section 9 ("fonts subset with `display=swap`"); section 4.
- Problem: fonts load from Google Fonts today (the CSP allows it). Google Fonts sets subsets itself, but it is not
  "subset" by the project. Self-hosting changes the CSP and the cache rules.
- Suggested change: say whether fonts are self-hosted, and which weights.

### N4. Section 8 table: the "Reduced motion" line becomes a table row
- Location: section 8, line "Reduced motion: no movement…", placed straight after the table with no blank line.
- Problem: in GitHub-flavoured Markdown a non-blank line right after a table is read as another row.
- Suggested change: add a blank line before it.

### N5. Section 5 uses plain-text labels as subsection headings, and one numbered list across them
- Location: section 5 ("Public (today in `#view-site`):", "Accounts:", "Client area …:", "Staff entry: …").
- Suggested change: use `###` headings (Public, Accounts, Client area, Staff entry) so the checklist can be linked and
  ticked per group. Keep the numbers, since section 11 cites "5.2-5.10".

### N6. Heading style is inconsistent
- Location: section 11 "Detailed Implementation Plan" (title case) versus sentence case in sections 1-10. The
  section 11 stages are plain paragraphs, not headings.
- Suggested change: use sentence case throughout and `###` for each stage.

### N7. Reset route naming
- Location: section 6, `#/reset=<token>`.
- Problem: the email still sends `/#reset=<64 hex>` (`routes/auth.js:261`), and the old code checks that exact
  pattern. `#/reset=` mixes two schemes.
- Suggested change: use `#/reset/<token>` internally and say the emailed `#reset=` format is unchanged (no backend
  change). Clear the token from the URL with `history.replaceState` after reading it, as today.

---

## Section 11 contradictions with the spec
- Stage 3 repeats B3 ("hotels, extra nights, totals" in the client booking flow).
- Stage 4's rollback ("move the folders back") does not cover the phone app or service worker state (B2, M2).
