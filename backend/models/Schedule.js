const mongoose = require('mongoose');

// Bilingual text field: { en: "...", ar: "..." }
const LocalizedText = {
  en: { type: String, default: '', trim: true },
  ar: { type: String, default: '', trim: true }
};

// A hotel a traveller can choose on a trip. extra = EGP added per traveller (infants free).
const HotelOption = new mongoose.Schema({
  name: { type: String, trim: true, required: true },
  stars: Number,
  extra: { type: Number, default: 0, min: 0 }
}, { _id: false });

/** The hotels offered in a city: the list, or just the single hotel name of older trips. */
function hotelOptions(s, city) {
  const c = (s && s[city]) || {};
  if (Array.isArray(c.hotels) && c.hotels.length) return c.hotels;
  return c.hotel ? [{ name: c.hotel, extra: 0 }] : [];
}

const ScheduleSchema = new mongoose.Schema(
  {
    destination: LocalizedText,
    description: LocalizedText,
    start: { type: String, required: true }, // "YYYY-MM-DD"
    end: { type: String, required: true },
    seats: { type: Number, default: 0 },
    price: { type: Number, default: 0 },
    // Trip details from the old system (TripeNo, EgyptAir / SaudiArabiaAir, MekkaHotel, MadeenaHotel, ...).
    tripNo: { type: String, trim: true },
    // Tour guides on the trip: clients call them or send a WhatsApp from "My trip now".
    guides: { type: [{ _id: false, name: { type: String, trim: true }, phone: { type: String, trim: true }, role: { type: String, trim: true } }], default: undefined },
    airline: { type: String, trim: true },   // 'egyptair', 'saudia' or any name
    flight: { type: String, trim: true },    // flight numbers / times, free text
    hotelsLevel: Number,                     // stars
    // Each city: the hotels offered on this trip (the first is the default) with an optional extra
    // price per traveller, the nights there and the check-in date. `hotel` = the first hotel's name.
    makkah: { hotel: { type: String, trim: true }, nights: Number, from: String, hotels: { type: [HotelOption], default: undefined } },
    madinah: { hotel: { type: String, trim: true }, nights: Number, from: String, hotels: { type: [HotelOption], default: undefined } },
    // Nights of the trip (taken off a contract's nights when booked). Empty = Makkah + Madinah nights,
    // or the days between the dates.
    nights: Number,
    // This trip's own extras prices { key: { adult, child, infant } }; missing = the general price.
    // Staff only: never sent on the public trip list.
    extraPrices: { type: mongoose.Schema.Types.Mixed, default: undefined },
    // The printed trip program (برنامج الرحلة), same for every client on the trip. Staff only: never public.
    // rules = the instruction lines; reps = customer service in Saudi Arabia. Empty = the form's default lines.
    program: {
      type: new mongoose.Schema({ rules: { type: [String], default: undefined }, reps: { type: [{ _id: false, name: String, phone: String }], default: undefined }, notes: String }, { _id: false }),
      default: undefined
    },
    // Photos of the trip (public, shown on the trip cards): files in backend/uploads/trips.
    photos: { type: [{ file: { type: String, required: true }, caption: { type: String, trim: true } }], default: undefined }
  },
  { timestamps: true }
);

/** Nights a trip uses: as set, else Makkah + Madinah nights, else the days between start and end. */
function tripNights(s) {
  if (!s) return 0;
  if (Number(s.nights) > 0) return Number(s.nights);
  const hotels = (Number(s.makkah && s.makkah.nights) || 0) + (Number(s.madinah && s.madinah.nights) || 0);
  if (hotels > 0) return hotels;
  const d = (new Date(s.end) - new Date(s.start)) / 86400000;
  return Number.isFinite(d) && d > 0 ? Math.round(d) : 0;
}

const Schedule = mongoose.model('Schedule', ScheduleSchema);
Schedule.tripNights = tripNights;
Schedule.hotelOptions = hotelOptions;
module.exports = Schedule;
