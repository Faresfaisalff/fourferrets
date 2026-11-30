const mongoose = require('mongoose');

// Makkah & Madinah guide for travellers: places to visit, restaurants, hospitals and emergency numbers.
// Clients on a trip see it in "My trip now"; the Admin / tour guides edit it (Trip follow-up tab).
const Text = { en: { type: String, trim: true, default: '' }, ar: { type: String, trim: true, default: '' } };

const GuidePlaceSchema = new mongoose.Schema(
  {
    city: { type: String, enum: ['makkah', 'madinah', 'both'], required: true },
    category: { type: String, enum: ['visit', 'restaurant', 'hospital', 'shopping', 'transport', 'emergency'], required: true },
    name: Text,
    about: Text,
    phone: { type: String, trim: true },
    mapUrl: { type: String, trim: true }, // empty = a Google Maps search for the name
    // Where it is (for "Nearest to me"). Empty = not known yet.
    lat: Number, lng: Number,
    // Branches (e.g. a restaurant chain): each with its own label, city, phone and map link.
    // Clients see the branches of the city they are looking at.
    branches: {
      type: [{ _id: false, label: Text, city: { type: String, enum: ['makkah', 'madinah'] }, phone: { type: String, trim: true }, mapUrl: { type: String, trim: true }, lat: Number, lng: Number }],
      default: undefined
    },
    // The place's logo and photos (public pictures, saved in backend/uploads/guide/ with random names).
    logo: { type: String, trim: true },
    photos: { type: [{ file: { type: String, required: true }, caption: { type: String, trim: true } }], default: undefined },
    order: { type: Number, default: 0 },
    hidden: { type: Boolean, default: false },
    updatedBy: String
  },
  { timestamps: true }
);

module.exports = mongoose.model('GuidePlace', GuidePlaceSchema);
