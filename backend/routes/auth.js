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
const { netOf, wideNet } = require('../lib/security');
// The counters live in lib/counters.js (Redis on AWS, shared by every server; memory otherwise).
const counters = require('../lib/counters');
/** Minutes this username|network stays locked (0: not locked). */
async function lockedFor(lockKey) {
  const ms = await counters.ttlMs('lk:' + lockKey);
  return ms > 0 ? Math.ceil(ms / 60000) : 0;
}
// Compares two passwords in the same time whatever they contain (no timing hints).
function sameText(a, b) {
  const h = (s) => require('crypto').createHash('sha256').update(String(s)).digest();
  return require('crypto').timingSafeEqual(h(a), h(b));
}
// Over a whole day, one username (the built-in Admin too) gets at most 50 wrong tries from all
// networks together. After that, every network that made wrong tries on it is locked until the day
// is over (stops slow guessing from many places), while the real person on a network with no wrong
// tries can still log in (so a stranger can't lock someone out just by knowing their username).
const DAY_MS = 24 * 60 * 60 * 1000, DAY_MAX = 50;
// df:<username> = wrong tries today; dn:<username> = the networks they came from
async function dayLocked(uname, net) {
  return (await counters.get('df:' + uname)) >= DAY_MAX && (await counters.inSet('dn:' + uname, net))
    && !(await counters.inSet('kn:' + uname, net)); // a network the account logged in from is never day-locked
}
/** Count a wrong try for today; true if this network wasn't on the list yet (so a right password can take it off). */
async function noteDayFail(uname, net) {
  return (await takeDayTry(uname, net)).added;
}
/** Count a try for today and decide from that count (one step, so tries sent at once can't all pass): past the
 *  daily limit, only a network's first try is checked (`ok`), and that network is then on the list. */
async function takeDayTry(uname, net) {
  const n = await counters.add('df:' + uname, 1, DAY_MS, DAY_MAX);
  const added = await counters.addToSet('dn:' + uname, net, DAY_MS, n >= DAY_MAX);
  if (n <= DAY_MAX || added) return { ok: true, added, n };
  // a network this account logged in from (right password, last 90 days) still gets 10 tries today, also after a
  // wrong try from it: enough for the real person's mistypes (strangers can't get on that list), never a way to
  // keep guessing all day from a shared office or home network
  if (await counters.inSet('kn:' + uname, net)) {
    const known = 'kt:' + uname + '|' + net;
    return { ok: (await counters.add(known, 1, DAY_MS, KNOWN_TRIES)) <= KNOWN_TRIES, added, n, known };
  }
  // not added: already on the list (refused), or the list is full (1000 networks) and this one isn't on it: then
  // it gets one try today on the account's second list (dx:, up to 10,000 more networks), like a network on the
  // first list. Both lists belong to this account alone, so strangers can't fill them with made-up usernames.
  if (await counters.inSet('dn:' + uname, net)) return { ok: false, added, n };
  // on this list an IPv6 network counts by its /48 (one home or one free tunnel gets 65,536 /64s): one try per /48,
  // at most 10,000 tries a day in all
  const wide = wideNet(net);
  const extra = await counters.addToSet('dx:' + uname, wide, DAY_MS, true, DAY_EXTRA_NETS);
  return { ok: extra, added, n, extra, wide };
}
const DAY_EXTRA_NETS = 10000, KNOWN_MS = 90 * DAY_MS, KNOWN_MAX = 20, KNOWN_TRIES = 10;
// Compared when the username doesn't exist, so a wrong username takes as long as a wrong password
// (the answer time doesn't tell which usernames exist).
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password-' + Date.now(), 10);

/** Count a try for this username|network; false when it is past the limit. The 5th is still checked and locks
 *  it for 15 minutes (the count decides, in one step, so tries sent at once can't all pass). */
