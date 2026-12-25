// The public website's help chatbot (lib/assistant.js). No login: anyone on the site can ask.
//   GET  /api/assistant        → { on } (the site shows the button only when it is set up)
//   POST /api/assistant { messages: [{ role: 'user'|'assistant', text }] } → { reply }
const express = require('express');
const assistant = require('../lib/assistant');
const { rateLimit } = require('../lib/security');

const router = express.Router();
const { wrap } = require('../lib/http');

// One visitor: 20 questions per 10 minutes. The whole site: AI_DAILY_MAX per day (the free quota).
const perVisitor = rateLimit({ name: 'assistant', windowMs: 10 * 60 * 1000, max: 20, message: 'Too many questions. Please wait a few minutes, or contact us on WhatsApp.' });
// And 30 a day, so one visitor can't use up the whole site's daily quota.
const perVisitorDay = rateLimit({ name: 'assistant-day', windowMs: 24 * 60 * 60 * 1000, max: 30, message: 'You have asked many questions today. Please contact us on WhatsApp.' });
// shortcut: kept in memory, so a server restart starts the day's count again. Fine for the one
// server process this site runs; with several processes the free provider's own limit still applies.
const day = { date: '', n: 0 };

router.get('/', (req, res) => res.json({ on: assistant.enabled() }));

router.post('/', perVisitor, perVisitorDay, wrap(async (req, res) => {
  if (!assistant.enabled()) return res.status(503).json({ error: 'The assistant is not available right now.' });
  const raw = req.body && req.body.messages;
  if (!Array.isArray(raw) || !raw.length) return res.status(400).json({ error: 'Write your question.' });
  // Only the last few turns, short texts, and the conversation must end with the visitor's question.
  const messages = raw.slice(-8)
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string' && m.text.trim())
    .map((m) => ({ role: m.role, text: m.text.trim().slice(0, 600) }));
  if (!messages.length || messages[messages.length - 1].role !== 'user') return res.status(400).json({ error: 'Write your question.' });

  const today = new Date().toLocaleDateString('en-CA');
  if (day.date !== today) { day.date = today; day.n = 0; }
  if (day.n >= (parseInt(process.env.AI_DAILY_MAX, 10) || 500)) {
    return res.status(429).json({ error: 'The assistant has answered many questions today. Please contact us on WhatsApp.' });
  }
  day.n++;
  try {
    res.json({ reply: await assistant.ask(messages) });
  } catch (e) {
    if (!e.status) throw e;
    res.status(e.status).json({ error: e.message });
  }
}));

module.exports = router;
