const express = require('express');
const Reservation = require('../models/Reservation');
const Schedule = require('../models/Schedule');
const Trip = require('../models/Trip');
const User = require('../models/User');
const Contract = require('../models/Contract');
const { requireAuth, requireRole } = require('../middleware/auth');
const { contractPermsFor, isOwnContract, requirePower } = require('../lib/permissions');
const { getCatalog, setCatalog, cleanTripPrices, withTripPrices } = require('../lib/bookingPrices');
const { clientNameOf, maxTravelersFor, bookOnContract, confirmReservation, cancelBooking } = require('../lib/bookingCore');
const { computeContract } = require('../lib/contractCalc');
const { receiptUsedBy } = require('../lib/receipts');

const router = express.Router();
const { wrap } = require('../lib/http');

/* ------------------------------------------------------------
   Booking trips FOR clients (employees with the "reserve" power,
   set by the Admin in Staff → Department Access; Admin always).
   ------------------------------------------------------------ */
const canReserve = wrap(async (req, res, next) => {
  if ((await contractPermsFor(req.user)).reserve) return next();
  res.status(403).json({ error: 'Your department cannot make reservations for clients.' });
});

/* ---------------- booking from a CONTRACT (no client website account needed) ---------------- */

// The contract, if this employee may book on it (has "reserve" and can open the contract).
async function bookableContract(req, contractNo) {
  const perms = await contractPermsFor(req.user);
  const c = await Contract.findOne({ contractNo: String(contractNo || '').trim() }).lean();
  if (!c) return null;
  if (!perms.admin && !perms.read && !isOwnContract(req.user, c)) return null;
  return { contract: c, perms };
}

// May this employee change this booking? Only on a contract they may open (the Admin and the Archive: any booking).
// pendingByApprover: Customer Service ("approve") may also set it while answering a client's request.
async function canChangeBooking(req, r, { pendingByApprover = false } = {}) {
  const p = await contractPermsFor(req.user);
  if (p.admin || p.bookings) return true;
  if (pendingByApprover && p.approve && r.status === 'pending') return true;
  return !!(r.contractNo && (await bookableContract(req, r.contractNo)));
}

/** Installments and trip extras a contract still owes. Amounts only for those who may see money. */
async function owedFor(contractNo, showAmounts) {
  if (!contractNo) return null;
  const c = await Contract.findOne({ contractNo }).select('-sheet').lean();
  if (!c) return null;
  const comp = computeContract(c);
  const bookings = await Reservation.find({ contractNo, status: 'confirmed' }).select('extrasTotal discountAmount extrasPaid').lean();
  const extras = Math.max(0, Math.round(bookings.reduce((s, r) => s + (r.extrasTotal || 0) - (r.discountAmount || 0) - (r.extrasPaid || 0), 0) * 100) / 100);
  const installments = comp.status === 'cancelled' ? 0 : Math.max(0, comp.installmentsBalance || 0);
  if (!installments && !extras) return { contractNo, any: false };
  return {
    contractNo, any: true,
    installments: showAmounts ? installments : undefined, overdueCount: showAmounts ? comp.overdueCount : undefined, overdueAmount: showAmounts ? comp.overdueAmount : undefined, // payments data
    extras: showAmounts ? extras : undefined, hasInstallments: installments > 0, hasExtras: extras > 0
  };
}

// GET /api/reservations/contract-info/:contractNo - what the booking window needs about a contract
router.get('/contract-info/:contractNo', requireAuth, canReserve, wrap(async (req, res) => {
  const found = await bookableContract(req, req.params.contractNo);
  if (!found) return res.status(404).json({ error: 'Contract not found.' });
  const { contract: c, perms } = found;
  const canSeeClient = perms.admin || isOwnContract(req.user, c) || perms.sections.includes('client');
  const canSeeNights = perms.admin || isOwnContract(req.user, c) || perms.sections.includes('nights');
  const comp = computeContract(c);
  res.json({
    contractNo: c.contractNo,
    ref: c.ref || null,
    clientName: clientNameOf(c),
    phone: canSeeClient ? ((c.client && c.client.phones) || [])[0] || null : null,
    pax: c.pax || null,
    maxTravelers: maxTravelersFor(c, await getCatalog()),
    hasAccount: !!c.username,
    gift: !!c.gift,
    blocked: c.blocked && c.blocked.at ? { reason: c.blocked.reason || '' } : null,
    status: comp.status,
    // Nights left, to warn when a trip needs more (only for those who may see nights).
    nights: canSeeNights && !c.gift ? { total: c.nights || 0, balance: comp.nightsBalance } : null,
    // What's still owed (installments and earlier trips' extras), to show an alert when booking.
    // For a gift guest: what the contract the gift comes with still owes.
    owed: await owedFor(c.gift ? c.giftOf : c.contractNo, perms.admin || perms.sections.includes('payments')),
    giftOf: c.giftOf || null,
    // one-person contract: booked alone, they go into a shared room (men/women from the national ID when possible)
    singleRoom: c.pax === 1, roomGender: c.pax === 1 ? require('../lib/sharedRooms').genderFromId(c.client && c.client.idNumber) : null
  });
}));

