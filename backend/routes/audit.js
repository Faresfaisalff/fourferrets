// Security log (Admin only): failed logins, password changes, access changes, exports, backups.
const express = require('express');
const AuditLog = require('../models/AuditLog');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();
const { wrap } = require('../lib/http');

router.use(requireAuth, requireRole('admin'));

// GET /api/audit?kind=login|password|staff|data → the newest 300 lines (optionally one kind)
const KINDS = { login: /^login\./, password: /^(password\.|staff\.password|client\.newPassword|account\.)/, staff: /^staff\./, data: /^(contracts?\.|backup\.|client\.|payment\.|hajj\.|collection\.|booking\.)/ };
router.get('/', wrap(async (req, res) => {
  const kind = KINDS[String(req.query.kind || '')];
  const rows = await AuditLog.find(kind ? { action: kind } : {}).sort({ at: -1 }).limit(300).lean();
  res.json(rows.map((r) => ({ at: r.at, action: r.action, by: r.by || '', target: r.target || '', detail: r.detail || '', ip: r.ip || '' })));
}));

module.exports = router;
module.exports.KINDS = KINDS;