async function takeTry(lockKey) {
  const n = await counters.add('lf:' + lockKey, 1, LOCK_MS, LOCK_AFTER);
  if (n === LOCK_AFTER) await counters.lock('lk:' + lockKey, LOCK_MS);
  return { ok: n <= LOCK_AFTER, locked: n === LOCK_AFTER };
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

// Each login runs a slow password check on the server's one thread: at most this many at once, so a flood of
// logins from very many networks can't stall the site for everyone (the rest are asked to try again in a moment).
const MAX_LOGINS_AT_ONCE = 16;
let loginsNow = 0;
function oneOfFewLogins(req, res, next) {
  if (loginsNow >= MAX_LOGINS_AT_ONCE) return res.status(503).set('Retry-After', '5').json({ error: 'The server is busy. Please try again in a moment.' });
  loginsNow++;
  let done = false;
  const end = () => { if (!done) { done = true; loginsNow--; } };
  res.on('finish', end); res.on('close', end);
  next();
}

// POST /api/auth/login
router.post('/login', oneOfFewLogins, async (req, res) => {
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
    const wait = await lockedFor(lockKey);
    if (wait) return res.status(429).json({ error: `Too many wrong tries. Try again in ${wait} minute(s).` });
    if (await dayLocked(uname, net)) return res.status(429).json({ error: 'Too many wrong tries for this account today. Try again tomorrow or contact us.' });
    // The try is counted now, before the slow password check, and the count decides (tries sent at once each get
    // their own number, so they can't get past the limits); a right password takes it back.
    const tried = await takeTry(lockKey);
    if (!tried.ok) return res.status(429).json({ error: `Too many wrong tries. Try again in ${(await lockedFor(lockKey)) || 15} minute(s).` });
    const day = await takeDayTry(uname, net); // the built-in Admin too: its known networks still get through
    if (!day.ok) return res.status(429).json({ error: 'Too many wrong tries for this account today. Try again tomorrow or contact us.' });
    const netAdded = day.added;
    const untry = async () => {
      // the right password clears this network's count, and the lock only if this very try set it (the 5th),
      // never one that a wrong try sent at the same moment set
      await counters.del('lf:' + lockKey);
      if (tried.locked) await counters.del('lk:' + lockKey);
      if ((await counters.add('df:' + uname, -1, DAY_MS)) < 0) await counters.del('df:' + uname);
      if (netAdded) await counters.removeFromSet('dn:' + uname, net); // this network made no wrong try after all
      if (day.extra) await counters.removeFromSet('dx:' + uname, day.wide); // only this try put it there (one step)
      if (day.known) await counters.add(day.known, -1, DAY_MS); // only this try back
      // the real person's network: let through the daily cap from now on (up to 20 networks, kept 90 days)
      await counters.addToSet('kn:' + uname, net, KNOWN_MS, true, KNOWN_MAX);
      await counters.touch('kn:' + uname, KNOWN_MS); // 90 days from the last login, not the first
    };
    // A wrong try is logged with the username only when that account exists (what was typed into the
    // username box could be a password typed in the wrong place, so unknown names are never written).
    const fail = async (exists) => {
      // (a right password checked at the same moment may have taken this network off: put it back)
      await counters.addToSet('dn:' + uname, net, DAY_MS, day.n >= DAY_MAX);
      const locked = (await lockedFor(lockKey)) > 0;
      audit(req, locked ? 'login.locked' : 'login.fail', { by: '', target: exists ? uname : '(unknown username)' });
    };

    // The one Admin login comes from .env. With no BOOTSTRAP_ADMIN_PASSWORD set, Admin login is off.
    const bootstrapPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD || '';
    if (bootstrapPassword && uname === bootstrapUsername && sameText(password, bootstrapPassword)) {
      await untry();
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
      await fail(isBootstrap);
      return res.status(401).json({ error: 'Incorrect username or password.' });
    }
    const passwordOk = await bcrypt.compare(password, user.passwordHash);
    if (!passwordOk) {
      await fail(true);
      return res.status(401).json({ error: 'Incorrect username or password.' });
    }
    await untry();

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
// At most 3 emails per address per hour (stops someone flooding a mailbox): counted in ra:<email>.

/** Email a reset link to each account that uses this email (none: nothing is sent). */
async function sendResetLinks(email) {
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

// POST /api/auth/forgot { email } → always the same answer, so it doesn't reveal who has an account.
router.post('/forgot', async (req, res) => {
  try {
    const email = String((req.body && req.body.email) || '').trim().toLowerCase();
    if (email.length > 200 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: 'Enter your email address.' });
    if (!isConfigured()) return res.status(503).json({ error: "Email isn't set up yet. Please contact us to reset your password." });
    // The answer goes first and is the same for every address: the lookup and the email are sent after it, so
    // neither the answer time nor a failed send can tell whether an account uses this email.
    const send = (await counters.add('ra:' + email, 1, RESET_MS, 3)) <= 3;
    res.json({ ok: true, message: 'If an account uses this email, a reset link is on its way.' });
    if (send) sendResetLinks(email).catch((e) => console.error('Forgot password error:', e.message));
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
module.exports.dayLimit = { dayLocked, noteDayFail, takeDayTry, DAY_MAX }; // for test/loginLimit.test.js
