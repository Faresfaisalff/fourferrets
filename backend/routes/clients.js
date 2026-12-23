const express = require('express');
const User = require('../models/User');
const Contract = require('../models/Contract');
const Trip = require('../models/Trip');
const { requireAuth, requireRole } = require('../middleware/auth');
const { requirePower } = require('../lib/permissions');
const { computeContract, toStaffView, normalizePhone } = require('../lib/contractCalc');
const { contractPermsFor, visibleSections, redactContract } = require('../lib/permissions');

// Linking contracts here needs the 'link' power (Admin always; Managers if the Admin allows it).
const canLink = async (req, res, next) => {
  try {
    if ((await contractPermsFor(req.user)).link) return next();
    res.status(403).json({ error: 'Your department cannot link contracts.' });
  } catch (e) { next(e); }
};

const router = express.Router();
// Errors in async routes go to the error handler (a JSON answer) instead of stopping the server.
const { wrap } = require('../lib/http');

// Everything in this file is staff-only (Admin or Manager).
// Client accounts: the Admin and employees with the "clients" power.
router.use(requireAuth, requirePower('clients'));

// GET /api/clients - list all client accounts
router.get('/', wrap(async (req, res) => {
  const clients = await User.find({ role: 'client' })
    .select('username name email phone createdAt')
    .sort({ createdAt: -1 });
  res.json(clients);
}));

// Short summary of a contract for the client page.
// Which summary fields belong to which contract section (an employee sees only the sections given to them).
const SUMMARY_SECTIONS = { client: ['phones'],  // the name is always shown (as everywhere in the contract rules)
   payments: ['purchasePrice', 'paidPercent', 'balance'], nights: ['nightsBalance'],
   contract: ['contractDate', 'endOfContract'], team: ['office'] };  // as in lib/permissions.js SECTION_FIELDS
function contractSummary(c, sections) {
  const out = contractSummaryAll(c);
  Object.entries(SUMMARY_SECTIONS).forEach(([sec, keys]) => { if (!sections.includes(sec)) keys.forEach((k) => delete out[k]); });
  return out;
}
function contractSummaryAll(c) {
  const comp = computeContract(c);
  return {
    contractNo: c.contractNo,
    contractDate: c.contractDate,
    clientName: c.client && c.client.name,
    phones: (c.client && c.client.phones) || [],
    office: c.office,
    purchasePrice: c.purchasePrice,
    paidPercent: comp.paidPercent,
    balance: comp.installmentsBalance,
    nightsBalance: comp.nightsBalance,
    endOfContract: c.endOfContract,
    status: comp.status
  };
}

// GET /api/clients/:username - one client + linked contracts + suggested contracts + trips.
// `contract` (the most recent linked one) is kept for older callers.
router.get('/:username', wrap(async (req, res) => {
  const username = req.params.username.toLowerCase();
  const user = await User.findOne({ username, role: 'client' }).select('username name email phone address photo.at');
  if (!user) return res.status(404).json({ error: 'Client not found.' });

  // Contracts are Admin / Customer Service only, so Managers get the client and trips without them.
  const perms = await contractPermsFor(req.user);
  if (!perms.link) {
    // without the contract: no contract number or booking on the trips either
    const trips = await Trip.find(await Trip.visibleFilter(username)).select('-contractNo -reservationId').sort({ start: 1 });
    return res.json({ user, trips });
  }

  const phone = normalizePhone(user.phone);
  const [linked, suggested, trips] = await Promise.all([
    Contract.find({ username }).sort({ contractDate: -1 }).lean(),
    phone ? Contract.find({ $or: [{ 'client.phones': phone }, ...(Contract.fingerprintOf(phone, 'digits') ? [{ 'client.phonesFp': Contract.fingerprintOf(phone, 'digits') }] : [])], username: { $in: [null, ''] } }).lean() : [],
    Trip.visibleTo(username)
  ]);

  res.json({
    user,
    // only the contract sections this employee may see (linking alone doesn't open the whole contract)
    contract: linked[0] ? redactContract(toStaffView(linked[0]), visibleSections(perms, req.user, linked[0])) : null,
    contracts: linked.map((c) => contractSummary(c, visibleSections(perms, req.user, c))),
    suggestedContracts: suggested.map((c) => contractSummary(c, visibleSections(perms, req.user, c))),
    trips
  });
}));

