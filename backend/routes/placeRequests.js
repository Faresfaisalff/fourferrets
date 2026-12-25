// Requests for more places on a full trip (more seats, or a new shared room).
//  POST  /api/place-requests            an employee who books trips asks   { scheduleId, kind, places, gender, contractNo, note }
//  GET   /api/place-requests/mine       that employee's requests (last 30 days)
//  GET   /api/place-requests            the Admin (or "manage trips") sees them: ?status=open|all
//  PATCH /api/place-requests/:id        { action: 'approve', seats } adds the seats (and the room) | { action: 'decline', reply }
const express = require('express');
const mongoose = require('mongoose');
const { requireAuth } = require('../middleware/auth');
const { requirePower } = require('../lib/permissions');
const PlaceRequest = require('../models/PlaceRequest');
const Schedule = require('../models/Schedule');
const Room = require('../models/Room');
const Contract = require('../models/Contract');
const { clientNameOf } = require('../lib/bookingCore');

const router = express.Router();
const { wrap } = require('../lib/http');
const isId = (v) => mongoose.isValidObjectId(v);
const text = (v, n) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '').trim().slice(0, n); // never a list or object turned into text
const push = () => require('../lib/push');

router.post('/', requireAuth, requirePower('reserve'), wrap(async (req, res) => {
  const b = req.body || {};
  if (!isId(b.scheduleId)) return res.status(400).json({ error: 'Choose a trip.' });
  const trip = await Schedule.findById(b.scheduleId).lean();
  if (!trip) return res.status(404).json({ error: 'Trip not found.' });
  if (trip.start < new Date().toLocaleDateString('en-CA')) return res.status(400).json({ error: 'This trip has already departed.' });
  const kind = b.kind === 'room' ? 'room' : 'seats';
  const places = parseInt(b.places, 10);
  if (!(places >= 1 && places <= (kind === 'room' ? 10 : 50))) return res.status(400).json({ error: kind === 'room' ? 'Beds must be from 1 to 10.' : 'Places must be from 1 to 50.', field: 'places' });
  if (kind === 'room' && !['men', 'women'].includes(b.gender)) return res.status(400).json({ error: 'Choose Men or Women for the room.', field: 'gender' });
  let contractNo, clientName;
  if (b.contractNo) {
    const c = await Contract.findOne({ contractNo: text(b.contractNo, 40) }).lean();
    if (c) { contractNo = c.contractNo; clientName = clientNameOf(c); }
  }
  // One open request per employee, trip and kind is enough.
  const same = await PlaceRequest.findOne({ scheduleId: trip._id, kind, requestedBy: req.user.username, status: 'open' }).lean();
  if (same) return res.status(409).json({ error: 'You already asked for this trip. The Admin will answer soon.' });
  const r = await PlaceRequest.create({
    scheduleId: trip._id, destination: (trip.destination && (trip.destination.en || trip.destination.ar)) || 'Trip', start: trip.start,
    kind, places, gender: kind === 'room' ? b.gender : undefined, contractNo, clientName, note: text(b.note, 300) || undefined,
    requestedBy: req.user.username, requestedByName: req.user.name || req.user.username
  });
  // Tell the Admin (and those who manage trips) on their phones.
  push().sendToStaff((p) => p.admin || p.schedule, (lang) => ({
    title: lang === 'en' ? 'Request: more places on a trip' : 'طلب أماكن إضافية في رحلة',
    body: `${r.destination} (${r.start}) · ` + (kind === 'room'
      ? (lang === 'en' ? `new room for ${r.gender}, ${places} beds` : `غرفة جديدة ${r.gender === 'men' ? 'رجال' : 'سيدات'}، ${places} سرير`)
      : (lang === 'en' ? `${places} more seat(s)` : `${places} مقعد إضافي`)) + ` · @${r.requestedBy}`,
    tag: 'place-' + r._id, url: './staff/#place-requests'
  })).catch(() => {});
  res.status(201).json(r);
}));

router.get('/mine', requireAuth, requirePower('reserve'), wrap(async (req, res) => {
  const since = new Date(Date.now() - 30 * 864e5);
  res.json(await PlaceRequest.find({ requestedBy: req.user.username, createdAt: { $gt: since } }).sort({ createdAt: -1 }).limit(20).lean());
}));

