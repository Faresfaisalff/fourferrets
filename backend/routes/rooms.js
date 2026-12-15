// Shared rooms: clients whose contract covers ONE person are grouped into rooms on a trip
// (up to the room size set by the Admin, 4 by default; each room is for men or for women).
// Adding a client to a room books them on the trip on their own contract.
// Who can use it: anyone with the "reserve" power (book trips for clients); the Admin always.

const express = require('express');
const mongoose = require('mongoose');
const Room = require('../models/Room');
const Reservation = require('../models/Reservation');
const Schedule = require('../models/Schedule');
const Contract = require('../models/Contract');
const Setting = require('../models/Setting');
const { requireAuth, requireRole } = require('../middleware/auth');
const { contractPermsFor } = require('../lib/permissions');
const { normalizePhone } = require('../lib/contractCalc');
const { bookOnContract, cancelBooking, clientNameOf, cleanHotelNames, roomsIn } = require('../lib/bookingCore');
const { extrasOf } = require('../lib/bookingPrices');

const router = express.Router();
const { wrap, escapeRegex } = require('../lib/http');
const { SIZE_KEY, roomSize } = require('../lib/sharedRooms'); // the room size setting lives in one place
const { giftsAllowedOf } = require('../lib/gifts');

router.use(requireAuth, wrap(async (req, res, next) => {
  req.perms = await contractPermsFor(req.user);
  const sizeSetting = req.path === '/settings' && (req.perms.prices || req.perms.admin);
  if (!req.perms.reserve && !sizeSetting) return res.status(403).json({ error: 'Your department cannot make reservations for clients.' });
  next();
}));

const isId = (v) => mongoose.isValidObjectId(v);

// GET /api/rooms/settings → { size }
router.get('/settings', wrap(async (req, res) => res.json({ size: await roomSize() })));

// PUT /api/rooms/settings { size } - Admin only. Applies to rooms made from now on.
router.put('/settings', wrap(async (req, res, next) => (req.perms.admin || req.perms.prices ? next() : res.status(403).json({ error: 'You do not have permission to do this.' }))), wrap(async (req, res) => {
  const size = Number(req.body && req.body.size);
  if (!Number.isInteger(size) || size < 1 || size > 10) return res.status(400).json({ error: 'Room size must be a whole number from 1 to 10.' });
  await Setting.findOneAndUpdate({ key: SIZE_KEY }, { key: SIZE_KEY, value: size, updatedBy: req.user.username }, { upsert: true });
  res.json({ size });
}));

// GET /api/rooms?trip=<scheduleId> → the trip's shared rooms (each member with their booking's status and money)
// and its private rooms: bookings from contracts that have their own room(s), with their room plan.
router.get('/', wrap(async (req, res) => {
  if (!isId(req.query.trip)) return res.status(400).json({ error: 'Choose a trip.' });
  const rooms = await Room.find({ scheduleId: req.query.trip }).sort({ number: 1 }).lean();
  const ids = rooms.flatMap((r) => r.members.map((m) => m.reservationId)).filter(Boolean);
  const bookings = await Reservation.find({ _id: { $in: ids } }).select('status travelers extrasTotal discountAmount extrasPaid').lean();
  const byId = Object.fromEntries(bookings.map((b) => [String(b._id), b]));
  const giftNos = new Set(await Contract.distinct('contractNo', { contractNo: { $in: rooms.flatMap((r) => r.members.map((m) => m.contractNo)) }, gift: true }));
  const own = await Reservation.find({ scheduleId: req.query.trip, status: { $in: ['pending', 'confirmed'] }, 'room.roomId': { $exists: false } })
    .select('contractNo clientName username status seats travelers.name travelers.age roomPlan hotelNames createdBy createdAt').sort({ createdAt: 1 }).lean();
  res.json({
    size: await roomSize(),
    privateRooms: own.map((b) => ({
      reservationId: b._id, contractNo: b.contractNo || '', clientName: b.clientName || b.username || b.contractNo || '', status: b.status,
      seats: b.seats || (b.travelers || []).length || 1, travelers: (b.travelers || []).map((t) => ({ name: t.name, age: t.age || 'adult' })),
      roomPlan: b.roomPlan || null, rooms: roomsIn(b.roomPlan), hotelNames: b.hotelNames || null, createdBy: b.createdBy || ''
    })),
    rooms: rooms.map((r) => ({
      ...r,
      members: r.members.map((m) => {
        const b = byId[String(m.reservationId)] || {};
        const t = (b.travelers || [])[0] || {};
        return {
          ...m, status: b.status || null, gift: giftNos.has(m.contractNo),
          extras: extrasOf(t), age: t.age || 'adult',
          due: (b.extrasTotal || 0) - (b.discountAmount || 0), paid: b.extrasPaid || 0
        };
      })
    }))
  });
}));

