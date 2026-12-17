// Trip follow-up (Trip follow-up tab): the trip's tour guides, and statuses / messages sent to everyone
// on the trip now or at a set time. Admin, "schedule" (manage trips) or "tripUpdates" (tour guides).

const express = require('express');
const mongoose = require('mongoose');
const Schedule = require('../models/Schedule');
const TripUpdate = require('../models/TripUpdate');
const { requireAuth } = require('../middleware/auth');
const { requirePower, contractPermsFor } = require('../lib/permissions');
const { statusLabel, travellersOf, sendUpdate } = require('../lib/tripUpdates');

const router = express.Router();
const { wrap } = require('../lib/http');
router.use(requireAuth, requirePower('schedule', 'tripUpdates'));

const DAY = 86400000;
const dayStr = (ms) => new Date(ms).toLocaleDateString('en-CA');
const str = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const validId = (id) => mongoose.isValidObjectId(id);

async function tripOr404(req, res) {
  if (!validId(req.params.id)) { res.status(404).json({ error: 'Trip not found.' }); return null; }
  const trip = await Schedule.findById(req.params.id).lean();
  if (!trip) { res.status(404).json({ error: 'Trip not found.' }); return null; }
  return trip;
}
const updateView = async (u) => ({
  _id: u._id, kind: u.kind, statusKey: u.statusKey, text: u.text, sendAt: u.sendAt, state: u.state,
  sentAt: u.sentAt, sentTo: u.sentTo, devices: u.devices, by: u.by, byName: u.byName,
  label: u.kind === 'status' && u.statusKey ? await statusLabel(u.statusKey) : null
});

// The trip programs printed for the trip's bookings: one entry per client, their latest print first and the earlier ones
// after it (newest first); clients ordered by their latest print, newest first.
async function programsFor(user, scheduleId) {
  const p = await contractPermsFor(user);
  const canEdit = !!(p.admin || p.bookings);
  if (!p.admin && !p.read) return {}; // client names and contract numbers: only for those who may open contracts (as bookableContract)
  if (!canEdit && !(p.reserve || p.discount || p.payment)) return {};
  const list = await require('../models/Reservation').find({ scheduleId, 'programs.0': { $exists: true } }).select('contractNo clientName start end programs').lean();
  const programs = list.map((r) => {
    const prints = r.programs.map((x) => ({ _id: x._id, at: x.at, by: x.by, data: x.data })).sort((a, b) => new Date(b.at) - new Date(a.at));
    return { reservationId: r._id, contractNo: r.contractNo, clientName: r.clientName, start: r.start, end: r.end, latest: prints[0], earlier: prints.slice(1) };
  }).sort((a, b) => new Date(b.latest.at) - new Date(a.latest.at));
  return { programs, canEditPrograms: canEdit };
}

// GET /api/trip-live → trips to follow: from 30 days ago, soonest first, with how many are on each.
router.get('/', wrap(async (req, res) => {
  const trips = await Schedule.find({ end: { $gte: dayStr(Date.now() - 30 * DAY) } }).sort({ start: 1 }).select('destination start end tripNo guides').lean();
  const ids = trips.map((t) => t._id);
  const [booked, waiting] = await Promise.all([
    require('../models/Reservation').aggregate([{ $match: { scheduleId: { $in: ids }, status: 'confirmed' } }, { $group: { _id: '$scheduleId', n: { $sum: 1 }, people: { $sum: { $ifNull: ['$seats', 1] } } } }]),
    TripUpdate.aggregate([{ $match: { scheduleId: { $in: ids }, state: 'scheduled' } }, { $group: { _id: '$scheduleId', n: { $sum: 1 } } }])
  ]);
  const by = (list) => Object.fromEntries(list.map((x) => [String(x._id), x]));
  const b = by(booked), w = by(waiting);
  res.json(trips.map((t) => ({ _id: t._id, destination: t.destination, start: t.start, end: t.end, tripNo: t.tripNo,
    guides: (t.guides || []).length, bookings: (b[t._id] || {}).n || 0, people: (b[t._id] || {}).people || 0, scheduled: (w[t._id] || {}).n || 0 })));
}));

