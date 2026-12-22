// Unused client logins still on the OLD starting password ("@" + the contract number): the server finds them,
// gives only them new passwords, and the Admin gets a notice with a one-click fix. Fake data only:
// contracts ZZTEST-E2E-OLD1/2 and their logins, removed after.
const path = require('path');
const { test, expect } = require('@playwright/test');
const db = require('../support/db');

const BE = path.join(__dirname, '..', '..', 'backend');
const need = (m) => require(path.join(BE, 'node_modules', m));
const model = (name) => require(path.join(BE, 'models', name));
const OLD = 'ZZTEST-E2E-OLD1', NEW = 'ZZTEST-E2E-OLD2', LONE = 'ZZTEST-E2E-Old3'; // LONE: mixed case, not linked to its login
const OLD_U = OLD.toLowerCase(), NEW_U = NEW.toLowerCase(), LONE_U = 'zztest-e2e-old3-2'; // LONE: no contract linked

test.describe.configure({ mode: 'serial' });
test.setTimeout(240000);
test.beforeAll(async () => {
  await db.connect();
  const bcrypt = need('bcryptjs');
  for (const [no, u, pw] of [[OLD, OLD_U, '@' + OLD], [NEW, NEW_U, 'Rnd#x7Kq2pW']]) {
    await model('User').deleteOne({ username: u });
    await model('Contract').deleteOne({ contractNo: no });
    await model('User').create({ username: u, role: 'client', name: 'ZZ E2E Old Login', passwordHash: await bcrypt.hash(pw, 6), mustChangeLogin: true, fromContract: true });
    await model('Contract').create({ contractNo: no, ref: 'ZZTEST', username: u, pax: 1, nights: 7, purchaseType: 'cash', purchasePrice: 100, contractDate: '2026-01-01', endOfContract: '2027-12-31', client: { name: 'ZZ E2E Old Login', phones: ['01000000007'] } });
  }
  await model('User').deleteOne({ username: LONE_U });
  await model('User').create({ username: LONE_U, role: 'client', name: 'ZZ E2E Lone Login', passwordHash: await bcrypt.hash('@' + LONE, 6), mustChangeLogin: true, fromContract: true });
  await model('Contract').deleteOne({ contractNo: LONE });
  await model('Contract').create({ contractNo: LONE, ref: 'ZZTEST', pax: 1, nights: 7, purchaseType: 'cash', purchasePrice: 100, contractDate: '2026-01-01', endOfContract: '2027-12-31', client: { name: 'ZZ E2E Lone Login' } });
});
test.afterAll(async () => {
  await db.connect();
  await model('User').deleteMany({ username: { $in: [OLD_U, NEW_U, LONE_U] } });
  await model('Contract').deleteMany({ contractNo: { $in: [OLD, NEW, LONE] } });
  await db.disconnect();
});

test('the server finds only the logins on the old password, and new passwords end them', async () => {
  const { findGuessableLogins, resetGuessable } = require(path.join(BE, 'lib', 'clientLogin'));
  const found = await findGuessableLogins();
  expect(found).toContain(OLD_U);
  expect(found).toContain(LONE_U);                                    // also an account with no contract linked, its password from the number as written
  expect(found).not.toContain(NEW_U);                                 // a random starting password is left alone
  // New passwords for the fake ones only (never real accounts in this database).
  const out = await resetGuessable({ usernames: found.filter((u) => u.startsWith('zztest-e2e-')) });
  expect(out.reset).toBe(2);
  const row = out.rows.find((r) => r.username === OLD_U);
  expect(row.contracts).toBe(OLD);
  expect(row.phone).toBe('01000000007');
  expect(row.password).toBeTruthy();
  for (const [u, pw] of [[OLD_U, '@' + OLD], [LONE_U, '@' + LONE]]) {
    const user = await model('User').findOne({ username: u }).lean();
    expect(await need('bcryptjs').compare(pw, user.passwordHash)).toBe(false);
    expect(user.tokenVersion).toBe(1);                                // older logins end
  }
  const again = await findGuessableLogins();
  expect(again).not.toContain(OLD_U);
  expect(again).not.toContain(LONE_U);
});

test('the Admin sees the notice on Contracts and fixes it in one click', async ({ page }) => {
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const sent = [];
  let finished = false, arabic = false;
  await page.route('**/api/**', async (r) => {
    const u = new URL(r.request().url()), m = r.request().method();
    if (m !== 'GET') sent.push({ key: m + ' ' + u.pathname, body: r.request().postData() });
    const answers = {
      '/api/permissions/me': { contracts: { admin: true } },
      '/api/contracts': { rows: [], total: 0, page: 1, pages: 1, offices: [], trips: [] },
      '/api/contracts/collectors': [],
      '/api/contracts/logins/guessable': () => ({ checking: false, count: finished && !arabic ? 0 : 12 }),
      'POST /api/contracts/logins/bulk': { jobId: 'zzjob' },
      '/api/contracts/logins/bulk/zzjob': () => { finished = true; return { total: 12, done: 12, finished: true, created: 0, reset: 12, accounts: 12, ready: true }; }
    };
    if (u.pathname.endsWith('/file')) return r.fulfill({ status: 404, json: { error: 'gone' } });
    const a = answers[m + ' ' + u.pathname] ?? answers[u.pathname];
    await r.fulfill({ json: typeof a === 'function' ? a() : a ?? {} });
  });
  await page.addInitScript(() => { localStorage.setItem('ff_user', JSON.stringify({ username: 'zz_demo', role: 'admin', name: 'Demo Admin' })); if (!localStorage.getItem('ff_lang')) localStorage.setItem('ff_lang', 'en'); localStorage.setItem('ff_cookie_ok', '1'); });
  await page.goto('/staff/#/contracts');
  const note = page.locator('[data-old-logins]');
  await expect(note).toContainText('12 client logins were never used');
  await note.getByRole('button', { name: 'Give them new passwords' }).click();
  const dlg = page.getByRole('dialog', { name: 'New passwords for old starting logins' });
  await expect(dlg).toBeVisible();
  await expect(dlg.locator('[data-reset]')).toHaveCount(0);           // no box to forget to tick
  await dlg.getByRole('button', { name: 'Make new passwords and download Excel' }).click();
  await page.getByRole('dialog').last().getByRole('button', { name: 'Make new passwords and download Excel' }).click(); // the "are you sure"
  await expect(dlg).toContainText('12 new passwords');
  expect(sent.find((x) => x.key === 'POST /api/contracts/logins/bulk').body).toBe(JSON.stringify({ guessable: true }));
  expect(finished).toBe(true);
  await expect(note).toBeEmpty();                                      // the notice is gone (the server says 0 now)
  // In Arabic (the made-up server still answers 12)
  arabic = true;
  await page.evaluate(() => localStorage.setItem('ff_lang', 'ar'));
  await page.reload();
  await expect(note).toContainText('ما زالت بكلمة المرور القديمة');
  await expect(note.getByRole('button', { name: 'إعطاؤها كلمات مرور جديدة' })).toBeVisible();
  expect(errs).toEqual([]);
});
