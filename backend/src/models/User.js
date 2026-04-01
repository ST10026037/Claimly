const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    phone: { type: String, required: true, unique: true, index: true },
    saId: { type: String, required: true },
    fullName: { type: String, default: '' },
    email: { type: String, default: '' },
    employer: { type: String, default: '' },
    paymentMethod: { type: String, default: '' }, // debit_order | easypay

    payout: {
      bank: { type: String, default: '' },
      accNumMasked: { type: String, default: '' },
    },

    notificationPrefs: {
      claims: { type: Boolean, default: true },
      debit: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);