router.get('/', requireAuth, requirePower('schedule'), wrap(async (req, res) => {
  const filter = req.query.status === 'all' ? {} : { status: 'open' };
  const list = await PlaceRequest.find(filter).sort({ createdAt: req.query.status === 'all' ? -1 : 1 }).limit(100).lean();
  const trips = await Schedule.find({ _id: { $in: [...new Set(list.map((r) => String(r.scheduleId)))] } }).select('seats').lean();
  const seats = Object.fromEntries(trips.map((s) => [String(s._id), s.seats || 0]));
  res.json(list.map((r) => ({ ...r, seatsLeft: seats[String(r.scheduleId)] ?? null })));
}));

router.patch('/:id', requireAuth, requirePower('schedule'), wrap(async (req, res) => {
  if (!isId(req.params.id)) return res.status(404).json({ error: 'Request not found.' });
  const r = await PlaceRequest.findById(req.params.id);
  if (!r) return res.status(404).json({ error: 'Request not found.' });
  if (r.status !== 'open') return res.status(400).json({ error: 'This request was already answered.' });
  const b = req.body || {};
  if (!['approve', 'decline'].includes(b.action)) return res.status(400).json({ error: 'Approve or decline.' });
  const seats = parseInt(b.seats, 10);
  if (b.action === 'approve' && !(seats >= 1 && seats <= 100)) return res.status(400).json({ error: 'Seats to add must be from 1 to 100.', field: 'seats' });
  // Claim the request first: if two people answer it at the same moment, only one adds the seats.
  const claimed = await PlaceRequest.findOneAndUpdate({ _id: r._id, status: 'open' }, { $set: { status: b.action === 'approve' ? 'done' : 'declined' } });
  if (!claimed) return res.status(409).json({ error: 'This request was already answered.' });
  try {
  if (b.action === 'approve') {
    const trip = await Schedule.findByIdAndUpdate(r.scheduleId, { $inc: { seats } }, { new: true }).lean();
    if (!trip) { await PlaceRequest.updateOne({ _id: r._id }, { $set: { status: 'open' } }); return res.status(404).json({ error: 'Trip not found.' }); }
    r.seatsAdded = seats; // known now, so a failure below can take them back
    if (r.kind === 'room') {
      // A new empty shared room on the trip (next number), ready for the client.
      for (let attempt = 0; attempt < 5; attempt++) {
        const last = await Room.findOne({ scheduleId: trip._id }).sort({ number: -1 }).select('number').lean();
        try {
          const room = await Room.create({ scheduleId: trip._id, destination: r.destination, start: trip.start, end: trip.end,
            number: (last ? last.number : 0) + 1, gender: r.gender, capacity: Math.min(10, r.places), createdBy: req.user.username });
          r.roomNumber = room.number;
          break;
        } catch (e) { if (e.code !== 11000) throw e; }
      }
    }
    r.status = 'done';
  } else {
    r.status = 'declined';
  }
  r.reply = text(b.reply, 300) || undefined;
  r.decidedBy = req.user.username; r.decidedAt = new Date();
  await r.save();
  } catch (e) {
    // something failed half way: take the added seats back and reopen the request, so it can be answered again
    if (r.seatsAdded) await Schedule.updateOne({ _id: r.scheduleId }, { $inc: { seats: -r.seatsAdded } }).catch(() => {});
    await PlaceRequest.updateOne({ _id: r._id }, { $set: { status: 'open' }, $unset: { seatsAdded: 1, roomNumber: 1 } }).catch(() => {});
    throw e;
  }
  // Tell the employee who asked.
  push().sendToUsers([r.requestedBy], (lang) => ({
    title: r.status === 'done' ? (lang === 'en' ? 'Your request was approved ✓' : 'تمت الموافقة على طلبك ✓') : (lang === 'en' ? 'Your request was declined' : 'تم رفض طلبك'),
    body: `${r.destination} (${r.start})` + (r.status === 'done'
      ? (lang === 'en' ? ` · ${r.seatsAdded} seat(s) added` : ` · تمت إضافة ${r.seatsAdded} مقعد`) + (r.roomNumber ? (lang === 'en' ? ` · room ${r.roomNumber}` : ` · غرفة ${r.roomNumber}`) : '')
      : '') + (r.reply ? ' — ' + r.reply : ''),
    tag: 'place-' + r._id, url: './staff/#my-place-requests'
  }), { role: { $ne: 'client' } }).catch(() => {});
  res.json(r.toObject());
}));

module.exports = router;
