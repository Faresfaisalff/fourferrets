// Installment receipts are numbered automatically per payment year: 1-YYYY, 2-YYYY...
// Fake data only: contract ZZTEST-E2E-RCPT and a counter for the year 1999 (both removed after).
const path = require('path');
const { test, expect } = require('@playwright/test');
const { loginAs } = require('../support/login');
const db = require('../support/db');

const BE = path.join(__dirname, '..', '..', 'backend');
const model = (n) => require(path.join(BE, 'models', n));
const NO = 'ZZTEST-E2E-RCPT', YEAR = '1999', KEY = 'receiptSeq:installment:' + YEAR;

const call = (page, p, o = {}) => page.evaluate(async ([p, o]) => {
  const { api } = await import('/js/core/api.js');
  try { return { ok: true, body: await api(p, o) }; } catch (e) { return { ok: false, status: e.status, error: e.message }; }
}, [p, o]);
const clean = async () => { await model('Contract').deleteMany({ contractNo: NO }); await model('Setting').deleteMany({ key: KEY }); };

test.describe.configure({ mode: 'serial' });
test.beforeAll(async () => {
  await db.connect(); await clean();
  await model('Contract').create({ contractNo: NO, ref: 'ZZTEST', pax: 1, nights: 9, purchaseType: 'installments', purchasePrice: 3000, deposit: 0,
    installmentPlan: [{ count: 3, amount: 1000 }], contractDate: '1999-01-01', endOfContract: '2099-01-01', client: { name: 'ZZ E2E Receipts' } });
});
test.afterAll(async () => { await clean(); await db.setAccess(db.NOACCESS, {}); await db.disconnect(); });

test('installments get 1-YYYY, 2-YYYY in order; a typed number is ignored', async ({ page }) => {
  test.setTimeout(90000);
  await db.setAccess(db.NOACCESS, { read: true, installments: true, sections: ['payments'] });
  await page.waitForTimeout(16000);                                            // the server re-reads access every 15 s
  await loginAs(page, db.NOACCESS);
  await page.goto('/staff/');
  const pay = (receiptNo) => call(page, `/contracts/${NO}/payments`, { method: 'POST', body: { kind: 'installment', amount: 1000, date: `${YEAR}-03-01`, method: 'cash', receiptNo } });
  const a = await pay('');
  expect(a.ok, a.error).toBe(true);
  const b = await pay('MY-OWN-123');
  expect(b.ok, b.error).toBe(true);
  const nos = (await model('Contract').findOne({ contractNo: NO }).lean()).payments.map((p) => p.receiptNo);
  expect(nos).toEqual([`1-${YEAR}`, `2-${YEAR}`]);
});

test('the receipt shows which installments a payment paid', async ({ page }) => {
  await loginAs(page, db.NOACCESS);
  await page.goto('/staff/');
  const got = await page.evaluate(async () => {
    const { installmentsPaidBy } = await import('/staff/js/pages/contract-window.js');
    const schedule = [1, 2, 3, 4].map((no) => ({ no, dueDate: `2027-0${no}-01`, amount: 1000 }));
    // 1000 was collected before (Excel); then website payments of 1000, 1500 and 500
    const payments = [{ _id: 'a', kind: 'installment', amount: 1000 }, { _id: 'b', kind: 'installment', amount: 1500 }, { _id: 'c', kind: 'installment', amount: 500 }];
    const c = { computed: { schedule, installmentsCollected: 4000 }, payments, discounts: 0 };
    return payments.map((p) => installmentsPaidBy(c, p).map((r) => r.no + (r.part ? 'p' : '')).join(','));
  });
  expect(got).toEqual(['2', '3,4p', '4p']);                                    // p = only part of that installment
});

test('an extension has its own receipt naming the old and new end dates', async ({ page }) => {
  test.setTimeout(90000);
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await loginAs(page, db.NOACCESS);
  await page.goto('/staff/');
  const ext = await call(page, `/contracts/${NO}/extend`, { method: 'POST', body: { newEnd: '2100-01-01', fee: 250, date: `${YEAR}-04-01`, method: 'cash', receiptNo: 'ZZTEST-EXT-1' } });
  expect(ext.ok, ext.error).toBe(true);
  await page.evaluate(() => { window.print = () => {}; });
  await page.goto(`/staff/#/contracts/${NO}`);
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('tab', { name: 'Payments' }).click();
  const row = dialog.locator('tr', { hasText: '250' }).filter({ has: page.locator('[data-receipt]') }).last();
  await page.evaluate(() => { window.print = () => {}; });
  await row.locator('[data-receipt]').click();
  const sheet = page.locator('#printSheet');
  // Receipts are always in Arabic, even with the dashboard in English; the page itself stays English.
  await expect(sheet).toContainText('تمديد العقد: من');
  await expect(sheet).toContainText('ZZTEST-EXT-1');
  await expect(sheet.locator('.rc-words')).toHaveText('( مئتان وخمسون جنيهًا مصريًا فقط لا غير )');
  await expect(sheet).toHaveAttribute('dir', 'rtl');
  await expect(dialog.getByRole('tab', { name: 'Payments' })).toBeVisible();
  expect(errs).toEqual([]);
});
