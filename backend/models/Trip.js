const mongoose = require('mongoose');
const encryptPlugin = require('../lib/encryptPlugin');

const TripSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, lowercase: true, trim: true, index: true },
    destination: { type: String, required: true, trim: true },
    notes: { type: String, trim: true },
    start: { type: String, required: true }, // "YYYY-MM-DD"
    end: { type: String, required: true },
    // A trip from a confirmed booking: which booking and contract (none = added by staff to this account).
    reservationId: { type: mongoose.Schema.Types.ObjectId, index: true },
    contractNo: { type: String, trim: true, index: true },
    linkPending: Boolean // an older trip whose booking couldn't be told apart: hidden until staff check it
  },
  { timestamps: true }
);

// Personal data is saved encrypted (lib/encryptPlugin.js).
TripSchema.plugin(encryptPlugin, { fields: ['notes'] });

/** The trips this account sees: its own (added by staff), and those of the contracts linked to it NOW;
 *  a contract's trips are never seen by an account it was unlinked from (same rule as its bookings). */
TripSchema.statics.visibleFilter = async function visibleFilter(username) {
  const myContracts = await mongoose.model('Contract').find({ username }).distinct('contractNo');
  return { $or: [{ username, contractNo: { $in: [null, ''] }, linkPending: { $ne: true } }, ...(myContracts.length ? [{ contractNo: { $in: myContracts } }] : [])] };
};
TripSchema.statics.visibleTo = async function visibleTo(username) {
  return this.find(await this.visibleFilter(username)).sort({ start: 1 });
};

module.exports = mongoose.model('Trip', TripSchema);
