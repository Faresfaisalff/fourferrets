// Cancelling a contract with the refund paid back in parts: the parts are saved with their dates, and each prints
// as a cash payment order (أمر دفع نقدية) like the company's paper. Fake data only: contract ZZTEST-E2E-CXL (removed after).
const path = require('path');
const { test, expect } = require('@playwright/test');
const { loginAs } = require('../support/login');
const db = require('../support/db');

const model = (n) => require(path.join(__dirname, '..', '..', 'backend', 'models', n));
const NO = 'ZZTEST-E2E-CXL';

test.use({ viewport: { width: 1280, height: 900 } });
test.beforeAll(async () => {
  await db.connect(); await model('Contract').deleteMany({ contractNo: NO });
  await model('Contract').create({ contractNo: NO, ref: 'ZZTEST', pax: 2, nights: 18, purchaseType: 'cash', purchasePrice: 12000, deposit: 12000, depositCollected: 12000,
    contractDate: '2025-01-01', endOfContract: '2030-01-01', client: { name: 'ZZ E2E Cancel Client' } });
});
test.afterAll(async () => { await model('Contract').deleteMany({ contractNo: NO }); await db.setAccess(db.NOACCESS, {}); await db.disconnect(); });

test('cancel with the refund in 2 monthly parts; print the payment orders', async ({ page }) => {
  test.setTimeout(120000);
  await db.setAccess(db.NOACCESS, { read: true, cancelContract: true, sections: ['client', 'contract', 'payments', 'cancellation'] });
  await page.waitForTimeout(16000);                                            // the server re-reads access every 15 s
  await loginAs(page, db.NOACCESS);
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));

  await page.goto(`/staff/#/contracts/${NO}`);
  const dialog = page.getByRole('dialog');
  await dialog.locator('.cw-tab', { hasText: /cancel/i }).click();
  await dialog.locator('[data-cancel-open]').click();
  const f = dialog.locator('form[data-cancel-form]');
  await f.getByLabel('Cancellation fees').fill('1600');
  await expect(f.locator('#cxRefund')).toHaveValue('10400');
  await f.locator('#cxParts').fill('2');
  const first = new Date(Date.now() + 30 * 86400000).toLocaleDateString('en-CA');
  await f.locator('#cxFirst').fill(first);
  await f.locator('#cxReason').fill('ZZ test cancellation');
  await f.locator('button[type="submit"]').click();
  await page.locator('form[data-confirm] button[type="submit"]').click();

  await expect.poll(async () => ((await model('Contract').findOne({ contractNo: NO }).lean()).cancellation || {}).refundPlan?.length).toBe(2);
  const plan = (await model('Contract').findOne({ contractNo: NO }).lean()).cancellation.refundPlan;
  expect(plan.map((p) => p.amount)).toEqual([5200, 5200]);
  expect(plan[0].date).toBe(first);
  expect(plan[1].date > first).toBe(true);

  // Both orders print, numbered, with the amount in words.
  await page.evaluate(() => { window.print = () => {}; });
  await dialog.getByRole('button', { name: 'Print all payment orders' }).click();
  const sheet = page.locator('#printSheet');
  await expect(sheet.locator('.po')).toHaveCount(2);
  await expect(sheet).toContainText('أمر دفع نقدية');
  await expect(sheet.locator('.po-no').nth(1)).toHaveText('رقم 2');
  await expect(sheet).toContainText('5,200.00');
  await expect(sheet).toContainText('( خمسة آلاف ومئتان جنيه مصري فقط لا غير )');
  await expect(sheet).toContainText('وذلك قيمة إلغاء عقد');
  await expect(sheet).toContainText(NO);

  // Part 1 is paid out: marked paid, and the client's receipt prints.
  await dialog.locator('[data-refund-paid="1"]').click();
  await page.locator('form[data-confirm] button[type="submit"]').click();
  await expect(sheet).toContainText('إيصال استلام مبلغ');
  await expect(sheet).toContainText('الدفعة رقم ( 1 ) من ( 2 )');
  await expect(sheet).toContainText('توقيع المستلم');
  const paid = (await model('Contract').findOne({ contractNo: NO }).lean()).cancellation.refundPlan;
  expect(paid[0].paidDate).toBe(new Date().toLocaleDateString('en-CA'));
  expect(paid[0].paidBy).toBe(db.NOACCESS);
  expect(paid[1].paidDate).toBeUndefined();
  await expect(dialog.locator('[data-refund-paid="1"]')).toHaveCount(0);
  await expect(dialog.locator('[data-refund-receipt="1"]')).toBeVisible();
  // Paying the same part twice is refused.
  const again = await page.evaluate(async (no) => { const { api } = await import('/js/core/api.js');
    try { await api(`/contracts/${no}/refund/1/paid`, { method: 'POST', body: {} }); return 'ok'; } catch (e) { return e.status; } }, NO);
  expect(again).toBe(409);
  expect(errs).toEqual([]);
});
