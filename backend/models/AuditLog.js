const mongoose = require('mongoose');

// Security log: who did what, when, from where. Read by the Admin only (Staff tab → Security log).
// Never holds client data (names, phones, ID numbers): only usernames, contract numbers and counts.
// Kept for one year, then removed by MongoDB automatically.
const AuditLogSchema = new mongoose.Schema({
  at: { type: Date, default: Date.now, index: { expires: 60 * 60 * 24 * 365 } },
  action: { type: String, required: true },   // e.g. 'login.fail', 'staff.access', 'contracts.export'
  by: { type: String, trim: true },           // the username who did it ('' for someone not logged in)
  target: { type: String, trim: true },       // the username / contract / file it was about
  detail: { type: String, trim: true },       // a short note (counts, what changed)
  ip: { type: String, trim: true },
  net: { type: String, trim: true }          // the network (an IPv6 address by its /64): limits per network read it
});
AuditLogSchema.index({ action: 1, at: -1 });
AuditLogSchema.index({ action: 1, net: 1, at: -1 });

module.exports = mongoose.model('AuditLog', AuditLogSchema);
