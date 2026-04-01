const express = require('express');
const cors = require('cors');
const morgan = require('morgan');

const { config } = require('./src/config');
const { connectDb, disconnectDb } = require('./src/db');
const path = require('path');

const authRoutes = require('./src/routes/auth');
const meRoutes = require('./src/routes/me');
const adminRoutes = require('./src/routes/admin');
const { startDebitReminderJob } = require('./src/jobs/debitReminders');

async function main() {
  await connectDb();

  const app = express();
  app.use(cors({ origin: config.corsOrigin, credentials: false }));
  app.use(express.json({ limit: '1mb' }));
  app.use(morgan('dev'));

  // Local uploads served for MVP demo (only if using local driver)
  if (config.uploadDriver === 'local') {
    const dir = path.isAbsolute(config.uploadDir)
      ? config.uploadDir
      : path.join(process.cwd(), config.uploadDir);
    app.use('/uploads', express.static(dir));
  }

  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.use('/api/auth', authRoutes);
  app.use('/api/me', meRoutes);
  app.use('/api/admin', adminRoutes);

  startDebitReminderJob();

  app.use((_req, res) => res.status(404).json({ error: 'Not found' }));

  const server = app.listen(config.port, () => {
    // eslint-disable-next-line no-console
    console.log(`Claimly API listening on http://localhost:${config.port}`);
  });

  const shutDown = async () => {
    try {
      await disconnectDb();
    } finally {
      server.close(() => process.exit(0));
    }
  };

  process.on('SIGINT', shutDown);
  process.on('SIGTERM', shutDown);
}

main().catch((e) => {
  // eslint-disable-next-line no-console
  console.error('Failed to start server:', e);
  process.exit(1);
});

