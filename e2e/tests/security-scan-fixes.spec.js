// Fixes from the large security scan of 2026-12-23 (CLAUDE-SECURITY-20261222-144703), low findings and the
// Hajj caps. Fake data only: accounts zz_e2e_sf*, the seeded ZZTEST contract and trip, and a "ZZTEST" Hajj
// season, all removed after.
const path = require('path');
const { test, expect } = require('@playwright/test');
const db = require('../support/db');
const { run } = require('../support/login');

const BE = path.join(__dirname, '..', '..', 'backend');
const need = (m) => require(path.join(BE, 'node_modules', m));
const model = (name) => require(path.join(BE, 'models', name));
const API = 'http://localhost:5000/api';
const STAFF = 'zz_e2e_sfstaff', PAYDEL = 'zz_e2e_sfpaydel', CA = 'zz_e2e_sfclienta', CB = 'zz_e2e_sfclientb', CC = 'zz_e2e_sfclientc';
const SALES = 'zz_e2e_sfsales', LOCKME = 'zz_e2e_sflock';
const MINE = [STAFF, PAYDEL, CA, CB, CC, SALES, LOCKME];
const CLIENTS = [CA, CB, CC, LOCKME];
const PW = 'Zz!e2e-' + Math.random().toString(36).slice(2, 10) + 'A1';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const day = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA');
async function call(method, p, token, body) {
  const r = await fetch(API + p, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
const login = async (username) => (await call('POST', '/auth/login', null, { username, password: PW })).body.token;
const fakeId = (n) => ('2900101' + String(n).padStart(6, '0') + '1').slice(0, 14);

let season, t = {}, reservation;
test.describe.configure({ mode: 'serial' });
test.setTimeout(120000);
test.beforeAll(async () => {
  await db.connect();
  const hash = await need('bcryptjs').hash(PW, 10);
  for (const u of MINE) {
    await model('User').deleteOne({ username: u });
    await model('User').create({ username: u, role: CLIENTS.includes(u) ? 'client' : 'staff', name: 'ZZ E2E ' + u, passwordHash: hash, fromContract: true });
  }
  // reports + trips, every section but the client one
  await db.setAccess(STAFF, { read: true, reports: true, reserve: true, bookings: true, sections: ['contract', 'payments', 'nights', 'team', 'notes', 'account', 'idNumber'] });
  await db.setAccess(PAYDEL, { read: true, deletePayments: true, bookings: true, sections: ['payments'] });
  await db.setAccess(SALES, { add: true, edit: 'own', sections: ['client', 'contract', 'payments', 'team'] }); // no installments / collector power
  await model('Contract').deleteMany({ contractNo: 'ZZTEST-SF-1' });
  await model('HajjSeason').deleteMany({ year: 'ZZTEST' });
  season = await model('HajjSeason').create({ title: { en: 'ZZTEST season', ar: 'ZZTEST season' }, year: 'ZZTEST', active: true,
    lottery: { enabled: true, opensAt: day(-1), closesAt: day(30), fee: 0 }, direct: { enabled: false },
    packages: [{ name: { en: 'ZZTEST package', ar: 'ZZTEST package' }, price: 0, seats: 50, seatsLeft: 50, forLottery: true, forDirect: false, active: true }] });
  await db.resetBookings();
  await db.makeBooking(run().tripId);
  reservation = await model('Reservation').findOne({ contractNo: db.CONTRACT });
  await wait(16000); // the server re-reads access every 15 seconds
  for (const u of MINE) t[u] = await login(u);
});
test.afterAll(async () => {
  await db.connect();
  if (season) { await model('HajjApplication').deleteMany({ seasonId: season._id }); await model('HajjSeason').deleteOne({ _id: season._id }); }
  await model('Contract').deleteMany({ contractNo: 'ZZTEST-SF-1' });
  await db.resetBookings();
  await model('Contract').updateOne({ contractNo: db.CONTRACT }, { $set: { username: db.CLIENT } });
  await model('AuditLog').deleteMany({ by: { $in: MINE } });
  const { removeAccess } = require(path.join(BE, 'lib', 'permissions'));
  for (const u of MINE) { await model('User').deleteOne({ username: u }); await removeAccess(u); }
  await db.disconnect();
});

const apply = (who, ids) => call('POST', '/hajj/apply', t[who], { seasonId: String(season._id), type: 'lottery', packageId: String(season.packages[0]._id), agree: true,
  applicants: ids.map((n) => ({ name: 'ZZ E2E Hajj Person ' + n, idType: 'national', idNumber: fakeId(n), phone: '01000000005', relation: 'self' })) });

test('F9 the photo page answers the same for an account that exists and one that does not', async () => {
  const other = await call('GET', '/photos/' + CB, t[CA]);
  const none = await call('GET', '/photos/zz_e2e_nobody_here', t[CA]);
  expect(other.status).toBe(404);
  expect(none.status).toBe(404);
  expect(other.body).toEqual(none.body);
});

test('F12 staff contract views carry no phone / ID fingerprints', async () => {
  const c = await call('GET', '/contracts/' + encodeURIComponent(db.CONTRACT), t[STAFF]);
  expect(c.status).toBe(200);
  expect(c.body.client || {}).not.toHaveProperty('idFp');
  expect(c.body.client || {}).not.toHaveProperty('phonesFp');
});

test('F10 the trip manifest has no nationality without the client section', async () => {
  await model('Contract').updateOne({ contractNo: db.CONTRACT }, { $set: { 'client.nationality': 'ZZ-Testland' } });
  const r = await call('GET', '/reports/manifest?trip=' + run().tripId, t[STAFF]);
  expect(r.status).toBe(200);
  expect(JSON.stringify(r.body.rows)).not.toContain('ZZ-Testland');
});

test('F13 removing a booking payment is on the security log', async () => {
  await model('Reservation').updateOne({ _id: reservation._id }, { $push: { extraPayments: { amount: 5, date: day(0), receiptNo: 'ZZTEST-R1', recordedBy: 'e2e' } }, $inc: { extrasPaid: 5 } });
  const p = (await model('Reservation').findById(reservation._id).lean()).extraPayments.find((x) => x.receiptNo === 'ZZTEST-R1');
  const del = await call('DELETE', `/reservations/${reservation._id}/payments/${p._id}`, t[PAYDEL]);
  expect(del.status).toBe(200);
  await wait(500);
  const log = await model('AuditLog').findOne({ action: 'booking.paymentRemove', by: PAYDEL }).lean();
  expect(log && log.detail).toContain('ZZTEST-R1');
});

test('F11 a trip update goes to the account the contract is linked to now, not to an old one', async () => {
  await model('Reservation').updateOne({ _id: reservation._id }, { $set: { status: 'confirmed', username: CC } }); // CC: an account it was unlinked from
  const { travellersOf } = require(path.join(BE, 'lib', 'tripUpdates'));
  const who = await travellersOf(reservation.scheduleId);
  expect(who.usernames).toContain(db.CLIENT);
  expect(who.usernames).not.toContain(CC);
});

test('F5 the 3-application cap holds when a client sends many at once', async () => {
  const outs = await Promise.all([1, 2, 3, 4, 5, 6].map((n) => apply(CA, [100 + n])));
  expect(outs.filter((o) => o.status === 201).length).toBe(3);
  expect(await model('HajjApplication').countDocuments({ seasonId: season._id, username: CA })).toBe(3);
});

test('F1/F5 cancel and apply again stops after 6 applications a season', async () => {
  for (const a of await model('HajjApplication').find({ seasonId: season._id, username: CA })) {
    expect((await call('PATCH', `/hajj/mine/${a._id}/cancel`, t[CA])).status).toBe(200);
  }
  for (const n of [201, 202, 203]) expect((await apply(CA, [n])).status).toBe(201);
  for (const a of await model('HajjApplication').find({ seasonId: season._id, username: CA, status: { $ne: 'cancelled' } })) await call('PATCH', `/hajj/mine/${a._id}/cancel`, t[CA]);
  const seventh = await apply(CA, [204]);
  expect(seventh.status).toBe(400);
});

test('F17 a client is told at most 3 times that an ID number is on someone else\'s application', async () => {
  expect((await apply(CB, [300])).status).toBe(201);                 // CB's own application
  for (let i = 0; i < 3; i++) {
    const r = await apply(CC, [300]);
    expect(r.status).toBe(409);
    expect(r.body.error).not.toMatch(/HJ|application [A-Z0-9-]+ this season/); // never the other application's number
  }
  const after = await apply(CC, [999]);                              // a free ID: still no answer about ID numbers
  expect(after.status).toBe(409);
  expect(after.body.field).toBeUndefined();
  expect(await model('AuditLog').countDocuments({ action: 'hajj.idElsewhere', by: CC })).toBe(3);
});

test('F6 many wrong logins sent at once still lock after 5', async () => {
  const outs = await Promise.all(Array.from({ length: 12 }, () => call('POST', '/auth/login', null, { username: LOCKME, password: 'Wrong!pass9A' })));
  expect(outs.filter((o) => o.status === 401).length).toBe(5);
  expect(outs.filter((o) => o.status === 429).length).toBe(7);
  expect((await call('POST', '/auth/login', null, { username: LOCKME, password: PW })).status).toBe(429); // locked, even with the right one
});

test('F2 an over-long username is refused and the counters stay small', async () => {
  const r = await call('POST', '/auth/login', null, { username: 'z'.repeat(5000), password: 'x' });
  expect(r.status).toBe(401);
  const { keepSmall } = require(path.join(BE, 'lib', 'security'));
  const { netOf } = require(path.join(BE, 'lib', 'security'));
  const m = keepSmall(new Map(), (v) => v === 'done', (v) => v === 'lock', 3);
  m.set('a', 'lock'); m.set('b', 'try'); m.set('c', 'done');
  expect(m.room('a')).toBe(true);                     // a known key is always counted
  expect(m.room('n1')).toBe(true); m.set('n1', 'try'); // full: the finished entry made room
  expect(m.room('n2')).toBe(true); m.set('n2', 'lock'); // full: the oldest entry that is not a lock (b) made room
  expect(m.has('a')).toBe(true); expect(m.has('b')).toBe(false);
  m.delete('n1'); m.set('n3', 'lock');
  expect(m.room('n4')).toBe(false);                   // only locks left: none thrown away (the caller won't count)
  expect([...m.keys()].sort()).toEqual(['a', 'n2', 'n3']);
  expect(netOf('2001:db8:abcd:12:1::7')).toBe(netOf('2001:db8:abcd:12:ffff::1')); // one IPv6 /64 network, one counter
  expect(netOf('1.2.3.4')).toBe('1.2.3.4');
});

test('F3 link-contract tries sent at once: at most 5 are checked', async () => {
  const outs = await Promise.all(Array.from({ length: 12 }, (_, i) => call('POST', '/me/link-contract', t[CB], { contractNo: 'ZZTEST-NOPE-' + i, ownerName: 'ZZ Nobody Here', phone: '01000000009' })));
  expect(outs.filter((o) => o.status === 400).length).toBe(5);
  expect(outs.filter((o) => o.status === 429).length).toBe(7);
});

test('F4 full edit keeps money and collector for staff without those powers, and is logged', async () => {
  const form = { contractNo: 'ZZTEST-SF-1', contractDate: day(-30), yearsOfContract: 3, nights: 30, purchaseType: 'cash', purchasePrice: 1000,
    depositCollected: 0, office: 'Nasr City', client: { name: 'ZZ E2E Full Edit', phones: ['01000000007'] } };
  const made = await call('POST', '/contracts', t[SALES], form);
  expect(made.status).toBe(201);
  const before = await model('Contract').findOne({ contractNo: 'ZZTEST-SF-1' }).lean();
  const edit = await call('PUT', '/contracts/ZZTEST-SF-1/full', t[SALES], { ...form, depositCollected: 1000, nightsUsed: 0, team: { collector: 'zz-anyone' }, endOfContract: day(5000), office: 'Heliopolis' });
  expect(edit.status).toBe(200);
  const after = await model('Contract').findOne({ contractNo: 'ZZTEST-SF-1' }).lean();
  expect(after.depositCollected || 0).toBe(before.depositCollected || 0);     // no installments power: kept
  expect((after.team && after.team.collector) || '').toBe((before.team && before.team.collector) || '');
  expect(after.endOfContract).toBe(before.endOfContract);                   // own-contract editor can't extend it
  expect(after.office).toBe('Heliopolis');                                  // an ordinary field still changes
  await wait(500);
  const log = await model('AuditLog').findOne({ action: 'contract.edit', by: SALES, target: 'ZZTEST-SF-1' }).lean();
  expect(log && log.detail).toContain('office');
});
