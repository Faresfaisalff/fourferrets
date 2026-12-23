// Phone / computer notifications (Web Push) for staff, e.g. "New booking request".
// Phones only allow this on a secure (https) site, so it works once the site is hosted.
// The keys are made once and kept in backend/secrets/vapid.json (git-ignored, never printed).
// VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY in .env take their place if set.
const fs = require('fs');
const path = require('path');
const webpush = require('web-push');
const PushSubscription = require('../models/PushSubscription');
const User = require('../models/User');
const { contractPermsFor } = require('./permissions');

const KEY_FILE = path.join(__dirname, '..', 'secrets', 'vapid.json');
let keys = null;

function vapidKeys() {
  if (keys) return keys;
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    keys = { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
  } else {
    try { keys = JSON.parse(fs.readFileSync(KEY_FILE, 'utf8')); } catch (e) { keys = null; }
    if (!keys || !keys.publicKey || !keys.privateKey) {
      keys = webpush.generateVAPIDKeys();
      fs.mkdirSync(path.dirname(KEY_FILE), { recursive: true });
      fs.writeFileSync(KEY_FILE, JSON.stringify(keys), { mode: 0o600 });
    }
  }
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:info@fourferrets.net', keys.publicKey, keys.privateKey);
  return keys;
}

const publicKey = () => vapidKeys().publicKey;

/** Send one notification to every device of the staff who pass `allowed(perms)`. */
async function sendToStaff(allowed, build, skip = []) {
  vapidKeys();
  const subs = await PushSubscription.find().lean();
  // A stopped employee's devices get nothing (their account may still have access settings).
  const stopped = new Set((await User.find({ isApproved: false }).select('username').lean()).map((u) => u.username));
  let sent = 0;
  const av = require('../middleware/auth').adminVersion();
  for (const s of subs) {
    if (stopped.has(s.username) || skip.includes(s.username)) continue;
    // a built-in Admin device from before the Admin password changed: that login has ended, so has this device
    // (a device saved before devices kept the version is given today's version once)
    if (s.role === 'admin' && !s.av) { await PushSubscription.updateOne({ _id: s._id, av: { $exists: false } }, { $set: { av } }); s.av = av; }
    if (s.role === 'admin' && s.av !== av) { await PushSubscription.deleteOne({ _id: s._id }); continue; }
    try {
      const perms = await contractPermsFor({ username: s.username, role: s.role });
      if (!allowed(perms)) continue;
      await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify(build(s.lang || 'ar')), { TTL: 24 * 60 * 60, urgency: 'high', timeout: 10000 });
      sent++;
    } catch (err) {
      // The device turned notifications off or the app was removed: forget it.
      if (err && (err.statusCode === 404 || err.statusCode === 410)) await PushSubscription.deleteOne({ _id: s._id });
      else console.warn('Push failed for a device:', err && (err.statusCode || err.message));
    }
  }
  return sent;
}

/** A client asked for seats on a trip (waits for approval). */
function notifyNewBooking(r) {
  const seats = r.seats || 1;
  return sendToStaff((p) => p.admin || p.bookingAlerts, (lang) => ({
    title: lang === 'en' ? 'New booking request' : 'طلب حجز جديد',
    body: lang === 'en'
      ? `${r.clientName || 'A client'} — ${r.destination} (${r.start}) · ${seats} seat(s)`
      : `${r.clientName || 'عميل'} — ${r.destination} (${r.start}) · ${seats} مقعد`,
    tag: 'booking-' + r._id,
    url: './staff/#booking-requests'
  }));
}

/** An employee booked a client on a trip: tell the Archive (not the one who booked). */
function notifyStaffBooking(r) {
  return sendToStaff((p) => p.admin || (p.bookings && p.read), (lang) => ({
    title: lang === 'en' ? 'New booking by staff' : 'حجز جديد من الموظفين',
    body: lang === 'en'
      ? `@${r.createdBy} booked ${r.clientName || r.contractNo} — ${r.destination} (${r.start}) · ${r.seats || 1} seat(s)`
      : `@${r.createdBy} حجز لـ ${r.clientName || r.contractNo} — ${r.destination} (${r.start}) · ${r.seats || 1} مقعد`,
    tag: 'staff-booking-' + r._id,
    url: './staff/#/contracts/' + encodeURIComponent(r.contractNo)
  }), [r.createdBy]);
}

