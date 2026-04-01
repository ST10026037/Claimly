const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { S3Client } = require('@aws-sdk/client-s3');
const { Upload } = require('@aws-sdk/lib-storage');
const { config } = require('../config');

function safeBasename(name) {
  const base = path.basename(String(name || 'file'));
  return base.replace(/[^\w.\-() ]+/g, '_');
}

function randomId() {
  return crypto.randomBytes(8).toString('hex');
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function makeLocalUploadPath({ claimRef, originalname }) {
  const ext = path.extname(originalname || '');
  const base = safeBasename(path.basename(originalname || 'upload', ext));
  const fileName = `${claimRef}_${Date.now()}_${randomId()}_${base}${ext}`;
  return fileName;
}

async function storeLocal({ claimRef, file }) {
  const dir = path.isAbsolute(config.uploadDir)
    ? config.uploadDir
    : path.join(process.cwd(), config.uploadDir);
  ensureDir(dir);
  const fileName = makeLocalUploadPath({ claimRef, originalname: file.originalname });
  const fullPath = path.join(dir, fileName);
  fs.writeFileSync(fullPath, file.buffer);

  return {
    driver: 'local',
    key: fileName,
    url: `/uploads/${encodeURIComponent(fileName)}`,
    originalName: file.originalname,
    size: file.size,
    mimeType: file.mimetype,
  };
}

function getS3Client() {
  if (!config.s3Region || !config.s3Bucket || !config.s3AccessKeyId || !config.s3SecretAccessKey) {
    throw new Error('S3 is not configured. Set S3_REGION, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY.');
  }
  return new S3Client({
    region: config.s3Region,
    credentials: {
      accessKeyId: config.s3AccessKeyId,
      secretAccessKey: config.s3SecretAccessKey,
    },
  });
}

async function storeS3({ claimRef, file }) {
  const client = getS3Client();
  const ext = path.extname(file.originalname || '');
  const base = safeBasename(path.basename(file.originalname || 'upload', ext));
  const key = `claims/${claimRef}/${Date.now()}_${randomId()}_${base}${ext}`;

  const uploader = new Upload({
    client,
    params: {
      Bucket: config.s3Bucket,
      Key: key,
      Body: file.buffer,
      ContentType: file.mimetype,
    },
  });

  await uploader.done();

  return {
    driver: 's3',
    key,
    url: `s3://${config.s3Bucket}/${key}`,
    originalName: file.originalname,
    size: file.size,
    mimeType: file.mimetype,
  };
}

async function storeUpload({ claimRef, file }) {
  if (config.uploadDriver === 's3') {
    return await storeS3({ claimRef, file });
  }
  return await storeLocal({ claimRef, file });
}

module.exports = { storeUpload };

