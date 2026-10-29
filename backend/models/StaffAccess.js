const mongoose = require('mongoose');

// What ONE employee may do (set by the Admin in the Staff tab). Keyed by username so it also
// works for the built-in Customer Service login from .env, which has no user record.
// The shape is cleaned by lib/permissions.js (normalize).
const StaffAccessSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    access: { type: mongoose.Schema.Types.Mixed, default: {} },
    updatedBy: String
  },
  { timestamps: true }
);

module.exports = mongoose.model('StaffAccess', StaffAccessSchema);
