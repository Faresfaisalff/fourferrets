const express = require('express');
const Message = require('../models/Message');
const { requireAuth } = require('../middleware/auth');
const { requirePower } = require('../lib/permissions');
const { rateLimit } = require('../lib/security');

const router = express.Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

// The contact form is open to everyone: at most 10 messages per hour from one address (stops inbox flooding).
const contactLimit = rateLimit({ windowMs: 60 * 60 * 1000, max: 10, message: 'Too many messages from this network. Please try again later or call us.' });

// POST /api/messages - public contact form submission
router.post('/', contactLimit, wrap(async (req, res) => {
  const b = req.body || {};
  const name = str(b.name, 120), email = str(b.email, 200), phone = str(b.phone, 40), message = str(b.message, 4000);
  if (!name || !email || !message) {
    return res.status(400).json({ error: 'Name, email and message are required.' });
  }
  await Message.create({ name, email, phone, message });
  res.status(201).json({ ok: true });
}));

// GET /api/messages - staff-only inbox
router.get('/', requireAuth, requirePower('inbox'), wrap(async (req, res) => {
  const messages = await Message.find().sort({ createdAt: -1 }).limit(1000);
  res.json(messages);
}));

module.exports = router;
