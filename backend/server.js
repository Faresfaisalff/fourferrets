require('dotenv').config();
// "Today", report days and months are Egypt days, whatever zone the machine's clock is set to
// (cloud servers run in UTC, 2-3 hours behind Cairo).
process.env.TZ = process.env.TZ || 'Africa/Cairo';

const express = require('express');
const cors = require('cors');

const connectDB = require('./config/db');
const seedScheduleIfEmpty = require('./seed/seedSchedule');

const authRoutes = require('./routes/auth');
const clientsRoutes = require('./routes/clients');
const meRoutes = require('./routes/me');
const scheduleRoutes = require('./routes/schedule');
const messagesRoutes = require('./routes/messages');
const staffRoutes = require('./routes/staff');
const reservationsRoutes = require('./routes/reservations');
const chatRoutes = require('./routes/chat');
const contractsRoutes = require('./routes/contracts');
const permissionsRoutes = require('./routes/permissions');
const offersRoutes = require('./routes/offers');
const path = require('path');
const Contract = require('./models/Contract');

const app = express();
const { securityHeaders, apiLimit } = require('./lib/security');
app.disable('x-powered-by');
// On the live server the site sits behind Nginx (https); trust it for the visitor's real address.
if (process.env.NODE_ENV === 'production' || process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
app.use(securityHeaders);

// CORS_ORIGIN can list several origins separated by commas.
const corsOrigins = (process.env.CORS_ORIGIN || '*').split(',').map(s => s.trim());
// While developing (not production), also allow the site from any local-network address,
// so phones on the same Wi-Fi or hotspot work even when the PC's address changes.
const LOCAL_SITE = /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(:\d+)?$/;
// The login cookie needs a named origin (not "*"); with "*" every origin is answered by name.
// The phone app (Capacitor) shows the site from inside the app at these addresses. It logs in with a
// token (never the cookie), so letting these talk to the server gives nothing to other websites.
const APP_ORIGINS = ['capacitor://localhost', 'https://localhost', 'http://localhost'];
// On the live server "*" (or no CORS_ORIGIN) is never used: only the listed sites, the phone app,
// and pages from this same server (those don't need CORS). While developing, "*" still allows all.
const anyOrigin = corsOrigins.includes('*') && process.env.NODE_ENV !== 'production';
const corsOrigin = anyOrigin ? true
  : (origin, cb) => cb(null, !origin || corsOrigins.includes(origin) || APP_ORIGINS.includes(origin) || (process.env.NODE_ENV !== 'production' && LOCAL_SITE.test(origin)));
app.use(cors({ origin: corsOrigin, credentials: true }));
app.use('/api', apiLimit);
app.use(express.json());
app.use('/api', require('./lib/security').noOperatorKeys); // no $-commands smuggled into database lookups

app.get('/api/health', (req, res) => res.json({ status: 'ok', service: 'four-ferrets-backend' }));

app.use('/api/auth', authRoutes);
app.use('/api/clients', clientsRoutes);
app.use('/api/me', meRoutes);
app.use('/api/schedule', scheduleRoutes);
app.use('/api/messages', messagesRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/reservations', reservationsRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/contracts', contractsRoutes);
app.use('/api/permissions', permissionsRoutes);
app.use('/api/offers', offersRoutes);
app.use('/api/rooms', require('./routes/rooms'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/collection-sheets', require('./routes/collection'));
app.use('/api/hajj', require('./routes/hajj'));
app.use('/api/booking-docs', require('./routes/bookingDocs'));
app.use('/api/backups', require('./routes/backups'));
app.use('/api/alerts', require('./routes/alerts'));
app.use('/api/lists', require('./routes/lists'));
app.use('/api/push', require('./routes/push'));
app.use('/api/place-requests', require('./routes/placeRequests'));
app.use('/api/contract-requests', require('./routes/contractRequests'));
app.use('/api/trip-live', require('./routes/tripLive'));
app.use('/api/guide', require('./routes/guide'));
app.use('/api/photos', require('./routes/photos'));
app.use('/api/audit', require('./routes/audit'));
app.use('/api/assistant', require('./routes/assistant'));

// Uploaded pictures (offers). nosniff so a file is never treated as anything but its image type.
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
  maxAge: '7d',
  setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff')
}));

// SERVE_FRONTEND=1: this server also shows the website (hosting with one service, e.g. Render).
// On the own server Nginx shows the website instead (deploy/), and this stays off.
if (process.env.SERVE_FRONTEND === '1') {
  const FRONT = path.join(__dirname, '..', 'frontend');
  // pages, scripts and styles are always re-checked, so after an update no browser mixes old and new files
  const fresh = (res, file) => { if (/\.(html|js|css)$/.test(file)) res.setHeader('Cache-Control', 'no-cache'); };
  // local tools in the website folder are never served
  app.use((req, res, next) => (/^\/(preview-server\.js|package(-lock)?\.json)$/.test(req.path) ? res.status(404).end() : next()));
  app.use(express.static(FRONT, { maxAge: '1h', setHeaders: fresh }));
  // any other page address (not /api or /uploads): the staff dashboard under /staff/, otherwise the site
  app.get(/^\/(?!api(\/|$)|uploads\/).*/, (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(FRONT, /^\/staff(\/|$)/.test(req.path) ? 'staff/index.html' : 'index.html'));
  });
}

