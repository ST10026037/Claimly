const crypto = require('crypto');
const twilio = require('twilio');
const { config } = require('../config');
const Otp = require('../models/Otp');

function hashOtp(otp) {
  return crypto.createHash('sha256').update(String(otp)).digest('hex');
}

function normalizePhoneToE164(phone) {
  // Frontend validates SA numbers like 0X... (10 digits)
  const digits = String(phone).replace(/\D/g, '');
  if (!digits) return '';

  if (digits.startsWith('0') && digits.length === 10) {
    return '+27' + digits.slice(1);
  }
  if (digits.startsWith('27') && digits.length === 12) {
    return '+' + digits;
  }
  if (digits.startsWith('+' )) return digits;
  if (digits.length >= 11 && digits.startsWith('27')) return '+' + digits;
  return '+27' + digits.slice(-9);
}

function generateOtp() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

async function sendOtp({ phone, otp, purpose }) {
  const e164 = normalizePhoneToE164(phone);

  // If no Twilio credentials are provided, we silently skip sending in demo mode.
  const hasTwilio = config.twilioAccountSid && config.twilioAuthToken && (config.twilioFromSms || config.twilioFromWhatsapp);
  if (!hasTwilio) return { sent: false, e164 };

  const client = twilio(config.twilioAccountSid, config.twilioAuthToken);

  // For MVP: attempt SMS first.
  if (config.twilioFromSms) {
    await client.messages.create({
      from: config.twilioFromSms,
      to: e164,
      body: `Your Claimly OTP is ${otp}.`
    });
  }

  // Optional WhatsApp: if provided.
  if (config.twilioFromWhatsapp) {
    const whatsappTo = e164.startsWith('whatsapp:') ? e164 : `whatsapp:${e164}`;
    const whatsappFrom = config.twilioFromWhatsapp.startsWith('whatsapp:')
      ? config.twilioFromWhatsapp
      : `whatsapp:${config.twilioFromWhatsapp}`;

    await client.messages.create({
      from: whatsappFrom,
      to: whatsappTo,
      body: `Your Claimly OTP is ${otp}.`
    });
  }

  return { sent: true, e164 };
}

async function createOtpRecord({ phone, purpose }) {
  const otp = generateOtp();
  const otpHash = hashOtp(otp);
  const expiresAt = new Date(Date.now() + config.otpTtlSeconds * 1000);

  await Otp.deleteMany({ phone, purpose, expiresAt: { $gt: new Date() } });
  await Otp.create({ phone, purpose, otpHash, expiresAt });
  return otp;
}

module.exports = {
  createOtpRecord,
  sendOtp,
  normalizePhoneToE164,
};

