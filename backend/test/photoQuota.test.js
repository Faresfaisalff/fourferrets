// A client's profile photo counts toward its network's daily upload allowance, like papers (the database, the
// login check and the file saving are replaced here, so nothing is written).
const test = require('node:test');
const assert = require('node:assert/strict');

const express = require('express');

const authPath = require.resolve('../middleware/auth');
require.cache[authPath] = { id: authPath, filename: authPath, loaded: true,
  exports: { requireAuth: (req, res, next) => { req.user = { username: 'zz_photo', role: 'client' }; next(); } } };
const User = require('../models/User');
User.findOne = () => ({ select: async () => ({ _id: 'zz_photo_id', username: 'zz_photo', role: 'client' }) });
User.updateOne = async () => ({});
for (const m of ['HajjApplication', 'Reservation']) require('../models/' + m).aggregate = async () => [];
const docs = require('../lib/privateDocs');
let saves = 0;
docs.save = async () => { saves++; return { file: 'zz.png', mime: 'image/png' }; };
docs.remove = async () => {};
const counters = require('../lib/counters');

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(2000)]);

test('a photo past the network\'s daily allowance is refused; one within it is saved and counted', async () => {
  counters._useClient(null);
  const app = express();
  app.set('trust proxy', false);
  app.use('/api/photos', require('../routes/photos'));
  const server = app.listen(0);
  const send = () => { const fd = new FormData(); fd.append('file', new Blob([PNG], { type: 'image/png' }), 'p.png');
    return fetch(`http://127.0.0.1:${server.address().port}/api/photos/zz_photo`, { method: 'PUT', body: fd }).then((r) => r.status); };
  try {
    const key = 'nb:127.0.0.1';
    assert.equal(await send(), 200);
    assert.equal(await counters.get(key), PNG.length, 'counted toward the network\'s day');
    await counters.add(key, 600 * 1024 * 1024, 864e5); // the network's day is used up
    const before = saves;
    assert.equal(await send(), 400);
    assert.equal(saves, before, 'nothing saved');
  } finally { server.close(); counters._useClient(null); }
});