// GET /api/rooms/candidates?trip=&q=  single-person contracts that can still go in a room on this trip.
router.get('/candidates', wrap(async (req, res) => {
  if (!isId(req.query.trip)) return res.status(400).json({ error: 'Choose a trip.' });
  const q = String(req.query.q || '').trim().slice(0, 60);
  if (q.length < 2) return res.json([]);
  const canSeeClient = req.perms.admin || req.perms.sections.includes('client');
  // Names and phones are encrypted in the database: search the decrypted contracts kept in memory.
  const nameRx = new RegExp(escapeRegex(q), 'i'), startRx = new RegExp('^' + escapeRegex(q), 'i');
  const digits = normalizePhone(q).replace(/^0/, '');
  const byPhone = canSeeClient && /^[\d\s+]+$/.test(q) && digits.length >= 4;
  const found = (await require('../lib/contractCache').allContracts()).map((x) => x.c).filter((c) => c.pax === 1 && (
    nameRx.test((c.client && c.client.name) || '') || startRx.test(String(c.contractNo)) || (c.ref && startRx.test(String(c.ref))) ||
    (byPhone && ((c.client && c.client.phones) || []).some((p) => String(p).includes(digits)))
  )).slice(0, 40);
  // Leave out anyone already in a room or already booked on this trip.
  const nos = found.map((c) => c.contractNo);
  const inRooms = new Set((await Room.find({ scheduleId: req.query.trip, 'members.contractNo': { $in: nos } }).select('members.contractNo').lean())
    .flatMap((r) => r.members.map((m) => m.contractNo)));
  const booked = new Set(await Reservation.distinct('contractNo', { scheduleId: req.query.trip, contractNo: { $in: nos }, status: { $in: ['pending', 'confirmed'] } }));
  res.json(found.filter((c) => !inRooms.has(c.contractNo) && !booked.has(c.contractNo)).slice(0, 20).map((c) => ({
    contractNo: c.contractNo, ref: c.ref || null, clientName: clientNameOf(c), gift: !!c.gift,
    phone: canSeeClient ? ((c.client && c.client.phones) || [])[0] || '' : ''
  })));
}));

// GET /api/rooms/gift-owners?q=  contracts a gift guest can come with (number, ref, name or phone),
// with how many gifts each has used → [{ contractNo, ref, clientName, phone, used, allowed }]
router.get('/gift-owners', wrap(async (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 60);
  if (q.length < 1) return res.json([]);
  const canSeeClient = req.perms.admin || req.perms.sections.includes('client');
  const all = await require('../lib/contractCache').allContracts();
  const nameRx = new RegExp(escapeRegex(q), 'i'), startRx = new RegExp('^' + escapeRegex(q), 'i');
  const digits = normalizePhone(q).replace(/^0/, '');
  const byPhone = canSeeClient && /^[\d\s+]+$/.test(q) && digits.length >= 4;
  const found = all.map((x) => x.c).filter((c) => !c.gift && (
    startRx.test(String(c.contractNo)) || (c.ref && startRx.test(String(c.ref))) ||
    (q.length >= 2 && nameRx.test((c.client && c.client.name) || '')) ||
    (byPhone && ((c.client && c.client.phones) || []).some((p) => String(p).includes(digits)))
  ));
  // exact number first, then numbers that start with it, then names
  const rank = (c) => (String(c.contractNo).toLowerCase() === q.toLowerCase() ? 0 : startRx.test(String(c.contractNo)) ? 1 : 2);
  found.sort((a, b) => rank(a) - rank(b) || String(a.contractNo).localeCompare(String(b.contractNo), undefined, { numeric: true }));
  const top = found.slice(0, 12);
  const usedBy = new Map();
  all.forEach(({ c }) => { if (c.gift && c.giftOf) usedBy.set(c.giftOf, (usedBy.get(c.giftOf) || 0) + 1); });
  res.json(top.map((c) => ({
    contractNo: c.contractNo, ref: c.ref || null, clientName: clientNameOf(c),
    phone: canSeeClient ? ((c.client && c.client.phones) || [])[0] || '' : '',
    used: usedBy.get(c.contractNo) || 0, allowed: giftsAllowedOf(c)
  })));
}));

