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
