// Accessibility (WCAG 2.1 AA, checked by axe) of every section of the staff dashboard, in English and
// Arabic. Made-up server answers only: nothing real is read, and nothing is sent.
const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;

const FAKE = {
  '/api/permissions/me': { contracts: { admin: true } },
  '/api/staff': [{ username: 'demo_cs', name: 'Demo Mona Samir', active: true, department: 'cs', level: 'employee', access: { read: true, sections: ['client'] } }],
  '/api/offers/all': [{ _id: 'o1', title: { en: 'Demo offer', ar: 'عرض تجريبي' }, text: {}, badge: {}, ctaText: {}, active: true }],
  '/api/guide': [{ _id: 'g1', city: 'makkah', category: 'visit', name: { en: 'Demo place', ar: 'مكان تجريبي' }, about: {}, branches: [], photos: [] }],
};
const PAGES = ['', 'contracts', 'bookings/requests', 'trips', 'follow-up', 'clients', 'chat', 'inbox', 'hajj', 'reports', 'offers', 'staff/employees', 'staff/lists', 'staff/hotels', 'staff/backups', 'staff/log', 'guide', 'notifications'];

for (const lang of ['en', 'ar']) {
  test(`every section passes the accessibility check (${lang})`, async ({ page }) => {
    test.setTimeout(180000);
    await page.route('**/api/**', (r) => { const p = new URL(r.request().url()).pathname; r.fulfill({ json: FAKE[p] ?? (/s$|\/all$|\/log$|audit|list/.test(p) ? [] : {}) }); });
    await page.addInitScript((l) => { localStorage.setItem('ff_user', JSON.stringify({ username: 'zz_demo', role: 'admin', name: 'Demo Admin' })); localStorage.setItem('ff_lang', l); localStorage.setItem('ff_cookie_ok', '1'); }, lang);
    const problems = [];
    for (const p of PAGES) {
      await page.goto('/staff/#/' + p);
      await page.waitForTimeout(600);
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      for (const v of r.violations) problems.push(`#/${p} [${v.impact}] ${v.id}: ${v.help} — ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
    }
    expect(problems).toEqual([]);
  });
}
