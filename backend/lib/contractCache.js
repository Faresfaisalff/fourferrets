// All contracts with their computed values (status, balances, schedule), kept in memory.
// Working out 15,000 contracts takes seconds and blocks the server, so it's done once and then
// only contracts changed since the last look are reloaded (by updatedAt). A full reload happens
// when the day changes (statuses depend on today), when the number of contracts doesn't match
// (something added without a timestamp), and every 10 minutes to be safe. Deleted contracts are dropped.

const Contract = require('../models/Contract');
const { computeContract, todayStr } = require('./contractCalc');

// Everything the list, the summary and the reports use (not the raw sheet row or private fields).
const PROJECTION = '-sheet -remarks -sheetNotes -client.idNumber -client.idType -client.address -client.job -client.email -client.area';
const FULL_RELOAD_MS = 10 * 60 * 1000;

let state = null; // { map: Map(contractNo → { c, comp }), list: [...], today, checkedAt, fullAt }
let busy = null;

async function fullLoad(today) {
  const startedAt = new Date();
  const docs = await Contract.find({}).select(PROJECTION).lean();
  const map = new Map(docs.map((c) => [c.contractNo, { c, comp: computeContract(c, today) }]));
  state = { map, list: [...map.values()], today, checkedAt: startedAt, fullAt: Date.now() };
}

async function refresh() {
  const today = todayStr();
  if (!state || state.today !== today || Date.now() - state.fullAt > FULL_RELOAD_MS) return fullLoad(today);
  const startedAt = new Date();
  // A little overlap so a write that landed while we were reading isn't missed.
  const since = new Date(state.checkedAt.getTime() - 5000);
  const [changed, count] = await Promise.all([
    Contract.find({ updatedAt: { $gte: since } }).select(PROJECTION).lean(),
    Contract.countDocuments({})
  ]);
  if (changed.length) {
    changed.forEach((c) => state.map.set(c.contractNo, { c, comp: computeContract(c, today) }));
    state.list = [...state.map.values()];
  }
  if (count < state.map.size) {
    // Some were deleted: drop the ones no longer there (cheaper than reloading everything).
    const present = new Set(await Contract.distinct('contractNo'));
    for (const no of state.map.keys()) if (!present.has(no)) state.map.delete(no);
    state.list = [...state.map.values()];
  }
  if (count !== state.map.size) return fullLoad(today);
  state.checkedAt = startedAt;
}

/** [{ c, comp }] for every contract, up to date. Requests arriving together share one refresh. */
async function allContracts() {
  if (!busy) busy = refresh().finally(() => { busy = null; });
  await busy;
  return state.list;
}

module.exports = { allContracts };
