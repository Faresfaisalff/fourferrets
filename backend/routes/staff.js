// Employee accounts. Only the Admin creates, changes or removes them, and sets each employee's
// own access (there are no departments: everyone gets exactly the access the Admin gives them).

const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { requireAuth, requireRole, forgetEmployee } = require('../middleware/auth');
const { loadAll, accessFor, saveAccess, removeAccess, normalize } = require('../lib/permissions');

const router = express.Router();
const { audit } = require('../lib/audit'); // security log (Admin: Staff tab)
const { wrap } = require('../lib/http');

// Any account that isn't a client or the Admin is an employee ('staff', or an older role name).
const EMPLOYEE = { role: { $nin: ['client', 'admin'] } };
// Departments and levels (the Staff tab lists). jobTitle is kept as the English name for older screens.
const DEPARTMENTS = { cs: 'Customer Service', sales: 'Sales', accounting: 'Accounting', collector: 'Collector' };
const LEVELS = { owner: 'Owner', manager: 'Manager', employee: 'Employee' };
const titleOf = (d, l) => `${DEPARTMENTS[d]} ${LEVELS[l]}`;

// The one password rule for every account (lib/passwordRule.js).
const { isStrongPassword, PASSWORD_RULE_MESSAGE } = require('../lib/passwordRule');
const { normalizeWorkHours } = require('../lib/workHours');

// Extra time past working hours: the Admin and owners for any employee, a manager only for the
// employees (level "employee") of their own department. Nobody gives extra time to themselves.
const MAX_EXTRA_HOURS = 12;
async function bossOf(req) {
  if (req.user.role === 'admin') return { admin: true };
  const me = await User.findOne({ username: req.user.username, ...EMPLOYEE }).select('username level department').lean();
  return me && ['owner', 'manager'].includes(me.level) ? me : null;
}
const mayExtend = (boss, u) => u.username !== boss.username &&
  (boss.admin || boss.level === 'owner' || (u.level === 'employee' && !!boss.department && u.department === boss.department));

// GET /api/staff/team → the employees this person may give extra time to.
router.get('/team', requireAuth, wrap(async (req, res) => {
  const boss = await bossOf(req);
  if (!boss) return res.status(403).json({ error: 'Only owners and managers can give extra time.' });
  const users = await User.find(EMPLOYEE).select('username name department level workHours extraUntil isApproved').sort({ name: 1 }).lean();
  res.json(users.filter((u) => u.isApproved !== false && mayExtend(boss, u)).map((u) => ({
    username: u.username, name: u.name, department: u.department || '', level: u.level || '',
    workHours: u.workHours && u.workHours.from ? u.workHours : null,
    extraUntil: u.extraUntil && u.extraUntil > new Date() ? u.extraUntil : null
  })));
}));

// PUT /api/staff/team/:username/extra { hours } → extra time from now (0 = end it).
router.put('/team/:username/extra', requireAuth, wrap(async (req, res) => {
  const boss = await bossOf(req);
  if (!boss) return res.status(403).json({ error: 'Only owners and managers can give extra time.' });
  const hours = Number((req.body || {}).hours);
  if (!Number.isInteger(hours) || hours < 0 || hours > MAX_EXTRA_HOURS) return res.status(400).json({ error: `Choose from 0 to ${MAX_EXTRA_HOURS} hours.` });
  const username = String(req.params.username).toLowerCase();
  const user = await User.findOne({ username, ...EMPLOYEE });
  if (!user || user.isApproved === false || !mayExtend(boss, user)) return res.status(403).json({ error: 'You can give extra time only to your own employees.' });
  user.extraUntil = hours ? new Date(Date.now() + hours * 3600000) : undefined;
  await user.save();
  forgetEmployee(username); // takes effect straight away
  audit(req, 'staff.extraTime', { target: username, detail: hours ? `+${hours}h` : 'ended' });
  res.json({ username, extraUntil: user.extraUntil || null });
}));

router.use(requireAuth, requireRole('admin'));

