// Booking a trip on a contract, confirming it, and cancelling it.
// Shared by the booking window (routes/reservations.js) and Shared Rooms (routes/rooms.js).

const Reservation = require('../models/Reservation');
const Schedule = require('../models/Schedule');
const Contract = require('../models/Contract');
const Trip = require('../models/Trip');
const { AGES, EXTRA_PERSON, getCatalog, withTripPrices, snapshotOf, feesFor, extrasOf } = require('./bookingPrices');
const { computeContract } = require('./contractCalc');

// Without a "Pax" on the contract (or above it, when the "Extra person" fee is on), up to this many travellers.
const NO_CONTRACT_MAX = 10;
const MAX_EXTRA_NIGHTS = 60;

// There is no approval step: every booking is confirmed as soon as it's made.
// (Staff can still cancel a booking afterwards.)

const clientNameOf = (c) => (c.client && c.client.name) || c.contractNo;
const todayStr = () => new Date().toLocaleDateString('en-CA');

/**
 * Clean up the travellers sent by the browser: name, age group and the extras ticked
 * (only extras that are on). Travellers above the contract's persons are "extra persons".
 */
// A gift guest only pays the ticket, visa and barcode: no other extras.
const GIFT_EXTRAS = ['visa', 'visaOnly', 'ticket'];

function cleanTravelers(raw, catalog, pax, gift) {
  const allowed = new Set(catalog.filter((x) => x.active && x.key !== EXTRA_PERSON && (!gift || GIFT_EXTRAS.includes(x.key))).map((x) => x.key));
  return raw.map((x, i) => ({
    name: String((x && x.name) || '').trim().slice(0, 100),
    brought: { passport: !!(x && x.brought && x.brought.passport), photo: !!(x && x.brought && x.brought.photo) },
    age: AGES.includes(x && x.age) ? x.age : 'adult',
    extras: [...new Set(extrasOf(x).filter((k) => allowed.has(k)))],
    extraPerson: !!(pax && i >= pax)
  }));
}

/** Rooms per city: six counts (1-bed ... 6-bed rooms). Returns undefined when nothing was given. */
function cleanRoomPlan(raw) {
  if (!raw || typeof raw !== 'object') return undefined;
  const one = (a) => (Array.isArray(a) ? Array.from({ length: 6 }, (_, i) => Math.max(0, Math.min(50, parseInt(a[i], 10) || 0))) : undefined);
  const makkah = one(raw.makkah), madinah = one(raw.madinah);
  const any = (a) => a && a.some((n) => n > 0);
  if (!any(makkah) && !any(madinah)) return undefined;
  return { makkah: any(makkah) ? makkah : undefined, madinah: any(madinah) ? madinah : undefined };
}

/** How many rooms a booking takes: the most rooms it needs in either city (at least 1). */
/** The usual rooms for these travellers (as the website shows): one room for up to 6 people, rooms of 4 above that; infants not counted. */
function defaultRoomPlan(travelers) {
  let n = travelers.filter((t) => t.age !== 'infant').length || 1;
  const plan = [0, 0, 0, 0, 0, 0];
  while (n > 0) { const take = n > 6 ? 4 : n; plan[take - 1]++; n -= take; }
  return { makkah: plan, madinah: plan };
}

function roomsIn(plan) {
  const sum = (a) => (a || []).reduce((s, n) => s + (n || 0), 0);
  return Math.max(1, sum(plan && plan.makkah), sum(plan && (plan.madinah || plan.makkah)));
}

/**
 * Nights a booking takes from its contract: each city's nights times the rooms there
 * (one room for 9 nights = 9; two rooms = 18). Without city nights, the trip's nights times the rooms.
 */
function nightsForRooms(schedule, plan) {
  const sum = (a) => (a || []).reduce((s, n) => s + (n || 0), 0);
  const mk = Number(schedule.makkah && schedule.makkah.nights) || 0;
  const md = Number(schedule.madinah && schedule.madinah.nights) || 0;
  const mkRooms = Math.max(1, sum(plan && plan.makkah));
  const mdRooms = Math.max(1, sum(plan && (plan.madinah || plan.makkah)));
  if ((mk || md) && !Number(schedule.nights)) return mk * mkRooms + md * mdRooms;
  return Schedule.tripNights(schedule) * roomsIn(plan);
}

