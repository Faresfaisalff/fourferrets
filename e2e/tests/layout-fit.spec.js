// Layout: no page is wider than the screen and nothing sticks out past its edge, on a computer and a phone,
// in English and Arabic — the public site, the client area and every staff section. Only element names are
// reported (never what is written on the page). Fake test accounts only; nothing is changed.
const { test, expect } = require('@playwright/test');
const db = require('../support/db');
const { loginAs } = require('../support/login');

test.afterAll(async () => { await db.disconnect(); });

const SIZES = [{ w: 1440, h: 900 }, { w: 1024, h: 768 }, { w: 390, h: 844 }];
const PUBLIC = ['/#/', '/#/trips', '/#/hajj', '/#/guide', '/#/login', '/#/signup', '/#/forgot'];
const CLIENT = ['/#/account', '/#/account/bookings', '/#/account/hajj'];
const STAFF = ['/staff/#/', '/staff/#/contracts', '/staff/#/bookings/requests', '/staff/#/bookings/mine', '/staff/#/bookings/rooms', '/staff/#/bookings/unpaid', '/staff/#/bookings/all',
  '/staff/#/bookings/discounts', '/staff/#/bookings/prices', '/staff/#/trips', '/staff/#/follow-up', '/staff/#/clients', '/staff/#/chat', '/staff/#/inbox', '/staff/#/hajj', '/staff/#/reports',
  '/staff/#/guide', '/staff/#/notifications'];

// what sticks out: the page itself, or an element whose box goes past the screen and is not inside a box that scrolls
const measure = () => {
  const vw = document.documentElement.clientWidth, out = [];
  if (document.documentElement.scrollWidth > vw + 1) out.push(`page is ${document.documentElement.scrollWidth}px wide on a ${vw}px screen`);
  const scrolls = (el) => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden' || o === 'clip') return true; } return false; };
  const name = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + [...el.classList].slice(0, 3).map((c) => '.' + c).join('');
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    if (!r.width || !r.height || cs.position === 'fixed' || cs.visibility === 'hidden') continue; // a closed menu waiting off the edge is fine
    if ((r.right > vw + 1 || r.left < -1) && !scrolls(el) && !el.closest('.sr-only, [hidden], dialog:not([open])')) out.push(`${name(el)} sticks out (${Math.round(r.left)}..${Math.round(r.right)} of ${vw})`);
    if (out.length > 6) break;
  }
  return out;
};

async function sweep(page, pages) {
  const problems = [];
  for (const lang of ['en', 'ar']) {
    await page.evaluate((l) => localStorage.setItem('ff_lang', l), lang);
    for (const s of SIZES) {
      await page.setViewportSize({ width: s.w, height: s.h });
      for (const p of pages) {
        await page.goto(p); await page.waitForTimeout(1200); // (staff pages keep checking for alerts, so the network never goes quiet)
        for (const m of await page.evaluate(measure)) { const line = `${lang} ${s.w}px ${p}: ${m}`; problems.push(line); console.log('FIT ' + line); }
      }
    }
  }
  return problems;
}

test('public site and client area fit the screen', async ({ page }) => {
  test.setTimeout(600000);
  await page.goto('/'); await page.evaluate(() => localStorage.setItem('ff_cookie_ok', '1'));
  const pub = await sweep(page, PUBLIC);
  await page.context().clearCookies(); await page.evaluate(() => localStorage.clear());
  await loginAs(page, db.CLIENT);
  const cli = await sweep(page, CLIENT);
  console.log([...pub, ...cli].join('\n') || 'public + client: all fit');
  expect([...pub, ...cli]).toEqual([]);
});

test('staff sections fit the screen', async ({ page }) => {
  test.setTimeout(900000);
  await loginAs(page, db.CS);
  const a = await sweep(page, STAFF);
  await page.context().clearCookies(); await page.evaluate(() => localStorage.clear()); // log out before the second account
  await loginAs(page, db.STAFF);
  const b = await sweep(page, ['/staff/#/contracts']);
  console.log([...a, ...b].join('\n') || 'staff: all fit');
  expect([...a, ...b]).toEqual([]);
});