// GET /api/staff → every employee with their position and access.
router.get('/', wrap(async (req, res) => {
  const users = await User.find(EMPLOYEE).select('username name email phone address isApproved jobTitle department level workHours extraUntil createdAt').sort({ createdAt: -1 }).lean();
  const out = [];
  for (const u of users) {
    out.push({ username: u.username, name: u.name, email: u.email, phone: u.phone, address: u.address, jobTitle: u.jobTitle || '', department: u.department || '', level: u.level || '', workHours: u.workHours && u.workHours.from ? u.workHours : null, extraUntil: u.extraUntil && u.extraUntil > new Date() ? u.extraUntil : null, active: u.isApproved !== false, createdAt: u.createdAt, access: await accessFor(u.username) });
  }
  res.json(out);
}));

// POST /api/staff { name, username, password, email, phone, department, level, access }
router.post('/', wrap(async (req, res) => {
  let { name, username, password, email, phone, department, level, access, workHours } = req.body || {};
  if (!name || !username || !password || !email || !phone) {
    return res.status(400).json({ error: 'Name, username, password, email and phone are all required.' });
  }
  if (!DEPARTMENTS[department]) return res.status(400).json({ error: "Choose the employee's department.", field: 'department' });
  if (!LEVELS[level]) return res.status(400).json({ error: "Choose the employee's level (Owner, Manager or Employee).", field: 'level' });
  if (!isStrongPassword(password)) {
    return res.status(400).json({ error: PASSWORD_RULE_MESSAGE });
  }
  const wh = normalizeWorkHours(workHours);
  if (wh.error) return res.status(400).json({ error: wh.error, field: 'workHours' });
  username = String(username).trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
    return res.status(400).json({ error: 'Username must be 3–30 characters: letters, numbers, dots, dashes or underscores.' });
  }
  const reserved = [process.env.BOOTSTRAP_ADMIN_USERNAME || 'admin'].map((u) => u.toLowerCase());
  if (reserved.includes(username)) return res.status(400).json({ error: 'That username is reserved.' });
  if (await User.findOne({ username })) return res.status(409).json({ error: 'That username is already taken.' });

  const user = await User.create({
    username, passwordHash: await bcrypt.hash(String(password), 10),
    name: String(name).trim(), email: String(email).trim(), phone: String(phone).trim(),
    department, level, jobTitle: titleOf(department, level),
    ...(wh.hours ? { workHours: wh.hours } : {}),
    role: 'staff', isApproved: true
  });
  const saved = await saveAccess(username, access || {}, req.user.username);
  audit(req, 'staff.create', { target: user.username, detail: titleOf(department, level) + (wh.hours ? ` · hours ${wh.hours.from}-${wh.hours.to}` : '') });
  res.status(201).json({ username: user.username, name: user.name, active: true, access: saved });
}));

// PUT /api/staff/:username/access { read, add, edit, sections, ...powers }
router.put('/:username/access', wrap(async (req, res) => {
  const username = req.params.username.toLowerCase();
  if (!(await User.exists({ username, ...EMPLOYEE }))) return res.status(404).json({ error: 'Employee not found.' });
  const access = await saveAccess(username, req.body || {}, req.user.username);
  const on = Object.entries(access || {}).filter(([k, v]) => v === true).map(([k]) => k);
  audit(req, 'staff.access', { target: username, detail: `read:${!!access.read} add:${!!access.add} edit:${access.edit || 'none'} · ${on.filter((k) => !['read', 'add'].includes(k)).join(', ') || 'no extra powers'}` });
  res.json({ username, access });
}));

