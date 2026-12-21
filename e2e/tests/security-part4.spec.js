// Security check part 4 (contracts, clients, reports): the four fixes, checked through the real server's API.
// The fake contract (ZZTEST-E2E-1) and fake employees only: zz_e2e_p4edit and zz_e2e_p4add are made here and removed after.
const path = require('path');
const { test, expect } = require('@playwright/test');
const db = require('../support/db');

const BE = path.join(__dirname, '..', '..', 'backend');
const need = (m) => require(path.join(BE, 'node_modules', m));
const model = (name) => require(path.join(BE, 'models', name));
const API = 'http://localhost:5000/api';
const EDIT = 'zz_e2e_p4edit', ADD = 'zz_e2e_p4add', MINE = [EDIT, ADD];
const PW = 'Zz!e2e-' + Math.random().toString(36).slice(2, 10) + 'A1';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ALL = ['client', 'contract', 'payments', 'nights', 'team', 'notes', 'account'];

async function call(method, p, token, body) {
  const r = await fetch(API + p, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
const login = async (username) => (await call('POST', '/auth/login', null, { username, password: PW })).body.token;
const contract = async () => (await model('Contract').findOne({ contractNo: db.CONTRACT })).toObject(); // decrypted
const logOf = (action) => model('AuditLog').find({ action, target: db.CONTRACT, by: { $in: MINE } }).sort({ createdAt: -1 }).lean();

let tEdit, tAdd;
test.describe.configure({ mode: 'serial' });
test.setTimeout(90000);
test.beforeAll(async () => {
  await db.connect();
  const hash = await need('bcryptjs').hash(PW, 10);
  for (const u of MINE) { await model('User').deleteOne({ username: u }); await model('User').create({ username: u, role: 'staff', name: 'ZZ E2E ' + u, passwordHash: hash, fromContract: true }); }
  // Edits every contract (so sees all of it) and links, but has no payment powers.
  await db.setAccess(EDIT, { read: true, add: true, edit: 'all', sections: ALL, link: true });
  // May only add contracts (can't open other people's).
  await db.setAccess(ADD, { add: true, sections: ['client'] });
  await wait(16000); // the server re-reads access every 15 seconds
  tEdit = await login(EDIT); tAdd = await login(ADD);
});
test.afterAll(async () => {
  await db.connect();
  await model('Contract').updateOne({ contractNo: db.CONTRACT }, { $set: { username: db.CLIENT, depositCollected: 1000 }, $unset: { remarks: 1 } });
  await model('AuditLog').deleteMany({ by: { $in: MINE } });
  const { removeAccess } = require(path.join(BE, 'lib', 'permissions'));
  for (const u of MINE) { await model('User').deleteOne({ username: u }); await removeAccess(u); }
  await db.disconnect();
});

test('4.1 the quick edit can\'t change money totals without the payments power, and is on the security log', async () => {
  await model('Contract').updateOne({ contractNo: db.CONTRACT }, { $set: { depositCollected: 1000 } });
  // "Edit every contract" sees every section, but changing the money collected needs "installments".
  const money = await call('PUT', '/contracts/' + db.CONTRACT, tEdit, { depositCollected: '5' });
  expect(money.status).toBe(403);
  expect(money.body.field).toBe('depositCollected');
  expect((await contract()).depositCollected).toBe(1000);
  // The form always sends every field: the value it already has is not a change.
  const r = await call('PUT', '/contracts/' + db.CONTRACT, tEdit, { 'client.name': 'ZZ E2E Client', depositCollected: '1000', remarks: 'edited in part 4' });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  expect((await contract()).remarks).toBe('edited in part 4');
  await wait(500);
  expect((await logOf('contract.edit'))[0].detail).toBe('remarks'); // which field, never the text itself
});

test('4.2 linking and unlinking a contract are on the security log', async () => {
  expect((await call('POST', `/contracts/${db.CONTRACT}/link`, tEdit, { username: '' })).status).toBe(200);
  expect((await call('POST', `/contracts/${db.CONTRACT}/link`, tEdit, { username: db.CLIENT })).status).toBe(200);
  await wait(500);
  expect((await logOf('contract.unlink'))[0].detail).toBe('@' + db.CLIENT);
  expect((await logOf('contract.link'))[0].detail).toBe('@' + db.CLIENT);
});

test('4.3 the "same client" check shows no name to someone who can\'t open that contract', async () => {
  const phone = (await contract()).client.phones[0];
  const mine = await call('GET', '/contracts/same-client?phones=' + phone, tAdd);
  expect(mine.status).toBe(200);
  const hit = mine.body.find((x) => x.contractNo === db.CONTRACT);
  expect(hit).toBeTruthy();
  expect(hit.client.name).toBeUndefined();
  const full = await call('GET', '/contracts/same-client?phones=' + phone, tEdit); // can open contracts: sees the name
  expect(full.body.find((x) => x.contractNo === db.CONTRACT).client.name).toBe('ZZ E2E Client');
});
