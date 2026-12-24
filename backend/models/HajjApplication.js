const mongoose = require('mongoose');
const encryptPlugin = require('../lib/encryptPlugin');

// One application for Hajj: an entry in the lottery, or a direct Hajj booking.
// It can cover several people (the applicant and family), all on the same package.
//
// Status:
//   lottery: registered → won (places taken) | lost, or cancelled
//   direct:  booked (places taken), or cancelled
const HajjApplicationSchema = new mongoose.Schema(
  {
    appNo: { type: String, required: true, unique: true }, // e.g. "HJ-00012"
    seasonId: { type: mongoose.Schema.Types.ObjectId, ref: 'HajjSeason', required: true, index: true },
    seasonYear: String,
    type: { type: String, enum: ['lottery', 'direct'], required: true },
    status: { type: String, enum: ['registered', 'won', 'lost', 'booked', 'cancelled'], required: true },

    packageId: { type: mongoose.Schema.Types.ObjectId },
    packageName: { en: String, ar: String },
    price: { type: Number, default: 0 },     // per person, frozen when applying
    fee: { type: Number, default: 0 },       // lottery registration fee per person, frozen
    persons: { type: Number, default: 1 },
    seatsHeld: { type: Number, default: 0 }, // package places this application holds

    applicants: {
      type: [{
        _id: false,
        name: { type: String, required: true, trim: true },
        idType: { type: String, enum: ['national', 'passport'], default: 'national' },
        idNumber: { type: String, trim: true },   // private: never shown on the public site
        idFp: String,                              // keyed fingerprint of the ID number (duplicate check)
        birthDate: String,                        // "YYYY-MM-DD" (from the national ID when possible)
        gender: { type: String, enum: ['male', 'female'] },
        phone: { type: String, trim: true },
        relation: { type: String, enum: ['self', 'spouse', 'parent', 'child', 'sibling', 'mahram', 'other'], default: 'self' }
      }],
      default: []
    },
    performedBefore: { type: Boolean, default: false }, // has done Hajj before
    notes: { type: String, trim: true },

    username: { type: String, lowercase: true, trim: true, index: true }, // client account, if any
    contractNo: { type: String, trim: true, index: true },                // linked contract, if any
    source: { type: String, enum: ['client', 'staff'], default: 'client' },
    createdBy: String,

    // ID papers uploaded for each person (private files in backend/private-uploads/hajj/<application id>/).
    papersRemovedAt: Date, // deleted 30 days after cancelling / losing the lottery (lib/paperRetention.js)
    documents: {
      type: [{
        person: { type: Number, required: true },  // index in applicants
        kind: { type: String, enum: ['idFront', 'idBack', 'passport', 'photo'], required: true },
        file: { type: String, required: true },    // stored file name (random)
        mime: String,
        size: Number,
        originalName: String,
        uploadedBy: String,
        uploadedAt: { type: Date, default: Date.now }
      }],
      default: []
    },
    payments: {
      type: [{
        amount: { type: Number, required: true, min: 0.01 },
        date: { type: String, required: true },
        method: { type: String, trim: true, default: 'cash' }, // a code from the Payment methods list (lib/dropdowns.js)
        receiptNo: { type: String, trim: true },
        note: { type: String, trim: true },
        recordedBy: String,
        recordedAt: { type: Date, default: Date.now }
      }],
      default: []
    },
    paid: { type: Number, default: 0 },

    decidedBy: String, decidedAt: Date,      // who marked won / lost
    wonByDraw: Boolean,
    // an ID number on it is also on another open application this season: staff check, it stays out of the draw
    idCheck: Boolean,
    cancelledBy: String, cancelledAt: Date, cancelReason: String
  },
  { timestamps: true }
);
HajjApplicationSchema.index({ seasonId: 1, 'applicants.idNumber': 1 });
HajjApplicationSchema.index({ 'payments.receiptNo': 1 });

/** What the application owes now: the package price once booked or won, else the lottery fee. */
HajjApplicationSchema.statics.dueOf = (a) => {
  if (a.status === 'cancelled') return 0;
  if (a.status === 'booked' || a.status === 'won') return (a.price || 0) * (a.persons || 1);
  if (a.type === 'lottery') return (a.fee || 0) * (a.persons || 1);
  return 0;
};

// Personal data is saved encrypted (lib/encryptPlugin.js).
HajjApplicationSchema.index({ 'applicants.idFp': 1 });
HajjApplicationSchema.index({ 'documents.uploadedBy': 1 }); // a client's papers quota (lib/privateDocs.js)
HajjApplicationSchema.plugin(encryptPlugin, { fields: ['applicants.name', 'applicants.idNumber', 'applicants.phone', 'notes'], fingerprints: [{ from: 'applicants.idNumber', to: 'idFp', kind: 'digits' }] });

module.exports = mongoose.model('HajjApplication', HajjApplicationSchema);
