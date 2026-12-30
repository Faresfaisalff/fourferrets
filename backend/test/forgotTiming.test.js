// "Forgot password" answers the same, and at once, whether or not an account uses the email: the email is sent
// after the answer, so a slow or failed send can't show who has an account (mail and database replaced here).
const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-for-unit-tests-only-0123456789';

let sent = 0, failSend = false;
const mailPath = require.resolve('../lib/mailer');
require.cache[mailPath] = { id: mailPath, filename: mailPath, loaded: true, exports: {
  isConfigured: () => true, siteUrl: () => 'https://example.test',
  sendMail: async () => { await new Promise((r) => setTimeout(r, 400)); if (failSend) throw new Error('smtp down'); sent++; } } };
const User = require('../models/User');
User.fingerprintOf = () => null;
User.find = (q) => ({ limit: async () => (q.$or[0].email.test('zz.has.account@example.test') ? [{ name: 'ZZ', username: 'zz_has', email: 'zz.has.account@example.test', save: async () => {} }] : []) });
const counters = require('../lib/counters');

test('the same quick answer for an address with an account, without one, and when sending fails', async () => {
  counters._useClient(null);
  const app = express();
  app.use(express.json());
  app.use('/api/auth', require('../routes/auth'));
  const server = app.listen(0);
  const ask = async (email) => {
    const t0 = Date.now();
    const r = await fetch(`http://127.0.0.1:${server.address().port}/api/auth/forgot`, { method: 'POST',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) });
    return { status: r.status, body: await r.text(), ms: Date.now() - t0 };
  };
  try {
    const none = await ask('zz.nobody@example.test');
    const has = await ask('zz.has.account@example.test');
    await new Promise((r) => setTimeout(r, 600)); // that email has gone
    assert.equal(sent, 1);
    failSend = true;
    const broken = await ask('zz.has.account@example.test');
    for (const r of [has, broken]) { assert.equal(r.status, none.status); assert.equal(r.body, none.body); }
    assert.ok(has.ms < 300 && broken.ms < 300, 'answered before the 400 ms send: ' + has.ms + ' / ' + broken.ms);
    await new Promise((r) => setTimeout(r, 600));
    assert.equal(sent, 1); // the failed send was only logged
  } finally { server.close(); counters._useClient(null); }
});
