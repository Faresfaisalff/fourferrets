// Turn phone / computer notifications on or off for the logged-in staff member.
//  GET    /api/push/key           the public key the browser needs to subscribe
//  POST   /api/push/subscribe     { subscription, lang, device }
//  POST   /api/push/unsubscribe   { endpoint }
//  POST   /api/push/test          send a test notification to my devices
// Staff need the "booking request alerts" access; clients may turn them on for news about their bookings.
const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { requirePower } = require('../lib/permissions');
const PushSubscription = require('../models/PushSubscription');
const push = require('../lib/push');

const router = express.Router();
const { wrap } = require('../lib/http');
const staffAlerts = requirePower('bookingAlerts');
const onlyAlerts = [requireAuth, (req, res, next) => (req.user.role === 'client' ? next() : staffAlerts(req, res, next))];

// Only the browsers' own push services (Chrome/Edge/Opera, Firefox, Windows, Safari): the server posts
// to this address later, so it must never be a host the sender picked.
const PUSH_HOSTS = /^(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com|web\.push\.apple\.com)$/;
function pushServiceOk(endpoint) {
  try { const u = new URL(endpoint); return u.protocol === 'https:' && !u.port && PUSH_HOSTS.test(u.hostname); } catch (e) { return false; }
}

router.get('/key', onlyAlerts, (req, res) => res.json({ key: push.publicKey() }));

router.post('/subscribe', onlyAlerts, wrap(async (req, res) => {
  const s = (req.body && req.body.subscription) || {};
  const endpoint = String(s.endpoint || '');
  const k = s.keys || {};
  if (!pushServiceOk(endpoint) || endpoint.length > 1000 || !k.p256dh || !k.auth) return res.status(400).json({ error: 'This device could not turn on notifications.' });
  const lang = req.body.lang === 'en' ? 'en' : 'ar';
  const device = String(req.body.device || '').slice(0, 60);
  await PushSubscription.findOneAndUpdate({ endpoint },
    { username: req.user.username, role: req.user.role, ...(req.user.role === 'admin' ? { av: req.user.av } : { $unset: { av: 1 } }), endpoint, keys: { p256dh: String(k.p256dh).slice(0, 200), auth: String(k.auth).slice(0, 100) }, lang, device },
    { upsert: true });
  res.status(201).json({ ok: true });
}));

router.post('/unsubscribe', requireAuth, wrap(async (req, res) => {
  await PushSubscription.deleteOne({ endpoint: String((req.body && req.body.endpoint) || ''), username: req.user.username });
  res.json({ ok: true });
}));

router.post('/test', onlyAlerts, wrap(async (req, res) => {
  const sent = await push.sendTest(req.user.username);
  if (!sent) return res.status(404).json({ error: 'Notifications are not turned on on any of your devices.' });
  res.json({ sent });
}));

module.exports = router;
