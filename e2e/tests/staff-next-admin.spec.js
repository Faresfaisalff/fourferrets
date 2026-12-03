// The new staff dashboard, Stage 5: offers, staff and settings, the guide, phone notifications.
// Changes only fake records: the zz_e2e_noaccess employee's access (given, then taken back) and a ZZTEST offer
// (added, then removed). Backups and lists are opened, never made or saved.
const { test, expect } = require('@playwright/test');
const db = require('../support/db');
const { loginAs } = require('../support/login');

test.afterAll(async () => { await db.disconnect(); });
const errorsOf = (page) => { const errs = []; page.on('pageerror', (e) => errs.push(e.message)); return errs; };

// The Admin is only the built-in account (its password is a server secret), so the Admin screens are checked
// with made-up server answers: nothing real is read or changed, and the requests the page sends are checked.
async function asAdmin(page, answers, sent) {
  await page.route('**/api/**', async (r) => {
    const u = new URL(r.request().url()), key = r.request().method() + ' ' + u.pathname;
    if (r.request().method() !== 'GET') sent.push({ key, body: r.request().postData() });
    const a = answers[key] ?? answers[u.pathname];
    await r.fulfill({ json: typeof a === 'function' ? a() : a ?? {} });
  });
  await page.addInitScript(() => { localStorage.setItem('ff_user', JSON.stringify({ username: 'zz_demo', role: 'admin', name: 'Demo Admin' })); localStorage.setItem('ff_lang', 'en'); localStorage.setItem('ff_cookie_ok', '1'); });
}

test('staff (Admin): an employee\'s access is changed and the right access is sent; the settings tabs open', async ({ page }) => {
  const errs = errorsOf(page), sent = [];
  const staff = [{ username: 'zz_demo_emp', name: 'Demo Employee', active: true, department: 'cs', level: 'employee', access: { read: false, add: false, edit: 'none', sections: [] } }];
  await asAdmin(page, { '/api/permissions/me': { contracts: { admin: true } }, '/api/staff': () => staff, 'PUT /api/staff/zz_demo_emp/access': { access: {} },
    '/api/lists': {}, '/api/backups': { backups: [] }, '/api/audit': [], '/api/alerts': {} }, sent);
  await page.goto('/staff-next/#/staff');
  await expect(page).toHaveURL(/#\/staff\/employees$/);
  const person = page.locator('.st-person', { hasText: 'zz_demo_emp' });
  await person.getByRole('button', { name: 'Access' }).click();
  await person.getByRole('checkbox', { name: /Make reservations/i }).first().check();
  await expect(person.getByRole('checkbox', { name: /Can read contracts/i }).first()).toBeChecked();   // booking needs reading contracts (same rule as the server)
  await person.getByRole('button', { name: /Save/ }).click();
  await expect.poll(() => sent.find((x) => x.key === 'PUT /api/staff/zz_demo_emp/access')).toBeTruthy();
  const body = JSON.parse(sent.find((x) => x.key === 'PUT /api/staff/zz_demo_emp/access').body);
  expect(body.reserve).toBe(true);
  expect(body.read).toBe(true);
  for (const tab of ['lists', 'hotels', 'backups', 'log']) {
    await page.goto('/staff-next/#/staff/' + tab);
    await expect(page.locator('[data-sub="' + tab + '"]')).toHaveAttribute('aria-current', 'page');
  }
  expect(sent.filter((x) => x.key.startsWith('POST /api/backups'))).toEqual([]);           // no backup was made
  expect(errs).toEqual([]);
});

test('offers (Admin): a new offer is sent, then removed after "are you sure?"', async ({ page }) => {
  const errs = errorsOf(page), sent = [];
  let offers = [];
  await asAdmin(page, { '/api/permissions/me': { contracts: { admin: true } }, '/api/alerts': {},
    '/api/offers/all': () => offers, 'POST /api/offers': () => { offers = [{ _id: 'o1', title: { en: 'ZZTEST offer', ar: '' }, text: {}, badge: {}, ctaText: {}, active: false }]; return offers[0]; },
    'DELETE /api/offers/o1': () => { offers = []; return {}; } }, sent);
  await page.goto('/staff-next/#/offers');
  await page.getByRole('button', { name: 'New offer' }).first().click();
  const win = page.getByRole('dialog');
  await win.getByLabel('Title (English)').fill('ZZTEST offer');
  await win.getByRole('button', { name: /Save/ }).click();
  const row = page.locator('.of-row', { hasText: 'ZZTEST offer' });
  await expect(row).toBeVisible();
  expect(sent.some((x) => x.key === 'POST /api/offers' && /ZZTEST offer/.test(x.body || ''))).toBe(true);
  await row.getByRole('button', { name: 'Remove' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
  await expect(page.locator('.of-row', { hasText: 'ZZTEST offer' })).toHaveCount(0);
  expect(errs).toEqual([]);
});

test('the guide opens with editing for trip staff; notifications show the phone-notifications box', async ({ page }) => {
  const errs = errorsOf(page);
  await loginAs(page, db.CS);
  await page.goto('/staff-next/#/guide');
  await expect(page.getByRole('button', { name: /Add a place/i })).toBeVisible();
  await page.goto('/staff-next/#/notifications');
  await expect(page.locator('.sx-push')).toBeVisible();
  expect(errs).toEqual([]);
});
