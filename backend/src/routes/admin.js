const express = require('express');
const { z } = require('zod');
const jwt = require('jsonwebtoken');
const { config } = require('../config');
const { requireAdmin } = require('../middleware/auth');
const Claim = require('../models/Claim');
const User = require('../models/User');
const Notification = require('../models/Notification');

const router = express.Router();

router.post('/login', async (req, res) => {
  const schema = z.object({ password: z.string() });
  const body = schema.parse(req.body);
  if (body.password !== config.adminPassword) return res.status(401).json({ error: 'Incorrect password' });

  const token = jwt.sign({ role: 'admin' }, config.jwtSecret, {
    issuer: config.jwtIssuer,
    expiresIn: '7d',
  });

  return res.json({ success: true, token });
});

router.get('/users', requireAdmin, async (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const User = require('../models/User');
  const Policy = require('../models/Policy');
  const Claim = require('../models/Claim');

  const users = await User.find({}).sort({ createdAt: -1 }).limit(500);
  const filtered = q
    ? users.filter(u => String(u.phone).includes(q) || String(u.fullName || '').toLowerCase().includes(q))
    : users;

  // Attach light summary info
  const items = await Promise.all(
    filtered.slice(0, 200).map(async (u) => {
      const policy = await Policy.findOne({ phone: u.phone });
      const claimCount = await Claim.countDocuments({ phone: u.phone });
      return {
        phone: u.phone,
        name: u.fullName,
        email: u.email,
        employer: u.employer,
        paymentMethod: u.paymentMethod,
        bank: u.payout?.bank || '',
        accNumMasked: u.payout?.accNumMasked || '',
        notificationPrefs: u.notificationPrefs,
        policy: policy
          ? {
              product: policy.product,
              tier: policy.tier,
              premium: policy.premium,
              nextDebit: policy.nextDebit,
              policyNumber: policy.policyNumber,
            }
          : null,
        claimCount,
      };
    })
  );

  return res.json({ success: true, users: items });
});

router.get('/users/:phone', requireAdmin, async (req, res) => {
  const phone = req.params.phone;
  const User = require('../models/User');
  const Policy = require('../models/Policy');
  const Claim = require('../models/Claim');

  const user = await User.findOne({ phone });
  if (!user) return res.status(404).json({ error: 'User not found' });
  const policy = await Policy.findOne({ phone });
  const claims = await Claim.find({ phone }).sort({ submittedAt: -1 }).limit(50);

  return res.json({
    success: true,
    user: {
      phone: user.phone,
      name: user.fullName,
      saIdMasked: user.saId ? `***${String(user.saId).slice(-4)}` : '',
      email: user.email,
      employer: user.employer,
      paymentMethod: user.paymentMethod,
      bank: user.payout?.bank || '',
      accNumMasked: user.payout?.accNumMasked || '',
      notificationPrefs: user.notificationPrefs,
      createdAt: user.createdAt,
    },
    policy: policy
      ? {
          product: policy.product,
          productLabel: policy.productLabel,
          tier: policy.tier,
          premium: policy.premium,
          benefit: policy.benefit,
          coverPeriod: policy.coverPeriod,
          covers: policy.covers,
          startDate: policy.startDate,
          nextDebit: policy.nextDebit,
          policyNumber: policy.policyNumber,
        }
      : null,
    claims: claims.map(c => ({
      ref: c.claimRef,
      date: c.submittedAt,
      typeLabel: c.typeLabel,
      status: c.status,
      amount: c.amount,
    })),
  });
});

router.patch('/users/:phone', requireAdmin, async (req, res) => {
  const phone = req.params.phone;
  const schema = z.object({
    fullName: z.string().optional(),
    email: z.string().optional().nullable(),
    employer: z.string().optional().nullable(),
    paymentMethod: z.string().optional().nullable(),
    bank: z.string().optional().nullable(),
    accNumMasked: z.string().optional().nullable(),
    notificationPrefs: z
      .object({ claims: z.boolean().optional(), debit: z.boolean().optional() })
      .optional(),
  });
  const body = schema.parse(req.body);

  const User = require('../models/User');
  const update = {};
  if (body.fullName !== undefined) update.fullName = body.fullName;
  if (body.email !== undefined) update.email = body.email || '';
  if (body.employer !== undefined) update.employer = body.employer || '';
  if (body.paymentMethod !== undefined) update.paymentMethod = body.paymentMethod || '';
  if (body.notificationPrefs) update.notificationPrefs = body.notificationPrefs;
  if (body.bank !== undefined || body.accNumMasked !== undefined) {
    update.payout = {
      bank: body.bank || '',
      accNumMasked: body.accNumMasked || '',
    };
  }

  const user = await User.findOneAndUpdate({ phone }, { $set: update }, { new: true });
  if (!user) return res.status(404).json({ error: 'User not found' });
  return res.json({ success: true });
});

