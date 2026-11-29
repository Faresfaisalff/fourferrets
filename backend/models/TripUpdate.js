const mongoose = require('mongoose');

// A status ("On the bus to Makkah") or a message for everyone on a trip. Sent as a phone notification
// to the trip's clients now, or later at sendAt (lib/tripUpdates.js checks every 30 seconds).
const TripUpdateSchema = new mongoose.Schema(
  {
    scheduleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Schedule', required: true, index: true },
    kind: { type: String, enum: ['status', 'message'], required: true },
    statusKey: { type: String, trim: true },   // a value of the "Trip statuses" list (lib/dropdowns.js tripStatus)
    text: { type: String, trim: true },        // the message, or a note added to the status
    sendAt: { type: Date, required: true, index: true },
    // scheduled → sending → sent; cancelled (never sent); removed (sent, then taken off the clients' page)
    state: { type: String, enum: ['scheduled', 'sending', 'sent', 'cancelled', 'removed'], default: 'scheduled', index: true },
    sentAt: Date,
    sentTo: { type: Number, default: 0 },      // client accounts on the trip when it was sent
    devices: { type: Number, default: 0 },     // phones / computers that got the notification
    by: String, byName: String
  },
  { timestamps: true }
);

module.exports = mongoose.model('TripUpdate', TripUpdateSchema);
