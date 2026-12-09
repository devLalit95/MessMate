import 'dotenv/config';
import bcrypt from 'bcrypt';
import env from '../src/config/env.js';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import User from '../src/modules/auth/model.js';
import logger from '../src/utils/logger.js';

async function createInitialAdmin() {
  const fullName = process.env.ADMIN_FULL_NAME?.trim();
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (
    !fullName ||
    !email ||
    !password ||
    password.length < 12 ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    throw new Error(
      'Set ADMIN_FULL_NAME, ADMIN_EMAIL, and an ADMIN_PASSWORD between 12 and 72 bytes',
    );
  }

  await connectDatabase(env.mongoUri);
  if (await User.exists({ role: 'admin' })) {
    throw new Error('An admin account already exists; bootstrap is disabled');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const admin = await User.create({
    fullName,
    email,
    passwordHash,
    role: 'admin',
    status: 'ACTIVE',
  });
  logger.info('Initial admin account created', { userId: admin.id });
}

createInitialAdmin()
  .catch((error) => {
    logger.error('Failed to create initial admin', { error: error.message });
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase();
  });