// POST /api/reservations/for-contract
//   { contractNo, scheduleId, notes, extraNights, roomPlan: { makkah: [6], madinah: [6] }, hotels: { makkah: [names], madinah: [names] },
//     travelers: [{ name, age: 'adult'|'child'|'infant', extras: ['breakfast', 'visa', ...] }] }
// Books a trip on a contract: one seat per traveller. Confirmed straight away.
router.post('/for-contract', requireAuth, canReserve, wrap(async (req, res) => {
  const { contractNo, scheduleId, notes, extraNights, roomPlan, hotels, gender } = req.body || {};
  if (!contractNo || !scheduleId) return res.status(400).json({ error: 'Choose a contract and a trip.' });
  const found = await bookableContract(req, contractNo);
  if (!found) return res.status(404).json({ error: 'Contract not found.' });
  const out = await bookOnContract({ user: req.user, contract: found.contract, scheduleId, travelers: req.body.travelers, notes, extraNights, roomPlan, hotels, gender });
  if (out.status === 201 && out.reservation) {
    const r = out.reservation;
    require('../lib/push').notifyClient({ username: r.username, contractNo: r.contractNo }, 'bookedForYou', { id: r._id, destination: r.destination, start: r.start });
  }
  res.status(out.status).json(out.status === 201 ? (await withoutHiddenAccount(req, [out.body]))[0] : out.body);
}));

// Seeing a contract's bookings: those who book trips, and those who may ask for discounts on them.
const canSeeBookings = wrap(async (req, res, next) => {
  const p = await contractPermsFor(req.user);
  if (p.reserve || p.discount || p.payment || p.bookings) return next(); // bookings = the Archive
  res.status(403).json({ error: 'Your department cannot see bookings.' });
});
const canRecordPayment = wrap(async (req, res, next) => {
  if ((await contractPermsFor(req.user)).payment) return next();
  res.status(403).json({ error: 'Your department cannot record payments.' });
});
const canAskDiscount = wrap(async (req, res, next) => {
  if ((await contractPermsFor(req.user)).discount) return next();
  res.status(403).json({ error: 'Your department cannot ask for discounts.' });
});

/** Bookings carry the client's website username (the contract's Account section): only for those who may see it. */
async function withoutHiddenAccount(req, list) {
  const p = await contractPermsFor(req.user);
  if (p.admin || (p.read && (p.sections || []).includes('account'))) return list;
  return list.map(({ username, ...r }) => ({ ...r, hasAccount: !!username }));
}

// GET /api/reservations/by-contract/:contractNo - every booking made on a contract
router.get('/by-contract/:contractNo', requireAuth, canSeeBookings, wrap(async (req, res) => {
  const found = await bookableContract(req, req.params.contractNo);
  if (!found) return res.status(404).json({ error: 'Contract not found.' });
  const list = await Reservation.find({ contractNo: found.contract.contractNo }).sort({ createdAt: -1 }).lean();
  // the Archive opened the bookings: their "new booking by staff" alerts for this contract are done
  if (found.perms.admin || found.perms.bookings) {
    await Reservation.updateMany({ contractNo: found.contract.contractNo, staffAlert: true, alertSeenBy: { $ne: req.user.username } }, { $addToSet: { alertSeenBy: req.user.username } });
  }
  res.json(await withoutHiddenAccount(req, list));
}));

// GET /api/reservations/mine - reservations this employee made for clients
router.get('/mine', requireAuth, canReserve, wrap(async (req, res) => {
  const list = await Reservation.find({ createdBy: req.user.username }).sort({ createdAt: -1 }).limit(200).lean();
  const users = await User.find({ username: { $in: [...new Set(list.map((r) => r.username))] } }).select('username name').lean();
  const names = Object.fromEntries(users.map((u) => [u.username, u.name]));
  res.json(await withoutHiddenAccount(req, list.map((r) => ({ ...r, clientName: r.clientName || names[r.username] || r.contractNo }))));
}));

/* ---------------- discounts on a booking's extras ---------------- */

