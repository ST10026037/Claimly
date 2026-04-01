const express = require('express');
const { z } = require('zod');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const { config, requireTwilioConfigured } = require('../config');
const { requireUser, requireAdmin } = require('../middleware/auth');
const User = require('../models/User');
const Policy = require('../models/Policy');
const Otp = require('../models/Otp');
const Payment = require('../models/Payment');
const { PRICING, generatePolicyNumber, claimTypeLabels, today, addMonths } = require('../services/pricing');
const { createOtpRecord, sendOtp } = require('../services/otpService');

const router = express.Router();

const requestOtpSchema = z.object({
  phone: z.string().min(8),
  purpose: z.enum(['signup', 'login']),
});

router.post('/request-otp', async (req, res) => {
  try {
    const body = requestOtpSchema.parse(req.body);
    const { phone, purpose } = body;

    if (!config.demoMode) requireTwilioConfigured();

    const otp = await createOtpRecord({ phone, purpose });
    // Attempt provider send; in demo mode we may skip failing sends.
    try {
      const result = await sendOtp({ phone, otp, purpose });
      void result;
    } catch (e) {
      throw e;
    }

    if (config.demoMode) return res.json({ success: true, otp });
    return res.json({ success: true });
  } catch (e) {
    if (e && e.errors) return res.status(400).json({ error: 'Invalid request', details: e.errors });
    if (e && e.code === 'TWILIO_NOT_CONFIGURED') return res.status(500).json({ error: e.message });
    return res.status(500).json({ error: 'Failed to request OTP' });
  }
});

const verifyOtpSchema = z.object({
  phone: z.string().min(8),
  purpose: z.enum(['signup', 'login']),
  code: z.string().min(4).max(10),
  // For signup: expects userData + subscription selection.
  signupData: z
    .object({
      user: z.object({
        fullName: z.string(),
        saId: z.string(),
        email: z.string().optional().nullable(),
        employer: z.string().optional().nullable(),
        paymentMethod: z.string().optional().nullable(), // debit_order | easypay
        bank: z.string().optional().nullable(),
        accNum: z.string().optional().nullable(),
      }),
      subscription: z.object({
        product: z.enum(['income_protection', 'excess_cover']),
        tier: z.enum(['bronze', 'silver', 'gold']),
      }),
    })
    .optional(),
});

router.post('/verify-otp', async (req, res) => {
  try {
    const body = verifyOtpSchema.parse(req.body);
    const { phone, purpose, code, signupData } = body;

    const record = await Otp.findOne({ phone, purpose, expiresAt: { $gt: new Date() } }).sort({ requestedAt: -1 });
    if (!record) return res.status(400).json({ error: 'OTP expired or not found' });

    const crypto = require('crypto');
    const codeHash = crypto.createHash('sha256').update(String(code)).digest('hex');
    if (codeHash !== record.otpHash) return res.status(400).json({ error: 'Incorrect OTP' });

    await Otp.deleteMany({ phone, purpose });

    if (purpose === 'login') {
      const user = await User.findOne({ phone });
      if (!user) return res.status(404).json({ error: 'No account found' });

      const policy = await Policy.findOne({ phone });
      if (!policy) return res.status(404).json({ error: 'No active policy found' });

      const token = jwt.sign({ role: 'user', phone }, config.jwtSecret, {
        issuer: config.jwtIssuer,
        expiresIn: '7d',
      });

      return res.json({ success: true, token, user: userToDTO(user), policy: policyToDTO(policy) });
    }

    // signup
    if (!signupData) return res.status(400).json({ error: 'signupData required' });

    const { user: u, subscription } = signupData;
    const pricing = PRICING[subscription.product][subscription.tier];
    if (!pricing) return res.status(400).json({ error: 'Invalid subscription' });

    const userDoc = await User.findOneAndUpdate(
      { phone },
      {
        $set: {
          saId: u.saId,
          fullName: u.fullName,
          email: u.email || '',
          employer: u.employer || '',
          paymentMethod: u.paymentMethod || '',
          payout: {
            bank: u.bank || '',
            accNumMasked: u.accNum ? `****${String(u.accNum).slice(-4)}` : '',
          },
          notificationPrefs: { claims: true, debit: true },
        },
      },
      { new: true, upsert: true }
    );

    const startDate = today();
    const nextDebit = addMonths(startDate, 1);
    const policyDoc = await Policy.findOneAndUpdate(
      { phone },
      {
        $set: {
          product: subscription.product,
          productLabel: subscription.product === 'income_protection' ? 'Income Protection' : 'Excess Fee Cover',
          tier: subscription.tier,
          premium: pricing.premium,
          benefit: pricing.benefit,
          benefitRaw: pricing.benefitRaw,
          coverPeriod: pricing.period,
          covers: pricing.covers,
          startDate,
          nextDebit,
          policyNumber: generatePolicyNumber(),
          status: 'active',
        },
      },
      { new: true, upsert: true }
    );

    const description = `${pricing.name} tier subscription – ${subscription.product === 'income_protection' ? 'Income Protection' : 'Excess Fee Cover'}`;
    await Payment.findOneAndUpdate(
      { phone, date: startDate, description },
      { $set: { phone, date: startDate, amount: pricing.premium, description, status: 'paid' } },
      { new: true, upsert: true }
    );

    const token = jwt.sign({ role: 'user', phone }, config.jwtSecret, {
      issuer: config.jwtIssuer,
      expiresIn: '7d',
    });

    return res.json({
      success: true,
      token,
      user: userToDTO(userDoc),
      policy: policyToDTO(policyDoc),
    });
  } catch (e) {
    if (e && e.errors) return res.status(400).json({ error: 'Invalid request', details: e.errors });
    return res.status(500).json({ error: 'Failed to verify OTP' });
  }
});

function userToDTO(user) {
  return {
    phone: user.phone,
    saId: user.saId,
    name: user.fullName,
    email: user.email,
    employer: user.employer,
    payment: user.paymentMethod,
    bank: user.payout?.bank || '',
    accNum: user.payout?.accNumMasked || '',
    notificationPrefs: user.notificationPrefs,
  };
}

function policyToDTO(policy) {
  return {
    product: policy.product,
    productLabel: policy.productLabel,
    tier: policy.tier,
    premium: policy.premium,
    benefit: policy.benefit,
    benefitRaw: policy.benefitRaw,
    coverPeriod: policy.coverPeriod,
    covers: policy.covers.join(' · '),
    startDate: policy.startDate,
    nextDebit: policy.nextDebit,
    policyNumber: policy.policyNumber,
  };
}

module.exports = router;

