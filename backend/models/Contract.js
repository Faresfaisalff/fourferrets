const mongoose = require('mongoose');
const encryptPlugin = require('../lib/encryptPlugin');

// One document per Umrah membership contract (one row of the company's Excel sheet).
// Dates are "YYYY-MM-DD" strings, money is EGP.
// Totals, balances and status are NOT stored here: they are computed on read
// in lib/contractCalc.js so they can never drift from the raw numbers.

const { Schema } = mongoose;

const InstallmentPartSchema = new Schema(
  { count: { type: Number, required: true }, amount: { type: Number, required: true } },
  { _id: false }
);

const ContractSchema = new Schema(
  {
    contractNo: { type: String, required: true, unique: true, trim: true },
    ref: { type: String, trim: true },
    contractDate: String,
    reportNo: { type: String, trim: true },
    reportDate: String,
    clientType: { type: String, trim: true },
    hotelsLevel: Number,

    client: {
      name: { type: String, trim: true },
      spouseName: { type: String, trim: true },
      job: { type: String, trim: true },
      nationality: { type: String, trim: true },
      address: { type: String, trim: true },
      area: { type: String, trim: true },
      email: { type: String, trim: true },
      phones: { type: [String], default: [] },
      idType: { type: String, trim: true },  // staff-only
      idNumber: { type: String, trim: true }, // staff-only
      // keyed fingerprints of the (encrypted) phones and national ID, for exact lookups
      phonesFp: { type: [String], default: undefined },
      idFp: String
    },

    pax: Number,
    nights: { type: Number, default: 0 },
    umrahCount: Number,
    yearsOfContract: Number,
    endOfContract: String,

    delivery: { method: { type: String, trim: true }, date: String },
    remarks: { type: String, trim: true },
    // Free-text notes the sheet keeps in the "CancelationReason" column. In practice
    // these are mostly rescheduling / extension notes, not cancellations.
    sheetNotes: { type: String, trim: true },

    purchaseType: { type: String, enum: ['installments', 'cash', ''], default: '' },
    purchasePrice: { type: Number, default: 0 },
    deposit: { type: Number, default: 0 },
    depositCollected: { type: Number, default: 0 },
    installmentPlan: { type: [InstallmentPartSchema], default: [] },
    installmentEveryMonths: Number,
    firstDueDate: String,
    installmentsCollected: { type: Number, default: 0 },
    installmentsPaidCount: { type: Number, default: 0 },
    discounts: { type: Number, default: 0 },
    nextDue: { date: String, amount: Number }, // as given by the sheet (usually empty)

    // Present only for contracts that are actually cancelled (CXL flag).
    // Imported ones have only the money; cancelled on the website also have date / by / at.
    cancellation: {
      reason: { type: String, trim: true },
      totalPaid: Number,
      fees: Number,
      refunded: Number,
      usedNightsCost: Number,
      date: String,             // the day it was cancelled
      by: String,               // who cancelled it on the website
      at: Date,
      bookingsCancelled: Number, // open trip bookings cancelled with it
      // The refund paid back in parts: one cash payment order (أمر دفع نقدية) per part.
      refundPlan: { type: [{ no: Number, date: String, amount: Number, paidDate: String, paidMethod: String, paidBy: String, paidAt: Date, _id: false }], default: undefined }
    },

    office: { type: String, trim: true },
    officeRef: { type: String, trim: true },
    csOffice: { type: String, trim: true },
    team: {
      collectionSupervisor: { type: String, trim: true },
      collector: { type: String, trim: true },
      sales: { type: String, trim: true }
    },
    accountOwner: { type: String, trim: true },

    nightsUsed: { type: Number, default: 0 },
    reservedNights: Number,
    umrahFees: { total: Number, paid: Number },
    lastTrip: { no: String, date: String },
    lastUse: String,
    umrahStatus: { type: String, enum: ['booked', 'used', ''], default: '' },
    hajj: { used: Number, balance: Number },
    hajjType: { type: String, trim: true },
    // Nights of trips booked on the website (kept up to date when a booking is made or cancelled).
    // The nights balance = nights - nightsUsed (from the sheet) - websiteNights.
    websiteNights: { type: Number, default: 0 },
    // Admin: no new bookings on this contract (old system's "MustBeBlocked").
    blocked: { reason: { type: String, trim: true }, by: String, at: Date },
    // Money received on the website (deposit, installments, extension fees), entered by staff with the
    // "installments" power. Added on top of the imported Excel totals (lib/contractCalc.js).
    payments: {
      type: [{
        kind: { type: String, enum: ['deposit', 'installment', 'extension', 'upgrade'], required: true },
        amount: { type: Number, required: true, min: 0.01 },
        date: { type: String, required: true },
        method: { type: String, trim: true, default: 'cash' }, // a code from the Payment methods list (lib/dropdowns.js)
        receiptNo: { type: String, trim: true },
        pending: Boolean,       // an installment waiting for its collection sheet to be printed (not counted as paid yet)
        manualReceipt: Boolean, // a paper receipt was given instead of the system's (collection sheets list these last)
        note: { type: String, trim: true },
        recordedBy: String,
        recordedAt: { type: Date, default: Date.now }
      }],
      default: undefined
    },
    // Each time the contract was extended: the old and new end date and the fee.
    extensions: {
      type: [{
        fromEnd: String, toEnd: String, fee: Number, paymentId: mongoose.Schema.Types.ObjectId,
        note: { type: String, trim: true }, by: String, at: { type: Date, default: Date.now }
      }],
      default: undefined
    },
    // Upgrades and downgrades: hotel level, nights and years before and after, and the new price
    // (diff = new price - old price; lib/contractCalc.js turns it into money owed or credit).
    upgrades: {
      type: [{
        type: { type: String, enum: ['upgrade', 'downgrade'], required: true },
        from: { hotelsLevel: Number, nights: Number, yearsOfContract: Number, endOfContract: String, purchasePrice: Number },
        to: { hotelsLevel: Number, nights: Number, yearsOfContract: Number, endOfContract: String, purchasePrice: Number },
        diff: Number, paymentId: mongoose.Schema.Types.ObjectId,
        note: { type: String, trim: true }, by: String, at: { type: Date, default: Date.now }
      }],
      default: undefined
    },
    // Comments staff add on the contract (Customer Service and anyone who can open it).
    comments: {
      type: [{ text: { type: String, trim: true, required: true }, by: String, byName: String, at: { type: Date, default: Date.now } }],
      default: undefined
    },
    // Admin: put away; hidden from the contracts list unless searched for or filtered.
    archived: { by: String, at: Date },
    sentToAlex: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    // Sheet flags; meaning still to be confirmed by the owner
    // (assumed: under collection, fully paid, partially cancelled, cancelled).
    flags: {
      UC: { type: Boolean, default: false },
      Full: { type: Boolean, default: false },
      PC: { type: Boolean, default: false },
      CXL: { type: Boolean, default: false }
    },

    // Website client account linked to this contract (set by staff, never by import).
    username: { type: String, lowercase: true, trim: true, index: true },

    // The imported Excel row exactly as it was in the file: every non-empty column, in order,
    // with the text Excel shows. Nothing is converted or dropped. (h = header, v = value)
    sheet: { type: [{ _id: false, h: String, v: String }], default: undefined },
    // The sheet row had no ContractNo; contractNo was made from its Ref (or row number).
    noContractNo: Boolean,

    // A gift guest: someone without a contract who is given a trip (numbered GIFT-0001, ...).
    // One person, no price, no installments, no nights. Can be booked and put in shared rooms.
    gift: Boolean,
    giftNote: { type: String, trim: true }, // why / from whom the gift is
    giftOf: { type: String, trim: true, index: true }, // the contract this gift comes with
    // How many gift guests this contract can bring (set on the contract form). Empty on older contracts = 3.
    giftsAllowed: { type: Number, min: 0 },

    // Set only for contracts typed in on the website (not from the Excel import); "gift" for gift guests.
    source: { type: String, enum: ['manual', 'gift'] },
    createdBy: { type: String, trim: true },
    updatedBy: { type: String, trim: true } // last person to edit it on the website
  },
  // optimisticConcurrency: a save() of a contract that changed since it was read is refused (409), so saving the
  // whole payments list can never wipe a payment recorded at the same moment (those updates bump __v too)
  { timestamps: true, minimize: true, optimisticConcurrency: true }
);

