// Writes one line to the security log (models/AuditLog.js). Never waits for it and never fails the
// request: a log problem is only printed. Pass usernames, contract numbers and counts, never client data.

const cut = (v, max) => String(v == null ? '' : v).replace(/[\r\n]+/g, ' ').slice(0, max);

function audit(req, action, { target, detail, by } = {}) {
  try {
    const AuditLog = require('../models/AuditLog');
    AuditLog.create({
      action: cut(action, 60),
      by: cut(by !== undefined ? by : (req && req.user && req.user.username) || '', 60),
      target: cut(target, 120),
      detail: cut(detail, 300),
      ip: cut(req && req.ip, 60),
      net: req && req.ip ? cut(require('./security').netOf(req.ip), 60) : undefined
    }).catch((e) => console.error('Security log not written:', e.message));
  } catch (e) { console.error('Security log not written:', e.message); }
}

module.exports = { audit };