/** Customer Service approved a client's request: the Archive gives the second approval. */
function notifyFinalApproval(r) {
  return sendToStaff((p) => p.admin || p.bookings, (lang) => ({
    title: lang === 'en' ? 'Booking waiting for your approval' : 'حجز بانتظار موافقتك',
    body: lang === 'en'
      ? `Approved by @${r.csApprovedBy}: ${r.clientName || r.contractNo || 'A client'} — ${r.destination} (${r.start})`
      : `وافق عليه @${r.csApprovedBy}: ${r.clientName || r.contractNo || 'عميل'} — ${r.destination} (${r.start})`,
    tag: 'final-approval-' + r._id,
    url: './staff/#/bookings/requests'
  }), [r.csApprovedBy]);
}

/** Send to every device of these people (e.g. a client). */
async function sendToUsers(usernames, build, filter = {}) {
  vapidKeys();
  const subs = await PushSubscription.find({ ...filter, username: { $in: [...new Set(usernames.filter(Boolean))] } }).lean();
  let sent = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify(build(s.lang || 'ar')), { TTL: 3 * 24 * 60 * 60, urgency: 'high', timeout: 10000 });
      sent++;
    } catch (err) {
      if (err && (err.statusCode === 404 || err.statusCode === 410)) await PushSubscription.deleteOne({ _id: s._id });
      else console.warn('Push failed for a device:', err && (err.statusCode || err.message));
    }
  }
  return sent;
}

// ---------------- notifications to clients ----------------
const money = (n, lang) => Number(n || 0).toLocaleString(lang === 'en' ? 'en-US' : 'ar-EG') + (lang === 'en' ? ' EGP' : ' ج.م');
const L = (v, lang) => (v && typeof v === 'object' ? (v[lang] || v.en || v.ar || '') : String(v || ''));
const withReason = (d, lang) => (d.reason ? (lang === 'en' ? ' — Reason: ' : ' — السبب: ') + String(d.reason).slice(0, 120) : '');
const trip = (d, lang) => `${L(d.destination, lang)} (${d.start})`;

// What the client reads, by event. url = where tapping it opens the client's page.
const CLIENT_MSG = {
  approved: (d, lang) => ({ title: lang === 'en' ? 'Your booking is approved ✓' : 'تمت الموافقة على حجزك ✓', body: trip(d, lang), url: './#my-bookings' }),
  declined: (d, lang) => ({ title: lang === 'en' ? 'Your booking request was declined' : 'تم رفض طلب الحجز', body: trip(d, lang) + withReason(d, lang), url: './#my-bookings' }),
  cancelled: (d, lang) => ({ title: lang === 'en' ? 'Your booking was cancelled' : 'تم إلغاء حجزك', body: trip(d, lang) + withReason(d, lang), url: './#my-bookings' }),
  bookedForYou: (d, lang) => ({ title: lang === 'en' ? 'A trip was booked for you ✓' : 'تم حجز رحلة لك ✓', body: trip(d, lang), url: './#my-bookings' }),
  chat: (d, lang) => ({ title: lang === 'en' ? 'New message from Customer Service' : 'رسالة جديدة من خدمة العملاء', body: String(d.text || '').slice(0, 140), url: './#chat' }),
  payment: (d, lang) => ({ title: lang === 'en' ? 'Payment received ✓' : 'تم استلام دفعة ✓', body: lang === 'en' ? `${money(d.amount, lang)} on contract ${d.contractNo}` : `${money(d.amount, lang)} على العقد ${d.contractNo}`, url: './#my-contract' }),
  extended: (d, lang) => ({ title: lang === 'en' ? 'Your contract was extended' : 'تم تمديد عقدك', body: lang === 'en' ? `Contract ${d.contractNo} until ${d.until}` : `العقد ${d.contractNo} حتى ${d.until}`, url: './#my-contract' }),
  contractCancelled: (d, lang) => ({ title: lang === 'en' ? 'Your contract was cancelled' : 'تم إلغاء عقدك', body: lang === 'en' ? `Contract ${d.contractNo}` : `العقد ${d.contractNo}`, url: './#my-contract' }),
  linked: (d, lang) => ({ title: lang === 'en' ? 'Contract added to your account' : 'تمت إضافة عقد إلى حسابك', body: lang === 'en' ? `Contract ${d.contractNo}` : `العقد ${d.contractNo}`, url: './#my-contract' }),
  tripAdded: (d, lang) => ({ title: lang === 'en' ? 'New trip in My Trips' : 'رحلة جديدة في رحلاتي', body: trip(d, lang), url: './#my-trips' }),
  hajjRegistered: (d, lang) => ({ title: lang === 'en' ? 'Your Hajj application is registered' : 'تم تسجيل طلب الحج', body: L(d.season, lang), url: './#my-hajj' }),
  hajjConfirmed: (d, lang) => ({ title: lang === 'en' ? 'Your Hajj booking is confirmed ✓' : 'تم تأكيد حجز الحج ✓', body: L(d.season, lang), url: './#my-hajj' }),
  hajjWon: (d, lang) => ({ title: lang === 'en' ? 'Congratulations! You won the Hajj lottery 🎉' : 'مبروك! تم اختيارك في قرعة الحج 🎉', body: L(d.season, lang), url: './#my-hajj' }),
  hajjLost: (d, lang) => ({ title: lang === 'en' ? 'Hajj lottery result' : 'نتيجة قرعة الحج', body: lang === 'en' ? 'You were not chosen this time.' : 'لم يتم اختيارك هذه المرة.', url: './#my-hajj' }),
  hajjCancelled: (d, lang) => ({ title: lang === 'en' ? 'Your Hajj application was cancelled' : 'تم إلغاء طلب الحج', body: L(d.season, lang) + withReason(d, lang), url: './#my-hajj' }),
  hajjPayment: (d, lang) => ({ title: lang === 'en' ? 'Hajj payment received ✓' : 'تم استلام دفعة الحج ✓', body: money(d.amount, lang), url: './#my-hajj' }),
  newTrip: (d, lang) => ({ title: lang === 'en' ? 'New trip available ✈' : 'رحلة جديدة متاحة ✈', body: trip(d, lang), url: './#schedule' }),
  newOffer: (d, lang) => ({ title: lang === 'en' ? 'New offer 🎁' : 'عرض جديد 🎁', body: L(d.title, lang), url: './#offers' })
};

