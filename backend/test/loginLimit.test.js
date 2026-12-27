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

test('below the limit nobody is locked', async () => {
  await noteDayFail('zz_test_other', '203.0.113.9');
  assert.equal(await dayLocked('zz_test_other', '203.0.113.9'), false);
});
