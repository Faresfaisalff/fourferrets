// The guard that keeps database command words ($ne, $gt...) out of request data.
const test = require('node:test');
const assert = require('node:assert');
const { hasOperatorKey, noOperatorKeys } = require('../lib/security');

test('database command words are found at any depth, normal data passes', () => {
  assert.equal(hasOperatorKey({ username: { $ne: null } }), true);
  assert.equal(hasOperatorKey({ a: [{ b: { $gt: '' } }] }), true);
  assert.equal(hasOperatorKey({ username: 'zz_demo', price: 10, tags: ['a', 'b'], client: { name: 'x' } }), false);
  assert.equal(hasOperatorKey('text with $ sign'), false);
  assert.equal(hasOperatorKey(null), false);
});

test('a request carrying one is refused before any handler runs', () => {
  let status = 0, called = false;
  const res = { status(s) { status = s; return { json() {} }; } };
  noOperatorKeys({ body: {}, query: { status: { $ne: 'x' } } }, res, () => { called = true; });
  assert.equal(status, 400); assert.equal(called, false);
  noOperatorKeys({ body: { name: 'Demo' }, query: { q: 'a' } }, res, () => { called = true; });
  assert.equal(called, true);
});