// The client accounts for a booking / contract / Hajj application.
async function clientsOf({ username, contractNo }) {
  // on a contract: only the account it is linked to now (never one it was unlinked from)
  if (contractNo) {
    const c = await require('../models/Contract').findOne({ contractNo }).select('username').lean();
    return c && c.username ? [c.username] : [];
  }
  return [username].filter(Boolean);
}

/** Tell one client (by account and/or contract) about something new. Never throws. */
async function notifyClient(who, kind, data = {}) {
  try {
    const users = await clientsOf(who);
    if (!users.length) return 0;
    const subs = await PushSubscription.countDocuments({ username: { $in: users }, role: 'client' });
    if (!subs) return 0;
    return await sendToUsers(users, (lang) => ({ ...CLIENT_MSG[kind](data, lang), tag: kind + '-' + (data.id || Date.now()) }), { role: 'client' });
  } catch (err) { console.warn('Client notification failed:', err.message); return 0; }
}

/** News for every client who turned notifications on (a new trip or offer). Never throws. */
async function notifyAllClients(kind, data = {}) {
  try {
    const users = await PushSubscription.distinct('username', { role: 'client' });
    if (!users.length) return 0;
    return await sendToUsers(users, (lang) => ({ ...CLIENT_MSG[kind](data, lang), tag: kind + '-' + (data.id || '') }), { role: 'client' });
  } catch (err) { console.warn('Client notification failed:', err.message); return 0; }
}

/** What happened to a client's booking: 'approved', 'declined' or 'cancelled'. */
function notifyBookingDecision(r, decision) {
  return notifyClient({ username: r.username, contractNo: r.contractNo }, decision,
    { id: r._id, destination: r.destination, start: r.start, reason: decision === 'approved' ? '' : r.declineReason });
}

/** A test message to one person's devices. */
async function sendTest(username) {
  vapidKeys();
  const subs = await PushSubscription.find({ username }).lean();
  let sent = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify({
        title: s.lang === 'en' ? 'Four Ferrets' : 'Four Ferrets',
        body: s.lang === 'en' ? 'Notifications are working on this device ✓' : 'الإشعارات تعمل على هذا الجهاز ✓',
        tag: 'test', url: './'
      }), { TTL: 600, timeout: 10000 });
      sent++;
    } catch (err) {
      if (err && (err.statusCode === 404 || err.statusCode === 410)) await PushSubscription.deleteOne({ _id: s._id });
    }
  }
  return sent;
}

module.exports = { publicKey, notifyNewBooking, notifyStaffBooking, notifyFinalApproval, notifyBookingDecision, notifyClient, notifyAllClients, sendTest, sendToStaff, sendToUsers };
