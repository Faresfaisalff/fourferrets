// Mongoose plugin: the listed fields are encrypted when saved and decrypted when read, everywhere.
//   schema.plugin(encryptPlugin, {
//     fields: ['client.name', 'client.phones', 'travelers.name', ...],      // text or lists of text
//     fingerprints: [{ from: 'client.phones', to: 'phonesFp', kind: 'digits' }]  // "to" sits next to "from"
//   })
// Covers save/create, insertMany, update queries and every find (lean or not).
// Model.bulkWrite and raw collection writes skip Mongoose: use Model.encryptOps(ops) / Model.encryptPlain(obj).
const { enc, dec, fp, walk, mapPath } = require('./dataCrypto');

// 'travelers.0.name' / 'travelers.$.name' → 'travelers.name'
const norm = (key) => key.split('.').filter((s) => !/^\d+$/.test(s) && s !== '$' && !s.startsWith('$[')).join('.');
const fpValue = (v, kind) => (Array.isArray(v) ? v.map((x) => fp(x, kind)).filter(Boolean) : fp(v, kind));

/** Inside obj, for every parent of path `fromParts`, set parent[toName] = fingerprint(parent[last]). */
function fpAt(obj, fromParts, toName, kind) {
  if (obj === null || obj === undefined || typeof obj !== 'object') return;
  const node = obj._doc || obj;
  if (fromParts.length === 1) {
    const v = node[fromParts[0]];
    if (v !== undefined) node[toName] = fpValue(v, kind);
    return;
  }
  const child = node[fromParts[0]];
  if (Array.isArray(child)) child.forEach((c) => fpAt(c, fromParts.slice(1), toName, kind));
  else fpAt(child, fromParts.slice(1), toName, kind);
}

module.exports = function encryptPlugin(schema, { fields = [], fingerprints = [] } = {}) {
  const setFps = (obj) => fingerprints.forEach(({ from, to, kind }) => fpAt(obj, from.split('.'), to, kind));
  const encryptPlain = (obj) => { if (obj && typeof obj === 'object') { setFps(obj); walk(obj, fields, enc); } return obj; };
  const decryptAny = (obj) => { if (obj && typeof obj === 'object') walk(obj, fields, dec); return obj; };

  // Encrypt the values of one "path: value" container (a $set, or the plain keys of an update).
  const doKeys = (container) => {
    if (!container || typeof container !== 'object') return;
    for (const K of Object.keys(container)) {
      if (K.startsWith('$')) continue;
      const n = norm(K);
      fingerprints.forEach(({ from, to, kind }) => {
        if (from === n) container[K.replace(/[^.]+$/, to)] = fpValue(container[K], kind); // same parent
        else if (from.startsWith(n + '.')) fpAt({ x: container[K] }, ['x', ...from.slice(n.length + 1).split('.')], to, kind);
      });
      fields.forEach((P) => {
        if (P === n) {
          const v = container[K];
          container[K] = Array.isArray(v) ? v.map((x) => (typeof x === 'string' ? enc(x) : x)) : (typeof v === 'string' ? enc(v) : v);
        } else if (P.startsWith(n + '.')) mapPath({ x: container[K] }, ['x', ...P.slice(n.length + 1).split('.')], enc);
      });
    }
  };
  const encryptUpdate = (u) => {
    if (!u || typeof u !== 'object') return u;
    doKeys(u);
    doKeys(u.$set);
    doKeys(u.$setOnInsert);
    for (const op of ['$push', '$addToSet']) {
      const c = u[op];
      if (!c) continue;
      for (const K of Object.keys(c)) {
        const n = norm(K);
        const each = c[K] && typeof c[K] === 'object' && Array.isArray(c[K].$each);
        const items = each ? c[K].$each : [c[K]];
        items.forEach((it, i) => {
          if (it && typeof it === 'object') {
            fingerprints.forEach(({ from, to, kind }) => { if (from.startsWith(n + '.')) fpAt(it, from.slice(n.length + 1).split('.'), to, kind); });
            fields.forEach((P) => { if (P.startsWith(n + '.')) mapPath(it, P.slice(n.length + 1).split('.'), enc); });
          } else if (typeof it === 'string' && fields.includes(n)) items[i] = enc(it);
        });
        if (!each) c[K] = items[0];
      }
    }
    if (u.$unset) Object.keys(u.$unset).forEach((K) => fingerprints.forEach(({ from, to }) => { if (norm(K) === from) u.$unset[K.replace(/[^.]+$/, to)] = 1; }));
    return u;
  };

  /* ---- saving ---- */
  // mongoose 9: hooks get no next(); they finish when the function returns
  schema.pre('save', function () {
    // fingerprints for new documents or changed source fields
    fingerprints.forEach(({ from, to, kind }) => {
      if (!(this.isNew || this.isModified(from.split('.')[0]))) return;
      const parts = from.split('.');
      if (parts.length === 1) { const v = this.get(from); if (v !== undefined) this.set(to, fpValue(v, kind)); return; }
      const parentPath = parts.slice(0, -1).join('.');
      const parent = this.get(parentPath);
      if (Array.isArray(parent)) { // a field inside each item of a list (e.g. applicants.idNumber)
        parent.forEach((item) => { const v = item.get ? item.get(parts[parts.length - 1]) : item[parts[parts.length - 1]]; if (v !== undefined) { if (item.set) item.set(to, fpValue(v, kind)); else item[to] = fpValue(v, kind); } });
      } else {
        const v = this.get(from);
        if (v !== undefined) this.set(parentPath + '.' + to, fpValue(Array.isArray(v) ? [...v] : v, kind));
      }
    });
    walk(this, fields, enc);
  });
  schema.post('save', function (doc) { decryptAny(doc); });

  schema.pre('insertMany', function (docs) { (Array.isArray(docs) ? docs : [docs]).forEach(encryptPlain); });
  schema.post('insertMany', function (docs) { (Array.isArray(docs) ? docs : [docs]).forEach(decryptAny); });

  for (const op of ['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'findOneAndReplace']) {
    schema.pre(op, function () {
      const u = this.getUpdate();
      if (op === 'replaceOne' || op === 'findOneAndReplace') encryptPlain(u); else encryptUpdate(u);
      this.setUpdate(u);
    });
  }

  /* ---- reading ---- */
  for (const op of ['find', 'findOne', 'findOneAndUpdate', 'findOneAndDelete', 'findOneAndReplace']) {
    schema.post(op, function (res) { if (Array.isArray(res)) res.forEach(decryptAny); else decryptAny(res); });
  }

  schema.statics.encryptPlain = encryptPlain;
  schema.statics.decryptAny = decryptAny;
  schema.statics.encryptUpdate = encryptUpdate;
  schema.statics.encryptedFields = fields;
  schema.statics.fingerprintOf = (value, kind) => fp(value, kind);
  // For Model.bulkWrite: encrypt the documents / updates in the operations.
  schema.statics.encryptOps = (ops) => {
    ops.forEach((o) => {
      if (o.insertOne) encryptPlain(o.insertOne.document);
      for (const k of ['updateOne', 'updateMany']) if (o[k]) encryptUpdate(o[k].update);
      if (o.replaceOne) encryptPlain(o.replaceOne.replacement);
    });
    return ops;
  };
};
