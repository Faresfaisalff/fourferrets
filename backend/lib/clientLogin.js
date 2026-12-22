// Client logins made from a contract (one by one, by Customer Service):
//  - username = the contract number; one account per client (contracts with the same national ID share it)
//  - the starting password is random (tempPassword): staff read it on screen or print it for the client.
//    (It used to be "@" + the contract number, which anyone who knew the number could guess.)
//  - at the first login the client must choose their own username and password.
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Contract = require('../models/Contract');
const Reservation = require('../models/Reservation');
const Trip = require('../models/Trip');
const ChatMessage = require('../models/ChatMessage');
const HajjApplication = require('../models/HajjApplication');

const USERNAME_RE = /^[a-z0-9._-]{3,30}$/;

/** A random temporary password that passes the strong-password rule (no look-alike letters). */
function tempPassword() {
  const pick = (set, n) => Array.from({ length: n }, () => set[crypto.randomInt(set.length)]);
  const chars = [...pick('ABCDEFGHJKLMNPQRSTUVWXYZ', 3), ...pick('abcdefghijkmnpqrstuvwxyz', 3), ...pick('23456789', 2), ...pick('#@%+', 1)];
  for (let i = chars.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
  return chars.join('');
}

/** A new starting password for a client login: random, never made from the contract. */
const startPassword = () => tempPassword();

const idKey = (c) => String((c.client && c.client.idNumber) || '').replace(/\D/g, '');
const reservedNames = () => [(process.env.BOOTSTRAP_ADMIN_USERNAME || 'admin').toLowerCase()];

/** The contracts of the same client (same national ID); just this one when there's no ID on file. */
async function sameClientContracts(c) {
  const id = idKey(c);
  if (id.length < 6) return [c];
  const idFp = Contract.fingerprintOf(id, 'digits');
  const all = await Contract.find({ $or: [{ 'client.idNumber': id }, ...(idFp ? [{ 'client.idFp': idFp }] : [])] }).select('contractNo username client.idNumber client.name client.phones gift').lean();
  return all.filter((x) => idKey(x) === id);
}

/** A free username made from the contract number (35473, then 35473-2, ...). */
async function freeUsername(contractNo) {
  const base = String(contractNo).toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 26) || 'client';
  for (let i = 1; i < 50; i++) {
    const u = i === 1 ? base : `${base}-${i}`;
    if (u.length >= 3 && !reservedNames().includes(u) && !(await User.exists({ username: u }))) return u;
  }
  return base + '-' + crypto.randomInt(1000, 9999);
}

/**
 * "Create login" on a contract. Returns { status, body }.
 * If the client already has an account (on this or another of their contracts), the contract is
 * linked to it and no new password is made.
 */
async function createLogin(contractNo, byUsername) {
  const c = await Contract.findOne({ contractNo }).lean();
  if (!c) return { status: 404, body: { error: 'Contract not found.' } };
  if (c.username && await User.exists({ username: c.username })) {
    return { status: 409, body: { error: `This contract already has a login (@${c.username}). Use "New password" if the client lost it.` } };
  }
  const family = await sameClientContracts(c);
  // Another contract of the same client already has an account: put this contract in it too.
  for (const x of family) {
    if (x.username && x.contractNo !== c.contractNo && await User.exists({ username: x.username, role: 'client' })) {
      await Contract.updateOne({ _id: c._id }, { $set: { username: x.username } });
      return { status: 200, body: { linkedTo: x.username, contracts: [x.contractNo, c.contractNo] } };
    }
  }
  const username = await freeUsername(c.contractNo);
  const password = startPassword();
  const phone = ((c.client && c.client.phones) || [])[0] || '';
  await User.create({
    username, passwordHash: await bcrypt.hash(password, 10), role: 'client', isApproved: true,
    name: (c.client && c.client.name) || c.contractNo, phone: phone || undefined, email: (c.client && c.client.email) || undefined,
    address: (c.client && c.client.address) || undefined, fromContract: true, mustChangeLogin: true
  });
  const nos = family.filter((x) => !x.username).map((x) => x.contractNo);
  if (!nos.includes(c.contractNo)) nos.push(c.contractNo);
  await Contract.updateMany({ contractNo: { $in: nos } }, { $set: { username } });
  // Bookings already made on these contracts now show in the client's account.
  await Reservation.updateMany({ contractNo: { $in: nos }, $or: [{ username: null }, { username: '' }, { username: { $exists: false } }] }, { $set: { username } });
  console.log(`[login] @${byUsername} created a login for contract ${c.contractNo}`); // no password in logs
  require('./audit').audit(null, 'client.login', { by: byUsername, target: username, detail: 'contract ' + c.contractNo });
  return { status: 201, body: { username, password, contracts: nos, phone } };
}

