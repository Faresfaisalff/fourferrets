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
  // 1,000 after the 300 covers the rest of installment 1 (700) and part of installment 2 (300): two receipts.
  expect(a.body.payments.map((p) => [p.receiptNo, p.amount])).toEqual([['ZZTEST-PAPER-1', 300], ['1-1999', 700], ['2-1999', 300]]);
  // Installments wait as pending until the sheet is printed: not paid yet, but the receipt prints as usual.
  expect(a.body.computed.installmentsCollected).toBe(0);
  expect(a.body.computed.pendingInstallments).toBe(1300);
  expect(a.body.payments.every((p) => p.pending)).toBe(true);

  await page.goto('/staff/#/collection');
  const card = page.locator('[data-sheet]');
  await expect(card).toHaveCount(1);
  const rows = card.locator('tbody tr');
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toContainText('1-1999');                           // system receipts first
  await expect(rows.nth(1)).toContainText('2-1999');
  await expect(rows.nth(2)).toContainText('ZZTEST-PAPER-1');                   // manual one last
  await expect(rows.nth(2)).toContainText('manual');
  await expect(card.locator('tfoot')).toContainText('1,300');

  // Print and close: Arabic paper, like the book.
  await page.evaluate(() => { window.print = () => {}; });
  await card.getByRole('button', { name: 'Print and close' }).click();
  await expect(page.locator('#printSheet')).toContainText('كشف تحصيل');
  await expect(page.locator('#printSheet')).toContainText('ZZTEST-PAPER-1');
  await expect(card.first()).toContainText('Printed and closed');
  const paid = (await model('Contract').findOne({ contractNo: NO }).lean()).payments;
  expect(paid.some((p) => p.pending)).toBe(false);                             // printed → paid

  // The next payment starts a new sheet; the printed one keeps its 2 lines.
  expect((await pay({ amount: 500 })).ok).toBe(true);
  await page.reload();
  await expect(card).toHaveCount(2);
  await expect(card.nth(0).locator('tbody tr')).toHaveCount(3);
  await expect(card.nth(1).locator('tbody tr')).toHaveCount(1);
  await expect(card.nth(1)).toContainText('Open');

  // A printed sheet prints again (counted), and stays closed.
  await page.evaluate(() => { window.print = () => {}; });
  await card.nth(0).getByRole('button', { name: 'Print again' }).click();
  await expect(card.nth(0)).toContainText('printed 2 times');
  const sheets = await model('CollectionSheet').find({ collector: db.NOACCESS }).sort({ no: 1 }).lean();
  expect(sheets.map((s) => [s.open, s.items.length, s.printCount])).toEqual([[false, 3, 2], [true, 1, 0]]);

  // Another payment method goes on its own sheet for the day.
  expect((await pay({ amount: 200, method: 'instapay' })).ok).toBe(true);
  const all = await model('CollectionSheet').find({ collector: db.NOACCESS }).sort({ no: 1 }).lean();
  expect(all.map((s) => [s.method, s.open, s.items.length])).toEqual([['cash', false, 3], ['cash', true, 1], ['instapay', true, 1]]);
  await page.reload();
  await expect(card.nth(2)).toContainText('InstaPay');
});

test('an employee who records no payments cannot open the sheets', async ({ page }) => {
  await loginAs(page, db.STAFF);
  expect((await call(page, '/collection-sheets')).status).toBe(403);
});

test('"edit collection sheets" access: remove a payment, and it leaves the contract', async ({ page }) => {
  test.setTimeout(120000);
  await db.setAccess(db.NOACCESS, { editSheets: true });
  await page.waitForTimeout(16000);
  await loginAs(page, db.NOACCESS);
  await page.goto('/staff/#/collection');
  const open = page.locator('[data-sheet]').filter({ hasText: 'Open' }).filter({ hasText: 'Cash' }).filter({ hasText: NO }); // only the test's (the day may hold real sheets)
  await expect(open.locator('tbody tr')).toHaveCount(1);
  await open.locator('[data-cs-remove]').click();
  await page.locator('form[data-confirm] button[type="submit"]').click();
  await expect(open).toHaveCount(0);                                            // an open sheet left empty is hidden
  const c = (await model('Contract').findOne({ contractNo: NO }).lean());
  expect(c.payments.map((p) => p.amount)).toEqual([300, 700, 300, 200]);       // the 500 is gone from the contract
  // Without the access, removing is refused.
  await db.setAccess(db.NOACCESS, { read: true, installments: true, sections: ['payments'] });
  await page.waitForTimeout(16000);
  const sheet = await model('CollectionSheet').findOne({ collector: db.NOACCESS, open: false }).lean();
  const r = await call(page, `/collection-sheets/${sheet._id}/items/${sheet.items[0].paymentId}`, { method: 'DELETE' });
  expect(r.status).toBe(403);
});