// POST /api/rooms/guests { name, phone, nationality, idNumber, note }
// A gift guest: someone with no contract who is given a trip. Stored as a one-person record
// numbered GIFT-0001, GIFT-0002, ... so it can be booked and put in shared rooms like anyone else.
router.post('/guests', wrap(async (req, res) => {
  const b = req.body || {};
  const name = String(b.name || '').trim().slice(0, 200);
  const phone = normalizePhone(b.phone);
  const errors = {};
  if (!name) errors.name = 'Enter the guest\'s name.';
  if (b.phone && !/^01\d{9}$/.test(phone)) errors.phone = 'Mobile number should be 11 digits starting with 01.';
  // The contract the gift comes with: each contract brings as many gift guests as its contract says.
  const giftOf = String(b.giftOf || '').trim().slice(0, 40);
  let owner = null, used = 0, allowed = 0;
  if (giftOf) {
    owner = await Contract.findOne({ contractNo: giftOf }).select('contractNo gift giftsAllowed blocked').lean();
    if (!owner || owner.gift) errors.giftOf = 'Contract not found.';
    else {
      used = await Contract.countDocuments({ giftOf: owner.contractNo, gift: true });
      allowed = giftsAllowedOf(owner);
      if (!allowed) errors.giftOf = `Contract ${owner.contractNo} has no gifts.`;
      else if (used >= allowed) errors.giftOf = `Contract ${owner.contractNo} already used its ${allowed} gift(s).`;
    }
  }
  if (Object.keys(errors).length) return res.status(400).json({ error: Object.values(errors)[0], fields: errors });
  const today = new Date().toLocaleDateString('en-CA');
  for (let attempt = 0; attempt < 5; attempt++) {
    const last = await Contract.find({ contractNo: /^GIFT-\d+$/ }).select('contractNo').lean();
    const next = last.reduce((m, c) => Math.max(m, Number(c.contractNo.slice(5)) || 0), 0) + 1;
    try {
      const c = await Contract.create({
        contractNo: 'GIFT-' + String(next).padStart(4, '0'),
        gift: true, giftNote: String(b.note || '').trim().slice(0, 300) || undefined, giftOf: giftOf || undefined,
        source: 'gift', createdBy: req.user.username,
        contractDate: today, pax: 1, nights: 0, purchaseType: 'cash', purchasePrice: 0,
        client: {
          name, phones: phone ? [phone] : [],
          nationality: String(b.nationality || '').trim().slice(0, 100) || undefined,
          idNumber: String(b.idNumber || '').trim().slice(0, 30) || undefined
        }
      });
      if (owner) {
        // Written on the owner's contract: this client used one of their gifts.
        await Contract.findOneAndUpdate({ _id: owner._id }, { $push: { comments: {
          text: `🎁 Gift guest ${c.contractNo} (${name}) added with this contract: ${used + 1} of ${allowed} gift(s) used.`,
          by: req.user.username, byName: req.user.name } } }).catch(() => {});
      }
      return res.status(201).json({ contractNo: c.contractNo, ref: null, clientName: name, phone, gift: true, giftOf: giftOf || null, giftsUsed: owner ? used + 1 : 0, giftsAllowed: allowed });
    } catch (e) { if (e.code !== 11000) throw e; }
  }
  res.status(409).json({ error: 'Please try again.' });
}));

