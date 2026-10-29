const mongoose = require('mongoose');

// An advert / offer shown in the homepage "Offers" section. Managed by the Admin.
const Localized = { en: { type: String, trim: true, default: '' }, ar: { type: String, trim: true, default: '' } };

const OfferSchema = new mongoose.Schema(
  {
    title: Localized,
    text: Localized,
    badge: Localized,      // short tag on the card, e.g. "-20%" / "خصم ٢٠٪"
    ctaText: Localized,    // button text, e.g. "Book now"
    ctaLink: { type: String, trim: true, default: '' }, // https://… or #schedule / #contact
    image: { type: String, trim: true, default: '' },   // file name in uploads/offers
    active: { type: Boolean, default: true },
    startDate: String,     // "YYYY-MM-DD", optional: hidden before this day
    endDate: String,       // "YYYY-MM-DD", optional: hidden after this day
    order: { type: Number, default: 0 }, // lower shows first
    createdBy: String
  },
  { timestamps: true }
);

module.exports = mongoose.model('Offer', OfferSchema);
