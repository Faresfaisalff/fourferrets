// The chatbot never sends phone, ID or passport numbers or emails to the AI service (made-up values).
const test = require('node:test');
const assert = require('node:assert/strict');
const { redact } = require('../lib/assistant');

test('phone, ID and passport numbers are removed', () => {
  assert.equal(redact('call me 01012345678'), 'call me [number removed]');
  assert.equal(redact('رقمي ٠١٠١٢٣٤٥٦٧٨'), 'رقمي [number removed]');
  assert.equal(redact('+20 101 234 5678 please'), '[number removed] please');
  assert.equal(redact('my ID is 29001011234567'), 'my ID is [number removed]');
  assert.equal(redact('passport A12345678'), 'passport A[number removed]');
});

test('emails are removed', () => {
  assert.equal(redact('write to zz.test@example.com'), 'write to [email removed]');
});

test('dates, prices and small numbers stay', () => {
  assert.equal(redact('trips on 2026-12-01 or 15/1/2027?'), 'trips on 2026-12-01 or 15/1/2027?');
  assert.equal(redact('رحلة ٢٠٢٧-٠١-١٥'), 'رحلة ٢٠٢٧-٠١-١٥');
  assert.equal(redact('9 nights for 4 people, budget 45000'), '9 nights for 4 people, budget 45000');
});