/** Most travellers that can be booked on this contract. */
function maxTravelersFor(c, catalog) {
  // More people than the contract covers can always be booked (they're "extra persons" and pay
  // the extra-person price when it's on). A gift guest is one person.
  if (c.gift) return c.pax || 1;
  return Math.max(c.pax || 0, NO_CONTRACT_MAX);
}

/**
 * Book a trip on a contract: one seat per traveller. Returns { status, body, reservation } ready to send.
 * `extra` adds fields to the reservation (e.g. room). Options: extraNights, roomPlan.
 */
/**
 * The hotels typed on a booking (or a shared room): { makkah: [names], madinah: [names] }.
 * There can be several hotels in each city. Returns undefined when nothing was given.
 */
function cleanHotelNames(asked) {
  if (!asked || typeof asked !== 'object') return undefined;
  const one = (v) => [...new Set((Array.isArray(v) ? v : [v]).map((x) => String(x == null ? '' : x).trim().slice(0, 80)).filter(Boolean))].slice(0, 6);
  const out = { makkah: one(asked.makkah), madinah: one(asked.madinah) };
  return out.makkah.length || out.madinah.length ? out : undefined;
}

// needsApproval: a client's own booking stays "pending" (seats and nights held) until Customer Service approves it.
// gender ('men'/'women'): for a one-person contract booked alone, who goes into a shared room (else read from the national ID).
async function bookOnContract({ user, contract: c, scheduleId, travelers: rawList, notes, extra = {}, extraNights, roomPlan, hotels: askedHotels, needsApproval = false, gender: askedGender }) {
  if (computeContract(c.toObject ? c.toObject() : c).status === 'cancelled') {
    return { status: 400, body: { error: `Contract ${c.contractNo} is cancelled.` } };
  }
  if (c.blocked && c.blocked.at) {
    // the reason is a staff note: a client is only told it is blocked
    if (user && user.role === 'client') return { status: 403, body: { error: 'This contract is on hold. Please contact us.' } };
    return { status: 403, body: { error: `Contract ${c.contractNo} is blocked${c.blocked.reason ? ': ' + c.blocked.reason : ''}. Ask the Admin.` } };
  }
  // the nights balance: the client (own contract), or staff who may see the nights section
  const { contractPermsFor, isOwnContract } = require('./permissions');
  const seesNights = !user || user.role === 'client' || isOwnContract(user, c)
    || await contractPermsFor(user).then((p) => p.admin || (p.sections || []).includes('nights'));
  const catalog = await getCatalog();
  const maxTravelers = maxTravelersFor(c, catalog);
  const raw = Array.isArray(rawList) && rawList.length ? rawList : [{ name: clientNameOf(c) }];
  if (raw.length > maxTravelers) {
    return { status: 400, body: { error: c.pax && maxTravelers === c.pax ? `Contract ${c.contractNo} covers ${c.pax} person(s) per trip.` : `You can book up to ${maxTravelers} travellers.` } };
  }
  const travelers = cleanTravelers(raw, catalog, c.pax, c.gift);
  // "brought" means staff received the paper by hand: only staff tick it (a client uploads instead)
  if (user.role === 'client') travelers.forEach((t) => { t.brought = { passport: false, photo: false }; });
  // Names may be left empty and added later on the booking.
  // A one-person contract booked alone goes into a shared room: men or women.
  const shared = require('./sharedRooms');
  const toSharedRoom = !extra.room && shared.needsSharedRoom(c, travelers);
  // men or women: from the national ID when it tells (a client can't pick the other); the choice only when it doesn't
  const idGender = shared.genderFromId(c.client && c.client.idNumber);
  const roomGender = toSharedRoom ? ((user && user.role === 'client' && idGender) ? idGender : (['men', 'women'].includes(askedGender) ? askedGender : idGender)) : null;
  if (toSharedRoom && !roomGender) return { status: 400, body: { error: 'Choose Men or Women: a one-person contract goes into a shared room.', field: 'gender' } };
  const xNights = Math.max(0, Math.min(MAX_EXTRA_NIGHTS, parseInt(extraNights, 10) || 0));

  let schedule;
  try { schedule = await Schedule.findById(scheduleId); } catch (e) { schedule = null; }
  if (!schedule) return { status: 404, body: { error: 'Trip not found.' } };
  if (schedule.start < todayStr()) return { status: 400, body: { error: 'This trip has already departed.' } };

  const already = await Reservation.findOne({ contractNo: c.contractNo, scheduleId: schedule._id, status: { $in: ['pending', 'confirmed'] } });
  if (already) return { status: 409, body: { error: `Contract ${c.contractNo} already has a booking on this trip.` } };

  // only staff choose hotels: a client's own text would become a shared room's hotels for everyone in it
  const hotelNames = cleanHotelNames(user && user.role === 'client' ? null : askedHotels);
  // extra fees per traveller at this trip's prices (or the general ones), frozen on this booking
  const prices = snapshotOf(withTripPrices(catalog, schedule));
  const fees = feesFor(travelers, prices, xNights);
  const nights = Schedule.tripNights(schedule);
  // A client's own booking: the server works out the rooms (they set how many nights are taken).
  const plan = needsApproval ? defaultRoomPlan(travelers) : cleanRoomPlan(roomPlan);
  // Nights are per room: the contract's nights cover the whole family in one room; a second room
  // on the same trip uses the nights again. Gift guests have no nights to take from.
  const nightsCharged = c.gift ? 0 : nightsForRooms(schedule, plan);
  const rooms = roomsIn(plan);

  // Take the nights first (atomically): a contract without enough nights left is finished.
  const hasNights = (c.nights || 0) > 0;
  if (nightsCharged && hasNights) {
    const ok = await Contract.updateOne(
      { contractNo: c.contractNo, $expr: { $gte: [{ $subtract: [{ $subtract: [{ $ifNull: ['$nights', 0] }, { $ifNull: ['$nightsUsed', 0] }] }, { $ifNull: ['$websiteNights', 0] }] }, nightsCharged] } },
      { $inc: { websiteNights: nightsCharged } }
    );
    if (!ok.modifiedCount) {
      const left = computeContract(c).nightsBalance;
      return { status: 400, body: { error: !seesNights ? `Contract ${c.contractNo} doesn't have enough nights left for this booking.` : left > 0
        ? `Contract ${c.contractNo} has only ${left} night(s) left; this booking needs ${nightsCharged} (${rooms} room(s)).`
        : `Contract ${c.contractNo} is finished: all its nights are used.`, field: 'nights' } };
    }
  } else if (nightsCharged) {
    await Contract.updateOne({ contractNo: c.contractNo }, { $inc: { websiteNights: nightsCharged } });
  }
  const giveNightsBack = () => (nightsCharged ? Contract.updateOne({ contractNo: c.contractNo }, { $inc: { websiteNights: -nightsCharged } }) : null);

  // Take all the seats atomically so two people can't book the last ones at the same time.
  const seatsNeeded = travelers.length;
  const taken = await Schedule.findOneAndUpdate({ _id: schedule._id, seats: { $gte: seatsNeeded } }, { $inc: { seats: -seatsNeeded } }, { new: true });
  if (!taken) {
    await giveNightsBack();
    return { status: 400, body: { error: seatsNeeded > 1 ? `Not enough seats: this trip has ${schedule.seats} left and you need ${seatsNeeded}.` : 'No seats left on this trip.' } };
  }

  const giveSeatsBack = () => Schedule.updateOne({ _id: schedule._id }, { $inc: { seats: seatsNeeded } });

  let reservation;
  try {
    reservation = await Reservation.create({
    username: c.username || undefined, // if linked, the client also sees it in their portal
    clientName: clientNameOf(c),
    contractNo: c.contractNo,
    scheduleId: schedule._id,
    activeKey: Reservation.activeKeyOf(c.contractNo, schedule._id),
    destination: schedule.destination.en || schedule.destination.ar || 'Trip',
    start: schedule.start,
    end: schedule.end,
    status: 'pending',
    createdBy: user.username,
    staffAlert: user.role !== 'client' || undefined, // an employee booked it: tell the Archive
    notes: notes ? String(notes).trim().slice(0, 500) : undefined,
    seats: seatsNeeded,
    travelers,
    extraPrices: prices,
    feeLines: fees.lines,
    extrasTotal: fees.total,
    nights,
    nightsCharged,
    extraNights: xNights,
    roomPlan: plan,
    hotelNames,
    ...extra
    });
  } catch (err) {
    // Anything went wrong: the seats and nights taken above go back.
    await giveSeatsBack();
    await giveNightsBack();
    // The same contract was booked on this trip a moment ago (e.g. a double click).
    if (err && err.code === 11000) return { status: 409, body: { error: `Contract ${c.contractNo} already has a booking on this trip.` } };
    throw err;
  }
  // The trip was deleted while this booking was being made (routes/schedule.js cancels the ones
  // it finds; this catches one saved just after): cancel it, so the nights go back.
  if (!(await Schedule.exists({ _id: schedule._id }))) {
    await cancelBooking(reservation, user.username, 'The trip was deleted.');
    return { status: 404, body: { error: 'Trip not found.' } };
  }
  // Into a shared room on the trip (a room with a free bed, or a new one).
  if (toSharedRoom) {
    try {
      const room = await shared.placeInSharedRoom({ schedule, gender: roomGender, hotelNames,
        member: { contractNo: c.contractNo, clientName: clientNameOf(c), reservationId: reservation._id, addedBy: user.username } });
      reservation.room = { roomId: room._id, number: room.number, gender: room.gender };
      // everyone in a room stays at the room's hotels
      if (room.hotelNames && ((room.hotelNames.makkah || []).length || (room.hotelNames.madinah || []).length)) reservation.hotelNames = room.hotelNames;
      await reservation.save();
    } catch (err) {
      await cancelBooking(reservation, user.username, 'Could not place in a shared room.');
      console.error('Shared room:', err && err.message); // the details stay in the server log
      return { status: 500, body: { error: 'Could not place the client in a shared room. Please try again.' } };
    }
  }
  if (!needsApproval) await confirmReservation(reservation); // staff bookings need no approval
  // A client's request: tell the staff on their phones (doesn't hold up the booking).
  else require('./push').notifyNewBooking(reservation).catch((err) => console.warn('Booking notification failed:', err.message));
  // An employee booked it: tell the Archive.
  if (reservation.staffAlert) require('./push').notifyStaffBooking(reservation).catch((err) => console.warn('Booking notification failed:', err.message));
  const before = computeContract(c).nightsBalance;
  return { status: 201, body: { ...reservation.toObject(), seatsLeft: taken.seats, nightsLeft: hasNights && seesNights ? before - nightsCharged : null, warnings: [] }, reservation };
}

