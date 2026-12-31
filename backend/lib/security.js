// Website security: the login cookie, security headers on every answer, and limits on how many
// requests one address can send (stops password guessing and flooding).

const COOKIE = 'ff_session';
const MAX_AGE = 30 * 24 * 60 * 60; // seconds; same as the login token (30 days)
// Sent by the site with every request. Another website can't add it (the browser asks the server
// first, and only our own site is allowed), so a forged request from elsewhere is refused.
const CSRF_HEADER = 'x-ff-request';

const isProd = () => process.env.NODE_ENV === 'production';
// "Secure" = the cookie only travels over https (always on the live site).
const secureCookie = () => isProd() || process.env.COOKIE_SECURE === '1';

/* ---------------- login cookie ---------------- */

function readCookie(req, name = COOKIE) {
  const header = req.headers.cookie || '';
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i < 0 || part.slice(0, i).trim() !== name) continue;
    try { return decodeURIComponent(part.slice(i + 1).trim()); } catch (e) { return null; }
  }
  return null;
}

// HttpOnly: page scripts can never read it. SameSite=Strict: only sent from our own site.
const attrs = (maxAge) => ['Path=/api', 'HttpOnly', 'SameSite=Strict', `Max-Age=${maxAge}`, ...(secureCookie() ? ['Secure'] : [])].join('; ');
function setSessionCookie(res, token) { res.append('Set-Cookie', `${COOKIE}=${encodeURIComponent(token)}; ${attrs(MAX_AGE)}`); }
function clearSessionCookie(res) { res.append('Set-Cookie', `${COOKIE}=; ${attrs(0)}`); }

/** A request that changes something and logs in with the cookie must come from our own site. */
function csrfOk(req) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return true;
  return req.headers[CSRF_HEADER] === '1';
}

/* ---------------- security headers ---------------- */

// What the website page may load: only this site, plus Google Fonts. Same as deploy/nginx-headers.inc.
const PAGE_CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
  "font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; " +
  "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');           // files are only what they say they are
  res.setHeader('X-Frame-Options', 'DENY');                     // can't be shown inside another site
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  if (req.path.startsWith('/api')) {
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    res.setHeader('Cache-Control', 'no-store');                 // client data is never cached
  } else if (!req.path.startsWith('/uploads/')) {
    res.setHeader('Content-Security-Policy', PAGE_CSP);          // the website pages (when this server shows them, e.g. Render)
  }
  if (isProd()) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains'); // https only
  next();
}

/* ---------------- request limits ---------------- */

// While developing on this computer, requests from the computer itself aren't limited (tests).
const isLocal = (ip) => !isProd() && /^(::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)$/.test(String(ip || ''));

/**
 * Keep an in-memory counter small, whatever names or addresses strangers send: every 10 minutes the entries
 * `isOld` says are done are dropped. `map.room(key)` before saving a new key: when full, finished entries are
 * dropped, then the oldest entry that is not live (`isLive`: a lock) makes room. Live entries are never thrown
 * away; if every entry is live, it answers false and the caller goes on without counting that one request
 * (a flood must never lock out everyone else).
 * Per-account counters (password, contract link, chat) wait when there is no room; login, the request limit
 * and reset emails go on uncounted (refusing would let a flood lock every real person out).
 * The try counters use it through lib/counters.js, which keeps them in Redis instead when REDIS_URL is set.
 */
function keepSmall(map, isOld, isLive = () => false, max = 100000) {
  setInterval(() => { for (const [k, v] of map) if (isOld(v)) map.delete(k); }, 10 * 60 * 1000).unref();
  let cleared = 0;
  map.room = (key) => {
    if (map.has(key) || map.size < max) return true;
    // full: drop every entry that is not a live lock (the whole map, at most once a second), so "full" can
    // only mean `max` live locks at once, never a few live ones at the front
    if (Date.now() - cleared > 1000) { cleared = Date.now(); for (const [k, v] of map) if (isOld(v) || !isLive(v)) map.delete(k); }
    return map.size < max;
  };
  return map;
}

/** The address a counter uses: an IPv6 address by its /64 network (one home or one server gets millions). */
function netOf(ip) {
  const a = String(ip || '');
  if (!a.includes(':') || /^::ffff:\d+\.\d+\.\d+\.\d+$/i.test(a)) return a.replace(/^::ffff:/i, '');
  const [head, tail = ''] = a.split('::');
  const h = head ? head.split(':') : [], t = tail ? tail.split(':') : [];
  const full = a.includes('::') ? [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill('0'), ...t] : h;
  return full.slice(0, 4).map((x) => x.toLowerCase().replace(/^0+(?=.)/, '')).join(':') + '::/64';
}
/** A wider group for limits one person must not get around: an IPv6 network by its /48 (one home, one server or
 *  one free tunnel gets 65,536 /64s). IPv4 addresses stay as they are. */
