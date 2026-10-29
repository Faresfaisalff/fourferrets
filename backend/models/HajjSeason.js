const mongoose = require('mongoose');

// One Hajj season (e.g. 1448 / 2027), set up by the Admin: the lottery window and the Hajj
// packages people can enter the lottery for or buy directly.
const Text = { en: { type: String, trim: true, default: '' }, ar: { type: String, trim: true, default: '' } };

const PackageSchema = new mongoose.Schema({
  name: Text,
  level: { type: String, trim: true },          // e.g. "Economy", "5 stars", "VIP"
  description: Text,
  price: { type: Number, default: 0, min: 0 },   // EGP per person
  seats: { type: Number, default: 0, min: 0 },   // places in this package
  seatsLeft: { type: Number, default: 0 },       // taken by direct bookings and lottery winners
  forLottery: { type: Boolean, default: true },
  forDirect: { type: Boolean, default: true },
  active: { type: Boolean, default: true }
});

const HajjSeasonSchema = new mongoose.Schema(
  {
    title: Text,
    year: { type: String, trim: true, required: true }, // shown as is, e.g. "1448 / 2027"
    active: { type: Boolean, default: true },           // shown on the website
    terms: Text,                                        // conditions people agree to when applying
    lottery: {
      enabled: { type: Boolean, default: true },
      opensAt: String,   // "YYYY-MM-DD"
      closesAt: String,
      drawDate: String,
      places: { type: Number, default: 0 },  // persons who can win
      fee: { type: Number, default: 0 }      // registration fee per person (EGP), 0 = free
    },
    direct: { enabled: { type: Boolean, default: true } },
    packages: { type: [PackageSchema], default: [] },
    // Every lottery draw run in the system: who, when, how many places and winners.
    draws: {
      type: [{ _id: false, at: Date, by: String, places: Number, winners: Number, persons: Number, others: String }],
      default: []
    },
    createdBy: String,
    updatedBy: String
  },
  { timestamps: true }
);

module.exports = mongoose.model('HajjSeason', HajjSeasonSchema);