// POST /api/rooms { scheduleId, gender: 'men'|'women', beds, hotels: { makkah: [names], madinah: [names] }, notes } → a new empty room (next number on that trip).
// beds = how many people the room takes (1-10); empty = the Admin's room size.
router.post('/', wrap(async (req, res) => {
  const { scheduleId, gender, notes, beds, hotels } = req.body || {};
  if (!isId(scheduleId)) return res.status(400).json({ error: 'Choose a trip.' });
  if (!['men', 'women'].includes(gender)) return res.status(400).json({ error: 'Choose Men or Women for the room.' });
  const trip = await Schedule.findById(scheduleId).lean();
  if (!trip) return res.status(404).json({ error: 'Trip not found.' });
  if (trip.start < new Date().toLocaleDateString('en-CA')) return res.status(400).json({ error: 'This trip has already departed.' });
  const asked = Number(beds);
  if (beds !== undefined && beds !== '' && beds !== null && !(Number.isInteger(asked) && asked >= 1 && asked <= 10)) return res.status(400).json({ error: 'Beds must be a whole number from 1 to 10.' });
  const capacity = Number.isInteger(asked) && asked >= 1 ? asked : await roomSize();
  const hotelNames = cleanHotelNames(hotels);
  // Two people adding a room at the same time: retry with the next number.
  for (let attempt = 0; attempt < 5; attempt++) {
    const last = await Room.findOne({ scheduleId }).sort({ number: -1 }).select('number').lean();
    try {
      const room = await Room.create({
        scheduleId, destination: trip.destination.en || trip.destination.ar || 'Trip', start: trip.start, end: trip.end,
        number: (last ? last.number : 0) + 1, gender, capacity, hotelNames, notes: notes ? String(notes).trim().slice(0, 300) : undefined,
        createdBy: req.user.username
      });
      return res.status(201).json(room);
    } catch (e) { if (e.code !== 11000) throw e; }
  }
  res.status(409).json({ error: 'Please try again.' });
}));

// PATCH /api/rooms/:id { gender, beds, notes }
router.patch('/:id', wrap(async (req, res) => {
  if (!isId(req.params.id)) return res.status(404).json({ error: 'Room not found.' });
  const set = {};
  if (req.body && req.body.gender !== undefined) {
    if (!['men', 'women'].includes(req.body.gender)) return res.status(400).json({ error: 'Choose Men or Women for the room.' });
    set.gender = req.body.gender;
  }
  if (req.body && req.body.notes !== undefined) set.notes = String(req.body.notes || '').trim().slice(0, 300);
  if (req.body && req.body.hotels !== undefined) set.hotelNames = cleanHotelNames(req.body.hotels) || { makkah: [], madinah: [] };
  const filter = { _id: req.params.id };
  if (req.body && req.body.beds !== undefined) {
    const beds = Number(req.body.beds);
    if (!(Number.isInteger(beds) && beds >= 1 && beds <= 10)) return res.status(400).json({ error: 'Beds must be a whole number from 1 to 10.' });
    set.capacity = beds;
    // Can't make a room smaller than the people already in it.
    filter.$expr = { $lte: [{ $size: '$members' }, beds] };
  }
  const room = await Room.findOneAndUpdate(filter, { $set: set }, { new: true }).lean();
  if (!room && set.capacity && await Room.exists({ _id: req.params.id })) return res.status(400).json({ error: 'More people are already in this room. Take someone out first.' });
  if (!room) return res.status(404).json({ error: 'Room not found.' });
  if (set.gender) await Reservation.updateMany({ 'room.roomId': room._id }, { $set: { 'room.gender': room.gender } });
  // Everyone in the room stays at the room's hotels.
  if (set.hotelNames) await Reservation.updateMany({ 'room.roomId': room._id, status: { $ne: 'rejected' } }, { $set: { hotelNames: set.hotelNames } });
  res.json(room);
}));

