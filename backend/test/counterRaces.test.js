// Tries sent at the same moment can't get past the limits when the counters are in Redis (a stand-in here:
// each Redis step waits, so other requests run in between, as with a real Redis).
const test = require('node:test');
const assert = require('node:assert/strict');
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-for-unit-tests-only-0123456789';
const mongoose = require('mongoose');
mongoose.set('bufferCommands', false); // no database here: a lookup fails at once (500) instead of waiting
const bcrypt = require('bcryptjs');
const express = require('express');
const RedisMock = require('ioredis-mock');
const counters = require('../lib/counters');

function useRedis() {
  const r = new RedisMock();
  r.status = 'ready'; // the stand-in has no status (real ioredis: 'ready' once connected)
  // every Redis step takes 5 ms, like a trip over the network, so requests sent at once overlap
  const slow = new Proxy(r, { get(t, k) {
    const v = t[k];
    if (typeof v !== 'function') return v;
    return (...a) => { const out = v.apply(t, a); return out && typeof out.then === 'function' ? out.then((x) => new Promise((ok) => setTimeout(() => ok(x), 5))) : out; };
  } });
  counters._useClient(slow);
  return r;
}

test('20 logins sent at once for one username: only 5 passwords are checked', async () => {
  const r = useRedis();
  const app = express();
  app.use(express.json());
  app.use('/api/auth', require('../routes/auth'));
  const server = app.listen(0);
  try {
    const url = `http://127.0.0.1:${server.address().port}/api/auth/login`;
    const send = () => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'zz_race_user', password: 'wrong-password' }) }).then((x) => x.status);
    const got = await Promise.all(Array.from({ length: 20 }, send));
    assert.equal(got.filter((s) => s !== 429 && s !== 503).length, 5, 'statuses: ' + got.join(',')); // 503: busy, not checked
  } finally { server.close(); counters._useClient(null); r.disconnect(); }
});

test('the built-in Admin has the daily cap too; a network it logged in from still gets through', async () => {
  counters._useClient(null);
  process.env.BOOTSTRAP_ADMIN_USERNAME = 'zz_boot'; process.env.BOOTSTRAP_ADMIN_PASSWORD = 'Zz-Right-Pass-1!';
  const app = express();
  app.set('trust proxy', true); // the test picks its network with X-Forwarded-For
  app.use(express.json());
  app.use('/api/auth', require('../routes/auth'));
  const server = app.listen(0);
  const login = (ip, password) => fetch(`http://127.0.0.1:${server.address().port}/api/auth/login`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip }, body: JSON.stringify({ username: 'zz_boot', password }) }).then((r) => r.status);
  try {
    assert.equal(await login('198.51.100.30', 'Zz-Right-Pass-1!'), 200); // the Admin's own network: now known
    for (let i = 0; i < 1100; i++) await login('10.6.' + (i >> 8) + '.' + (i & 255), 'wrong');  // daily cap, both lists...
    for (let i = 0; i < 10000; i++) await require('../routes/auth').dayLimit.takeDayTry('zz_boot', '10.7.' + (i >> 8) + '.' + (i & 255));
    assert.equal(await login('10.8.0.1', 'wrong'), 429);               // ...full: a stranger's new network is refused
    assert.equal(await login('198.51.100.30', 'Zz-Right-Pass-1!'), 200); // the Admin's known network still logs in
  } finally {
    server.close(); counters._useClient(null);
    delete process.env.BOOTSTRAP_ADMIN_USERNAME; delete process.env.BOOTSTRAP_ADMIN_PASSWORD;
  }
});

test('after the daily limit a new network gets one try, even sent at once', async () => {
  const r = useRedis();
  const { dayLimit } = require('../routes/auth');
  const user = 'zz_race_day';
  for (let i = 0; i < dayLimit.DAY_MAX; i++) await dayLimit.noteDayFail(user, '203.0.113.' + (i % 10));
  const got = await Promise.all(Array.from({ length: 10 }, () => dayLimit.takeDayTry(user, '198.51.100.9')));
  assert.equal(got.filter((x) => x.ok).length, 1);
  counters._useClient(null); r.disconnect();
});

test('a capped network list: 20 new networks sent at once, only the cap gets in', async () => {
  const r = useRedis();
  const got = await Promise.all(Array.from({ length: 20 }, (_, i) => counters.addToSet('zz_race:set', '10.9.0.' + i, 60000, true, 5)));
  assert.equal(got.filter(Boolean).length, 5);
  assert.equal(Number(await r.scard('ff:zz_race:set')), 5);
  assert.ok(Number(await r.pttl('ff:zz_race:set')) > 0, 'expires by itself');
  counters._useClient(null); r.disconnect();
});

test('current password: 20 checks sent at once, only 5 are compared', async () => {
  const r = useRedis();
  const { currentPasswordOk } = require('../routes/me');
  const user = { username: 'zz_race_pw', passwordHash: bcrypt.hashSync('Right-password-1', 4) };
  const got = await Promise.all(Array.from({ length: 20 }, () => currentPasswordOk(user, 'wrong')));
  assert.equal(got.filter((x) => x === false).length, 5, 'results: ' + got.join(','));
  assert.equal(await currentPasswordOk(user, 'Right-password-1'), 'locked'); // locked now, even the right one
  counters._useClient(null); r.disconnect();
});
