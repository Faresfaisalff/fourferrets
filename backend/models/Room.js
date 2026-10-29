const mongoose = require('mongoose');
const encryptPlugin = require('../lib/encryptPlugin');

// A shared room on a trip: clients whose contract covers one person are put together
// (up to `capacity`, set by the Admin, 4 by default). Each member is booked on the trip
// on their OWN contract, so their extras, discount and payments stay their own.
const RoomSchema = new mongoose.Schema(
  {
    scheduleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Schedule', required: true, index: true },
    destination: { type: String, trim: true },
    start: String, // "YYYY-MM-DD", copied from the trip
    end: String,
    number: { type: Number, required: true }, // Room 1, 2, 3 ... per trip
    gender: { type: String, enum: ['men', 'women'], required: true },
    capacity: { type: Number, required: true, min: 1, max: 10 },
    // Hotels this room stays at, typed by the employee (everyone in it is booked there).
    hotelNames: { makkah: { type: [String], default: undefined }, madinah: { type: [String], default: undefined } },
    // (older rooms)
    hotels: { makkah: { name: String, extra: Number }, madinah: { name: String, extra: Number } },
    members: {
      type: [{
        _id: false,
        contractNo: { type: String, required: true },
        clientName: String,
        reservationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Reservation' },
        addedBy: String,
        addedAt: { type: Date, default: Date.now }
      }],
      default: []
    },
    notes: { type: String, trim: true },
    createdBy: String
  },
  { timestamps: true }
);
RoomSchema.index({ scheduleId: 1, number: 1 }, { unique: true });
RoomSchema.index({ 'members.contractNo': 1 });

// Personal data is saved encrypted (lib/encryptPlugin.js).
RoomSchema.plugin(encryptPlugin, { fields: ['members.clientName', 'notes'] });

module.exports = mongoose.model('Room', RoomSchema);