// PATCH /api/staff/:username { name, email, phone, address, jobTitle, active, password }
router.patch('/:username', wrap(async (req, res) => {
  const username = req.params.username.toLowerCase();
  const user = await User.findOne({ username, ...EMPLOYEE });
  if (!user) return res.status(404).json({ error: 'Employee not found.' });
  const b = req.body || {};
  ['name', 'email', 'phone', 'address'].forEach((k) => { if (b[k] !== undefined && String(b[k]).trim()) user[k] = String(b[k]).trim(); });
  if (b.department !== undefined || b.level !== undefined) {
    const d = b.department !== undefined ? b.department : user.department;
    const l = b.level !== undefined ? b.level : user.level;
    if (!DEPARTMENTS[d]) return res.status(400).json({ error: "Choose the employee's department.", field: 'department' });
    if (!LEVELS[l]) return res.status(400).json({ error: "Choose the employee's level (Owner, Manager or Employee).", field: 'level' });
    user.department = d; user.level = l; user.jobTitle = titleOf(d, l);
  }
  const changes = [];
  if (b.active !== undefined && !!b.active !== (user.isApproved !== false)) changes.push(b.active ? 'staff.activate' : 'staff.stop');
  if (b.active !== undefined) user.isApproved = !!b.active; // a stopped account can't log in
  if (b.active === false) user.extraUntil = undefined; // and loses any extra time
  if (b.workHours !== undefined) {
    const wh = normalizeWorkHours(b.workHours);
    if (wh.error) return res.status(400).json({ error: wh.error, field: 'workHours' });
    // Days: 0 = Sunday … 6 = Saturday.
    const text = (h) => (h && h.from ? `${h.from}-${h.to} days ${(h.days || []).join('')}` : 'any time');
    const before = text(user.workHours);
    user.workHours = wh.hours || undefined; // none = any time
    const after = text(wh.hours);
    if (before !== after) { changes.push('staff.hours:' + before + ' → ' + after); user.extraUntil = undefined; } // new hours: old extra time ends
  }
  if (b.password) {
    if (!isStrongPassword(b.password)) return res.status(400).json({ error: PASSWORD_RULE_MESSAGE });
    user.passwordHash = await bcrypt.hash(String(b.password), 10);
    user.tokenVersion = (user.tokenVersion || 0) + 1; // the employee's older logins stop working
    changes.push('staff.password');
  }
  if (user.role !== 'staff') user.role = 'staff';
  await user.save();
  forgetEmployee(username); // a stopped account is locked out straight away
  if (changes.includes('staff.password')) await require('../middleware/auth').endOldDevices(username);
  changes.forEach((c) => { const [action, detail] = c.split(':'); audit(req, action, { target: username, detail: detail || '' }); });
  res.json({ username, name: user.name, active: user.isApproved !== false });
}));

// DELETE /api/staff/:username - removes the account and its access
router.delete('/:username', wrap(async (req, res) => {
  const username = req.params.username.toLowerCase();
  const gone = await User.findOneAndDelete({ username, ...EMPLOYEE }).select('_id').lean();
  if (gone) await require('./photos').removePhotosOf(gone._id);
  if (gone) await require('../models/PushSubscription').deleteMany({ username }); // their phones stop getting alerts
  await removeAccess(username);
  forgetEmployee(username);
  if (gone) audit(req, 'staff.delete', { target: username });
  res.json({ success: true });
}));

/**
 * Start-up: accounts from the old department system (manager, support, hr, ...) become employees
 * with their own access, copied from what their department could do.
 */
async function migrateOldRoles() {
  const OLD = ['manager', 'support', 'hr', 'sales', 'collection', 'accounting'];
  const old = await User.find({ role: { $in: OLD } }).lean();
  if (!old.length) return;
  const { PRESETS } = require('../lib/permissions');
  const RolePermission = require('../models/RolePermission');
  const saved = Object.fromEntries((await RolePermission.find().lean()).map((d) => [d.role, d.contracts]));
  const have = await loadAll();
  for (const u of old) {
    if (!have[u.username]) {
      const base = { ...(PRESETS[u.role] || {}), ...(saved[u.role] || {}) };
      if (u.role === 'manager') Object.assign(base, { bookings: true, schedule: true, clients: true, inbox: true });
      if (u.role === 'support') base.chat = true;
      await saveAccess(u.username, normalize(base), 'migration');
    }
    await User.updateOne({ _id: u._id }, { $set: { role: 'staff' } });
  }
  console.log(`Moved ${old.length} employee account(s) to individual access.`);
}

module.exports = router;
module.exports.migrateOldRoles = migrateOldRoles;
