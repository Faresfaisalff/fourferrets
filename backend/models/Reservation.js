const mongoose = require('mongoose');
const encryptPlugin = require('../lib/encryptPlugin');

const ReservationSchema = new mongoose.Schema(
  {
    // Website account of the client. Optional: employees book from a contract, and many
    // clients have no account (then contractNo + clientName identify the booking).
    username: { type: String, lowercase: true, trim: true, index: true },
    clientName: { type: String, trim: true },
    scheduleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Schedule' },
    destination: { type: String, required: true, trim: true },
    start: { type: String, required: true }, // "YYYY-MM-DD"
    end: { type: String, required: true },
    status: { type: String, enum: ['pending', 'confirmed', 'rejected'], default: 'pending' },
    // Set when an employee booked it for the client (otherwise the client booked it themselves).
    createdBy: { type: String, trim: true, index: true },
    notes: { type: String, trim: true },
    // Seats held on the trip (one per traveller). Client self-bookings hold 1.
    seats: { type: Number, default: 1, min: 1 },
    contractNo: { type: String, trim: true, index: true }, // contract the trip was booked on
    // "<contractNo>|<scheduleId>" while the booking stands (pending or confirmed); removed when cancelled.
    // Unique, so one contract can't be booked twice on the same trip, even by two clicks at once.
    activeKey: { type: String },
    // Set when the client was booked through a shared room (single-person contracts, 4 to a room).
    room: { roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room' }, number: Number, gender: String },
    travelers: {
      type: [{
        _id: false,
        name: { type: String, default: '', trim: true }, // may be empty: added later on the booking
        // Did the client bring this traveller's passport and photo to the office? (ticked by staff)
        brought: { passport: { type: Boolean, default: false }, photo: { type: Boolean, default: false } },
        age: { type: String, enum: ['adult', 'child', 'infant'], default: 'adult' },
        // Keys of the extras ticked for this traveller (see lib/bookingPrices.js), e.g. ['breakfast', 'visa'].
        extras: { type: [String], default: [] },
        // Above the persons the contract covers: charged the "Extra person" fee.
        extraPerson: { type: Boolean, default: false }
      }],
      default: undefined
    },
    // Extra prices at the moment of booking (so later price changes don't alter it):
    // { key: { en, ar, icon, unit, adult, child, infant } }. Old bookings: { key: number }.
    extraPrices: mongoose.Schema.Types.Mixed,
    // The fees by extra: [{ key, en, ar, icon, unit, adult, child, infant, count, amount }].
    feeLines: { type: mongoose.Schema.Types.Mixed, default: undefined },
    extrasTotal: { type: Number, default: 0 },
    // Nights of the trip, taken off the contract's nights balance while the booking stands.
    nights: { type: Number, default: 0 },
    nightsCharged: { type: Number, default: 0 }, // what was actually taken off the contract (0 for gift guests)
    // Paid nights on top of the trip (for extras charged "per night").
    extraNights: { type: Number, default: 0 },
    // Papers for each traveller: a 4x6 photo with a white background and the passport photo page
    // (private files, lib/privateDocs.js). Required when clients book for themselves.
    papersRemovedAt: Date, // the papers were deleted 30 days after the trip / cancellation (lib/paperRetention.js)
    documents: {
      type: [{
        person: { type: Number, required: true },
        kind: { type: String, enum: ['photo', 'passport'], required: true },
        file: { type: String, required: true },
        mime: String, size: Number, uploadedBy: String,
        uploadedAt: { type: Date, default: Date.now }
      }],
      default: undefined
    },
    // Hotels in each city for this booking, typed by the employee (there can be several in a city).
    hotelNames: { makkah: { type: [String], default: undefined }, madinah: { type: [String], default: undefined } },
    // (older bookings: one hotel per city picked from the trip, with an extra price)
    hotels: {
      makkah: { name: String, extra: Number },
      madinah: { name: String, extra: Number }
    },
    // Rooms the booking needs in each city: index 0 = 1-bed rooms ... index 5 = 6-bed rooms.
    roomPlan: {
      makkah: { type: [Number], default: undefined },
      madinah: { type: [Number], default: undefined }
    },
    // Discount on the extras approved by the Admin (EGP). The client pays extrasTotal - discountAmount.
    discountAmount: { type: Number, default: 0, min: 0 },
    // Payments towards the extras, entered by Accounting. extrasPaid is their sum.
    // Remaining = extrasTotal - discountAmount - extrasPaid.
    extrasPaid: { type: Number, default: 0, min: 0 },
    // Booked by an employee: the Archive (Admin, "see every booking") is told (bell + phone)
    // until each of them opens the contract (alertSeenBy).
    staffAlert: { type: Boolean, default: undefined },
    alertSeenBy: { type: [String], default: undefined },
    // Trip programs printed for this booking (shown again in Trip follow-up). data = what was printed, without the
    // client's name or contract number (those are read from the booking when it is shown).
    programs: { type: [{ at: { type: Date, default: Date.now }, by: String, data: mongoose.Schema.Types.Mixed }], default: undefined },
    extraPayments: {
      type: [{
        amount: { type: Number, required: true, min: 0.01 },
        date: { type: String, required: true }, // "YYYY-MM-DD", the day the client paid
        method: { type: String, trim: true, default: 'cash' }, // a code from the Payment methods list (lib/dropdowns.js)
        receiptNo: { type: String, trim: true },
        note: { type: String, trim: true },
        recordedBy: { type: String, trim: true },
        recordedAt: { type: Date, default: Date.now }
      }],
      default: undefined
    },
    // A client's own booking waits for Customer Service: who approved / declined it, when, and why declined.
    // A client's request needs two people: Customer Service first (csApprovedBy), then the reservations
    // administration ("see every booking") or the Admin (approvedBy). The same person can't give both.
    csApprovedBy: String,
    csApprovedAt: Date,
    approvedBy: String,
    approvedAt: Date,
    declineReason: { type: String, trim: true },
    // Requests from employees (e.g. Customer Service); the Admin approves or rejects each one.
    discountRequests: {
      type: [{
        kind: { type: String, enum: ['amount', 'percent'], required: true },
        value: { type: Number, required: true },   // what was typed: EGP or %
        amount: { type: Number, required: true },  // EGP off (the approved amount once approved)
        reason: { type: String, trim: true, required: true },
        status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
        requestedBy: { type: String, trim: true },
        requestedAt: { type: Date, default: Date.now },
        decidedBy: { type: String, trim: true },
        decidedAt: Date,
        note: { type: String, trim: true } // the Admin's reply
      }],
      default: undefined
    }
  },
  { timestamps: true }
);
ReservationSchema.index({ scheduleId: 1, status: 1 });
ReservationSchema.index({ 'documents.uploadedBy': 1 }); // a client's papers quota (lib/privateDocs.js)
ReservationSchema.index({ staffAlert: 1, createdAt: -1 }, { partialFilterExpression: { staffAlert: true } });
ReservationSchema.index({ 'extraPayments.receiptNo': 1 });
ReservationSchema.index({ activeKey: 1 }, { unique: true, partialFilterExpression: { activeKey: { $type: 'string' } } });

/** The key that stops a contract being booked twice on one trip (none without both). */
ReservationSchema.statics.activeKeyOf = (contractNo, scheduleId) => (contractNo && scheduleId ? `${contractNo}|${scheduleId}` : undefined);

// Personal data is saved encrypted (lib/encryptPlugin.js).
ReservationSchema.plugin(encryptPlugin, { fields: ['clientName', 'travelers.name', 'notes', 'declineReason', 'extraPayments.note', 'discountRequests.reason', 'discountRequests.note'] });

module.exports = mongoose.model('Reservation', ReservationSchema);
