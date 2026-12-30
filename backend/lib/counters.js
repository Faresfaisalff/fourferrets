// Counters that limit tries: wrong logins and their locks, password checks, reset emails, contract-link tries,
// chat, request limits and the daily upload allowance.
// With REDIS_URL set (on AWS: Amazon ElastiCache, e.g. rediss://...), they live in Redis: every server shares
// them, a restart keeps them, and each one expires by itself. Without it (this computer, one server), or while
// Redis can't be reached, they stay in this server's memory.
// Every call is async. Keys are short names made by the callers (never a password or client data).

const PREFIX = 'ff:';
let redis = null, redisDown = false;

function client() {
  if (redis !== null) return redis || null;
  const url = process.env.REDIS_URL;
  if (!url) { redis = false; return null; }
  const Redis = require('ioredis');
  redis = new Redis(url, { maxRetriesPerRequest: 1, enableOfflineQueue: false, connectTimeout: 5000 });
  redis.on('error', (e) => { if (!redisDown) console.warn('Redis unavailable, counters kept in memory for now:', e.message); redisDown = true; });
  let said = false;
  redis.on('ready', () => { if (redisDown || !said) console.log('Try counters kept in Redis (shared by every server).'); said = true; redisDown = false; });
  return redis;
}

/* ---------------- in memory (one server) ---------------- */

const { keepSmall } = require('./security');
// key → { v: number | Set, exp: time it expires, lock: true for a lock or a count that reached its limit (never
// thrown away to make room, so filling the memory with new counts can't reset a limit someone has reached) }
// Each kind of count (lf, df, ra, rl:auth, ...) has its own list of at most 100,000, so flooding one kind (e.g.
// reset emails for made-up addresses) can never crowd out the others (e.g. the login counts).
const lists = new Map();
function listOf(key) {
  const p = key.split(':', 3); // "ff", the kind, and for request limits their name
  const kind = p[1] === 'rl' ? 'rl:' + p[2] : p[1];
  let m = lists.get(kind);
  if (!m) { m = keepSmall(new Map(), (e) => e.exp <= Date.now(), (e) => !!e.lock && e.exp > Date.now()); lists.set(kind, m); }
  return m;
}
const live = (key) => { const mem = listOf(key), e = mem.get(key); if (e && e.exp <= Date.now()) { mem.delete(key); return null; } return e || null; };
const memory = {
  /** `keepAt`: from this count on, the count is kept like a lock. */
  add(key, by, ttlMs, keepAt) {
    const mem = listOf(key);
    let e = live(key);
    if (!e) { if (!mem.room(key)) return by; e = { v: 0, exp: Date.now() + ttlMs }; mem.set(key, e); } // full of locks: not kept
    e.v += by;
    if (keepAt != null && e.v >= keepAt) e.lock = true;
    return e.v;
  },
  get(key) { const e = live(key); return e && typeof e.v === 'number' ? e.v : 0; },
  del(key) { listOf(key).delete(key); },
  ttlMs(key) { const e = live(key); return e ? e.exp - Date.now() : 0; },
  lock(key, ttlMs) { const mem = listOf(key); if (mem.room(key)) mem.set(key, { v: 1, exp: Date.now() + ttlMs, lock: true }); },
  /** `keep`: from now on the set is kept like a lock. `max`: most members (more are not added). */
  addToSet(key, member, ttlMs, keep, max = 1000) {
    const mem = listOf(key);
    let e = live(key);
    if (!e) { if (!mem.room(key)) return false; e = { v: new Set(), exp: Date.now() + ttlMs }; mem.set(key, e); }
    if (keep) e.lock = true;
    if (e.v.has(member) || e.v.size >= max) return false;
    e.v.add(member);
    return true;
  },
  /** Keep it `ttlMs` from now (e.g. 90 days after the last login). */
  touch(key, ttlMs) { const e = live(key); if (e) e.exp = Date.now() + ttlMs; },
  inSet(key, member) { const e = live(key); return !!(e && e.v instanceof Set && e.v.has(member)); },
  removeFromSet(key, member) { const e = live(key); if (e && e.v instanceof Set) e.v.delete(member); }
};

/* ---------------- in Redis (shared) ---------------- */

// (keepAt / keep are for memory only: Redis keeps every key until it expires)
// Redis runs a script in one go, so requests sent at once can't all pass the size check.
const ADD_TO_SET = `
if redis.call('SISMEMBER', KEYS[1], ARGV[1]) == 1 then return 0 end
if redis.call('SCARD', KEYS[1]) >= tonumber(ARGV[3]) then return 0 end
redis.call('SADD', KEYS[1], ARGV[1])
if redis.call('PTTL', KEYS[1]) < 0 then redis.call('PEXPIRE', KEYS[1], ARGV[2]) end
return 1`;
const shared = {
  async add(key, by, ttlMs) { // created with its expiry, then added to: in one step
    const r = await redis.multi().set(key, 0, 'PX', ttlMs, 'NX').incrby(key, by).exec();
    return Number(r[1][1]);
  },
  async get(key) { return Number(await redis.get(key)) || 0; },
  async del(key) { await redis.del(key); },
  async ttlMs(key) { const t = await redis.pttl(key); return t > 0 ? t : 0; },
  async lock(key, ttlMs) { await redis.set(key, 1, 'PX', ttlMs); },
  async addToSet(key, member, ttlMs, keep, max = 1000) { // size check, add and expiry in one step
    return Number(await redis.eval(ADD_TO_SET, 1, key, member, ttlMs, max)) === 1;
  },
  async touch(key, ttlMs) { await redis.pexpire(key, ttlMs); },
  async inSet(key, member) { return Number(await redis.sismember(key, member)) === 1; },
  async removeFromSet(key, member) { await redis.srem(key, member); }
};

// Redis when it is set up and reachable, otherwise memory (a Redis problem never stops logins).
function op(name) {
  return async (key, ...args) => {
    const r = client();
    if (r && !redisDown && r.status === 'ready') {
      try { return await shared[name](PREFIX + key, ...args); } catch (e) { console.warn('Redis counter failed, memory used:', e.message); }
    }
    return memory[name](PREFIX + key, ...args);
  };
}

const counters = Object.fromEntries(Object.keys(memory).map((k) => [k, op(k)]));
counters.usingRedis = () => { const r = client(); return !!(r && !redisDown && r.status === 'ready'); };
/** For tests: use this Redis client (e.g. a stand-in) instead of REDIS_URL; null goes back to memory. */
counters._useClient = (c) => { redis = c || false; redisDown = false; for (const m of lists.values()) m.clear(); };
module.exports = counters;
