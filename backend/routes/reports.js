// Reports (Reports tab). Admin always; other departments with the "reports" power.
// Every report returns the same shape so the page can show, print and download any of them:
//   { columns: [{ key, type }], rows: [...], totals: {...}, summary: [{ key, value, type }] }
// type: text | num | money | date | pct. Column/summary keys are translated on the page.
// Each report only uses the contract sections the department may read.

const express = require('express');
const mongoose = require('mongoose');
const Contract = require('../models/Contract');
const Reservation = require('../models/Reservation');
const Schedule = require('../models/Schedule');
const Room = require('../models/Room');
const HajjSeason = require('../models/HajjSeason');
const HajjApplication = require('../models/HajjApplication');
const { requireAuth } = require('../middleware/auth');
const { contractPermsFor } = require('../lib/permissions');
const { todayStr, addMonths } = require('../lib/contractCalc');
const { extrasOf } = require('../lib/bookingPrices');
const { allContracts } = require('../lib/contractCache');

const { roomsIn } = require('../lib/bookingCore');
const router = express.Router();
const { wrap } = require('../lib/http');
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const MAX_ROWS = 5000;
const COLLATOR = new Intl.Collator('ar', { numeric: true });

router.use(requireAuth, wrap(async (req, res, next) => {
  req.perms = await contractPermsFor(req.user);
  if (!req.perms.reports) return res.status(403).json({ error: 'Your department cannot open reports.' });
  next();
}));

const can = (req, section) => req.perms.admin || req.perms.sections.includes(section);
const bookingsPower = (req) => req.perms.admin || req.perms.reserve || req.perms.payment || req.perms.discount;
const dateParam = (v) => (DATE.test(String(v || '')) ? String(v) : '');
const inRange = (d, from, to) => !!d && (!from || d >= from) && (!to || d <= to);
const col = (key, type = 'text') => ({ key, type });

/* ---------------- the reports and who may open them ---------------- */

// group: which heading the report sits under on the page. needs: what this department must be able to read.
// filters: what the page should ask for. groupBy: the choices for "Group by".
const REPORTS = [
  { id: 'contracts', group: 'contracts', needs: [], filters: ['from', 'to', 'status', 'groupBy'],
    groupBy: ['status', 'flag', 'office', 'csOffice', 'sales', 'collector', 'year', 'endYear', 'hotelsLevel', 'clientType', 'years', 'nights', 'pax', 'purchaseType', 'umrahStatus'] },
  { id: 'expiring', group: 'contracts', needs: ['contract'], filters: ['days'] },
  { id: 'usage', group: 'contracts', needs: ['nights'], filters: ['from', 'to'] },
  { id: 'overdue', group: 'money', needs: ['payments'], filters: ['groupBy'], groupBy: ['office', 'collector', 'supervisor', 'sales', 'contract'] },
  { id: 'dueSchedule', group: 'money', needs: ['payments'], filters: ['months'] },
  { id: 'revenue', group: 'money', needs: ['payments'], filters: ['from', 'to', 'groupBy'], groupBy: ['endYear', 'endMonth'] },
  { id: 'cancellations', group: 'money', needs: ['cancellation'], filters: ['from', 'to', 'groupBy'], groupBy: ['contract', 'office', 'year', 'month'] },
  { id: 'trips', group: 'trips', needs: ['bookings'], filters: ['from', 'to'] },
  { id: 'manifest', group: 'trips', needs: ['bookings'], filters: ['trip'] },
  { id: 'rooming', group: 'trips', needs: ['bookings'], filters: ['trip'] },
  { id: 'extras', group: 'trips', needs: ['bookings'], filters: ['trip', 'from', 'to'] },
  { id: 'bookings', group: 'trips', needs: ['bookings'], filters: ['from', 'to', 'groupBy'], groupBy: ['staff', 'month', 'trip', 'status'] },
  { id: 'payments', group: 'money', needs: ['payment'], filters: ['from', 'to', 'groupBy'], groupBy: ['none', 'day', 'month', 'method', 'staff'] },
  { id: 'remaining', group: 'money', needs: ['payment'], filters: ['trip'] },
  { id: 'discounts', group: 'money', needs: ['bookings'], filters: ['from', 'to'] },
  { id: 'gifts', group: 'trips', needs: ['bookings'], filters: [] },
  { id: 'hajj', group: 'hajj', needs: ['hajj'], filters: ['season', 'groupBy'], groupBy: ['package', 'status', 'type', 'month', 'staff', 'list'] }
];

function allowed(req, rep) {
  return rep.needs.every((n) => (n === 'bookings' ? bookingsPower(req)
    : n === 'hajj' ? (req.perms.admin || req.perms.hajj || req.perms.payment)
    : n === 'payment' ? (req.perms.admin || req.perms.payment)
      : can(req, n)));
}

// GET /api/reports → the reports this person can open, plus the trips for the trip filter.
router.get('/', wrap(async (req, res) => {
  const trips = bookingsPower(req)
    ? (await Schedule.find().sort({ start: -1 }).select('destination start end tripNo').lean()).map((s) => ({ _id: s._id, destination: s.destination, start: s.start, end: s.end, tripNo: s.tripNo }))
    : [];
  const seasons = (req.perms.admin || req.perms.hajj || req.perms.payment)
    ? await HajjSeason.find().sort({ createdAt: -1 }).select('year title').lean() : [];
  res.json({ reports: REPORTS.filter((r) => allowed(req, r)).map(({ needs, ...r }) => r), trips, seasons });
}));

/* ---------------- helpers ---------------- */

// Contracts with their computed values, from the shared in-memory copy (lib/contractCache.js).
// Gift guests aren't sales.
const contractItems = async () => (await allContracts()).filter(({ c }) => !c.gift);

