const PRICING = {
  income_protection: {
    bronze: {
      name: 'BRONZE',
      premium: 80,
      benefit: 'R5,000/month',
      benefitRaw: 5000,
      period: 'Up to 7 months',
      covers: ['Illness', 'Injury', 'Retrenchment'],
    },
    silver: {
      name: 'SILVER',
      premium: 100,
      benefit: 'R10,000/month',
      benefitRaw: 10000,
      period: 'Up to 7 months',
      covers: ['Illness', 'Injury', 'Retrenchment'],
    },
    gold: {
      name: 'GOLD',
      premium: 150,
      benefit: 'R15,000/month',
      benefitRaw: 15000,
      period: 'Up to 7 months',
      covers: ['Illness', 'Injury', 'Retrenchment'],
    },
  },
  excess_cover: {
    bronze: {
      name: 'BRONZE',
      premium: 49,
      benefit: 'Up to R3,000',
      benefitRaw: 3000,
      period: 'Per approved claim',
      covers: ['Accidents', 'Theft', 'Hijacking', 'Third-party'],
    },
    silver: {
      name: 'SILVER',
      premium: 99,
      benefit: 'Up to R6,000',
      benefitRaw: 6000,
      period: 'Per approved claim',
      covers: ['Accidents', 'Theft', 'Hijacking', 'Third-party'],
    },
    gold: {
      name: 'GOLD',
      premium: 179,
      benefit: 'Up to R10,000',
      benefitRaw: 10000,
      period: 'Per approved claim',
      covers: ['Accidents', 'Theft', 'Hijacking', 'Third-party'],
    },
  },
};

function generateClaimRef() {
  return 'CLM-' + Date.now().toString().slice(-6);
}

function generatePolicyNumber() {
  return 'POL-' + Date.now().toString().slice(-8);
}

function today() {
  return new Date().toISOString().split('T')[0];
}

function addMonths(dateStr, n) {
  const d = new Date(dateStr);
  d.setMonth(d.getMonth() + n);
  return d.toISOString().split('T')[0];
}

function addDays(dateStr, n) {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + n);
  return d.toISOString().split('T')[0];
}

function claimTypeLabels(type) {
  return {
    illness: 'Illness',
    injury: 'Injury',
    retrenchment: 'Retrenchment',
    excess: 'Vehicle Excess',
  }[type] || type;
}

module.exports = { PRICING, generateClaimRef, generatePolicyNumber, today, addMonths, addDays, claimTypeLabels };