// The Admin-only sections (the only Admin is the built-in account), with made-up answers — long names and many rows.
test('Admin sections fit the screen (made-up data)', async ({ page }) => {
  test.setTimeout(600000);
  const long = 'Demo name that is rather long to test wrapping in narrow columns';
  const staff = Array.from({ length: 8 }, (_, i) => ({ username: 'demo_user_' + i, name: long, active: i % 3 !== 0, department: 'accounting', level: 'manager', workHours: { from: '09:00', to: '17:00', days: [6, 0, 1, 2, 3] }, access: { read: true, sections: ['client', 'contract', 'payments'], reserve: true, chat: true, approve: true, payment: true, reports: true } }));
  const FAKE = { '/api/permissions/me': { contracts: { admin: true } }, '/api/staff': staff,
    '/api/offers/all': Array.from({ length: 5 }, (_, i) => ({ _id: 'o' + i, title: { en: long, ar: 'عرض تجريبي طويل الاسم لاختبار الأعمدة الضيقة' }, text: {}, badge: { en: 'New' }, ctaText: {}, active: !!(i % 2), startDate: '2026-11-20', endDate: '2027-01-30' })),
    '/api/audit': Array.from({ length: 30 }, (_, i) => ({ _id: 'a' + i, at: '2026-12-01T10:00:00Z', kind: 'login', ok: i % 4 !== 0, username: 'demo_user_' + i, ip: '203.0.113.' + i, detail: long })),
    '/api/backups': { backups: Array.from({ length: 6 }, (_, i) => ({ file: `backup-2026-12-0${i + 1}-demo-file-name.json.gz`, size: 123456789, at: '2026-12-01T10:00:00Z' })) } };
  await page.route('**/api/**', (r) => { const p = new URL(r.request().url()).pathname; r.fulfill({ json: FAKE[p] ?? (/lists$/.test(p) ? {} : {}) }); });
  await page.addInitScript(() => { localStorage.setItem('ff_user', JSON.stringify({ username: 'zz_demo', role: 'admin', name: 'Demo Admin' })); localStorage.setItem('ff_cookie_ok', '1'); });
  await page.goto('/staff/#/');
  const p = await sweep(page, ['/staff/#/offers', '/staff/#/staff/employees', '/staff/#/staff/lists', '/staff/#/staff/hotels', '/staff/#/staff/backups', '/staff/#/staff/log']);
  expect(p).toEqual([]);
});

// The Admin's side menu (all 13 sections): all of it fits the window's height, folded or not, with no scroll bar.
test('Admin side menu fits the height without a scroll bar (made-up data)', async ({ page }) => {
  test.setTimeout(180000); // 8 page loads; the page also loads Google's fonts, which are sometimes slow
  await page.route('**/api/**', (r) => { const p = new URL(r.request().url()).pathname; r.fulfill({ json: p === '/api/permissions/me' ? { contracts: { admin: true } } : {} }); });
  await page.addInitScript(() => { localStorage.setItem('ff_user', JSON.stringify({ username: 'zz_demo', role: 'admin', name: 'Demo Admin' })); localStorage.setItem('ff_cookie_ok', '1'); });
  const problems = [];
  for (const folded of [false, true]) {
    for (const h of [900, 768, 650, 560]) {
      await page.setViewportSize({ width: 1366, height: h });
      await page.goto('/staff/#/'); await page.evaluate((f) => localStorage.setItem('ff_sx_folded', f ? '1' : '0'), folded); await page.reload(); await page.waitForTimeout(800);
      const r = await page.evaluate(() => {
        const nav = document.querySelector('[data-side-nav]'), links = nav.querySelectorAll('a'), last = links[links.length - 1];
        return { n: links.length, over: nav.scrollHeight - nav.clientHeight, bar: nav.offsetWidth - nav.clientWidth, lastBottom: last.getBoundingClientRect().bottom, navBottom: nav.getBoundingClientRect().bottom };
      });
      if (r.n < 13) problems.push(`${h}px: only ${r.n} sections`);
      if (r.over > 1 || r.lastBottom > r.navBottom + 1) problems.push(`${folded ? 'folded' : 'open'} ${h}px: the menu is ${r.over}px too tall`);
      if (r.bar > 0) problems.push(`${folded ? 'folded' : 'open'} ${h}px: a scroll bar shows`);
    }
  }
  expect(problems).toEqual([]);
});

