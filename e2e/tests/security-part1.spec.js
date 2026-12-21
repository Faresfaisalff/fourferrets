// Security check part 1 (bookings): the four fixes, checked through the real server.
// Fake accounts, the fake contract and the fake trip only (zz_e2e_*, ZZTEST-E2E-1, ZZTEST E2E trip).
const path = require('path');
const { test, expect } = require('@playwright/test');
const { loginAs, run } = require('../support/login');
const db = require('../support/db');

const BE = path.join(__dirname, '..', '..', 'backend');
const model = (name) => require(path.join(BE, 'models', name));

test.describe.configure({ mode: 'serial' });
test.afterAll(async () => { await db.setAccess(db.NOACCESS, {}); await db.resetBookings(); await db.disconnect(); });

const call = (page, p, opts = {}) => page.evaluate(async ([p, o]) => {
  const { api } = await import('/js/core/api.js');
  try { return { ok: true, body: await api(p, o) }; } catch (e) { return { ok: false, status: e.status, error: e.message }; }
}, [p, opts]);

let bookingId;

test('1.2 a client cannot tick "passport/photo brought" on their own request', async ({ page }) => {
  await db.resetBookings();
  await loginAs(page, db.CLIENT);
  const r = await call(page, '/me/reservations', { method: 'POST', body: {
    contractNo: db.CONTRACT, scheduleId: run().tripId,
    travelers: [{ name: 'ZZ E2E Client', age: 'adult', brought: { passport: true, photo: true } }] } });
  expect(r.ok, JSON.stringify(r)).toBe(true);
  bookingId = r.body._id;
  const [b] = await db.bookingsNow();
  expect(b.travelers[0].brought).toEqual({ passport: false, photo: false });
});

test('1.1 Customer Service with only "approve" sets hotels on waiting requests only', async ({ page }) => {
  test.setTimeout(120000);
  // answers client requests; cannot book trips or open contracts (booking trips would also let them open contracts)
  await db.setAccess(db.NOACCESS, { approve: true, reserve: false, read: false, sections: [] });
  await page.waitForTimeout(16000); // the server re-reads access every 15 s
  await loginAs(page, db.NOACCESS);
  await page.goto('/staff/');
  const h = await call(page, `/reservations/${bookingId}/hotels`, { method: 'PATCH', body: { hotels: { makkah: ['ZZTEST Hotel'] } } });
  expect(h.ok, JSON.stringify(h)).toBe(true);
  // once the booking is confirmed, it is not theirs to change any more
  await db.connect();
  await model('Reservation').updateOne({ _id: bookingId }, { $set: { status: 'confirmed' } });
  const after = await call(page, `/reservations/${bookingId}/hotels`, { method: 'PATCH', body: { hotels: { makkah: ['X'] } } });
  expect(after.status, JSON.stringify(after)).toBe(404);
  await model('Reservation').updateOne({ _id: bookingId }, { $set: { status: 'pending' } });

});

test('1.1 someone who may open the contract still edits travellers', async ({ page }) => {
  await loginAs(page, db.CS);
  await page.goto('/staff/');
  const t = await call(page, `/reservations/${bookingId}/travelers`, { method: 'PATCH', body: { names: ['ZZ E2E Renamed'] } });
  expect(t.ok, JSON.stringify(t)).toBe(true);
});

test('1.3 an employee cannot approve their own discount request', async ({ page }) => {
  test.setTimeout(90000);
  await db.connect();
  await model('Reservation').updateOne({ _id: bookingId }, { $set: { extrasTotal: 100,
    discountRequests: [{ kind: 'amount', value: 10, amount: 10, reason: 'ZZTEST', requestedBy: db.NOACCESS, status: 'pending' }] } });
  const reqId = String((await model('Reservation').findById(bookingId).lean()).discountRequests[0]._id);
  await db.setAccess(db.NOACCESS, { read: true, discount: true, approveDiscount: true, sections: [] });
  await page.waitForTimeout(16000);
  await loginAs(page, db.NOACCESS);
  await page.goto('/staff/');
  const r = await call(page, `/reservations/${bookingId}/discount-request/${reqId}`, { method: 'PATCH', body: { decision: 'approve' } });
  expect(r.status).toBe(403);
  expect((await model('Reservation').findById(bookingId).lean()).discountRequests[0].status).toBe('pending');
});

test('1.4 the same receipt number typed in two payments at once is saved only once', async () => {
  await db.connect();
  const { receiptUsedBy } = require(path.join(BE, 'lib', 'receipts'));
  const no = 'ZZTEST-RCPT-' + Date.now();
  const both = await Promise.all([receiptUsedBy(no), receiptUsedBy(no)]);
  expect(both.filter((x) => x === null)).toHaveLength(1);
  await model('Setting').deleteOne({ key: 'receiptHold:' + no });
});