// POST /api/reservations/:id/discount-request  { kind: 'amount'|'percent', value, reason }
// An employee with the "discount" power asks; the Admin decides. One open request per booking.
router.post('/:id/discount-request', requireAuth, canAskDiscount, wrap(async (req, res) => {
  let r;
  try { r = await Reservation.findById(req.params.id); } catch (e) { r = null; }
  // They must be able to open the contract the booking was made on.
  if (!r || !r.contractNo || !(await bookableContract(req, r.contractNo))) return res.status(404).json({ error: 'Booking not found.' });
  if (r.status === 'rejected') return res.status(400).json({ error: 'This booking was declined.' });
  const total = r.extrasTotal || 0;
  if (total <= 0) return res.status(400).json({ error: 'This booking has no extra fees to discount.' });
  if ((r.discountRequests || []).some((d) => d.status === 'pending')) {
    return res.status(409).json({ error: 'A discount request for this booking is already waiting for the Admin.' });
  }

  const { kind, reason } = req.body || {};
  const value = Number(req.body && req.body.value);
  const why = String(reason || '').trim().slice(0, 500);
  if (!['amount', 'percent'].includes(kind)) return res.status(400).json({ error: 'Choose an amount or a percentage.' });
  if (!Number.isFinite(value) || value <= 0) return res.status(400).json({ error: 'Enter the discount.', field: 'value' });
  if (kind === 'percent' && value > 100) return res.status(400).json({ error: 'A percentage can be at most 100.', field: 'value' });
  const amount = kind === 'percent' ? Math.round(total * value / 100) : Math.round(value * 100) / 100;
  if (amount > total) return res.status(400).json({ error: `The discount can't be more than the extras (${total} EGP).`, field: 'value' });
  if (!why) return res.status(400).json({ error: 'Write the reason for the discount.', field: 'reason' });

  r.discountRequests = [...(r.discountRequests || []), { kind, value, amount, reason: why, requestedBy: req.user.username }];
  await r.save();
  res.status(201).json(r.toObject());
}));

/* ---------------- payments towards a booking's extras ---------------- */

const { validPayMethod } = require('../lib/dropdowns');
const round2 = (n) => Math.round(n * 100) / 100;

// POST /api/reservations/:id/payments  { amount, date, method, receiptNo, note }
// Accounting (or anyone with the "payment" power) records what the client paid.
// A payment can't take the paid total above what the client should pay, and a receipt
// number can only be used once.
router.post('/:id/payments', requireAuth, canRecordPayment, wrap(async (req, res) => {
  let r;
  try { r = await Reservation.findById(req.params.id).lean(); } catch (e) { r = null; }
  if (!r || !r.contractNo || !(await bookableContract(req, r.contractNo))) return res.status(404).json({ error: 'Booking not found.' });
  if (r.status === 'rejected') return res.status(400).json({ error: 'This booking was declined.' });

  const body = req.body || {};
  const amount = round2(Number(body.amount));
  const today = new Date().toLocaleDateString('en-CA');
  const date = String(body.date || today).trim();
  const method = await validPayMethod(body.method);
  const note = String(body.note || '').trim().slice(0, 300);
  const receiptNo = String(body.receiptNo || '').trim().slice(0, 40);
  if (receiptNo) {
    const used = await receiptUsedBy(receiptNo);
    if (used) return res.status(409).json({ error: `Receipt ${receiptNo} was already recorded (${used}).`, field: 'receiptNo' });
  }
  const due = round2((r.extrasTotal || 0) - (r.discountAmount || 0));
  const remaining = round2(due - (r.extrasPaid || 0));
  if (!Number.isFinite(amount) || amount <= 0) return res.status(400).json({ error: 'Enter the amount paid.', field: 'amount' });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(new Date(date))) return res.status(400).json({ error: 'Enter the payment date.', field: 'date' });
  if (date > today) return res.status(400).json({ error: "The payment date can't be in the future.", field: 'date' });
  if (remaining <= 0) return res.status(400).json({ error: 'The extras on this booking are already fully paid.' });
  if (amount > remaining) return res.status(400).json({ error: `Only ${remaining} EGP is left to pay.`, field: 'amount' });

  // Checked again inside the update, so two people entering payments at once can't overpay.
  const updated = await Reservation.findOneAndUpdate(
    {
      _id: r._id, status: { $ne: 'rejected' },
      $expr: { $lte: [{ $add: [{ $ifNull: ['$extrasPaid', 0] }, amount] },
        { $add: [{ $subtract: [{ $ifNull: ['$extrasTotal', 0] }, { $ifNull: ['$discountAmount', 0] }] }, 0.001] }] }
    },
    { $push: { extraPayments: { amount, date, method, receiptNo: receiptNo || undefined, note: note || undefined, recordedBy: req.user.username } }, $inc: { extrasPaid: amount } },
    { new: true }
  ).lean();
  if (!updated) return res.status(409).json({ error: 'The booking changed meanwhile. Please try again.' });
  res.status(201).json(updated);
}));

