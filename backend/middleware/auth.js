const jwt = require('jsonwebtoken');
const { isWorkingNow, offHoursMessage } = require('../lib/workHours');

// Employees' sessions are checked against their account, so stopping or removing an employee takes
// effect right away (not only when their 30-day login runs out). Remembered for 15 seconds.
const ACTIVE_MS = 15000;
const activeCache = new Map(); // username → { ok, at }

async function employeeState(username) {
  const hit = activeCache.get(username);
  if (hit && Date.now() - hit.at < ACTIVE_MS) return hit;
  const User = require('../models/User');
  const u = await User.findOne({ username }).select('role isApproved workHours').lean();
  const ok = !!(u && u.role !== 'client' && u.isApproved !== false);
  const wh = u && u.workHours && u.workHours.from ? u.workHours : null;
  const state = { ok, workHours: wh, at: Date.now() };
  activeCache.set(username, state);
  return state;
}

/** Forget a cached answer (after the Admin stops, allows or removes an employee). */
const forgetEmployee = (username) => activeCache.delete(String(username || '').toLowerCase());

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
  // Employees (anyone not a client or the Admin) must still have an active account.
  if (user.role !== 'admin' && user.role !== 'client') {
    try {
      const state = await employeeState(user.username);
      if (!state.ok) return res.status(401).json({ error: 'Your account was stopped or removed. Please contact the Admin.' });
      // Outside their working hours the session stops working (the site logs them out).
      if (!isWorkingNow(state.workHours)) return res.status(401).json({ error: offHoursMessage(state.workHours), offHours: true, workHours: state.workHours });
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

module.exports = { requireAuth, requireRole, forgetEmployee };
