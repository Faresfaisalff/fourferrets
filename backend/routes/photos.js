// Profile photos. Everyone can add, change or remove their own photo (Account Settings).
// Customer service (the Admin, or employees with the "clients", "link" or "logins" power) can do it
// for a client. Photos are private: saved encrypted (lib/privateDocs.js) and sent only to the person
// themselves and to those employees. An employee's photo: the employee and the Admin.

const express = require('express');
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');
const { contractPermsFor } = require('../lib/permissions');
const docs = require('../lib/privateDocs');

const router = express.Router();
const { wrap } = require('../lib/http');
const AREA = 'profiles';
router.use(requireAuth);

// The account whose photo it is, if this person may see / change it. Sends the error itself.
async function targetOr403(req, res) {
  const username = String(req.params.username || '').toLowerCase();
  const user = await User.findOne({ username }).select('username role photo');
  if (!user) {
    // The built-in Admin has no saved account (it lives in the .env file), so no photo either.
    res.status(username === req.user.username ? 400 : 404).json({ error: username === req.user.username ? 'The built-in Admin account cannot have a photo.' : 'Account not found.' });
    return null;
  }
  if (user.username === req.user.username) return user;
  const p = await contractPermsFor(req.user);
  const ok = user.role === 'client' ? !!(p.admin || p.clients || p.link || p.logins) : !!p.admin;
  // the same answer as for an account that doesn't exist, so nobody can test which usernames are taken
  if (!ok) { res.status(404).json({ error: 'Account not found.' }); return null; }
  return user;
}

// GET /api/photos/:username → the photo (204 = no photo yet)
router.get('/:username', wrap(async (req, res) => {
  const user = await targetOr403(req, res); if (!user) return;
  if (!user.photo || !user.photo.file) return res.status(204).end();
  docs.send(res, AREA, user._id, user.photo);
}));

// PUT /api/photos/:username (one image in "file") → { at }
router.put('/:username', docs.singleFile, wrap(async (req, res) => {
  const user = await targetOr403(req, res); if (!user) return;
  const type = req.file && docs.sniff(req.file.buffer);
  if (!req.file) return res.status(400).json({ error: 'Choose a photo.' });
  if (!type || type.mime === 'application/pdf') return res.status(400).json({ error: 'Choose a photo (JPG, PNG or WEBP).' });
  const saved = await docs.save(AREA, user._id, req.file);
  if (saved.error) return res.status(400).json({ error: saved.error });
  const old = user.photo && user.photo.file;
  const at = new Date();
  await User.updateOne({ _id: user._id }, { $set: { photo: { file: saved.file, mime: saved.mime, at, by: req.user.username } } });
  if (old) docs.remove(AREA, user._id, old);
  res.json({ at });
}));

// DELETE /api/photos/:username
router.delete('/:username', wrap(async (req, res) => {
  const user = await targetOr403(req, res); if (!user) return;
  if (user.photo && user.photo.file) docs.remove(AREA, user._id, user.photo.file);
  await User.updateOne({ _id: user._id }, { $unset: { photo: 1 } });
  res.json({ ok: true });
}));

/** When an account is deleted: remove its photo folder too. */
async function removePhotosOf(userId) {
  const fs = require('fs'), path = require('path');
  await fs.promises.rm(path.join(docs.ROOT, AREA, String(userId)), { recursive: true, force: true }).catch(() => {});
}

module.exports = router;
module.exports.removePhotosOf = removePhotosOf;