/** Group rows by a key, adding up the numeric fields given. */
function groupRows(items, keyOf, add) {
  const map = new Map();
  for (const it of items) {
    const k = keyOf(it);
    const key = k === undefined || k === null || k === '' ? '—' : String(k);
    if (!map.has(key)) map.set(key, { group: key });
    add(map.get(key), it);
  }
  return [...map.values()];
}
const inc = (o, k, v) => { o[k] = r2((o[k] || 0) + (Number(v) || 0)); };
function totalsOf(rows, columns) {
  const t = {};
  columns.filter((c) => c.type === 'num' || c.type === 'money').forEach((c) => { t[c.key] = r2(rows.reduce((s, r) => s + (Number(r[c.key]) || 0), 0)); });
  return t;
}
// Sort group rows: numbers as numbers, the "—" group last.
function sortGroups(rows) {
  return rows.sort((a, b) => {
    if (a.group === '—') return 1;
    if (b.group === '—') return -1;
    const x = Number(a.group), y = Number(b.group);
    if (Number.isFinite(x) && Number.isFinite(y)) return x - y;
    return COLLATOR.compare(String(a.group), String(b.group));
  });
}
const firstFlag = (c) => { const f = c.flags || {}; return f.CXL ? 'CXL' : f.PC ? 'PC' : f.Full ? 'Full' : f.UC ? 'UC' : 'none'; };
const phoneOf = (req, c) => (can(req, 'client') && c && c.client && c.client.phones && c.client.phones[0]) || '';
const tripLabel = (r) => `${r.destination || ''} ${r.start || ''}`.trim();

/** Active (not cancelled) bookings, optionally of one trip or with the trip starting in a range. */
async function loadBookings({ trip, from, to } = {}) {
  const filter = { status: { $ne: 'rejected' } };
  if (trip) filter.scheduleId = new mongoose.Types.ObjectId(trip);
  if (from || to) filter.start = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };
  return Reservation.find(filter).lean();
}
// The hotels of a booking or room in one city ("A + B"), newer typed names first, else the older single pick.
const hotelsText = (r, city) => ((r.hotelNames && r.hotelNames[city]) || []).join(' + ') || (r.hotels && r.hotels[city] && r.hotels[city].name) || '';
const labelOf = (r, k) => { const p = r.extraPrices && r.extraPrices[k]; return (p && typeof p === 'object' && (p.en || k)) || k; };

/* ---------------- each report ---------------- */

