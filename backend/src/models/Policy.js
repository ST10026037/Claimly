const mongoose = require('mongoose');

const policySchema = new mongoose.Schema(
  {
    phone: { type: String, required: true, unique: true, index: true },

    product: { type: String, required: true }, // income_protection | excess_cover
    productLabel: { type: String, default: '' },
    tier: { type: String, required: true }, // bronze | silver | gold

    premium: { type: Number, required: true },
    benefit: { type: String, default: '' },
    benefitRaw: { type: Number, default: 0 },
    coverPeriod: { type: String, default: '-' },
    covers: { type: [String], default: [] },

    startDate: { type: String, default: '' }, // YYYY-MM-DD
    nextDebit: { type: String, default: '' }, // YYYY-MM-DD
    policyNumber: { type: String, default: '' },

    status: { type: String, default: 'active' }, // active | cancelled | etc
  },
  { timestamps: true }
);

module.exports = mongoose.model('Policy', policySchema);

