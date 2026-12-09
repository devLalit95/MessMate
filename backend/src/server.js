import http from 'node:http';
import app from './app.js';
import env from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import logger from './utils/logger.js';

const server = http.createServer(app);

async function start() {
  await connectDatabase(env.mongoUri);
  server.listen(env.port, () => {
    logger.info(`MessMate API listening on port ${env.port}`);
  });
}

async function shutdown(signal) {
  logger.info(`Received ${signal}; shutting down`);
  server.close(async () => {
    await disconnectDatabase();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('uncaughtException', (error) => {
  logger.error('Uncaught exception', { error: error.message, stack: error.stack });
  process.exit(1);
});
process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled promise rejection', { reason });
  process.exit(1);
});

start().catch((error) => {
  logger.error('Failed to start MessMate API', { error: error.message });
  process.exit(1);
});
