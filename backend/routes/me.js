const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Contract = require('../models/Contract');
const Trip = require('../models/Trip');
const Schedule = require('../models/Schedule');
const Reservation = require('../models/Reservation');
const ChatMessage = require('../models/ChatMessage');
const { requireAuth, requireRole } = require('../middleware/auth');
const { toClientView, computeContract, normalizePhone } = require('../lib/contractCalc');
const { bookOnContract, maxTravelersFor } = require('../lib/bookingCore');
const { getCatalog } = require('../lib/bookingPrices');

const router = express.Router();
// Errors in async routes go to the error handler (a JSON answer) instead of stopping the server.
const { wrap } = require('../lib/http');
const str = (v, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

// The one password rule for every account (lib/passwordRule.js).
const { isStrongPassword, PASSWORD_RULE_MESSAGE } = require('../lib/passwordRule');

// The current-password check (password change, account delete): 5 wrong tries per account,
// then 15 minutes' wait, so a stolen login can't be used to guess the password.
const { keepSmall, netOf } = require('../lib/security');
const pwFails = keepSmall(new Map(), (f) => f.until < Date.now() && Date.now() - (f.at || 0) > 15 * 60 * 1000, (f) => f.until > Date.now()); // username → { n, until, at }
async function currentPasswordOk(user, typed) {
  const f = pwFails.get(user.username) || { n: 0, until: 0 };
  if (f.until > Date.now()) return 'locked';
  if (!pwFails.has(user.username) && !pwFails.room(user.username)) return 'locked'; // no room (100,000 accounts locked: a flood): wait
  // counted before the (slow) check, so many tries sent at once can't get past the limit
  f.n += 1; f.at = Date.now();
  if (f.n >= 5) { f.n = 0; f.until = Date.now() + 15 * 60 * 1000; }
  pwFails.set(user.username, f);
  if (await bcrypt.compare(String(typed || ''), user.passwordHash)) { pwFails.delete(user.username); return true; }
  return false;
}
const LOCKED = { error: 'Too many wrong passwords. Please wait 15 minutes and try again.' };

// Everything under /api/me requires *some* logged-in user; specific routes
// below further restrict by role where needed (contract/trips = clients only).
router.use(requireAuth);

// A client still on the starting login (given by staff) can only choose their own login (/first-login).
const loginChosen = wrap(async (req, res, next) => {
  if (req.user.role !== 'client') return next();
  const u = await User.findOne({ username: req.user.username }).select('mustChangeLogin').lean();
  if (u && u.mustChangeLogin) return res.status(403).json({ error: 'Choose your own username and password first.', mustChangeLogin: true });
  next();
});

/* ---------- my trip now (clients): status, timeline and tour guides of their trips ---------- */

// GET /api/me/trip-now → the client's confirmed trips from 14 days before they start until 3 days after
// they end: the trip's tour guides, the latest status and every update sent so far.
router.get('/trip-now', requireRole('client'), loginChosen, wrap(async (req, res) => {
  const TripUpdate = require('../models/TripUpdate');
  const { statusLabel } = require('../lib/tripUpdates');
  const mine = await Contract.find({ username: req.user.username }).select('contractNo').lean();
  const nos = mine.map((c) => c.contractNo);
  const bookings = await Reservation.find({ status: 'confirmed', scheduleId: { $ne: null }, $or: [{ username: req.user.username, contractNo: { $in: [null, ''] } }, ...(nos.length ? [{ contractNo: { $in: nos } }] : [])] })
    .select('scheduleId').lean();
  const ids = [...new Set(bookings.map((b) => String(b.scheduleId)))];
  if (!ids.length) return res.json([]);
  const day = (ms) => new Date(ms).toLocaleDateString('en-CA');
  const from = day(Date.now() + 14 * 86400000), to = day(Date.now() - 3 * 86400000);
  const trips = await Schedule.find({ _id: { $in: ids }, start: { $lte: from }, end: { $gte: to } }).sort({ start: 1 }).select('destination start end tripNo guides').lean();
  const out = [];
  for (const t of trips) {
    const ups = await TripUpdate.find({ scheduleId: t._id, state: 'sent' }).sort({ sentAt: -1 }).limit(60).lean();
    const timeline = await Promise.all(ups.map(async (u) => ({ _id: u._id, kind: u.kind, text: u.text || '', at: u.sentAt,
      label: u.kind === 'status' && u.statusKey ? await statusLabel(u.statusKey) : null })));
    out.push({ _id: t._id, destination: t.destination, start: t.start, end: t.end, tripNo: t.tripNo, guides: t.guides || [],
      status: timeline.find((x) => x.kind === 'status') || null, timeline });
  }
  res.json(out);
}));

/* ---------- delete my account (clients; required by the App Store and Google Play) ---------- */

// DELETE /api/me { password } - the client's login and website data are deleted: the account, chat,
// notification devices, "My Trips" and contract requests. Contracts, bookings and Hajj applications are company records:
// they stay, no longer tied to the deleted login.
router.delete('/', requireRole('client'), loginChosen, wrap(async (req, res) => {
  const password = req.body && req.body.password;
  if (typeof password !== 'string' || !password) return res.status(400).json({ error: 'Enter your password to confirm.' });
  const user = await User.findOne({ username: req.user.username, role: 'client' });
  if (!user) return res.status(404).json({ error: 'Account not found.' });
  const pw = await currentPasswordOk(user, password);
  if (pw === 'locked') return res.status(429).json(LOCKED);
  if (!pw) return res.status(400).json({ error: 'The password is not correct.', field: 'password' });   // 400, not 401: 401 would log them out
  const u = user.username;
  // a trip of a contract now linked to someone else becomes theirs; every other trip of this account, or that it sees, is deleted
  const myTrips = await Trip.visibleFilter(u);
  for (const t of await Trip.find({ username: u, contractNo: { $nin: [null, ''] } }).select('contractNo').lean()) {
    const owner = await Contract.findOne({ contractNo: t.contractNo, username: { $exists: true, $nin: [null, '', u] } }).select('username').lean();
    if (owner) await Trip.updateOne({ _id: t._id }, { $set: { username: owner.username } });
  }
  await Promise.all([
    Contract.updateMany({ username: u }, { $unset: { username: 1 } }),
    Reservation.updateMany({ username: u }, { $unset: { username: 1 } }),
    require('../models/HajjApplication').updateMany({ username: u }, { $unset: { username: 1 } }),
    ChatMessage.deleteMany({ clientUsername: u }),
    Trip.deleteMany({ $or: [myTrips, { username: u }] }),
    require('../models/ContractRequest').deleteMany({ username: u }),
    require('../models/PushSubscription').deleteMany({ username: u })
  ]);
  await User.deleteOne({ _id: user._id });
  await require('./photos').removePhotosOf(user._id);
  require('../lib/security').clearSessionCookie(res);
  require('../lib/audit').audit(req, 'account.delete', { target: u, detail: 'client deleted own account' });
  res.json({ ok: true });
}));

/* ---------- first login with a temporary username/password (made from a contract) ---------- */

// POST /api/me/first-login { username, password } - the client chooses their own username and
// password. Their contracts, bookings, chat and trips move to the new username. → { token, user }
router.post('/first-login', wrap(async (req, res) => {
  if (req.user.role !== 'client') return res.status(403).json({ error: 'Clients only.' });
  const user = await User.findOne({ username: req.user.username });
  if (!user) return res.status(404).json({ error: 'Account not found.' });
  if (!user.mustChangeLogin) return res.status(400).json({ error: 'Your login was already changed.' });
  const { USERNAME_RE, renameClient } = require('../lib/clientLogin');
  const newName = str(req.body && req.body.username, 100).toLowerCase();
  const password = typeof (req.body && req.body.password) === 'string' ? req.body.password : '';
  if (!USERNAME_RE.test(newName)) return res.status(400).json({ error: 'Username: 3 to 30 letters or numbers (English), with no spaces.', field: 'username' });
  if (newName === user.username) return res.status(400).json({ error: 'Choose a new username, different from the one you were given.', field: 'username' });
  if (newName === (process.env.BOOTSTRAP_ADMIN_USERNAME || 'admin').toLowerCase() || await User.exists({ username: newName })) {
    return res.status(409).json({ error: 'That username is already taken. Try another one.', field: 'username' });
  }
  if (!isStrongPassword(password)) return res.status(400).json({ error: PASSWORD_RULE_MESSAGE, field: 'password' });
  if (await bcrypt.compare(password, user.passwordHash)) return res.status(400).json({ error: 'Choose a new password, different from the one you were given.', field: 'password' });
  const old = user.username;
  user.username = newName;
  user.passwordHash = await bcrypt.hash(password, 10);
  user.mustChangeLogin = false;
  user.loginsFrom = new Date(); // a removed account that once had this username: its logins don't count
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  try { await user.save(); } catch (e) {
    // Someone took the same username a moment ago.
    if (e && e.code === 11000) return res.status(409).json({ error: 'That username is already taken. Try another one.', field: 'username' });
    throw e;
  }
  await renameClient(old, newName);
  const { forgetEmployee } = require('../middleware/auth'); forgetEmployee(old); forgetEmployee(newName); // both read fresh
  const { signToken, publicUser } = require('./auth');
  const token = signToken(user);
  require('../lib/security').setSessionCookie(res, token);
  res.json({ token, user: publicUser(user) });
}));

// Until a client chooses their own login, nothing else in their account can be used.
router.use(loginChosen);

function isBuiltInAdmin(req) {
  const bootstrapUsername = (process.env.BOOTSTRAP_ADMIN_USERNAME || 'admin').toLowerCase();
  return req.user.role === 'admin' && req.user.username === bootstrapUsername;
}

// GET /api/me/profile - used to pre-fill the Account Settings form
router.get('/profile', wrap(async (req, res) => {
  if (isBuiltInAdmin(req)) {
    return res.json({ username: req.user.username, name: req.user.name, role: 'admin', email: '', phone: '', address: '', builtIn: true });
  }
  const user = await User.findOne({ username: req.user.username }).select('username name email phone address role photo.at');
  if (!user) return res.status(404).json({ error: 'Account not found.' });
  res.json(user);
}));

// PUT /api/me/profile - update name/email/phone/address for any logged-in account
router.put('/profile', wrap(async (req, res) => {
  if (isBuiltInAdmin(req)) {
    return res.status(400).json({ error: 'This is the built-in Admin account. Update BOOTSTRAP_ADMIN_USERNAME/PASSWORD in your .env file instead.' });
  }
  const b = req.body || {};
  const name = str(b.name, 120), email = str(b.email, 200), phone = str(b.phone, 40), address = str(b.address, 300);
  // staff may leave the address empty; clients need it (it goes on their contracts)
  if (!name || !email || !phone || (!address && req.user.role === 'client')) {
    return res.status(400).json({ error: req.user.role === 'client' ? 'Name, email, phone and address are all required.' : 'Name, email and phone are required.' });
  }
  // A new email needs the current password: "forgot password" sends its link to this email, so whoever
  // could change it without the password could take the account for good.
  const me = await User.findOne({ username: req.user.username });
  if (!me) return res.status(404).json({ error: 'Account not found.' });
  if (email.toLowerCase() !== String(me.email || '').trim().toLowerCase()) {
    const ok = await currentPasswordOk(me, b.currentPassword);
    if (ok === 'locked') return res.status(429).json(LOCKED);
    if (!ok) return res.status(400).json({ error: 'To change your email, enter your current password.', field: 'currentPassword' }); // 400, not 401: 401 would log them out
    require('../lib/audit').audit(req, 'account.email', { target: me.username });
  }
  const user = await User.findOneAndUpdate(
    { username: req.user.username },
    { name, email, phone, address },
    { new: true }
  ).select('username name email phone address role');
  if (!user) return res.status(404).json({ error: 'Account not found.' });
  res.json(user);
}));

// POST /api/me/logout-all - end this account's login on every phone and browser (this one too) and stop
// their notifications. The built-in Admin: change its password in the server settings (that ends every Admin login).
router.post('/logout-all', wrap(async (req, res) => {
  if (isBuiltInAdmin(req)) return res.status(400).json({ error: 'This is the built-in Admin account. Change the Admin password in the server settings to end every Admin login.' });
  const user = await User.findOneAndUpdate({ username: req.user.username }, { $inc: { tokenVersion: 1 } }, { new: true }).select('username');
  if (!user) return res.status(404).json({ error: 'Account not found.' });
  require('../middleware/auth').forgetEmployee(user.username);
  await require('../models/PushSubscription').deleteMany({ username: user.username });
  require('../lib/audit').audit(req, 'account.logoutAll', { target: user.username });
  require('../lib/security').clearSessionCookie(res);
  res.json({ ok: true });
}));

// PUT /api/me/password - change your own password
router.put('/password', wrap(async (req, res) => {
  if (isBuiltInAdmin(req)) {
    return res.status(400).json({ error: 'This is the built-in Admin account. Update BOOTSTRAP_ADMIN_PASSWORD in your .env file instead.' });
  }
  const { currentPassword, newPassword } = req.body || {};
  if (typeof currentPassword !== 'string' || !currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Current password and a new password are required.' });
  }
  if (!isStrongPassword(newPassword)) {
    return res.status(400).json({ error: 'New password must be at least 8 characters and include an uppercase letter, a lowercase letter, a number, and a special character.' });
  }
  const user = await User.findOne({ username: req.user.username });
  if (!user) return res.status(404).json({ error: 'Account not found.' });

  const ok = await currentPasswordOk(user, currentPassword);
  if (ok === 'locked') return res.status(429).json(LOCKED);
  if (!ok) return res.status(400).json({ error: 'Current password is incorrect.', field: 'currentPassword' });   // 400, not 401: 401 would log them out

  user.passwordHash = await bcrypt.hash(newPassword, 10);
  user.tokenVersion = (user.tokenVersion || 0) + 1; // logs out every other device
  await user.save();
  await require('../middleware/auth').endOldDevices(user.username);
  // This device stays logged in with a fresh login.
  const { signToken } = require('./auth');
  const token = signToken(user);
  require('../lib/security').setSessionCookie(res, token);
  require('../lib/audit').audit(req, 'password.change', { target: user.username });
  res.json({ success: true, token });
}));

// GET /api/me/contract - clients only: the most recent contract linked to this account.
// Uses the client view: no ID numbers, internal staff fields or cancellation internals.
router.get('/contract', requireRole('client'), wrap(async (req, res) => {
  const contract = await Contract.findOne({ username: req.user.username }).sort({ contractDate: -1 }).lean();
  res.json(contract ? toClientView(contract) : null);
}));

// GET /api/me/trips - clients only
router.get('/trips', requireRole('client'), wrap(async (req, res) => {
  const trips = await Trip.visibleTo(req.user.username); // a contract's trips only while it is linked to this account
  res.json(trips);
}));

// GET /api/me/contracts - clients only: their linked contracts, with what the booking window needs.
router.get('/contracts', requireRole('client'), wrap(async (req, res) => {
  const list = await Contract.find({ username: req.user.username }).select('-sheet -client.idNumber -client.idType').sort({ contractDate: -1 }).lean();
  const catalog = await getCatalog();
  res.json(list.map((c) => {
    const comp = computeContract(c);
    return {
      contractNo: c.contractNo, clientName: (c.client && c.client.name) || c.contractNo, pax: c.pax || null, maxTravelers: maxTravelersFor(c, catalog),
      nights: c.gift ? null : { total: c.nights || 0, balance: comp.nightsBalance }, status: comp.status,
      blocked: !!(c.blocked && c.blocked.at), gift: !!c.gift, endOfContract: c.endOfContract,
      roomGender: c.pax === 1 ? require('../lib/sharedRooms').genderFromId(c.client && c.client.idNumber) : null
    };
  }));
}));

// Names as people type them: no tashkeel, one spelling for alef/ya/ta marbuta, "عبد الله" = "عبدالله".
function nameKey(s) {
  return String(s || '').replace(/[ً-ٟـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/عبد\s+/g, 'عبد').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean);
}
// A few wrong tries are fine; many in a row are blocked for an hour (guessing contract numbers).
const HOUR = 3600000;
const linkTries = keepSmall(new Map(), (t) => Date.now() - t.since > HOUR, (t) => t.n >= 5);   // account → { n, since }
const linkTriesNet = keepSmall(new Map(), (t) => Date.now() - t.since > HOUR, (t) => t.n >= LINK_PER_NET); // network → { n, since }: new accounts get no fresh tries
const LINK_PER_NET = 15;
/** Take one try (before the slow check, so tries sent at once can't get past the limit); false when none are left. */
function takeTry(map, key, max) {
  let t = map.get(key);
  if (!t && !map.room(key)) return false; // no room (a flood of live limits): no try that can't be counted
  if (!t || Date.now() - t.since > HOUR) { t = { n: 0, since: Date.now() }; map.set(key, t); }
  if (t.n >= max) return false;
  t.n += 1;
  return true;
}

// POST /api/me/link-contract { contractNo, ownerName, phone } - clients only.
// Links a contract to this account when the owner's name and a mobile number on it match.
router.post('/link-contract', requireRole('client'), wrap(async (req, res) => {
  const u = req.user.username;
  const b = req.body || {};
  const contractNo = str(b.contractNo, 60);
  const typed = nameKey(str(b.ownerName, 200));
  const phone = normalizePhone(str(b.phone, 40));
  if (!contractNo || typed.length < 2 || !/^01\d{9}$/.test(phone)) {
    return res.status(400).json({ error: "Enter the contract number, the owner's name (at least two names) and the mobile number written in the contract." });
  }
  // 5 tries an hour per account and 15 per network, counted before the lookup
  if (!takeTry(linkTries, u, 5) || !takeTry(linkTriesNet, netOf(req.ip), LINK_PER_NET)) {
    return res.status(429).json({ error: 'Too many tries. Please wait an hour or contact us.' });
  }
  const c = await Contract.findOne({ contractNo, gift: { $ne: true } }).select('contractNo username client.name client.phones').lean();
  const stored = c ? nameKey(c.client && c.client.name) : [];
  const ok = c && (c.client.phones || []).includes(phone) && typed.every((w, i) => stored[i] === w);
  if (!ok) {
    return res.status(400).json({ error: "These details don't match our records. Check them against your contract, or contact us." });
  }
  // Linked only while it is still free (or already this account's), checked in the same step as the save.
  const linked = await Contract.updateOne({ contractNo: c.contractNo, username: { $in: [null, '', u] } }, { $set: { username: u } });
  if (!linked.matchedCount) return res.status(409).json({ error: 'This contract is already linked to another account. Please contact us.' });
  linkTries.delete(u);
  if (linked.modifiedCount) require('../lib/audit').audit(req, 'contract.link', { target: c.contractNo, detail: 'by the client @' + u });
  res.json({ contractNo: c.contractNo });
}));

// POST /api/me/reservations - clients only: book a trip on one of their own contracts.
//   { contractNo, scheduleId, travelers: [{ name, age, extras }], hotels, roomPlan, extraNights, notes }
// Same rules as staff bookings (persons, nights, seats). The photos are uploaded right after
// (POST /api/booking-docs/:id).
router.post('/reservations', requireRole('client'), wrap(async (req, res) => {
  const b = req.body || {};
  const c = await Contract.findOne({ contractNo: str(b.contractNo, 60), username: req.user.username }).lean();
  if (!c) return res.status(400).json({ error: 'Link your contract to your account first.' });
  // At most 3 requests waiting for approval per client account (each holds seats on its trip until answered),
  // one at a time per account so requests sent at once can't all pass.
  const out = await require('../lib/http').oneAtATimeFor('client-book:' + req.user.username, async () => {
    if (await Reservation.countDocuments({ username: req.user.username, status: 'pending' }) >= 3) {
      return { status: 400, body: { error: 'You already have 3 booking requests waiting. We will answer them soon; then you can ask for more.' } };
    }
    return bookOnContract({ user: req.user, contract: c, scheduleId: b.scheduleId, travelers: b.travelers, notes: b.notes, extraNights: b.extraNights, roomPlan: b.roomPlan, hotels: b.hotels, needsApproval: true, gender: b.gender });
  });
  if (out.status !== 201) return res.status(out.status).json(out.body);
  const r = out.body;
  res.status(201).json({ _id: r._id, contractNo: r.contractNo, destination: r.destination, start: r.start, end: r.end, status: r.status, travelers: r.travelers, nightsCharged: r.nightsCharged, nightsLeft: r.nightsLeft });
}));

// GET /api/me/reservations - clients only: my own requests plus trips booked on my contracts
// (staff can book on a contract before the client had a website account).
router.get('/reservations', requireRole('client'), wrap(async (req, res) => {
  const myContracts = await Contract.find({ username: req.user.username }).distinct('contractNo');
  const reservations = await Reservation.find({
    // on a contract, only the account the contract is linked to NOW counts (not one it was unlinked from)
    $or: [{ username: req.user.username, contractNo: { $in: [null, ''] } }, ...(myContracts.length ? [{ contractNo: { $in: myContracts } }] : [])]
  }).select('-createdBy -notes -discountRequests -extraPayments -feeLines -extrasTotal -discountAmount -extrasPaid -hotels.makkah.extra -hotels.madinah.extra -documents.file -documents.uploadedBy -approvedBy -approvedAt -csApprovedBy -staffAlert -alertSeenBy -programs -__v').sort({ createdAt: -1 }).lean(); // internal staff fields and all fees stay hidden: Customer Service tells the client the fees
  // Keep only each extra's name and icon (no prices).
  const namesOnly = (p) => {
    if (!p || typeof p !== 'object') return undefined;
    const out = {};
    for (const [k, v] of Object.entries(p)) out[k] = v && typeof v === 'object' ? { en: v.en, ar: v.ar, icon: v.icon } : undefined;
    return out;
  };
  res.json(reservations.map((r) => ({ ...r, extraPrices: namesOnly(r.extraPrices) })));
}));

// GET /api/me/chat - clients only: my full chat history with Customer Service
router.get('/chat', requireRole('client'), wrap(async (req, res) => {
  const messages = await ChatMessage.find({ clientUsername: req.user.username }).sort({ createdAt: 1 });
  res.json(messages);
}));

// POST /api/me/chat - clients only: send a message to Customer Service
// A client sends at most 20 chat messages a minute and 300 a day (stops one account flooding support).
const chatSent = keepSmall(new Map(), (c) => Date.now() - c.day > 86400000, (c) => c.minN >= 20 || c.dayN >= 300); // username → { min, minN, day, dayN }
function chatAllowed(u) {
  if (!chatSent.has(u) && !chatSent.room(u)) return false; // no room (100,000 accounts at their limit: a flood): wait
  const now = Date.now(), c = chatSent.get(u) || { min: 0, minN: 0, day: 0, dayN: 0 };
  if (now - c.min > 60000) { c.min = now; c.minN = 0; }
  if (now - c.day > 86400000) { c.day = now; c.dayN = 0; }
  if (c.minN >= 20 || c.dayN >= 300) return false;
  c.minN++; c.dayN++; chatSent.set(u, c);
  return true;
}

router.post('/chat', requireRole('client'), wrap(async (req, res) => {
  const text = str(req.body && req.body.text, 4000);
  if (!text) return res.status(400).json({ error: 'Message text is required.' });
  if (!chatAllowed(req.user.username)) return res.status(429).json({ error: 'You are sending messages too fast. Please wait a minute.' });

  const message = await ChatMessage.create({
    clientUsername: req.user.username,
    sender: 'client',
    senderName: req.user.name,
    text
  });
  res.status(201).json(message);
}));

module.exports = router;