// PUT /api/clients/:username/contract  { contractNo } - link an imported contract to this client.
// (Contracts now come from the Excel import; they are edited under /api/contracts.)
router.put('/:username/contract', canLink, wrap(async (req, res) => {
  const username = req.params.username.toLowerCase();
  const user = await User.findOne({ username, role: 'client' });
  if (!user) return res.status(404).json({ error: 'Client not found.' });

  const contractNo = String((req.body && req.body.contractNo) || '').trim();
  if (!contractNo) return res.status(400).json({ error: 'contractNo is required.' });

  const contract = await Contract.findOne({ contractNo });
  if (!contract) return res.status(404).json({ error: 'Contract not found.' });
  if (contract.username && contract.username !== username) {
    return res.status(409).json({ error: `Contract ${contractNo} is already linked to @${contract.username}.` });
  }
  const isNew = contract.username !== username;
  contract.username = username;
  await contract.save();
  if (isNew) require('../lib/audit').audit(req, 'contract.link', { target: contractNo, detail: '@' + username }); // the account gets its bookings and papers
  if (isNew) notify({ username }, 'linked', { id: contractNo, contractNo });
  // Only the sections this employee may see (linking alone doesn't open the whole contract).
  const perms = await contractPermsFor(req.user);
  res.json(redactContract(toStaffView(contract), visibleSections(perms, req.user, contract)));
}));

// DELETE /api/clients/:username/contract/:contractNo - unlink a contract from this client.
router.delete('/:username/contract/:contractNo', canLink, wrap(async (req, res) => {
  const username = req.params.username.toLowerCase();
  const r = await Contract.updateOne({ contractNo: req.params.contractNo, username }, { $unset: { username: 1 } });
  if (r.modifiedCount) require('../lib/audit').audit(req, 'contract.unlink', { target: req.params.contractNo, detail: '@' + username });
  res.json({ success: true });
}));

// POST /api/clients/:username/trips - add a trip for this client
router.post('/:username/trips', wrap(async (req, res) => {
  const username = req.params.username.toLowerCase();
  const user = await User.findOne({ username, role: 'client' });
  if (!user) return res.status(404).json({ error: 'Client not found.' });

  const b = req.body || {};
  const s = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const destination = s(b.destination, 120), notes = s(b.notes, 1000), start = s(b.start, 10), end = s(b.end, 10);
  if (!destination || !start || !end) {
    return res.status(400).json({ error: 'Destination, start date and end date are required.' });
  }
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  if (!DATE_RE.test(start) || !DATE_RE.test(end) || end < start) {
    return res.status(400).json({ error: 'Enter the start and end dates (the end on or after the start).' });
  }

  const trip = await Trip.create({ username, destination, notes, start, end, contractNo: '' }); // added by staff: no contract
  notify({ username }, 'tripAdded', { id: trip._id, destination, start });
  res.status(201).json(trip);
}));

// DELETE /api/clients/:username/trips/:tripId
router.delete('/:username/trips/:tripId', wrap(async (req, res) => {
  const username = req.params.username.toLowerCase();
  // any trip this client's page shows (also one of a contract linked to them since it was booked)
  if (!require('mongoose').isValidObjectId(req.params.tripId)) return res.status(404).json({ error: 'Trip not found.' });
  await Trip.deleteOne({ _id: req.params.tripId, ...(await Trip.visibleFilter(username)) });
  res.json({ success: true });
}));

// Phone notifications to the client (never hold up or break the answer).
const notify = (...a) => { require('../lib/push').notifyClient(...a); };

module.exports = router;
