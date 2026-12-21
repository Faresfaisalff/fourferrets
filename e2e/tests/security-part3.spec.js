// Security check part 3 (login and accounts): the four fixes, checked through the real server's API.
// Fake client accounts only (zz_e2e_p3a..g, one per test: the server remembers an account for 15 s), made here and removed after.
const path = require('path');
const { test, expect } = require('@playwright/test');
const db = require('../support/db');

const BE = path.join(__dirname, '..', '..', 'backend');
const need = (m) => require(path.join(BE, 'node_modules', m));
const User = () => require(path.join(BE, 'models', 'User'));
const API = 'http://localhost:5000/api';
const NAMES = ['zz_e2e_p3a', 'zz_e2e_p3b', 'zz_e2e_p3c', 'zz_e2e_p3d', 'zz_e2e_p3e', 'zz_e2e_p3f', 'zz_e2e_p3g'];
let NAME = NAMES[0];
const PW = 'Zz!e2e-' + Math.random().toString(36).slice(2, 10) + 'A1';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(method, p, token, body) {
  const r = await fetch(API + p, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
const login = async () => (await call('POST', '/auth/login', null, { username: NAME, password: PW })).body.token;
async function makeUser(name, extra = {}) {
  if (name) NAME = name;
  await db.connect();
  await User().deleteOne({ username: NAME });
  await User().create({ username: NAME, role: 'client', name: 'ZZ E2E Part3', email: 'zz-p3@example.test', phone: '01000000003', address: 'ZZ test',
    passwordHash: await need('bcryptjs').hash(PW, 10), ...extra });
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(90000);
test.afterAll(async () => { await db.connect(); await User().deleteMany({ username: { $in: NAMES } }); await db.disconnect(); });

test('3.2 a new email needs the current password', async () => {
  await makeUser(NAMES[0]);
  const t = await login();
  const base = { name: 'ZZ E2E Part3', phone: '01000000003', address: 'ZZ test' };
  expect((await call('PUT', '/me/profile', t, { ...base, email: 'zz-p3@example.test' })).status).toBe(200); // same email: no password needed
  const no = await call('PUT', '/me/profile', t, { ...base, email: 'zz-p3-new@example.test' });
  expect(no.status).toBe(400);
  expect(no.body.field).toBe('currentPassword');
  expect((await call('PUT', '/me/profile', t, { ...base, email: 'zz-p3-new@example.test', currentPassword: 'Wrong!pass1' })).status).toBe(400);
  const yes = await call('PUT', '/me/profile', t, { ...base, email: 'zz-p3-new@example.test', currentPassword: PW });
  expect(yes.status).toBe(200);
  expect(yes.body.email).toBe('zz-p3-new@example.test');
});

test('3.3 log out on all devices ends every login', async () => {
  await makeUser(NAMES[1]);
  const a = await login(), b = await login();
  expect((await call('GET', '/me/profile', b)).status).toBe(200);
  expect((await call('POST', '/me/logout-all', a)).status).toBe(200);
  expect((await call('GET', '/me/profile', a)).status).toBe(401);
  expect((await call('GET', '/me/profile', b)).status).toBe(401);
  expect((await call('GET', '/me/profile', await login())).status).toBe(200); // logging in again works
});

test('3.1 a removed account\'s login does not work for a new account with the same username', async () => {
  await makeUser(NAMES[2]);
  const old = await login();
  expect((await call('GET', '/me/profile', old)).status).toBe(200);
  await wait(1100);           // the new account is made in a later second than the old login
  await makeUser();           // removed, then made again with the same username
  await wait(16000);          // the server re-reads the account (15-second memory)
  expect((await call('GET', '/me/profile', old)).status).toBe(401);
  expect((await call('GET', '/me/profile', await login())).status).toBe(200);
});

test('3.4 a client on the starting login can only choose their own login', async () => {
  await makeUser(NAMES[3], { mustChangeLogin: true, fromContract: true });
  const t = await login();
  expect(t).toBeTruthy();
  const hajj = await call('GET', '/hajj/mine', t);
  expect(hajj.status).toBe(403);
  expect(hajj.body.mustChangeLogin).toBe(true);
  const first = await call('POST', '/me/first-login', t, { username: 'x', password: 'weak' }); // reaches the route: its own answer
  expect(first.status).toBe(400);
});

test('3.1 choosing as your login the username of a removed account does not revive its old logins', async () => {
  await makeUser(NAMES[4], { tokenVersion: 1 }); // same password version the other account has after choosing its login
  const old = await login();                                   // the removed account's login
  await db.connect(); await User().deleteOne({ username: NAMES[4] });
  await makeUser(NAMES[5], { mustChangeLogin: true, fromContract: true }); // an older account on its starting login...
  await User().updateOne({ username: NAMES[5] }, { $set: { createdAt: new Date(Date.now() - 864e5) } }, { timestamps: false });
  await wait(1100);
  const first = await call('POST', '/me/first-login', await login(), { username: NAMES[4], password: PW + 'x' }); // ...takes that username
  expect(first.status).toBe(200);
  expect((await call('GET', '/me/profile', old)).status).toBe(401);
  expect((await call('GET', '/me/profile', first.body.token)).status).toBe(200);
});

test('wrong current passwords sent all at once still stop after 5', async () => {
  await makeUser(NAMES[6]);
  const t = await login();
  const tries = await Promise.all(Array.from({ length: 12 }, () => call('PUT', '/me/password', t, { currentPassword: 'Wrong!pass1', newPassword: 'New!pass123' })));
  expect(tries.filter((r) => r.status === 400).length).toBeLessThanOrEqual(5);
  expect(tries.filter((r) => r.status === 429).length).toBeGreaterThanOrEqual(7);
});