// DELETE /api/rooms/:id - only an empty room
router.delete('/:id', wrap(async (req, res) => {
  if (!isId(req.params.id)) return res.status(404).json({ error: 'Room not found.' });
  const room = await Room.findById(req.params.id).lean();
  if (!room) return res.status(404).json({ error: 'Room not found.' });
  if (room.members.length) return res.status(400).json({ error: 'Take everyone out of the room first.' });
  await Room.deleteOne({ _id: room._id, members: { $size: 0 } });
  res.json({ ok: true });
}));

// POST /api/rooms/:id/members { contractNo, age, extras: ['breakfast', 'visa', ...], notes }
// Puts a single-person contract in the room and books them on the room's trip.
router.post('/:id/members', wrap(async (req, res) => {
  if (!isId(req.params.id)) return res.status(404).json({ error: 'Room not found.' });
  const room = await Room.findById(req.params.id).lean();
  if (!room) return res.status(404).json({ error: 'Room not found.' });
  if (room.members.length >= room.capacity) return res.status(400).json({ error: `Room ${room.number} is full (${room.capacity} people).` });
  const contractNo = String((req.body && req.body.contractNo) || '').trim();
  const c = await Contract.findOne({ contractNo }).lean();
  if (!c) return res.status(404).json({ error: 'Contract not found.' });
  if (c.pax !== 1) return res.status(400).json({ error: `Only contracts for one person can share a room (contract ${c.contractNo} is for ${c.pax || '?'}).` });
  if (await Room.exists({ scheduleId: room.scheduleId, 'members.contractNo': c.contractNo })) {
    return res.status(409).json({ error: `Contract ${c.contractNo} is already in a room on this trip.` });
  }

  const b = req.body || {};
  // extras as a list of keys (or the older { breakfast: true, ... } shape)
  const extras = Array.isArray(b.extras) ? b.extras : extrasOf(b.extras || {});
  const out = await bookOnContract({
    user: req.user, contract: c, scheduleId: room.scheduleId,
    travelers: [{ name: clientNameOf(c), age: b.age, extras }],
    notes: (req.body && req.body.notes) || `Shared room ${room.number} (${room.gender})`,
    hotels: room.hotelNames,
    extra: { room: { roomId: room._id, number: room.number, gender: room.gender } }
  });
  if (out.status !== 201) return res.status(out.status).json(out.body);

  // Add them only if there's still space (two people filling the last place at once).
  const updated = await Room.findOneAndUpdate(
    { _id: room._id, 'members.contractNo': { $ne: c.contractNo }, $expr: { $lt: [{ $size: '$members' }, '$capacity'] } },
    { $push: { members: { contractNo: c.contractNo, clientName: clientNameOf(c), reservationId: out.reservation._id, addedBy: req.user.username } } },
    { new: true }
  ).lean();
  if (!updated) {
    await cancelBooking(out.reservation, req.user.username, 'Room was full.');
    return res.status(409).json({ error: `Room ${room.number} just filled up. Pick another room.` });
  }
  res.status(201).json({ room: updated, booking: out.body });
}));

