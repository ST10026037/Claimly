const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    phone: { type: String, required: true, index: true },
    claimRef: { type: String, default: '' },
    kind: { type: String, default: 'generic', index: true }, // claim_status | debit_reminder | generic
    dedupeKey: { type: String, default: '', index: true },
    title: { type: String, required: true },
    body: { type: String, required: true },
    seenAt: { type: Date, default: null },
  },
  { timestamps: true }
);

notificationSchema.index({ phone: 1, dedupeKey: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('Notification', notificationSchema);

