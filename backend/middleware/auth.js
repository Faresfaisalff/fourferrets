const jwt = require('jsonwebtoken');
const { onDuty, offHoursMessage } = require('../lib/workHours');

const crypto = require('crypto');

// Every login (client or employee) is checked against its account, so a changed password, a stopped or
// removed account take effect right away (not only when the 30-day login runs out). Remembered 15 seconds.
const ACTIVE_MS = 15000;
const activeCache = new Map(); // username → { exists, role, ok, workHours, tv, at }

async function accountState(username) {
  const hit = activeCache.get(username);
  if (hit && Date.now() - hit.at < ACTIVE_MS) return hit;
  const User = require('../models/User');
  const u = await User.findOne({ username }).select('role isApproved workHours extraUntil tokenVersion mustChangeLogin createdAt loginsFrom').lean();
  const state = {
    exists: !!u,
    role: u && u.role,
    ok: !!(u && u.role !== 'client' && u.isApproved !== false), // an employee whose account is active
    workHours: u && u.workHours && u.workHours.from ? u.workHours : null,
    extraUntil: (u && u.extraUntil) || null,
    tv: (u && u.tokenVersion) || 0,
    // when the account was made or got this username, in whole seconds like a login's "made at" (iat)
    bornSec: u ? Math.floor(Math.max(new Date(u.createdAt || 0).getTime(), new Date(u.loginsFrom || 0).getTime()) / 1000) : 0,
    mustChange: !!(u && u.mustChangeLogin), // a client still on the starting login staff made
    at: Date.now()
  };
  activeCache.set(username, state);
  return state;
}

/** Forget a cached answer (after a password change, or the Admin stops, allows or removes someone). */
const forgetEmployee = (username) => activeCache.delete(String(username || '').toLowerCase());

/**
 * The built-in Admin has no database record: its logins carry this short code made from the
 * Admin password in .env, so changing BOOTSTRAP_ADMIN_PASSWORD ends every older Admin login.
 */
function adminVersion() {
  return crypto.createHmac('sha256', String(process.env.JWT_SECRET || ''))
    .update('admin-password:' + String(process.env.BOOTSTRAP_ADMIN_PASSWORD || '')).digest('base64').slice(0, 16);
}
const ENDED = 'Your session has ended (the password was changed or the account was removed). Please log in again.';

/**
 * Checks the login and attaches the decoded payload ({ username, role, name }) to req.user.
 * The website logs in with a secure cookie (lib/security.js); scripts and the future phone app
 * can send "Authorization: Bearer <token>" instead.
 */
async function requireAuth(req, res, next) {
  const { readCookie, csrfOk } = require('../lib/security');
  const header = req.headers.authorization || '';
  let token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    token = readCookie(req);
    // With the cookie, a request that changes something must come from our own site.
    if (token && !csrfOk(req)) return res.status(403).json({ error: 'Request refused. Please reload the page.' });
  }

  if (!token) {
    return res.status(401).json({ error: 'Missing authentication token.' });
  }

  let user;
  try {
    user = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired session. Please log in again.' });
  }
  if (user.role === 'admin') {
    // The built-in Admin: valid only while the Admin password is the one the login was made with.
    if (user.av !== adminVersion()) return res.status(401).json({ error: ENDED });
  } else {
    try {
      const state = await accountState(user.username);
      // Removed account, or the password changed since this login was made.
      // A login made before this account existed belonged to an earlier, removed account with the same username.
      if (!state.exists || (user.tv || 0) !== state.tv || (user.role === 'client') !== (state.role === 'client') || (user.iat || 0) < state.bornSec) {
        return res.status(401).json({ error: ENDED });
      }
      // A client on the starting login (staff know it) can only choose their own login first.
      if (user.role === 'client' && state.mustChange && req.originalUrl.split('?')[0] !== '/api/me/first-login') {
        return res.status(403).json({ error: 'Choose your own username and password first.', mustChangeLogin: true });
      }
      // Employees (anyone not a client) must still have an active account.
      if (user.role !== 'client') {
        if (!state.ok) return res.status(401).json({ error: 'Your account was stopped or removed. Please contact the Admin.' });
        // Outside their working hours the session stops working (the site logs them out).
        if (!onDuty(state.workHours, state.extraUntil)) return res.status(401).json({ error: offHoursMessage(state.workHours), offHours: true, workHours: state.workHours });
      }
    } catch (e) { return next(e); }
  }
  req.user = user;
  next();
}

/**
 * Restricts a route to one or more roles, e.g. requireRole('admin', 'manager').
 * Must be used after requireAuth.
 */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'You do not have permission to perform this action.' });
    }
    next();
  };
}

/** After a password change or reset: read the account fresh and stop the older devices' alerts
 *  (the browser can switch alerts on again). */
async function endOldDevices(username) {
  forgetEmployee(username);
  await require('../models/PushSubscription').deleteMany({ username: String(username || '').toLowerCase() });
}

module.exports = { requireAuth, requireRole, forgetEmployee, adminVersion, endOldDevices };