// GET /api/reservations/unpaid?q=&trip=&sort=start|remaining|last
// Bookings whose extras aren't fully paid yet (for Accounting): what's due, paid and left.
router.get('/unpaid', requireAuth, canRecordPayment, wrap(async (req, res) => {
  const perms = await contractPermsFor(req.user);
  const today = new Date().toLocaleDateString('en-CA');
  const left = { $subtract: [{ $subtract: [{ $ifNull: ['$extrasTotal', 0] }, { $ifNull: ['$discountAmount', 0] }] }, { $ifNull: ['$extrasPaid', 0] }] };
  const filter = { status: 'confirmed', contractNo: { $nin: [null, ''] }, $expr: { $gt: [left, 0.001] } };
  const all = await Reservation.find(filter).select('contractNo clientName username destination start end status travelers extrasTotal discountAmount extrasPaid extraPayments.date scheduleId').lean();

  // Trips that have unpaid bookings (for the trip filter), before narrowing down.
  const tripMap = new Map();
  all.forEach((r) => { if (r.scheduleId) { const k = String(r.scheduleId); if (!tripMap.has(k)) tripMap.set(k, { _id: k, destination: r.destination, start: r.start, count: 0 }); tripMap.get(k).count++; } });

  let list = all;
  const trip = String(req.query.trip || '');
  if (trip) list = list.filter((r) => String(r.scheduleId) === trip);
  const q = String(req.query.q || '').trim().toLowerCase().slice(0, 100);
  if (q) list = list.filter((r) => [r.contractNo, r.clientName, ...(r.travelers || []).map((x) => x.name)]
    .some((v) => v && String(v).toLowerCase().includes(q)));

  // Phone to call the client, only for departments that can see client details.
  const canSeeClient = perms.admin || perms.sections.includes('client');
  const phones = {};
  if (canSeeClient && list.length) {
    (await Contract.find({ contractNo: { $in: [...new Set(list.map((r) => r.contractNo))] } }).select('contractNo client.phones').lean())
      .forEach((c) => { phones[c.contractNo] = ((c.client && c.client.phones) || [])[0] || ''; });
  }
  const rows = list.map((r) => {
    const due = round2((r.extrasTotal || 0) - (r.discountAmount || 0));
    const paid = round2(r.extrasPaid || 0);
    const dates = (r.extraPayments || []).map((p) => p.date).filter(Boolean).sort();
    return {
      _id: r._id, contractNo: r.contractNo, clientName: r.clientName || r.contractNo, phone: phones[r.contractNo] || '',
      destination: r.destination, start: r.start, end: r.end, status: r.status, travelers: (r.travelers || []).length,
      due, paid, remaining: round2(due - paid), lastPayment: dates[dates.length - 1] || null, departed: r.start < today
    };
  });
  const sort = String(req.query.sort || 'start');
  rows.sort((a, b) => sort === 'remaining' ? b.remaining - a.remaining
    : sort === 'last' ? String(a.lastPayment || '').localeCompare(String(b.lastPayment || '')) // never paid first
    : String(a.start).localeCompare(String(b.start)));
  res.json({
    count: rows.length,
    totals: rows.reduce((s, r) => ({ due: round2(s.due + r.due), paid: round2(s.paid + r.paid), remaining: round2(s.remaining + r.remaining) }), { due: 0, paid: 0, remaining: 0 }),
    departedCount: rows.filter((r) => r.departed).length,
    trips: [...tripMap.values()].sort((a, b) => String(a.start).localeCompare(String(b.start))),
    rows: rows.slice(0, 500)
  });
}));

// DELETE /api/reservations/:id/payments/:paymentId - Admin only (to correct a mistake)
router.delete('/:id/payments/:paymentId', requireAuth, requirePower('deletePayments'), wrap(async (req, res) => {
  let r;
  try { r = await Reservation.findOne({ _id: req.params.id, 'extraPayments._id': req.params.paymentId }).lean(); } catch (e) { r = null; }
  const p = r && r.extraPayments.find((x) => String(x._id) === req.params.paymentId);
  if (!p) return res.status(404).json({ error: 'Payment not found.' });
  const updated = await Reservation.findOneAndUpdate(
    { _id: r._id, 'extraPayments._id': p._id },
    { $pull: { extraPayments: { _id: p._id } }, $inc: { extrasPaid: -p.amount } },
    { new: true }
  ).lean();
  if (updated && updated.extrasPaid < 0.005) { await Reservation.updateOne({ _id: r._id }, { $set: { extrasPaid: 0 } }); updated.extrasPaid = 0; }
  if (updated) require('../lib/audit').audit(req, 'booking.paymentRemove', { target: r.contractNo || String(r._id), detail: `${p.amount}${p.receiptNo ? ' receipt ' + p.receiptNo : ''} (${p.date || ''})` });
  res.json(updated || r);
}));

