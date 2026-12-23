const mongoose = require('mongoose');

// A phone or computer where a staff member turned on notifications (Web Push).
// One row per device; removed when the person turns it off or the device stops accepting them.
const PushSubscriptionSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, index: true },
    role: { type: String, required: true },
    av: { type: String }, // built-in Admin only: the Admin login version when it subscribed (a new Admin password ends it)
    endpoint: { type: String, required: true, unique: true },
    keys: { p256dh: { type: String, required: true }, auth: { type: String, required: true } },
    lang: { type: String, enum: ['en', 'ar'], default: 'ar' },
    device: { type: String, trim: true } // a short label, e.g. "Android · Chrome"
  },
  { timestamps: true }
);

module.exports = mongoose.model('PushSubscription', PushSubscriptionSchema);