/**
 * Mark a reservation confirmed and, if it is tied to a client website account,
 * add the trip to that client's itinerary. Every new booking goes through this.
 */
async function confirmReservation(reservation) {
  // Only one approval wins (two clicks at once would add the trip to the client's list twice).
  const claimed = await Reservation.updateOne({ _id: reservation._id, status: 'pending' }, { $set: { status: 'confirmed' } });
  if (!claimed.modifiedCount) return false;
  // e.g. "Travellers: Ahmed (Breakfast, Train); Mona [child] (Breakfast)"
  const label = (k) => {
    const p = reservation.extraPrices && reservation.extraPrices[k];
    return (p && typeof p === 'object' && p.en) || k;
  };
  const travelersText = (reservation.travelers || []).length
    ? ' Travellers: ' + reservation.travelers.map((x) => {
      const extras = extrasOf(x).map(label);
      return x.name + (x.age && x.age !== 'adult' ? ` [${x.age}]` : '') + (extras.length ? ` (${extras.join(', ')})` : '');
    }).join('; ') + '.'
    : '';
  // Add it to the client's trips only if the booking is tied to a website account. If that fails,
  // the booking goes back to waiting, so it is never confirmed without the client's trip.
  // The client sees this note: no staff notes, fees, discounts or staff usernames (Customer Service tells the fees).
  if (reservation.username) await Trip.create({
    username: reservation.username,
    destination: reservation.destination,
    notes: reservation.createdBy
      ? (reservation.createdBy === reservation.username ? 'Booked by you and approved.' : 'Booked by our team for you.') + travelersText
      : 'Confirmed from a client website reservation.',
    start: reservation.start,
    end: reservation.end,
    reservationId: reservation._id,
    contractNo: reservation.contractNo || ''
  }).catch(async (err) => {
    await Reservation.updateOne({ _id: reservation._id, status: 'confirmed' }, { $set: { status: 'pending' } });
    throw err;
  });

  reservation.status = 'confirmed';
  await reservation.save(); // also saves what the caller set (e.g. approvedBy)
  return true;
}

