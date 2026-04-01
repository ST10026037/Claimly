const mongoose = require('mongoose');

const otpSchema = new mongoose.Schema(
  {
    phone: { type: String, required: true, index: true },
    purpose: { type: String, required: true, index: true }, // signup | login
    otpHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    requestedAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('Otp', otpSchema);

