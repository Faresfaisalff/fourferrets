// Small helpers every route file uses.

/** An async route handler whose errors reach the server's error handler (instead of hanging the request). */
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** Text typed by a person, made safe to use inside a search pattern (dots, brackets... match themselves). */
const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = { wrap, escapeRegex };
