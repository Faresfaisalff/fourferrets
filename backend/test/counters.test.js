// The try counters work the same in memory and in Redis (here a stand-in Redis: ioredis-mock).
const test = require('node:test');
const assert = require('node:assert/strict');
const RedisMock = require('ioredis-mock');
const counters = require('../lib/counters');

async function checks(where) {
  const k = 'zz_test:' + where + ':' + Date.now();
  assert.equal(await counters.add(k, 1, 60000), 1);
  assert.equal(await counters.add(k, 2, 60000), 3);
  assert.equal(await counters.get(k), 3);
  const ttl = await counters.ttlMs(k);
  assert.ok(ttl > 50000 && ttl <= 60000, 'keeps the first expiry: ' + ttl);
  await counters.del(k);
  assert.equal(await counters.get(k), 0);
  assert.equal(await counters.ttlMs(k), 0);

  await counters.lock(k + ':lock', 1000);
  assert.ok(await counters.ttlMs(k + ':lock') > 0);

  assert.equal(await counters.addToSet(k + ':set', '203.0.113.1', 60000), true);
  assert.equal(await counters.addToSet(k + ':set', '203.0.113.1', 60000), false); // already there
  assert.equal(await counters.inSet(k + ':set', '203.0.113.1'), true);
  await counters.removeFromSet(k + ':set', '203.0.113.1');
  assert.equal(await counters.inSet(k + ':set', '203.0.113.1'), false);

  await counters.addToSet(k + ':kept', 'a', 1000, true);
  await counters.touch(k + ':kept', 60000);
  assert.ok(await counters.ttlMs(k + ':kept') > 50000, 'touch keeps it longer');

  await counters.add(k + ':short', 1, 30);
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(await counters.get(k + ':short'), 0, 'expires by itself');
}

test('in memory', async () => {
  counters._useClient(null);
  assert.equal(counters.usingRedis(), false);
  await checks('mem');
});

test('in memory, filling it up never throws away a count that reached its limit', async () => {
  counters._useClient(null); // (also empties the memory)
  await counters.add('zz_test:limit', 50, 60000, 50);       // reached its limit: kept
  await counters.addToSet('zz_test:nets', '203.0.113.1', 60000, true);
  await counters.add('zz_test:plain', 3, 60000, 50);        // below it: may make room
  for (let i = 0; i < 200001; i++) await counters.add('zz_test:flood:' + i, 1, 60000);
  assert.equal(await counters.get('zz_test:limit'), 50);
  assert.equal(await counters.inSet('zz_test:nets', '203.0.113.1'), true);
  assert.equal(await counters.get('zz_test:plain'), 0);
  counters._useClient(null);
});

test('in memory, filling one kind of count (e.g. reset emails) leaves the other kinds alone', async () => {
  counters._useClient(null);
  await counters.add('zz_login:plain', 2, 60000, 5);
  for (let i = 0; i < 200001; i++) await counters.add('zz_reset:' + i, 3, 60000, 3); // kept: reached its limit
  assert.equal(await counters.get('zz_login:plain'), 2);
  assert.equal(await counters.add('zz_login:new', 1, 60000, 5), 1);
  assert.equal(await counters.add('zz_login:new', 1, 60000, 5), 2); // still counted (not "no room")
  counters._useClient(null);
});

test('in Redis', async () => {
  const r = new RedisMock();
  r.status = 'ready'; // the stand-in has no status (real ioredis: 'ready' once connected)
  counters._useClient(r);
  assert.equal(counters.usingRedis(), true);
  await checks('redis');
  assert.equal(await r.get('ff:zz_test:never'), null);
  await counters.add('zz_test:seen', 5, 60000);
  assert.equal(await r.get('ff:zz_test:seen'), '5'); // really kept in Redis, under the ff: prefix
  counters._useClient(null);
  r.disconnect();
});

test('tries sent at once each count (5th try reached once)', async () => {
  const r = new RedisMock();
  r.status = 'ready'; // the stand-in has no status (real ioredis: 'ready' once connected)
  counters._useClient(r);
  const k = 'zz_test:burst:' + Date.now();
  const got = await Promise.all(Array.from({ length: 10 }, () => counters.add(k, 1, 60000)));
  assert.deepEqual([...got].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.equal(await r.get('ff:' + k), '10');
  counters._useClient(null);
  r.disconnect();
});