/* ---------------- prices for booking extras ---------------- */

// Booking hotels: those who book trips, and those who answer client booking requests.
const canSetHotels = requirePower('reserve', 'approve');

// GET /api/reservations/hotel-names → the Admin's hotel lists first (Staff → Dropdown lists),
// then names already typed on bookings and rooms, to suggest while typing.
router.get('/hotel-names', requireAuth, canSetHotels, wrap(async (req, res) => {
  const Room = require('../models/Room');
  const lists = await require('../lib/dropdowns').getLists();
  const listed = (k) => lists[k].filter((o) => !o.hidden).map((o) => String(o.value));
  const [mk, md, rmk, rmd] = await Promise.all([
    // cancelled bookings don't suggest names
    Reservation.distinct('hotelNames.makkah', { status: { $ne: 'rejected' } }), Reservation.distinct('hotelNames.madinah', { status: { $ne: 'rejected' } }),
    Room.distinct('hotelNames.makkah'), Room.distinct('hotelNames.madinah')
  ]);
  const merge = (first, a, b) => {
    const used = [...new Set([...a, ...b].filter(Boolean))].filter((n) => !first.some((f) => f.toLowerCase() === String(n).toLowerCase()));
    return [...first, ...used.sort((x, y) => x.localeCompare(y, 'ar'))];
  };
  res.json({ makkah: merge(listed('hotelMakkah'), mk, rmk), madinah: merge(listed('hotelMadinah'), md, rmd) });
}));

// PATCH /api/reservations/:id/hotels { hotels: { makkah: [names], madinah: [names] } } - change a booking's hotels.
// A booking in a shared room follows the room's hotels (changed on the room).
router.patch('/:id/hotels', requireAuth, canSetHotels, wrap(async (req, res) => {
  const r = await Reservation.findById(req.params.id).catch(() => null);
  if (!r || !(await canChangeBooking(req, r, { pendingByApprover: true }))) return res.status(404).json({ error: 'Reservation not found.' });
  if (r.room && r.room.roomId) return res.status(409).json({ error: 'This booking is in a shared room. Change the hotels on the room.' });
  const { cleanHotelNames } = require('../lib/bookingCore');
  r.hotelNames = cleanHotelNames(req.body && req.body.hotels) || { makkah: [], madinah: [] };
  await r.save();
  res.json({ hotelNames: r.hotelNames });
}));

// POST /api/reservations/:id/programs { data } - a trip program was printed for this booking: keep what was printed.
// Those who see the booking print it; the Archive (Admin, "see every booking") also edits it from Trip follow-up.
router.post('/:id/programs', requireAuth, wrap(async (req, res) => {
  const p = await contractPermsFor(req.user);
  const r = await Reservation.findById(req.params.id).select('contractNo status programs').catch(() => null);
  const allowed = r && (p.admin || p.bookings || p.reserve || p.discount || p.payment) && (await bookableContract(req, r.contractNo));
  if (!allowed) return res.status(404).json({ error: 'Reservation not found.' });
  if (r.status === 'rejected') return res.status(409).json({ error: 'This booking was cancelled.' });
  // Only the program's own fields, as short text: nothing else from the browser is stored.
  const t = (v, max = 300) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '').trim().slice(0, max);
  const d = (req.body && req.body.data) || {};
  const obj = (o, keys) => Object.fromEntries(keys.map((k) => [k, t(o && o[k], 120)]));
  const list = (a, f) => (Array.isArray(a) ? a.slice(0, 20).map(f) : []);
  const data = {
    airline: t(d.airline, 60), room: t(d.room, 120), meals: t(d.meals, 120), persons: Math.max(0, Math.min(99, Math.round(Number(d.persons) || 0))),
    start: t(d.start, 10), end: t(d.end, 10), notes: t(d.notes, 500),
    go: obj(d.go, ['date', 'no', 'time']), back: obj(d.back, ['airport', 'date', 'no', 'time']),
    makkah: { ...obj(d.makkah, ['hotel', 'from']), nights: Math.max(0, Math.min(60, Math.round(Number(d.makkah && d.makkah.nights) || 0))) },
    madinah: { ...obj(d.madinah, ['hotel', 'from']), nights: Math.max(0, Math.min(60, Math.round(Number(d.madinah && d.madinah.nights) || 0))) },
    rules: list(d.rules, (x) => t(x)), reps: list(d.reps, (x) => obj(x, ['name', 'phone'])).slice(0, 4)
  };
  if ((r.programs || []).length >= 50) r.programs.shift(); // the last 50 prints of a booking are kept
  r.programs = [...(r.programs || []), { by: req.user.username, data }];
  await r.save();
  res.status(201).json({ ok: true });
}));

