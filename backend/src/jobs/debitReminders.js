const cron = require('node-cron');
const Policy = require('../models/Policy');
const User = require('../models/User');
const Notification = require('../models/Notification');

function addDays(dateStr, n) {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + n);
  return d.toISOString().split('T')[0];
}

function today() {
  return new Date().toISOString().split('T')[0];
}

async function runDebitReminderOnce({ daysBefore = 3 } = {}) {
  const targetDate = addDays(today(), daysBefore);
  const policies = await Policy.find({ nextDebit: targetDate });

  for (const pol of policies) {
    // eslint-disable-next-line no-await-in-loop
    const user = await User.findOne({ phone: pol.phone });
    const prefs = user?.notificationPrefs || { claims: true, debit: true };
    if (prefs.debit === false) continue;

    const dedupeKey = `debit:${pol.phone}:${targetDate}`;
    const title = 'Premium debit reminder';
    const body = `Your next premium debit is on ${targetDate}. Amount: R${pol.premium}.`;

    try {
      // eslint-disable-next-line no-await-in-loop
      await Notification.create({
        phone: pol.phone,
        kind: 'debit_reminder',
        dedupeKey,
        title,
        body,
      });
    } catch (e) {
      // ignore duplicates
    }
  }
}

function startDebitReminderJob() {
  // Run every day at 09:00 server time
  cron.schedule('0 9 * * *', () => {
    runDebitReminderOnce({ daysBefore: 3 }).catch(() => {});
  });

  // Also run on boot for dev convenience
  runDebitReminderOnce({ daysBefore: 3 }).catch(() => {});
}

module.exports = { startDebitReminderJob, runDebitReminderOnce };

