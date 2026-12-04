// Requests for a new contract, sent from the client area by anyone with a website account.
//  POST   /api/contract-requests            the client sends one { persons, stars, payment, years }
//  GET    /api/contract-requests/mine       the client's own requests (newest first)
//  DELETE /api/contract-requests/mine/:id   the client withdraws one we haven't called about yet
//  GET    /api/contract-requests            staff with the Inbox power: ?status=new|contacted|done|declined
//  GET    /api/contract-requests/counts     staff with the Inbox power: how many in each status
//  PATCH  /api/contract-requests/:id        staff mark it { status: 'contacted' | 'done' | 'declined' | 'new' }
const express = require('express');
const mongoose = require('mongoose');
const { requireAuth, requireRole } = require('../middleware/auth');
const { requirePower } = require('../lib/permissions');
const { rateLimit } = require('../lib/security');
const ContractRequest = require('../models/ContractRequest');
const User = require('../models/User');

const router = express.Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const OPEN = ['new', 'contacted'];
const MAX_OPEN = 3;
// What the client sees of their own request (no staff names).
const mine = (r) => ({ _id: r._id, persons: r.persons, stars: r.stars, payment: r.payment, years: r.years, status: r.status, createdAt: r.createdAt });

const sendLimit = rateLimit({ windowMs: 60 * 60 * 1000, max: 10, message: 'Too many requests. Please try again later or call us.' });

router.post('/', sendLimit, requireAuth, requireRole('client'), wrap(async (req, res) => {
  const b = req.body || {};
  const persons = Number(b.persons), stars = Number(b.stars), years = Number(b.years);
  if (!(Number.isInteger(persons) && persons >= 1 && persons <= 20)) return res.status(400).json({ error: 'Number of people: from 1 to 20.', field: 'persons' });
  if (![3, 4, 5].includes(stars)) return res.status(400).json({ error: 'Choose the hotels\' stars.', field: 'stars' });
  if (!['cash', 'installments'].includes(b.payment)) return res.status(400).json({ error: 'Choose cash or installments.', field: 'payment' });
  if (!(Number.isInteger(years) && years >= 1 && years <= 3)) return res.status(400).json({ error: 'Years of the contract: from 1 to 3.', field: 'years' });
  const u = await User.findOne({ username: req.user.username, role: 'client' }).lean();
  if (!u) return res.status(404).json({ error: 'Account not found.' });
  const open = await ContractRequest.countDocuments({ username: u.username, status: { $in: OPEN } });
  if (open >= MAX_OPEN) return res.status(409).json({ error: 'You already have requests we haven\'t finished. We will call you soon.' });
  const r = await ContractRequest.create({ username: u.username, name: u.name, phone: u.phone, email: u.email, persons, stars, payment: b.payment, years });
  // Tell Customer Service (the Admin, and those with the Inbox power) on their phones. No personal data in the notification.
  require('../lib/push').sendToStaff((p) => p.admin || p.inbox, (lang) => ({
    title: lang === 'en' ? 'New contract request' : 'طلب عقد جديد',
    body: lang === 'en' ? `${persons} people · ${stars}-star hotels · ${b.payment === 'cash' ? 'cash' : 'installments'} · ${years} years`
      : `${persons} أفراد · فنادق ${stars} نجوم · ${b.payment === 'cash' ? 'كاش' : 'تقسيط'} · ${years} سنوات`,
    tag: 'creq-' + r._id, url: './staff/#/inbox/requests'
  })).catch(() => {});
  res.status(201).json(mine(r));
}));

router.get('/mine', requireAuth, requireRole('client'), wrap(async (req, res) => {
  const list = await ContractRequest.find({ username: req.user.username }).sort({ createdAt: -1 }).limit(20).lean();
  res.json(list.map(mine));
}));

router.delete('/mine/:id', requireAuth, requireRole('client'), wrap(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Request not found.' });
  const r = await ContractRequest.findOneAndDelete({ _id: req.params.id, username: req.user.username, status: 'new' });
  if (!r) return res.status(409).json({ error: 'We already started on this request. Call us to change it.' });
  res.json({ ok: true });
}));

router.get('/counts', requireAuth, requirePower('inbox'), wrap(async (req, res) => {
  const rows = await ContractRequest.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]);
  const out = { new: 0, contacted: 0, done: 0, declined: 0 };
  rows.forEach((r) => { if (r._id in out) out[r._id] = r.n; });
  out.all = out.new + out.contacted + out.done + out.declined;
  res.json(out);
}));

router.get('/', requireAuth, requirePower('inbox'), wrap(async (req, res) => {
  const filter = ['new', 'contacted', 'done', 'declined'].includes(req.query.status) ? { status: req.query.status } : {};
  res.json(await ContractRequest.find(filter).sort({ createdAt: -1 }).limit(500));
}));

router.patch('/:id', requireAuth, requirePower('inbox'), wrap(async (req, res) => {
  const status = req.body && req.body.status;
  if (!['new', 'contacted', 'done', 'declined'].includes(status)) return res.status(400).json({ error: 'Choose a status.' });
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Request not found.' });
  const r = await ContractRequest.findByIdAndUpdate(req.params.id,
    status === 'new' ? { $set: { status }, $unset: { handledBy: 1, handledAt: 1 } } : { $set: { status, handledBy: req.user.username, handledAt: new Date() } }, { new: true });
  if (!r) return res.status(404).json({ error: 'Request not found.' });
  res.json(r);
}));

module.exports = router;
