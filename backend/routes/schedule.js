const express = require('express');
const Schedule = require('../models/Schedule');
const { requireAuth, requireRole } = require('../middleware/auth');
const { requirePower } = require('../lib/permissions');

const router = express.Router();
const { wrap } = require('../lib/http');
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// A trip as sent to the browser, with the nights it uses worked out.
const view = (s) => {
  // Trip prices are staff only. Tour guides' names and phones go only to clients booked on the trip
  // (/api/me/trip-now) and to staff (/api/trip-live), never to this public list.
  const { extraPrices, guides, ...o } = s.toObject ? s.toObject() : s;
  return { ...o, tripNights: Schedule.tripNights(o) }; // hotels are chosen on each booking, not on the trip
};

// The public list leaves out the office-only facts: price, flight, airline, trip number, hotel surcharges.
const publicView = (s) => {
  const { price, flight, airline, tripNo, program, ...o } = view(s);
  const city = (c) => (c ? { ...c, hotels: (c.hotels || []).map(({ extra, ...h }) => h) } : c);
  return { ...o, makkah: city(o.makkah), madinah: city(o.madinah) };
};
// ?staff=1 (full trips) and ?all=1 (also departed trips) are for logged-in employees only.
// Only for those whose work uses trips (bookings, trips, follow-up, reports): prices, flights and programs are office-only.
const TRIP_POWERS = ['reserve', 'discount', 'payment', 'bookings', 'approve', 'schedule', 'tripUpdates', 'reports'];
const staffList = (req, res, next) => (req.query.all === '1' || req.query.staff === '1'
  ? requireAuth(req, res, () => (req.user.role === 'client' ? res.status(403).json({ error: 'You do not have permission to perform this action.' })
    : require('../lib/permissions').contractPermsFor(req.user).then((p) => (p.admin || TRIP_POWERS.some((k) => p[k])
      ? next() : res.status(403).json({ error: 'Your account does not work with trips.' }))).catch(next)))
  : next());

// GET /api/schedule - public, upcoming departures only (start date today or later).
router.get('/', staffList, wrap(async (req, res) => {
  const today = new Date().toLocaleDateString('en-CA'); // "YYYY-MM-DD", same format as start
  const filter = req.query.all === '1' ? {} : { start: { $gte: today } };
  const schedule = await Schedule.find(filter).sort({ start: 1 }).lean();
  res.json(schedule.map(req.user ? view : publicView));
}));

/** The trip fields from the staff form. Returns { fields } or { error }. */
function fieldsFrom(body) {
  const { destination, description, start, end, seats } = body || {};
  if (!destination || !start || !end) return { error: 'Destination, start date and end date are required.' };
  if (!DATE.test(start) || !DATE.test(end)) return { error: 'Enter the dates as dates.' };
  if (end < start) return { error: 'The return date is before the departure date.' };
  // Trips are always 9 or 18 nights, and the return date is the depart date + those nights.
  const nights = Number(body.nights);
  if (nights !== 9 && nights !== 18) return { error: 'Choose the trip length: 9 or 18 nights.' };
  const back = new Date(start + 'T00:00:00Z'); back.setUTCDate(back.getUTCDate() + nights);
  if (end !== back.toISOString().slice(0, 10)) return { error: `The return date must be ${nights} nights after the departure date.` };
  const seatCount = seats === undefined || seats === '' || seats === null ? 0 : Number(seats);
  if (!Number.isInteger(seatCount) || seatCount < 0 || seatCount > 5000) return { error: 'Seats: a whole number from 0 to 5000.' };
  const hotelNights = (Number(body.makkah && body.makkah.nights) || 0) + (Number(body.madinah && body.madinah.nights) || 0);
  if (hotelNights > nights) return { error: `Makkah + Madinah nights (${hotelNights}) are more than the trip's ${nights} nights.` };
  const str = (v, max = 120) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '').trim().slice(0, max);
  const num = (v, max) => { const n = Number(v); return v === '' || v == null || !Number.isFinite(n) || n < 0 ? undefined : Math.min(max, Math.round(n)); };
  // A city: its hotel choices (first = default), nights and check-in. Old forms send one `hotel` name.
  const hotel = (h) => {
    h = h || {};
    let hotels = (Array.isArray(h.hotels) ? h.hotels : h.hotel ? [{ name: h.hotel }] : [])
      .map((x) => ({ name: str(x && x.name), stars: num(x && x.stars, 7), extra: Math.max(0, Math.round((Number(x && x.extra) || 0) * 100) / 100) }))
      .filter((x) => x.name).slice(0, 20);
    const seen = new Set();
    hotels = hotels.filter((x) => (seen.has(x.name) ? false : seen.add(x.name)));
    const out = { hotel: hotels[0] ? hotels[0].name : undefined, hotels: hotels.length ? hotels : undefined, nights: num(h.nights, 60), from: DATE.test(h.from || '') ? h.from : undefined };
    return out.hotel || out.nights || out.from ? out : undefined;
  };
  return {
    fields: {
      destination: typeof destination === 'object' ? destination : { en: destination, ar: destination },
      description: typeof description === 'object' ? description : { en: description || '', ar: description || '' },
      start, end,
      seats: seatCount,
      tripNo: str(body.tripNo, 30) || undefined,
      airline: str(body.airline, 60) || undefined,
      flight: str(body.flight, 200) || undefined,
      hotelsLevel: num(body.hotelsLevel, 7),
      makkah: hotel(body.makkah),
      madinah: hotel(body.madinah),
      nights
    }
  };
}