/** "New password": a fresh temporary password for the contract's account; the client must change it again. */
async function resetLogin(contractNo, byUsername) {
  const c = await Contract.findOne({ contractNo }).select('username client.phones').lean();
  if (!c) return { status: 404, body: { error: 'Contract not found.' } };
  const user = c.username && await User.findOne({ username: c.username, role: 'client' });
  if (!user) return { status: 404, body: { error: 'This contract has no client login yet. Use "Create login".' } };
  const password = startPassword();
  user.passwordHash = await bcrypt.hash(password, 10);
  user.mustChangeLogin = true;
  user.resetTokenHash = undefined; user.resetExpires = undefined;
  user.tokenVersion = (user.tokenVersion || 0) + 1; // the client's older logins stop working
  await user.save();
  require('../middleware/auth').forgetEmployee(user.username);
  await require('../models/PushSubscription').deleteMany({ username: user.username }); // older devices stop getting alerts
  console.log(`[login] @${byUsername} gave a new password to @${user.username}`);
  require('./audit').audit(null, 'client.newPassword', { by: byUsername, target: user.username, detail: 'contract ' + contractNo });
  return { status: 200, body: { username: user.username, password, phone: user.phone || ((c.client && c.client.phones) || [])[0] || '' } };
}

/** Move everything that belongs to a client from one username to another. */
async function renameClient(from, to) {
  await Promise.all([
    Contract.updateMany({ username: from }, { $set: { username: to } }),
    Reservation.updateMany({ username: from }, { $set: { username: to } }),
    Reservation.updateMany({ createdBy: from }, { $set: { createdBy: to } }),
    Trip.updateMany({ username: from }, { $set: { username: to } }),
    ChatMessage.updateMany({ clientUsername: from }, { $set: { clientUsername: to } }),
    HajjApplication.updateMany({ username: from }, { $set: { username: to } }),
    HajjApplication.updateMany({ createdBy: from }, { $set: { createdBy: to } }),
    require('../models/PushSubscription').updateMany({ username: from }, { $set: { username: to } }), // their phones follow the new name
    require('../models/ContractRequest').updateMany({ username: from }, { $set: { username: to } })
  ]);
}

/* ---------------- all at once (Admin): logins for every contract + an Excel list ---------------- */

// Starting passwords made in bulk use a lighter hash so ~12,000 take about a minute instead of 20.
// They must be changed at the first login (the client's own password gets the full cost).
const BULK_COST = 6;

/**
 * Make a login for every client who doesn't have one (one account per national ID; gift guests skipped).
 * resetUnused: also give a new temporary password to accounts that were never used (still temporary).
 * contractNos: only these contracts (optional).
 * Returns rows for the Excel file: one per account.
 */
async function bulkCreate({ resetUnused = false, contractNos, onProgress = () => {} } = {}) {
  const filter = { gift: { $ne: true }, ...(contractNos ? { contractNo: { $in: contractNos } } : {}) };
  const contracts = await Contract.find(filter).select('contractNo username client.name client.idNumber client.phones client.email client.address flags.CXL cancellation').lean();
  const users = await User.find({}).select('username role mustChangeLogin').lean();
  const taken = new Set([...users.map((u) => u.username), ...reservedNames()]);
  const userByName = new Map(users.map((u) => [u.username, u]));

  // Group the contracts by client: same national ID = same client; no ID = the contract alone.
  const groups = new Map();
  for (const c of contracts) {
    const id = idKey(c);
    const key = id.length >= 6 ? 'id:' + id : 'c:' + c.contractNo;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(c);
  }
  // Contracts of the same client outside the chosen ones may already have an account.
  const rows = [];
  const newUsers = [], linkOps = [], resetOps = [];
  const total = groups.size;
  let done = 0;
  const free = (contractNo) => {
    const base = String(contractNo).toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 26) || 'client';
    for (let i = 1; ; i++) { const u = i === 1 ? base : `${base}-${i}`; if (u.length >= 3 && !taken.has(u)) { taken.add(u); return u; } }
  };
  for (const list of groups.values()) {
    list.sort((a, b) => String(a.contractNo).localeCompare(String(b.contractNo), 'en', { numeric: true }));
    const first = list[0];
    const cl = first.client || {};
    const phone = (list.find((x) => ((x.client || {}).phones || []).length) || first).client;
    const row = {
      contracts: list.map((x) => x.contractNo).join(', '), name: cl.name || '', phone: ((phone && phone.phones) || [])[0] || '',
      cancelled: list.every((x) => (x.flags && x.flags.CXL) || (x.cancellation && Object.keys(x.cancellation).length)), username: '', password: '', note: ''
    };
    const linked = list.map((x) => x.username).find((u) => u && userByName.get(u) && userByName.get(u).role === 'client');
    if (linked) {
      row.username = linked;
      const unlinked = list.filter((x) => x.username !== linked).map((x) => x.contractNo);
      if (unlinked.length) linkOps.push({ nos: unlinked, username: linked });
      if (resetUnused && userByName.get(linked).mustChangeLogin) {
        row.password = startPassword();
        resetOps.push({ username: linked, hash: await bcrypt.hash(row.password, BULK_COST) });
        row.note = 'new';
      } else row.note = userByName.get(linked).mustChangeLogin ? 'unused' : 'own';
    } else {
      row.username = free(first.contractNo);
      row.password = startPassword();
      row.note = 'new';
      newUsers.push({
        username: row.username, passwordHash: await bcrypt.hash(row.password, BULK_COST), role: 'client', isApproved: true,
        name: cl.name || first.contractNo, phone: row.phone || undefined, email: cl.email || undefined, address: cl.address || undefined,
        fromContract: true, mustChangeLogin: true, createdAt: new Date(), updatedAt: new Date()
      });
      linkOps.push({ nos: list.map((x) => x.contractNo), username: row.username });
    }
    rows.push(row);
    done++;
    if (done % 200 === 0) { onProgress(done, total); await new Promise((r) => setImmediate(r)); } // keep the server answering others
  }
  onProgress(total, total);
  // Save: accounts first, then link the contracts (and their earlier bookings) to them.
  newUsers.forEach((u) => User.encryptPlain(u)); // raw insert skips Mongoose: encrypt here
  for (let i = 0; i < newUsers.length; i += 500) await User.collection.insertMany(newUsers.slice(i, i + 500), { ordered: false });
  for (let i = 0; i < resetOps.length; i += 500) {
    await User.bulkWrite(resetOps.slice(i, i + 500).map((r) => ({ updateOne: { filter: { username: r.username }, update: { $set: { passwordHash: r.hash, mustChangeLogin: true }, $unset: { resetTokenHash: 1, resetExpires: 1 }, $inc: { tokenVersion: 1 } } } })));
  }
  // older logins and alerts end (one delete for all, not one per account)
  const resetNames = resetOps.map((r) => r.username);
  resetNames.forEach(require('../middleware/auth').forgetEmployee);
  for (let i = 0; i < resetNames.length; i += 500) await require('../models/PushSubscription').deleteMany({ username: { $in: resetNames.slice(i, i + 500) } });
  for (let i = 0; i < linkOps.length; i += 500) {
    const part = linkOps.slice(i, i + 500);
    await Contract.bulkWrite(part.map((o) => ({ updateMany: { filter: { contractNo: { $in: o.nos } }, update: { $set: { username: o.username } } } })));
    await Reservation.bulkWrite(part.map((o) => ({ updateMany: { filter: { contractNo: { $in: o.nos }, $or: [{ username: null }, { username: '' }] }, update: { $set: { username: o.username } } } })));
  }
  return { rows, created: newUsers.length, reset: resetOps.length };
}

