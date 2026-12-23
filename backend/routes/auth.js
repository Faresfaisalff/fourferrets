const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { setSessionCookie, clearSessionCookie, authLimit } = require('../lib/security');

const router = express.Router();
const { audit } = require('../lib/audit'); // security log (Admin: Staff tab)
// Logging in, signing up and password resets: limited per network address (stops guessing).
router.use(['/login', '/signup', '/forgot', '/reset', '/session'], authLimit);

// Sign-up creates CLIENT accounts only. Employee accounts (Manager, Customer
// Service, HR) are created by the Admin from the Staff tab (POST /api/staff).
// The one Admin account is the bootstrap login defined in .env.
//
// Older Manager / Customer Service accounts made through the old sign-up may
// still be unapproved; they can't log in until the Admin approves them.
// (Employees whose account the Admin stopped can't log in either.)

// The one password rule for every account (lib/passwordRule.js).
const { isStrongPassword, PASSWORD_RULE_MESSAGE } = require('../lib/passwordRule');

function signToken(user) {
  return jwt.sign(
    { username: user.username, role: user.role, name: user.name, position: user.jobTitle || undefined, department: user.department || undefined, level: user.level || undefined,
      tv: user.tokenVersion || 0 }, // password version: a changed password ends older logins
    process.env.JWT_SECRET,
    { expiresIn: '30d' }
  );
}

function publicUser(user) {
  return {
    username: user.username,
    name: user.name,
    role: user.role,
    position: user.jobTitle || undefined, // an employee's position, set by the Admin
    department: user.department || undefined, level: user.level || undefined,
    email: user.email,
    phone: user.phone,
    address: user.address,
    mustChangeLogin: !!user.mustChangeLogin // first login with a temporary username/password
  };
}

// Too many wrong passwords for one username: locked for 15 minutes (stops guessing).
const LOCK_AFTER = 5, LOCK_MS = 15 * 60 * 1000;
const { keepSmall, netOf } = require('../lib/security');
const loginFails = keepSmall(new Map(), (f) => (f.until ? f.until < Date.now() : Date.now() - (f.at || 0) > LOCK_MS), (f) => f.until > Date.now()); // username|network → { n, until, at }
function lockedFor(uname) {
  const f = loginFails.get(uname);
  if (f && f.until && f.until > Date.now()) return Math.ceil((f.until - Date.now()) / 60000);
  if (f && f.until) loginFails.delete(uname);
  return 0;
}
// Compares two passwords in the same time whatever they contain (no timing hints).
function sameText(a, b) {
  const h = (s) => require('crypto').createHash('sha256').update(String(s)).digest();
  return require('crypto').timingSafeEqual(h(a), h(b));
}
// Over a whole day, one username (not the built-in Admin) gets at most 50 wrong tries from all
// networks together. After that, every network that made wrong tries on it is locked until the day
// is over (stops slow guessing from many places), while the real person on a network with no wrong
// tries can still log in (so a stranger can't lock someone out just by knowing their username).
const DAY_MS = 24 * 60 * 60 * 1000, DAY_MAX = 50;
const dayFails = keepSmall(new Map(), (f) => Date.now() - f.since > DAY_MS, (f) => f.n >= DAY_MAX); // username → { n, since, ips: Set of networks with wrong tries }
function dayLocked(uname, ip) {
  const f = dayFails.get(uname);
  if (f && Date.now() - f.since > DAY_MS) { dayFails.delete(uname); return false; }
  return !!(f && f.n >= DAY_MAX && f.ips.has(ip));
}
/** Count a wrong try for today; true if this network wasn't on the list yet (so a right password can take it off). */
function noteDayFail(uname, ip) {
  const f = dayFails.get(uname) || { n: 0, since: Date.now(), ips: new Set() };
  f.n += 1;
  const added = !f.ips.has(ip) && f.ips.size < 1000;
  if (added) f.ips.add(ip);
  dayFails.set(uname, f);
  return added;
}
// Compared when the username doesn't exist, so a wrong username takes as long as a wrong password
// (the answer time doesn't tell which usernames exist).
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password-' + Date.now(), 10);

