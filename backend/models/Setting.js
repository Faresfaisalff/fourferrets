const mongoose = require('mongoose');

// Small key/value store for site settings the Admin controls (e.g. booking extra prices).
const SettingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    value: { type: mongoose.Schema.Types.Mixed },
    updatedBy: String
  },
  { timestamps: true }
);

module.exports = mongoose.model('Setting', SettingSchema);
