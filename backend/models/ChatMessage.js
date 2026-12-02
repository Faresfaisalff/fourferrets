const mongoose = require('mongoose');
const encryptPlugin = require('../lib/encryptPlugin');

const ChatMessageSchema = new mongoose.Schema(
  {
    clientUsername: { type: String, required: true, lowercase: true, trim: true, index: true },
    sender: { type: String, enum: ['client', 'support'], required: true },
    senderName: { type: String, required: true, trim: true },
    text: { type: String, required: true, trim: true }
  },
  { timestamps: true }
);

// Each client's newest message first (the staff chat list and the alert counter).
ChatMessageSchema.index({ clientUsername: 1, createdAt: -1 });

// Personal data is saved encrypted (lib/encryptPlugin.js).
ChatMessageSchema.plugin(encryptPlugin, { fields: ['text', 'senderName'] });

module.exports = mongoose.model('ChatMessage', ChatMessageSchema);
