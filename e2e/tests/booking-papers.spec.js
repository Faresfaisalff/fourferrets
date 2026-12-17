// A booking's passport page and photo: Customer Service uploads them in the contract window, sees the picture,
// downloads it and opens it for printing. Fake data only (the ZZTEST contract and trip; a generated test picture).
const { test, expect } = require('@playwright/test');
const { loginAs, run } = require('../support/login');
const db = require('../support/db');

// a tiny real PNG (1x1)
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

test.beforeAll(async () => { await db.connect(); await db.resetBookings(); await db.makeBooking(run().tripId); });
test.afterAll(async () => { await db.resetBookings(); await db.disconnect(); });

test('papers are uploaded, shown, downloaded and printed from the contract window', async ({ page, context }) => {
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await db.setAccess(db.CS, { read: true, sections: ['client', 'contract', 'payments', 'nights', 'team', 'notes', 'account', 'idNumber'], reserve: true, approve: true, bookingAlerts: true, payment: true, bookings: true, discount: true, schedule: true, tripUpdates: true, clients: true, chat: true, inbox: true, hajj: true, reports: true });
  await page.waitForTimeout(16000);                                    // the server re-reads access every 15 s
  await loginAs(page, db.CS);
  await page.goto(`/staff/#/contracts/${db.CONTRACT}`);
  const win = page.getByRole('dialog');
  await win.getByRole('tab', { name: 'Bookings' }).click();
  await win.locator('[data-bk-papers]').first().click();
  const pd = page.getByRole('dialog', { name: /Passport & photo/ });
  await expect(pd).toContainText('not uploaded yet');
  await pd.locator('[data-p-up="0|passport"]').setInputFiles({ name: 'zz-passport.png', mimeType: 'image/png', buffer: PNG });
  const img = pd.locator('.bk-paper img');
  await expect(img).toHaveCount(1);
  await expect(img).toHaveAttribute('draggable', 'true');
  const [dl] = await Promise.all([page.waitForEvent('download'), pd.getByRole('button', { name: 'Download' }).click()]);
  expect(dl.suggestedFilename()).toMatch(/^ZZTEST-E2E-1 - .+\.png$/);
  const [pop] = await Promise.all([context.waitForEvent('page'), pd.getByRole('button', { name: 'Print' }).click()]);
  await expect(pop.locator('img')).toHaveCount(1);                       // the picture alone, sent to the printer
  await pop.close();
  expect(errs).toEqual([]);
});