/* ---------------- client bookings waiting for Customer Service ---------------- */

// GET /api/reservations/awaiting - bookings clients made themselves that wait for approval
router.get('/awaiting', requireAuth, requirePower('approve', 'bookingAlerts', 'bookings'), wrap(async (req, res) => {
  const list = await Reservation.find({ status: 'pending' }).sort({ createdAt: 1 }).lean();
  const seesPhones = req.perms.admin || (req.perms.sections || []).includes('client'); // phones: the client section, as /unpaid
  const users = await User.find({ username: { $in: [...new Set(list.map((r) => r.username).filter(Boolean))] } }).select(seesPhones ? 'username name phone' : 'username name').lean();
  const byUser = Object.fromEntries(users.map((u) => [u.username, u]));
  res.json(list.map((r) => ({ ...r, clientName: r.clientName || (byUser[r.username] || {}).name || r.username || r.contractNo, clientPhone: seesPhones ? (byUser[r.username] || {}).phone || '' : '' })));
}));

// Phone notification to the client about their booking (doesn't hold up the answer).
function tellClient(r, decision) {
  require('../lib/push').notifyBookingDecision(r, decision).catch((err) => console.warn('Client notification failed:', err.message));
}

// PATCH /api/reservations/:id/approve - a client's booking is approved twice: first by Customer Service ("approve"),
// then by the Archive ("see every booking") or the Admin, who must be someone else.
router.patch('/:id/approve', requireAuth, requirePower('approve', 'bookings'), wrap(async (req, res) => {
  const p = req.perms;
  const r = await Reservation.findById(req.params.id).catch(() => null);
  if (!r) return res.status(404).json({ error: 'Reservation not found.' });
  if (r.status !== 'pending') return res.status(400).json({ error: 'This booking was already ' + (r.status === 'rejected' ? 'cancelled' : r.status) + '.' });
  if (!r.csApprovedBy) {
    if (!(p.admin || p.approve)) return res.status(403).json({ error: 'Customer Service approves this booking first.' });
    const done = await Reservation.findOneAndUpdate({ _id: r._id, status: 'pending', csApprovedBy: { $exists: false } },
      { $set: { csApprovedBy: req.user.username, csApprovedAt: new Date() } }, { new: true });
    if (!done) return res.status(409).json({ error: 'Someone else answered this booking just now. Please reload.' });
    require('../lib/push').notifyFinalApproval(done).catch((err) => console.warn('Booking notification failed:', err.message));
    return res.json(done.toObject());
  }
  if (!(p.admin || p.bookings)) return res.status(403).json({ error: 'The Archive gives the second approval.' });
  if (r.csApprovedBy === req.user.username) return res.status(403).json({ error: 'The second approval must come from another person.' });
  r.approvedBy = req.user.username; r.approvedAt = new Date();
  if (!await confirmReservation(r)) return res.status(409).json({ error: 'Someone else answered this booking just now. Please reload.' });
  tellClient(r, 'approved');
  res.json(r.toObject());
}));

// PATCH /api/reservations/:id/decline { reason } - Customer Service or the Archive turns a
// client's booking down (its seats and nights go back).
router.patch('/:id/decline', requireAuth, requirePower('approve', 'bookings'), wrap(async (req, res) => {
  const r = await Reservation.findById(req.params.id).catch(() => null);
  if (!r) return res.status(404).json({ error: 'Reservation not found.' });
  if (r.status !== 'pending') return res.status(400).json({ error: 'Only bookings waiting for approval can be declined here.' });
  if (!r.csApprovedBy && !(req.perms.admin || req.perms.approve)) return res.status(403).json({ error: 'Customer Service answers this booking first.' });
  r.declineReason = String((req.body && req.body.reason) || '').trim().slice(0, 300) || undefined;
  r.approvedBy = req.user.username; r.approvedAt = new Date();
  if (!await cancelBooking(r, req.user.username, r.declineReason || 'Declined by Customer Service.', { onlyPending: true })) {
    return res.status(409).json({ error: 'Someone else answered this booking just now. Please reload.' });
  }
  tellClient(r, 'declined');
  res.json(r.toObject());
}));

// PATCH /api/reservations/:id/travelers { names: ['...'], brought: [{ passport, photo }] }
// Fill in traveller names later, and tick when the client brings the passport / photo.
router.patch('/:id/travelers', requireAuth, canReserve, wrap(async (req, res) => {
  const r = await Reservation.findById(req.params.id).catch(() => null);
  if (!r || !(await canChangeBooking(req, r))) return res.status(404).json({ error: 'Reservation not found.' });
  const names = Array.isArray(req.body && req.body.names) ? req.body.names : [];
  const brought = Array.isArray(req.body && req.body.brought) ? req.body.brought : [];
  (r.travelers || []).forEach((x, i) => {
    if (names[i] !== undefined) x.name = String(names[i] || '').trim().slice(0, 100);
    if (brought[i] && typeof brought[i] === 'object') x.brought = { passport: !!brought[i].passport, photo: !!brought[i].photo };
  });
  r.markModified('travelers');
  await r.save();
  res.json({ travelers: r.travelers });
}));

