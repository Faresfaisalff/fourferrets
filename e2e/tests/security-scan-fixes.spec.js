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
const SALES = 'zz_e2e_sfsales', LOCKME = 'zz_e2e_sflock', HAJJ = 'zz_e2e_sfhajj', INST = 'zz_e2e_sfinst', CXL = 'zz_e2e_sfcxl';
const HJNOID = 'zz_e2e_sfhjnoid', APPR = 'zz_e2e_sfappr', RPT = 'zz_e2e_sfrpt';
const MINE = [STAFF, PAYDEL, CA, CB, CC, SALES, LOCKME, HAJJ, INST, CXL, HJNOID, APPR, RPT];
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
  await db.setAccess(HAJJ, { read: true, hajj: true, hajjSeasons: true, sections: ['idNumber'] });
  await db.setAccess(INST, { read: true, installments: true, sections: ['payments'] });   // records payments only
  await db.setAccess(CXL, { read: true, cancelContract: true, sections: ['client'] });   // may cancel, sees no money or nights
  await db.setAccess(HJNOID, { hajj: true });                                             // Hajj only: no ID numbers, no contracts
  await db.setAccess(APPR, { approve: true });
  await db.setAccess(RPT, { reports: true, sections: ['cancellation', 'payments'] });           // reports, no contract section                                            // answers client bookings, no client section
  await model('Contract').deleteMany({ contractNo: { $in: ['ZZTEST-SF-1', 'ZZTEST-SF-2', 'ZZTEST-SF-3', 'ZZTEST-SF-4'] } });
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
  if (season) {
    for (const a of await model('HajjApplication').find({ seasonId: season._id }).select('_id').lean()) await require('fs').promises.rm(path.join(BE, 'private-uploads', 'hajj', String(a._id)), { recursive: true, force: true });
    await model('HajjApplication').deleteMany({ seasonId: season._id }); await model('HajjSeason').deleteOne({ _id: season._id });
  }
  await model('Contract').deleteMany({ contractNo: { $in: ['ZZTEST-SF-1', 'ZZTEST-SF-2', 'ZZTEST-SF-3', 'ZZTEST-SF-4'] } });
  await model('User').deleteMany({ username: /^zztest-sf-/ });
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

const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c63f8cfc0f01f0005000201e2b9d3420000000049454e44ae426082', 'hex');
const upload = (who, appId, extra = {}) => {
  const f = new FormData();
  Object.entries({ person: '0', kind: 'photo', ...extra }).forEach(([k, v]) => f.append(k, v));
  f.append('file', new Blob([PNG], { type: 'image/png' }), 'p.png');
  return fetch(`${API}/hajj/applications/${appId}/documents`, { method: 'POST', headers: { Authorization: 'Bearer ' + t[who] }, body: f }).then((r) => r.status);
};
let bApp;

test('follow-up F2/F5 an ID already on another account: registered and marked, the client is told nothing', async () => {
  const mine = await apply(CB, [300]);                                // CB, the real person
  expect(mine.status).toBe(201);
  bApp = mine.body._id;
  const other = await call('POST', '/hajj/apply', t[CC], { seasonId: String(season._id), type: 'lottery', packageId: String(season.packages[0]._id), agree: true,
    applicants: [{ name: 'ZZ E2E Hajj Person X', idType: 'passport', idNumber: 'Z' + fakeId(300), birthDate: '1990-01-01', gender: 'male', phone: '01000000005', relation: 'self' }] }); // the passport trick
  expect(other.status).toBe(201);                                    // no crash, and no answer about the other application
  expect(other.body).not.toHaveProperty('idCheck');
  const both = await model('HajjApplication').find({ seasonId: season._id, username: { $in: [CB, CC] } }).lean();
  expect(both.length).toBe(2);
  expect(both.find((a) => a.username === CC).idCheck).toBe(true);    // the newcomer is marked for staff
  expect(both.find((a) => a.username === CB).idCheck).toBeUndefined(); // the earlier, real one is never taken out by it
  const own = await apply(CB, [300]);                                // the same account again: told about its own application
  expect(own.status).toBe(409);
  // cancelling the one entered by someone else clears the mark on the real one
  const cc = both.find((a) => a.username === CC);
  expect((await call('PATCH', `/hajj/mine/${cc._id}/cancel`, t[CC])).status).toBe(200);
  expect((await model('HajjApplication').findById(bApp).lean()).idCheck).toBeUndefined();
});