/**
 * Cancel a booking (pending or confirmed): give its seats and nights back, close open discount
 * requests and take the trip off the client's itinerary. Status becomes "rejected".
 */
async function cancelBooking(reservation, byUsername, reason, { onlyPending = false } = {}) {
  // Claim the cancel in one step: if two cancels arrive at once, only the first gives seats and
  // nights back. The status it had just before decides what to undo. onlyPending: only while it
  // still waits for approval (so a decline can't cross an approval made at the same moment).
  const before = await Reservation.findOneAndUpdate(
    { _id: reservation._id, status: onlyPending ? 'pending' : { $ne: 'rejected' } },
    { $set: { status: 'rejected' }, $unset: { activeKey: 1 } },
    { new: false, projection: { status: 1 } }
  ).lean();
  if (!before) return false; // someone else cancelled (or approved) it just now: nothing to undo
  if (reservation.scheduleId) {
    await Schedule.updateOne({ _id: reservation.scheduleId }, { $inc: { seats: reservation.seats || 1 } });
  }
  if (reservation.nightsCharged && reservation.contractNo) {
    await Contract.updateOne({ contractNo: reservation.contractNo }, { $inc: { websiteNights: -reservation.nightsCharged } });
  }
  if (before.status === 'confirmed' && reservation.username) {
    // this booking's trip (older trips got their booking noted at start-up, linkOldTrips)
    await Trip.deleteMany({ reservationId: reservation._id });
  }
  reservation.status = 'rejected';
  reservation.activeKey = undefined;
  (reservation.discountRequests || []).forEach((d) => {
    if (d.status === 'pending') { d.status = 'rejected'; d.decidedBy = byUsername; d.decidedAt = new Date(); d.note = reason; }
  });
  await reservation.save();
  // Booked through a shared room: free their place in the room.
  if (reservation.room && reservation.room.roomId) {
    await require('../models/Room').updateOne({ _id: reservation.room.roomId }, { $pull: { members: { reservationId: reservation._id } } });
  }
  return true;
}