// GET /api/reservations/extra-prices - any logged-in employee (shown in the booking window)
// → { catalog: [{ key, en, ar, icon, unit, prices: { adult, child, infant }, active, builtIn, auto }] }
// ?trip=<scheduleId> → that trip's prices (its own where set, else the general ones; `general` = the general price).
router.get('/extra-prices', requireAuth, wrap(async (req, res) => {
  // Clients see the extras' names only: Customer Service tells them the fees.
  const forClient = (list) => (req.user.role === 'client'
    ? list.map(({ key, en, ar, icon, unit, active, builtIn, auto }) => ({ key, en, ar, icon, unit, active, builtIn, auto, prices: {} }))
    : list);
  const catalog = await getCatalog();
  if (!req.query.trip) return res.json({ catalog: forClient(catalog) });
  const s = await Schedule.findById(String(req.query.trip)).select('extraPrices').lean().catch(() => null);
  if (!s) return res.status(404).json({ error: 'Trip not found.' });
  res.json({ catalog: forClient(withTripPrices(catalog, s)), trip: String(s._id) });
}));

// PUT /api/reservations/extra-prices/trip/:id  { prices: { key: { adult, child, infant } } }
// One trip's own extras prices (an empty price = the general price). Bookings already made keep theirs.
router.put('/extra-prices/trip/:id', requireAuth, requirePower('prices'), wrap(async (req, res) => {
  const prices = cleanTripPrices((req.body || {}).prices);
  const update = Object.keys(prices).length ? { $set: { extraPrices: prices } } : { $unset: { extraPrices: 1 } };
  const s = await Schedule.findByIdAndUpdate(req.params.id, update, { new: true }).select('extraPrices').lean().catch(() => null);
  if (!s) return res.status(404).json({ error: 'Trip not found.' });
  res.json({ catalog: withTripPrices(await getCatalog(), s), trip: String(s._id) });
}));

// PUT /api/reservations/extra-prices  { catalog: [...] } - Admin only. Existing bookings keep their prices.
router.put('/extra-prices', requireAuth, requirePower('prices'), wrap(async (req, res) => {
  res.json({ catalog: await setCatalog((req.body || {}).catalog, req.user.username) });
}));

/* ------------------------------------------------------------
   Everything below is Admin / Manager only (approve or decline).
   ------------------------------------------------------------ */
// Everyone's bookings: the Admin and employees with the "bookings" power.
const bookingsGate = requirePower('bookings');
const discountDecision = /^\/(discount-requests\/?$|[^/]+\/discount-request\/)/;
router.use(requireAuth, (req, res, next) => (discountDecision.test(req.path) ? next() : bookingsGate(req, res, next)));

// GET /api/reservations - list every reservation request, pending first
router.get('/', wrap(async (req, res) => {
  const reservations = await Reservation.find().sort({ status: 1, createdAt: -1 });

  // Attach the client's display name so the admin doesn't just see a username.
  const usernames = [...new Set(reservations.map(r => r.username).filter(Boolean))];
  const users = await User.find({ username: { $in: usernames } }).select('username name');
  const nameByUsername = Object.fromEntries(users.map(u => [u.username, u.name]));

  const withNames = reservations.map(r => ({
    _id: r._id,
    username: r.username || null,
    clientName: r.clientName || nameByUsername[r.username] || r.username || r.contractNo,
    destination: r.destination,
    start: r.start,
    end: r.end,
    status: r.status,
    createdAt: r.createdAt,
    createdBy: r.createdBy || null, // employee who booked it for the client
    notes: r.notes || '',
    seats: r.seats || 1,
    contractNo: r.contractNo || null,
    travelers: r.travelers || [],
    extraPrices: r.extraPrices || {},
    feeLines: r.feeLines || [],
    nights: r.nights || 0,
    extraNights: r.extraNights || 0,
    room: r.room && r.room.number ? r.room : undefined,
    hotelNames: r.hotelNames || undefined,
    extrasTotal: r.extrasTotal || 0,
    discountAmount: r.discountAmount || 0,
    extrasPaid: r.extrasPaid || 0,
    discountPending: (r.discountRequests || []).some((d) => d.status === 'pending')
  }));

  res.json(withNames);
}));

