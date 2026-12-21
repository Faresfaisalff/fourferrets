// Security check part 5 (Hajj, trips, payments): the four fixes, checked through the real server's API.
// Fake data only: accounts zz_e2e_p5*, the fake contract ZZTEST-E2E-1 and a "ZZTEST" Hajj season, all removed after.
const path = require('path');
const { test, expect } = require('@playwright/test');
const db = require('../support/db');

const BE = path.join(__dirname, '..', '..', 'backend');
const need = (m) => require(path.join(BE, 'node_modules', m));
const model = (name) => require(path.join(BE, 'models', name));
const API = 'http://localhost:5000/api';
const NONE = 'zz_e2e_p5none', TRIPS = 'zz_e2e_p5trips', PAYDEL = 'zz_e2e_p5paydel', CLIENT = 'zz_e2e_p5client';
const MINE = [NONE, TRIPS, PAYDEL, CLIENT];
const PW = 'Zz!e2e-' + Math.random().toString(36).slice(2, 10) + 'A1';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const day = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA');

async function call(method, p, token, body) {
  const isForm = body instanceof FormData;
  const r = await fetch(API + p, { method, headers: { ...(isForm ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: isForm ? body : body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
const login = async (username) => (await call('POST', '/auth/login', null, { username, password: PW })).body.token;
const logOf = (action, target) => model('AuditLog').find({ action, target }).sort({ createdAt: -1 }).lean();
// A made-up but valid-looking national ID (born 1990-01-0n).
const fakeId = (n) => `290010${n}12345${n}1`.slice(0, 14);

let season, t = {};
test.describe.configure({ mode: 'serial' });
test.setTimeout(90000);
test.beforeAll(async () => {
  await db.connect();
  const hash = await need('bcryptjs').hash(PW, 10);
  for (const u of MINE) {
    await model('User').deleteOne({ username: u });
    await model('User').create({ username: u, role: u === CLIENT ? 'client' : 'staff', name: 'ZZ E2E ' + u, passwordHash: hash, fromContract: true });
  }
  await db.setAccess(NONE, {});
  await db.setAccess(TRIPS, { reserve: true });
  await db.setAccess(PAYDEL, { read: true, deletePayments: true, hajj: true });
  await model('HajjSeason').deleteMany({ year: 'ZZTEST' });
  season = await model('HajjSeason').create({ title: { en: 'ZZTEST season', ar: 'ZZTEST season' }, year: 'ZZTEST', active: true,
    lottery: { enabled: true, opensAt: day(-1), closesAt: day(30), fee: 0 }, direct: { enabled: false },
    packages: [{ name: { en: 'ZZTEST package', ar: 'ZZTEST package' }, price: 0, seats: 20, seatsLeft: 20, forLottery: true, forDirect: false, active: true }] });
  await wait(16000); // the server re-reads access every 15 seconds
  for (const u of MINE) t[u] = await login(u);
});
test.afterAll(async () => {
  await db.connect();
  if (season) { await model('HajjApplication').deleteMany({ seasonId: season._id }); await model('HajjSeason').deleteOne({ _id: season._id }); }
  await model('Contract').updateOne({ contractNo: db.CONTRACT }, { $pull: { payments: { note: 'ZZTEST part 5' } } });
  await model('AuditLog').deleteMany({ $or: [{ by: { $in: MINE } }, { target: 'ZZTEST' }] });
  const { removeAccess } = require(path.join(BE, 'lib', 'permissions'));
  for (const u of MINE) { await model('User').deleteOne({ username: u }); await removeAccess(u); }
  await db.disconnect();
});

test('5.4 trip prices and flights only for staff who work with trips', async () => {
  expect((await call('GET', '/schedule?staff=1', t[NONE])).status).toBe(403);
  expect((await call('GET', '/schedule?staff=1', t[TRIPS])).status).toBe(200);
  const pub = await call('GET', '/schedule', null);                // the public list still works
  expect(pub.status).toBe(200);
});

const apply = (n) => call('POST', '/hajj/apply', t[CLIENT], { seasonId: String(season._id), type: 'lottery', packageId: String(season.packages[0]._id), agree: true,
  applicants: [{ name: 'ZZ E2E Hajj Person' + n, idType: 'national', idNumber: fakeId(n), phone: '01000000005', relation: 'self' }] });

test('5.2 a client account has at most 3 open Hajj applications a season, each on the security log', async () => {
  for (const n of [1, 2, 3]) expect((await apply(n)).status).toBe(201);
  const fourth = await apply(4);
  expect(fourth.status).toBe(400);
  const mine = await model('HajjApplication').find({ seasonId: season._id }).lean();
  expect(mine.length).toBe(3);
  const log = await logOf('hajj.apply', mine[0].appNo);
  expect(log.length).toBe(1);
  expect(log[0].detail).not.toContain(fakeId(1));                 // never the ID number
});

test('5.3 after winning, the client can no longer change the papers (staff still can)', async () => {
  const a = await model('HajjApplication').findOne({ seasonId: season._id });
  await model('HajjApplication').updateOne({ _id: a._id }, { $set: { status: 'won' } });
  const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c63f8cfc0f01f0005000201e2b9d3420000000049454e44ae426082', 'hex');
  const form = () => { const f = new FormData(); f.append('person', '0'); f.append('kind', 'photo'); f.append('file', new Blob([png], { type: 'image/png' }), 'p.png'); return f; };
  const byClient = await call('POST', `/hajj/applications/${a._id}/documents`, t[CLIENT], form());
  expect(byClient.status).toBe(403);
  const byStaff = await call('POST', `/hajj/applications/${a._id}/documents`, t[PAYDEL], form());
  expect(byStaff.status).toBe(201);
  await require('fs').promises.rm(path.join(BE, 'private-uploads', 'hajj', String(a._id)), { recursive: true, force: true });
});

test('5.1 removing a recorded payment is on the security log', async () => {
  await model('Contract').updateOne({ contractNo: db.CONTRACT }, { $push: { payments: { kind: 'installment', amount: 7, date: day(0), note: 'ZZTEST part 5', recordedBy: 'e2e' } } });
  const c = await model('Contract').findOne({ contractNo: db.CONTRACT }).lean();
  const p = c.payments.find((x) => x.note === 'ZZTEST part 5');
  expect((await call('DELETE', `/contracts/${db.CONTRACT}/payments/${p._id}`, t[PAYDEL])).status).toBe(200);
  await wait(500);
  const log = await logOf('payment.remove', db.CONTRACT);
  expect(log[0].by).toBe(PAYDEL);
  expect(log[0].detail).toContain('installment 7');
});
