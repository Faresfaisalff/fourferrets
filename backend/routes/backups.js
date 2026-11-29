// Database backups (Admin only): list them, make one now, download one.
const express = require('express');
const { requirePower } = require('../lib/permissions');
const path = require('path');
const { requireAuth, requireRole } = require('../middleware/auth');
const { DIR, NAME_RX, listBackups, runBackup } = require('../lib/backup');

const router = express.Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
router.use(requireAuth, requirePower('backups'));

router.get('/', (req, res) => res.json({ backups: listBackups(), everyDays: 7, keep: 8 }));

router.post('/', wrap(async (req, res) => {
  const r = await runBackup();
  require('../lib/audit').audit(req, 'backup.create', { target: r.file });
  res.status(201).json({ ...r, backups: listBackups() });
}));

router.get('/:file', (req, res) => {
  const file = path.basename(req.params.file);
  if (!NAME_RX.test(file) || !listBackups().some((b) => b.file === file)) return res.status(404).json({ error: 'Backup not found.' });
  res.setHeader('Cache-Control', 'private, no-store');
  require('../lib/audit').audit(req, 'backup.download', { target: file });
  res.download(path.join(DIR, file), file);
});

module.exports = router;
