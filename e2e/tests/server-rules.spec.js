// The server's protection rules added after the backend review, checked through the real server.
// Fake accounts, the fake trip and fake requests only (zz_e2e_*, ZZTEST E2E trip); clean-up removes them.
const { test, expect } = require('@playwright/test');
const { loginAs } = require('../support/login');
const db = require('../support/db');

test.describe.configure({ mode: 'serial' });
test.afterAll(async () => { await db.setAccess(db.NOACCESS, {}); await db.disconnect(); });

/** A call made by the page itself (the site's own request helper, with this login). */
const call = (page, path, opts = {}) => page.evaluate(async ([p, o]) => {
  const { api } = await import('/js/core/api.js');
  try { return { ok: true, body: await api(p, o) }; } catch (e) { return { ok: false, status: e.status, error: e.message }; }
}, [path, opts]);

test('a database command word in a request is refused', async ({ page }) => {
  await loginAs(page, db.CS);
  await page.goto('/staff/');
  const r = await call(page, '/contracts?status[$ne]=x');
  expect(r.status).toBe(400);
  expect((await call(page, '/contracts?status=active')).ok).toBe(true);       // a normal search still works
});

test('an employee who may only link accounts does not get the contract details', async ({ page }) => {
  test.setTimeout(90000);
  await db.setAccess(db.NOACCESS, { clients: true, link: true, read: false, sections: [] });
  await page.waitForTimeout(16000);                                            // the server re-reads access every 15 s
  await loginAs(page, db.NOACCESS);
  await page.goto('/staff/');
  const r = await call(page, '/clients/' + db.CLIENT);
  expect(r.ok, JSON.stringify(r)).toBe(true);
  const linked = r.body.contracts.find((c) => c.contractNo === db.CONTRACT);
  expect(linked).toBeTruthy();
  expect(linked.clientName).toBeTruthy();                                      // the name is always shown
  expect(linked.balance).toBeUndefined();                                      // money only with the payments section
  expect(linked.phones).toBeUndefined();                                       // phones only with the client section
  expect(r.body.contract.purchasePrice).toBeUndefined();
  expect(r.body.contract.client.phones).toBeUndefined();
  // Linking (again) answers with the same hidden sections, not the whole contract.
  const l = await call(page, '/clients/' + db.CLIENT + '/contract', { method: 'PUT', body: { contractNo: db.CONTRACT } });
  expect(l.ok, JSON.stringify(l)).toBe(true);
  expect(l.body.purchasePrice).toBeUndefined();
  expect((l.body.client || {}).phones).toBeUndefined();
  expect((l.body.client || {}).idNumber).toBeUndefined();
});

test('trip seats must be a whole number from 0', async ({ page }) => {
  await loginAs(page, db.CS);
  await page.goto('/staff/');
  const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  const r = await call(page, '/schedule', { method: 'POST', body: { destination: 'ZZTEST E2E bad seats', start: day(60), end: day(69), nights: 9, seats: -5 } });
  expect(r.status).toBe(400);
  expect(r.error).toMatch(/whole number/);
});

test('two people approving the same "more places" request at once add the seats only once', async ({ page }) => {
  const { tripId } = require('../support/login').run();
  await loginAs(page, db.CS);
  await page.goto('/staff/');
  const made = await call(page, '/place-requests', { method: 'POST', body: { scheduleId: tripId, kind: 'seats', places: 2 } });
  expect(made.ok).toBe(true);
  const before = await db.tripSeats();
  const both = await page.evaluate(async (id) => {
    const { api } = await import('/js/core/api.js');
    const one = () => api('/place-requests/' + id, { method: 'PATCH', body: { action: 'approve', seats: 2 } }).then(() => 200, (e) => e.status);
    return Promise.all([one(), one()]);
  }, made.body._id);
  // exactly one wins; the other is refused (400 if it arrives after, 409 if both raced)
  expect(both.filter((x) => x === 200).length, JSON.stringify(both)).toBe(1);
  expect([400, 409]).toContain(both.find((x) => x !== 200));
  expect(await db.tripSeats()).toBe(before + 2);
});

test('a password-reset link works once, even when used twice at the same moment', async ({ page }) => {
  const token = await db.makeResetLink();
  await page.goto('/');
  const both = await page.evaluate(async (t) => {
    const { api } = await import('/js/core/api.js');
    const one = (pw) => api('/auth/reset', { method: 'POST', body: { token: t, password: pw } }).then(() => 200, (e) => e.status);
    return Promise.all([one('Zz!first-Pass9'), one('Zz!second-Pass9')]);
  }, token);
  expect(both.sort()).toEqual([200, 400]);
});

test('the public trip list leaves out office facts; the full list needs a staff login', async ({ request, page }) => {
  const pub = await request.get('http://localhost:5000/api/schedule');
  expect(pub.ok()).toBe(true);
  for (const t of await pub.json()) {
    for (const k of ['price', 'flight', 'airline', 'tripNo', 'extraPrices', 'guides']) expect(t).not.toHaveProperty(k);
    for (const c of [t.makkah, t.madinah]) for (const h of (c && c.hotels) || []) expect(h).not.toHaveProperty('extra');
  }
  expect((await request.get('http://localhost:5000/api/schedule?all=1')).status()).toBe(401);
  expect((await request.get('http://localhost:5000/api/schedule?staff=1')).status()).toBe(401);
  await loginAs(page, db.CS);
  await page.goto('/staff/');
  expect((await call(page, '/schedule?staff=1')).ok).toBe(true);
});

test('a client gets no staff login names in the guide or their bookings', async ({ page }) => {
  await loginAs(page, db.CLIENT);
  await page.goto('/');
  const guide = await call(page, '/guide');
  expect(guide.ok).toBe(true);
  for (const g of guide.body) { expect(g).not.toHaveProperty('updatedBy'); expect(g).not.toHaveProperty('createdBy'); }
  const res = await call(page, '/me/reservations');
  expect(res.ok).toBe(true);
  for (const r of res.body) for (const k of ['approvedBy', 'csApprovedBy', 'createdBy', 'notes', 'extrasTotal', 'discountAmount']) expect(r).not.toHaveProperty(k);
});

test('alerts can only be sent to the browsers\' own push services', async ({ page }) => {
  await loginAs(page, db.CLIENT);
  await page.goto('/');
  const sub = (endpoint) => call(page, '/push/subscribe', { method: 'POST', body: { subscription: { endpoint, keys: { p256dh: 'x', auth: 'y' } }, lang: 'en' } });
  for (const bad of ['https://example.com/x', 'https://fcm.googleapis.com:8443/x', 'https://127.0.0.1/x', 'http://fcm.googleapis.com/x']) expect((await sub(bad)).status).toBe(400);
});
