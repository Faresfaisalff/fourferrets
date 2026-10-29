const express = require('express');
const ChatMessage = require('../models/ChatMessage');
const User = require('../models/User');
const { requireAuth, requireRole } = require('../middleware/auth');
const { requirePower } = require('../lib/permissions');

const router = express.Router();
// Errors in async routes go to the error handler (a JSON answer) instead of stopping the server.
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Customer Service handles the chats day-to-day; Admin can also view them
// for oversight. Managers are not included — this isn't their job.
// Answering client conversations: the Admin and employees with the "chat" power.
router.use(requireAuth, requirePower('chat'));

// GET /api/chat - one row per client who has an active conversation,
// newest activity first.
router.get('/', wrap(async (req, res) => {
  const messages = await ChatMessage.find().sort({ createdAt: -1 });

  const latestByClient = new Map();
  for (const m of messages) {
    if (!latestByClient.has(m.clientUsername)) {
      latestByClient.set(m.clientUsername, m);
    }
  }

  const usernames = [...latestByClient.keys()];
  const users = await User.find({ username: { $in: usernames } }).select('username name');
  const nameByUsername = Object.fromEntries(users.map(u => [u.username, u.name]));

  const conversations = usernames
    .map(u => {
      const last = latestByClient.get(u);
      return {
        username: u,
        clientName: nameByUsername[u] || u,
        lastText: last.text,
        lastSender: last.sender,
        lastAt: last.createdAt
      };
    })
    .sort((a, b) => new Date(b.lastAt) - new Date(a.lastAt));

  res.json(conversations);
}));

// GET /api/chat/:username - full message thread with one client
router.get('/:username', wrap(async (req, res) => {
  const username = req.params.username.toLowerCase();
  const messages = await ChatMessage.find({ clientUsername: username }).sort({ createdAt: 1 });
  res.json(messages);
}));

// POST /api/chat/:username - Customer Service/Admin replies to a client
router.post('/:username', wrap(async (req, res) => {
  const username = req.params.username.toLowerCase();
  const text = typeof (req.body && req.body.text) === 'string' ? req.body.text.trim().slice(0, 4000) : '';
  if (!text) return res.status(400).json({ error: 'Message text is required.' });

  const client = await User.findOne({ username, role: 'client' });
  if (!client) return res.status(404).json({ error: 'Client not found.' });

  const message = await ChatMessage.create({
    clientUsername: username,
    sender: 'support',
    senderName: req.user.name || 'Customer Service',
    text
  });
  notify({ username }, 'chat', { id: message._id, text: message.text });
  res.status(201).json(message);
}));

// Phone notifications to the client (never hold up or break the answer).
const notify = (...a) => { require('../lib/push').notifyClient(...a); };

module.exports = router;