// POST /api/schedule - staff only
router.post('/', requireAuth, requirePower('schedule'), wrap(async (req, res) => {
  const { fields, error } = fieldsFrom(req.body);
  if (error) return res.status(400).json({ error });
  const entry = await Schedule.create({ ...fields, price: Number(req.body.price) || 0 });
  require('../lib/push').notifyAllClients('newTrip', { id: entry._id, destination: entry.destination, start: entry.start });
  res.status(201).json(view(entry));
}));

// PUT /api/schedule/:id - staff only, update an existing departure
router.put('/:id', requireAuth, requirePower('schedule'), wrap(async (req, res) => {
  const { fields, error } = fieldsFrom(req.body);
  if (error) return res.status(400).json({ error });
  const $set = {}, $unset = {};
  Object.entries(fields).forEach(([k, v]) => { if (v === undefined) $unset[k] = 1; else $set[k] = v; });
  // Trips no longer carry a price; keep any old value unless one is sent.
  if (req.body.price !== undefined) $set.price = Number(req.body.price) || 0;
  // Seats left go down with every booking. The form says how many it showed when opened (seatsWas),
  // so only the change typed is applied and seats booked meanwhile stay taken. No seats sent: unchanged.
  let $inc;
  const was = Number(req.body.seatsWas);
  if (req.body.seats === undefined) delete $set.seats;
  else if (req.body.seatsWas !== undefined && Number.isFinite(was)) {
    const change = $set.seats - Math.round(was);
    delete $set.seats;
    if (change) $inc = { seats: change };
  }
  const update = { $set, ...(Object.keys($unset).length ? { $unset } : {}), ...($inc ? { $inc } : {}) };
  let entry = await Schedule.findByIdAndUpdate(req.params.id, update, { new: true }).catch(() => null);
  if (!entry) return res.status(404).json({ error: 'Departure not found.' });
  if (entry.seats < 0) entry = await Schedule.findByIdAndUpdate(entry._id, { $set: { seats: 0 } }, { new: true });
  res.json(view(entry));
}));

// PUT /api/schedule/:id/program - the printed trip program (its own route: the trip form's PUT unsets what it doesn't send)
router.put('/:id/program', requireAuth, requirePower('schedule'), wrap(async (req, res) => {
  const b = req.body || {};
  const str = (v, max) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '').trim().slice(0, max);
  const rules = (Array.isArray(b.rules) ? b.rules : []).map((x) => str(x, 300)).filter(Boolean).slice(0, 20);
  const reps = (Array.isArray(b.reps) ? b.reps : []).map((x) => ({ name: str(x && x.name, 60), phone: str(x && x.phone, 30) }))
    .filter((x) => x.name || x.phone).slice(0, 4);
  if (reps.some((x) => x.phone && !/^[+\d][\d\s-]{5,}$/.test(x.phone))) return res.status(400).json({ error: 'Enter the phone numbers as numbers.' });
  const program = { rules: rules.length ? rules : undefined, reps: reps.length ? reps : undefined, notes: str(b.notes, 500) || undefined };
  const update = program.rules || program.reps || program.notes ? { $set: { program } } : { $unset: { program: 1 } };
  const entry = await Schedule.findByIdAndUpdate(req.params.id, update, { new: true }).catch(() => null);
  if (!entry) return res.status(404).json({ error: 'Departure not found.' });
  res.json(view(entry));
}));

