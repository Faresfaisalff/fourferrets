// The chatbot's daily quota for the whole site: kept in the shared counters, and a failed answer gives its
// question back (no real AI service is called: lib/assistant is replaced here).
const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const assistant = require('../lib/assistant');
const { netOf, wideNet } = require('../lib/security');
const counters = require('../lib/counters');

test('an IPv6 address counts by its /48 for the chatbot limits', () => {
  assert.equal(wideNet(netOf('2001:db8:aa:1::5')), wideNet(netOf('2001:db8:aa:ffff::9')));
  assert.notEqual(wideNet(netOf('2001:db8:aa:1::5')), wideNet(netOf('2001:db8:bb:1::5')));
  assert.equal(wideNet(netOf('203.0.113.7')), '203.0.113.7');
});

test('the daily quota holds, and a failed answer does not use it up', async () => {
  counters._useClient(null);
  process.env.AI_DAILY_MAX = '3';
  const was = { enabled: assistant.enabled, ask: assistant.ask };
  let fail = false;
  assistant.enabled = () => true;
  assistant.ask = async () => { if (fail) { const e = new Error('busy'); e.status = 503; throw e; } return 'ok'; };
  const app = express();
  app.use(express.json());
  app.use('/api/assistant', require('../routes/assistant'));
  const server = app.listen(0);
  try {
    const ask = () => fetch(`http://127.0.0.1:${server.address().port}/api/assistant`, { method: 'POST',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: [{ role: 'user', text: 'hi' }] }) }).then((r) => r.status);
    fail = true;
    assert.equal(await ask(), 503);                  // no answer: not counted
    fail = false;
    const got = await Promise.all([ask(), ask(), ask(), ask(), ask()]); // sent at once
    assert.equal(got.filter((s) => s === 200).length, 3);
    assert.equal(got.filter((s) => s === 429).length, 2);
  } finally {
    server.close(); Object.assign(assistant, was); delete process.env.AI_DAILY_MAX; counters._useClient(null);
  }
});