// Fallback 404 for unknown API routes
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

// Last-resort error handler, so a failed request returns JSON instead of crashing or hanging.
app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  // a record changed by someone else meanwhile (models/Contract.js optimisticConcurrency)
  if (err && err.name === 'VersionError') return res.status(409).json({ error: 'This changed meanwhile. Please reload and try again.' });
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Something went wrong on the server.' });
});

const PORT = process.env.PORT || 5000;

// A mistake in background work is written to the log; it never stops the whole website.
process.on('unhandledRejection', (err) => console.error('Unhandled error:', err));

// On the live site, refuse to start with settings anyone could guess.
function checkSettings() {
  const problems = [];
  const secret = process.env.JWT_SECRET || '';
  const adminPw = process.env.BOOTSTRAP_ADMIN_PASSWORD || '';
  if (!process.env.CORS_ORIGIN || process.env.CORS_ORIGIN.includes('*')) {
    console.warn('Note: CORS_ORIGIN is not set to the site address. On the live server only this server’s own pages and the phone app can use the API.');
  }
  if (/change[_-]?me/i.test(process.env.MONGODB_URI || '')) problems.push('MONGODB_URI still has the example password (CHANGE_ME). Put in the real database password.');
  if (secret.length < 32 || /change[_-]?me/i.test(secret)) problems.push('JWT_SECRET must be a long random value (32+ characters). Make one with: openssl rand -hex 48');
  if (adminPw && (/change[_-]?me/i.test(adminPw) || adminPw === 'FourFerrets#2026' || !require('./routes/auth').isStrongPassword(adminPw) || adminPw.length < 12)) {
    problems.push('BOOTSTRAP_ADMIN_PASSWORD must be a new strong password (12+ characters, upper and lower case, a number and a symbol).');
  }
  if (!problems.length) return;
  if (process.env.NODE_ENV === 'production') throw new Error('Unsafe settings in .env:\n - ' + problems.join('\n - '));
  problems.forEach((p) => console.warn('Warning (fine for testing, fix before going live): ' + p));
}

// Client data is saved encrypted (lib/dataCrypto.js). Without the key the server must not run:
// it would show unreadable data and save new data unencrypted.
async function checkDataKey() {
  const { enabled } = require('./lib/dataCrypto');
  if (enabled()) { console.log('Client data encryption: on'); return; }
  const encrypted = await Contract.exists({ 'client.name': /^enc:1:/ });
  if (encrypted) throw new Error('The data is encrypted but the data key is missing. Put the key back in backend/secrets/data.key (or DATA_KEY). Without it the data cannot be read.');
  console.warn('Client data encryption: OFF (no key yet). Run: node scripts/setup-encryption.js');
}

Promise.resolve()
  .then(checkSettings)
  .then(connectDB)
  .then(checkDataKey)
  .then(seedScheduleIfEmpty)
  .then(() => Contract.ensureIndexesUpToDate())
  .then(() => require('./models/CollectionSheet').ensureIndexesUpToDate())
  .then(() => require('./lib/bookingCore').syncBookingData())
  .then(() => require('./lib/bookingCore').linkOldTrips()) // older My Trips entries get their contract (once)
  .then(() => require('./routes/staff').migrateOldRoles())
  .then(() => require('./lib/guideSeed').seedGuideIfEmpty())
  // DEMO_SEED=1: fill an empty DEMO database with made-up examples (never a database without "demo" in its name).
  .then(() => (process.env.DEMO_SEED === '1' ? require('./scripts/seed-demo').seedIfEmpty() : null))
  .then(() => {
    require('./lib/counters').usingRedis(); // with REDIS_URL set: connect to Redis now, not at the first login
    app.listen(PORT,() => console.log(`Four Ferrets API running on http://localhost:${PORT}`));
    // Work out all contracts once now, so the first person to open the list doesn't wait.
    require('./lib/contractCache').allContracts().catch((e) => console.error('Contract cache:', e.message));
    require('./lib/backup').startAutoBackups();
    require('./lib/tripUpdates').startTripUpdates();
    require('./lib/paperRetention').startPaperRetention(); // old passports and photos are deleted after 30 days
    // unused client logins still on the old guessable password, for the Admin's notice on the Contracts page
    require('./lib/clientLogin').checkGuessable().catch((e) => console.error('Old logins check:', e.message));
  })
  .catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