function noteFail(uname) {
  const f = loginFails.get(uname) || { n: 0 };
  f.n += 1; f.at = Date.now();
  if (f.n >= LOCK_AFTER) { f.until = Date.now() + LOCK_MS; f.n = 0; }
  loginFails.set(uname, f);
}

// POST /api/auth/signup - client accounts only (any "role" sent is ignored).
router.post('/signup', async (req, res) => {
  try {
    let { name, username, password, email, phone, address } = req.body;

    if (!name || !username || !password || !email || !phone || !address) {
      return res.status(400).json({ error: 'Name, username, password, email, phone and address are all required.' });
    }

    if (!isStrongPassword(password)) {
      return res.status(400).json({ error: PASSWORD_RULE_MESSAGE });
    }

    if ([name, username, password, email, phone, address].some((v) => typeof v !== 'string')) {
      return res.status(400).json({ error: 'Name, username, password, email, phone and address are all required.' });
    }
    username = username.trim().toLowerCase();
    if (!require('../lib/clientLogin').USERNAME_RE.test(username)) {
      return res.status(400).json({ error: 'Username: 3 to 30 letters or numbers (English), with no spaces.' });
    }
    name = name.trim().slice(0, 120); email = email.trim().slice(0, 200); phone = phone.trim().slice(0, 40); address = address.trim().slice(0, 300);
    const role = 'client';

    const bootstrapUsername = (process.env.BOOTSTRAP_ADMIN_USERNAME || 'admin').toLowerCase();
    if (username === bootstrapUsername) {
      return res.status(400).json({ error: 'That username is reserved.' });
    }

    const existing = await User.findOne({ username });
    if (existing) {
      return res.status(409).json({ error: 'That username is already taken.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    let user;
    try { user = await User.create({ username, passwordHash, name, email, phone, address, role, isApproved: true }); }
    catch (e) {
      // Someone took the same username a moment ago.
      if (e && e.code === 11000) return res.status(409).json({ error: 'That username is already taken.' });
      throw e;
    }

    const token = signToken(user);
    setSessionCookie(res, token);
    res.status(201).json({ token, user: publicUser(user) });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ error: 'Server error during sign up.' });
  }
});

const { onDuty, offHoursMessage } = require('../lib/workHours');

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required.' });
    }
    if (typeof username !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Username and password are required.' });
    }
    const uname = String(username).trim().toLowerCase();
    // no username is longer than this (USERNAME_RE: 30): a longer one is never looked up or kept in memory
    if (uname.length > 60 || password.length > 200) return res.status(401).json({ error: 'Incorrect username or password.' });
    // 5 wrong tries lock this username only for the network they come from, so a stranger guessing
    // can't lock a real employee or client out (they log in from their own network as usual).
    const bootstrapUsername = (process.env.BOOTSTRAP_ADMIN_USERNAME || 'admin').toLowerCase();
    const isBootstrap = uname === bootstrapUsername;
    const net = netOf(req.ip), lockKey = uname + '|' + net;
    const wait = lockedFor(lockKey);
    if (wait) return res.status(429).json({ error: `Too many wrong tries. Try again in ${wait} minute(s).` });
    if (!isBootstrap && dayLocked(uname, net)) return res.status(429).json({ error: 'Too many wrong tries for this account today. Try again tomorrow or contact us.' });
    // The try is counted now, before the slow password check, so many tries sent at once can't get past the
    // limits; a right password takes it back.
    // counted only if there is room: when full of live locks (millions of wrong tries) it is not counted rather than
    // locking everyone out; the per-network login limit (authLimit) still holds
    if (loginFails.room(lockKey)) noteFail(lockKey);
    const netAdded = !isBootstrap && dayFails.room(uname) && noteDayFail(uname, net);
    const untry = () => {
      loginFails.delete(lockKey);
      const d = !isBootstrap && dayFails.get(uname);
      if (d && d.n > 0) d.n -= 1;
      if (d && netAdded) d.ips.delete(net); // this network made no wrong try after all
    };
    // A wrong try is logged with the username only when that account exists (what was typed into the
    // username box could be a password typed in the wrong place, so unknown names are never written).
    const fail = (exists) => {
      // (a right password checked at the same moment may have taken this network off: put it back)
      const d = !isBootstrap && dayFails.get(uname);
      if (d && d.ips.size < 1000) d.ips.add(net);
      const locked = lockedFor(lockKey) > 0;
      audit(req, locked ? 'login.locked' : 'login.fail', { by: '', target: exists ? uname : '(unknown username)' });
    };

    // The one Admin login comes from .env. With no BOOTSTRAP_ADMIN_PASSWORD set, Admin login is off.
    const bootstrapPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD || '';
    if (bootstrapPassword && uname === bootstrapUsername && sameText(password, bootstrapPassword)) {
      untry();
      const token = jwt.sign(
        { username: bootstrapUsername, role: 'admin', name: 'Admin', av: require('../middleware/auth').adminVersion() },
        process.env.JWT_SECRET,
        { expiresIn: '30d' }
      );
      setSessionCookie(res, token);
      audit(req, 'login.ok', { by: bootstrapUsername, target: bootstrapUsername });
      return res.json({ token, user: { username: bootstrapUsername, name: 'Admin', role: 'admin' } });
    }

    const user = await User.findOne({ username: uname });
    if (!user) {
      await bcrypt.compare(password, DUMMY_HASH); // same time as a wrong password
      fail(isBootstrap);
      return res.status(401).json({ error: 'Incorrect username or password.' });
    }
    const passwordOk = await bcrypt.compare(password, user.passwordHash);
    if (!passwordOk) {
      fail(true);
      return res.status(401).json({ error: 'Incorrect username or password.' });
    }
    untry();

    if (user.role !== 'client' && user.isApproved === false) {
      return res.status(403).json({ error: 'Your account has been stopped. Please contact the Admin.' });
    }
    // Employees can log in only inside the working hours the Admin set for them.
    const wh = user.role !== 'client' && user.workHours && user.workHours.from ? user.workHours : null;
    if (wh && !onDuty(wh, user.extraUntil)) {
      audit(req, 'login.offHours', { by: '', target: user.username, detail: `${wh.from}-${wh.to}` });
      return res.status(403).json({ error: offHoursMessage(wh), offHours: true, workHours: wh });
    }
    if (user.role !== 'client') audit(req, 'login.ok', { by: user.username, target: user.username }); // employees only (clients are many)

    const token = signToken(user);
    setSessionCookie(res, token);
    res.json({ token, user: publicUser(user) });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Server error during login.' });
  }
});

