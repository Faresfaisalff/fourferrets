const mongoose = require('mongoose');
const encryptPlugin = require('../lib/encryptPlugin');

// An employee asks the Admin for more places on a full trip: more seats, or a new shared room.
const PlaceRequestSchema = new mongoose.Schema(
  {
    scheduleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Schedule', required: true, index: true },
    destination: String, // copied from the trip, for the list
    start: String,
    kind: { type: String, enum: ['seats', 'room'], required: true },
    places: { type: Number, required: true, min: 1, max: 50 },  // seats needed / beds in the new room
    gender: { type: String, enum: ['men', 'women'] },          // for a new shared room
    contractNo: String,
    clientName: String,
    note: { type: String, trim: true },
    requestedBy: { type: String, required: true, index: true },
    requestedByName: String,
    status: { type: String, enum: ['open', 'done', 'declined'], default: 'open', index: true },
    seatsAdded: Number,
    roomNumber: Number,
    reply: { type: String, trim: true },
    decidedBy: String,
    decidedAt: Date
  },
  { timestamps: true }
);

PlaceRequestSchema.plugin(encryptPlugin, { fields: ['clientName', 'note', 'reply'] });

module.exports = mongoose.model('PlaceRequest', PlaceRequestSchema);
