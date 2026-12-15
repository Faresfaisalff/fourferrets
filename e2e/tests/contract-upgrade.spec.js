// Upgrade and downgrade a contract: hotel level, nights, years and a new price. The upgrade's extra is owed
// (part paid now, with an Arabic receipt); a downgrade lowers what is owed; the Admin can undo the last one.
// Fake data only: contract ZZTEST-E2E-UPG (removed after).
const path = require('path');
const { test, expect } = require('@playwright/test');
const { loginAs } = require('../support/login');
const db = require('../support/db');

const BE = path.join(__dirname, '..', '..', 'backend');
const model = (n) => require(path.join(BE, 'models', n));
const NO = 'ZZTEST-E2E-UPG';

const call = (page, p, o = {}) => page.evaluate(async ([p, o]) => {
  const { api } = await import('/js/core/api.js');
  try { return { ok: true, body: await api(p, o) }; } catch (e) { return { ok: false, status: e.status, error: e.message }; }
}, [p, o]);
const contract = () => model('Contract').findOne({ contractNo: NO }).lean();

test.describe.configure({ mode: 'serial' });
test.beforeAll(async () => {
  await db.connect(); await model('Contract').deleteMany({ contractNo: NO });
  await model('Contract').create({ contractNo: NO, ref: 'ZZTEST', pax: 1, nights: 9, hotelsLevel: 3, yearsOfContract: 5, purchaseType: 'installments', purchasePrice: 3000, deposit: 0,
    installmentPlan: [{ count: 3, amount: 1000 }], contractDate: '2020-01-01', endOfContract: '2025-01-01', client: { name: 'ZZ E2E Upgrade' } });
});
test.afterAll(async () => { await model('Contract').deleteMany({ contractNo: NO }); await db.setAccess(db.NOACCESS, {}); await db.disconnect(); });

test('recording payments alone is not enough to change a contract price', async ({ page }) => {
  test.setTimeout(60000);
  await db.setAccess(db.NOACCESS, { read: true, installments: true, sections: ['payments'] });
  await page.waitForTimeout(16000);
  await loginAs(page, db.NOACCESS);
  await page.goto('/staff/');
  expect((await call(page, `/contracts/${NO}/upgrade`, { method: 'POST', body: { type: 'downgrade', nights: 5, newPrice: 1 } })).status).toBe(403);
  expect((await contract()).purchasePrice).toBe(3000);
});

test('upgrade from the contract window, pay part now, print the receipt; then downgrade and undo', async ({ page }) => {
  test.setTimeout(120000);
  await db.setAccess(db.NOACCESS, { read: true, edit: 'all', installments: true, deletePayments: true, sections: ['payments', 'contract', 'nights'] });
  await page.waitForTimeout(16000);                                            // the server re-reads access every 15 s
  await loginAs(page, db.NOACCESS);
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));

  await page.goto(`/staff/#/contracts/${NO}`);
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('tab', { name: 'Payments' }).click();
  await dialog.getByRole('button', { name: 'Upgrade or downgrade' }).click();
  const form = dialog.locator('form[data-up-form]');
  await form.getByLabel('Change').selectOption('downgrade');
  await expect(form.getByLabel('Paid now')).toBeHidden();                      // a downgrade takes no money
  await form.getByLabel('Change').selectOption('upgrade');
  await form.getByLabel('Hotels').selectOption('5');
  await form.getByLabel('Nights purchased').fill('18');
  await form.getByLabel('New contract price').fill('5000');
  await form.getByLabel('Paid now').fill('500');
  await form.getByLabel('Receipt').fill('ZZTEST-UP-1');
  await form.getByRole('button', { name: 'Save the change' }).click();
  await expect(form).toHaveCount(0);

  let c = await contract();
  expect([c.hotelsLevel, c.nights, c.yearsOfContract, c.purchasePrice]).toEqual([5, 18, 5, 5000]);
  expect(c.payments.map((p) => [p.kind, p.amount, p.receiptNo])).toEqual([['upgrade', 500, 'ZZTEST-UP-1']]);
  await expect(dialog.getByText('Upgrade balance')).toBeVisible();

  // The upgrade's receipt (always Arabic) names the old and new level.
  await page.evaluate(() => { window.print = () => {}; });
  await dialog.locator('table', { hasText: 'Price difference' }).locator('[data-receipt]').click();
  await expect(page.locator('#printSheet')).toContainText('ترقية العقد: من');
  await expect(page.locator('#printSheet')).toContainText('ZZTEST-UP-1');

  // The rest is paid later as an "upgrade payment"; no more than what is owed.
  expect((await call(page, `/contracts/${NO}/payments`, { method: 'POST', body: { kind: 'upgrade', amount: 2000, method: 'cash' } })).status).toBe(400);
  const rest = await call(page, `/contracts/${NO}/payments`, { method: 'POST', body: { kind: 'upgrade', amount: 1500, method: 'cash', receiptNo: 'ZZTEST-UP-2' } });
  expect(rest.ok, rest.error).toBe(true);
  expect(rest.body.computed.upgradeBalance).toBe(0);

  // Wrong direction, no change, too few nights: refused.
  const up = (body) => call(page, `/contracts/${NO}/upgrade`, { method: 'POST', body });
  expect((await up({ type: 'downgrade', nights: 9, newPrice: 6000 })).status).toBe(400);
  expect((await up({ type: 'upgrade', newPrice: 5000 })).status).toBe(400);
  await model('Contract').updateOne({ contractNo: NO }, { $set: { nightsUsed: 10 } });
  expect((await up({ type: 'downgrade', nights: 9, newPrice: 4000 })).status).toBe(400);
  await model('Contract').updateOne({ contractNo: NO }, { $unset: { nightsUsed: 1 } });

  // A downgrade: fewer years move the end date back, and the lower price comes off the installments.
  const down = await up({ type: 'downgrade', yearsOfContract: 3, newPrice: 4000 });
  expect(down.ok, down.error).toBe(true);
  expect(down.body.endOfContract).toBe('2023-01-01');
  expect(down.body.computed.installmentsBalance).toBe(2000);

  // An extension after it (end 2023 → mid 2024) must survive undoing the downgrade.
  const ext = await call(page, `/contracts/${NO}/extend`, { method: 'POST', body: { newEnd: '2024-06-01', fee: 0 } });
  expect(ext.ok, ext.error).toBe(true);

  // The Admin power undoes the last change.
  await page.reload();
  await dialog.getByRole('tab', { name: 'Payments' }).click();
  await dialog.getByRole('button', { name: 'Undo the last change' }).click();
  await page.locator('form[data-confirm]').getByRole('button', { name: 'Undo the last change' }).click();
  await expect.poll(async () => (await contract()).purchasePrice).toBe(5000);
  c = await contract();
  expect([c.yearsOfContract, c.endOfContract, c.upgrades.length]).toEqual([5, '2026-06-01', 1]);   // 2 years back on, extension kept
  expect(errs).toEqual([]);
});
