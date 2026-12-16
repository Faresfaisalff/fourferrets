const mongoose = require('mongoose');

// A collector's collection sheet (كشف تحصيل) for one day: every contract payment they record goes on their open
// sheet by itself (lib/collectionSheets.js). Printing it closes it: later payments that day start a new sheet.
// Client names are not kept here; they are read from the contracts when the sheet is shown.
const CollectionSheetSchema = new mongoose.Schema(
  {
    no: { type: Number, required: true, unique: true }, // 1, 2, 3... (Setting "collectionSheetSeq")
    collector: { type: String, required: true },          // username of who recorded the payments
    collectorName: String,
    day: { type: String, required: true },                 // YYYY-MM-DD the payments were recorded
    method: String,                                        // one sheet per payment method (cash, visa, instapay...)
    open: { type: Boolean, default: true },                // false once printed
    items: {
      type: [{
        paymentId: mongoose.Schema.Types.ObjectId,
        contractNo: String,
        kind: String,                                       // installment, deposit, extension, upgrade
        amount: Number,
        date: String,                                       // the payment's date
        receiptNo: String,
        manual: Boolean,                                    // a paper receipt was given instead of the system's
        dues: { type: [{ no: Number, dueDate: String, _id: false }], default: undefined }, // installments it paid
        at: { type: Date, default: Date.now }
      }],
      default: []
    },
    printedAt: Date,
    printedBy: String,
    printCount: { type: Number, default: 0 }
  },
  { timestamps: true }
);
// One open sheet per collector, day and payment method.
CollectionSheetSchema.index({ collector: 1, day: 1, method: 1, open: 1 }, { unique: true, partialFilterExpression: { open: true } });
const CollectionSheet = mongoose.model('CollectionSheet', CollectionSheetSchema);

/** The old index allowed one open sheet per day for all methods together: build the new one first, then
    syncIndexes removes the old one (so there is never a moment without a guard). */
CollectionSheet.ensureIndexesUpToDate = async function () {
  await CollectionSheet.createIndexes();
  await CollectionSheet.syncIndexes();
};
module.exports = CollectionSheet;