// POST /api/rooms/:id/members/:contractNo/move { toRoom, swapWith }
// Moves a client to another shared room on the same trip (same men/women). If the other room is full,
// swapWith = the contract number of someone there: the two clients change places.
router.post('/:id/members/:contractNo/move', wrap(async (req, res) => {
  const { toRoom, swapWith } = req.body || {};
  if (!isId(req.params.id) || !isId(toRoom)) return res.status(404).json({ error: 'Room not found.' });
  if (String(toRoom) === String(req.params.id)) return res.status(400).json({ error: 'Choose a different room.' });
  const [from, to] = await Promise.all([Room.findById(req.params.id).lean(), Room.findById(toRoom).lean()]);
  if (!from || !to) return res.status(404).json({ error: 'Room not found.' });
  if (String(from.scheduleId) !== String(to.scheduleId)) return res.status(400).json({ error: 'Both rooms must be on the same trip.' });
  if (from.gender !== to.gender) return res.status(400).json({ error: `Room ${to.number} is for ${to.gender}.` });
  const m = from.members.find((x) => x.contractNo === req.params.contractNo);
  if (!m) return res.status(404).json({ error: 'This client is not in the room.' });
  const other = swapWith ? to.members.find((x) => x.contractNo === String(swapWith)) : null;
  if (swapWith && !other) return res.status(404).json({ error: `That client is not in room ${to.number}.` });
  if (!other && to.members.length >= to.capacity) return res.status(400).json({ error: `Room ${to.number} is full. Choose someone to swap with.` });

  // Take them out of their rooms, then put each in the other room (only if nothing changed meanwhile).
  const pulledA = await Room.findOneAndUpdate({ _id: from._id, 'members.contractNo': m.contractNo }, { $pull: { members: { contractNo: m.contractNo } } });
  if (!pulledA) return res.status(409).json({ error: 'The room changed meanwhile. Please try again.' });
  if (other) {
    const pulledB = await Room.findOneAndUpdate({ _id: to._id, 'members.contractNo': other.contractNo }, { $pull: { members: { contractNo: other.contractNo } } });
    if (!pulledB) { await Room.updateOne({ _id: from._id }, { $push: { members: m } }); return res.status(409).json({ error: 'The room changed meanwhile. Please try again.' }); }
    await Room.updateOne({ _id: from._id }, { $push: { members: { ...other, addedBy: req.user.username, addedAt: new Date() } } });
  }
  const placed = await Room.findOneAndUpdate({ _id: to._id, $expr: { $lt: [{ $size: '$members' }, '$capacity'] } },
    { $push: { members: { ...m, addedBy: req.user.username, addedAt: new Date() } } });
  if (!placed) { await Room.updateOne({ _id: from._id }, { $push: { members: m } }); return res.status(409).json({ error: `Room ${to.number} just filled up.` }); }

  // Their bookings now point to their new rooms (and stay at that room's hotels, if it has any).
  const point = (member, room) => {
    if (!member.reservationId) return null;
    const set = { room: { roomId: room._id, number: room.number, gender: room.gender } };
    if (room.hotelNames && ((room.hotelNames.makkah || []).length || (room.hotelNames.madinah || []).length)) set.hotelNames = room.hotelNames;
    return Reservation.updateOne({ _id: member.reservationId }, { $set: set });
  };
  await Promise.all([point(m, to), other ? point(other, from) : null]);
  res.json({ ok: true, moved: m.contractNo, swapped: other ? other.contractNo : null });
}));

// DELETE /api/rooms/:id/members/:contractNo - takes the client out and cancels their booking on this trip.
router.delete('/:id/members/:contractNo', wrap(async (req, res) => {
  if (!isId(req.params.id)) return res.status(404).json({ error: 'Room not found.' });
  const room = await Room.findById(req.params.id).lean();
  const m = room && room.members.find((x) => x.contractNo === req.params.contractNo);
  if (!m) return res.status(404).json({ error: 'This client is not in the room.' });
  const booking = m.reservationId ? await Reservation.findById(m.reservationId) : null;
  if (booking && (booking.extrasPaid || 0) > 0) {
    return res.status(409).json({ error: 'Payments were recorded on this booking. Ask the Admin to remove them first.' });
  }
  if (booking && booking.status !== 'rejected') {
    // Removing someone cancels their booking: the same right as cancelling one in All bookings.
    if (!req.perms.admin && !req.perms.bookings) return res.status(403).json({ error: 'Removing this client cancels their booking. Ask someone who can cancel bookings.' });
    await cancelBooking(booking, req.user.username, `Removed from shared room ${room.number}.`);
    require('../lib/push').notifyBookingDecision(booking, 'cancelled');
  }
  const updated = await Room.findByIdAndUpdate(room._id, { $pull: { members: { contractNo: m.contractNo } } }, { new: true }).lean();
  res.json(updated);
}));

module.exports = router;
