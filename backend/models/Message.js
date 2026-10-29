const mongoose = require('mongoose');
const encryptPlugin = require('../lib/encryptPlugin');

const MessageSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true },
    phone: { type: String, trim: true },
    message: { type: String, required: true, trim: true }
  },
  { timestamps: true }
);

// Personal data is saved encrypted (lib/encryptPlugin.js).
MessageSchema.plugin(encryptPlugin, { fields: ['name', 'email', 'phone', 'message'] });

module.exports = mongoose.model('Message', MessageSchema);