/* ---------------- trip photos (public, shown on the trip cards) ---------------- */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { sniff } = require('../lib/privateDocs');
const PHOTO_DIR = path.join(__dirname, '..', 'uploads', 'trips');
const MAX_PHOTOS = 20;
const photoUpload = multer({ storage: multer.memoryStorage(), limits: require('../lib/security').uploadLimits(6 * 1024 * 1024, 10) });
const removePhotoFile = (file) => fs.promises.unlink(path.join(PHOTO_DIR, path.basename(file))).catch(() => {});

// POST /api/schedule/:id/photos (multipart: file, caption) - staff who manage trips
router.post('/:id/photos', requireAuth, requirePower('schedule'), (req, res, next) => {
  photoUpload.single('file')(req, res, (err) => (err ? res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'The photo is too big (6 MB at most).' : 'Could not read the photo.' }) : next()));
}, wrap(async (req, res) => {
  const trip = await Schedule.findById(req.params.id).catch(() => null);
  if (!trip) return res.status(404).json({ error: 'Departure not found.' });
  if ((trip.photos || []).length >= MAX_PHOTOS) return res.status(400).json({ error: `A trip can have up to ${MAX_PHOTOS} photos.` });
  const type = req.file && sniff(req.file.buffer);
  const data = type && type.mime !== 'application/pdf' && require('../lib/imageMeta').stripImageMeta(req.file.buffer, type.mime); // published: without its hidden details
  if (!data) return res.status(400).json({ error: 'Upload a photo (JPG, PNG or WEBP).' });
  await fs.promises.mkdir(PHOTO_DIR, { recursive: true });
  const file = crypto.randomBytes(12).toString('hex') + '.' + type.ext;
  await fs.promises.writeFile(path.join(PHOTO_DIR, file), data);
  const caption = String((req.body && req.body.caption) || '').trim().slice(0, 120) || undefined;
  const updated = await Schedule.findOneAndUpdate(
    { _id: trip._id, $expr: { $lt: [{ $size: { $ifNull: ['$photos', []] } }, MAX_PHOTOS] } },
    { $push: { photos: { file, caption } } }, { new: true }
  );
  if (!updated) { removePhotoFile(file); return res.status(400).json({ error: `A trip can have up to ${MAX_PHOTOS} photos.` }); }
  res.status(201).json(view(updated));
}));

// DELETE /api/schedule/:id/photos/:photoId
router.delete('/:id/photos/:photoId', requireAuth, requirePower('schedule'), wrap(async (req, res) => {
  const trip = await Schedule.findById(req.params.id).catch(() => null);
  const photo = trip && (trip.photos || []).find((p) => String(p._id) === req.params.photoId);
  if (!photo) return res.status(404).json({ error: 'Photo not found.' });
  trip.photos = trip.photos.filter((p) => String(p._id) !== req.params.photoId);
  await trip.save();
  removePhotoFile(photo.file);
  res.json(view(trip));
}));

// DELETE /api/schedule/:id - staff only
router.delete('/:id', requireAuth, requirePower('schedule'), wrap(async (req, res) => {
  const trip = await Schedule.findById(req.params.id).catch(() => null);
  if (!trip) return res.status(404).json({ error: 'Departure not found.' });
  // Bookings hold seats and contract nights: they must be cancelled first (which gives the nights back).
  const active = await require('../models/Reservation').countDocuments({ scheduleId: trip._id, status: { $ne: 'rejected' } });
  if (active) return res.status(409).json({ error: `This trip still has ${active} booking(s). Cancel them first, then delete the trip.` });
  await Schedule.deleteOne({ _id: trip._id });
  // A booking made in the moment between the check and the delete: cancel it, so its nights go back.
  const { cancelBooking } = require('../lib/bookingCore');
  for (const r of await require('../models/Reservation').find({ scheduleId: trip._id, status: { $ne: 'rejected' } })) {
    await cancelBooking(r, req.user.username, 'The trip was deleted.');
  }
  ((trip && trip.photos) || []).forEach((p) => removePhotoFile(p.file)); // its photos go too
  res.json({ success: true });
}));

module.exports = router;