/**
 * Start-up check: make every contract's websiteNights match its standing bookings,
 * and move old bookings (breakfast: true, ...) to the new extras list.
 */
async function syncBookingData() {
  const col = Reservation.collection;
  for (const r of await col.find({ 'travelers.0': { $exists: true }, 'travelers.extras': { $exists: false } }).toArray()) {
    await col.updateOne({ _id: r._id }, { $set: { travelers: r.travelers.map((t) => ({ name: t.name, age: 'adult', extras: extrasOf(t), extraPerson: false })) } });
  }
  // Standing bookings carry the key that stops double bookings; cancelled ones don't.
  await col.updateMany({ status: 'rejected', activeKey: { $exists: true } }, { $unset: { activeKey: 1 } });
  await Reservation.createIndexes();
  for (const r of await col.find({ status: { $in: ['pending', 'confirmed'] }, activeKey: { $exists: false }, contractNo: { $nin: [null, ''] }, scheduleId: { $ne: null } }).project({ contractNo: 1, scheduleId: 1 }).toArray()) {
    try { await col.updateOne({ _id: r._id }, { $set: { activeKey: Reservation.activeKeyOf(r.contractNo, r.scheduleId) } }); }
    catch (e) { if (e.code === 11000) console.warn(`Contract ${r.contractNo} has two standing bookings on the same trip (booking ${r._id}); please cancel one.`); else throw e; }
  }
  const sums = await Reservation.aggregate([
    { $match: { status: { $ne: 'rejected' }, contractNo: { $nin: [null, ''] }, nightsCharged: { $gt: 0 } } },
    { $group: { _id: '$contractNo', n: { $sum: '$nightsCharged' } } }
  ]);
  const want = new Map(sums.map((s) => [s._id, s.n]));
  await Contract.updateMany({ websiteNights: { $nin: [0, null] }, contractNo: { $nin: [...want.keys()] } }, { $set: { websiteNights: 0 } });
  for (const [no, n] of want) await Contract.updateOne({ contractNo: no, websiteNights: { $ne: n } }, { $set: { websiteNights: n } });
}

