const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { config } = require('./config');

let memoryServer = null;

async function connectDb() {
  if (config.mongoUri) {
    await mongoose.connect(config.mongoUri, { dbName: config.mongoDbName });
    return;
  }

  // Development/dev-integration fallback: start an in-memory Mongo instance.
  memoryServer = await MongoMemoryServer.create();
  const uri = memoryServer.getUri();
  await mongoose.connect(uri, { dbName: config.mongoDbName });
}

async function disconnectDb() {
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
}

module.exports = { connectDb, disconnectDb };