// GET /api/reservations/discount-requests - Admin: requests waiting for a decision
router.get('/discount-requests', requirePower('approveDiscount'), wrap(async (req, res) => {
  const list = await Reservation.find({ 'discountRequests.status': 'pending', status: { $ne: 'rejected' } }).sort({ updatedAt: -1 }).lean();
  const users = await User.find({ username: { $in: [...new Set(list.map((r) => r.username).filter(Boolean))] } }).select('username name').lean();
  const names = Object.fromEntries(users.map((u) => [u.username, u.name]));
  res.json(list.map((r) => {
    const request = r.discountRequests.find((d) => d.status === 'pending');
    return {
      reservationId: r._id, requestId: request._id,
      clientName: r.clientName || names[r.username] || r.username || r.contractNo,
      contractNo: r.contractNo || null, destination: r.destination, start: r.start, end: r.end,
      status: r.status, travelers: r.travelers || [], extraPrices: r.extraPrices || {}, feeLines: r.feeLines || [], extrasTotal: r.extrasTotal || 0,
      discountAmount: r.discountAmount || 0, request
    };
  }));
}));

// PATCH /api/reservations/:id/discount-request/:requestId  { decision: 'approve'|'reject', amount?, note? } - Admin
// Approving may change the amount; the approved amount replaces any earlier discount on this booking.
router.patch('/:id/discount-request/:requestId', requirePower('approveDiscount'), wrap(async (req, res) => {
  let r;
  try { r = await Reservation.findById(req.params.id); } catch (e) { r = null; }
  const d = r && (r.discountRequests || []).find((x) => String(x._id) === req.params.requestId);
  if (!d) return res.status(404).json({ error: 'Discount request not found.' });
  if (d.status !== 'pending') return res.status(400).json({ error: 'This request was already ' + d.status + '.' });
  // two people for a discount: an employee can't decide their own request (the Admin can)
  if (d.requestedBy === req.user.username && !req.perms.admin) return res.status(403).json({ error: 'Someone else must decide on your own discount request.' });
  const { decision } = req.body || {};
  const note = String((req.body && req.body.note) || '').trim().slice(0, 500);
  if (decision === 'approve') {
    const raw = req.body.amount;
    const amount = raw === undefined || raw === '' || raw === null ? d.amount : Math.round(Number(raw) * 100) / 100;
    if (!Number.isFinite(amount) || amount <= 0) return res.status(400).json({ error: 'Enter the discount to approve.' });
    if (amount > (r.extrasTotal || 0)) return res.status(400).json({ error: `The discount can't be more than the extras (${r.extrasTotal || 0} EGP).` });
    // The client may already have paid part of it; the discount can't push "to pay" below that.
    if ((r.extrasTotal || 0) - amount < (r.extrasPaid || 0) - 0.001) {
      return res.status(400).json({ error: `The client already paid ${r.extrasPaid} EGP, so the discount can be at most ${round2((r.extrasTotal || 0) - (r.extrasPaid || 0))} EGP.` });
    }
    d.amount = amount;
    d.status = 'approved';
    r.discountAmount = amount;
  } else if (decision === 'reject') {
    d.status = 'rejected';
  } else {
    return res.status(400).json({ error: 'Approve or reject.' });
  }
  d.decidedBy = req.user.username;
  d.decidedAt = new Date();
  if (note) d.note = note;
  await r.save();
  res.json(r.toObject());
}));

// (PATCH /:id/confirm was removed: client bookings are confirmed only through the two approvals of /:id/approve.)

// PATCH /api/reservations/:id/cancel - Admin/Manager cancel a booking (bookings need no approval,
// so this is the way to undo one): seats go back, the trip leaves the client's itinerary and
// a shared-room place is freed. Not allowed once payments were recorded on it.
async function cancelHandler(req, res) {
  const reservation = await Reservation.findById(req.params.id).catch(() => null);
  if (!reservation) return res.status(404).json({ error: 'Reservation not found.' });
  if (reservation.status === 'rejected') return res.status(400).json({ error: 'This booking is already cancelled.' });
  if ((reservation.extrasPaid || 0) > 0) {
    return res.status(409).json({ error: 'Payments were recorded on this booking. Remove them first (contract → Bookings).' });
  }
  // The reason is shown to the client on their booking.
  reservation.declineReason = String((req.body && req.body.reason) || '').trim().slice(0, 300) || undefined;
  const wasPending = reservation.status === 'pending';
  if (!await cancelBooking(reservation, req.user.username, reservation.declineReason || 'Booking cancelled.')) {
    return res.status(409).json({ error: 'This booking was cancelled just now.' });
  }
  tellClient(reservation, wasPending ? 'declined' : 'cancelled');
  res.json(reservation);
}
router.patch('/:id/cancel', wrap(cancelHandler));
router.patch('/:id/reject', wrap(cancelHandler)); // older name, same thing

module.exports = router;