/** The Excel file for the list (one row per client account). */
function bulkExcel(rows) {
  const XLSX = require('xlsx');
  const NOTE = { new: 'New login', unused: 'Login given before (not used yet)', own: 'Already uses own login' };
  const data = rows.map((r) => ({
    'Contract no.': r.contracts, 'Client name': r.name, 'Phone': r.phone, 'Username': r.username,
    'Temporary password': r.password, 'Cancelled': r.cancelled ? 'Yes' : '', 'Note': NOTE[r.note] || ''
  }));
  const ws = XLSX.utils.json_to_sheet(data);
  ws['!cols'] = [{ wch: 22 }, { wch: 32 }, { wch: 14 }, { wch: 16 }, { wch: 18 }, { wch: 10 }, { wch: 30 }];
  ws['!autofilter'] = { ref: ws['!ref'] };
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Client logins');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

/**
 * Logins never used that still have the OLD starting password ("@" + the contract number, given before
 * 2026-12-15): anyone who knows the contract number could log in. Returns the contract numbers linked to them.
 * Slow on purpose (passwords are checked the slow, safe way), so it runs in the background.
 */
async function findGuessableLogins() {
  const users = await User.find({ role: 'client', mustChangeLogin: true }).select('username passwordHash').lean();
  const contracts = await Contract.find({ username: { $in: users.map((u) => u.username) } }).select('contractNo username').lean();
  const nosOf = new Map();
  contracts.forEach((c) => nosOf.set(c.username, [...(nosOf.get(c.username) || []), String(c.contractNo)]));
  const found = [];
  for (const u of users) {
    // shortcut: an unused login with no linked contract is skipped (the list can't reach it); give it a new password on its contract if one is linked later.
    const nos = nosOf.get(u.username);
    if (!nos || !u.passwordHash) continue;
    // The old password came from the contract the username was made from (35473, or 35473-2 for a second account).
    const tries = [...new Set([u.username, u.username.replace(/-\d+$/, ''), ...nos].map((x) => '@' + String(x).trim()))];
    for (const p of tries) if (await bcrypt.compare(p, u.passwordHash)) { found.push(nos[0]); break; }
  }
  return found;
}
// The last check, for the Admin's notice: { checking, contractNos, at }.
const guessable = { checking: false, contractNos: [], at: 0 };
async function checkGuessable() {
  if (guessable.checking) return guessable;
  guessable.checking = true;
  try { guessable.contractNos = await findGuessableLogins(); guessable.at = Date.now(); }
  finally { guessable.checking = false; }
  return guessable;
}

module.exports = { USERNAME_RE, tempPassword, startPassword, createLogin, resetLogin, renameClient, bulkCreate, bulkExcel, findGuessableLogins, checkGuessable, guessable };