// GET /api/trip-live/:id → the trip, its guides, who is on it and every update.
router.get('/:id', wrap(async (req, res) => {
  const trip = await tripOr404(req, res); if (!trip) return;
  const [who, updates] = await Promise.all([travellersOf(trip._id), TripUpdate.find({ scheduleId: trip._id, state: { $ne: 'removed' } }).sort({ sendAt: -1 }).limit(200).lean()]);
  const devices = await require('../models/PushSubscription').distinct('username', { username: { $in: who.usernames }, role: 'client' });
  res.json({
    trip: { _id: trip._id, destination: trip.destination, start: trip.start, end: trip.end, tripNo: trip.tripNo, guides: trip.guides || [] },
    travellers: { bookings: who.bookings, people: who.people, accounts: who.usernames.length, withNotifications: devices.length },
    updates: await Promise.all(updates.map(updateView)),
    // client names and contract numbers: only for staff who may see bookings (same rule as reservations.js canSeeBookings);
    // editing a client's program: the reservations administration (Admin, "see every booking")
    ...(await programsFor(req.user, trip._id))
  });
}));

// PUT /api/trip-live/:id/guides { guides: [{ name, phone, role }] } → the tour guides clients can call / WhatsApp.
router.put('/:id/guides', wrap(async (req, res) => {
  const trip = await tripOr404(req, res); if (!trip) return;
  const list = Array.isArray(req.body && req.body.guides) ? req.body.guides : [];
  if (list.length > 10) return res.status(400).json({ error: 'At most 10 tour guides.' });
  const guides = [];
  for (const g of list) {
    const name = str(g && g.name, 80), phone = str(g && g.phone, 30).replace(/[^\d+]/g, ''), role = str(g && g.role, 60);
    if (!name && !phone) continue;
    if (!name) return res.status(400).json({ error: 'Write the name of each tour guide.' });
    if (phone.replace(/\D/g, '').length < 8) return res.status(400).json({ error: `Check the phone number of ${name}.` });
    guides.push({ name, phone, role: role || undefined });
  }
  await Schedule.updateOne({ _id: trip._id }, { $set: { guides } });
  res.json({ guides });
}));

// POST /api/trip-live/:id/updates { kind: 'status'|'message', statusKey, text, sendAt? }
// No sendAt (or a time already passed) = send now. Otherwise sent automatically at sendAt.
router.post('/:id/updates', wrap(async (req, res) => {
  const trip = await tripOr404(req, res); if (!trip) return;
  const b = req.body || {};
  const kind = b.kind === 'message' ? 'message' : 'status';
  const text = str(b.text, 500);
  let statusKey = '';
  if (kind === 'status') {
    statusKey = str(b.statusKey, 60);
    const lists = await require('../lib/dropdowns').getLists();
    if (statusKey && !(lists.tripStatus || []).some((o) => String(o.value) === statusKey)) return res.status(400).json({ error: 'Choose a status from the list.', field: 'statusKey' });
    if (!statusKey && !text) return res.status(400).json({ error: 'Choose the status or write it.', field: 'statusKey' });
  } else if (!text) return res.status(400).json({ error: 'Write the message.', field: 'text' });
  let sendAt = new Date();
  if (b.sendAt) {
    const d = new Date(b.sendAt);
    if (isNaN(d)) return res.status(400).json({ error: 'Check the date and time.', field: 'sendAt' });
    if (d.getTime() > Date.now() + 120 * DAY) return res.status(400).json({ error: 'At most 120 days ahead.', field: 'sendAt' });
    if (d > sendAt) sendAt = d;
  }
  const u = await TripUpdate.create({ scheduleId: trip._id, kind, statusKey: statusKey || undefined, text: text || undefined, sendAt, by: req.user.username, byName: req.user.name });
  // Due now: send straight away (the person sees how many it reached).
  const now = sendAt.getTime() <= Date.now() + 1000;
  const sent = now ? await sendUpdate(u._id) : null;
  res.status(201).json(await updateView(sent || u));
}));

// DELETE /api/trip-live/:id/updates/:uid → a waiting update is cancelled; a sent one is taken off the clients' page.
router.delete('/:id/updates/:uid', wrap(async (req, res) => {
  if (!validId(req.params.id) || !validId(req.params.uid)) return res.status(404).json({ error: 'Not found.' });
  const u = await TripUpdate.findOne({ _id: req.params.uid, scheduleId: req.params.id });
  if (!u) return res.status(404).json({ error: 'Not found.' });
  const to = u.state === 'scheduled' ? 'cancelled' : u.state === 'sent' ? 'removed' : null;
  if (!to) return res.status(400).json({ error: u.state === 'sending' ? 'It is being sent right now.' : 'Already removed.' });
  const done = await TripUpdate.findOneAndUpdate({ _id: u._id, state: u.state }, { $set: { state: to } }, { new: true });
  if (!done) return res.status(409).json({ error: 'It changed just now. Please reload.' });
  res.json(await updateView(done));
}));

module.exports = router;
