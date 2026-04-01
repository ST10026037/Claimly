const express = require('express');
const multer = require('multer');
const { z } = require('zod');
const User = require('../models/User');
const Policy = require('../models/Policy');
const Claim = require('../models/Claim');
const Notification = require('../models/Notification');
const Payment = require('../models/Payment');
const { requireUser } = require('../middleware/auth');
const {
  PRICING,
  generateClaimRef,
  today,
  addDays,
  claimTypeLabels,
} = require('../services/pricing');
const { storeUpload } = require('../services/uploadService');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

router.get('/policy', requireUser, async (req, res) => {
  const phone = req.auth.phone;
  const policy = await Policy.findOne({ phone });
  if (!policy) return res.status(404).json({ error: 'No policy' });
  return res.json({ success: true, policy: policyToDTO(policy) });
});

router.patch('/profile', requireUser, async (req, res) => {
  const phone = req.auth.phone;
  const schema = z.object({
    fullName: z.string().optional(),
    email: z.string().optional().nullable(),
    employer: z.string().optional().nullable(),
    paymentMethod: z.string().optional().nullable(),
    bank: z.string().optional().nullable(),
    accNum: z.string().optional().nullable(),
    notificationPrefs: z
      .object({
        claims: z.boolean().optional(),
        debit: z.boolean().optional(),
      })
      .optional(),
  });

  const body = schema.parse(req.body);
  const update = {};
  if (body.fullName !== undefined) update.fullName = body.fullName;
  if (body.email !== undefined) update.email = body.email || '';
  if (body.employer !== undefined) update.employer = body.employer || '';
  if (body.paymentMethod !== undefined) update.paymentMethod = body.paymentMethod || '';

  const payoutUpdate = {};
  if (body.bank !== undefined) payoutUpdate.bank = body.bank || '';
  if (body.accNum !== undefined) payoutUpdate.accNumMasked = body.accNum ? `****${String(body.accNum).slice(-4)}` : '';
  if (Object.keys(payoutUpdate).length) update.payout = payoutUpdate;

  if (body.notificationPrefs) update.notificationPrefs = body.notificationPrefs;

  const user = await User.findOneAndUpdate({ phone }, { $set: update }, { new: true });
  return res.json({ success: true, user: userToDTO(user) });
});

router.post('/claims', requireUser, upload.array('files', 6), async (req, res) => {
  const phone = req.auth.phone;
  const schema = z.object({
    type: z.enum(['illness', 'injury', 'retrenchment', 'excess']),
    notes: z.string().optional().nullable(),
    payoutKind: z.enum(['subscriber', 'insurer', 'repair_shop']).optional(),
    payoutName: z.string().optional().nullable(),
    payoutReference: z.string().optional().nullable(),
    payoutDetails: z.string().optional().nullable(),
  });
  const body = schema.parse(req.body);

  if (body.type === 'excess') {
    if (!body.payoutName || !String(body.payoutName).trim()) {
      return res.status(400).json({ error: 'Payout destination name is required for Vehicle Excess claims' });
    }
  }

  const policy = await Policy.findOne({ phone });
  if (!policy) return res.status(404).json({ error: 'No policy' });

  const claimRef = generateClaimRef();
  const submittedAt = today();
  const nextPayoutDate = addDays(submittedAt, 2);
  const typeLabel = claimTypeLabels(body.type);

  const user = await User.findOne({ phone });
  const subscriberSnapshot = {
    name: user?.fullName || null,
    phone: user?.phone || null,
    saIdMasked: user?.saId ? `***${String(user.saId).slice(-4)}` : null,
    bank: user?.payout?.bank || null,
    accNumMasked: user?.payout?.accNumMasked || null,
    paymentMethod: user?.paymentMethod || null,
  };

  const claim = await Claim.create({
    claimRef,
    phone,
    type: body.type,
    typeLabel,
    submittedAt,
    status: 'submitted',
    files: [],
    notes: body.notes || '',
    amount: policy.benefitRaw || 0,
    nextPayoutDate,
    rejectedDate: null,
    underReviewDate: null,
    approvedDate: null,
    paidDate: null,
    subscriberSnapshot,
    payoutDestination: {
      kind: body.type === 'excess' ? (body.payoutKind || 'insurer') : 'subscriber',
      name: body.payoutName || '',
      reference: body.payoutReference || '',
      details: body.payoutDetails || '',
    },
    statusHistory: [{ status: 'submitted', at: submittedAt }],
  });

  // Store uploads (real files) if provided
  const uploaded = [];
  for (const f of req.files || []) {
    // eslint-disable-next-line no-await-in-loop
    const meta = await storeUpload({ claimRef, file: f });
    uploaded.push(meta);
  }
  if (uploaded.length) {
    claim.files = uploaded;
    await claim.save();
  }

  // Return a DTO shaped like the frontend expects.
  const payoutAccount =
    body.type === 'excess'
      ? `${claim.payoutDestination.kind === 'repair_shop' ? 'Repair shop' : 'Insurer'}: ${claim.payoutDestination.name}`.trim()
      : `${user?.payout?.bank || 'your bank'} ${user?.payout?.accNumMasked || 'on file'}`.trim();

  return res.json({
    success: true,
    claim: claimToDTO(claim),
    payoutAccount,
  });
});

router.get('/claims', requireUser, async (req, res) => {
  const phone = req.auth.phone;
  // Compliance requirement: show all submitted claims to the user.
  // Keep sorting by most recent submission first.
  const claims = await Claim.find({ phone }).sort({ submittedAt: -1 });
  return res.json({ success: true, claims: claims.map(claimToDTO) });
});

router.get('/claims/:ref', requireUser, async (req, res) => {
  const phone = req.auth.phone;
  const claim = await Claim.findOne({ phone, claimRef: req.params.ref });
  if (!claim) return res.status(404).json({ error: 'Claim not found' });
  return res.json({ success: true, claim: claimToDTO(claim) });
});

router.get('/notifications', requireUser, async (req, res) => {
  const phone = req.auth.phone;
  const items = await Notification.find({ phone }).sort({ createdAt: -1 }).limit(10);
  return res.json({ success: true, notifications: items.map(n => notificationToDTO(n)) });
});

router.get('/payments', requireUser, async (req, res) => {
  const phone = req.auth.phone;
  const items = await Payment.find({ phone }).sort({ date: -1 }).limit(50);
  return res.json({ success: true, payments: items.map(p => paymentToDTO(p)) });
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

function claimToDTO(claim) {
  return {
    ref: claim.claimRef,
    type: claim.type,
    typeLabel: claim.typeLabel,
    date: claim.submittedAt,
    status: claim.status,
    files: (claim.files || []).map(f => ({
      name: f.originalName || f.key,
      url: f.url || '',
      size: f.size || 0,
      type: f.mimeType || '',
    })),
    notes: claim.notes,
    amount: claim.amount,
    nextPayoutDate: claim.nextPayoutDate,
    paidDate: claim.paidDate,
    rejectedDate: claim.rejectedDate,
    underReviewDate: claim.underReviewDate,
    approvedDate: claim.approvedDate,
    subscriber: claim.subscriberSnapshot,
    payoutDestination: claim.payoutDestination,
    statusHistory: claim.statusHistory,
  };
}

function notificationToDTO(n) {
  return {
    id: String(n._id),
    at: n.createdAt.toISOString(),
    title: n.title,
    body: n.body,
    claimRef: n.claimRef,
    seenAt: n.seenAt,
  };
}

function paymentToDTO(p) {
  return {
    date: p.date,
    amount: p.amount,
    description: p.description,
    status: p.status,
  };
}

module.exports = router;