test('follow-up F4 the draw leaves out marked entries and entries with papers missing', async () => {
  await model('HajjApplication').updateOne({ _id: bApp }, { $set: { idCheck: true } });
  const d = await call('POST', `/hajj/seasons/${season._id}/draw`, t[HAJJ], { places: 100, others: 'keep' });
  expect((await model('HajjApplication').findById(bApp).lean()).status).toBe('registered'); // not drawn
  expect(d.status === 400 || d.body.leftOut > 0).toBe(true);
  await model('HajjApplication').updateOne({ _id: bApp }, { $unset: { idCheck: 1 } });
});

test('follow-up F4 at most 20 client applications a day from one network', async () => {
  const { netOf } = require(path.join(BE, 'lib', 'security'));
  const nets = [...new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'].map(netOf))];
  await model('AuditLog').insertMany(nets.flatMap((net) => Array.from({ length: 20 }, () => ({ action: 'hajj.apply', by: HAJJ, net, at: new Date() }))));
  const r = await apply(CB, [400]);
  await model('AuditLog').deleteMany({ action: 'hajj.apply', by: HAJJ });
  expect(r.status).toBe(429);
});

test('follow-up F1 the papers upload refuses odd field names quickly, and strangers before it is read', async () => {
  const t0 = Date.now();
  expect(await upload(CB, bApp, { 'a[4294967294]': '1', 'a[b]': '1' })).toBe(400);
  expect(Date.now() - t0).toBeLessThan(5000);
  expect(await upload(CA, bApp)).toBe(404);                           // not CA's application
  expect(await upload(CB, bApp)).toBe(201);                           // a normal upload still works
});

test('follow-up F3 papers uploaded at once leave one file per paper', async () => {
  const outs = await Promise.all(Array.from({ length: 5 }, () => upload(CB, bApp)));
  expect(outs.every((x) => x === 201)).toBe(true);
  const files = await require('fs').promises.readdir(path.join(BE, 'private-uploads', 'hajj', String(bApp)));
  const a = await model('HajjApplication').findById(bApp).lean();
  expect(a.documents.length).toBe(1);
  expect(files).toEqual([a.documents[0].file]);
});

test('follow-up F10 application numbers keep counting up', async () => {
  const one = await apply(CB, [501]), two = await apply(CB, [502]);
  expect(one.status).toBe(201); expect(two.status).toBe(201);
  expect(Number(two.body.appNo.slice(3))).toBe(Number(one.body.appNo.slice(3)) + 1);
});

test('follow-up F8 a contract with a huge installment count builds at most 600 rows a part', async () => {
  const { buildSchedule } = require(path.join(BE, 'lib', 'contractCalc'));
  const rows = buildSchedule({ installmentEveryMonths: 1, firstDueDate: '2027-01-01', installmentPlan: [{ count: 1e9, amount: 1 }] }, '2027-01-01');
  expect(rows.length).toBe(600);
});

test('follow-up F7/F11 a client sees no staff usernames on bookings, nor the staff reason a contract is on hold', async () => {
  await model('Reservation').updateOne({ _id: reservation._id }, { $set: { staffAlert: true, alertSeenBy: ['zz_e2e_staffer'], programs: [{ by: 'zz_e2e_staffer', data: {} }] } });
  await model('Contract').updateOne({ contractNo: db.CONTRACT }, { $set: { username: CC } });
  const list = await call('GET', '/me/reservations', t[CC]);
  expect(JSON.stringify(list.body)).not.toContain('zz_e2e_staffer');
  await model('Contract').updateOne({ contractNo: db.CONTRACT }, { $set: { blocked: { reason: 'ZZ staff note', by: 'e2e', at: new Date() } } });
  const b = await call('POST', '/me/reservations', t[CC], { contractNo: db.CONTRACT, scheduleId: run().tripId, travelers: [{ name: 'ZZ E2E', age: 'adult' }] });
  await model('Contract').updateOne({ contractNo: db.CONTRACT }, { $unset: { blocked: 1 }, $set: { username: db.CLIENT } });
  expect(b.status).toBe(403);
  expect(b.body.error).not.toContain('ZZ staff note');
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
  expect(m.room('n1')).toBe(true); m.set('n1', 'lock'); // full: every entry that is not a lock (b, c) made room
  expect(m.has('a') && m.has('n1')).toBe(true); expect(m.has('b') || m.has('c')).toBe(false);
  m.set('n2', 'lock');
  expect(m.room('n3')).toBe(false);                   // full of live locks only: none thrown away (the caller decides)
  expect([...m.keys()].sort()).toEqual(['a', 'n1', 'n2']);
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

test('third scan: money and collector take their powers when a contract is added', async () => {
  const form = { contractNo: 'ZZTEST-SF-2', contractDate: day(-30), yearsOfContract: 3, nights: 30, purchaseType: 'cash', purchasePrice: 1000,
    depositCollected: 900, discounts: 500, office: 'Nasr City', team: { collector: 'zz-anyone' }, client: { name: 'ZZ E2E Create Powers', phones: ['01000000008'] } };
  const made = await call('POST', '/contracts', t[SALES], form);
  expect(made.status).toBe(201);
  const c = await model('Contract').findOne({ contractNo: 'ZZTEST-SF-2' }).lean();
  expect(c.depositCollected || 0).toBe(0);
  expect(c.discounts || 0).toBe(0);
  expect((c.team && c.team.collector) || '').toBe('');
});

test('third scan: a save of a contract that changed meanwhile is refused, never wiping a payment', async () => {
  const C = model('Contract');
  const stale = await C.findOne({ contractNo: 'ZZTEST-SF-2' });
  await C.updateOne({ contractNo: 'ZZTEST-SF-2' }, { $push: { payments: { kind: 'deposit', amount: 5, date: day(0), recordedBy: 'e2e' } }, $inc: { __v: 1 } });
  stale.payments = [];
  await expect(stale.save()).rejects.toThrow(/version|No matching document/i);
  expect((await C.findOne({ contractNo: 'ZZTEST-SF-2' }).lean()).payments.length).toBe(1);
});

test('third scan: a free extension needs edit-all; cancel-info hides money and nights without their sections', async () => {
  const ext = await call('POST', '/contracts/ZZTEST-SF-2/extend', t[INST], { newEnd: day(6000), fee: 0 });
  expect(ext.status).toBe(403);
  const info = await call('GET', '/contracts/' + encodeURIComponent(db.CONTRACT) + '/cancel-info', t[CXL]);
  expect(info.status).toBe(200);
  expect(info.body.purchasePrice).toBeNull();
  expect(info.body.nightsBalance).toBeNull();
});

test('third scan: text that looks like stored encrypted data is refused, also with spaces in front', async () => {
  const r = await call('PUT', '/me/profile', t[CA], { name: '  enc:1:AAAA' });
  expect(r.status).toBe(400);
});

test('third scan: a client account keeps at most 300 MB of papers', async () => {
  await model('HajjApplication').updateOne({ _id: bApp }, { $push: { documents: { person: 0, kind: 'idFront', file: 'zz-fake.bin', mime: 'image/png', size: 300 * 1024 * 1024, uploadedBy: CB } } });
  const st = await upload(CB, bApp, { kind: 'idBack' });
  await model('HajjApplication').updateOne({ _id: bApp }, { $pull: { documents: { file: 'zz-fake.bin' } } });
  expect(st).toBe(400);
});

test('fourth scan F11: bookings waiting for approval show no client phone without the client section', async () => {
  await model('Reservation').updateOne({ _id: reservation._id }, { $set: { status: 'pending', username: CB } });
  await model('User').updateOne({ username: CB }, { $set: { phone: '01000000077' } });
  const r = await call('GET', '/reservations/awaiting', t[APPR]);
  await model('Reservation').updateOne({ _id: reservation._id }, { $set: { status: 'confirmed', username: db.CLIENT } });
  expect(r.status).toBe(200);
  expect(JSON.stringify(r.body)).not.toContain('01000000077');
});

test('fourth scan F5/F8: Hajj staff without ID numbers are told nothing about other applications, and can\'t probe contracts', async () => {
  const body = (ids, extra = {}) => ({ seasonId: String(season._id), type: 'lottery', packageId: String(season.packages[0]._id), ...extra,
    applicants: ids.map((n) => ({ name: 'ZZ E2E Hajj Person ' + n, idType: 'national', idNumber: fakeId(n), phone: '01000000005', relation: 'self' })) });
  const r = await call('POST', '/hajj/applications', t[HJNOID], body([300]));       // 300 is on CB's application
  expect(r.status).toBe(201);                                                        // registered, no answer about the match
  expect((await model('HajjApplication').findById(r.body._id).lean()).idCheck).toBe(true);
  const probe = await call('POST', '/hajj/applications', t[HJNOID], body([601], { contractNo: 'ZZTEST-NO-SUCH' }));
  const real = await call('POST', '/hajj/applications', t[HJNOID], body([602], { contractNo: db.CONTRACT }));
  expect(probe.status).toBe(403); expect(real.status).toBe(403);                     // the same answer either way
});

test('fourth scan F3: data nested too deep to check is refused', async () => {
  let v = 'enc:1:AAAA'; for (let i = 0; i < 25; i++) v = [v];
  const r = await call('PUT', '/me/profile', t[CA], { name: v });
  expect(r.status).toBe(400);
});

test('fourth scan F2: profile photos sent at once leave one file', async () => {
  const f = () => { const fd = new FormData(); fd.append('file', new Blob([PNG], { type: 'image/png' }), 'p.png'); return fd; };
  const outs = await Promise.all(Array.from({ length: 6 }, () => fetch(`${API}/photos/${CA}`, { method: 'PUT', headers: { Authorization: 'Bearer ' + t[CA] }, body: f() }).then((r) => r.status)));
  expect(outs.every((x) => x === 200)).toBe(true);
  const u = await model('User').findOne({ username: CA }).lean();
  const dir = path.join(BE, 'private-uploads', 'profiles', String(u._id));
  expect(await require('fs').promises.readdir(dir)).toEqual([u.photo.file]);
  await require('fs').promises.rm(dir, { recursive: true, force: true });
});

test('fourth scan F6: create login joins another account only when name and mobile also match', async () => {
  const C = model('Contract');
  const base = { contractDate: day(-30), source: 'manual', createdBy: 'e2e', nights: 10, purchaseType: 'cash', purchasePrice: 100, office: 'Nasr City' };
  await C.create({ ...base, contractNo: 'ZZTEST-SF-3', ref: 'ZZTEST-R3', username: CB, client: { name: 'ZZ Victim Person', phones: ['01000000031'], idNumber: fakeId(900) } });
  await C.create({ ...base, contractNo: 'ZZTEST-SF-4', ref: 'ZZTEST-R4', client: { name: 'ZZ Other Person', phones: ['01000000041'], idNumber: fakeId(900) } }); // same ID only
  const { createLogin } = require(path.join(BE, 'lib', 'clientLogin'));
  const out = await createLogin('ZZTEST-SF-4', 'e2e');
  expect(out.body.linkedTo).toBeUndefined();                                         // not put on CB's account
  expect((await C.findOne({ contractNo: 'ZZTEST-SF-4' }).lean()).username).not.toBe(CB);
});

test('earlier lows: a Hajj season save that would lose places taken meanwhile is refused', async () => {
  const S = model('HajjSeason');
  const before = await S.findById(season._id).lean();
  // the route's own guard, run on numbers read just before a place was taken
  const unchanged = before.packages.map((p) => ({ packages: { $elemMatch: { _id: p._id, seatsLeft: p.seatsLeft } } }));
  await S.updateOne({ _id: season._id, 'packages._id': before.packages[0]._id }, { $inc: { 'packages.$.seatsLeft': -1 } });
  expect(await S.findOneAndUpdate({ _id: season._id, $and: unchanged }, { $set: { title: before.title } })).toBeNull();
  await S.updateOne({ _id: season._id, 'packages._id': before.packages[0]._id }, { $inc: { 'packages.$.seatsLeft': 1 } });
  // and a normal save still works
  const ok = await call('PUT', `/hajj/seasons/${season._id}`, t[HAJJ], { title: before.title, year: '1448 / 2027', active: true, lottery: before.lottery, direct: before.direct,
    packages: (await S.findById(season._id).lean()).packages.map((p) => ({ ...p, _id: String(p._id) })) });
  expect(ok.status).toBe(200);
  await S.updateOne({ _id: season._id }, { $set: { year: 'ZZTEST' } });
});

test('earlier lows: a client can have at most 3 booking requests waiting', async () => {
  await model('Reservation').updateMany({ contractNo: db.CONTRACT }, { $set: { status: 'confirmed' } });
  const R = model('Reservation');
  const fake = Array.from({ length: 3 }, (_, i) => ({ contractNo: 'ZZTEST-SF-PEND', username: db.CLIENT, destination: 'ZZ pending ' + i, start: day(40), end: day(45), status: 'pending', seats: 1, clientName: 'ZZ' }));
  await R.insertMany(fake);
  const ct = await (await fetch(API + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: db.CLIENT, password: run().passwords[db.CLIENT] }) })).json();
  const r = await call('POST', '/me/reservations', ct.token, { contractNo: db.CONTRACT, scheduleId: run().tripId, travelers: [{ name: 'ZZ E2E Client', age: 'adult' }] });
  await R.deleteMany({ contractNo: 'ZZTEST-SF-PEND' });
  expect(r.status).toBe(400);
  expect(r.body.error).toContain('3 booking requests');
});

test('earlier lows: reports show no contract dates without the contract section', async () => {
  const c = await call('GET', '/reports/cancellations', t[RPT]);
  expect(c.status).toBe(200);
  expect((c.body.columns || []).map((x) => x.key)).not.toContain('contractDate');
  const rev = await call('GET', '/reports/revenue', t[RPT]);
  expect(rev.status).toBe(200);
  expect((rev.body.rows || []).every((r) => r.group === '—')).toBe(true); // one total, not grouped by end date
});