const wideNet = (net) => (String(net).endsWith('::/64') ? String(net).split(':').slice(0, 3).join(':') + '::/48' : net);

/**
 * Limits for an upload form (multer): one file and at most `fields` short text fields with plain names (no
 * a[b] or a[123]: such names can make the form reader do billions of steps), so a small request can't stall
 * or fill the server.
 */
function uploadLimits(fileSize, fields = 4, fieldSize = 1000) {
  return { fileSize, files: 1, fields, parts: fields + 1, fieldSize, fieldNameSize: 100, fieldNestingDepth: 0, fieldArrayIndexLimit: 0 };
}

/** At most `max` requests per `windowMs` from one address; then "429 try again later".
 *  `name` keeps each limit's count apart (in Redis every server shares it, so it must be unique).
 *  `wide`: an IPv6 address counts by its /48, not its /64 (see wideNet). */
const limitNames = new Set();
function rateLimit({ name, windowMs, max, message, wide = false }) {
  if (!name || limitNames.has(name)) throw new Error('rateLimit needs its own name: ' + name);
  limitNames.add(name);
  return async (req, res, next) => {
    if (isLocal(req.ip)) return next();
    const counters = require('./counters'); // here, not at the top: counters.js needs this file first
    const key = 'rl:' + name + ':' + (wide ? wideNet(netOf(req.ip)) : netOf(req.ip));
    let n = 0;
    try { n = await counters.add(key, 1, windowMs, max); } catch (e) { return next(); } // never: counters fall back to memory
    if (n > max) {
      res.setHeader('Retry-After', String(Math.max(1, Math.ceil((await counters.ttlMs(key)) / 1000))));
      return res.status(429).json({ error: message });
    }
    next();
  };
}

// Logging in, signing up and password resets: 40 tries per 15 minutes per address (an IPv6 /64), and 400 per
// IPv6 /48 (one person can have 65,536 /64s; a phone company may give many customers /64s of one /48).
const authLimitOne = rateLimit({ name: 'auth', windowMs: 15 * 60 * 1000, max: 40, message: 'Too many tries from this network. Please wait a few minutes.' });
const authLimitWide = rateLimit({ name: 'auth-wide', windowMs: 15 * 60 * 1000, max: 400, wide: true, message: 'Too many tries from this network. Please wait a few minutes.' });
const authLimit = (req, res, next) => authLimitOne(req, res, (err) => (err ? next(err) : authLimitWide(req, res, next)));
// Everything else: 3000 requests per 5 minutes per address (a whole office shares one address).
const apiLimit = rateLimit({ name: 'api', windowMs: 5 * 60 * 1000, max: 3000, message: 'Too many requests. Please wait a minute and try again.' });

/** A key that is a database command word ($ne, $gt, $where...) anywhere in the data, at most 20 levels deep. */
function hasOperatorKey(v, depth = 0) {
  if (!v || typeof v !== 'object') return false;
  if (depth > 20) return true; // too deep to check: refused (no form nests this deep)
  if (Array.isArray(v)) return v.some((x) => hasOperatorKey(x, depth + 1));
  return Object.keys(v).some((k) => k.startsWith('$') || hasOperatorKey(v[k], depth + 1));
}
/** Refuse any request whose JSON body or address query carries a database command word. Forms never send
 *  one; a crafted request could otherwise turn "username = x" into "username is anything" in a lookup that
 *  forgot to insist on text (e.g. ?status[$ne]=x). */
/** Text that looks like the server's own encrypted values ("enc:1:..."): stored as it is, it would be
 *  decrypted and shown back, so copied ciphertext could be read. Forms never send it. */
function hasCipherText(v, depth = 0) {
  if (typeof v === 'string') return /^\s*enc:/i.test(v); // also with spaces in front (fields are trimmed before saving)
  if (!v || typeof v !== 'object') return false;
  if (depth > 20) return true; // too deep to check: refused
  return Object.values(v).some((x) => hasCipherText(x, depth + 1));
}
function noOperatorKeys(req, res, next) {
  if (hasOperatorKey(req.body) || hasOperatorKey(req.query) || hasCipherText(req.body)) return res.status(400).json({ error: 'The request is not valid.' });
  next();
}

module.exports = { PAGE_CSP, COOKIE, CSRF_HEADER, readCookie, setSessionCookie, clearSessionCookie, csrfOk, securityHeaders, rateLimit, authLimit, apiLimit, hasOperatorKey, noOperatorKeys, keepSmall, netOf, wideNet, uploadLimits };
