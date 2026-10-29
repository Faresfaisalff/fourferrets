const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { getLists, setList, resetList } = require('../lib/dropdowns');

const router = express.Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// GET /api/lists - every dropdown's options (labels only; used by the forms, also the public Hajj form).
router.get('/', wrap(async (req, res) => {
  res.json(await getLists());
}));

// PUT /api/lists/:key { options: [{ value, en, ar, hidden }] } - Admin only.
router.put('/:key', requireAuth, requireRole('admin'), wrap(async (req, res) => {
  const out = await setList(req.params.key, (req.body || {}).options, req.user.username);
  if (out.error) return res.status(400).json({ error: out.error });
  res.json(out);
}));

// DELETE /api/lists/:key - Admin: back to the original options.
router.delete('/:key', requireAuth, requireRole('admin'), wrap(async (req, res) => {
  const out = await resetList(req.params.key, req.user.username);
  if (out.error) return res.status(400).json({ error: out.error });
  res.json(out);
}));

module.exports = router;
