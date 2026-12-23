// Trip follow-up: statuses and messages for everyone on a trip, sent as phone notifications now or at
// a chosen time. Every 30 seconds the server sends what is due (each update is sent once only).

const TripUpdate = require('../models/TripUpdate');
const Schedule = require('../models/Schedule');
const Reservation = require('../models/Reservation');
const Contract = require('../models/Contract');

// The site's wording for the built-in statuses (the Admin can rename them, hide them and add more
// in Staff → Dropdown lists → "Trip statuses").
const STATUS_LABELS = {
  office: { en: 'Meeting at the office', ar: 'التجمع في مقر الشركة' },
  airport: { en: 'At the airport', ar: 'في المطار' },
  flight: { en: 'Flight took off', ar: 'أقلعت الطائرة' },
  arrivedJeddah: { en: 'Arrived in Jeddah', ar: 'الوصول إلى جدة' },
  arrivedMadinahAirport: { en: 'Arrived at Madinah airport', ar: 'الوصول إلى مطار المدينة' },
  busMakkah: { en: 'On the bus to Makkah', ar: 'في الباص إلى مكة المكرمة' },
  hotelMakkah: { en: 'Arrived at the hotel in Makkah', ar: 'الوصول إلى فندق مكة' },
  umrah: { en: 'Performing Umrah', ar: 'أداء مناسك العمرة' },
  haram: { en: 'Prayer at the Grand Mosque', ar: 'الصلاة في المسجد الحرام' },
  ziyaratMakkah: { en: 'Visiting the holy sites of Makkah', ar: 'زيارة المزارات في مكة' },
  rest: { en: 'Free time / rest', ar: 'وقت حر / راحة' },
  busMadinah: { en: 'On the bus to Madinah', ar: 'في الباص إلى المدينة المنورة' },
  hotelMadinah: { en: 'Arrived at the hotel in Madinah', ar: 'الوصول إلى فندق المدينة' },
  rawdah: { en: 'Visiting the Rawdah', ar: 'زيارة الروضة الشريفة' },
  uhud: { en: 'Going to Mount Uhud', ar: 'التوجه إلى جبل أحد' },
  quba: { en: 'Visiting Quba Mosque', ar: 'زيارة مسجد قباء' },
  ziyaratMadinah: { en: 'Visiting the holy sites of Madinah', ar: 'زيارة المزارات في المدينة' },
  checkout: { en: 'Hotel check-out', ar: 'مغادرة الفندق' },
  busAirport: { en: 'On the bus to the airport', ar: 'في الباص إلى المطار' },
  flightHome: { en: 'Flight home took off', ar: 'إقلاع طائرة العودة' },
  arrivedHome: { en: 'Arrived home safely', ar: 'الوصول بحمد الله' }
};
const STATUS_KEYS = Object.keys(STATUS_LABELS);

/** A status's name in both languages: the Admin's wording, else the built-in one. */
async function statusLabel(key) {
  const lists = await require('./dropdowns').getLists();
  const o = (lists.tripStatus || []).find((x) => String(x.value) === String(key));
  const def = STATUS_LABELS[key] || { en: String(key || ''), ar: String(key || '') };
  return {
    en: (o && (o.en || (!o.builtIn && o.ar))) || def.en,
    ar: (o && (o.ar || (!o.builtIn && o.en))) || def.ar
  };
}

/** Who is on the trip: confirmed bookings, and the client accounts to notify (booking's or contract's). */
async function travellersOf(scheduleId) {
  const bookings = await Reservation.find({ scheduleId, status: 'confirmed' }).select('username contractNo seats').lean();
  const nos = [...new Set(bookings.map((b) => b.contractNo).filter(Boolean))];
  const contracts = nos.length ? await Contract.find({ contractNo: { $in: nos }, username: { $nin: [null, ''] } }).select('username').lean() : [];
  // a booking on a contract goes to the account the contract is linked to NOW (never one it was unlinked from);
  // the booking's own account counts only for bookings without a contract
  const usernames = [...new Set([...bookings.filter((b) => !b.contractNo).map((b) => b.username), ...contracts.map((c) => c.username)].filter(Boolean))];
  return { bookings: bookings.length, people: bookings.reduce((s, b) => s + (b.seats || 1), 0), usernames };
}

const tripName = (s, lang) => (s && s.destination && (s.destination[lang] || s.destination.en || s.destination.ar)) || '';

/** Send one update now (only if it is still waiting). Returns the sent update, or null. */
async function sendUpdate(id) {
  const u = await TripUpdate.findOneAndUpdate({ _id: id, state: 'scheduled' }, { $set: { state: 'sending' } }, { new: true });
  if (!u) return null;
  try {
    const trip = await Schedule.findById(u.scheduleId).lean();
    const { usernames } = await travellersOf(u.scheduleId);
    const label = u.kind === 'status' && u.statusKey ? await statusLabel(u.statusKey) : null;
    let devices = 0;
    if (usernames.length) {
      devices = await require('./push').sendToUsers(usernames, (lang) => {
        const L = lang === 'en' ? 'en' : 'ar';
        const head = u.kind === 'status'
          ? (label ? label[L] : (L === 'en' ? 'Trip update' : 'تحديث الرحلة'))
          : (L === 'en' ? 'Message from your trip leader' : 'رسالة من مشرف الرحلة');
        return {
          title: `${tripName(trip, L)} — ${head}`.replace(/^ — /, ''),
          body: u.text || (L === 'en' ? 'Open the app to see your trip.' : 'افتح التطبيق لمتابعة رحلتك.'),
          tag: 'trip-' + u._id,
          url: './#my-trip-now'
        };
      }, { role: 'client' });
    }
    u.state = 'sent'; u.sentAt = new Date(); u.sentTo = usernames.length; u.devices = devices;
    await u.save();
    return u;
  } catch (err) {
    // Try again on the next round.
    await TripUpdate.updateOne({ _id: u._id, state: 'sending' }, { $set: { state: 'scheduled' } });
    throw err;
  }
}

/** Send everything that is due. */
async function sendDue() {
  const due = await TripUpdate.find({ state: 'scheduled', sendAt: { $lte: new Date() } }).sort({ sendAt: 1 }).limit(50).select('_id').lean();
  for (const d of due) {
    try { await sendUpdate(d._id); } catch (e) { console.error('Trip update not sent:', e.message); }
  }
}

function startTripUpdates() {
  // An update stuck in "sending" (the server stopped while sending) goes back to waiting.
  TripUpdate.updateMany({ state: 'sending', updatedAt: { $lt: new Date(Date.now() - 5 * 60 * 1000) } }, { $set: { state: 'scheduled' } }).catch(() => {});
  const tick = () => sendDue().catch((e) => console.error('Trip updates:', e.message));
  setTimeout(tick, 5000);
  setInterval(tick, 30 * 1000).unref();
}

module.exports = { STATUS_LABELS, STATUS_KEYS, statusLabel, travellersOf, sendUpdate, sendDue, startTripUpdates };
