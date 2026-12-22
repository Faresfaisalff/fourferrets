// Security check part 6: the website pages under the live site's rules (no scripts written inside a page),
// the login slip still prints, and the security log filters show the newer entries. Fake data only.
const path = require('path');
const { test, expect } = require('@playwright/test');
const db = require('../support/db');
const { loginAs } = require('../support/login');

const BE = path.join(__dirname, '..', '..', 'backend');
// The same page rules the live server sends (backend/lib/security.js; the test site sends none).
const { PAGE_CSP } = require(path.join(BE, 'lib', 'security'));
// Here the server is on another port (5000); on the live site it is the same address, so 'self' covers it.
const TEST_CSP = PAGE_CSP.replace("connect-src 'self'", "connect-src 'self' http://localhost:5000").replace("img-src 'self'", "img-src 'self' http://localhost:5000");

// A page the test rewrote counts as "from outside" to Chrome, which then stops it reaching this computer's server.
test.use({ launchOptions: { args: ['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests'] } });

async function withLiveRules(page) {
  await page.route('http://localhost:3100/**', async (route) => {
    if (route.request().resourceType() !== 'document') return route.continue();
    const res = await route.fetch();
    await route.fulfill({ response: res, headers: { ...res.headers(), 'content-security-policy': TEST_CSP } });
  });
  const blocked = [];
  await page.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => {
    (window.__blocked = window.__blocked || []).push(e.violatedDirective + ' ' + e.blockedURI);
  }));
  page.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) blocked.push(m.text()); });
  return blocked;
}
const blockedIn = async (page) => (await page.evaluate(() => window.__blocked || [])).filter((x) => x.startsWith('script-src'));

test('6.2 the site and the staff dashboard run with no in-page scripts allowed', async ({ page }) => {
  expect(PAGE_CSP).toMatch(/script-src 'self';/);
  const blocked = await withLiveRules(page);
  await page.goto('/');
  await expect(page.locator('main')).toBeVisible();
  expect(await blockedIn(page)).toEqual([]);

  await loginAs(page, db.CS);
  await expect(page).toHaveURL(/\/staff\//);
  await page.waitForLoadState('networkidle');
  expect(await blockedIn(page)).toEqual([]);

  // The login slip window prints (called from the dashboard, not by a script inside the slip).
  await page.evaluate(() => {
    const open = window.open.bind(window);
    window.open = (...a) => { const w = open(...a); if (w) w.print = () => { window.__printed = true; }; return w; };
  });
  const popup = page.waitForEvent('popup');
  await page.evaluate(async () => (await import('/staff/js/ui/print.js')).printLoginSlip({ contractNo: 'ZZTEST-E2E-1', username: 'zz_e2e_slip', password: 'Zz-not-real-1' }, 'ZZ E2E'));
  const slip = await popup;
  await expect(slip.getByText('zz_e2e_slip')).toBeVisible();
  // its styles still work under the rules (inline styles stay allowed)
  expect(await slip.evaluate(() => getComputedStyle(document.querySelector('.box')).borderTopStyle)).toBe('dashed');
  await expect.poll(() => page.evaluate(() => !!window.__printed)).toBe(true);
  await slip.close();
  expect(blocked.filter((t) => /script-src/.test(t))).toEqual([]);
});

test('6.1 the security log filters include the newer entries', async () => {
  const { KINDS } = require(path.join(BE, 'routes', 'audit'));
  for (const a of ['contract.edit', 'contract.link', 'payment.remove', 'hajj.apply', 'hajj.paymentRemove', 'collection.print', 'contracts.export', 'backup.create']) expect(a).toMatch(KINDS.data);
  expect('account.logoutAll').toMatch(KINDS.password);
  expect('login.fail').not.toMatch(KINDS.data);
});
