const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { SECTIONS, EXTRAS, contractPermsFor } = require('../lib/permissions');

const router = express.Router();
router.use(requireAuth);
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// GET /api/permissions/me - what the logged-in user may do (any account).
router.get('/me', wrap(async (req, res) => {
  const perms = await contractPermsFor(req.user);
  res.json({ contracts: perms });
}));

// GET /api/permissions/options - the sections and powers for the access editor (Admin only).
router.get('/options', requireRole('admin'), (req, res) => {
  res.json({ sections: SECTIONS, extras: EXTRAS });
});

module.exports = router;
