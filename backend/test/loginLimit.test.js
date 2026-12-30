// The daily wrong-password limit locks the guessing networks, never the real person's network.
const test = require('node:test');
const assert = require('node:assert/strict');
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-for-unit-tests-only-0123456789';
const { dayLocked, noteDayFail, DAY_MAX } = require('../routes/auth').dayLimit;

test('after the daily limit only the networks that guessed are locked', async () => {
  const user = 'zz_test_user';
  for (let i = 0; i < DAY_MAX; i++) await noteDayFail(user, i % 2 ? '203.0.113.1' : '203.0.113.2');
  assert.equal(await dayLocked(user, '203.0.113.1'), true);
  assert.equal(await dayLocked(user, '203.0.113.2'), true);
  assert.equal(await dayLocked(user, '198.51.100.7'), false); // the real person's own network
});

test('a full list of guessing networks never locks out a network that is not on it', async () => {
  const { takeDayTry } = require('../routes/auth').dayLimit;
  const user = 'zz_test_full';
  for (let i = 0; i < 1000; i++) await noteDayFail(user, '10.' + (i >> 8) + '.' + (i & 255) + '.1'); // the list is full
  assert.equal((await takeDayTry(user, '198.51.100.7')).ok, true);  // the real person's own network
  assert.equal((await takeDayTry(user, '198.51.100.7')).ok, false); // ...one try today, like a listed network
  assert.equal((await takeDayTry(user, '10.0.5.1')).ok, false);     // a network that guessed
});

test('made-up usernames filling the memory never switch off a real account\'s daily cap', async () => {
  const { takeDayTry } = require('../routes/auth').dayLimit;
  const user = 'zz_test_flooded';
  for (let i = 0; i < 1000; i++) await noteDayFail(user, '10.1.' + (i >> 8) + '.' + (i & 255)); // the list is full
  // the attack from the scan: 100 made-up usernames, each with a full list of 1000 networks, then 1000 other
  // networks each try every one of them (100,000 extra-network entries)
  const net = (a, i) => a + '.' + (i >> 8) + '.' + (i & 255) + '.1';
  for (let u = 0; u < 100; u++) {
    for (let i = 0; i < 1000; i++) await takeDayTry('zz_fake_' + u, net(20, i));
    for (let i = 0; i < 1000; i++) await takeDayTry('zz_fake_' + u, net(30, i));
  }
  assert.equal((await takeDayTry(user, '198.51.100.8')).ok, true);  // a new network: one try
  assert.equal((await takeDayTry(user, '198.51.100.8')).ok, false); // ...and only one
});

test('past 11,000 guessing networks in one day, every new network is refused', async () => {
  const { takeDayTry } = require('../routes/auth').dayLimit;
  const user = 'zz_test_huge';
  for (let i = 0; i < 11000; i++) await takeDayTry(user, '10.2.' + (i >> 8) + '.' + (i & 255));
  assert.equal((await takeDayTry(user, '198.51.100.9')).ok, false);
});

test('past the first list, one IPv6 /48 counts as one network (one person can\'t lock the account out)', async () => {
  const { takeDayTry } = require('../routes/auth').dayLimit;
  const { netOf } = require('../lib/security');
  const user = 'zz_test_v6';
  for (let i = 0; i < 1000; i++) await noteDayFail(user, '10.3.' + (i >> 8) + '.' + (i & 255)); // the list is full
  const got = [];
  for (let i = 0; i < 12000; i++) got.push((await takeDayTry(user, netOf('2001:db8:aa:' + i.toString(16) + '::1'))).ok);
  assert.equal(got.filter(Boolean).length, 1); // the whole /48: one try
  assert.equal((await takeDayTry(user, netOf('2001:db8:bb:1::1'))).ok, true); // another /48: its own try
});

test('under the heaviest attack, a network the account logged in from still gets through', async () => {
  const { takeDayTry } = require('../routes/auth').dayLimit;
  const counters = require('../lib/counters');
  const user = 'zz_test_known';
  await counters.addToSet('kn:' + user, '10.5.0.5', 60000, true, 20); // (what a right password does); it also guesses below
  for (let i = 0; i < 11001; i++) await takeDayTry(user, '10.5.' + (i >> 8) + '.' + (i & 255)); // both lists full
  assert.equal((await takeDayTry(user, '198.51.100.21')).ok, false); // a stranger's new network: refused
  assert.equal((await takeDayTry(user, '10.5.0.5')).ok, true);  // the real person's known network
  assert.equal((await takeDayTry(user, '10.5.0.5')).ok, true);  // ...every time (its 5-tries limit still holds)
  assert.equal(await dayLocked(user, '10.5.0.5'), false);        // ...and never day-locked, after a wrong try too
  for (let i = 0; i < 8; i++) assert.equal((await takeDayTry(user, '10.5.0.5')).ok, true); // 10 tries today in all
  assert.equal((await takeDayTry(user, '10.5.0.5')).ok, false);  // ...then not even a known network can keep guessing
});

test('below the limit nobody is locked', async () => {
  await noteDayFail('zz_test_other', '203.0.113.9');
  assert.equal(await dayLocked('zz_test_other', '203.0.113.9'), false);
});
