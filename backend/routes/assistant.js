// The public website's help chatbot (lib/assistant.js). No login: anyone on the site can ask.
//   GET  /api/assistant        → { on } (the site shows the button only when it is set up)
//   POST /api/assistant { messages: [{ role: 'user'|'assistant', text }] } → { reply }
const express = require('express');
const assistant = require('../lib/assistant');
const { rateLimit } = require('../lib/security');

const router = express.Router();
const { wrap } = require('../lib/http');

// One visitor (an address, or an IPv6 /64): 20 questions per 10 minutes and 10 a day; one IPv6 /48 (one person can
// have 65,536 /64s, a phone company gives many customers /64s of one /48): 50 a day; the whole site: AI_DAILY_MAX
// a day (the free quota), so using it up takes many separate networks, not a handful.
const perVisitor = rateLimit({ name: 'assistant', windowMs: 10 * 60 * 1000, max: 20, message: 'Too many questions. Please wait a few minutes, or contact us on WhatsApp.' });
const perVisitorDay = rateLimit({ name: 'assistant-day', windowMs: 24 * 60 * 60 * 1000, max: 10, message: 'You have asked many questions today. Please contact us on WhatsApp.' });
const perNetworkDay = rateLimit({ name: 'assistant-day-wide', windowMs: 24 * 60 * 60 * 1000, max: 50, wide: true, message: 'Many questions came from your network today. Please contact us on WhatsApp.' });
// The site's count for today (Cairo date) is in the shared counters: a restart doesn't start it again.
const counters = require('../lib/counters');
const DAY_MS = 24 * 60 * 60 * 1000;

router.get('/', (req, res) => res.json({ on: assistant.enabled() }));

router.post('/', perVisitor, perVisitorDay, perNetworkDay, wrap(async (req, res) => {
  if (!assistant.enabled()) return res.status(503).json({ error: 'The assistant is not available right now.' });
  const raw = req.body && req.body.messages;
  if (!Array.isArray(raw) || !raw.length) return res.status(400).json({ error: 'Write your question.' });
  // Only the last few turns, short texts, and the conversation must end with the visitor's question.
  const messages = raw.slice(-8)
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string' && m.text.trim())
    .map((m) => ({ role: m.role, text: m.text.trim().slice(0, 600) }));
  if (!messages.length || messages[messages.length - 1].role !== 'user') return res.status(400).json({ error: 'Write your question.' });

  const max = parseInt(process.env.AI_DAILY_MAX, 10) || 500;
  const key = 'ai:' + new Date().toLocaleDateString('en-CA');
  // taken before the call (questions sent at once can't pass the cap), given back when no answer came
  if ((await counters.add(key, 1, DAY_MS, max)) > max) {
    await counters.add(key, -1, DAY_MS);
    return res.status(429).json({ error: 'The assistant has answered many questions today. Please contact us on WhatsApp.' });
  }
  let reply;
  try {
    reply = await assistant.ask(messages);
  } catch (e) {
    await counters.add(key, -1, DAY_MS);
    if (!e.status) throw e;
    return res.status(e.status).json({ error: e.message });
  }
  res.json({ reply });
}));

module.exports = router;
