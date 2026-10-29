const mongoose = require('mongoose');
const encryptPlugin = require('../lib/encryptPlugin');

const UserSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    // Accounts made from a contract ("Create login") may have no email or address on file.
    email: { type: String, trim: true, required: function () { return !this.fromContract; } },
    phone: { type: String, trim: true, required: function () { return !this.fromContract; } },
    address: { type: String, trim: true, required: function () { return this.role === 'client' && !this.fromContract; } }, // employees have none
    fromContract: Boolean,
    emailFp: { type: String, index: true }, // keyed fingerprint of the (encrypted) email, for "forgot password"
    // Given a temporary username/password by staff: must choose their own at the next login.
    mustChangeLogin: Boolean,
    // 'staff' = an employee, created only by the Admin (POST /api/staff), with their own access
    // (lib/permissions.js). The old department names are still accepted until migrated at start-up.
    role: { type: String, enum: ['client', 'staff', 'admin', 'manager', 'support', 'hr', 'sales', 'collection', 'accounting'], default: 'client' },
    jobTitle: { type: String, trim: true }, // shown only, e.g. "Accountant" (no effect on access)
    // false = the Admin stopped this employee's account; they can't log in.
    isApproved: { type: Boolean, default: true },
    // "Forgot password": only a hash of the emailed token is kept, valid for one hour, used once.
    resetTokenHash: String,
    resetExpires: Date
  },
  { timestamps: true }
);

// Personal data is saved encrypted (lib/encryptPlugin.js). The username stays readable (it's the login).
UserSchema.plugin(encryptPlugin, { fields: ['name', 'email', 'phone', 'address'], fingerprints: [{ from: 'email', to: 'emailFp', kind: 'email' }] });

module.exports = mongoose.model('User', UserSchema);
