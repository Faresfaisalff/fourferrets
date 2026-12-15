// Collection sheets (كشف تحصيل): each payment a collector records goes on their sheet for the day; manual (paper)
// receipts are listed last; printing closes the sheet and the next payment starts a new one; it prints again any time.
// Fake data only: contract ZZTEST-E2E-CS, receipt counter for 1999, sheets of the test accounts (all removed after).
const path = require('path');
const { test, expect } = require('@playwright/test');
const { loginAs } = require('../support/login');
const db = require('../support/db');

const BE = path.join(__dirname, '..', '..', 'backend');
const model = (n) => require(path.join(BE, 'models', n));
const NO = 'ZZTEST-E2E-CS', KEY = 'receiptSeq:installment:1999';

const call = (page, p, o = {}) => page.evaluate(async ([p, o]) => {
  const { api } = await import('/js/core/api.js');
  try { return { ok: true, body: await api(p, o) }; } catch (e) { return { ok: false, status: e.status, error: e.message }; }
}, [p, o]);
const clean = async () => { await model('Contract').deleteMany({ contractNo: NO }); await model('Setting').deleteMany({ key: KEY }); await db.cleanSheets(); };

test.use({ viewport: { width: 1280, height: 900 } });
test.beforeAll(async () => {
  await db.connect(); await clean();
  await model('Contract').create({ contractNo: NO, ref: 'ZZTEST', pax: 1, nights: 9, purchaseType: 'installments', purchasePrice: 3000, deposit: 0,
    installmentPlan: [{ count: 3, amount: 1000 }], installmentEveryMonths: 1, firstDueDate: '1999-01-15', contractDate: '1999-01-01', endOfContract: '2099-01-01', client: { name: 'ZZ E2E Collection' } });
});
test.afterAll(async () => { await clean(); await db.setAccess(db.NOACCESS, {}); await db.disconnect(); });

test('payments fill the day sheet, manual receipts last; printing closes it; it prints again', async ({ page }) => {
  test.setTimeout(120000);
  await db.setAccess(db.NOACCESS, { read: true, installments: true, sections: ['payments'] });
  await page.waitForTimeout(16000);                                            // the server re-reads access every 15 s
  await loginAs(page, db.NOACCESS);
  await page.goto('/staff/');
  const pay = (body) => call(page, `/contracts/${NO}/payments`, { method: 'POST', body: { kind: 'installment', date: '1999-03-01', method: 'cash', ...body } });

  // A manual receipt needs its paper number; it keeps it (no system number).
  expect((await pay({ amount: 300, manualReceipt: true })).status).toBe(400);
  const m = await pay({ amount: 300, manualReceipt: true, receiptNo: 'ZZTEST-PAPER-1' });
  expect(m.ok, m.error).toBe(true);
  const a = await pay({ amount: 1000 });
  expect(a.ok, a.error).toBe(true);
  expect(a.body.payments.map((p) => p.receiptNo)).toEqual(['ZZTEST-PAPER-1', '1-1999']);

  await page.goto('/staff/#/collection');
  const card = page.locator('[data-sheet]');
  await expect(card).toHaveCount(1);
  const rows = card.locator('tbody tr');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText('1-1999');                           // system receipt first
  await expect(rows.nth(1)).toContainText('ZZTEST-PAPER-1');                   // manual one last
  await expect(rows.nth(1)).toContainText('manual');
  await expect(card.locator('tfoot')).toContainText('1,300');

  // Print and close: Arabic paper, like the book.
  await page.evaluate(() => { window.print = () => {}; });
  await card.getByRole('button', { name: 'Print and close' }).click();
  await expect(page.locator('#printSheet')).toContainText('كشف تحصيل');
  await expect(page.locator('#printSheet')).toContainText('ZZTEST-PAPER-1');
  await expect(card.first()).toContainText('Printed and closed');

  // The next payment starts a new sheet; the printed one keeps its 2 lines.
  expect((await pay({ amount: 500 })).ok).toBe(true);
  await page.reload();
  await expect(card).toHaveCount(2);
  await expect(card.nth(0).locator('tbody tr')).toHaveCount(2);
  await expect(card.nth(1).locator('tbody tr')).toHaveCount(1);
  await expect(card.nth(1)).toContainText('Open');

  // A printed sheet prints again (counted), and stays closed.
  await page.evaluate(() => { window.print = () => {}; });
  await card.nth(0).getByRole('button', { name: 'Print again' }).click();
  await expect(card.nth(0)).toContainText('printed 2 times');
  const sheets = await model('CollectionSheet').find({ collector: db.NOACCESS }).sort({ no: 1 }).lean();
  expect(sheets.map((s) => [s.open, s.items.length, s.printCount])).toEqual([[false, 2, 2], [true, 1, 0]]);
});

test('an employee who records no payments cannot open the sheets', async ({ page }) => {
  await loginAs(page, db.STAFF);
  expect((await call(page, '/collection-sheets')).status).toBe(403);
});