/**
 * Older trips (made before trips noted their booking): find their confirmed booking once, by the same account,
 * place and dates, and note its booking and contract. A trip with no such booking was added by staff: noted as none.
 */
/** The traveller names in a trip's note ("... Travellers: A [child] (extras); B."), or null. */
function travellersInNote(notes) {
  const m = /Travellers: (.*)\.$/.exec(notes || '');
  return m ? m[1].split('; ').map((x) => x.replace(/ \(.*\)$/, '').replace(/ \[[^\]]*\]$/, '')) : null;
}
const BOOKING_NOTE = /^(Booked by you and approved\.|Booked by our team for you\.|Confirmed from a client website reservation\.)/; // the notes confirmReservation writes
const sameNames = (a, b) => !!a && a.length === b.length && [...a].sort().join('\n') === [...b].sort().join('\n');

async function linkOldTrips() {
  const old = await Trip.find({ contractNo: { $exists: false } }).select('username destination start end notes').sort({ createdAt: 1 }); // not lean: notes decrypted
  const used = await Trip.distinct('reservationId', { reservationId: { $exists: true } }); // one booking, one trip
  for (const t of old) {
    const found = await Reservation.find({ username: t.username, destination: t.destination, start: t.start, end: t.end, status: 'confirmed', _id: { $nin: used } })
      .sort({ createdAt: 1 }).select('_id contractNo travelers');
    let r = null, set;
    // not written by a booking: added by staff, takes no booking; but if a booking has the same place and dates
    // (a note that couldn't be read, say), it's unclear: hidden until checked
    if (!BOOKING_NOTE.test(t.notes || '')) {
      set = found.length ? { contractNo: '', linkPending: true } : { contractNo: '' };
      if (found.length) console.warn('Trip ' + t._id + ': note not from a booking, but a booking matches; hidden until checked');
    }
    else {
      // the bookings whose travellers are exactly those in the note (a note without travellers: any of them)
      const names = travellersInNote(t.notes);
      const exact = names ? found.filter((x) => sameNames(names, (x.travelers || []).map((v) => v.name))) : found;
      const nos = [...new Set(exact.map((x) => x.contractNo || ''))];
      if (exact.length === 1) r = exact[0];
      // unsure: all on one contract -> that contract; otherwise hidden (never shown to a possibly wrong account)
      else set = exact.length && nos.length === 1 ? { contractNo: nos[0] } : { contractNo: '', linkPending: true };
      if (set) console.warn('Trip ' + t._id + ': no single booking matches; ' + (set.linkPending ? 'hidden until checked' : 'given its contract'));
    }
    if (r) used.push(r._id);
    await Trip.updateOne({ _id: t._id, contractNo: { $exists: false } }, { $set: set || { reservationId: r._id, contractNo: r.contractNo || '' } }, { timestamps: false });
  }
  return old.length;
}

module.exports = { linkOldTrips, NO_CONTRACT_MAX, GIFT_EXTRAS, clientNameOf, cleanTravelers, maxTravelersFor, cleanHotelNames, nightsForRooms, roomsIn, bookOnContract, confirmReservation, cancelBooking, syncBookingData };
