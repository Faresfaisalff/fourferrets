const express = require('express');
const Message = require('../models/Message');
const { requireAuth, requireRole } = require('../middleware/auth');
const { requirePower } = require('../lib/permissions');

const router = express.Router();

// POST /api/messages - public contact form submission
router.post('/', async (req, res) => {
  const { name, email, phone, message } = req.body;
  if (!name || !email || !message) {
    return res.status(400).json({ error: 'Name, email and message are required.' });
  }
  const msg = await Message.create({ name, email, phone, message });
  res.status(201).json(msg);
});

// GET /api/messages - staff-only inbox
router.get('/', requireAuth, requirePower('inbox'), async (req, res) => {
  const messages = await Message.find().sort({ createdAt: -1 });
  res.json(messages);
});

module.exports = router;