// POST /api/auth/session (Authorization: Bearer <token>) → the same login as a secure cookie.
// Moves logins saved by the older site (token kept in the browser) to the cookie.
// The site sends the token as plain text (a simple request: no extra round trip first).
router.post('/session', express.text({ type: 'text/plain', limit: '4kb' }), (req, res) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : (typeof req.body === 'string' ? req.body.trim() : '');
  try { jwt.verify(token, process.env.JWT_SECRET); } catch (e) { return res.status(401).json({ error: 'Invalid or expired session. Please log in again.' }); }
  setSessionCookie(res, token);
  res.json({ ok: true });
});

// POST /api/auth/logout → removes the login cookie from this browser.
router.post('/logout', (req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

/* ---------------- forgot password (by email) ---------------- */

const crypto = require('crypto');
const { isConfigured, sendMail, siteUrl } = require('../lib/mailer');
const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const { escapeRegex } = require('../lib/http');
const RESET_MS = 60 * 60 * 1000;
// At most 3 emails per address per hour (stops someone flooding a mailbox).
const resetAsks = keepSmall(new Map(), (asked) => !asked.some((t) => Date.now() - t < RESET_MS), (asked) => asked.filter((t) => Date.now() - t < RESET_MS).length >= 3);

// POST /api/auth/forgot { email } → always the same answer, so it doesn't reveal who has an account.
router.post('/forgot', async (req, res) => {
  try {
    const email = String((req.body && req.body.email) || '').trim().toLowerCase();
    if (email.length > 200 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: 'Enter your email address.' });
    if (!isConfigured()) return res.status(503).json({ error: "Email isn't set up yet. Please contact us to reset your password." });
    const asked = (resetAsks.get(email) || []).filter((t) => Date.now() - t < RESET_MS);
    if (asked.length < 3) {
      if (resetAsks.room(email)) { asked.push(Date.now()); resetAsks.set(email, asked); }
      // email is encrypted: find by its fingerprint (older, not yet encrypted accounts by the email itself)
      const byEmail = [{ email: new RegExp('^' + escapeRegex(email) + '$', 'i') }];
      const efp = User.fingerprintOf(email, 'email');
      if (efp) byEmail.push({ emailFp: efp });
      const users = await User.find({ $or: byEmail, role: { $ne: 'admin' }, isApproved: { $ne: false } }).limit(5);
      for (const user of users) {
        const token = crypto.randomBytes(32).toString('hex');
        user.resetTokenHash = sha256(token);
        user.resetExpires = new Date(Date.now() + RESET_MS);
        await user.save();
        const link = `${siteUrl()}/#reset=${token}`;
        await sendMail({
          to: user.email,
          subject: 'Four Ferrets — reset your password / إعادة تعيين كلمة المرور',
          text: `Hello ${user.name},\n\nTo choose a new password for your account (${user.username}), open this link within one hour:\n${link}\n\nIf you didn't ask for this, ignore this email.\n\n—\n\nمرحبًا ${user.name}،\nلاختيار كلمة مرور جديدة لحسابك (${user.username}) افتح هذا الرابط خلال ساعة:\n${link}\nإذا لم تطلب ذلك فتجاهل هذه الرسالة.\n\nFour Ferrets`
        });
      }
    }
    res.json({ ok: true, message: 'If an account uses this email, a reset link is on its way.' });
  } catch (err) {
    console.error('Forgot password error:', err.message);
    res.status(500).json({ error: 'Could not send the email. Please try again later.' });
  }
});

// POST /api/auth/reset { token, password }
router.post('/reset', async (req, res) => {
  try {
    const { token, password } = req.body || {};
    if (!token || !/^[a-f0-9]{64}$/.test(String(token))) return res.status(400).json({ error: 'This reset link is not valid.' });
    if (!isStrongPassword(password)) return res.status(400).json({ error: PASSWORD_RULE_MESSAGE });
    const gone = () => res.status(400).json({ error: 'This reset link has expired or was already used. Ask for a new one.' });
    const valid = { resetTokenHash: sha256(token), resetExpires: { $gt: new Date() } };
    if (!(await User.exists(valid))) return gone();
    const passwordHash = await bcrypt.hash(password, 10);
    // Use the link and set the password in one step: if the same link is sent twice at once, only one wins.
    const user = await User.findOneAndUpdate(valid,
      { $set: { passwordHash }, $unset: { resetTokenHash: 1, resetExpires: 1 }, $inc: { tokenVersion: 1 } }, // every older login stops working
      { new: true });
    if (!user) return gone();
    await require('../middleware/auth').endOldDevices(user.username);
    audit(req, 'password.reset', { by: '', target: user.username, detail: 'by email link' });
    res.json({ ok: true });
  } catch (err) {
    console.error('Reset password error:', err.message);
    res.status(500).json({ error: 'Server error while resetting the password.' });
  }
});

module.exports = router;
module.exports.signToken = signToken;
module.exports.publicUser = publicUser;
module.exports.isStrongPassword = isStrongPassword;
module.exports.dayLimit = { dayLocked, noteDayFail, DAY_MAX }; // for test/loginLimit.test.js
