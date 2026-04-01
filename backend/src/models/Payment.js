const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    phone: { type: String, required: true, index: true },
    date: { type: String, required: true }, // YYYY-MM-DD
    amount: { type: Number, required: true },
    description: { type: String, default: '' },
    status: { type: String, default: 'paid' }, // paid | pending
  },
  { timestamps: true }
);

paymentSchema.index({ phone: 1, date: -1 });

module.exports = mongoose.model('Payment', paymentSchema);