ContractSchema.index({ 'client.phonesFp': 1 });
ContractSchema.index({ 'client.idFp': 1 });

// Personal data is saved encrypted (lib/encryptPlugin.js, lib/dataCrypto.js).
ContractSchema.plugin(encryptPlugin, {
  fields: ['client.name', 'client.spouseName', 'client.job', 'client.nationality', 'client.address', 'client.area', 'client.email',
    'client.phones', 'client.idType', 'client.idNumber', 'remarks', 'sheetNotes', 'cancellation.reason', 'sheet.v', 'comments.text',
    'giftNote', 'payments.note', 'extensions.note', 'upgrades.note', 'blocked.reason', 'delivery.method'],
  fingerprints: [{ from: 'client.phones', to: 'phonesFp', kind: 'digits' }, { from: 'client.idNumber', to: 'idFp', kind: 'digits' }]
});
ContractSchema.index({ office: 1 });
ContractSchema.index({ updatedAt: 1 }); // lib/contractCache.js reloads only what changed

const Contract = mongoose.model('Contract', ContractSchema);

/**
 * The old Contract model had a UNIQUE index on `username`. Imported contracts have no
 * username yet, so that index would reject every unlinked contract after the first.
 * Drop it once and let Mongoose create the new, non-unique indexes.
 */
Contract.ensureIndexesUpToDate = async function () {
  try {
    const indexes = await Contract.collection.indexes();
    const old = indexes.find((i) => i.name === 'username_1' && i.unique);
    if (old) await Contract.collection.dropIndex('username_1');
  } catch (err) {
    if (err.codeName !== 'NamespaceNotFound') throw err; // collection doesn't exist yet: fine
  }
  await Contract.syncIndexes();
};

module.exports = Contract;
