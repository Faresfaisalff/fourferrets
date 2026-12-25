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

test('below the limit nobody is locked', async () => {
  await noteDayFail('zz_test_other', '203.0.113.9');
  assert.equal(await dayLocked('zz_test_other', '203.0.113.9'), false);
});
