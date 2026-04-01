const mongoose = require('mongoose');

const claimStatusValues = ['submitted', 'under_review', 'approved', 'paid', 'rejected'];

const claimSchema = new mongoose.Schema(
  {
    claimRef: { type: String, required: true, unique: true, index: true },
    phone: { type: String, required: true, index: true },

    type: { type: String, required: true }, // illness | injury | retrenchment | excess
    typeLabel: { type: String, required: true },
    submittedAt: { type: String, required: true }, // YYYY-MM-DD

    status: { type: String, enum: claimStatusValues, default: 'submitted', index: true },

    files: {
      type: [
        {
          driver: String,
          key: String,
          url: String,
          originalName: String,
          size: Number,
          mimeType: String,
        },
      ],
      default: [],
    },
    notes: { type: String, default: '' },

    amount: { type: Number, default: 0 }, // monthly premium/benefit raw
    nextPayoutDate: { type: String, default: '' }, // YYYY-MM-DD (demo target)

    // Status dates
    rejectedDate: { type: String, default: null },
    underReviewDate: { type: String, default: null },
    approvedDate: { type: String, default: null },
    paidDate: { type: String, default: null },

    subscriberSnapshot: {
      name: { type: String, default: null },
      phone: { type: String, default: null },
      saIdMasked: { type: String, default: null },
      bank: { type: String, default: null },
      accNumMasked: { type: String, default: null },
      paymentMethod: { type: String, default: null },
    },

    payoutDestination: {
      kind: { type: String, default: 'subscriber' }, // subscriber | insurer | repair_shop
      name: { type: String, default: '' },
      reference: { type: String, default: '' },
      details: { type: String, default: '' }, // freeform (e.g., insurer claim number)
    },

    statusHistory: {
      type: [{ status: String, at: String }],
      default: [],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Claim', claimSchema);

