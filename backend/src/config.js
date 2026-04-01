const dotenv = require('dotenv');

dotenv.config();

function env(name, fallback) {
  const val = process.env[name];
  if (val === undefined || val === '') return fallback;
  return val;
}

const config = {
  port: Number(env('PORT', 3001)),
  // MVP convenience: allow multiple localhost ports.
  // You can override with CORS_ORIGIN, but default is permissive to avoid CORS-blocking.
  corsOrigin: env('CORS_ORIGIN', '*'),

  // For compliance: OTP must be sent via provider (Twilio) and never returned in responses.
  demoMode: env('DEMO_MODE', 'false') === 'true',

  jwtSecret: env('JWT_SECRET', 'dev_secret_change_me'),
  jwtIssuer: env('JWT_ISSUER', 'claimly'),

  adminPassword: env('ADMIN_PASSWORD', 'claimly2024'),

  otpTtlSeconds: Number(env('OTP_TTL_SECONDS', 300)),

  // Mongo
  mongoUri: env('MONGODB_URI', ''), // if empty -> in-memory
  mongoDbName: env('MONGODB_DB', 'claimly'),

  // Twilio (optional in demo mode)
  twilioAccountSid: env('TWILIO_ACCOUNT_SID', ''),
  twilioAuthToken: env('TWILIO_AUTH_TOKEN', ''),
  twilioFromSms: env('TWILIO_FROM_SMS', ''),
  twilioFromWhatsapp: env('TWILIO_FROM_WHATSAPP', ''),

  // Uploads
  uploadDriver: env('UPLOAD_DRIVER', 'local'), // local | s3
  uploadDir: env('UPLOAD_DIR', 'uploads'),

  // S3 (optional)
  s3Region: env('S3_REGION', ''),
  s3Bucket: env('S3_BUCKET', ''),
  s3AccessKeyId: env('S3_ACCESS_KEY_ID', ''),
  s3SecretAccessKey: env('S3_SECRET_ACCESS_KEY', ''),
};

function requireTwilioConfigured() {
  const ok =
    config.twilioAccountSid &&
    config.twilioAuthToken &&
    (config.twilioFromSms || config.twilioFromWhatsapp);
  if (!ok) {
    const err = new Error('Twilio is not configured. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_SMS or TWILIO_FROM_WHATSAPP.');
    err.code = 'TWILIO_NOT_CONFIGURED';
    throw err;
  }
}

module.exports = { config, requireTwilioConfigured };