const RUN = {
  // Contracts summary, grouped (status, flags UC/Full/PC/CXL, office, year, nights, ...).
  async contracts(req, q) {
    const from = dateParam(q.from), to = dateParam(q.to);
    const groupBy = REPORTS[0].groupBy.includes(q.groupBy) ? q.groupBy : 'status';
    const today = todayStr();
    const money = can(req, 'payments'), nights = can(req, 'nights'), contract = can(req, 'contract');
    const keyOf = {
      status: (x) => x.comp.status, flag: (x) => can(req, 'team') ? firstFlag(x.c) : '', office: (x) => can(req, 'team') ? x.c.office : '',
      csOffice: (x) => can(req, 'team') ? x.c.csOffice : '', sales: (x) => can(req, 'team') ? x.c.team && x.c.team.sales : '',
      collector: (x) => can(req, 'team') ? x.c.team && x.c.team.collector : '',
      // contract details only for those who may see the contract section
      year: (x) => contract ? (x.c.contractDate || '').slice(0, 4) : '', endYear: (x) => contract ? (x.c.endOfContract || '').slice(0, 4) : '',
      hotelsLevel: (x) => contract ? x.c.hotelsLevel : '', clientType: (x) => contract ? x.c.clientType : '', years: (x) => contract ? x.c.yearsOfContract : '',
      nights: (x) => nights ? x.c.nights : '', pax: (x) => contract ? x.c.pax : '', purchaseType: (x) => money ? x.c.purchaseType : '',
      umrahStatus: (x) => nights ? x.c.umrahStatus : ''
    }[groupBy];
    let items = await contractItems();
    if (contract && (from || to)) items = items.filter((x) => inRange(x.c.contractDate, from, to));
    if (q.status) items = items.filter((x) => x.comp.status === q.status);
    const rows = sortGroups(groupRows(items, keyOf, (o, { c, comp }) => {
      inc(o, 'contracts', 1); if (contract) inc(o, 'pax', c.pax);
      if (nights) { inc(o, 'umrah', c.umrahCount); inc(o, 'nights', c.nights); inc(o, 'nightsUsed', c.nightsUsed); inc(o, 'websiteNights', c.websiteNights); inc(o, 'nightsBalance', comp.nightsBalance); }
      if (money) { inc(o, 'price', c.purchasePrice); inc(o, 'collected', comp.totalPaid); inc(o, 'remaining', comp.installmentsBalance); if (comp.overdueCount) { inc(o, 'overdueContracts', 1); inc(o, 'overdueAmount', comp.overdueAmount); } }
    }));
    const columns = [col('group'), col('contracts', 'num'), ...(contract ? [col('pax', 'num')] : []),
      ...(nights ? [col('umrah', 'num'), col('nights', 'num'), col('nightsUsed', 'num'), col('websiteNights', 'num'), col('nightsBalance', 'num')] : []),
      ...(money ? [col('price', 'money'), col('collected', 'money'), col('remaining', 'money'), col('overdueContracts', 'num'), col('overdueAmount', 'money')] : [])];
    rows.forEach((r) => { if (money) r.paidPct = r.price ? Math.round((r.collected / r.price) * 1000) / 10 : 0; });
    if (money) columns.splice(columns.findIndex((c) => c.key === 'remaining'), 0, col('paidPct', 'pct'));
    const totals = totalsOf(rows, columns);
    if (money) totals.paidPct = totals.price ? Math.round((totals.collected / totals.price) * 1000) / 10 : 0;
    return { columns, rows, totals, groupKey: groupBy };
  },

  // Contracts ending in the next N days (or that ended in the last N days, with negative N), with nights left.
  async expiring(req, q) {
    const days = Math.max(-3650, Math.min(3650, parseInt(q.days, 10) || 90));
    const today = todayStr();
    const limit = new Date(Date.now() + days * 86400000).toLocaleDateString('en-CA');
    const [lo, hi] = days >= 0 ? [today, limit] : [limit, today];
    const nights = can(req, 'nights');
    const rows = (await contractItems())
      .filter(({ c }) => inRange(c.endOfContract, lo, hi))
      .map(({ c, comp }) => {
        if (comp.status === 'cancelled') return null;
        return {
          contractNo: c.contractNo, client: c.client && c.client.name, phone: phoneOf(req, c), office: can(req, 'team') ? c.office : '',
          endOfContract: c.endOfContract, daysLeft: Math.round((new Date(c.endOfContract) - new Date(today)) / 86400000),
          ...(nights ? { nights: c.nights || 0, nightsBalance: comp.nightsBalance, umrahStatus: c.umrahStatus || '' } : {}),
          status: comp.status
        };
      }).filter(Boolean).sort((a, b) => a.endOfContract.localeCompare(b.endOfContract));
    const columns = [col('contractNo'), col('client'), ...(can(req, 'client') ? [col('phone')] : []), ...(can(req, 'team') ? [col('office')] : []),
      col('endOfContract', 'date'), col('daysLeft', 'num'), ...(nights ? [col('nights', 'num'), col('nightsBalance', 'num'), col('umrahStatus')] : []), col('status')];
    return {
      columns, rows: rows.slice(0, MAX_ROWS), totals: totalsOf(rows, columns.filter((c) => c.key !== 'daysLeft')),
      summary: [{ key: 'contracts', value: rows.length, type: 'num' }, ...(nights ? [{ key: 'withNightsLeft', value: rows.filter((r) => r.nightsBalance > 0).length, type: 'num' }] : [])]
    };
  },

  // Contract usage: every contract that used nights — when and on which trip.
  // From the old system (sheet) only the LAST use is known (last trip no., its date, last use date);
  // trips booked on the website are all listed.
  async usage(req, q) {
    const from = dateParam(q.from), to = dateParam(q.to);
    const items = await contractItems();
    const web = await Reservation.find({ status: { $ne: 'rejected' }, contractNo: { $nin: [null, ''] } })
      .select('contractNo destination start end nightsCharged nights status seats').sort({ start: 1 }).lean();
    const webBy = new Map();
    web.forEach((b) => { if (!webBy.has(b.contractNo)) webBy.set(b.contractNo, []); webBy.get(b.contractNo).push(b); });
    const rows = [];
    for (const { c, comp } of items) {
      const bs = webBy.get(c.contractNo) || [];
      const lastTrip = c.lastTrip || {};
      const sheetUsed = c.nightsUsed || 0;
      if (!sheetUsed && !bs.length && !c.lastUse && !lastTrip.date) continue;
      const dates = [c.lastUse, lastTrip.date, ...bs.map((b) => b.start)].filter(Boolean).sort();
      const usedWhen = dates[dates.length - 1] || '';
      if ((from || to) && !inRange(usedWhen, from, to)) continue;
      rows.push({
        contractNo: c.contractNo, ref: c.ref || '', client: c.client && c.client.name, phone: phoneOf(req, c),
        nights: c.nights || 0, nightsUsed: sheetUsed, websiteNights: bs.reduce((a, b) => a + (b.nightsCharged || 0), 0), nightsBalance: comp.nightsBalance,
        lastTripNo: lastTrip.no || '', lastTripDate: lastTrip.date || '', lastUse: c.lastUse || '',
        websiteTrips: bs.map((b) => `${b.destination} ${b.start}${b.nightsCharged ? ` (${b.nightsCharged})` : ''}${b.status === 'pending' ? ' *' : ''}`).join(' · '),
        usedWhen,
        // A date still ahead = a trip booked, not used yet (the old sheet also says booked / used).
        umrahStatus: usedWhen > todayStr() ? 'booked' : (c.umrahStatus || 'used')
      });
    }
    rows.sort((a, b) => (b.usedWhen || '').localeCompare(a.usedWhen || '') || String(a.contractNo).localeCompare(String(b.contractNo), 'en', { numeric: true }));
    const columns = [col('contractNo'), col('ref'), col('client'), ...(can(req, 'client') ? [col('phone')] : []),
      col('usedWhen', 'date'), col('umrahStatus'), col('lastTripNo'), col('lastTripDate', 'date'), col('lastUse', 'date'), col('websiteTrips'),
      col('nights', 'num'), col('nightsUsed', 'num'), col('websiteNights', 'num'), col('nightsBalance', 'num')];
    return {
      columns, rows: rows.slice(0, MAX_ROWS), totals: totalsOf(rows, columns.filter((c) => c.type === 'num')),
      summary: [
        { key: 'usedContracts', value: rows.length, type: 'num' },
        { key: 'withDate', value: rows.filter((r) => r.usedWhen).length, type: 'num' },
        { key: 'noDate', value: rows.filter((r) => !r.usedWhen).length, type: 'num' },
        { key: 'withWebsite', value: rows.filter((r) => r.websiteTrips).length, type: 'num' },
        { key: 'bookedAhead', value: rows.filter((r) => r.umrahStatus === 'booked').length, type: 'num' }
      ]
    };
  },

  // Overdue installments by office / collector / ... or one row per contract.
  async overdue(req, q) {
    const groupBy = ['office', 'collector', 'supervisor', 'sales', 'contract'].includes(q.groupBy) ? q.groupBy : 'office';
    const today = todayStr();
    const team = can(req, 'team');
    const items = (await contractItems()).filter((x) => x.comp.overdueCount > 0);
    if (groupBy === 'contract') {
      const rows = items.map(({ c, comp }) => ({
        contractNo: c.contractNo, client: c.client && c.client.name, phone: phoneOf(req, c), office: team ? c.office : '',
        collector: team ? c.team && c.team.collector : '', overdueCount: comp.overdueCount, overdueAmount: comp.overdueAmount,
        firstDue: (comp.schedule.find((s) => s.state === 'overdue') || {}).dueDate, remaining: comp.installmentsBalance
      })).sort((a, b) => b.overdueAmount - a.overdueAmount);
      const columns = [col('contractNo'), col('client'), ...(can(req, 'client') ? [col('phone')] : []), ...(team ? [col('office'), col('collector')] : []),
        col('overdueCount', 'num'), col('overdueAmount', 'money'), col('firstDue', 'date'), col('remaining', 'money')];
      return { columns, rows: rows.slice(0, MAX_ROWS), totals: totalsOf(rows, columns) };
    }
    if (!team) return { error: 'Grouping by office or team needs the Team section.' };
    const keyOf = { office: (x) => x.c.office, collector: (x) => x.c.team && x.c.team.collector, supervisor: (x) => x.c.team && x.c.team.collectionSupervisor, sales: (x) => x.c.team && x.c.team.sales }[groupBy];
    const rows = groupRows(items, keyOf, (o, { comp }) => { inc(o, 'contracts', 1); inc(o, 'overdueCount', comp.overdueCount); inc(o, 'overdueAmount', comp.overdueAmount); inc(o, 'remaining', comp.installmentsBalance); })
      .sort((a, b) => b.overdueAmount - a.overdueAmount);
    const columns = [col('group'), col('contracts', 'num'), col('overdueCount', 'num'), col('overdueAmount', 'money'), col('remaining', 'money')];
    return { columns, rows, totals: totalsOf(rows, columns), groupKey: groupBy };
  },

  // Installments still to collect, month by month (the next N months; overdue ones first).
  async dueSchedule(req, q) {
    const months = Math.max(1, Math.min(36, parseInt(q.months, 10) || 12));
    const today = todayStr();
    const end = addMonths(today.slice(0, 8) + '01', months);
    const map = new Map();
    const overdue = { group: 'overdue', installments: 0, contracts: 0, amount: 0 };
    for (const { c, comp } of await contractItems()) {
      if (comp.status === 'cancelled') continue;
      let countedOver = false;
      for (const s of comp.schedule) {
        const left = s.amount - s.paid;
        if (left <= 0) continue;
        if (s.state === 'overdue') { overdue.installments++; overdue.amount = r2(overdue.amount + left); if (!countedOver) { overdue.contracts++; countedOver = true; } continue; }
        if (s.dueDate >= end) break;
        const m = s.dueDate.slice(0, 7);
        if (!map.has(m)) map.set(m, { group: m, installments: 0, contracts: 0, amount: 0, _seen: new Set() });
        const o = map.get(m);
        o.installments++; o.amount = r2(o.amount + left);
        if (!o._seen.has(c.contractNo)) { o._seen.add(c.contractNo); o.contracts++; }
      }
    }
    const rows = [...(overdue.installments ? [overdue] : []), ...[...map.values()].sort((a, b) => a.group.localeCompare(b.group)).map(({ _seen, ...o }) => o)];
    const columns = [col('group'), col('contracts', 'num'), col('installments', 'num'), col('amount', 'money')];
    return { columns, rows, totals: totalsOf(rows, columns.filter((c) => c.key !== 'contracts')), groupKey: 'month' };
  },

  // Expired contracts: what was collected becomes revenue; nights never used are lost.
  async revenue(req, q) {
    const from = dateParam(q.from), to = dateParam(q.to);
    const groupBy = q.groupBy === 'endMonth' ? 'endMonth' : 'endYear';
    const today = todayStr();
    const nights = can(req, 'nights');
    const contract = can(req, 'contract'); // the end date is contract-section data: without it, one total, no date filter
    const items = (await contractItems())
      .filter((x) => x.comp.status === 'expired' && (!contract || inRange(x.c.endOfContract, from, to)));
    const rows = sortGroups(groupRows(items, (x) => (contract ? (x.c.endOfContract || '').slice(0, groupBy === 'endMonth' ? 7 : 4) : ''), (o, { c, comp }) => {
      inc(o, 'contracts', 1); inc(o, 'price', c.purchasePrice); inc(o, 'revenue', comp.totalPaid); inc(o, 'unpaid', Math.max(0, comp.installmentsBalance));
      if (nights) { inc(o, 'nights', c.nights); inc(o, 'unusedNights', Math.max(0, comp.nightsBalance)); }
    }));
    const columns = [col('group'), col('contracts', 'num'), col('price', 'money'), col('revenue', 'money'), col('unpaid', 'money'),
      ...(nights ? [col('nights', 'num'), col('unusedNights', 'num')] : [])];
    return { columns, rows, totals: totalsOf(rows, columns), groupKey: groupBy };
  },

  // Cancelled contracts (CXL): paid, cancellation fees, refunded.
  async cancellations(req, q) {
    const groupBy = ['office', 'year', 'month', 'contract'].includes(q.groupBy) ? q.groupBy : 'contract';
    const from = dateParam(q.from), to = dateParam(q.to);
    const k = (c) => c.cancellation || {};
    // The day it was cancelled (only known for contracts cancelled on the website).
    const day = (c) => k(c).date || (k(c).at ? new Date(k(c).at).toLocaleDateString('en-CA') : '');
    let items = (await contractItems()).filter((x) => x.comp.status === 'cancelled');
    if (from || to) items = items.filter((x) => inRange(day(x.c), from, to));
    const summary = [
      { key: 'contracts', value: items.length, type: 'num' },
      { key: 'totalPaid', value: r2(items.reduce((s, x) => s + (k(x.c).totalPaid || 0), 0)), type: 'money' },
      { key: 'fees', value: r2(items.reduce((s, x) => s + (k(x.c).fees || 0), 0)), type: 'money' },
      { key: 'refunded', value: r2(items.reduce((s, x) => s + (k(x.c).refunded || 0), 0)), type: 'money' }
    ];
    if (groupBy === 'contract') {
      const rows = items.map(({ c }) => ({
        contractNo: c.contractNo, client: c.client && c.client.name, office: can(req, 'team') ? c.office : '', contractDate: can(req, 'contract') ? c.contractDate : '',
        cancelledOn: day(c), cancelledBy: k(c).by || '',
        totalPaid: k(c).totalPaid || 0, fees: k(c).fees || 0, refunded: k(c).refunded || 0, usedNightsCost: k(c).usedNightsCost || 0, reason: k(c).reason || ''
      })).sort((a, b) => (b.cancelledOn || '').localeCompare(a.cancelledOn || '') || String(a.contractNo).localeCompare(String(b.contractNo), 'en', { numeric: true }));
      const columns = [col('contractNo'), col('client'), ...(can(req, 'team') ? [col('office')] : []), ...(can(req, 'contract') ? [col('contractDate', 'date')] : []),
        col('cancelledOn', 'date'), col('cancelledBy'),
        col('totalPaid', 'money'), col('fees', 'money'), col('usedNightsCost', 'money'), col('refunded', 'money'), col('reason')];
      return { columns, rows: rows.slice(0, MAX_ROWS), totals: totalsOf(rows, columns), summary };
    }
    const keyOf = groupBy === 'year' ? (x) => (can(req, 'contract') ? (x.c.contractDate || '').slice(0, 4) : '')
      : groupBy === 'month' ? (x) => day(x.c).slice(0, 7)
        : (x) => (can(req, 'team') ? x.c.office : '');
    const rows = sortGroups(groupRows(items, keyOf, (o, { c }) => {
      inc(o, 'contracts', 1); inc(o, 'totalPaid', k(c).totalPaid); inc(o, 'fees', k(c).fees); inc(o, 'refunded', k(c).refunded); inc(o, 'usedNightsCost', k(c).usedNightsCost);
    }));
    const columns = [col('group'), col('contracts', 'num'), col('totalPaid', 'money'), col('fees', 'money'), col('usedNightsCost', 'money'), col('refunded', 'money')];
    return { columns, rows, totals: totalsOf(rows, columns), groupKey: groupBy, summary };
  },

  // Every trip: seats, bookings, travellers, rooms and extras money.
  async trips(req, q) {
    const from = dateParam(q.from), to = dateParam(q.to);
    const filter = {};
    if (from || to) filter.start = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };
    const trips = await Schedule.find(filter).sort({ start: 1 }).lean();
    const ids = trips.map((s) => s._id);
    const bookings = await Reservation.find({ scheduleId: { $in: ids }, status: { $ne: 'rejected' } }).select('scheduleId seats extrasTotal discountAmount extrasPaid nights travelers.age roomPlan room').lean();
    const rooms = await Room.find({ scheduleId: { $in: ids } }).select('scheduleId members capacity').lean();
    const rows = trips.map((s) => {
      const bs = bookings.filter((b) => String(b.scheduleId) === String(s._id));
      const rs = rooms.filter((r) => String(r.scheduleId) === String(s._id));
      const trav = bs.flatMap((b) => b.travelers || []);
      const due = r2(bs.reduce((a, b) => a + (b.extrasTotal || 0) - (b.discountAmount || 0), 0));
      const paid = r2(bs.reduce((a, b) => a + (b.extrasPaid || 0), 0));
      return {
        trip: (s.destination && (s.destination.en || s.destination.ar)) || '', tripNo: s.tripNo || '', start: s.start, end: s.end,
        nights: Schedule.tripNights(s), airline: s.airline || '', makkahHotel: (s.makkah && s.makkah.hotel) || '', madinahHotel: (s.madinah && s.madinah.hotel) || '',
        seatsLeft: s.seats || 0, bookings: bs.length, travelers: bs.reduce((a, b) => a + (b.seats || 1), 0),
        adults: trav.filter((t) => !t.age || t.age === 'adult').length, children: trav.filter((t) => t.age === 'child').length, infants: trav.filter((t) => t.age === 'infant').length,
        // Rooms registered: each contract booking's own room(s) + the shared rooms with someone in them.
        privateRooms: bs.filter((b) => !(b.room && b.room.roomId)).reduce((a, b) => a + roomsIn(b.roomPlan), 0),
        sharedRooms: rs.filter((r) => r.members.length).length, sharedPeople: rs.reduce((a, r) => a + r.members.length, 0),
        due, paid, remaining: r2(due - paid)
      };
    });
    const columns = [col('trip'), col('tripNo'), col('start', 'date'), col('end', 'date'), col('nights', 'num'), col('airline'), col('makkahHotel'), col('madinahHotel'),
      col('seatsLeft', 'num'), col('bookings', 'num'), col('travelers', 'num'), col('adults', 'num'), col('children', 'num'), col('infants', 'num'),
      col('rooms', 'num'), col('privateRooms', 'num'), col('sharedRooms', 'num'), col('sharedPeople', 'num'), col('due', 'money'), col('paid', 'money'), col('remaining', 'money')];
    rows.forEach((r) => { r.rooms = r.privateRooms + r.sharedRooms; });
    return { columns, rows, totals: totalsOf(rows, columns.filter((c) => c.key !== 'nights')) };
  },

  // Passenger list of one trip: every traveller, their extras, visa by whom, room.
  async manifest(req, q) {
    if (!mongoose.isValidObjectId(q.trip)) return { error: 'Choose a trip.' };
    const bookings = await loadBookings({ trip: q.trip });
    const contracts = new Map((await Contract.find({ contractNo: { $in: bookings.map((b) => b.contractNo).filter(Boolean) } }).select('contractNo client.phones client.nationality gift').lean()).map((c) => [c.contractNo, c]));
    const rows = [];
    bookings.sort((a, b) => String(a.clientName || '').localeCompare(String(b.clientName || ''), 'ar') || 0).forEach((b) => {
      const c = contracts.get(b.contractNo);
      (b.travelers && b.travelers.length ? b.travelers : [{ name: b.clientName || b.username }]).forEach((t, i) => {
        const ex = extrasOf(t);
        rows.push({
          no: rows.length + 1, name: t.name, age: t.age || 'adult', contractNo: b.contractNo || '', client: i === 0 ? (b.clientName || '') : '',
          phone: i === 0 ? phoneOf(req, c) : '', nationality: (can(req, 'client') && c && c.client && c.client.nationality) || '', // client section only
          extras: ex.map((k) => labelOf(b, k)).join(', ') + (t.extraPerson ? (ex.length ? ', ' : '') + 'Extra person' : ''),
          visaBy: ex.includes('visa') || ex.includes('visaOnly') || ex.includes('ticket') ? 'ff' : 'client',
          room: b.room && b.room.number ? `${b.room.number} (${b.room.gender})` : '',
          makkahHotel: hotelsText(b, 'makkah'), madinahHotel: hotelsText(b, 'madinah'),
          gift: c && c.gift ? 'yes' : '', bookedBy: b.createdBy || ''
        });
      });
    });
    const columns = [col('no', 'num'), col('name'), col('age'), col('contractNo'), col('client'), ...(can(req, 'client') ? [col('phone'), col('nationality')] : []),
      col('extras'), col('visaBy'), col('makkahHotel'), col('madinahHotel'), col('room'), col('gift'), col('bookedBy')];
    return {
      columns, rows, totals: {},
      summary: [
        { key: 'bookings', value: bookings.length, type: 'num' }, { key: 'travelers', value: rows.length, type: 'num' },
        { key: 'adults', value: rows.filter((r) => r.age === 'adult').length, type: 'num' }, { key: 'children', value: rows.filter((r) => r.age === 'child').length, type: 'num' },
        { key: 'infants', value: rows.filter((r) => r.age === 'infant').length, type: 'num' }, { key: 'visaByClient', value: rows.filter((r) => r.visaBy === 'client').length, type: 'num' }
      ]
    };
  },

  // Rooms needed at each hotel: from each booking's room plan plus the shared rooms.
  async rooming(req, q) {
    if (!mongoose.isValidObjectId(q.trip)) return { error: 'Choose a trip.' };
    const trip = await Schedule.findById(q.trip).lean();
    if (!trip) return { error: 'Trip not found.' };
    const bookings = await loadBookings({ trip: q.trip });
    const rooms = await Room.find({ scheduleId: q.trip }).lean();
    const rows = [];
    let noPlan = 0;
    // Rooms per city and hotel: each booking's room plan at the hotel it chose, plus the shared rooms.
    ['makkah', 'madinah'].forEach((city) => {
      const fallback = '';
      const byHotel = new Map(); // hotel → { counts, people, travellers }
      const slot = (h) => { if (!byHotel.has(h)) byHotel.set(h, { counts: Array(10).fill(0), people: Array(10).fill(0), travellers: 0 }); return byHotel.get(h); };
      bookings.forEach((b) => {
        if (b.room && b.room.roomId) return; // counted with the shared rooms
        const h = slot(hotelsText(b, city) || fallback);
        h.travellers += b.seats || 1;
        const plan = b.roomPlan && b.roomPlan[city];
        if (!plan) { if (city === 'makkah') noPlan += b.seats || 1; return; }
        plan.forEach((n, i) => { h.counts[i] += n || 0; });
      });
      rooms.forEach((r) => {
        const h = slot(hotelsText(r, city) || fallback);
        const i = Math.min(10, r.capacity) - 1;
        h.counts[i]++; h.people[i] += r.members.length; h.travellers += r.members.length;
      });
      for (const [hotel, h] of byHotel) {
        h.counts.forEach((n, i) => { if (n) rows.push({ city, hotel, beds: i + 1, rooms: n, places: n * (i + 1), sharedPeople: h.people[i] }); });
      }
    });
    const columns = [col('city'), col('hotel'), col('beds', 'num'), col('rooms', 'num'), col('places', 'num'), col('sharedPeople', 'num')];
    return {
      columns, rows, totals: {},
      summary: [
        { key: 'travelers', value: bookings.reduce((a, b) => a + (b.seats || 1), 0), type: 'num' },
        { key: 'sharedRooms', value: rooms.length, type: 'num' },
        { key: 'noRoomPlan', value: noPlan, type: 'num' }
      ]
    };
  },

  // Extras by fee type (old system's VisaFees / MealFees / ... sums): travellers by age and money.
  async extras(req, q) {
    const trip = mongoose.isValidObjectId(q.trip) ? q.trip : '';
    const bookings = await loadBookings({ trip, from: trip ? '' : dateParam(q.from), to: trip ? '' : dateParam(q.to) });
    const map = new Map();
    bookings.forEach((b) => (b.feeLines || []).forEach((l) => {
      if (!map.has(l.key)) map.set(l.key, { extra: l.en || l.key, extraAr: l.ar || '', icon: l.icon || '', key: l.key, unit: l.unit || 'trip', adults: 0, children: 0, infants: 0, travelers: 0, amount: 0 });
      const o = map.get(l.key);
      o.adults += l.adult || 0; o.children += l.child || 0; o.infants += l.infant || 0; o.travelers += l.count || 0; o.amount = r2(o.amount + (l.amount || 0));
    }));
    const rows = [...map.values()].sort((a, b) => b.amount - a.amount);
    const columns = [col('extra'), col('adults', 'num'), col('children', 'num'), col('infants', 'num'), col('travelers', 'num'), col('amount', 'money')];
    const total = r2(bookings.reduce((a, b) => a + (b.extrasTotal || 0), 0));
    const discount = r2(bookings.reduce((a, b) => a + (b.discountAmount || 0), 0));
    const paid = r2(bookings.reduce((a, b) => a + (b.extrasPaid || 0), 0));
    return {
      columns, rows, totals: totalsOf(rows, columns.filter((c) => c.key !== 'travelers')),
      summary: [
        { key: 'bookings', value: bookings.length, type: 'num' }, { key: 'extrasTotal', value: total, type: 'money' },
        { key: 'discount', value: discount, type: 'money' }, { key: 'due', value: r2(total - discount), type: 'money' },
        { key: 'paid', value: paid, type: 'money' }, { key: 'remaining', value: r2(total - discount - paid), type: 'money' }
      ]
    };
  },

  // Bookings made, by employee / month / trip / status.
  async bookings(req, q) {
    const from = dateParam(q.from), to = dateParam(q.to);
    const groupBy = ['staff', 'month', 'trip', 'status'].includes(q.groupBy) ? q.groupBy : 'staff';
    const filter = {};
    if (from || to) filter.createdAt = { ...(from ? { $gte: new Date(from + 'T00:00:00') } : {}), ...(to ? { $lte: new Date(to + 'T23:59:59') } : {}) };
    const list = await Reservation.find(filter).select('createdBy createdAt destination start status seats nights extrasTotal discountAmount extrasPaid').lean();
    const keyOf = { staff: (r) => r.createdBy || 'client', month: (r) => new Date(r.createdAt).toLocaleDateString('en-CA').slice(0, 7), trip: tripLabel, status: (r) => (r.status === 'rejected' ? 'cancelled' : r.status) }[groupBy];
    const rows = groupRows(list, keyOf, (o, r) => {
      inc(o, 'bookings', 1);
      if (r.status === 'rejected') { inc(o, 'cancelled', 1); return; }
      inc(o, 'travelers', r.seats || 1); inc(o, 'nights', r.nights); inc(o, 'extrasTotal', r.extrasTotal); inc(o, 'discount', r.discountAmount);
      inc(o, 'paid', r.extrasPaid); inc(o, 'remaining', (r.extrasTotal || 0) - (r.discountAmount || 0) - (r.extrasPaid || 0));
    });
    sortGroups(rows);
    const columns = [col('group'), col('bookings', 'num'), col('cancelled', 'num'), col('travelers', 'num'), col('nights', 'num'),
      col('extrasTotal', 'money'), col('discount', 'money'), col('paid', 'money'), col('remaining', 'money')];
    return { columns, rows, totals: totalsOf(rows, columns), groupKey: groupBy };
  },

  // Payments on extras (with receipt numbers), as a list or added up by day / month / method / employee.
  async payments(req, q) {
    const from = dateParam(q.from), to = dateParam(q.to);
    const groupBy = ['none', 'day', 'month', 'method', 'staff'].includes(q.groupBy) ? q.groupBy : 'none';
    const list = await Reservation.find({ 'extraPayments.0': { $exists: true } }).select('contractNo clientName destination start extraPayments').lean();
    const pays = list.flatMap((r) => r.extraPayments.filter((p) => inRange(p.date, from, to)).map((p) => ({ r, p })));
    if (groupBy === 'none') {
      const rows = pays.sort((a, b) => String(b.p.date).localeCompare(String(a.p.date))).map(({ r, p }) => ({
        date: p.date, receiptNo: p.receiptNo || '', amount: p.amount, method: p.method || 'cash', client: r.clientName || '',
        contractNo: r.contractNo || '', trip: tripLabel(r), recordedBy: p.recordedBy || '', note: p.note || ''
      }));
      const columns = [col('date', 'date'), col('receiptNo'), col('amount', 'money'), col('method'), col('client'), col('contractNo'), col('trip'), col('recordedBy'), col('note')];
      return { columns, rows: rows.slice(0, MAX_ROWS), totals: totalsOf(rows, columns), summary: [{ key: 'payments', value: rows.length, type: 'num' }, { key: 'amount', value: totalsOf(rows, columns).amount, type: 'money' }] };
    }
    const keyOf = { day: (x) => x.p.date, month: (x) => String(x.p.date).slice(0, 7), method: (x) => x.p.method || 'cash', staff: (x) => x.p.recordedBy }[groupBy];
    const rows = groupRows(pays, keyOf, (o, { p }) => { inc(o, 'payments', 1); inc(o, 'amount', p.amount); });
    sortGroups(rows);
    if (groupBy === 'day' || groupBy === 'month') rows.reverse();
    const columns = [col('group'), col('payments', 'num'), col('amount', 'money')];
    return { columns, rows, totals: totalsOf(rows, columns), groupKey: groupBy };
  },

  // Bookings with extras still to pay, by trip.
  async remaining(req, q) {
    const trip = mongoose.isValidObjectId(q.trip) ? q.trip : '';
    const list = (await loadBookings({ trip })).filter((b) => (b.extrasTotal || 0) - (b.discountAmount || 0) - (b.extrasPaid || 0) > 0.001);
    const contracts = new Map((await Contract.find({ contractNo: { $in: list.map((b) => b.contractNo).filter(Boolean) } }).select('contractNo client.phones').lean()).map((c) => [c.contractNo, c]));
    const rows = list.sort((a, b) => String(a.start).localeCompare(String(b.start))).map((b) => {
      const due = r2((b.extrasTotal || 0) - (b.discountAmount || 0));
      const dates = (b.extraPayments || []).map((p) => p.date).sort();
      return {
        contractNo: b.contractNo || '', client: b.clientName || '', phone: phoneOf(req, contracts.get(b.contractNo)), trip: tripLabel(b),
        travelers: b.seats || 1, due, paid: r2(b.extrasPaid), remaining: r2(due - (b.extrasPaid || 0)), lastPayment: dates[dates.length - 1] || ''
      };
    });
    const columns = [col('contractNo'), col('client'), ...(can(req, 'client') ? [col('phone')] : []), col('trip'), col('travelers', 'num'),
      col('due', 'money'), col('paid', 'money'), col('remaining', 'money'), col('lastPayment', 'date')];
    return { columns, rows: rows.slice(0, MAX_ROWS), totals: totalsOf(rows, columns) };
  },

  // Discount requests and what the Admin decided.
  async discounts(req, q) {
    const from = dateParam(q.from), to = dateParam(q.to);
    const list = await Reservation.find({ 'discountRequests.0': { $exists: true } }).select('contractNo clientName destination start extrasTotal discountRequests').lean();
    const rows = list.flatMap((r) => r.discountRequests.map((d) => ({ r, d })))
      .filter(({ d }) => inRange(new Date(d.requestedAt).toLocaleDateString('en-CA'), from, to))
      .sort((a, b) => new Date(b.d.requestedAt) - new Date(a.d.requestedAt))
      .map(({ r, d }) => ({
        date: new Date(d.requestedAt).toLocaleDateString('en-CA'), contractNo: r.contractNo || '', client: r.clientName || '', trip: tripLabel(r),
        extrasTotal: r.extrasTotal || 0, asked: d.kind === 'percent' ? `${d.value}%` : '', amount: d.amount || 0,
        approved: d.status === 'approved' ? d.amount : 0, status: d.status, requestedBy: d.requestedBy || '', decidedBy: d.decidedBy || '', reason: d.reason || ''
      }));
    const columns = [col('date', 'date'), col('contractNo'), col('client'), col('trip'), col('extrasTotal', 'money'), col('asked'), col('amount', 'money'),
      col('approved', 'money'), col('status'), col('requestedBy'), col('decidedBy'), col('reason')];
    return {
      columns, rows: rows.slice(0, MAX_ROWS), totals: totalsOf(rows, columns.filter((c) => c.key === 'approved')),
      summary: [
        { key: 'requests', value: rows.length, type: 'num' }, { key: 'pending', value: rows.filter((x) => x.status === 'pending').length, type: 'num' },
        { key: 'approvedCount', value: rows.filter((x) => x.status === 'approved').length, type: 'num' }, { key: 'approved', value: r2(rows.reduce((a, x) => a + x.approved, 0)), type: 'money' }
      ]
    };
  },

  // Hajj applications (lottery and direct): people and money, by package / status / type / month / employee, or a list of people.
  async hajj(req, q) {
    const groupBy = ['package', 'status', 'type', 'month', 'staff', 'list'].includes(q.groupBy) ? q.groupBy : 'package';
    const filter = {};
    if (mongoose.isValidObjectId(q.season)) filter.seasonId = q.season;
    const apps = (await HajjApplication.find(filter).lean()).map((a) => {
      const due = r2(HajjApplication.dueOf(a));
      return { a, due, paid: r2(a.paid), remaining: r2(Math.max(0, due - (a.paid || 0))) };
    });
    const pkgName = (a) => (a.packageName && (a.packageName.en || a.packageName.ar)) || '';
    if (groupBy === 'list') {
      const showIds = req.perms.admin || req.perms.sections.includes('idNumber');
      const rows = apps.sort((x, y) => String(x.a.appNo).localeCompare(String(y.a.appNo))).flatMap(({ a, due, paid, remaining }) => a.applicants.map((p, i) => ({
        appNo: a.appNo, hajjType: a.type, status: a.status, hajjPackage: pkgName(a),
        name: p.name, idNumber: showIds ? p.idNumber : '…' + String(p.idNumber || '').slice(-4),
        ageYears: p.birthDate ? Math.floor((Date.now() - new Date(p.birthDate)) / 31557600000) : null,
        gender: p.gender || '', phone: can(req, 'client') ? p.phone || '' : '', relation: p.relation || '',
        due: i === 0 ? due : 0, paid: i === 0 ? paid : 0, remaining: i === 0 ? remaining : 0
      })));
      const columns = [col('appNo'), col('hajjType'), col('status'), col('hajjPackage'), col('name'), col('idNumber'), col('ageYears', 'num'), col('gender'),
        ...(can(req, 'client') ? [col('phone')] : []), col('relation'), col('due', 'money'), col('paid', 'money'), col('remaining', 'money')];
      return { columns, rows: rows.slice(0, MAX_ROWS), totals: totalsOf(rows, columns.filter((c) => c.key !== 'ageYears')) };
    }
    const keyOf = {
      package: (x) => pkgName(x.a), status: (x) => x.a.status, type: (x) => x.a.type,
      month: (x) => new Date(x.a.createdAt).toLocaleDateString('en-CA').slice(0, 7), staff: (x) => (x.a.source === 'client' ? 'client' : x.a.createdBy)
    }[groupBy];
    const rows = sortGroups(groupRows(apps, keyOf, (o, { a, due, paid, remaining }) => {
      inc(o, 'applications', 1);
      if (a.status === 'cancelled') { inc(o, 'cancelled', 1); return; }
      inc(o, 'persons', a.persons); inc(o, 'due', due); inc(o, 'paid', paid); inc(o, 'remaining', remaining);
    }));
    const columns = [col('group'), col('applications', 'num'), col('cancelled', 'num'), col('persons', 'num'), col('due', 'money'), col('paid', 'money'), col('remaining', 'money')];
    const live = apps.filter((x) => x.a.status !== 'cancelled');
    const persons = (st) => live.filter((x) => x.a.status === st).reduce((s, x) => s + x.a.persons, 0);
    return {
      columns, rows, totals: totalsOf(rows, columns),
      groupKey: { package: 'hajjPackage', type: 'hajjType' }[groupBy] || groupBy,
      summary: [
        { key: 'hajjRegistered', value: persons('registered'), type: 'num' }, { key: 'hajjWon', value: persons('won'), type: 'num' },
        { key: 'hajjLost', value: persons('lost'), type: 'num' }, { key: 'hajjBooked', value: persons('booked'), type: 'num' },
        { key: 'paid', value: r2(live.reduce((s, x) => s + x.paid, 0)), type: 'money' }, { key: 'remaining', value: r2(live.reduce((s, x) => s + x.remaining, 0)), type: 'money' }
      ]
    };
  },

  // Gift guests and the trips they were given.
  async gifts(req) {
    const guests = await Contract.find({ gift: true }).select('contractNo client.name client.phones client.nationality giftNote createdBy contractDate').sort({ contractNo: 1 }).lean();
    const bookings = await Reservation.find({ contractNo: { $in: guests.map((g) => g.contractNo) }, status: { $ne: 'rejected' } }).select('contractNo destination start extrasTotal discountAmount extrasPaid').lean();
    const rows = guests.map((g) => {
      const bs = bookings.filter((b) => b.contractNo === g.contractNo).sort((a, b) => String(b.start).localeCompare(String(a.start)));
      return {
        contractNo: g.contractNo, client: g.client && g.client.name, phone: phoneOf(req, g), nationality: can(req, 'client') ? (g.client && g.client.nationality) || '' : '',
        note: g.giftNote || '', createdBy: g.createdBy || '', date: can(req, 'contract') ? g.contractDate : '', trips: bs.length, lastTrip: bs[0] ? tripLabel(bs[0]) : '',
        extras: r2(bs.reduce((a, b) => a + (b.extrasTotal || 0) - (b.discountAmount || 0), 0)), paid: r2(bs.reduce((a, b) => a + (b.extrasPaid || 0), 0))
      };
    });
    const columns = [col('contractNo'), col('client'), ...(can(req, 'client') ? [col('phone'), col('nationality')] : []), col('note'), col('createdBy'),
      ...(can(req, 'contract') ? [col('date', 'date')] : []), col('trips', 'num'), col('lastTrip'), col('extras', 'money'), col('paid', 'money')];
    return { columns, rows, totals: totalsOf(rows, columns) };
  }
};

// GET /api/reports/:id?from=&to=&trip=&groupBy=&status=&days=&months=
router.get('/:id', wrap(async (req, res) => {
  const rep = REPORTS.find((r) => r.id === req.params.id);
  if (!rep) return res.status(404).json({ error: 'Report not found.' });
  if (!allowed(req, rep)) return res.status(403).json({ error: 'Your department cannot open this report.' });
  const out = await RUN[rep.id](req, req.query || {});
  if (out.error) return res.status(400).json({ error: out.error });
  res.json({ id: rep.id, generatedAt: new Date(), truncated: (out.rows || []).length >= MAX_ROWS, summary: [], ...out });
}));

module.exports = router;
