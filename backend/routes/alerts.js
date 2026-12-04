// Staff alerts: the red counters on the portal tabs. Each count only for those with the access.
//  chat       conversations whose last message is from the client (waiting for an answer)
//  discounts  discount requests waiting for the Admin
//  inbox      contact-form messages since this person last opened the Inbox
//  hajj       Hajj applications clients sent online since they last opened the Hajj tab
//  bookings   trips clients booked themselves that wait for Customer Service's approval
//  contractRequests  requests for a new contract nobody has handled yet (Inbox power)
//  placeRequests  open requests for more places on full trips (Admin / manage trips)
//  newBookings  the newest of those sent after ?bookingsSince= (for the pop-up), max 5
// "since" times come from the browser (when that person last opened the tab).
const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { contractPermsFor } = require('../lib/permissions');
const ChatMessage = require('../models/ChatMessage');
const Message = require('../models/Message');
const Reservation = require('../models/Reservation');
const HajjApplication = require('../models/HajjApplication');

const router = express.Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const WEEK = 7 * 24 * 60 * 60 * 1000;
const sinceOf = (v) => { const d = new Date(v); return isNaN(d) || d > new Date() ? new Date(Date.now() - WEEK) : d; };

router.get('/', requireAuth, wrap(async (req, res) => {
  if (req.user.role === 'client') return res.json({});
  const p = await contractPermsFor(req.user);
  const out = {};
  if (p.admin || p.chat) {
    const last = await ChatMessage.aggregate([{ $sort: { clientUsername: 1, createdAt: -1 } }, { $group: { _id: '$clientUsername', sender: { $first: '$sender' } } }, { $match: { sender: 'client' } }, { $count: 'n' }]);
    out.chat = (last[0] && last[0].n) || 0;
  }
  if (p.admin || p.approveDiscount) out.discounts = await Reservation.countDocuments({ 'discountRequests.status': 'pending', status: { $ne: 'rejected' } });
  if (p.admin || p.inbox) {
    out.inbox = await Message.countDocuments({ createdAt: { $gt: sinceOf(req.query.inbox) } });
    out.contractRequests = await require('../models/ContractRequest').countDocuments({ status: 'new' });
  }
  if (p.admin || p.hajj || p.payment) out.hajj = await HajjApplication.countDocuments({ source: 'client', createdAt: { $gt: sinceOf(req.query.hajj) } });
  if (p.admin || p.bookingAlerts) {
    out.bookings = await Reservation.countDocuments({ status: 'pending' }); // client bookings waiting for approval
    const since = new Date(req.query.bookingsSince);
    if (!isNaN(since)) {
      const list = await Reservation.find({ status: 'pending', createdAt: { $gt: since } }).sort({ createdAt: -1 }).limit(5)
        .select('clientName username contractNo destination start end seats createdAt').lean();
      out.newBookings = list.map((r) => ({ id: r._id, clientName: r.clientName || r.username || r.contractNo || '', destination: r.destination, start: r.start, end: r.end, seats: r.seats || 1, createdAt: r.createdAt }));
    }
  }
  if (p.admin || p.schedule) out.placeRequests = await require('../models/PlaceRequest').countDocuments({ status: 'open' }); // more places asked on full trips
  res.json(out);
}));

module.exports = router;
