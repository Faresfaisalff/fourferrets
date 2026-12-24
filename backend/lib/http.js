// Small helpers every route file uses.

/** An async route handler whose errors reach the server's error handler (instead of hanging the request). */
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** Text typed by a person, made safe to use inside a search pattern (dots, brackets... match themselves). */
const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Run fn after the earlier calls with the same key have finished (one at a time per key); nothing kept once done. */
const queues = new Map();
function oneAtATimeFor(key, fn) {
  const run = (queues.get(key) || Promise.resolve()).then(fn, fn);
  const tail = run.then(() => {}, () => {});
  queues.set(key, tail);
  tail.then(() => { if (queues.get(key) === tail) queues.delete(key); });
  return run;
}

module.exports = { wrap, escapeRegex, oneAtATimeFor };
