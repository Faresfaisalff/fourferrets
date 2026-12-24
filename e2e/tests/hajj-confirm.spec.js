// A client's own direct-Hajj booking takes no places until staff confirm it.
// Fake data only: a "ZZTEST E2E Hajj" season (deleted after) and the zz_e2e_ accounts.
const path = require('path');
const { test, expect } = require('@playwright/test');
const { loginAs } = require('../support/login');
const db = require('../support/db');

const BE = path.join(__dirname, '..', '..', 'backend');
const model = (n) => require(path.join(BE, 'models', n));
const NAME = 'ZZTEST E2E Hajj';
let seasonId, pkgId;

const call = (page, p, o = {}) => page.evaluate(async ([p, o]) => {
  const { api } = await import('/js/core/api.js');
  try { return { ok: true, body: await api(p, o) }; } catch (e) { return { ok: false, status: e.status, error: e.message }; }
}, [p, o]);
const seatsLeft = async () => (await model('HajjSeason').findById(seasonId).lean()).packages[0].seatsLeft;
const removeTestSeason = async () => {
  const ids = (await model('HajjSeason').find({ 'name.en': NAME }).select('_id').lean()).map((s) => s._id);
  await model('HajjApplication').deleteMany({ seasonId: { $in: ids } });
  await model('HajjSeason').deleteMany({ _id: { $in: ids } });
};

test.describe.configure({ mode: 'serial' });
test.beforeAll(async () => {
  await db.connect();
  await removeTestSeason();
  const s = await model('HajjSeason').create({ name: { en: NAME, ar: NAME }, year: 'ZZTEST', active: true, lottery: { enabled: false },
    direct: { enabled: true }, packages: [{ name: { en: 'ZZTEST pkg', ar: 'ZZTEST pkg' }, price: 1000, seats: 5, seatsLeft: 5, forDirect: true, forLottery: false }] });
  seasonId = String(s._id); pkgId = String(s.packages[0]._id);
});
test.afterAll(async () => { await removeTestSeason(); await model('AuditLog').deleteMany({ action: 'hajj.apply', by: db.CLIENT }); await db.disconnect(); });

test('a client\'s direct booking waits; staff confirm takes the places', async ({ browser }) => {
  const client = await browser.newPage();
  await loginAs(client, db.CLIENT);
  await client.goto('/');
  const made = await call(client, '/hajj/apply', { method: 'POST', body: { seasonId, type: 'direct', packageId: pkgId, agree: true,
    applicants: [{ name: 'ZZ Test Person', idType: 'national', idNumber: '29001010199999', phone: '01000000000', relation: 'self' }] } });
  expect(made.ok, made.error).toBe(true);
  expect(made.body.status).toBe('registered');
  expect(await seatsLeft()).toBe(5);                                    // nothing taken yet

  const staff = await browser.newPage();
  await loginAs(staff, db.CS);
  await staff.goto('/staff/');
  const ok = await call(staff, '/hajj/applications/' + made.body._id, { method: 'PATCH', body: { action: 'confirm' } });
  expect(ok.ok, ok.error).toBe(true);
  expect(ok.body.status).toBe('booked');
  expect(await seatsLeft()).toBe(4);
  expect((await call(staff, '/hajj/applications/' + made.body._id, { method: 'PATCH', body: { action: 'confirm' } })).status).toBe(400); // only once
});