router.get('/claims', requireAdmin, async (req, res) => {
  const status = req.query.status;
  const q = String(req.query.q || '').trim().toLowerCase();

  const filter = {};
  if (status && status !== 'all') filter.status = status;

  let claims = await Claim.find(filter).sort({ submittedAt: -1 }).limit(200);
  if (q) {
    claims = claims.filter(c => {
      const refOk = String(c.claimRef || '').toLowerCase().includes(q);
      const nameOk = String(c.subscriberSnapshot?.name || '').toLowerCase().includes(q);
      const phoneOk = String(c.subscriberSnapshot?.phone || '').includes(q);
      return refOk || nameOk || phoneOk;
    });
  }

  return res.json({
    success: true,
    claims: claims.map(c => ({
      ref: c.claimRef,
      date: c.submittedAt,
      type: c.type,
      typeLabel: c.typeLabel,
      status: c.status,
      notes: c.notes,
      subscriber: c.subscriberSnapshot,
      amount: c.amount,
      files: c.files,
      paidDate: c.paidDate,
      rejectedDate: c.rejectedDate,
      underReviewDate: c.underReviewDate,
      approvedDate: c.approvedDate,
      nextPayoutDate: c.nextPayoutDate,
      payoutDestination: c.payoutDestination,
    })),
  });
});

router.patch('/claims/:ref/status', requireAdmin, async (req, res) => {
  const schema = z.object({
    status: z.enum(['submitted', 'under_review', 'approved', 'paid', 'rejected']),
  });
  const body = schema.parse(req.body);

  const claim = await Claim.findOne({ claimRef: req.params.ref });
  if (!claim) return res.status(404).json({ error: 'Claim not found' });

  const current = claim.status;
  const transitionMap = {
    submitted: ['under_review', 'rejected'],
    under_review: ['approved', 'rejected'],
    approved: ['paid', 'rejected'],
    paid: [],
    rejected: [],
  };

  const allowed = transitionMap[current] || [];
  if (!allowed.includes(body.status)) {
    return res.status(400).json({ error: `Cannot move from ${current} to ${body.status}` });
  }

  const at = new Date().toISOString().split('T')[0];

  claim.status = body.status;
  if (body.status === 'under_review') claim.underReviewDate = at;
  if (body.status === 'approved') claim.approvedDate = at;
  if (body.status === 'paid') claim.paidDate = at;
  if (body.status === 'rejected') claim.rejectedDate = at;

  claim.statusHistory = Array.isArray(claim.statusHistory) ? claim.statusHistory : [];
  claim.statusHistory.push({ status: body.status, at });

  // Notifications: create on every status change if user prefs allow.
  const user = await User.findOne({ phone: claim.phone });
  const prefs = user?.notificationPrefs || { claims: true, debit: true };
  if (prefs.claims !== false) {
    const title = `Claim ${claim.claimRef}: ${statusLabel(body.status)}`;
    const bodyText = `Status update for your claim (${statusLabel(body.status)}).`;
    await Notification.create({
      phone: claim.phone,
      claimRef: claim.claimRef,
      kind: 'claim_status',
      dedupeKey: `claim:${claim.phone}:${claim.claimRef}:${body.status}:${at}`,
      title,
      body: bodyText,
    });
  }

  await claim.save();

  return res.json({
    success: true,
    claim: {
      ref: claim.claimRef,
      status: claim.status,
    },
  });
});

function statusLabel(s) {
  const map = { submitted: 'Submitted', under_review: 'Under Review', approved: 'Approved', paid: 'Paid', rejected: 'Rejected' };
  return map[s] || s;
}

module.exports = router;

