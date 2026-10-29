const mongoose = require('mongoose');
const encryptPlugin = require('../lib/encryptPlugin');

const TripSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, lowercase: true, trim: true, index: true },
    destination: { type: String, required: true, trim: true },
    notes: { type: String, trim: true },
    start: { type: String, required: true }, // "YYYY-MM-DD"
    end: { type: String, required: true }
  },
  { timestamps: true }
);

// Personal data is saved encrypted (lib/encryptPlugin.js).
TripSchema.plugin(encryptPlugin, { fields: ['notes'] });

module.exports = mongoose.model('Trip', TripSchema);
