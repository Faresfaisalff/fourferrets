const mongoose = require('mongoose');
const encryptPlugin = require('../lib/encryptPlugin');

// Someone with a website account asks for a new contract: how many people, the hotels' stars, cash or
// installments, and how many years. Customer Service calls them back and marks the request.
const ContractRequestSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, index: true },
    name: String,   // copied from the account when sent, so the list reads without another lookup
    phone: String,
    email: String,
    persons: { type: Number, required: true, min: 1, max: 20 },
    stars: { type: Number, required: true, enum: [3, 4, 5] },
    payment: { type: String, required: true, enum: ['cash', 'installments'] },
    years: { type: Number, required: true, min: 1, max: 3 },
    status: { type: String, enum: ['new', 'contacted', 'done', 'declined'], default: 'new', index: true },
    handledBy: String,
    handledAt: Date
  },
  { timestamps: true }
);

// Personal data is saved encrypted (lib/encryptPlugin.js).
ContractRequestSchema.plugin(encryptPlugin, { fields: ['name', 'phone', 'email'] });

module.exports = mongoose.model('ContractRequest', ContractRequestSchema);