// The contract window, every tab, as the Admin (who sees the collector picker) with a made-up contract and no
// collectors yet — the long "No collectors yet…" choice once pushed the Save button under the next box.
test('contract window tabs fit the screen (made-up data)', async ({ page }) => {
  test.setTimeout(600000);
  const long = 'Demo value that is rather long to test wrapping in narrow columns';
  const NO = 'ZZDEMO-9001';
  const contract = { contractNo: NO, status: 'active', contractDate: '2026-01-10', endOfContract: '2027-01-10', office: 'Cairo', csOffice: 'Cairo', accountOwner: long,
    client: { name: long, phones: ['01000000000', '01100000000'], address: long, area: long }, team: { collector: '', collectionSupervisor: long, sales: long },
    totalAmount: 172332000, deposit: 1000, nights: 7, nightsUsed: 2, sentToAlexandria: false, payments: [], comments: [] };
  await page.route('**/api/**', (r) => {
    const p = new URL(r.request().url()).pathname;
    const json = p === '/api/permissions/me' ? { contracts: { admin: true } } : p === '/api/contracts/collectors' ? []
      : p === '/api/contracts/' + NO ? contract : p === '/api/contracts' ? { rows: [], total: 0, page: 1, pages: 1 } : /reservations|link-accounts/.test(p) ? [] : {};
    r.fulfill({ json });
  });
  await page.addInitScript(() => { localStorage.setItem('ff_user', JSON.stringify({ username: 'zz_demo', role: 'admin', name: 'Demo Admin' })); localStorage.setItem('ff_cookie_ok', '1'); });
  await page.goto('/staff/#/');
  const problems = [];
  for (const lang of ['en', 'ar']) {
    await page.evaluate((l) => localStorage.setItem('ff_lang', l), lang);
    for (const s of SIZES) {
      await page.setViewportSize({ width: s.w, height: s.h });
      await page.goto('/staff/#/contracts/' + NO); await page.waitForTimeout(1500);
      const tabs = await page.locator('dialog[open] [data-tab]').evaluateAll((b) => b.map((x) => x.dataset.tab));
      if (!tabs.length) problems.push(`${lang} ${s.w}px: the contract window did not open`);
      for (const t of tabs) {
        await page.locator(`dialog[open] [data-tab="${t}"]`).click(); await page.waitForTimeout(300);
        const box = await page.evaluate(() => { // inside the window: nothing sticks out of its own box (or the panel)
          const panel = document.querySelector('dialog[open] .cw-panel:not([hidden])'); if (!panel) return [];
          const out = [];
          [panel, ...panel.querySelectorAll('.cw-block, .cw-note, .cw-form')].forEach((b) => {
            const edge = b.getBoundingClientRect();
            b.querySelectorAll('*').forEach((el) => { const r = el.getBoundingClientRect(); if (r.width && (r.right > edge.right + 1 || r.left < edge.left - 1) && !el.closest('.cw-scroll, .sx-table-wrap, .sr-only')) out.push(el.tagName.toLowerCase() + [...el.classList].slice(0, 2).map((c) => '.' + c).join('')); });
          });
          return [...new Set(out)].slice(0, 5);
        });
        for (const m of [...box.map((x) => x + ' sticks out of the window'), ...await page.evaluate(measure)]) { const line = `${lang} ${s.w}px tab ${t}: ${m}`; problems.push(line); console.log('FIT ' + line); }
      }
    }
  }
  expect(problems).toEqual([]);
});
